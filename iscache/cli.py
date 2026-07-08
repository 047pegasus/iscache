"""Interactive CLI REPL for isCache.

Entry point for the ``iscache-cli`` console script installed with
``pip install iscache[cli]``.

Usage::

    iscache-cli                          # in-process mode (default node)
    iscache-cli --nodes n1,n2,n3         # in-process with explicit node list
    iscache-cli --host localhost --port 6380  # daemon mode

If the optional CLI dependencies (click, prompt_toolkit, colorama) are not
installed the module prints an installation hint and exits with code 1.
"""

from __future__ import annotations

import sys

# ---------------------------------------------------------------------------
# Dependency guard — core modules import fine without cli extras
# ---------------------------------------------------------------------------
try:
    import click
    from prompt_toolkit import PromptSession
    from prompt_toolkit.completion import WordCompleter
    from colorama import Fore, Style, init as colorama_init
except ImportError:
    print("iscache[cli] is required: pip install iscache[cli]")
    sys.exit(1)

import importlib.metadata
from typing import Any, Callable, Dict, List, Optional

from .client import CacheClient

# ---------------------------------------------------------------------------
# Version
# ---------------------------------------------------------------------------
try:
    _VERSION = importlib.metadata.version("iscache")
except Exception:
    _VERSION = "0.2.0"

# ---------------------------------------------------------------------------
# Color helpers
# ---------------------------------------------------------------------------

def green(text: Any) -> str:
    """Return *text* wrapped in ANSI green."""
    return Fore.GREEN + str(text) + Style.RESET_ALL


def red(text: Any) -> str:
    """Return *text* wrapped in ANSI red."""
    return Fore.RED + str(text) + Style.RESET_ALL


def yellow(text: Any) -> str:
    """Return *text* wrapped in ANSI yellow."""
    return Fore.YELLOW + str(text) + Style.RESET_ALL


# ---------------------------------------------------------------------------
# DaemonClient – thin wrapper that proxies commands to the daemon REST API
# ---------------------------------------------------------------------------

class DaemonClient:
    """A minimal client that forwards REPL commands to a running iscache-daemon.

    The daemon exposes a REST API, so each cache operation translates to an
    HTTP request.  ``nodes`` is left empty because daemon mode does not have
    direct access to in-process CacheNode objects.
    """

    def __init__(self, host: str, port: int) -> None:
        self._host = host
        self._port = port
        self._base = f"http://{host}:{port}"
        # Expose an empty nodes dict so handle_stats / handle_nodes still work
        # (they will simply produce empty tables in daemon mode).
        self.nodes: Dict[str, Any] = {}

    # The methods below mirror the CacheClient API used by the REPL handlers.

    def set(self, key: str, value: Any, ttl: Optional[int] = None) -> bool:
        import requests as req
        payload: Dict[str, Any] = {"key": key, "value": value}
        if ttl is not None:
            payload["ttl"] = ttl
        resp = req.post(f"{self._base}/set", json=payload, timeout=5)
        resp.raise_for_status()
        return True

    def get(self, key: str) -> Optional[Any]:
        import requests as req
        resp = req.get(f"{self._base}/get/{key}", timeout=5)
        if resp.status_code == 404:
            return None
        resp.raise_for_status()
        return resp.json().get("value")

    def delete(self, key: str) -> bool:
        import requests as req
        resp = req.delete(f"{self._base}/delete/{key}", timeout=5)
        resp.raise_for_status()
        return True

    def get_topology(self) -> Any:
        import requests as req
        resp = req.get(f"{self._base}/topology", timeout=5)
        resp.raise_for_status()
        return resp.json()


# ---------------------------------------------------------------------------
# Command handlers
# Each handler receives (client, args: List[str]) and returns a string.
# ---------------------------------------------------------------------------

def handle_set(client: Any, args: List[str]) -> str:
    """Handle SET <key> <value> [ttl]."""
    if len(args) < 2:
        return red("Usage: SET <key> <value> [TTL seconds]")

    key, value = args[0], args[1]
    ttl: Optional[int] = None

    if len(args) >= 3:
        try:
            ttl = int(args[2])
            if ttl <= 0:
                raise ValueError("non-positive")
        except (ValueError, TypeError):
            return red("TTL must be a positive integer")

    client.set(key, value, ttl=ttl)
    return green("OK")


def handle_get(client: Any, args: List[str]) -> str:
    """Handle GET <key>."""
    if len(args) == 0:
        return red("Usage: GET <key>")

    value = client.get(args[0])
    if value is not None:
        return green(str(value))
    return yellow("(nil)")


def handle_del(client: Any, args: List[str]) -> str:
    """Handle DEL <key>."""
    if len(args) == 0:
        return red("Usage: DEL <key>")

    client.delete(args[0])
    return green("OK")


def handle_exists(client: Any, args: List[str]) -> str:
    """Handle EXISTS <key>."""
    if len(args) == 0:
        return red("Usage: EXISTS <key>")

    value = client.get(args[0])
    if value is not None:
        return green("1")
    return yellow("0")


def handle_stats(client: Any, args: List[str]) -> str:
    """Handle STATS – print hit/miss/eviction table for each node."""
    lines = [f"{'NODE':<20} {'HITS':>8} {'MISSES':>8} {'EVICTIONS':>10}"]
    lines.append("-" * 50)
    for node_id, node in client.nodes.items():
        stats = node.get_stats()
        lines.append(
            f"{node_id:<20} {stats.get('hits', 0):>8} "
            f"{stats.get('misses', 0):>8} {stats.get('evictions', 0):>10}"
        )
    if not client.nodes:
        lines.append("(no nodes)")
    return "\n".join(lines)


def handle_nodes(client: Any, args: List[str]) -> str:
    """Handle NODES – print eviction policy, capacity, size for each node."""
    lines = [
        f"{'NODE':<20} {'POLICY':<10} {'CAPACITY':>10} {'SIZE':>8}"
    ]
    lines.append("-" * 52)
    for node_id, node in client.nodes.items():
        stats = node.get_stats()
        policy = node.eviction_policy.name if hasattr(node, "eviction_policy") else "N/A"
        capacity = node.capacity if hasattr(node, "capacity") else "N/A"
        size = stats.get("size", 0)
        lines.append(
            f"{node_id:<20} {policy:<10} {capacity:>10} {size:>8}"
        )
    if not client.nodes:
        lines.append("(no nodes)")
    return "\n".join(lines)


def handle_topology(client: Any, args: List[str]) -> str:
    """Handle TOPOLOGY – display topology version, timestamp, and ring state."""
    topo = client.get_topology()
    # topo may be a ClusterTopology dataclass or a dict (daemon mode).
    if hasattr(topo, "version"):
        version = topo.version
        timestamp = topo.timestamp
        ring = topo.hash_ring_state
    else:
        version = topo.get("version", "?")
        timestamp = topo.get("timestamp", "?")
        ring = topo.get("hash_ring_state", [])

    lines = [
        f"Version  : {version}",
        f"Timestamp: {timestamp}",
        f"Hash ring: {', '.join(ring) if ring else '(empty)'}",
    ]
    return "\n".join(lines)


def handle_flush(client: Any, args: List[str]) -> str:
    """Handle FLUSH – delete all keys from all nodes."""
    all_keys: List[str] = []
    for node in client.nodes.values():
        # Access the internal storage dict to enumerate keys.
        # We hold no lock here but this is a CLI operation (single-user context).
        try:
            all_keys.extend(list(node._storage.keys()))
        except AttributeError:
            pass

    # De-duplicate (replication can put the same key on multiple nodes).
    unique_keys = list(dict.fromkeys(all_keys))
    for key in unique_keys:
        try:
            client.delete(key)
        except Exception:
            pass

    return green(f"Flushed {len(unique_keys)} keys")


def handle_ping(client: Any, args: List[str]) -> str:
    """Handle PING."""
    return green("PONG")


def handle_help(client: Any, args: List[str]) -> str:
    """Handle HELP – list all commands with descriptions."""
    descriptions = {
        "SET":      "SET <key> <value> [ttl]  — store a value (optional TTL in seconds)",
        "GET":      "GET <key>                 — retrieve a value",
        "DEL":      "DEL <key>                 — delete a key",
        "EXISTS":   "EXISTS <key>              — check if a key exists (1/0)",
        "STATS":    "STATS                     — show hit/miss/eviction stats per node",
        "NODES":    "NODES                     — show capacity and policy per node",
        "TOPOLOGY": "TOPOLOGY                  — show cluster topology",
        "FLUSH":    "FLUSH                     — delete all keys from all nodes",
        "PING":     "PING                      — check connectivity (PONG)",
        "HELP":     "HELP                      — show this help message",
        "EXIT":     "EXIT / QUIT               — exit the REPL",
    }
    lines = ["Available commands:", ""]
    for cmd, desc in descriptions.items():
        if cmd == "QUIT":
            continue  # already shown under EXIT
        lines.append(f"  {desc}")
    return "\n".join(lines)


def handle_exit(client: Any, args: List[str]) -> str:
    """Handle EXIT / QUIT."""
    sys.exit(0)


# ---------------------------------------------------------------------------
# Command dispatch table
# ---------------------------------------------------------------------------

COMMANDS: Dict[str, Callable[[Any, List[str]], str]] = {
    "SET":      handle_set,
    "GET":      handle_get,
    "DEL":      handle_del,
    "EXISTS":   handle_exists,
    "STATS":    handle_stats,
    "NODES":    handle_nodes,
    "TOPOLOGY": handle_topology,
    "FLUSH":    handle_flush,
    "PING":     handle_ping,
    "HELP":     handle_help,
    "EXIT":     handle_exit,
    "QUIT":     handle_exit,
}

# ---------------------------------------------------------------------------
# REPL loop
# ---------------------------------------------------------------------------

def run_repl(client: Any, mode_description: str) -> None:
    """Run the interactive REPL loop.

    Args:
        client: A configured :class:`CacheClient` or :class:`DaemonClient`.
        mode_description: Human-readable connection mode string for the banner.
    """
    colorama_init()

    # Print startup banner
    print(f"isCache CLI v{_VERSION}")
    print(f"Mode: {mode_description}")
    print("Type HELP for available commands.")
    print()

    session: PromptSession = PromptSession(
        completer=WordCompleter(list(COMMANDS.keys()), ignore_case=True)
    )

    while True:
        try:
            line: str = session.prompt("iscache> ")
        except (EOFError, KeyboardInterrupt):
            # Ctrl-D / Ctrl-C → clean exit
            print()
            sys.exit(0)

        line = line.strip()
        if not line:
            continue

        tokens = line.split()
        cmd = tokens[0].upper()
        args = tokens[1:]

        handler = COMMANDS.get(cmd)
        if handler is None:
            print(red(f"Unknown command: {cmd}. Type HELP for available commands."))
            continue

        try:
            output = handler(client, args)
            print(output)
        except SystemExit:
            raise  # let EXIT / QUIT propagate
        except Exception as exc:
            print(red(str(exc)))


# ---------------------------------------------------------------------------
# Click entry point
# ---------------------------------------------------------------------------

@click.command()
@click.option("--host", default=None, help="Daemon hostname (use with --port)")
@click.option("--port", default=None, type=int, help="Daemon port (use with --host)")
@click.option("--nodes", default=None, help="Comma-separated node IDs for in-process mode")
def main(
    host: Optional[str],
    port: Optional[int],
    nodes: Optional[str],
) -> None:
    """Start the isCache interactive REPL.

    Three connection modes are supported:

    \b
    1. Default (no flags)         – in-process single-node cache
    2. --nodes n1,n2,n3           – in-process multi-node cache
    3. --host HOST --port PORT     – proxy to a running iscache-daemon
    """
    # Validate mutual exclusivity of --host / --port
    if host is not None and port is None:
        click.echo("Error: --port is required when --host is specified.", err=True)
        sys.exit(1)
    if port is not None and host is None:
        click.echo("Error: --host is required when --port is specified.", err=True)
        sys.exit(1)

    # Determine connection mode and build client
    if host is not None and port is not None:
        client: Any = DaemonClient(host, port)
        mode_description = f"daemon ({host}:{port})"
    elif nodes is not None:
        node_list = [n.strip() for n in nodes.split(",") if n.strip()]
        client = CacheClient(node_list)
        mode_description = f"nodes ({nodes})"
    else:
        client = CacheClient(["default-node"])
        mode_description = "in-process"

    run_repl(client, mode_description)


if __name__ == "__main__":
    main()
