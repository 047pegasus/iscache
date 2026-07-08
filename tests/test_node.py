"""Unit tests for CacheNode core storage and thread-safety."""

import pytest
import threading
import time
from datetime import datetime

from iscache.node import CacheNode
from iscache.models import EvictionPolicy
from iscache.exceptions import ConfigurationException


class TestCacheNodeInitialization:
    """Test CacheNode initialization and parameter validation."""
    
    def test_valid_initialization_lru(self):
        """Test successful initialization with LRU policy."""
        node = CacheNode(
            node_id="node1",
            capacity=100,
            eviction_policy=EvictionPolicy.LRU
        )
        assert node.node_id == "node1"
        assert node.capacity == 100
        assert node.eviction_policy == EvictionPolicy.LRU
    
    def test_valid_initialization_lfu(self):
        """Test successful initialization with LFU policy."""
        node = CacheNode(
            node_id="node2",
            capacity=50,
            eviction_policy=EvictionPolicy.LFU
        )
        assert node.node_id == "node2"
        assert node.capacity == 50
        assert node.eviction_policy == EvictionPolicy.LFU
    
    def test_valid_initialization_ttl(self):
        """Test successful initialization with TTL policy."""
        node = CacheNode(
            node_id="node3",
            capacity=75,
            eviction_policy=EvictionPolicy.TTL,
            ttl_seconds=60
        )
        assert node.node_id == "node3"
        assert node.capacity == 75
        assert node.eviction_policy == EvictionPolicy.TTL
        assert node.ttl_seconds == 60
    
    def test_invalid_node_id_empty(self):
        """Test that empty node_id raises ConfigurationException."""
        with pytest.raises(ConfigurationException, match="node_id must be a non-empty string"):
            CacheNode(
                node_id="",
                capacity=100,
                eviction_policy=EvictionPolicy.LRU
            )
    
    def test_invalid_node_id_none(self):
        """Test that None node_id raises ConfigurationException."""
        with pytest.raises(ConfigurationException, match="node_id must be a non-empty string"):
            CacheNode(
                node_id=None,
                capacity=100,
                eviction_policy=EvictionPolicy.LRU
            )
    
    def test_invalid_capacity_zero(self):
        """Test that zero capacity raises ConfigurationException."""
        with pytest.raises(ConfigurationException, match="capacity must be a positive integer"):
            CacheNode(
                node_id="node1",
                capacity=0,
                eviction_policy=EvictionPolicy.LRU
            )
    
    def test_invalid_capacity_negative(self):
        """Test that negative capacity raises ConfigurationException."""
        with pytest.raises(ConfigurationException, match="capacity must be a positive integer"):
            CacheNode(
                node_id="node1",
                capacity=-10,
                eviction_policy=EvictionPolicy.LRU
            )
    
    def test_invalid_eviction_policy(self):
        """Test that invalid eviction policy raises ConfigurationException."""
        with pytest.raises(ConfigurationException, match="eviction_policy must be an EvictionPolicy enum"):
            CacheNode(
                node_id="node1",
                capacity=100,
                eviction_policy="lru"  # String instead of enum
            )
    
    def test_ttl_policy_without_ttl_seconds(self):
        """Test that TTL policy without ttl_seconds raises ConfigurationException."""
        with pytest.raises(ConfigurationException, match="ttl_seconds is required when using TTL eviction policy"):
            CacheNode(
                node_id="node1",
                capacity=100,
                eviction_policy=EvictionPolicy.TTL
            )
    
    def test_ttl_policy_with_negative_ttl(self):
        """Test that TTL policy with negative ttl_seconds raises ConfigurationException."""
        with pytest.raises(ConfigurationException, match="ttl_seconds must be a non-negative integer"):
            CacheNode(
                node_id="node1",
                capacity=100,
                eviction_policy=EvictionPolicy.TTL,
                ttl_seconds=-5
            )


class TestCacheNodeBasicOperations:
    """Test basic get, set, delete operations."""
    
    def test_set_and_get(self):
        """Test setting and getting a value."""
        node = CacheNode("node1", capacity=10, eviction_policy=EvictionPolicy.LRU)
        
        result = node.set("key1", "value1")
        assert result is True
        
        value = node.get("key1")
        assert value == "value1"
    
    def test_get_nonexistent_key(self):
        """Test getting a non-existent key returns None."""
        node = CacheNode("node1", capacity=10, eviction_policy=EvictionPolicy.LRU)
        
        value = node.get("nonexistent")
        assert value is None
    
    def test_set_update_existing_key(self):
        """Test updating an existing key."""
        node = CacheNode("node1", capacity=10, eviction_policy=EvictionPolicy.LRU)
        
        node.set("key1", "value1")
        node.set("key1", "value2")
        
        value = node.get("key1")
        assert value == "value2"
    
    def test_delete_existing_key(self):
        """Test deleting an existing key."""
        node = CacheNode("node1", capacity=10, eviction_policy=EvictionPolicy.LRU)
        
        node.set("key1", "value1")
        result = node.delete("key1")
        
        assert result is True
        assert node.get("key1") is None
    
    def test_delete_nonexistent_key(self):
        """Test deleting a non-existent key returns False."""
        node = CacheNode("node1", capacity=10, eviction_policy=EvictionPolicy.LRU)
        
        result = node.delete("nonexistent")
        assert result is False
    
    def test_multiple_keys(self):
        """Test storing multiple different keys."""
        node = CacheNode("node1", capacity=10, eviction_policy=EvictionPolicy.LRU)
        
        node.set("key1", "value1")
        node.set("key2", "value2")
        node.set("key3", "value3")
        
        assert node.get("key1") == "value1"
        assert node.get("key2") == "value2"
        assert node.get("key3") == "value3"


class TestCacheNodeStatistics:
    """Test statistics tracking functionality."""
    
    def test_initial_stats(self):
        """Test that initial statistics are all zero."""
        node = CacheNode("node1", capacity=10, eviction_policy=EvictionPolicy.LRU)
        
        stats = node.get_stats()
        assert stats['hits'] == 0
        assert stats['misses'] == 0
        assert stats['evictions'] == 0
        assert stats['size'] == 0
    
    def test_stats_after_set(self):
        """Test that size increases after set."""
        node = CacheNode("node1", capacity=10, eviction_policy=EvictionPolicy.LRU)
        
        node.set("key1", "value1")
        node.set("key2", "value2")
        
        stats = node.get_stats()
        assert stats['size'] == 2
    
    def test_stats_hits(self):
        """Test that hits counter increments on successful get."""
        node = CacheNode("node1", capacity=10, eviction_policy=EvictionPolicy.LRU)
        
        node.set("key1", "value1")
        node.get("key1")
        node.get("key1")
        
        stats = node.get_stats()
        assert stats['hits'] == 2
    
    def test_stats_misses(self):
        """Test that misses counter increments on failed get."""
        node = CacheNode("node1", capacity=10, eviction_policy=EvictionPolicy.LRU)
        
        node.get("key1")
        node.get("key2")
        
        stats = node.get_stats()
        assert stats['misses'] == 2
    
    def test_stats_after_delete(self):
        """Test that size decreases after delete."""
        node = CacheNode("node1", capacity=10, eviction_policy=EvictionPolicy.LRU)
        
        node.set("key1", "value1")
        node.set("key2", "value2")
        node.delete("key1")
        
        stats = node.get_stats()
        assert stats['size'] == 1
    
    def test_stats_evictions(self):
        """Test that evictions counter increments when capacity exceeded."""
        node = CacheNode("node1", capacity=2, eviction_policy=EvictionPolicy.LRU)
        
        node.set("key1", "value1")
        node.set("key2", "value2")
        node.set("key3", "value3")  # This should trigger eviction
        
        stats = node.get_stats()
        assert stats['evictions'] == 1
        assert stats['size'] == 2


class TestCacheNodeCapacity:
    """Test capacity management and eviction."""
    
    def test_capacity_not_exceeded_without_eviction(self):
        """Test that entries are stored without eviction when under capacity."""
        node = CacheNode("node1", capacity=3, eviction_policy=EvictionPolicy.LRU)
        
        node.set("key1", "value1")
        node.set("key2", "value2")
        node.set("key3", "value3")
        
        stats = node.get_stats()
        assert stats['size'] == 3
        assert stats['evictions'] == 0
    
    def test_eviction_at_capacity(self):
        """Test that eviction occurs when capacity is reached."""
        node = CacheNode("node1", capacity=2, eviction_policy=EvictionPolicy.LRU)
        
        node.set("key1", "value1")
        node.set("key2", "value2")
        node.set("key3", "value3")  # Should trigger eviction
        
        stats = node.get_stats()
        assert stats['size'] == 2
        assert stats['evictions'] == 1
    
    def test_update_does_not_trigger_eviction(self):
        """Test that updating existing key doesn't trigger eviction at capacity."""
        node = CacheNode("node1", capacity=2, eviction_policy=EvictionPolicy.LRU)
        
        node.set("key1", "value1")
        node.set("key2", "value2")
        node.set("key1", "value1_updated")  # Update existing key
        
        stats = node.get_stats()
        assert stats['size'] == 2
        assert stats['evictions'] == 0
        assert node.get("key1") == "value1_updated"


class TestCacheNodeThreadSafety:
    """Test thread-safety of concurrent operations."""
    
    def test_concurrent_sets(self):
        """Test that concurrent sets from multiple threads work correctly."""
        node = CacheNode("node1", capacity=100, eviction_policy=EvictionPolicy.LRU)
        num_threads = 10
        sets_per_thread = 10
        
        def set_values(thread_id):
            for i in range(sets_per_thread):
                key = f"key_{thread_id}_{i}"
                value = f"value_{thread_id}_{i}"
                node.set(key, value)
        
        threads = []
        for i in range(num_threads):
            thread = threading.Thread(target=set_values, args=(i,))
            threads.append(thread)
            thread.start()
        
        for thread in threads:
            thread.join()
        
        stats = node.get_stats()
        assert stats['size'] == num_threads * sets_per_thread
    
    def test_concurrent_gets_and_sets(self):
        """Test that concurrent gets and sets work correctly."""
        node = CacheNode("node1", capacity=100, eviction_policy=EvictionPolicy.LRU)
        
        # Pre-populate cache
        for i in range(10):
            node.set(f"key_{i}", f"value_{i}")
        
        results = []
        
        def get_values():
            for i in range(10):
                value = node.get(f"key_{i}")
                results.append(value)
        
        def set_values():
            for i in range(10, 20):
                node.set(f"key_{i}", f"value_{i}")
        
        threads = []
        for _ in range(5):
            threads.append(threading.Thread(target=get_values))
            threads.append(threading.Thread(target=set_values))
        
        for thread in threads:
            thread.start()
        
        for thread in threads:
            thread.join()
        
        # Verify no corruption occurred
        stats = node.get_stats()
        assert stats['size'] == 20
        assert all(r is not None for r in results)
    
    def test_concurrent_evictions(self):
        """Test that concurrent operations triggering evictions are thread-safe."""
        node = CacheNode("node1", capacity=10, eviction_policy=EvictionPolicy.LRU)
        num_threads = 20
        sets_per_thread = 5
        
        def set_values(thread_id):
            for i in range(sets_per_thread):
                key = f"key_{thread_id}_{i}"
                value = f"value_{thread_id}_{i}"
                node.set(key, value)
        
        threads = []
        for i in range(num_threads):
            thread = threading.Thread(target=set_values, args=(i,))
            threads.append(thread)
            thread.start()
        
        for thread in threads:
            thread.join()
        
        stats = node.get_stats()
        # Size should equal capacity after all operations
        assert stats['size'] == 10
        # Evictions should have occurred
        assert stats['evictions'] > 0
        # Total operations were num_threads * sets_per_thread
        # Some were evicted, final size is capacity
        assert stats['evictions'] == (num_threads * sets_per_thread) - stats['size']
