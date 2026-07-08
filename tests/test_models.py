"""Unit tests for core data models."""

import pytest
from datetime import datetime, timedelta
from iscache.models import CacheEntry, EvictionPolicy


class TestEvictionPolicy:
    """Test cases for EvictionPolicy enum."""
    
    def test_eviction_policy_values(self):
        """Test that all eviction policy values are defined correctly."""
        assert EvictionPolicy.LRU.value == "lru"
        assert EvictionPolicy.LFU.value == "lfu"
        assert EvictionPolicy.TTL.value == "ttl"
    
    def test_eviction_policy_members(self):
        """Test that all expected eviction policies exist."""
        policies = [p.name for p in EvictionPolicy]
        assert "LRU" in policies
        assert "LFU" in policies
        assert "TTL" in policies
        assert len(policies) == 3


class TestCacheEntry:
    """Test cases for CacheEntry dataclass."""
    
    def test_cache_entry_creation(self):
        """Test creating a basic cache entry with required fields."""
        now = datetime.now()
        entry = CacheEntry(
            key="test_key",
            value="test_value",
            created_at=now,
            last_accessed=now,
        )
        
        assert entry.key == "test_key"
        assert entry.value == "test_value"
        assert entry.created_at == now
        assert entry.last_accessed == now
        assert entry.access_count == 0
        assert entry.expires_at is None
    
    def test_cache_entry_with_ttl(self):
        """Test creating a cache entry with expiration time."""
        now = datetime.now()
        expires = now + timedelta(seconds=60)
        entry = CacheEntry(
            key="test_key",
            value="test_value",
            created_at=now,
            last_accessed=now,
            expires_at=expires,
        )
        
        assert entry.expires_at == expires
    
    def test_cache_entry_with_access_count(self):
        """Test creating a cache entry with initial access count."""
        now = datetime.now()
        entry = CacheEntry(
            key="test_key",
            value="test_value",
            created_at=now,
            last_accessed=now,
            access_count=5,
        )
        
        assert entry.access_count == 5
    
    def test_is_expired_with_no_expiration(self):
        """Test that entries without expiration never expire."""
        now = datetime.now()
        entry = CacheEntry(
            key="test_key",
            value="test_value",
            created_at=now,
            last_accessed=now,
        )
        
        assert entry.is_expired() is False
    
    def test_is_expired_with_future_expiration(self):
        """Test that entries with future expiration are not expired."""
        now = datetime.now()
        future = now + timedelta(hours=1)
        entry = CacheEntry(
            key="test_key",
            value="test_value",
            created_at=now,
            last_accessed=now,
            expires_at=future,
        )
        
        assert entry.is_expired() is False
    
    def test_is_expired_with_past_expiration(self):
        """Test that entries with past expiration are expired."""
        now = datetime.now()
        past = now - timedelta(seconds=1)
        entry = CacheEntry(
            key="test_key",
            value="test_value",
            created_at=past,
            last_accessed=past,
            expires_at=past,
        )
        
        assert entry.is_expired() is True
    
    def test_update_access(self):
        """Test that update_access updates last_accessed and increments access_count."""
        now = datetime.now()
        entry = CacheEntry(
            key="test_key",
            value="test_value",
            created_at=now,
            last_accessed=now,
            access_count=0,
        )
        
        # Wait a tiny bit to ensure timestamp difference
        import time
        time.sleep(0.01)
        
        entry.update_access()
        
        assert entry.last_accessed > now
        assert entry.access_count == 1
        
        # Update again
        prev_access = entry.last_accessed
        time.sleep(0.01)
        entry.update_access()
        
        assert entry.last_accessed > prev_access
        assert entry.access_count == 2
    
    def test_cache_entry_with_various_value_types(self):
        """Test that CacheEntry can store various Python types."""
        now = datetime.now()
        
        # String value
        entry1 = CacheEntry("key1", "string_value", now, now)
        assert entry1.value == "string_value"
        
        # Integer value
        entry2 = CacheEntry("key2", 42, now, now)
        assert entry2.value == 42
        
        # Dictionary value
        entry3 = CacheEntry("key3", {"nested": "dict"}, now, now)
        assert entry3.value == {"nested": "dict"}
        
        # List value
        entry4 = CacheEntry("key4", [1, 2, 3], now, now)
        assert entry4.value == [1, 2, 3]
        
        # None value
        entry5 = CacheEntry("key5", None, now, now)
        assert entry5.value is None
