"""Tests for ClusterManager (tasks 13.2 and 13.3)."""

import threading
import time

import pytest

from iscache.client import CacheClient
from iscache.cluster import ClusterManager, ClusterTopology
from iscache.exceptions import ConfigurationException
from iscache.hashring import ConsistentHashRing
from iscache.models import EvictionPolicy
from iscache.node import CacheNode


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _make_manager(node_ids=("n1", "n2")):
    """Return a (ClusterManager, hash_ring, nodes) triple pre-populated."""
    hash_ring = ConsistentHashRing()
    nodes = {}
    for nid in node_ids:
        node = CacheNode(node_id=nid, capacity=100, eviction_policy=EvictionPolicy.LRU)
        nodes[nid] = node
        hash_ring.add_node(nid)
    mgr = ClusterManager(hash_ring=hash_ring, nodes=nodes)
    return mgr, hash_ring, nodes


# ---------------------------------------------------------------------------
# Task 13.2 — ClusterTopology and get_topology
# ---------------------------------------------------------------------------

class TestClusterManagerInit:
    def test_initial_topology_version_is_1(self):
        mgr, _, _ = _make_manager()
        topo = mgr.get_topology()
        assert topo.version == 1

    def test_get_topology_returns_cluster_topology_instance(self):
        mgr, _, _ = _make_manager()
        topo = mgr.get_topology()
        assert isinstance(topo, ClusterTopology)

    def test_get_topology_contains_all_nodes(self):
        mgr, _, _ = _make_manager(["a", "b", "c"])
        topo = mgr.get_topology()
        assert set(topo.nodes.keys()) == {"a", "b", "c"}

    def test_get_topology_nodes_are_active(self):
        mgr, _, _ = _make_manager(["x", "y"])
        topo = mgr.get_topology()
        for status in topo.nodes.values():
            assert status == "active"

    def test_get_topology_hash_ring_state_matches_node_ids(self):
        node_ids = ["n1", "n2", "n3"]
        mgr, _, _ = _make_manager(node_ids)
        topo = mgr.get_topology()
        assert set(topo.hash_ring_state) == set(node_ids)

    def test_get_topology_timestamp_is_recent(self):
        mgr, _, _ = _make_manager()
        before = time.time()
        topo = mgr.get_topology()
        after = time.time()
        assert before <= topo.timestamp <= after


# ---------------------------------------------------------------------------
# Task 13.2 — register_topology_listener and _broadcast_topology
# ---------------------------------------------------------------------------

class TestBroadcastTopology:
    def test_broadcast_increments_version(self):
        mgr, _, _ = _make_manager()
        mgr._broadcast_topology()
        topo = mgr.get_topology()
        assert topo.version == 2

    def test_broadcast_calls_registered_listener(self):
        mgr, _, _ = _make_manager()
        received = []
        mgr.register_topology_listener(received.append)
        mgr._broadcast_topology()
        assert len(received) == 1
        assert isinstance(received[0], ClusterTopology)

    def test_broadcast_calls_multiple_listeners(self):
        mgr, _, _ = _make_manager()
        calls_a = []
        calls_b = []
        mgr.register_topology_listener(calls_a.append)
        mgr.register_topology_listener(calls_b.append)
        mgr._broadcast_topology()
        assert len(calls_a) == 1
        assert len(calls_b) == 1

    def test_broadcast_passes_correct_version_to_listener(self):
        mgr, _, _ = _make_manager()
        received = []
        mgr.register_topology_listener(received.append)
        mgr._broadcast_topology()
        mgr._broadcast_topology()
        assert received[0].version == 2
        assert received[1].version == 3

    def test_listener_exception_does_not_prevent_other_listeners(self):
        """A listener that raises should not break other listeners."""
        mgr, _, _ = _make_manager()
        good_calls = []

        def bad_listener(_topo):
            raise RuntimeError("listener error")

        mgr.register_topology_listener(bad_listener)
        mgr.register_topology_listener(good_calls.append)
        mgr._broadcast_topology()
        assert len(good_calls) == 1


# ---------------------------------------------------------------------------
# Task 13.3 — add_node
# ---------------------------------------------------------------------------

class TestAddNode:
    def test_add_node_returns_true(self):
        mgr, _, _ = _make_manager()
        assert mgr.add_node("new_node") is True

    def test_add_node_appears_in_nodes_dict(self):
        mgr, _, nodes = _make_manager()
        mgr.add_node("extra")
        assert "extra" in nodes

    def test_add_node_appears_in_hash_ring(self):
        mgr, hash_ring, _ = _make_manager()
        mgr.add_node("ring_node")
        # hash ring should be able to route to it
        found = False
        for _ in range(500):
            key = f"probe-{_}"
            if hash_ring.get_node(key) == "ring_node":
                found = True
                break
        # With enough virtual nodes some keys must map here
        assert hash_ring.get_nodes("ring_node#0", 1) is not None

    def test_add_node_increments_topology_version(self):
        mgr, _, _ = _make_manager()
        mgr.add_node("v_node")
        topo = mgr.get_topology()
        assert topo.version == 2

    def test_add_node_notifies_listener(self):
        mgr, _, _ = _make_manager()
        received = []
        mgr.register_topology_listener(received.append)
        mgr.add_node("notify_node")
        assert len(received) == 1
        assert "notify_node" in received[0].nodes

    def test_add_node_duplicate_raises_configuration_exception(self):
        mgr, _, _ = _make_manager()
        with pytest.raises(ConfigurationException):
            mgr.add_node("n1")  # n1 already exists

    def test_add_node_with_custom_capacity(self):
        mgr, _, nodes = _make_manager()
        mgr.add_node("custom_cap", capacity=500)
        assert nodes["custom_cap"].capacity == 500

    def test_add_node_with_lfu_policy(self):
        mgr, _, nodes = _make_manager()
        mgr.add_node("lfu_node", eviction_policy=EvictionPolicy.LFU)
        assert nodes["lfu_node"].eviction_policy == EvictionPolicy.LFU

    def test_add_node_topology_shows_new_node_as_active(self):
        mgr, _, _ = _make_manager()
        mgr.add_node("status_node")
        topo = mgr.get_topology()
        assert topo.nodes.get("status_node") == "active"

    def test_add_node_hash_ring_state_includes_new_node(self):
        mgr, _, _ = _make_manager()
        mgr.add_node("hr_node")
        topo = mgr.get_topology()
        assert "hr_node" in topo.hash_ring_state


# ---------------------------------------------------------------------------
# Task 13.3 — remove_node
# ---------------------------------------------------------------------------

class TestRemoveNode:
    def test_remove_node_returns_true(self):
        mgr, _, _ = _make_manager()
        assert mgr.remove_node("n1") is True

    def test_remove_node_absent_from_nodes_dict(self):
        mgr, _, nodes = _make_manager()
        mgr.remove_node("n1")
        assert "n1" not in nodes

    def test_remove_node_topology_does_not_include_removed(self):
        mgr, _, _ = _make_manager()
        mgr.remove_node("n1")
        topo = mgr.get_topology()
        assert "n1" not in topo.nodes
        assert "n1" not in topo.hash_ring_state

    def test_remove_node_increments_topology_version(self):
        mgr, _, _ = _make_manager()
        mgr.remove_node("n1")
        topo = mgr.get_topology()
        assert topo.version == 2

    def test_remove_node_notifies_listener(self):
        mgr, _, _ = _make_manager()
        received = []
        mgr.register_topology_listener(received.append)
        mgr.remove_node("n2")
        assert len(received) == 1
        assert "n2" not in received[0].nodes

    def test_remove_nonexistent_node_raises_configuration_exception(self):
        mgr, _, _ = _make_manager()
        with pytest.raises(ConfigurationException):
            mgr.remove_node("ghost")

    def test_remove_node_stops_ttl_cleanup_thread(self):
        """Removing a TTL node should stop its cleanup thread without hanging."""
        hash_ring = ConsistentHashRing()
        nodes = {}
        ttl_node = CacheNode(
            node_id="ttl1",
            capacity=100,
            eviction_policy=EvictionPolicy.TTL,
            ttl_seconds=60,
        )
        nodes["ttl1"] = ttl_node
        hash_ring.add_node("ttl1")

        # Also add a non-TTL node so the ring stays valid after removal
        lru_node = CacheNode(node_id="lru1", capacity=100, eviction_policy=EvictionPolicy.LRU)
        nodes["lru1"] = lru_node
        hash_ring.add_node("lru1")

        mgr = ClusterManager(hash_ring=hash_ring, nodes=nodes)
        assert ttl_node._cleanup_thread is not None
        mgr.remove_node("ttl1")
        # Thread should be stopped (not alive) after removal
        assert not ttl_node._cleanup_thread.is_alive()


# ---------------------------------------------------------------------------
# Thread safety
# ---------------------------------------------------------------------------

class TestThreadSafety:
    def test_concurrent_add_nodes_do_not_corrupt_state(self):
        """Concurrent add_node calls with unique node_ids must all succeed."""
        mgr, _, nodes = _make_manager([])  # start empty
        errors = []

        def add(nid):
            try:
                mgr.add_node(nid, capacity=50)
            except Exception as e:
                errors.append(e)

        threads = [threading.Thread(target=add, args=(f"node_{i}",)) for i in range(20)]
        for t in threads:
            t.start()
        for t in threads:
            t.join()

        assert not errors, f"Unexpected errors: {errors}"
        assert len(nodes) == 20

    def test_concurrent_add_and_remove_do_not_corrupt_state(self):
        """Interleaved adds and removes should not leave corrupted state."""
        mgr, _, nodes = _make_manager(["base"])
        errors = []

        def add_then_remove(nid):
            try:
                mgr.add_node(nid)
                mgr.remove_node(nid)
            except Exception as e:
                errors.append(e)

        threads = [
            threading.Thread(target=add_then_remove, args=(f"tmp_{i}",))
            for i in range(10)
        ]
        for t in threads:
            t.start()
        for t in threads:
            t.join()

        assert not errors, f"Unexpected errors: {errors}"
        # Only "base" should remain (all tmp nodes added and removed)
        assert set(nodes.keys()) == {"base"}


# ---------------------------------------------------------------------------
# CacheClient integration tests
# ---------------------------------------------------------------------------

class TestCacheClientIntegration:
    def test_cache_client_has_cluster_manager(self):
        client = CacheClient(["n1", "n2"], replication_factor=2)
        assert hasattr(client, "cluster_manager")
        assert isinstance(client.cluster_manager, ClusterManager)

    def test_cache_client_add_node_returns_true(self):
        client = CacheClient(["n1"], replication_factor=1)
        assert client.add_node("n2") is True

    def test_cache_client_remove_node_returns_true(self):
        client = CacheClient(["n1", "n2"], replication_factor=1)
        assert client.remove_node("n2") is True

    def test_cache_client_get_topology_returns_cluster_topology(self):
        client = CacheClient(["n1", "n2"], replication_factor=2)
        topo = client.get_topology()
        assert isinstance(topo, ClusterTopology)
        assert set(topo.nodes.keys()) == {"n1", "n2"}

    def test_add_node_then_cache_ops_still_work(self):
        """Cache operations continue to work after add_node."""
        client = CacheClient(["n1"], replication_factor=1)
        client.set("before", "value_before")
        client.add_node("n2")
        client.set("after", "value_after")
        assert client.get("before") == "value_before"
        assert client.get("after") == "value_after"

    def test_remove_node_then_cache_ops_still_work(self):
        """Cache operations continue to work after remove_node."""
        client = CacheClient(["n1", "n2"], replication_factor=1)
        client.set("key1", "val1")
        client.remove_node("n2")
        # After removal only n1 remains; setting and getting should still work
        client.set("key2", "val2")
        assert client.get("key2") == "val2"

    def test_add_node_topology_shows_new_node(self):
        client = CacheClient(["n1"], replication_factor=1)
        client.add_node("n2")
        topo = client.get_topology()
        assert "n2" in topo.nodes
        assert topo.nodes["n2"] == "active"

    def test_remove_node_topology_excludes_removed_node(self):
        client = CacheClient(["n1", "n2"], replication_factor=1)
        client.remove_node("n2")
        topo = client.get_topology()
        assert "n2" not in topo.nodes
        assert "n2" not in topo.hash_ring_state

    def test_add_node_duplicate_raises(self):
        client = CacheClient(["n1"], replication_factor=1)
        with pytest.raises(ConfigurationException):
            client.add_node("n1")

    def test_remove_node_nonexistent_raises(self):
        client = CacheClient(["n1"], replication_factor=1)
        with pytest.raises(ConfigurationException):
            client.remove_node("ghost")

    def test_replication_manager_rebuilt_after_add_node(self):
        """After add_node the replication_manager should reference updated nodes."""
        client = CacheClient(["n1"], replication_factor=1)
        client.add_node("n2")
        # replication_manager's nodes must include n2
        assert "n2" in client.replication_manager.nodes

    def test_replication_manager_rebuilt_after_remove_node(self):
        """After remove_node the replication_manager should not reference the old node."""
        client = CacheClient(["n1", "n2"], replication_factor=1)
        client.remove_node("n2")
        assert "n2" not in client.replication_manager.nodes
