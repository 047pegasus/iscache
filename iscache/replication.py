"""ReplicationManager implementation for isCache distributed cache."""

import logging
from typing import Any, Dict, List, Optional

from .hashring import ConsistentHashRing
from .exceptions import ReplicationException

logger = logging.getLogger(__name__)


class ReplicationManager:
    """Manages data replication across multiple cache nodes.

    Replicates set and delete operations to the appropriate replica nodes
    according to the consistent hash ring, using a configurable replication
    factor. Replica operations are best-effort: failures are logged as
    warnings but do not affect the overall success result.

    Attributes:
        hash_ring: The ConsistentHashRing used to determine node assignment
        replication_factor: Number of copies to maintain (must be >= 1)
        nodes: Mapping of node_id -> CacheNode for in-process node access
    """

    def __init__(
        self,
        hash_ring: ConsistentHashRing,
        replication_factor: int,
        nodes: Dict[str, Any],
    ) -> None:
        """Initialize the ReplicationManager.

        Args:
            hash_ring: The ConsistentHashRing instance used to locate nodes
            replication_factor: Number of copies to maintain; must be >= 1
            nodes: Dict mapping node_id -> CacheNode (in-process nodes)

        Raises:
            ReplicationException: If replication_factor is less than 1
        """
        if replication_factor < 1:
            raise ReplicationException(
                f"replication_factor must be >= 1, got {replication_factor}"
            )

        self.hash_ring = hash_ring
        self.replication_factor = replication_factor
        self.nodes = nodes

        # Log warning if replication_factor exceeds available nodes
        if replication_factor > len(nodes):
            logger.warning(
                "replication_factor (%d) exceeds number of available nodes (%d)",
                replication_factor,
                len(nodes)
            )

    def get_replica_nodes(self, key: str, exclude_primary: bool = True) -> List[str]:
        """Return the replica node IDs for a given key.

        Uses the hash ring to find up to replication_factor nodes for the key.
        When exclude_primary is True, the first (primary) node is omitted so
        only the secondary replicas are returned.

        Args:
            key: The cache key to look up
            exclude_primary: When True (default), exclude the primary node

        Returns:
            List of replica node IDs (excludes primary when exclude_primary=True)
        """
        all_nodes = self.hash_ring.get_nodes(key, self.replication_factor)

        if exclude_primary and len(all_nodes) > 0:
            return all_nodes[1:]

        return all_nodes

    def replicate_set(self, key: str, value: Any, ttl: Optional[int] = None) -> bool:
        """Replicate a set operation to all nodes (primary and replicas).

        Retrieves all nodes (up to replication_factor) for the key and calls
        set(key, value) on each one. Missing nodes or exceptions are logged
        as warnings but do not prevent the operation from returning True as long
        as at least the primary node succeeded.

        Args:
            key: The cache key
            value: The value to store
            ttl: Optional time-to-live in seconds (not used in current implementation)

        Returns:
            True if at least the primary succeeded (replica failures are best-effort)
        """
        # Get all node IDs (primary + replicas)
        all_node_ids = self.hash_ring.get_nodes(key, self.replication_factor)
        
        if not all_node_ids:
            logger.warning("replicate_set: no nodes available for key '%s'", key)
            return False

        primary_succeeded = False

        for i, node_id in enumerate(all_node_ids):
            node = self.nodes.get(node_id)
            if node is None:
                logger.warning(
                    "replicate_set: node '%s' not found in nodes dict for key '%s'",
                    node_id,
                    key,
                )
                continue

            try:
                node.set(key, value)
                if i == 0:  # First node is the primary
                    primary_succeeded = True
            except Exception:
                logger.warning(
                    "replicate_set: failed to set key '%s' on node '%s'",
                    key,
                    node_id,
                    exc_info=True,
                )

        return primary_succeeded

    def replicate_delete(self, key: str) -> bool:
        """Replicate a delete operation to all nodes (primary and replicas).

        Retrieves all nodes for the key (via hash ring) and calls
        delete(key) on each node. Missing nodes or exceptions are logged
        as warnings but do not prevent the operation from succeeding.

        Args:
            key: The cache key to delete

        Returns:
            True always (replica failures are best-effort)
        """
        # Get all node IDs (primary + replicas)
        all_node_ids = self.hash_ring.get_nodes(key, self.replication_factor)

        for node_id in all_node_ids:
            node = self.nodes.get(node_id)
            if node is None:
                logger.warning(
                    "replicate_delete: node '%s' not found in nodes dict for key '%s'",
                    node_id,
                    key,
                )
                continue

            try:
                node.delete(key)
            except Exception:
                logger.warning(
                    "replicate_delete: failed to delete key '%s' from node '%s'",
                    key,
                    node_id,
                    exc_info=True,
                )

        return True
