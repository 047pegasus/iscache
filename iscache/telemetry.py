"""isCache telemetry SDK — connects a CacheClient to the iscache-daemon."""
import atexit, logging, os, socket, threading, time
from typing import Optional
logger = logging.getLogger(__name__)
_DEFAULT_DAEMON_URL = "http://localhost:6380"

class TelemetryAgent:
    def __init__(self, client, app_name: str, daemon_url: str):
        self._client = client
        self._app_name = app_name
        self._daemon_url = daemon_url.rstrip("/")
        self._client_id: Optional[str] = None
        self._running = False
        self._metrics_thread: Optional[threading.Thread] = None
        self._heartbeat_thread: Optional[threading.Thread] = None
        self._set_count = 0
        self._del_count = 0
        self._counter_lock = threading.Lock()

    def _wrap_client(self) -> None:
        """Monkey-patch client.set and client.delete to count operations."""
        orig_set = self._client.set
        orig_del = self._client.delete
        agent = self
        def _set(key, value, ttl=None):
            r = orig_set(key, value, ttl)
            with agent._counter_lock:
                agent._set_count += 1
            return r
        def _del(key):
            r = orig_del(key)
            with agent._counter_lock:
                agent._del_count += 1
            return r
        self._client.set = _set
        self._client.delete = _del

    def start(self) -> None:
        import requests
        self._wrap_client()
        try:
            resp = requests.post(
                f"{self._daemon_url}/register",
                json={"app_name": self._app_name, "pid": os.getpid(),
                      "hostname": socket.gethostname(),
                      "node_list": list(self._client.nodes.keys())},
                timeout=5,
            )
            resp.raise_for_status()
            self._client_id = resp.json()["client_id"]
        except Exception as e:
            logger.warning("Failed to register with daemon: %s", e)
            return
        self._running = True
        self._metrics_thread = self._make_daemon_thread(self._metrics_loop, "metrics")
        self._heartbeat_thread = self._make_daemon_thread(self._heartbeat_loop, "heartbeat")
        self._metrics_thread.start()
        self._heartbeat_thread.start()
        atexit.register(self._shutdown)

    def _make_daemon_thread(self, target, name: str) -> threading.Thread:
        def wrapper():
            while self._running:
                try:
                    target()
                except Exception:
                    logger.exception("TelemetryAgent thread '%s' crashed, restarting in 5s", name)
                    time.sleep(5)
        t = threading.Thread(target=wrapper, name=f"telemetry-{name}", daemon=True)
        return t

    def _metrics_loop(self) -> None:
        import requests
        while self._running:
            time.sleep(10)
            if not self._running:
                break
            if self._client_id is not None:
                agg = self._aggregate_stats()
                try:
                    requests.post(f"{self._daemon_url}/metrics",
                                  json={"client_id": self._client_id, **agg}, timeout=5)
                except Exception as e:
                    logger.warning("Failed to push metrics: %s", e)

    def _heartbeat_loop(self) -> None:
        import requests
        while self._running:
            time.sleep(5)
            if not self._running:
                break
            if self._client_id is None:
                continue
            try:
                requests.post(f"{self._daemon_url}/heartbeat",
                              json={"client_id": self._client_id}, timeout=5)
            except Exception as e:
                logger.warning("Failed to send heartbeat: %s", e)

    def _aggregate_stats(self) -> dict:
        total_hits = total_misses = total_evictions = 0
        ev_lru = ev_lfu = ev_ttl = 0
        for node in self._client.nodes.values():
            s = node.get_stats()
            total_hits += s.get("hits", 0)
            total_misses += s.get("misses", 0)
            ev = s.get("evictions", 0)
            total_evictions += ev
            policy = node.eviction_policy.name if hasattr(node, "eviction_policy") else "LRU"
            if policy == "LRU":   ev_lru += ev
            elif policy == "LFU": ev_lfu += ev
            elif policy == "TTL": ev_ttl += ev
        with self._counter_lock:
            sets = self._set_count
            dels = self._del_count
        return {
            "hits": total_hits, "misses": total_misses, "evictions": total_evictions,
            "gets": total_hits + total_misses, "sets": sets, "dels": dels,
            "evictions_lru": ev_lru, "evictions_lfu": ev_lfu, "evictions_ttl": ev_ttl,
        }

    def _shutdown(self) -> None:
        self._running = False
        if self._client_id is None:
            return
        try:
            import requests
            try:
                requests.post(f"{self._daemon_url}/metrics",
                              json={"client_id": self._client_id, **self._aggregate_stats()}, timeout=5)
            except Exception:
                pass
            try:
                requests.delete(f"{self._daemon_url}/register/{self._client_id}", timeout=5)
            except Exception:
                pass
        except Exception:
            pass

def connect_telemetry(client, app_name: str, daemon_url: str = _DEFAULT_DAEMON_URL) -> "TelemetryAgent":
    """Instrument a CacheClient instance with telemetry reporting. Idempotent."""
    try:
        import requests  # noqa: F401
    except ImportError:
        raise ImportError("iscache[dashboard] is required for telemetry: pip install iscache[dashboard]")
    if hasattr(client, "_telemetry_agent") and client._telemetry_agent is not None:
        return client._telemetry_agent
    agent = TelemetryAgent(client, app_name, daemon_url)
    agent.start()
    client._telemetry_agent = agent
    return agent
