"""Core data models for isCache distributed cache."""

from dataclasses import dataclass
from datetime import datetime
from enum import Enum
from typing import Any, Optional


class EvictionPolicy(Enum):
    """Enumeration of supported eviction policies.
    
    Attributes:
        LRU: Least Recently Used - evicts entries with oldest access timestamp
        LFU: Least Frequently Used - evicts entries with lowest access count
        TTL: Time To Live - evicts expired entries based on expiration time
    """
    LRU = "lru"
    LFU = "lfu"
    TTL = "ttl"


@dataclass
class CacheEntry:
    """Represents a cache entry with its value and metadata.
    
    Attributes:
        key: The cache key
        value: The cached value
        created_at: Timestamp when entry was created
        last_accessed: Timestamp when entry was last accessed
        access_count: Number of times entry has been accessed (for LFU)
        expires_at: Optional timestamp when entry expires (for TTL)
    """
    key: str
    value: Any
    created_at: datetime
    last_accessed: datetime
    access_count: int = 0
    expires_at: Optional[datetime] = None
    
    def is_expired(self) -> bool:
        """Check if the cache entry has expired.
        
        Returns:
            True if expires_at is set and current time has passed it, False otherwise
        """
        if self.expires_at is None:
            return False
        return datetime.now() >= self.expires_at
    
    def update_access(self) -> None:
        """Update access metadata when entry is accessed."""
        self.last_accessed = datetime.now()
        self.access_count += 1
