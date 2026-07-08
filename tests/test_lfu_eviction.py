"""Unit tests for LFU eviction policy."""

import pytest
import time
from iscache.node import CacheNode
from iscache.models import EvictionPolicy


class TestLFUEviction:
    """Test LFU (Least Frequently Used) eviction behavior."""
    
    def test_lfu_tracks_access_count(self):
        """Test that LFU policy tracks access frequency."""
        node = CacheNode("node1", capacity=3, eviction_policy=EvictionPolicy.LFU)
        
        # Set three entries
        node.set("key1", "value1")
        node.set("key2", "value2")
        node.set("key3", "value3")
        
        # Access key1 multiple times
        node.get("key1")
        node.get("key1")
        node.get("key1")
        
        # Access key2 once
        node.get("key2")
        
        # key3 has not been accessed (access_count = 0)
        # key2 has been accessed once (access_count = 1)
        # key1 has been accessed three times (access_count = 3)
        
        # Add a new key, should evict key3 (lowest access_count)
        node.set("key4", "value4")
        
        # Verify key3 was evicted
        assert node.get("key3") is None
        
        # Verify other keys still exist
        assert node.get("key1") == "value1"
        assert node.get("key2") == "value2"
        assert node.get("key4") == "value4"
    
    def test_lfu_evicts_lowest_frequency(self):
        """Test that LFU evicts the entry with lowest access frequency."""
        node = CacheNode("node1", capacity=2, eviction_policy=EvictionPolicy.LFU)
        
        # Set two entries
        node.set("key1", "value1")
        node.set("key2", "value2")
        
        # Access key1 five times
        for _ in range(5):
            node.get("key1")
        
        # Access key2 twice
        for _ in range(2):
            node.get("key2")
        
        # Add new entry, should evict key2 (lower frequency)
        node.set("key3", "value3")
        
        assert node.get("key2") is None
        assert node.get("key1") == "value1"
        assert node.get("key3") == "value3"
    
    def test_lfu_tie_breaking_by_oldest_created(self):
        """Test that LFU breaks ties by evicting oldest entry."""
        node = CacheNode("node1", capacity=3, eviction_policy=EvictionPolicy.LFU)
        
        # Set three entries with small delays to ensure different created_at times
        node.set("key1", "value1")
        time.sleep(0.001)
        node.set("key2", "value2")
        time.sleep(0.001)
        node.set("key3", "value3")
        
        # Don't access any keys, they all have access_count = 0
        # When we add a new key, it should evict key1 (oldest)
        node.set("key4", "value4")
        
        assert node.get("key1") is None
        assert node.get("key2") == "value2"
        assert node.get("key3") == "value3"
        assert node.get("key4") == "value4"
    
    def test_lfu_new_entry_starts_with_zero_access_count(self):
        """Test that new entries have access_count initialized to 0."""
        node = CacheNode("node1", capacity=2, eviction_policy=EvictionPolicy.LFU)
        
        # Set first entry and access it
        node.set("key1", "value1")
        node.get("key1")  # access_count = 1
        
        # Set second entry (access_count = 0)
        node.set("key2", "value2")
        
        # Add third entry, should evict key2 (access_count = 0, newer than key1)
        # Actually, key2 is newer, so when both have access_count = 0, key1 (older) would be evicted
        # But key1 has access_count = 1, so key2 (access_count = 0) is evicted
        node.set("key3", "value3")
        
        assert node.get("key2") is None
        assert node.get("key1") == "value1"
        assert node.get("key3") == "value3"
    
    def test_lfu_get_increments_access_count(self):
        """Test that get operation increments access_count."""
        node = CacheNode("node1", capacity=2, eviction_policy=EvictionPolicy.LFU)
        
        node.set("key1", "value1")
        node.set("key2", "value2")
        
        # Access key1 once
        node.get("key1")
        
        # Both entries have been "accessed" during get
        # key1 has access_count = 1, key2 has access_count = 0
        # Adding key3 should evict key2
        node.set("key3", "value3")
        
        assert node.get("key2") is None
        assert node.get("key1") == "value1"
        assert node.get("key3") == "value3"
    
    def test_lfu_eviction_counter_increments(self):
        """Test that eviction counter increments on LFU eviction."""
        node = CacheNode("node1", capacity=2, eviction_policy=EvictionPolicy.LFU)
        
        node.set("key1", "value1")
        node.set("key2", "value2")
        
        stats = node.get_stats()
        assert stats['evictions'] == 0
        
        # Trigger eviction
        node.set("key3", "value3")
        
        stats = node.get_stats()
        assert stats['evictions'] == 1
    
    def test_lfu_multiple_entries_same_frequency(self):
        """Test LFU behavior when multiple entries have same frequency."""
        node = CacheNode("node1", capacity=3, eviction_policy=EvictionPolicy.LFU)
        
        # Set three entries with delays
        node.set("key1", "value1")
        time.sleep(0.001)
        node.set("key2", "value2")
        time.sleep(0.001)
        node.set("key3", "value3")
        
        # Access key2 and key3 once each
        node.get("key2")
        node.get("key3")
        
        # Now key1 has access_count = 0, key2 and key3 have access_count = 1
        # Adding key4 should evict key1 (lowest frequency)
        node.set("key4", "value4")
        
        assert node.get("key1") is None
        assert node.get("key2") == "value2"
        assert node.get("key3") == "value3"
        assert node.get("key4") == "value4"
        
        # Access key2 again
        node.get("key2")
        
        # Now key2 has access_count = 2, key3 has 1, key4 has 0
        # Adding key5 should evict key4
        node.set("key5", "value5")
        
        assert node.get("key4") is None
        assert node.get("key2") == "value2"
        assert node.get("key3") == "value3"
        assert node.get("key5") == "value5"
