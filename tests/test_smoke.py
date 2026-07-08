"""Smoke test for isCache - validates end-to-end functionality."""

import pytest
import time
from iscache import CacheClient, EvictionPolicy
from iscache.node import CacheNode


class TestSmokeBasicOperations:
    """Test basic set/get/delete operations work end-to-end."""
    
    def test_simple_set_and_get(self):
        """Verify basic cache operations work."""
        client = CacheClient(["node1", "node2", "node3"], replication_factor=2)
        
        # Set a value
        result = client.set("test_key", "test_value")
        assert result is True
        
        # Get the value back
        value = client.get("test_key")
        assert value == "test_value"
        
        # Delete the key
        result = client.delete("test_key")
        assert result is True
        
        # Verify it's gone
        value = client.get("test_key")
        assert value is None
    
    def test_multiple_keys(self):
        """Verify multiple keys can be stored and retrieved."""
        client = CacheClient(["node1", "node2"], replication_factor=1)
        
        # Set multiple keys
        for i in range(10):
            client.set(f"key_{i}", f"value_{i}")
        
        # Retrieve all keys
        for i in range(10):
            value = client.get(f"key_{i}")
            assert value == f"value_{i}"
    
    def test_various_data_types(self):
        """Verify cache supports different data types."""
        client = CacheClient(["node1"], replication_factor=1)
        
        # Test string
        client.set("str_key", "hello")
        assert client.get("str_key") == "hello"
        
        # Test integer
        client.set("int_key", 42)
        assert client.get("int_key") == 42
        
        # Test list
        client.set("list_key", [1, 2, 3])
        assert client.get("list_key") == [1, 2, 3]
        
        # Test dict
        client.set("dict_key", {"a": 1, "b": 2})
        assert client.get("dict_key") == {"a": 1, "b": 2}
        
        # Test None
        client.set("none_key", None)
        assert client.get("none_key") is None


class TestSmokeFailover:
    """Test failover behavior when nodes are unavailable."""
    
    def test_failover_to_replica(self):
        """Verify get succeeds from replica when primary unavailable."""
        client = CacheClient(["node1", "node2", "node3"], replication_factor=3)
        
        # Store a key that will be replicated
        client.set("replicated_key", "replicated_value")
        
        # Find which nodes have this key
        node_ids = client.hash_ring.get_nodes("replicated_key", 3)
        assert len(node_ids) == 3
        
        # Simulate primary node failure by removing it temporarily
        primary_id = node_ids[0]
        primary_node = client.nodes[primary_id]
        del client.nodes[primary_id]
        
        try:
            # Should still be able to get from replica
            value = client.get("replicated_key")
            assert value == "replicated_value"
        finally:
            # Restore the node
            client.nodes[primary_id] = primary_node
    
    def test_replication_across_multiple_nodes(self):
        """Verify data is replicated to multiple nodes."""
        client = CacheClient(["node1", "node2", "node3", "node4"], replication_factor=3)
        
        # Set a key
        client.set("multi_replica_key", "multi_replica_value")
        
        # Get the replica nodes
        node_ids = client.hash_ring.get_nodes("multi_replica_key", 3)
        
        # Verify the key exists on all replica nodes
        replicas_with_value = 0
        for node_id in node_ids:
            node = client.nodes[node_id]
            if node.get("multi_replica_key") == "multi_replica_value":
                replicas_with_value += 1
        
        # Should be on at least 2 nodes (primary + at least 1 replica)
        assert replicas_with_value >= 2


class TestSmokeEvictionPolicies:
    """Test different eviction policies work correctly."""
    
    def test_lru_eviction(self):
        """Verify LRU eviction removes least recently used items."""
        node = CacheNode("test_node", capacity=3, eviction_policy=EvictionPolicy.LRU)
        
        # Fill cache
        node.set("key1", "value1")
        node.set("key2", "value2")
        node.set("key3", "value3")
        
        # Access key1 to make it recently used
        node.get("key1")
        
        # Add new key - should evict key2 (least recently used)
        node.set("key4", "value4")
        
        # key1, key3, key4 should exist; key2 should be evicted
        assert node.get("key1") == "value1"
        assert node.get("key2") is None  # evicted
        assert node.get("key3") == "value3"
        assert node.get("key4") == "value4"
    
    def test_lfu_eviction(self):
        """Verify LFU eviction removes least frequently used items."""
        node = CacheNode("test_node", capacity=3, eviction_policy=EvictionPolicy.LFU)
        
        # Fill cache
        node.set("key1", "value1")
        node.set("key2", "value2")
        node.set("key3", "value3")
        
        # Access key1 multiple times
        for _ in range(5):
            node.get("key1")
        
        # Access key3 twice
        for _ in range(2):
            node.get("key3")
        
        # Don't access key2 - it has lowest frequency (0)
        
        # Add new key - should evict key2 (least frequently used)
        node.set("key4", "value4")
        
        # key1, key3, key4 should exist; key2 should be evicted
        assert node.get("key1") == "value1"
        assert node.get("key2") is None  # evicted
        assert node.get("key3") == "value3"
        assert node.get("key4") == "value4"
    
    def test_ttl_eviction(self):
        """Verify TTL eviction removes expired items."""
        node = CacheNode("test_node", capacity=10, eviction_policy=EvictionPolicy.TTL, ttl_seconds=1)
        
        # Set a key with TTL
        node.set("expire_key", "expire_value")
        
        # Should exist immediately
        assert node.get("expire_key") == "expire_value"
        
        # Wait for expiration
        time.sleep(1.1)
        
        # Should be expired and return None
        assert node.get("expire_key") is None


class TestSmokeStatistics:
    """Test that statistics tracking works correctly."""
    
    def test_statistics_tracking(self):
        """Verify hit/miss/eviction statistics are tracked."""
        node = CacheNode("test_node", capacity=2, eviction_policy=EvictionPolicy.LRU)
        
        # Initial stats
        stats = node.get_stats()
        assert stats["hits"] == 0
        assert stats["misses"] == 0
        assert stats["evictions"] == 0
        assert stats["size"] == 0
        
        # Set a key
        node.set("key1", "value1")
        stats = node.get_stats()
        assert stats["size"] == 1
        
        # Hit
        node.get("key1")
        stats = node.get_stats()
        assert stats["hits"] == 1
        assert stats["misses"] == 0
        
        # Miss
        node.get("nonexistent")
        stats = node.get_stats()
        assert stats["hits"] == 1
        assert stats["misses"] == 1
        
        # Eviction
        node.set("key2", "value2")
        node.set("key3", "value3")  # triggers eviction
        stats = node.get_stats()
        assert stats["evictions"] == 1
        assert stats["size"] == 2


class TestSmokeIntegration:
    """Test complete workflows that combine multiple features."""
    
    def test_complete_distributed_cache_workflow(self):
        """Test a complete workflow with replication and failover."""
        # Create a cluster with 4 nodes and replication factor of 2
        client = CacheClient(
            ["node1", "node2", "node3", "node4"],
            replication_factor=2
        )
        
        # Store multiple keys
        data = {
            "user:1": {"name": "Alice", "age": 30},
            "user:2": {"name": "Bob", "age": 25},
            "user:3": {"name": "Charlie", "age": 35},
            "product:100": {"name": "Widget", "price": 19.99},
            "product:200": {"name": "Gadget", "price": 29.99},
        }
        
        for key, value in data.items():
            result = client.set(key, value)
            assert result is True
        
        # Retrieve all keys
        for key, expected_value in data.items():
            value = client.get(key)
            assert value == expected_value
        
        # Update a key
        client.set("user:1", {"name": "Alice", "age": 31})
        updated = client.get("user:1")
        assert updated["age"] == 31
        
        # Delete a key
        client.delete("product:100")
        assert client.get("product:100") is None
        
        # Verify other keys still exist
        assert client.get("user:1") is not None
        assert client.get("product:200") is not None
    
    def test_single_node_cluster(self):
        """Verify single-node cluster works correctly."""
        client = CacheClient(["single_node"], replication_factor=1)
        
        # Basic operations should work
        client.set("key", "value")
        assert client.get("key") == "value"
        client.delete("key")
        assert client.get("key") is None
    
    def test_capacity_management(self):
        """Verify capacity limits are enforced with eviction."""
        # Create a small capacity node
        node = CacheNode("test_node", capacity=5, eviction_policy=EvictionPolicy.LRU)
        
        # Fill to capacity
        for i in range(5):
            node.set(f"key_{i}", f"value_{i}")
        
        stats = node.get_stats()
        assert stats["size"] == 5
        assert stats["evictions"] == 0
        
        # Add more keys - should trigger evictions
        for i in range(5, 10):
            node.set(f"key_{i}", f"value_{i}")
        
        stats = node.get_stats()
        assert stats["size"] == 5  # stays at capacity
        assert stats["evictions"] == 5  # evicted 5 items


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
