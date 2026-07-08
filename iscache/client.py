"""CacheClient implementation for isCache distributed cache."""

import logging
from typing import Any, Dict, List, Optional

from .node import CacheNode
from .hashring import ConsistentHashRing
from .replication import ReplicationManager
from .cluster import ClusterManager, ClusterTopology
from .models import EvictionPolicy
from .exceptions import ConfigurationException, NodeUnreachableException, CacheException

logger = logging.getLogger(__name__)


class CacheClient:
    """A distributed cache client that provides get/set/delete operations.
    
    The client manages topology, routes requests to appropriate nodes using
    consistent hashing, and implements failover and replication for fault tolerance.
    
    Attributes:
        replication_factor: Number of replicas to maintain for each key
        hash_ring: ConsistentHashRing for key-to-node mapping
        nodes: Dictionary mapping node_id -> CacheNode
        replication_manager: Manager for replication operations
    """
    
    def __init__(self, node_addresses: List[str], replication_factor: int = 2):
        """Initialize a CacheClient with the specified cluster configuration.
        
        Args:
            node_addresses: List of node identifiers (e.g., ["node1", "node2"])
                           For this in-process implementation, these are node IDs
            replication_factor: Number of replicas to maintain (must be >= 1)
            
        Raises:
            ConfigurationException: If node_addresses is empty or replication_factor < 1
        """
        # Validate parameters
        if not node_addresses or len(node_addresses) == 0:
            raise ConfigurationException("node_addresses cannot be empty")
        
        if not isinstance(replication_factor, int) or replication_factor < 1:
            raise ConfigurationException("replication_factor must be >= 1")
        
        self.replication_factor = replication_factor
        self.nodes: Dict[str, CacheNode] = {}
        self.hash_ring = ConsistentHashRing()
        
        # Create CacheNode instances for each address
        # For in-process implementation, use node_id, capacity=1000, eviction_policy=LRU
        for node_address in node_addresses:
            try:
                node = CacheNode(
                    node_id=node_address,
                    capacity=1000,
                    eviction_policy=EvictionPolicy.LRU
                )
                self.nodes[node_address] = node
                self.hash_ring.add_node(node_address)
            except Exception as e:
                # Log warning if node unreachable but continue with available nodes
                logger.warning(
                    "Failed to create node '%s': %s. Continuing with available nodes.",
                    node_address,
                    str(e)
                )
        
        # Ensure we have at least one node available
        if len(self.nodes) == 0:
            raise ConfigurationException("No nodes available after initialization")
        
        # Create ReplicationManager
        self.replication_manager = ReplicationManager(
            hash_ring=self.hash_ring,
            replication_factor=self.replication_factor,
            nodes=self.nodes
        )

        # Create ClusterManager
        self.cluster_manager = ClusterManager(
            hash_ring=self.hash_ring,
            nodes=self.nodes
        )

        logger.info(
            "CacheClient initialized with %d nodes and replication_factor=%d",
            len(self.nodes),
            self.replication_factor
        )
    
    def get(self, key: str) -> Optional[Any]:
        """Retrieve a value from the cache.
        
        Uses consistent hashing to find the primary node and replicas.
        Attempts to retrieve from primary first, then fails over to replicas
        if primary is unavailable.
        
        Args:
            key: The cache key to retrieve
            
        Returns:
            The cached value if found, None if key doesn't exist
            
        Raises:
            NodeUnreachableException: If all nodes (primary and replicas) are unreachable
        """
        # Get primary and replica nodes for this key
        node_ids = self.hash_ring.get_nodes(key, self.replication_factor)
        
        if not node_ids:
            raise NodeUnreachableException("No nodes available in hash ring")
        
        # Try each node in order (primary first, then replicas)
        last_exception = None
        for node_id in node_ids:
            node = self.nodes.get(node_id)
            if node is None:
                logger.warning("Node '%s' not found in nodes dict", node_id)
                continue
            
            try:
                value = node.get(key)
                # If we get here, the node was reachable (even if value is None)
                return value
            except Exception as e:
                # Log and continue to next replica
                logger.warning(
                    "Failed to get key '%s' from node '%s': %s",
                    key,
                    node_id,
                    str(e)
                )
                last_exception = e
                continue
        
        # If we exhausted all nodes and all raised exceptions, raise NodeUnreachableException
        if last_exception is not None:
            raise NodeUnreachableException(
                f"All nodes unreachable for key '{key}': {str(last_exception)}"
            )
        
        # If we get here, nodes were in hash ring but not in nodes dict (shouldn't happen)
        raise NodeUnreachableException(f"No reachable nodes found for key '{key}'")
    
    def set(self, key: str, value: Any, ttl: Optional[int] = None) -> bool:
        """Store a key-value pair in the cache with replication.
        
        Uses the replication manager to store the entry on primary and replica nodes.
        
        Args:
            key: The cache key
            value: The value to store
            ttl: Optional time-to-live in seconds (not currently used)
            
        Returns:
            True on successful storage
            
        Raises:
            CacheException: If the operation fails
        """
        try:
            success = self.replication_manager.replicate_set(key, value, ttl)
            if not success:
                raise CacheException(f"Failed to replicate set for key '{key}'")
            return True
        except Exception as e:
            if isinstance(e, CacheException):
                raise
            raise CacheException(f"Set operation failed for key '{key}': {str(e)}")
    
    def delete(self, key: str) -> bool:
        """Remove a key from the cache across all replicas.
        
        Uses the replication manager to delete the entry from all nodes.
        
        Args:
            key: The cache key to delete
            
        Returns:
            True if the operation succeeded
        """
        return self.replication_manager.replicate_delete(key)

    # ------------------------------------------------------------------
    # Cluster topology management (delegated to ClusterManager)
    # ------------------------------------------------------------------

    def add_node(
        self,
        node_id: str,
        capacity: int = 1000,
        eviction_policy: EvictionPolicy = EvictionPolicy.LRU,
        ttl_seconds: Optional[int] = None,
    ) -> bool:
        """Add a new node to the cluster.

        Args:
            node_id: Unique identifier for the new node
            capacity: Maximum entries the node can hold (default 1000)
            eviction_policy: Eviction strategy (default LRU)
            ttl_seconds: TTL in seconds; required when eviction_policy is TTL

        Returns:
            True on success

        Raises:
            ConfigurationException: If node_id already exists in the cluster
        """
        result = self.cluster_manager.add_node(
            node_id, capacity, eviction_policy, ttl_seconds
        )
        # Rebuild replication_manager so it sees the updated nodes dict
        self.replication_manager = ReplicationManager(
            hash_ring=self.hash_ring,
            replication_factor=self.replication_factor,
            nodes=self.nodes,
        )
        return result

    def remove_node(self, node_id: str) -> bool:
        """Remove a node from the cluster.

        Args:
            node_id: Unique identifier of the node to remove

        Returns:
            True on success

        Raises:
            ConfigurationException: If node_id is not found in the cluster
        """
        result = self.cluster_manager.remove_node(node_id)
        # Rebuild replication_manager so it sees the updated nodes dict
        self.replication_manager = ReplicationManager(
            hash_ring=self.hash_ring,
            replication_factor=self.replication_factor,
            nodes=self.nodes,
        )
        return result

    def get_topology(self) -> "ClusterTopology":
        """Return a snapshot of the current cluster topology.

        Returns:
            ClusterTopology with node statuses, version, timestamp, and
            hash_ring_state.
        """
        return self.cluster_manager.get_topology()
