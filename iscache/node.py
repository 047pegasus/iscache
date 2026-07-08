"""CacheNode implementation for isCache distributed cache."""

import logging
import threading
from datetime import datetime, timedelta
from typing import Any, Optional, Dict

from .models import CacheEntry, EvictionPolicy
from .exceptions import ConfigurationException

logger = logging.getLogger(__name__)


class CacheNode:
    """A cache node that stores key-value pairs with configurable eviction policy.
    
    This class implements thread-safe cache operations with support for multiple
    eviction policies (LRU, LFU, TTL) and capacity management.
    
    Attributes:
        node_id: Unique identifier for this cache node
        capacity: Maximum number of entries this node can store
        eviction_policy: The eviction strategy to use when capacity is reached
        ttl_seconds: Optional time-to-live in seconds for TTL policy
    """
    
    def __init__(
        self,
        node_id: str,
        capacity: int,
        eviction_policy: EvictionPolicy,
        ttl_seconds: Optional[int] = None
    ):
        """Initialize a CacheNode with the specified configuration.
        
        Args:
            node_id: Unique identifier for this cache node
            capacity: Maximum number of entries (must be positive)
            eviction_policy: The eviction strategy to use
            ttl_seconds: Time-to-live in seconds for TTL policy (required for TTL policy)
            
        Raises:
            ConfigurationException: If parameters are invalid
        """
        # Validate parameters
        if not node_id or not isinstance(node_id, str):
            raise ConfigurationException("node_id must be a non-empty string")
        
        if not isinstance(capacity, int) or capacity <= 0:
            raise ConfigurationException("capacity must be a positive integer")
        
        if not isinstance(eviction_policy, EvictionPolicy):
            raise ConfigurationException(
                f"eviction_policy must be an EvictionPolicy enum, got {type(eviction_policy)}"
            )
        
        # Validate TTL-specific requirements
        if eviction_policy == EvictionPolicy.TTL:
            if ttl_seconds is None:
                raise ConfigurationException(
                    "ttl_seconds is required when using TTL eviction policy"
                )
            if not isinstance(ttl_seconds, int) or ttl_seconds < 0:
                raise ConfigurationException(
                    "ttl_seconds must be a non-negative integer"
                )
        
        self.node_id = node_id
        self.capacity = capacity
        self.eviction_policy = eviction_policy
        self.ttl_seconds = ttl_seconds
        
        # Storage for cache entries
        self._storage: Dict[str, CacheEntry] = {}
        
        # Statistics counters
        self._hits = 0
        self._misses = 0
        self._evictions = 0
        
        # Thread safety
        self._lock = threading.Lock()
        
        # TTL cleanup thread attributes
        self._cleanup_interval = 60  # seconds
        self._cleanup_thread: Optional[threading.Thread] = None
        self._cleanup_stop_event = threading.Event()
        
        # Start cleanup thread for TTL policy
        if self.eviction_policy == EvictionPolicy.TTL:
            self._start_cleanup_thread()
    
    def get(self, key: str) -> Optional[Any]:
        """Retrieve a value from the cache.
        
        Args:
            key: The cache key to retrieve
            
        Returns:
            The cached value if found and not expired, None otherwise
        """
        with self._lock:
            if key not in self._storage:
                self._misses += 1
                return None
            
            entry = self._storage[key]
            
            # Check if entry is expired (for TTL policy)
            if entry.is_expired():
                del self._storage[key]
                self._misses += 1
                return None
            
            # Update access metadata
            entry.update_access()
            self._hits += 1
            
            return entry.value
    
    def set(self, key: str, value: Any) -> bool:
        """Store a key-value pair in the cache.
        
        If the cache is at capacity, an entry will be evicted according
        to the configured eviction policy before storing the new entry.
        
        Args:
            key: The cache key
            value: The value to store
            
        Returns:
            True on successful storage
        """
        with self._lock:
            now = datetime.now()
            
            # Calculate expiration time for TTL policy
            expires_at = None
            if self.eviction_policy == EvictionPolicy.TTL and self.ttl_seconds is not None:
                expires_at = now + timedelta(seconds=self.ttl_seconds)
            
            # Check if we need to evict before adding new entry
            # Only evict if key doesn't already exist (update doesn't need eviction)
            if key not in self._storage and len(self._storage) >= self.capacity:
                self._evict()
            
            # Create new entry or update existing
            entry = CacheEntry(
                key=key,
                value=value,
                created_at=now,
                last_accessed=now,
                access_count=0,
                expires_at=expires_at
            )
            
            self._storage[key] = entry
            return True
    
    def delete(self, key: str) -> bool:
        """Remove a key from the cache.
        
        Args:
            key: The cache key to remove
            
        Returns:
            True if the key existed and was deleted, False otherwise
        """
        with self._lock:
            if key in self._storage:
                del self._storage[key]
                return True
            return False
    
    def get_stats(self) -> Dict[str, int]:
        """Retrieve current cache statistics.
        
        Returns:
            Dictionary containing:
                - hits: Number of successful get operations
                - misses: Number of failed get operations
                - evictions: Number of entries evicted
                - size: Current number of entries in cache
        """
        with self._lock:
            return {
                'hits': self._hits,
                'misses': self._misses,
                'evictions': self._evictions,
                'size': len(self._storage)
            }
    
    def stop(self) -> None:
        """Signal the background cleanup thread to stop and wait for it to exit.
        
        Safe to call on nodes without a cleanup thread (LRU/LFU policies).
        """
        if self._cleanup_thread is not None:
            self._cleanup_stop_event.set()
            self._cleanup_thread.join(timeout=5.0)
    
    def _start_cleanup_thread(self) -> None:
        """Start the background daemon thread that runs the TTL cleanup loop."""
        self._cleanup_stop_event.clear()
        self._cleanup_thread = threading.Thread(
            target=self._cleanup_loop,
            name=f"ttl-cleanup-{self.node_id}",
            daemon=True
        )
        self._cleanup_thread.start()
    
    def _cleanup_loop(self) -> None:
        """Background loop that periodically scans for and removes expired entries.
        
        Runs every `_cleanup_interval` seconds until the stop event is set.
        Any exceptions during cleanup are caught and logged so the thread
        never crashes.
        """
        while not self._cleanup_stop_event.wait(timeout=self._cleanup_interval):
            try:
                self._cleanup_expired_entries()
            except Exception:
                logger.exception(
                    "Unexpected error during TTL cleanup on node %s", self.node_id
                )
    
    def _cleanup_expired_entries(self) -> None:
        """Scan storage for expired entries and remove them under the lock.
        
        Increments the evictions counter for each removed entry.
        """
        with self._lock:
            expired_keys = [
                key for key, entry in self._storage.items()
                if entry.is_expired()
            ]
            for key in expired_keys:
                del self._storage[key]
                self._evictions += 1
    
    def _evict(self) -> None:
        """Evict one entry according to the configured eviction policy.
        
        This method must be called while holding the lock.
        Implements LRU, LFU, and TTL eviction strategies.
        """
        if not self._storage:
            return
        
        # For TTL policy, prioritize expired entries
        if self.eviction_policy == EvictionPolicy.TTL:
            # First try to evict an expired entry
            for key, entry in self._storage.items():
                if entry.is_expired():
                    del self._storage[key]
                    self._evictions += 1
                    return
            
            # If no expired entries, fall back to LRU (oldest by last_accessed)
            victim_key = min(
                self._storage.keys(),
                key=lambda k: self._storage[k].last_accessed
            )
        
        elif self.eviction_policy == EvictionPolicy.LRU:
            # Evict entry with oldest last_accessed timestamp
            victim_key = min(
                self._storage.keys(),
                key=lambda k: self._storage[k].last_accessed
            )
        
        elif self.eviction_policy == EvictionPolicy.LFU:
            # Evict entry with lowest access_count, breaking ties by oldest created_at
            victim_key = min(
                self._storage.keys(),
                key=lambda k: (self._storage[k].access_count, self._storage[k].created_at)
            )
        
        else:
            # Shouldn't reach here due to validation, but handle gracefully
            victim_key = next(iter(self._storage))
        
        del self._storage[victim_key]
        self._evictions += 1
