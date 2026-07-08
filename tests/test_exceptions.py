"""Unit tests for exception hierarchy."""

import pytest
from iscache.exceptions import (
    CacheException,
    NodeUnreachableException,
    ReplicationException,
    ConsensusException,
    ConfigurationException,
)


class TestExceptionHierarchy:
    """Test cases for exception hierarchy and inheritance."""
    
    def test_cache_exception_is_base(self):
        """Test that CacheException is the base exception."""
        exc = CacheException("Test error")
        assert isinstance(exc, Exception)
        assert str(exc) == "Test error"
    
    def test_node_unreachable_exception_inherits_from_cache_exception(self):
        """Test that NodeUnreachableException inherits from CacheException."""
        exc = NodeUnreachableException("Node unavailable")
        assert isinstance(exc, CacheException)
        assert isinstance(exc, Exception)
        assert str(exc) == "Node unavailable"
    
    def test_replication_exception_inherits_from_cache_exception(self):
        """Test that ReplicationException inherits from CacheException."""
        exc = ReplicationException("Replication failed")
        assert isinstance(exc, CacheException)
        assert isinstance(exc, Exception)
        assert str(exc) == "Replication failed"
    
    def test_consensus_exception_inherits_from_cache_exception(self):
        """Test that ConsensusException inherits from CacheException."""
        exc = ConsensusException("Consensus not reached")
        assert isinstance(exc, CacheException)
        assert isinstance(exc, Exception)
        assert str(exc) == "Consensus not reached"
    
    def test_configuration_exception_inherits_from_cache_exception(self):
        """Test that ConfigurationException inherits from CacheException."""
        exc = ConfigurationException("Invalid config")
        assert isinstance(exc, CacheException)
        assert isinstance(exc, Exception)
        assert str(exc) == "Invalid config"
    
    def test_catch_cache_exception_catches_all(self):
        """Test that catching CacheException catches all derived exceptions."""
        exceptions_to_test = [
            NodeUnreachableException("test"),
            ReplicationException("test"),
            ConsensusException("test"),
            ConfigurationException("test"),
        ]
        
        for exc in exceptions_to_test:
            try:
                raise exc
            except CacheException as e:
                assert isinstance(e, CacheException)
            else:
                pytest.fail(f"Expected {type(exc).__name__} to be caught by CacheException")
    
    def test_exceptions_can_be_raised_with_custom_messages(self):
        """Test that exceptions can be raised with custom error messages."""
        custom_msg = "Custom error message with details"
        
        with pytest.raises(NodeUnreachableException, match=custom_msg):
            raise NodeUnreachableException(custom_msg)
        
        with pytest.raises(ReplicationException, match=custom_msg):
            raise ReplicationException(custom_msg)
        
        with pytest.raises(ConsensusException, match=custom_msg):
            raise ConsensusException(custom_msg)
        
        with pytest.raises(ConfigurationException, match=custom_msg):
            raise ConfigurationException(custom_msg)
    
    def test_exceptions_can_be_raised_without_message(self):
        """Test that exceptions can be raised without a message."""
        with pytest.raises(CacheException):
            raise CacheException()
        
        with pytest.raises(NodeUnreachableException):
            raise NodeUnreachableException()
        
        with pytest.raises(ReplicationException):
            raise ReplicationException()
        
        with pytest.raises(ConsensusException):
            raise ConsensusException()
        
        with pytest.raises(ConfigurationException):
            raise ConfigurationException()
    
    def test_catch_specific_exceptions(self):
        """Test that specific exceptions can be caught independently."""
        # Test catching NodeUnreachableException specifically
        try:
            raise NodeUnreachableException("node error")
        except NodeUnreachableException as e:
            assert str(e) == "node error"
        
        # Test catching ReplicationException specifically
        try:
            raise ReplicationException("replication error")
        except ReplicationException as e:
            assert str(e) == "replication error"
        
        # Test catching ConsensusException specifically
        try:
            raise ConsensusException("consensus error")
        except ConsensusException as e:
            assert str(e) == "consensus error"
        
        # Test catching ConfigurationException specifically
        try:
            raise ConfigurationException("config error")
        except ConfigurationException as e:
            assert str(e) == "config error"
