"""Tests for iscache/daemon.py — Flask routes and MetricsStore."""

import time
import pytest

# ---------------------------------------------------------------------------
# Fixtures
# ---------------------------------------------------------------------------


@pytest.fixture(autouse=True)
def clear_state():
    """Wipe module-level state before every test to keep tests isolated."""
    from iscache import daemon as _daemon

    _daemon.connected_apps.clear()
    _daemon.metrics_store.clear_all()
    yield
    _daemon.connected_apps.clear()
    _daemon.metrics_store.clear_all()


@pytest.fixture()
def client():
    """Return a Flask test client for the daemon app."""
    from iscache.daemon import flask_app

    flask_app.config["TESTING"] = True
    with flask_app.test_client() as c:
        yield c


# ---------------------------------------------------------------------------
# Helper
# ---------------------------------------------------------------------------

def _register(client, app_name="my-app", pid=1234, hostname="host1", node_list=None):
    """Register an app and return the parsed JSON response."""
    if node_list is None:
        node_list = ["node-1", "node-2"]
    resp = client.post(
        "/register",
        json={"app_name": app_name, "pid": pid, "hostname": hostname, "node_list": node_list},
    )
    return resp


# ---------------------------------------------------------------------------
# POST /register
# ---------------------------------------------------------------------------


def test_register_valid_returns_200_with_client_id(client):
    resp = _register(client)
    assert resp.status_code == 200
    data = resp.get_json()
    assert "client_id" in data
    assert isinstance(data["client_id"], str)
    assert len(data["client_id"]) > 0


def test_register_missing_field_returns_400(client):
    # Missing 'hostname'
    resp = client.post(
        "/register",
        json={"app_name": "x", "pid": 1, "node_list": []},
    )
    assert resp.status_code == 400
    data = resp.get_json()
    assert "error" in data


def test_register_empty_body_returns_400(client):
    resp = client.post("/register", json={})
    assert resp.status_code == 400


def test_register_stores_app_in_connected_apps(client):
    from iscache.daemon import connected_apps

    resp = _register(client, app_name="test-app")
    cid = resp.get_json()["client_id"]
    assert cid in connected_apps
    assert connected_apps[cid].app_name == "test-app"


# ---------------------------------------------------------------------------
# POST /metrics
# ---------------------------------------------------------------------------

def test_post_metrics_valid_returns_200(client):
    cid = _register(client).get_json()["client_id"]
    resp = client.post(
        "/metrics",
        json={"client_id": cid, "hits": 10, "misses": 2, "evictions": 0,
              "gets": 12, "sets": 5, "dels": 1},
    )
    assert resp.status_code == 200
    assert resp.get_json() == {"status": "ok"}


def test_post_metrics_unknown_client_returns_404(client):
    resp = client.post(
        "/metrics",
        json={"client_id": "nonexistent", "hits": 1, "misses": 0,
              "evictions": 0, "gets": 1, "sets": 0, "dels": 0},
    )
    assert resp.status_code == 404
    assert "error" in resp.get_json()


# ---------------------------------------------------------------------------
# POST /heartbeat
# ---------------------------------------------------------------------------

def test_heartbeat_valid_returns_200_and_updates_last_seen(client):
    from iscache.daemon import connected_apps

    cid = _register(client).get_json()["client_id"]
    old_last_seen = connected_apps[cid].last_seen

    # Ensure a measurable time gap
    time.sleep(0.05)

    resp = client.post("/heartbeat", json={"client_id": cid})
    assert resp.status_code == 200
    assert resp.get_json() == {"status": "ok"}
    assert connected_apps[cid].last_seen >= old_last_seen


def test_heartbeat_unknown_client_returns_404(client):
    resp = client.post("/heartbeat", json={"client_id": "ghost"})
    assert resp.status_code == 404
    assert "error" in resp.get_json()


# ---------------------------------------------------------------------------
# GET /apps
# ---------------------------------------------------------------------------

def test_get_apps_returns_all_registered(client):
    _register(client, app_name="app-a", pid=100)
    _register(client, app_name="app-b", pid=200)

    resp = client.get("/apps")
    assert resp.status_code == 200
    apps = resp.get_json()
    assert isinstance(apps, list)
    assert len(apps) == 2
    names = {a["app_name"] for a in apps}
    assert names == {"app-a", "app-b"}


def test_get_apps_empty_returns_empty_list(client):
    resp = client.get("/apps")
    assert resp.status_code == 200
    assert resp.get_json() == []


def test_get_apps_contains_required_fields(client):
    _register(client)
    resp = client.get("/apps")
    app = resp.get_json()[0]
    for field in ("client_id", "app_name", "pid", "hostname", "node_list", "last_seen", "status"):
        assert field in app, f"Missing field: {field}"


# ---------------------------------------------------------------------------
# GET /metrics/<client_id>
# ---------------------------------------------------------------------------

def test_get_metrics_valid_returns_buckets_list(client):
    cid = _register(client).get_json()["client_id"]
    client.post(
        "/metrics",
        json={"client_id": cid, "hits": 5, "misses": 1, "evictions": 0,
              "gets": 6, "sets": 2, "dels": 0},
    )
    resp = client.get(f"/metrics/{cid}")
    assert resp.status_code == 200
    buckets = resp.get_json()
    assert isinstance(buckets, list)
    assert len(buckets) == 1
    assert buckets[0]["hits"] == 5


def test_get_metrics_unknown_client_returns_empty_list(client):
    # SQLite-backed store returns an empty list for unknown clients (no 404),
    # since historical data may exist even for disconnected clients.
    resp = client.get("/metrics/does-not-exist")
    assert resp.status_code == 200
    assert resp.get_json() == []


def test_get_metrics_no_pushes_returns_empty_list(client):
    cid = _register(client).get_json()["client_id"]
    resp = client.get(f"/metrics/{cid}")
    assert resp.status_code == 200
    assert resp.get_json() == []


# ---------------------------------------------------------------------------
# GET /summary
# ---------------------------------------------------------------------------

def test_get_summary_returns_totals_and_connected_apps_count(client):
    cid = _register(client).get_json()["client_id"]
    client.post(
        "/metrics",
        json={"client_id": cid, "hits": 10, "misses": 2, "evictions": 1,
              "gets": 12, "sets": 5, "dels": 3},
    )

    resp = client.get("/summary")
    assert resp.status_code == 200
    data = resp.get_json()

    assert data["total_hits"] == 10
    assert data["total_misses"] == 2
    assert data["total_evictions"] == 1
    assert data["total_gets"] == 12
    assert data["total_sets"] == 5
    assert data["total_dels"] == 3
    assert data["connected_apps_count"] == 1


def test_get_summary_counts_only_active_apps(client):
    from iscache.daemon import connected_apps

    cid = _register(client).get_json()["client_id"]
    connected_apps[cid].status = "stale"

    resp = client.get("/summary")
    assert resp.get_json()["connected_apps_count"] == 0


def test_get_summary_includes_retention_hours(client):
    resp = client.get("/summary")
    assert resp.status_code == 200
    data = resp.get_json()
    assert "retention_hours" in data
    assert data["retention_hours"] == 24


# ---------------------------------------------------------------------------
# DELETE /register/<client_id>
# ---------------------------------------------------------------------------

def test_delete_register_valid_returns_200_and_removes_app(client):
    cid = _register(client).get_json()["client_id"]
    resp = client.delete(f"/register/{cid}")
    assert resp.status_code == 200
    assert resp.get_json() == {"status": "ok"}

    # App should no longer appear in GET /apps
    apps = client.get("/apps").get_json()
    assert not any(a["client_id"] == cid for a in apps)


def test_delete_register_unknown_returns_404(client):
    resp = client.delete("/register/no-such-id")
    assert resp.status_code == 404
    assert "error" in resp.get_json()


# ---------------------------------------------------------------------------
# MetricsStore unit tests
# ---------------------------------------------------------------------------

def test_metrics_store_push_same_minute_sums_into_one_bucket():
    """Two pushes in the same minute must produce exactly one bucket."""
    from iscache.daemon import MetricsStore
    import tempfile, os
    from pathlib import Path

    with tempfile.TemporaryDirectory() as tmpdir:
        store = MetricsStore()
        store._db_path = Path(tmpdir) / "test.db"
        store._init_db()
        store.push("c1", hits=5, misses=1, evictions=0, gets=6, sets=2, dels=0)
        store.push("c1", hits=3, misses=2, evictions=1, gets=5, sets=1, dels=1)

        series = store.get_series("c1")
        assert len(series) == 1
        b = series[0]
        assert b.hits == 8
        assert b.misses == 3
        assert b.evictions == 1
        assert b.gets == 11
        assert b.sets == 3
        assert b.dels == 1


def test_metrics_store_push_different_minutes_creates_two_buckets(monkeypatch):
    """Pushes with different minute keys must produce separate buckets."""
    from iscache.daemon import MetricsStore
    from datetime import datetime as _real_dt, timedelta as _real_td
    import tempfile
    from pathlib import Path

    # Minute strings to feed to push() calls only
    minute_strings = iter(["2025-01-01T10:00", "2025-01-01T10:01"])

    class _PatchedDatetime:
        """Fake datetime: now() returns a special obj whose strftime pulls from iterator,
        but subtraction (used by get_series cutoff) falls back to the real datetime."""

        class _NowResult:
            def strftime(self, fmt):
                return next(minute_strings)

            def __sub__(self, other):
                # Fallback for cutoff calculation in get_series
                return _real_dt.now() - other

        @classmethod
        def now(cls):
            return cls._NowResult()

        @staticmethod
        def fromtimestamp(ts):
            return _real_dt.fromtimestamp(ts)

    monkeypatch.setattr("iscache.daemon.datetime", _PatchedDatetime)

    with tempfile.TemporaryDirectory() as tmpdir:
        store = MetricsStore()
        store._db_path = Path(tmpdir) / "test.db"
        store._init_db()

        store.push("c1", hits=2, misses=0, evictions=0, gets=2, sets=1, dels=0)
        store.push("c1", hits=4, misses=1, evictions=0, gets=5, sets=2, dels=0)

        # Use a far-back cutoff so both 2025 minutes are within the window
        series = store.get_series("c1", limit_hours=8760)  # 1 year
        assert len(series) == 2
        assert series[0].minute == "2025-01-01T10:00"
        assert series[1].minute == "2025-01-01T10:01"


def test_metrics_store_get_series_unknown_client_returns_empty():
    from iscache.daemon import MetricsStore
    import tempfile
    from pathlib import Path

    with tempfile.TemporaryDirectory() as tmpdir:
        store = MetricsStore()
        store._db_path = Path(tmpdir) / "test.db"
        store._init_db()
        assert store.get_series("nobody") == []


def test_metrics_store_get_summary_aggregates_all_clients():
    from iscache.daemon import MetricsStore
    import tempfile
    from pathlib import Path

    with tempfile.TemporaryDirectory() as tmpdir:
        store = MetricsStore()
        store._db_path = Path(tmpdir) / "test.db"
        store._init_db()
        store.push("c1", hits=10, misses=2, evictions=1, gets=12, sets=3, dels=1)
        store.push("c2", hits=20, misses=5, evictions=0, gets=25, sets=10, dels=2)

        summary = store.get_summary()
        assert summary["total_hits"] == 30
        assert summary["total_misses"] == 7
        assert summary["total_evictions"] == 1
        assert summary["total_gets"] == 37
        assert summary["total_sets"] == 13
        assert summary["total_dels"] == 3


def test_metrics_store_clear_all_removes_all_rows():
    """clear_all() should leave the table empty."""
    from iscache.daemon import MetricsStore
    import tempfile
    from pathlib import Path

    with tempfile.TemporaryDirectory() as tmpdir:
        store = MetricsStore()
        store._db_path = Path(tmpdir) / "test.db"
        store._init_db()
        store.push("c1", hits=5, misses=1, evictions=0, gets=6, sets=2, dels=0)
        store.clear_all()
        assert store.get_series("c1") == []
        assert store.get_summary()["total_hits"] == 0
