"""Consistent hash ring implementation for distributed cache."""

import hashlib
import threading
from bisect import bisect_right
from typing import List, Optional


class ConsistentHashRing:
    """Implements a consistent hash ring for distributing keys across cache nodes.
    
    Uses virtual nodes to improve key distribution uniformity. The ring maintains
    a sorted list of hash positions, allowing efficient key-to-node mapping with
    minimal redistribution when nodes are added or removed.
    
    Attributes:
        virtual_nodes_per_node: Number of virtual nodes created for each physical node
    """
    
    def __init__(self, virtual_nodes_per_node: int = 150):
        """Initialize an empty consistent hash ring.
        
        Args:
            virtual_nodes_per_node: Number of virtual nodes per physical node (default 150)
        """
        self.virtual_nodes_per_node = virtual_nodes_per_node
        self._ring: List[tuple[int, str]] = []  # Sorted list of (hash_value, node_id)
        self._lock = threading.RLock()  # Reentrant lock for thread safety
    
    def _hash(self, key: str) -> int:
        """Compute hash value for a key using MD5.
        
        Args:
            key: The string to hash
            
        Returns:
            Integer hash value
        """
        return int(hashlib.md5(key.encode('utf-8')).hexdigest(), 16)
    
    def add_node(self, node_id: str) -> None:
        """Add a physical node to the hash ring by creating virtual nodes.
        
        Creates virtual_nodes_per_node virtual nodes for the physical node,
        each with a unique hash position on the ring.
        
        Args:
            node_id: Unique identifier for the physical node to add
        """
        with self._lock:
            # Create virtual nodes
            virtual_nodes = []
            for i in range(self.virtual_nodes_per_node):
                virtual_key = f"{node_id}#{i}"
                hash_value = self._hash(virtual_key)
                virtual_nodes.append((hash_value, node_id))
            
            # Add to ring and keep sorted
            self._ring.extend(virtual_nodes)
            self._ring.sort()
    
    def remove_node(self, node_id: str) -> None:
        """Remove a physical node from the hash ring.
        
        Removes all virtual nodes associated with the physical node.
        
        Args:
            node_id: Unique identifier for the physical node to remove
        """
        with self._lock:
            # Remove all virtual nodes for this physical node
            self._ring = [(hash_val, nid) for hash_val, nid in self._ring if nid != node_id]
    
    def get_node(self, key: str) -> Optional[str]:
        """Find the primary node responsible for a given key.
        
        Hashes the key and finds the first node clockwise on the ring.
        Wraps around if necessary.
        
        Args:
            key: The cache key to map to a node
            
        Returns:
            The node_id of the responsible node, or None if ring is empty
        """
        with self._lock:
            if not self._ring:
                return None
            
            # Hash the key
            key_hash = self._hash(key)
            
            # Find first position >= key_hash (binary search)
            idx = bisect_right(self._ring, (key_hash, ''))
            
            # Wrap around if necessary
            if idx >= len(self._ring):
                idx = 0
            
            return self._ring[idx][1]
    
    def get_nodes(self, key: str, count: int) -> List[str]:
        """Find multiple distinct nodes for a key, for replication.
        
        Returns the primary node and up to (count-1) additional distinct nodes
        moving clockwise around the ring.
        
        Args:
            key: The cache key to map
            count: Number of distinct physical nodes to return
            
        Returns:
            List of distinct node_ids, up to count nodes. May return fewer if
            not enough distinct nodes exist in the ring.
        """
        with self._lock:
            if not self._ring or count <= 0:
                return []
            
            # Hash the key
            key_hash = self._hash(key)
            
            # Find starting position
            idx = bisect_right(self._ring, (key_hash, ''))
            if idx >= len(self._ring):
                idx = 0
            
            # Collect distinct physical nodes
            nodes = []
            seen = set()
            ring_len = len(self._ring)
            
            # Traverse clockwise until we have count distinct nodes or exhaust ring
            for offset in range(ring_len):
                current_idx = (idx + offset) % ring_len
                node_id = self._ring[current_idx][1]
                
                if node_id not in seen:
                    nodes.append(node_id)
                    seen.add(node_id)
                    
                    if len(nodes) >= count:
                        break
            
            return nodes
