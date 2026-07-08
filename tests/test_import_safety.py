"""Import safety tests — core must work without optional dependencies."""
import sys
import importlib
import pytest


def test_core_iscache_importable():
    """iscache core imports with no optional deps."""
    import iscache
    assert iscache.CacheClient is not None


def test_cache_client_importable():
    from iscache.client import CacheClient
    assert CacheClient is not None


def test_cache_node_importable():
    from iscache.node import CacheNode
    assert CacheNode is not None


def test_hashring_importable():
    from iscache.hashring import ConsistentHashRing
    assert ConsistentHashRing is not None


def test_replication_importable():
    from iscache.replication import ReplicationManager
    assert ReplicationManager is not None


def test_cluster_importable():
    from iscache.cluster import ClusterManager, ClusterTopology
    assert ClusterManager is not None
    assert ClusterTopology is not None


def test_models_importable():
    from iscache.models import CacheEntry, EvictionPolicy
    assert EvictionPolicy.LRU is not None
    assert EvictionPolicy.LFU is not None
    assert EvictionPolicy.TTL is not None


def test_exceptions_importable():
    from iscache.exceptions import (
        CacheException, NodeUnreachableException, ReplicationException,
        ConsensusException, ConfigurationException
    )
    assert issubclass(NodeUnreachableException, CacheException)
    assert issubclass(ConfigurationException, CacheException)


def test_telemetry_module_importable():
    """telemetry module itself imports without requests installed."""
    import iscache.telemetry
    assert hasattr(iscache.telemetry, 'connect_telemetry')


def test_connect_telemetry_raises_import_error_without_requests(monkeypatch):
    """connect_telemetry raises ImportError when requests not installed."""
    import builtins
    real_import = builtins.__import__

    def mock_import(name, *args, **kwargs):
        if name == 'requests':
            raise ImportError("No module named 'requests'")
        return real_import(name, *args, **kwargs)

    monkeypatch.setattr(builtins, '__import__', mock_import)

    # Remove and let monkeypatch restore so module identity is preserved
    if 'iscache.telemetry' in sys.modules:
        monkeypatch.delitem(sys.modules, 'iscache.telemetry')

    from iscache.telemetry import connect_telemetry
    from iscache import CacheClient

    client = CacheClient(["n1"])
    with pytest.raises(ImportError, match="iscache\\[dashboard\\]"):
        connect_telemetry(client, "test-app")


def test_telemetry_idempotent(monkeypatch):
    """connect_telemetry called twice returns same agent without duplicating."""
    import requests as _req
    from unittest.mock import patch, MagicMock

    mock_response = MagicMock()
    mock_response.raise_for_status.return_value = None
    mock_response.json.return_value = {"client_id": "test-id-123"}

    from iscache import CacheClient
    from iscache.telemetry import connect_telemetry

    client = CacheClient(["n1"])
    # Clear any existing agent
    if hasattr(client, '_telemetry_agent'):
        client._telemetry_agent = None

    with patch('requests.post', return_value=mock_response):
        agent1 = connect_telemetry(client, "my-app", "http://localhost:6380")
        agent2 = connect_telemetry(client, "my-app", "http://localhost:6380")

    assert agent1 is agent2
