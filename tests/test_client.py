"""Tests for CacheClient core operations (tasks 9.1-9.4)."""

import pytest
from unittest.mock import patch, MagicMock

from iscache.client import CacheClient
from iscache.exceptions import (
    CacheException,
    ConfigurationException,
    NodeUnreachableException,
)
from iscache.models import EvictionPolicy


# ---------------------------------------------------------------------------
# Task 9.1 - Initialization and topology management
# ---------------------------------------------------------------------------

class TestClientInitialization:
    """Tests for __init__ covering valid and invalid parameters."""

    def test_init_single_node(self):
        """Client initializes with a single node address."""
        client = CacheClient(["node1"])
        assert len(client.nodes) == 1
        assert "node1" in client.nodes

    def test_init_multiple_nodes(self):
        """Client initializes with multiple node addresses."""
        client = CacheClient(["nodeA", "nodeB", "nodeC"], replication_factor=2)
        assert len(client.nodes) == 3

    def test_init_default_replication_factor(self):
        """Default replication factor is 2."""
        client = CacheClient(["nodeA", "nodeB"])
        assert client.replication_factor == 2

    def test_init_custom_replication_factor(self):
        """Custom replication factor is stored correctly."""
        client = CacheClient(["n1", "n2", "n3"], replication_factor=3)
        assert client.replication_factor == 3

    def test_init_empty_node_addresses_raises(self):
        """Empty node_addresses raises ConfigurationException."""
        with pytest.raises(ConfigurationException):
            CacheClient([])

    def test_init_none_node_addresses_raises(self):
        """None for node_addresses raises ConfigurationException."""
        with pytest.raises((ConfigurationException, TypeError)):
            CacheClient(None)

    def test_init_replication_factor_zero_raises(self):
        """replication_factor=0 raises ConfigurationException."""
        with pytest.raises(ConfigurationException):
            CacheClient(["node1"], replication_factor=0)

    def test_init_replication_factor_negative_raises(self):
        """Negative replication_factor raises ConfigurationException."""
        with pytest.raises(ConfigurationException):
            CacheClient(["node1"], replication_factor=-1)

    def test_init_creates_hash_ring(self):
        """Client creates and populates a ConsistentHashRing."""
        client = CacheClient(["n1", "n2"])
        assert client.hash_ring is not None
        # hash_ring should be able to find a node for any key
        node = client.hash_ring.get_node("some-key")
        assert node in ("n1", "n2")

    def test_init_creates_replication_manager(self):
        """Client creates a ReplicationManager."""
        client = CacheClient(["n1", "n2"])
        assert client.replication_manager is not None

    def test_init_node_has_lru_policy(self):
        """Nodes are created with LRU eviction policy."""
        client = CacheClient(["node1"])
        node = client.nodes["node1"]
        assert node.eviction_policy == EvictionPolicy.LRU

    def test_init_node_has_capacity_1000(self):
        """Nodes are created with capacity 1000."""
        client = CacheClient(["node1"])
        node = client.nodes["node1"]
        assert node.capacity == 1000


# ---------------------------------------------------------------------------
# Task 9.2 - get operation with failover
# ---------------------------------------------------------------------------

class TestClientGet:
    """Tests for the get() method."""

    def test_get_existing_key_returns_value(self):
        """get returns the correct value for a key that has been set."""
        client = CacheClient(["n1", "n2"], replication_factor=1)
        client.set("hello", "world")
        assert client.get("hello") == "world"

    def test_get_nonexistent_key_returns_none(self):
        """get returns None for a key that was never set."""
        client = CacheClient(["n1"])
        result = client.get("does-not-exist")
        assert result is None

    def test_get_after_delete_returns_none(self):
        """get returns None for a key that was deleted."""
        client = CacheClient(["n1", "n2"], replication_factor=2)
        client.set("temp", 42)
        client.delete("temp")
        assert client.get("temp") is None

    def test_get_various_value_types(self):
        """get correctly returns different value types."""
        client = CacheClient(["n1"])
        client.set("int_key", 123)
        client.set("list_key", [1, 2, 3])
        client.set("dict_key", {"a": 1})

        assert client.get("int_key") == 123
        assert client.get("list_key") == [1, 2, 3]
        assert client.get("dict_key") == {"a": 1}

    def test_get_fails_over_to_replica_when_primary_unavailable(self):
        """get tries replicas when primary node raises an exception."""
        client = CacheClient(["primary", "replica"], replication_factor=2)

        # Set value so it lives on the nodes
        client.set("failover-key", "replica-value")

        # Find which node is primary for this key
        node_ids = client.hash_ring.get_nodes("failover-key", 2)
        assert len(node_ids) >= 1
        primary_id = node_ids[0]

        # Patch the primary node's get to raise an exception, simulating unavailability
        original_get = client.nodes[primary_id].get
        with patch.object(client.nodes[primary_id], "get", side_effect=Exception("Node down")):
            result = client.get("failover-key")

        # If there was a replica, the value should be returned from it
        if len(node_ids) > 1:
            assert result == "replica-value"

    def test_get_raises_node_unreachable_when_all_nodes_fail(self):
        """get raises NodeUnreachableException when all nodes raise exceptions."""
        client = CacheClient(["n1", "n2"], replication_factor=2)
        client.set("key", "value")

        # Make all nodes' get method raise
        for node in client.nodes.values():
            node.get = MagicMock(side_effect=Exception("Unavailable"))

        with pytest.raises(NodeUnreachableException):
            client.get("key")

    def test_get_empty_ring_raises_node_unreachable(self):
        """get raises NodeUnreachableException if hash ring returns no nodes."""
        client = CacheClient(["n1"])
        # Remove all nodes from the ring
        client.hash_ring.remove_node("n1")
        with pytest.raises(NodeUnreachableException):
            client.get("any-key")


# ---------------------------------------------------------------------------
# Task 9.3 - set operation with replication
# ---------------------------------------------------------------------------

class TestClientSet:
    """Tests for the set() method."""

    def test_set_returns_true(self):
        """set returns True on successful storage."""
        client = CacheClient(["n1"])
        result = client.set("key1", "value1")
        assert result is True

    def test_set_stores_on_primary_node(self):
        """set stores the value on the primary node."""
        client = CacheClient(["n1", "n2"], replication_factor=1)
        client.set("mykey", "myvalue")
        # Verify value retrievable from primary
        primary_id = client.hash_ring.get_node("mykey")
        assert client.nodes[primary_id].get("mykey") == "myvalue"

    def test_set_replicates_to_all_replica_nodes(self):
        """set stores value on all nodes up to replication_factor."""
        client = CacheClient(["n1", "n2", "n3"], replication_factor=3)
        client.set("replicated-key", "replicated-value")

        node_ids = client.hash_ring.get_nodes("replicated-key", 3)
        # All three nodes should have the value
        found_count = sum(
            1 for nid in node_ids
            if client.nodes.get(nid) and client.nodes[nid].get("replicated-key") == "replicated-value"
        )
        assert found_count == len(node_ids)

    def test_set_overwrites_existing_key(self):
        """set updates the value for an existing key."""
        client = CacheClient(["n1"])
        client.set("update-key", "original")
        client.set("update-key", "updated")
        assert client.get("update-key") == "updated"

    def test_set_raises_cache_exception_on_replication_failure(self):
        """set raises CacheException when replication completely fails."""
        client = CacheClient(["n1"])
        # Mock replicate_set to return False
        client.replication_manager.replicate_set = MagicMock(return_value=False)
        with pytest.raises(CacheException):
            client.set("key", "value")

    def test_set_accepts_none_value(self):
        """set can store None as a value."""
        client = CacheClient(["n1"])
        result = client.set("none-key", None)
        assert result is True

    def test_set_with_ttl_parameter(self):
        """set accepts an optional ttl parameter without error."""
        client = CacheClient(["n1"])
        result = client.set("ttl-key", "val", ttl=60)
        assert result is True


# ---------------------------------------------------------------------------
# Task 9.4 - delete operation with replication
# ---------------------------------------------------------------------------

class TestClientDelete:
    """Tests for the delete() method."""

    def test_delete_returns_true(self):
        """delete returns True when called."""
        client = CacheClient(["n1"])
        client.set("del-key", "del-value")
        result = client.delete("del-key")
        assert result is True

    def test_delete_removes_key_from_primary(self):
        """delete removes the key from the primary node."""
        client = CacheClient(["n1", "n2"], replication_factor=1)
        client.set("del-primary", "val")
        client.delete("del-primary")
        primary_id = client.hash_ring.get_node("del-primary")
        assert client.nodes[primary_id].get("del-primary") is None

    def test_delete_removes_from_all_replicas(self):
        """delete removes key from all replica nodes."""
        client = CacheClient(["n1", "n2", "n3"], replication_factor=3)
        client.set("multi-rep", "value")
        client.delete("multi-rep")

        node_ids = client.hash_ring.get_nodes("multi-rep", 3)
        for nid in node_ids:
            node = client.nodes.get(nid)
            if node:
                assert node.get("multi-rep") is None, f"Key still exists on node {nid}"

    def test_delete_nonexistent_key_returns_true(self):
        """delete returns True even for keys that were never set."""
        client = CacheClient(["n1"])
        # ReplicationManager.replicate_delete always returns True
        result = client.delete("never-set-key")
        assert result is True

    def test_delete_then_get_returns_none(self):
        """After delete, get returns None for the same key."""
        client = CacheClient(["n1", "n2"], replication_factor=2)
        client.set("cycle-key", "cycle-value")
        assert client.get("cycle-key") == "cycle-value"
        client.delete("cycle-key")
        assert client.get("cycle-key") is None


# ---------------------------------------------------------------------------
# Error handling edge cases
# ---------------------------------------------------------------------------

class TestClientErrorHandling:
    """Tests for error handling scenarios."""

    def test_set_then_get_round_trip(self):
        """Full set-get round trip returns original value."""
        client = CacheClient(["n1", "n2"], replication_factor=2)
        for k, v in [("k1", "v1"), ("k2", 42), ("k3", [1, 2, 3])]:
            client.set(k, v)
            assert client.get(k) == v

    def test_multiple_keys_route_independently(self):
        """Different keys can route to different nodes without interfering."""
        client = CacheClient(["n1", "n2", "n3"], replication_factor=1)
        keys = ["alpha", "beta", "gamma", "delta", "epsilon"]
        for k in keys:
            client.set(k, f"value-{k}")

        for k in keys:
            assert client.get(k) == f"value-{k}"

    def test_single_node_client_works(self):
        """Client works with a single node."""
        client = CacheClient(["solo-node"], replication_factor=1)
        client.set("solo-key", "solo-value")
        assert client.get("solo-key") == "solo-value"
        client.delete("solo-key")
        assert client.get("solo-key") is None

    def test_replication_factor_1_no_replicas(self):
        """Replication factor of 1 stores only on primary (no replicas)."""
        client = CacheClient(["n1", "n2", "n3"], replication_factor=1)
        client.set("single-rep", "val")

        primary_id = client.hash_ring.get_node("single-rep")
        # Primary should have the value
        assert client.nodes[primary_id].get("single-rep") == "val"

        # Other nodes should NOT have the value
        for nid, node in client.nodes.items():
            if nid != primary_id:
                assert node.get("single-rep") is None
