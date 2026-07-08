"""Unit tests for ConsistentHashRing."""

import pytest
from hypothesis import given, strategies as st, settings
from iscache.hashring import ConsistentHashRing


class TestHashRingCore:
    """Test core hash ring functionality."""
    
    def test_add_node_creates_virtual_nodes(self):
        """Test that add_node creates the correct number of virtual nodes."""
        ring = ConsistentHashRing(virtual_nodes_per_node=150)
        
        ring.add_node("node1")
        
        # The ring should have 150 entries (virtual nodes)
        assert len(ring._ring) == 150
        
        # All entries should map to node1
        for _, node_id in ring._ring:
            assert node_id == "node1"
    
    def test_add_multiple_nodes(self):
        """Test adding multiple nodes to the ring."""
        ring = ConsistentHashRing(virtual_nodes_per_node=100)
        
        ring.add_node("node1")
        ring.add_node("node2")
        ring.add_node("node3")
        
        # Should have 300 total virtual nodes
        assert len(ring._ring) == 300
        
        # Should have entries for all three nodes
        node_ids = set(node_id for _, node_id in ring._ring)
        assert node_ids == {"node1", "node2", "node3"}
    
    def test_remove_node_removes_all_virtual_nodes(self):
        """Test that remove_node removes all virtual nodes for a physical node."""
        ring = ConsistentHashRing(virtual_nodes_per_node=100)
        
        ring.add_node("node1")
        ring.add_node("node2")
        ring.add_node("node3")
        
        # Remove node2
        ring.remove_node("node2")
        
        # Should have 200 virtual nodes remaining
        assert len(ring._ring) == 200
        
        # Should only have node1 and node3
        node_ids = set(node_id for _, node_id in ring._ring)
        assert node_ids == {"node1", "node3"}
        
        # Ensure no node2 entries remain
        for _, node_id in ring._ring:
            assert node_id != "node2"
    
    def test_ring_remains_sorted_after_add(self):
        """Test that the ring maintains sorted order after adding nodes."""
        ring = ConsistentHashRing(virtual_nodes_per_node=50)
        
        ring.add_node("node1")
        ring.add_node("node2")
        
        # Verify ring is sorted by hash value
        hash_values = [hash_val for hash_val, _ in ring._ring]
        assert hash_values == sorted(hash_values)


class TestKeyToNodeMapping:
    """Test key-to-node mapping functionality."""
    
    def test_get_node_empty_ring_returns_none(self):
        """Test that get_node returns None when the ring is empty."""
        ring = ConsistentHashRing()
        
        result = ring.get_node("some_key")
        
        assert result is None
    
    def test_get_node_single_node(self):
        """Test get_node with a single node in the ring."""
        ring = ConsistentHashRing()
        ring.add_node("node1")
        
        result = ring.get_node("test_key")
        
        # With only one node, all keys map to it
        assert result == "node1"
    
    def test_get_node_deterministic(self):
        """Test that get_node returns the same node for the same key."""
        ring = ConsistentHashRing()
        ring.add_node("node1")
        ring.add_node("node2")
        ring.add_node("node3")
        
        # Get node for same key multiple times
        results = [ring.get_node("consistent_key") for _ in range(10)]
        
        # All results should be identical
        assert len(set(results)) == 1
    
    def test_get_node_distributes_keys(self):
        """Test that keys are distributed across multiple nodes."""
        ring = ConsistentHashRing()
        ring.add_node("node1")
        ring.add_node("node2")
        ring.add_node("node3")
        
        # Map many keys and collect which nodes they map to
        node_assignments = {}
        for i in range(1000):
            key = f"key_{i}"
            node = ring.get_node(key)
            node_assignments[key] = node
        
        # Verify all three nodes got some keys
        assigned_nodes = set(node_assignments.values())
        assert len(assigned_nodes) == 3
        assert assigned_nodes == {"node1", "node2", "node3"}
    
    def test_get_node_wraparound(self):
        """Test that get_node correctly wraps around the ring."""
        ring = ConsistentHashRing(virtual_nodes_per_node=10)
        ring.add_node("node1")
        
        # Test various keys to ensure wraparound works
        # With only one node, all should map to node1
        for i in range(100):
            result = ring.get_node(f"key_{i}")
            assert result == "node1"


class TestReplication:
    """Test get_nodes functionality for replication."""
    
    def test_get_nodes_empty_ring(self):
        """Test get_nodes returns empty list for empty ring."""
        ring = ConsistentHashRing()
        
        result = ring.get_nodes("key", 3)
        
        assert result == []
    
    def test_get_nodes_single_node(self):
        """Test get_nodes with only one node."""
        ring = ConsistentHashRing()
        ring.add_node("node1")
        
        result = ring.get_nodes("key", 3)
        
        # Should return only node1 (can't return duplicates)
        assert result == ["node1"]
    
    def test_get_nodes_returns_distinct_nodes(self):
        """Test that get_nodes returns distinct physical nodes."""
        ring = ConsistentHashRing()
        ring.add_node("node1")
        ring.add_node("node2")
        ring.add_node("node3")
        
        result = ring.get_nodes("key", 3)
        
        # Should return exactly 3 distinct nodes
        assert len(result) == 3
        assert len(set(result)) == 3  # All unique
        assert set(result) == {"node1", "node2", "node3"}
    
    def test_get_nodes_respects_count(self):
        """Test that get_nodes returns at most count nodes."""
        ring = ConsistentHashRing()
        ring.add_node("node1")
        ring.add_node("node2")
        ring.add_node("node3")
        ring.add_node("node4")
        ring.add_node("node5")
        
        result = ring.get_nodes("key", 2)
        
        # Should return exactly 2 distinct nodes
        assert len(result) == 2
        assert len(set(result)) == 2
    
    def test_get_nodes_fewer_nodes_than_count(self):
        """Test get_nodes when there are fewer nodes than requested."""
        ring = ConsistentHashRing()
        ring.add_node("node1")
        ring.add_node("node2")
        
        result = ring.get_nodes("key", 5)
        
        # Should return only the 2 available nodes
        assert len(result) == 2
        assert set(result) == {"node1", "node2"}
    
    def test_get_nodes_zero_count(self):
        """Test get_nodes with count of 0."""
        ring = ConsistentHashRing()
        ring.add_node("node1")
        
        result = ring.get_nodes("key", 0)
        
        assert result == []


class TestHashRingStability:
    """Test that hash ring provides stability when topology changes."""
    
    def test_adding_node_preserves_unaffected_mappings(self):
        """Test that adding a node doesn't change mappings for most keys.
        
        **Validates: Requirements 6.5**
        """
        ring = ConsistentHashRing()
        ring.add_node("node1")
        ring.add_node("node2")
        
        # Map a set of keys to nodes
        initial_mappings = {}
        for i in range(100):
            key = f"key_{i}"
            initial_mappings[key] = ring.get_node(key)
        
        # Add a new node
        ring.add_node("node3")
        
        # Check mappings again
        changed_count = 0
        for key, original_node in initial_mappings.items():
            new_node = ring.get_node(key)
            if new_node != original_node:
                changed_count += 1
        
        # Most keys should still map to the same node
        # With consistent hashing, typically only ~1/3 of keys should move
        # (since we went from 2 to 3 nodes)
        # We'll be generous and just check that not ALL keys moved
        assert changed_count < 100
        
        # And that some keys did stay with their original nodes
        unchanged_count = 100 - changed_count
        assert unchanged_count > 0
    
    def test_removing_node_only_affects_its_keys(self):
        """Test that removing a node only redistributes keys that were on that node.
        
        **Validates: Requirements 6.5**
        """
        ring = ConsistentHashRing()
        ring.add_node("node1")
        ring.add_node("node2")
        ring.add_node("node3")
        
        # Map keys and track which were NOT on node2
        initial_mappings = {}
        for i in range(100):
            key = f"key_{i}"
            initial_mappings[key] = ring.get_node(key)
        
        # Remove node2
        ring.remove_node("node2")
        
        # Check that keys not originally on node2 didn't change
        for key, original_node in initial_mappings.items():
            if original_node != "node2":
                new_node = ring.get_node(key)
                # Keys that weren't on node2 should map to the same node
                assert new_node == original_node
    
    def test_add_then_remove_same_node_restores_state(self):
        """Test that adding then removing a node restores original mappings.
        
        **Validates: Requirements 6.3, 6.4**
        """
        ring = ConsistentHashRing()
        ring.add_node("node1")
        ring.add_node("node2")
        
        # Map keys to nodes initially
        initial_mappings = {}
        for i in range(50):
            key = f"key_{i}"
            initial_mappings[key] = ring.get_node(key)
        
        # Add then remove node3
        ring.add_node("node3")
        ring.remove_node("node3")
        
        # Verify all original mappings are restored
        for key, original_node in initial_mappings.items():
            current_node = ring.get_node(key)
            assert current_node == original_node


class TestThreadSafety:
    """Test thread safety of hash ring operations."""
    
    def test_concurrent_operations(self):
        """Test that concurrent operations don't corrupt the ring."""
        import threading
        
        ring = ConsistentHashRing()
        ring.add_node("node1")
        ring.add_node("node2")
        
        errors = []
        
        def add_remove_nodes():
            try:
                ring.add_node("temp_node")
                ring.get_node("test_key")
                ring.remove_node("temp_node")
            except Exception as e:
                errors.append(e)
        
        def query_nodes():
            try:
                for i in range(100):
                    ring.get_node(f"key_{i}")
            except Exception as e:
                errors.append(e)
        
        # Run operations concurrently
        threads = []
        for _ in range(5):
            t1 = threading.Thread(target=add_remove_nodes)
            t2 = threading.Thread(target=query_nodes)
            threads.extend([t1, t2])
        
        for t in threads:
            t.start()
        
        for t in threads:
            t.join()
        
        # No errors should have occurred
        assert len(errors) == 0


class TestPropertyBased:
    """Property-based tests using Hypothesis."""
    
    @given(
        keys=st.lists(st.text(min_size=1, max_size=50), min_size=1, max_size=100),
        node_ids=st.lists(st.text(min_size=1, max_size=20), min_size=1, max_size=10, unique=True)
    )
    @settings(max_examples=100, deadline=None)
    def test_property_hash_ring_determinism(self, keys, node_ids):
        """Property 8: Consistent Hash Ring Determinism.
        
        **Validates: Requirements 6.2**
        
        For any given key, get_node should always return the same node
        when called multiple times on the same ring configuration.
        """
        ring = ConsistentHashRing()
        
        # Add all nodes
        for node_id in node_ids:
            ring.add_node(node_id)
        
        # For each key, verify it maps to the same node consistently
        for key in keys:
            first_result = ring.get_node(key)
            
            # Call get_node multiple times
            for _ in range(5):
                result = ring.get_node(key)
                assert result == first_result, \
                    f"Key '{key}' mapped inconsistently: first={first_result}, later={result}"
    
    @given(
        keys=st.lists(st.text(min_size=1, max_size=50), min_size=5, max_size=50),
        initial_nodes=st.lists(st.text(min_size=1, max_size=20), min_size=2, max_size=5, unique=True),
        new_node=st.text(min_size=1, max_size=20)
    )
    @settings(max_examples=100, deadline=None)
    def test_property_hash_ring_stability_add(self, keys, initial_nodes, new_node):
        """Property 9: Hash Ring Stability Under Topology Changes (Add).
        
        **Validates: Requirements 6.5**
        
        When a new node is added to the ring, keys that were not assigned to
        positions that the new node takes over should maintain their original
        node assignment. Only a subset of keys should be redistributed.
        """
        # Ensure new_node is not in initial_nodes
        if new_node in initial_nodes:
            return
        
        ring = ConsistentHashRing()
        
        # Add initial nodes
        for node_id in initial_nodes:
            ring.add_node(node_id)
        
        # Map all keys to their initial nodes
        initial_mappings = {}
        for key in keys:
            initial_mappings[key] = ring.get_node(key)
        
        # Add new node
        ring.add_node(new_node)
        
        # Check how many keys changed
        changed_count = 0
        unchanged_count = 0
        
        for key in keys:
            new_mapping = ring.get_node(key)
            if new_mapping == initial_mappings[key]:
                unchanged_count += 1
            else:
                changed_count += 1
        
        # At least some keys should remain unchanged (stability property)
        # This is the core of consistent hashing - minimal redistribution
        # With consistent hashing, typically only 1/(n+1) keys should move
        # where n is the original number of nodes
        if len(keys) >= 10:  # Only check for meaningful sample sizes
            assert unchanged_count > 0, \
                "All keys were redistributed when adding a node - not consistent hashing behavior"
    
    @given(
        keys=st.lists(st.text(min_size=1, max_size=50), min_size=5, max_size=50),
        initial_nodes=st.lists(st.text(min_size=1, max_size=20), min_size=3, max_size=5, unique=True)
    )
    @settings(max_examples=100, deadline=None)
    def test_property_hash_ring_stability_remove(self, keys, initial_nodes):
        """Property 9: Hash Ring Stability Under Topology Changes (Remove).
        
        **Validates: Requirements 6.5, 6.4**
        
        When a node is removed, only keys that were assigned to that node
        should be redistributed. Keys on other nodes should remain unchanged.
        """
        if len(initial_nodes) < 3:
            return  # Need at least 3 nodes to test removal
        
        ring = ConsistentHashRing()
        
        # Add all nodes
        for node_id in initial_nodes:
            ring.add_node(node_id)
        
        # Map all keys
        initial_mappings = {}
        for key in keys:
            initial_mappings[key] = ring.get_node(key)
        
        # Remove one node (not the first or last, to avoid edge cases)
        node_to_remove = initial_nodes[1]
        ring.remove_node(node_to_remove)
        
        # Check that keys NOT on the removed node stayed the same
        for key in keys:
            original_node = initial_mappings[key]
            new_node = ring.get_node(key)
            
            if original_node != node_to_remove:
                # Keys that were on other nodes should not move
                assert new_node == original_node, \
                    f"Key '{key}' moved from {original_node} to {new_node} when removing {node_to_remove}"
    
    @given(
        keys=st.lists(st.text(min_size=1, max_size=50), min_size=5, max_size=30),
        node_ids=st.lists(st.text(min_size=1, max_size=20), min_size=2, max_size=5, unique=True),
        temp_node=st.text(min_size=1, max_size=20)
    )
    @settings(max_examples=100, deadline=None)
    def test_property_add_remove_restores_mappings(self, keys, node_ids, temp_node):
        """Property: Adding then removing a node restores original mappings.
        
        **Validates: Requirements 6.3, 6.5**
        
        If we add a node and then remove it, all key mappings should return
        to their original state.
        """
        # Ensure temp_node is not in node_ids
        if temp_node in node_ids:
            return
        
        ring = ConsistentHashRing()
        
        # Add initial nodes
        for node_id in node_ids:
            ring.add_node(node_id)
        
        # Map all keys
        initial_mappings = {}
        for key in keys:
            initial_mappings[key] = ring.get_node(key)
        
        # Add temporary node
        ring.add_node(temp_node)
        
        # Remove temporary node
        ring.remove_node(temp_node)
        
        # Verify all mappings are restored
        for key in keys:
            restored_mapping = ring.get_node(key)
            assert restored_mapping == initial_mappings[key], \
                f"Key '{key}' mapping changed from {initial_mappings[key]} to {restored_mapping} after add/remove cycle"
