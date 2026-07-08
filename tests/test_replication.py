"""Unit tests for ReplicationManager."""

import pytest
import logging
from unittest.mock import Mock, MagicMock, patch

from iscache.replication import ReplicationManager
from iscache.hashring import ConsistentHashRing
from iscache.node import CacheNode
from iscache.models import EvictionPolicy
from iscache.exceptions import ReplicationException


class TestReplicationManagerInitialization:
    """Test ReplicationManager initialization and parameter validation."""
    
    def test_valid_initialization(self):
        """Test successful initialization with valid parameters."""
        hash_ring = ConsistentHashRing()
        hash_ring.add_node("node1")
        hash_ring.add_node("node2")
        
        nodes = {
            "node1": CacheNode("node1", 100, EvictionPolicy.LRU),
            "node2": CacheNode("node2", 100, EvictionPolicy.LRU)
        }
        
        replication_manager = ReplicationManager(
            hash_ring=hash_ring,
            replication_factor=2,
            nodes=nodes
        )
        
        assert replication_manager.hash_ring == hash_ring
        assert replication_manager.replication_factor == 2
        assert replication_manager.nodes == nodes
    
    def test_invalid_replication_factor_zero(self):
        """Test that replication_factor of 0 raises ReplicationException."""
        hash_ring = ConsistentHashRing()
        nodes = {}
        
        with pytest.raises(ReplicationException, match="replication_factor must be >= 1"):
            ReplicationManager(
                hash_ring=hash_ring,
                replication_factor=0,
                nodes=nodes
            )
    
    def test_invalid_replication_factor_negative(self):
        """Test that negative replication_factor raises ReplicationException."""
        hash_ring = ConsistentHashRing()
        nodes = {}
        
        with pytest.raises(ReplicationException, match="replication_factor must be >= 1"):
            ReplicationManager(
                hash_ring=hash_ring,
                replication_factor=-1,
                nodes=nodes
            )
    
    def test_replication_factor_exceeds_nodes_logs_warning(self, caplog):
        """Test that replication_factor > nodes logs a warning."""
        hash_ring = ConsistentHashRing()
        hash_ring.add_node("node1")
        
        nodes = {
            "node1": CacheNode("node1", 100, EvictionPolicy.LRU)
        }
        
        with caplog.at_level(logging.WARNING):
            replication_manager = ReplicationManager(
                hash_ring=hash_ring,
                replication_factor=3,
                nodes=nodes
            )
        
        # Verify warning was logged
        assert any("replication_factor" in record.message and "exceeds" in record.message 
                   for record in caplog.records)
        assert replication_manager.replication_factor == 3


class TestGetReplicaNodes:
    """Test get_replica_nodes method."""
    
    def test_get_replica_nodes_exclude_primary(self):
        """Test get_replica_nodes with exclude_primary=True (default)."""
        hash_ring = ConsistentHashRing()
        hash_ring.add_node("node1")
        hash_ring.add_node("node2")
        hash_ring.add_node("node3")
        
        nodes = {
            "node1": CacheNode("node1", 100, EvictionPolicy.LRU),
            "node2": CacheNode("node2", 100, EvictionPolicy.LRU),
            "node3": CacheNode("node3", 100, EvictionPolicy.LRU)
        }
        
        replication_manager = ReplicationManager(
            hash_ring=hash_ring,
            replication_factor=3,
            nodes=nodes
        )
        
        replica_nodes = replication_manager.get_replica_nodes("test_key")
        
        # Should return 2 nodes (excluding primary)
        assert len(replica_nodes) == 2
        
        # Verify that the returned nodes are not the primary
        all_nodes = hash_ring.get_nodes("test_key", 3)
        primary = all_nodes[0]
        assert primary not in replica_nodes
    
    def test_get_replica_nodes_include_primary(self):
        """Test get_replica_nodes with exclude_primary=False."""
        hash_ring = ConsistentHashRing()
        hash_ring.add_node("node1")
        hash_ring.add_node("node2")
        hash_ring.add_node("node3")
        
        nodes = {
            "node1": CacheNode("node1", 100, EvictionPolicy.LRU),
            "node2": CacheNode("node2", 100, EvictionPolicy.LRU),
            "node3": CacheNode("node3", 100, EvictionPolicy.LRU)
        }
        
        replication_manager = ReplicationManager(
            hash_ring=hash_ring,
            replication_factor=3,
            nodes=nodes
        )
        
        replica_nodes = replication_manager.get_replica_nodes("test_key", exclude_primary=False)
        
        # Should return all 3 nodes (including primary)
        assert len(replica_nodes) == 3
    
    def test_get_replica_nodes_single_node(self):
        """Test get_replica_nodes with only one node returns empty list when excluding primary."""
        hash_ring = ConsistentHashRing()
        hash_ring.add_node("node1")
        
        nodes = {
            "node1": CacheNode("node1", 100, EvictionPolicy.LRU)
        }
        
        replication_manager = ReplicationManager(
            hash_ring=hash_ring,
            replication_factor=1,
            nodes=nodes
        )
        
        replica_nodes = replication_manager.get_replica_nodes("test_key")
        
        # Should return empty list (only primary exists, and we exclude it)
        assert replica_nodes == []
    
    def test_get_replica_nodes_empty_ring(self):
        """Test get_replica_nodes with empty ring."""
        hash_ring = ConsistentHashRing()
        nodes = {}
        
        replication_manager = ReplicationManager(
            hash_ring=hash_ring,
            replication_factor=2,
            nodes=nodes
        )
        
        replica_nodes = replication_manager.get_replica_nodes("test_key")
        
        # Should return empty list
        assert replica_nodes == []


class TestReplicateSet:
    """Test replicate_set method."""
    
    def test_replicate_set_to_all_nodes(self):
        """Test that replicate_set stores on all nodes (primary + replicas)."""
        hash_ring = ConsistentHashRing()
        hash_ring.add_node("node1")
        hash_ring.add_node("node2")
        hash_ring.add_node("node3")
        
        # Create mock nodes to track set calls
        mock_node1 = Mock()
        mock_node2 = Mock()
        mock_node3 = Mock()
        
        nodes = {
            "node1": mock_node1,
            "node2": mock_node2,
            "node3": mock_node3
        }
        
        replication_manager = ReplicationManager(
            hash_ring=hash_ring,
            replication_factor=3,
            nodes=nodes
        )
        
        result = replication_manager.replicate_set("test_key", "test_value")
        
        # Should return True
        assert result is True
        
        # Get which nodes should have been called
        target_nodes = hash_ring.get_nodes("test_key", 3)
        
        # Verify set was called on each target node
        for node_id in target_nodes:
            nodes[node_id].set.assert_called_once_with("test_key", "test_value")
    
    def test_replicate_set_partial_replication_factor(self):
        """Test replicate_set with replication_factor less than total nodes."""
        hash_ring = ConsistentHashRing()
        hash_ring.add_node("node1")
        hash_ring.add_node("node2")
        hash_ring.add_node("node3")
        
        mock_node1 = Mock()
        mock_node2 = Mock()
        mock_node3 = Mock()
        
        nodes = {
            "node1": mock_node1,
            "node2": mock_node2,
            "node3": mock_node3
        }
        
        replication_manager = ReplicationManager(
            hash_ring=hash_ring,
            replication_factor=2,  # Only replicate to 2 nodes
            nodes=nodes
        )
        
        result = replication_manager.replicate_set("test_key", "test_value")
        
        assert result is True
        
        # Get which 2 nodes should have been called
        target_nodes = hash_ring.get_nodes("test_key", 2)
        
        # Verify only 2 nodes were called
        called_count = sum(1 for node in nodes.values() if node.set.called)
        assert called_count == 2
        
        # Verify correct nodes were called
        for node_id in target_nodes:
            nodes[node_id].set.assert_called_once_with("test_key", "test_value")
    
    def test_replicate_set_missing_node_logs_warning(self, caplog):
        """Test that replicate_set logs warning when node not found but continues."""
        hash_ring = ConsistentHashRing()
        hash_ring.add_node("node1")
        hash_ring.add_node("node2")
        
        mock_node1 = Mock()
        
        # Only provide node1, node2 is missing
        nodes = {
            "node1": mock_node1
        }
        
        replication_manager = ReplicationManager(
            hash_ring=hash_ring,
            replication_factor=2,
            nodes=nodes
        )
        
        with caplog.at_level(logging.WARNING):
            result = replication_manager.replicate_set("test_key", "test_value")
        
        # Should still succeed if primary succeeded
        # Check if warning was logged
        assert any("not found in nodes dict" in record.message for record in caplog.records)
    
    def test_replicate_set_node_failure_logs_warning(self, caplog):
        """Test that replicate_set logs warning when node.set() fails but continues."""
        hash_ring = ConsistentHashRing()
        hash_ring.add_node("node1")
        hash_ring.add_node("node2")
        
        mock_node1 = Mock()
        mock_node2 = Mock()
        
        # Make node2 raise an exception
        mock_node2.set.side_effect = Exception("Node failure")
        
        nodes = {
            "node1": mock_node1,
            "node2": mock_node2
        }
        
        replication_manager = ReplicationManager(
            hash_ring=hash_ring,
            replication_factor=2,
            nodes=nodes
        )
        
        with caplog.at_level(logging.WARNING):
            result = replication_manager.replicate_set("test_key", "test_value")
        
        # Should succeed if primary succeeded
        # Verify warning was logged
        assert any("failed to set" in record.message for record in caplog.records)
    
    def test_replicate_set_primary_succeeds_returns_true(self):
        """Test that replicate_set returns True if primary succeeds."""
        hash_ring = ConsistentHashRing()
        hash_ring.add_node("node1")
        hash_ring.add_node("node2")
        
        mock_node1 = Mock()
        mock_node2 = Mock()
        
        # Make replica fail, but primary should succeed
        mock_node2.set.side_effect = Exception("Replica failure")
        
        nodes = {
            "node1": mock_node1,
            "node2": mock_node2
        }
        
        replication_manager = ReplicationManager(
            hash_ring=hash_ring,
            replication_factor=2,
            nodes=nodes
        )
        
        result = replication_manager.replicate_set("test_key", "test_value")
        
        # Should return True if primary succeeded
        target_nodes = hash_ring.get_nodes("test_key", 2)
        primary = target_nodes[0]
        
        if primary == "node1":
            assert result is True
    
    def test_replicate_set_no_nodes_available(self, caplog):
        """Test replicate_set when no nodes are available."""
        hash_ring = ConsistentHashRing()
        nodes = {}
        
        replication_manager = ReplicationManager(
            hash_ring=hash_ring,
            replication_factor=2,
            nodes=nodes
        )
        
        with caplog.at_level(logging.WARNING):
            result = replication_manager.replicate_set("test_key", "test_value")
        
        # Should return False
        assert result is False
        assert any("no nodes available" in record.message for record in caplog.records)
    
    def test_replicate_set_with_actual_nodes(self):
        """Integration test with actual CacheNode instances."""
        hash_ring = ConsistentHashRing()
        hash_ring.add_node("node1")
        hash_ring.add_node("node2")
        hash_ring.add_node("node3")
        
        nodes = {
            "node1": CacheNode("node1", 100, EvictionPolicy.LRU),
            "node2": CacheNode("node2", 100, EvictionPolicy.LRU),
            "node3": CacheNode("node3", 100, EvictionPolicy.LRU)
        }
        
        replication_manager = ReplicationManager(
            hash_ring=hash_ring,
            replication_factor=3,
            nodes=nodes
        )
        
        result = replication_manager.replicate_set("test_key", "test_value")
        
        assert result is True
        
        # Verify value is stored on all target nodes
        target_nodes = hash_ring.get_nodes("test_key", 3)
        for node_id in target_nodes:
            assert nodes[node_id].get("test_key") == "test_value"


class TestReplicateDelete:
    """Test replicate_delete method."""
    
    def test_replicate_delete_from_all_nodes(self):
        """Test that replicate_delete removes from all nodes."""
        hash_ring = ConsistentHashRing()
        hash_ring.add_node("node1")
        hash_ring.add_node("node2")
        hash_ring.add_node("node3")
        
        mock_node1 = Mock()
        mock_node2 = Mock()
        mock_node3 = Mock()
        
        nodes = {
            "node1": mock_node1,
            "node2": mock_node2,
            "node3": mock_node3
        }
        
        replication_manager = ReplicationManager(
            hash_ring=hash_ring,
            replication_factor=3,
            nodes=nodes
        )
        
        result = replication_manager.replicate_delete("test_key")
        
        # Should return True
        assert result is True
        
        # Get which nodes should have been called
        target_nodes = hash_ring.get_nodes("test_key", 3)
        
        # Verify delete was called on each target node
        for node_id in target_nodes:
            nodes[node_id].delete.assert_called_once_with("test_key")
    
    def test_replicate_delete_partial_replication_factor(self):
        """Test replicate_delete with replication_factor less than total nodes."""
        hash_ring = ConsistentHashRing()
        hash_ring.add_node("node1")
        hash_ring.add_node("node2")
        hash_ring.add_node("node3")
        
        mock_node1 = Mock()
        mock_node2 = Mock()
        mock_node3 = Mock()
        
        nodes = {
            "node1": mock_node1,
            "node2": mock_node2,
            "node3": mock_node3
        }
        
        replication_manager = ReplicationManager(
            hash_ring=hash_ring,
            replication_factor=2,
            nodes=nodes
        )
        
        result = replication_manager.replicate_delete("test_key")
        
        assert result is True
        
        # Verify only 2 nodes were called
        called_count = sum(1 for node in nodes.values() if node.delete.called)
        assert called_count == 2
    
    def test_replicate_delete_missing_node_logs_warning(self, caplog):
        """Test that replicate_delete logs warning when node not found but continues."""
        hash_ring = ConsistentHashRing()
        hash_ring.add_node("node1")
        hash_ring.add_node("node2")
        
        mock_node1 = Mock()
        
        # Only provide node1, node2 is missing
        nodes = {
            "node1": mock_node1
        }
        
        replication_manager = ReplicationManager(
            hash_ring=hash_ring,
            replication_factor=2,
            nodes=nodes
        )
        
        with caplog.at_level(logging.WARNING):
            result = replication_manager.replicate_delete("test_key")
        
        # Should still return True
        assert result is True
        
        # Check if warning was logged
        assert any("not found in nodes dict" in record.message for record in caplog.records)
    
    def test_replicate_delete_node_failure_logs_warning(self, caplog):
        """Test that replicate_delete logs warning when node.delete() fails but continues."""
        hash_ring = ConsistentHashRing()
        hash_ring.add_node("node1")
        hash_ring.add_node("node2")
        
        mock_node1 = Mock()
        mock_node2 = Mock()
        
        # Make node2 raise an exception
        mock_node2.delete.side_effect = Exception("Node failure")
        
        nodes = {
            "node1": mock_node1,
            "node2": mock_node2
        }
        
        replication_manager = ReplicationManager(
            hash_ring=hash_ring,
            replication_factor=2,
            nodes=nodes
        )
        
        with caplog.at_level(logging.WARNING):
            result = replication_manager.replicate_delete("test_key")
        
        # Should still return True
        assert result is True
        
        # Verify warning was logged
        assert any("failed to delete" in record.message for record in caplog.records)
    
    def test_replicate_delete_always_returns_true(self):
        """Test that replicate_delete always returns True (best-effort)."""
        hash_ring = ConsistentHashRing()
        hash_ring.add_node("node1")
        hash_ring.add_node("node2")
        
        mock_node1 = Mock()
        mock_node2 = Mock()
        
        # Make both nodes fail
        mock_node1.delete.side_effect = Exception("Node 1 failure")
        mock_node2.delete.side_effect = Exception("Node 2 failure")
        
        nodes = {
            "node1": mock_node1,
            "node2": mock_node2
        }
        
        replication_manager = ReplicationManager(
            hash_ring=hash_ring,
            replication_factor=2,
            nodes=nodes
        )
        
        result = replication_manager.replicate_delete("test_key")
        
        # Should still return True (best-effort)
        assert result is True
    
    def test_replicate_delete_with_actual_nodes(self):
        """Integration test with actual CacheNode instances."""
        hash_ring = ConsistentHashRing()
        hash_ring.add_node("node1")
        hash_ring.add_node("node2")
        hash_ring.add_node("node3")
        
        nodes = {
            "node1": CacheNode("node1", 100, EvictionPolicy.LRU),
            "node2": CacheNode("node2", 100, EvictionPolicy.LRU),
            "node3": CacheNode("node3", 100, EvictionPolicy.LRU)
        }
        
        replication_manager = ReplicationManager(
            hash_ring=hash_ring,
            replication_factor=3,
            nodes=nodes
        )
        
        # First set the key on all nodes
        target_nodes = hash_ring.get_nodes("test_key", 3)
        for node_id in target_nodes:
            nodes[node_id].set("test_key", "test_value")
        
        # Now delete via replication manager
        result = replication_manager.replicate_delete("test_key")
        
        assert result is True
        
        # Verify key is deleted from all target nodes
        for node_id in target_nodes:
            assert nodes[node_id].get("test_key") is None


class TestReplicationEdgeCases:
    """Test edge cases and error handling."""
    
    def test_replication_with_single_node_cluster(self):
        """Test replication works correctly with only one node."""
        hash_ring = ConsistentHashRing()
        hash_ring.add_node("node1")
        
        nodes = {
            "node1": CacheNode("node1", 100, EvictionPolicy.LRU)
        }
        
        replication_manager = ReplicationManager(
            hash_ring=hash_ring,
            replication_factor=3,  # Request 3 replicas but only 1 node available
            nodes=nodes
        )
        
        # Set should work
        result = replication_manager.replicate_set("test_key", "test_value")
        assert result is True
        
        # Verify value is stored
        assert nodes["node1"].get("test_key") == "test_value"
        
        # Delete should work
        result = replication_manager.replicate_delete("test_key")
        assert result is True
        
        # Verify value is deleted
        assert nodes["node1"].get("test_key") is None
    
    def test_replication_factor_equals_node_count(self):
        """Test when replication_factor equals the number of nodes."""
        hash_ring = ConsistentHashRing()
        hash_ring.add_node("node1")
        hash_ring.add_node("node2")
        
        nodes = {
            "node1": CacheNode("node1", 100, EvictionPolicy.LRU),
            "node2": CacheNode("node2", 100, EvictionPolicy.LRU)
        }
        
        replication_manager = ReplicationManager(
            hash_ring=hash_ring,
            replication_factor=2,
            nodes=nodes
        )
        
        result = replication_manager.replicate_set("test_key", "test_value")
        assert result is True
        
        # Both nodes should have the value
        target_nodes = hash_ring.get_nodes("test_key", 2)
        for node_id in target_nodes:
            assert nodes[node_id].get("test_key") == "test_value"
    
    def test_replication_with_various_data_types(self):
        """Test replication with different value types."""
        hash_ring = ConsistentHashRing()
        hash_ring.add_node("node1")
        hash_ring.add_node("node2")
        
        nodes = {
            "node1": CacheNode("node1", 100, EvictionPolicy.LRU),
            "node2": CacheNode("node2", 100, EvictionPolicy.LRU)
        }
        
        replication_manager = ReplicationManager(
            hash_ring=hash_ring,
            replication_factor=2,
            nodes=nodes
        )
        
        test_values = [
            ("string_key", "string_value"),
            ("int_key", 42),
            ("list_key", [1, 2, 3]),
            ("dict_key", {"a": 1, "b": 2}),
            ("none_key", None),
        ]
        
        for key, value in test_values:
            result = replication_manager.replicate_set(key, value)
            assert result is True
            
            # Verify value on target nodes
            target_nodes = hash_ring.get_nodes(key, 2)
            for node_id in target_nodes:
                assert nodes[node_id].get(key) == value
