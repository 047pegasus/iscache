"""ClusterManager implementation for isCache distributed cache."""

import logging
import threading
import time
from dataclasses import dataclass, field
from typing import Callable, Dict, List, Optional

from .exceptions import ConfigurationException
from .hashring import ConsistentHashRing
from .models import EvictionPolicy
from .node import CacheNode

logger = logging.getLogger(__name__)


@dataclass
class ClusterTopology:
    """Snapshot of the current cluster topology.

    Attributes:
        nodes: Mapping of node_id -> status string ("active" | "removed")
        version: Monotonically increasing version number, incremented on every change
        timestamp: Unix timestamp (time.time()) when this snapshot was created
        hash_ring_state: Ordered list of active node_ids currently in the ring
    """
    nodes: Dict[str, str]
    version: int
    timestamp: float
    hash_ring_state: List[str]


class ClusterManager:
    """Manages cluster topology: adding/removing nodes and broadcasting changes.

    Provides thread-safe node management and topology change notification
    via registered listener callbacks.

    Attributes:
        hash_ring: The shared ConsistentHashRing instance from CacheClient
        nodes: The shared nodes dict (node_id -> CacheNode) from CacheClient
    """

    def __init__(self, hash_ring: ConsistentHashRing, nodes: Dict[str, CacheNode]):
        """Initialize the ClusterManager.

        Args:
            hash_ring: The shared ConsistentHashRing instance from CacheClient
            nodes: The shared nodes dict from CacheClient (node_id -> CacheNode)
        """
        self.hash_ring = hash_ring
        self.nodes = nodes
        self._topology_version: int = 1
        self._topology_listeners: List[Callable[[ClusterTopology], None]] = []
        self._lock = threading.Lock()

    # ------------------------------------------------------------------
    # Topology snapshot
    # ------------------------------------------------------------------

    def get_topology(self) -> ClusterTopology:
        """Return a current snapshot of the cluster topology.

        Returns:
            ClusterTopology with the current node statuses, version,
            timestamp, and hash_ring_state listing active node_ids.
        """
        with self._lock:
            nodes_status = {node_id: "active" for node_id in self.nodes}
            hash_ring_state = list(self.nodes.keys())
            return ClusterTopology(
                nodes=dict(nodes_status),
                version=self._topology_version,
                timestamp=time.time(),
                hash_ring_state=list(hash_ring_state),
            )

    # ------------------------------------------------------------------
    # Listener registration
    # ------------------------------------------------------------------

    def register_topology_listener(
        self, callback: Callable[[ClusterTopology], None]
    ) -> None:
        """Register a callback to be invoked whenever the topology changes.

        Args:
            callback: A callable that accepts a ClusterTopology argument.
        """
        with self._lock:
            self._topology_listeners.append(callback)

    # ------------------------------------------------------------------
    # Internal broadcast
    # ------------------------------------------------------------------

    def _broadcast_topology(self) -> None:
        """Increment the topology version and notify all registered listeners.

        Must be called while NOT holding self._lock (acquires it internally
        to take the snapshot, then releases before calling listeners).
        """
        with self._lock:
            self._topology_version += 1
            topology = ClusterTopology(
                nodes={node_id: "active" for node_id in self.nodes},
                version=self._topology_version,
                timestamp=time.time(),
                hash_ring_state=list(self.nodes.keys()),
            )
            listeners = list(self._topology_listeners)

        logger.info(
            "Topology broadcast: version=%d, nodes=%d",
            topology.version,
            len(topology.nodes),
        )

        for listener in listeners:
            try:
                listener(topology)
            except Exception:
                logger.exception("Topology listener raised an exception")

    # ------------------------------------------------------------------
    # Node management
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
            ttl_seconds: TTL in seconds, required for TTL eviction policy

        Returns:
            True on success

        Raises:
            ConfigurationException: If node_id is already present in the cluster
        """
        with self._lock:
            if node_id in self.nodes:
                raise ConfigurationException(
                    f"Node '{node_id}' is already present in the cluster"
                )

            node = CacheNode(
                node_id=node_id,
                capacity=capacity,
                eviction_policy=eviction_policy,
                ttl_seconds=ttl_seconds,
            )
            self.nodes[node_id] = node
            self.hash_ring.add_node(node_id)

        logger.info("Node '%s' added to cluster", node_id)
        self._broadcast_topology()
        return True

    def remove_node(self, node_id: str) -> bool:
        """Remove a node from the cluster.

        Stops the node's cleanup thread (if any), removes it from both
        the nodes dict and the hash ring, then broadcasts the updated topology.

        Args:
            node_id: Unique identifier of the node to remove

        Returns:
            True on success

        Raises:
            ConfigurationException: If node_id is not found in the cluster
        """
        with self._lock:
            if node_id not in self.nodes:
                raise ConfigurationException(
                    f"Node '{node_id}' not found in the cluster"
                )

            self.hash_ring.remove_node(node_id)
            node = self.nodes.pop(node_id)

        # Stop the cleanup thread outside the lock to avoid deadlock
        node.stop()

        logger.info("Node '%s' removed from cluster", node_id)
        self._broadcast_topology()
        return True
