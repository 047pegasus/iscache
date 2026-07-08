"""isCache metrics daemon - collects telemetry from connected apps."""

import json
import os
import sqlite3
import sys
import threading
import time
import uuid
from dataclasses import dataclass
from datetime import datetime, timedelta
from pathlib import Path
from typing import Dict, List, Optional


# ---------------------------------------------------------------------------
# Data models
# ---------------------------------------------------------------------------

@dataclass
class ConnectedApp:
    client_id: str
    app_name: str
    pid: int
    hostname: str
    node_list: List[str]
    registered_at: float
    last_seen: float
    status: str  # "active" | "stale"


@dataclass
class MetricBucket:
    minute: str
    hits: int
    misses: int
    evictions: int
    gets: int
    sets: int
    dels: int
    evictions_lru: int = 0
    evictions_lfu: int = 0
    evictions_ttl: int = 0


# ---------------------------------------------------------------------------
# Persistent metrics store (SQLite)
# ---------------------------------------------------------------------------

class MetricsStore:
    """SQLite-backed time-series store for per-client metrics.

    Data persists across daemon restarts. A background thread prunes buckets
    older than `retention_hours` hours every 5 minutes.
    """

    _DB_PATH = Path.home() / ".iscache" / "metrics.db"

    def __init__(self, retention_hours: int = 24) -> None:
        self._retention_hours = retention_hours
        self._lock = threading.Lock()
        self._db_path = self._DB_PATH
        self._db_path.parent.mkdir(parents=True, exist_ok=True)
        self._init_db()
        self._start_pruner()

    def _conn(self) -> sqlite3.Connection:
        conn = sqlite3.connect(str(self._db_path), check_same_thread=False)
        conn.row_factory = sqlite3.Row
        return conn

    def _init_db(self) -> None:
        with self._lock:
            conn = self._conn()
            conn.execute("""
                CREATE TABLE IF NOT EXISTS metric_buckets (
                    client_id TEXT NOT NULL,
                    minute TEXT NOT NULL,
                    hits INTEGER DEFAULT 0,
                    misses INTEGER DEFAULT 0,
                    evictions INTEGER DEFAULT 0,
                    gets INTEGER DEFAULT 0,
                    sets INTEGER DEFAULT 0,
                    dels INTEGER DEFAULT 0,
                    evictions_lru INTEGER DEFAULT 0,
                    evictions_lfu INTEGER DEFAULT 0,
                    evictions_ttl INTEGER DEFAULT 0,
                    PRIMARY KEY (client_id, minute)
                )
            """)
            conn.execute("CREATE INDEX IF NOT EXISTS idx_minute ON metric_buckets(minute)")
            conn.execute("CREATE INDEX IF NOT EXISTS idx_client ON metric_buckets(client_id)")
            conn.execute("""
                CREATE TABLE IF NOT EXISTS app_registry (
                    client_id TEXT PRIMARY KEY,
                    app_name TEXT NOT NULL,
                    hostname TEXT NOT NULL,
                    node_list TEXT NOT NULL,
                    last_seen REAL NOT NULL,
                    last_pid INTEGER NOT NULL
                )
            """)
            conn.commit()
            conn.close()

    def push(self, client_id: str, hits: int, misses: int, evictions: int,
             gets: int, sets: int, dels: int,
             evictions_lru: int = 0, evictions_lfu: int = 0, evictions_ttl: int = 0) -> None:
        minute_key = datetime.now().strftime("%Y-%m-%dT%H:%M")
        with self._lock:
            conn = self._conn()
            conn.execute("""
                INSERT INTO metric_buckets
                    (client_id, minute, hits, misses, evictions, gets, sets, dels,
                     evictions_lru, evictions_lfu, evictions_ttl)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(client_id, minute) DO UPDATE SET
                    hits = hits + excluded.hits,
                    misses = misses + excluded.misses,
                    evictions = evictions + excluded.evictions,
                    gets = gets + excluded.gets,
                    sets = sets + excluded.sets,
                    dels = dels + excluded.dels,
                    evictions_lru = evictions_lru + excluded.evictions_lru,
                    evictions_lfu = evictions_lfu + excluded.evictions_lfu,
                    evictions_ttl = evictions_ttl + excluded.evictions_ttl
            """, (client_id, minute_key, hits, misses, evictions, gets, sets, dels,
                  evictions_lru, evictions_lfu, evictions_ttl))
            conn.commit()
            conn.close()

    def get_series(self, client_id: str, limit_hours: Optional[int] = None) -> List[MetricBucket]:
        cutoff_hours = limit_hours or self._retention_hours
        cutoff = (datetime.now() - timedelta(hours=cutoff_hours)).strftime("%Y-%m-%dT%H:%M")
        with self._lock:
            conn = self._conn()
            rows = conn.execute("""
                SELECT * FROM metric_buckets
                WHERE client_id = ? AND minute >= ?
                ORDER BY minute ASC
            """, (client_id, cutoff)).fetchall()
            conn.close()
        return [MetricBucket(
            minute=r["minute"], hits=r["hits"], misses=r["misses"],
            evictions=r["evictions"], gets=r["gets"], sets=r["sets"], dels=r["dels"],
            evictions_lru=r["evictions_lru"], evictions_lfu=r["evictions_lfu"],
            evictions_ttl=r["evictions_ttl"]
        ) for r in rows]

    def get_all_series(self, limit_hours: Optional[int] = None) -> Dict[str, List[MetricBucket]]:
        """Return series for all known client_ids (including historical ones)."""
        cutoff_hours = limit_hours or self._retention_hours
        cutoff = (datetime.now() - timedelta(hours=cutoff_hours)).strftime("%Y-%m-%dT%H:%M")
        with self._lock:
            conn = self._conn()
            rows = conn.execute("""
                SELECT * FROM metric_buckets WHERE minute >= ? ORDER BY minute ASC
            """, (cutoff,)).fetchall()
            conn.close()
        result: Dict[str, List[MetricBucket]] = {}
        for r in rows:
            cid = r["client_id"]
            if cid not in result:
                result[cid] = []
            result[cid].append(MetricBucket(
                minute=r["minute"], hits=r["hits"], misses=r["misses"],
                evictions=r["evictions"], gets=r["gets"], sets=r["sets"], dels=r["dels"],
                evictions_lru=r["evictions_lru"], evictions_lfu=r["evictions_lfu"],
                evictions_ttl=r["evictions_ttl"]
            ))
        return result

    def get_summary(self) -> dict:
        cutoff = (datetime.now() - timedelta(hours=self._retention_hours)).strftime("%Y-%m-%dT%H:%M")
        with self._lock:
            conn = self._conn()
            row = conn.execute("""
                SELECT
                    SUM(hits) as total_hits, SUM(misses) as total_misses,
                    SUM(evictions) as total_evictions, SUM(gets) as total_gets,
                    SUM(sets) as total_sets, SUM(dels) as total_dels,
                    SUM(evictions_lru) as total_evictions_lru,
                    SUM(evictions_lfu) as total_evictions_lfu,
                    SUM(evictions_ttl) as total_evictions_ttl
                FROM metric_buckets WHERE minute >= ?
            """, (cutoff,)).fetchone()
            conn.close()
        return {
            "total_hits": row["total_hits"] or 0,
            "total_misses": row["total_misses"] or 0,
            "total_evictions": row["total_evictions"] or 0,
            "total_gets": row["total_gets"] or 0,
            "total_sets": row["total_sets"] or 0,
            "total_dels": row["total_dels"] or 0,
            "total_evictions_lru": row["total_evictions_lru"] or 0,
            "total_evictions_lfu": row["total_evictions_lfu"] or 0,
            "total_evictions_ttl": row["total_evictions_ttl"] or 0,
        }

    def _prune_old_data(self) -> None:
        cutoff = (datetime.now() - timedelta(hours=self._retention_hours)).strftime("%Y-%m-%dT%H:%M")
        with self._lock:
            conn = self._conn()
            conn.execute("DELETE FROM metric_buckets WHERE minute < ?", (cutoff,))
            conn.commit()
            conn.close()

    def clear_all(self) -> None:
        """Remove all rows — used by tests to reset state between runs."""
        with self._lock:
            conn = self._conn()
            conn.execute("DELETE FROM metric_buckets")
            conn.commit()
            conn.close()

    def persist_app(self, client_id: str, app_name: str, hostname: str,
                    node_list: list, pid: int, last_seen: float) -> None:
        """Upsert app metadata into the registry."""
        with self._lock:
            conn = self._conn()
            conn.execute("""
                INSERT INTO app_registry (client_id, app_name, hostname, node_list, last_seen, last_pid)
                VALUES (?, ?, ?, ?, ?, ?)
                ON CONFLICT(client_id) DO UPDATE SET
                    app_name = excluded.app_name,
                    hostname = excluded.hostname,
                    node_list = excluded.node_list,
                    last_seen = excluded.last_seen,
                    last_pid = excluded.last_pid
            """, (client_id, app_name, hostname, json.dumps(node_list), last_seen, pid))
            conn.commit()
            conn.close()

    def find_existing_client_id(self, app_name: str, hostname: str) -> Optional[str]:
        """Return the most recent client_id for a given app_name+hostname pair, if any."""
        with self._lock:
            conn = self._conn()
            row = conn.execute(
                "SELECT client_id FROM app_registry WHERE app_name = ? AND hostname = ? ORDER BY last_seen DESC LIMIT 1",
                (app_name, hostname)
            ).fetchone()
            conn.close()
        return row["client_id"] if row else None

    def get_historical_apps(self) -> list:
        """Return all apps that have ever been seen, from the registry."""
        with self._lock:
            conn = self._conn()
            rows = conn.execute("SELECT * FROM app_registry ORDER BY last_seen DESC").fetchall()
            conn.close()
        return [{
            "client_id": r["client_id"],
            "app_name": r["app_name"],
            "hostname": r["hostname"],
            "node_list": json.loads(r["node_list"]),
            "last_seen": r["last_seen"],
            "last_pid": r["last_pid"],
        } for r in rows]

    def _start_pruner(self) -> None:
        def loop():
            while True:
                time.sleep(300)  # prune every 5 minutes
                try:
                    self._prune_old_data()
                except Exception:
                    pass
        t = threading.Thread(target=loop, daemon=True, name="metrics-pruner")
        t.start()


# ---------------------------------------------------------------------------
# Module-level singletons
# ---------------------------------------------------------------------------

connected_apps: Dict[str, ConnectedApp] = {}
metrics_store = MetricsStore()


# ---------------------------------------------------------------------------
# Flask application
# ---------------------------------------------------------------------------

def _create_flask_app():
    try:
        from flask import Flask, jsonify, request, Response, stream_with_context
        from flask_cors import CORS
    except ImportError:
        return None

    app = Flask(__name__)
    CORS(app, origins=["http://localhost:6381"])

    @app.route("/register", methods=["POST"])
    def register():
        data = request.get_json(silent=True) or {}
        if not all(k in data for k in ["app_name", "pid", "hostname", "node_list"]):
            return jsonify({"error": "Missing required fields"}), 400
        now = time.time()
        # Reuse existing client_id for same app_name+hostname to prevent stale duplicates
        existing_id = metrics_store.find_existing_client_id(
            data["app_name"], data["hostname"]
        )
        client_id = existing_id if existing_id else str(uuid.uuid4())
        connected_apps[client_id] = ConnectedApp(
            client_id=client_id, app_name=data["app_name"], pid=data["pid"],
            hostname=data["hostname"], node_list=data["node_list"],
            registered_at=now, last_seen=now, status="active",
        )
        metrics_store.persist_app(
            client_id=client_id, app_name=data["app_name"],
            hostname=data["hostname"], node_list=data["node_list"],
            pid=data["pid"], last_seen=now,
        )
        return jsonify({"client_id": client_id}), 200

    @app.route("/register/<client_id>", methods=["DELETE"])
    def deregister(client_id):
        if client_id not in connected_apps:
            return jsonify({"error": "Unknown client_id"}), 404
        del connected_apps[client_id]
        return jsonify({"status": "ok"}), 200

    @app.route("/metrics", methods=["POST"])
    def post_metrics():
        data = request.get_json(silent=True) or {}
        client_id = data.get("client_id")
        if client_id not in connected_apps:
            return jsonify({"error": "Unknown client_id"}), 404
        metrics_store.push(
            client_id=client_id, hits=data.get("hits", 0), misses=data.get("misses", 0),
            evictions=data.get("evictions", 0), gets=data.get("gets", 0),
            sets=data.get("sets", 0), dels=data.get("dels", 0),
            evictions_lru=data.get("evictions_lru", 0), evictions_lfu=data.get("evictions_lfu", 0),
            evictions_ttl=data.get("evictions_ttl", 0),
        )
        return jsonify({"status": "ok"}), 200

    @app.route("/metrics/<client_id>", methods=["GET"])
    def get_metrics(client_id):
        # Return historical data even for disconnected clients
        hours = request.args.get("hours", type=int)
        series = metrics_store.get_series(client_id, limit_hours=hours)
        return jsonify([{
            "minute": b.minute, "hits": b.hits, "misses": b.misses,
            "evictions": b.evictions, "gets": b.gets, "sets": b.sets, "dels": b.dels,
            "evictions_lru": b.evictions_lru, "evictions_lfu": b.evictions_lfu,
            "evictions_ttl": b.evictions_ttl,
        } for b in series]), 200

    @app.route("/metrics", methods=["GET"])
    def get_all_metrics():
        """Return all metrics grouped by client_id (including historical)."""
        hours = request.args.get("hours", type=int)
        all_series = metrics_store.get_all_series(limit_hours=hours)
        return jsonify({
            cid: [{
                "minute": b.minute, "hits": b.hits, "misses": b.misses,
                "evictions": b.evictions, "gets": b.gets, "sets": b.sets, "dels": b.dels,
                "evictions_lru": b.evictions_lru, "evictions_lfu": b.evictions_lfu,
                "evictions_ttl": b.evictions_ttl,
            } for b in buckets]
            for cid, buckets in all_series.items()
        }), 200

    @app.route("/heartbeat", methods=["POST"])
    def heartbeat():
        data = request.get_json(silent=True) or {}
        client_id = data.get("client_id")
        if client_id not in connected_apps:
            return jsonify({"error": "Unknown client_id"}), 404
        connected_apps[client_id].last_seen = time.time()
        a = connected_apps[client_id]
        metrics_store.persist_app(
            client_id=client_id, app_name=a.app_name,
            hostname=a.hostname, node_list=a.node_list,
            pid=a.pid, last_seen=a.last_seen,
        )
        return jsonify({"status": "ok"}), 200

    @app.route("/apps", methods=["GET"])
    def get_apps():
        # Build a map of currently active apps
        active_map = {a.client_id: a for a in connected_apps.values()}
        # Get all historical apps from SQLite
        historical = metrics_store.get_historical_apps()
        seen_ids = set()
        apps_list = []
        for h in historical:
            cid = h["client_id"]
            seen_ids.add(cid)
            if cid in active_map:
                a = active_map[cid]
                apps_list.append({
                    "client_id": a.client_id, "app_name": a.app_name, "pid": a.pid,
                    "hostname": a.hostname, "node_list": a.node_list,
                    "last_seen": datetime.fromtimestamp(a.last_seen).isoformat(),
                    "status": a.status,
                })
            else:
                # Historical but not currently connected — show as stale
                apps_list.append({
                    "client_id": cid, "app_name": h["app_name"], "pid": h["last_pid"],
                    "hostname": h["hostname"], "node_list": h["node_list"],
                    "last_seen": datetime.fromtimestamp(h["last_seen"]).isoformat(),
                    "status": "stale",
                })
        # Also include any active apps not yet in history (just registered)
        for cid, a in active_map.items():
            if cid not in seen_ids:
                apps_list.append({
                    "client_id": a.client_id, "app_name": a.app_name, "pid": a.pid,
                    "hostname": a.hostname, "node_list": a.node_list,
                    "last_seen": datetime.fromtimestamp(a.last_seen).isoformat(),
                    "status": a.status,
                })
        return jsonify(apps_list), 200

    @app.route("/summary", methods=["GET"])
    def get_summary():
        summary = metrics_store.get_summary()
        active_count = sum(1 for a in connected_apps.values() if a.status == "active")
        summary["connected_apps_count"] = active_count
        summary["retention_hours"] = metrics_store._retention_hours
        return jsonify(summary), 200

    @app.route("/stream")
    def stream():
        def gen():
            while True:
                summary = metrics_store.get_summary()
                active_count = sum(1 for a in connected_apps.values() if a.status == "active")
                summary["connected_apps_count"] = active_count
                apps_list = [{
                    "client_id": a.client_id, "app_name": a.app_name, "pid": a.pid,
                    "hostname": a.hostname, "node_list": a.node_list,
                    "last_seen": datetime.fromtimestamp(a.last_seen).isoformat(),
                    "status": a.status
                } for a in connected_apps.values()]
                payload = json.dumps({"summary": summary, "apps": apps_list})
                yield f"data: {payload}\n\n"
                time.sleep(2)
        return Response(stream_with_context(gen()), mimetype="text/event-stream",
            headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no",
                     "Access-Control-Allow-Origin": "*"})

    return app


flask_app = _create_flask_app()


# ---------------------------------------------------------------------------
# Stale-detection background thread
# ---------------------------------------------------------------------------

def _stale_detection_loop():
    while True:
        time.sleep(5)
        now = time.time()
        for a in list(connected_apps.values()):
            a.status = "stale" if now - a.last_seen > 15 else "active"


threading.Thread(target=_stale_detection_loop, daemon=True, name="stale-detector").start()


# ---------------------------------------------------------------------------
# Entry point
# ---------------------------------------------------------------------------

def main():
    try:
        import flask, flask_cors, click  # noqa
    except ImportError:
        print("iscache[dashboard] is required: pip install iscache[dashboard]")
        sys.exit(1)

    import click as _click

    @_click.command()
    @_click.option("--port", default=6380, type=int, help="Port (default 6380)")
    @_click.option("--retention-hours", default=24, type=int,
                   help="How many hours of metrics to retain (default 24)")
    @_click.option("--db-path", default=None, type=str,
                   help="Path to SQLite database file (default ~/.iscache/metrics.db)")
    def _main(port, retention_hours, db_path):
        """Start the isCache metrics daemon."""
        global metrics_store
        metrics_store = MetricsStore(retention_hours=retention_hours)
        if db_path:
            metrics_store._db_path = Path(db_path)
            metrics_store._db_path.parent.mkdir(parents=True, exist_ok=True)
            metrics_store._init_db()
        print(f"isCache daemon starting on port {port}")
        print(f"Metrics DB: {metrics_store._db_path}")
        print(f"Retention: {retention_hours} hours")
        flask_app.run(host="0.0.0.0", port=port, debug=False)

    _main()
