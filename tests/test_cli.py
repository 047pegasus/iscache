"""Tests for iscache CLI module.

This test module covers:
- Startup banner display
- Each command with valid arguments
- Invalid argument counts and types
- Invalid TTL values
- Unknown command error handling
- Case-insensitive command dispatch
"""

import sys
from io import StringIO
from unittest.mock import MagicMock, patch

import pytest

from iscache import CacheClient
from iscache.cli import (
    COMMANDS,
    green,
    red,
    yellow,
    handle_set,
    handle_get,
    handle_del,
    handle_exists,
    handle_stats,
    handle_nodes,
    handle_topology,
    handle_flush,
    handle_ping,
    handle_help,
    handle_exit,
    run_repl,
)


# ---------------------------------------------------------------------------
# Color helper tests
# ---------------------------------------------------------------------------

def test_green_color():
    """Verify green() produces ANSI green output."""
    output = green("test")
    assert "test" in output
    # Just check that some ANSI code is present (implementation detail may vary)
    assert "\x1b[" in output or output.startswith("\033[")


def test_red_color():
    """Verify red() produces ANSI red output."""
    output = red("test")
    assert "test" in output
    assert "\x1b[" in output or output.startswith("\033[")


def test_yellow_color():
    """Verify yellow() produces ANSI yellow output."""
    output = yellow("test")
    assert "test" in output
    assert "\x1b[" in output or output.startswith("\033[")


# ---------------------------------------------------------------------------
# Command handler tests
# ---------------------------------------------------------------------------

def test_handle_set_valid():
    """SET with valid key-value should call client.set and return OK."""
    client = MagicMock()
    result = handle_set(client, ["key1", "value1"])
    client.set.assert_called_once_with("key1", "value1", ttl=None)
    assert "OK" in result


def test_handle_set_valid_with_ttl():
    """SET with valid TTL should call client.set with ttl parameter."""
    client = MagicMock()
    result = handle_set(client, ["key1", "value1", "300"])
    client.set.assert_called_once_with("key1", "value1", ttl=300)
    assert "OK" in result


def test_handle_set_missing_args():
    """SET with < 2 args should return usage error."""
    client = MagicMock()
    result = handle_set(client, [])
    assert "Usage: SET" in result
    result = handle_set(client, ["key_only"])
    assert "Usage: SET" in result


def test_handle_set_invalid_ttl():
    """SET with non-positive TTL should return error."""
    client = MagicMock()
    result = handle_set(client, ["key", "val", "0"])
    assert "TTL must be a positive integer" in result
    result = handle_set(client, ["key", "val", "-10"])
    assert "TTL must be a positive integer" in result
    result = handle_set(client, ["key", "val", "abc"])
    assert "TTL must be a positive integer" in result


def test_handle_get_valid():
    """GET with existing key should return green value."""
    client = MagicMock()
    client.get.return_value = "myvalue"
    result = handle_get(client, ["mykey"])
    client.get.assert_called_once_with("mykey")
    assert "myvalue" in result


def test_handle_get_missing_key():
    """GET with non-existent key should return yellow (nil)."""
    client = MagicMock()
    client.get.return_value = None
    result = handle_get(client, ["nokey"])
    assert "(nil)" in result


def test_handle_get_no_args():
    """GET without arguments should return usage error."""
    client = MagicMock()
    result = handle_get(client, [])
    assert "Usage: GET" in result


def test_handle_del_valid():
    """DEL with key should call client.delete and return OK."""
    client = MagicMock()
    result = handle_del(client, ["mykey"])
    client.delete.assert_called_once_with("mykey")
    assert "OK" in result


def test_handle_del_no_args():
    """DEL without arguments should return usage error."""
    client = MagicMock()
    result = handle_del(client, [])
    assert "Usage: DEL" in result


def test_handle_exists_key_exists():
    """EXISTS with existing key should return green 1."""
    client = MagicMock()
    client.get.return_value = "somevalue"
    result = handle_exists(client, ["mykey"])
    assert "1" in result


def test_handle_exists_key_missing():
    """EXISTS with missing key should return yellow 0."""
    client = MagicMock()
    client.get.return_value = None
    result = handle_exists(client, ["nokey"])
    assert "0" in result


def test_handle_exists_no_args():
    """EXISTS without arguments should return usage error."""
    client = MagicMock()
    result = handle_exists(client, [])
    assert "Usage: EXISTS" in result


def test_handle_stats():
    """STATS should return formatted table with hit/miss/eviction counts."""
    node1 = MagicMock()
    node1.get_stats.return_value = {"hits": 10, "misses": 2, "evictions": 1, "size": 5}
    node2 = MagicMock()
    node2.get_stats.return_value = {"hits": 20, "misses": 5, "evictions": 0, "size": 10}

    client = MagicMock()
    client.nodes = {"node-1": node1, "node-2": node2}

    result = handle_stats(client, [])
    assert "NODE" in result
    assert "HITS" in result
    assert "MISSES" in result
    assert "EVICTIONS" in result
    assert "node-1" in result
    assert "node-2" in result
    assert "10" in result
    assert "20" in result


def test_handle_nodes():
    """NODES should return formatted table with policy, capacity, size."""
    from iscache.models import EvictionPolicy

    node1 = MagicMock()
    node1.eviction_policy = EvictionPolicy.LRU
    node1.capacity = 1000
    node1.get_stats.return_value = {"size": 50}

    node2 = MagicMock()
    node2.eviction_policy = EvictionPolicy.LFU
    node2.capacity = 500
    node2.get_stats.return_value = {"size": 100}

    client = MagicMock()
    client.nodes = {"node-A": node1, "node-B": node2}

    result = handle_nodes(client, [])
    assert "NODE" in result
    assert "POLICY" in result
    assert "CAPACITY" in result
    assert "SIZE" in result
    assert "node-A" in result
    assert "node-B" in result
    assert "LRU" in result
    assert "LFU" in result


def test_handle_topology():
    """TOPOLOGY should display version, timestamp, and hash ring state."""
    from iscache.cluster import ClusterTopology

    topo = ClusterTopology(
        nodes={"node-1": "active", "node-2": "active"},
        version=5,
        timestamp=1234567890.0,
        hash_ring_state=["node-1", "node-2"],
    )

    client = MagicMock()
    client.get_topology.return_value = topo

    result = handle_topology(client, [])
    assert "Version" in result
    assert "5" in result
    assert "Timestamp" in result
    assert "1234567890" in result
    assert "Hash ring" in result
    assert "node-1" in result
    assert "node-2" in result


def test_handle_flush():
    """FLUSH should delete all keys from all nodes."""
    node1 = MagicMock()
    node1._storage = {"key1": MagicMock(), "key2": MagicMock()}

    node2 = MagicMock()
    node2._storage = {"key3": MagicMock()}

    client = MagicMock()
    client.nodes = {"n1": node1, "n2": node2}

    result = handle_flush(client, [])
    # Should have called delete for each key
    assert client.delete.call_count == 3
    assert "Flushed 3 keys" in result


def test_handle_ping():
    """PING should return PONG."""
    client = MagicMock()
    result = handle_ping(client, [])
    assert "PONG" in result


def test_handle_help():
    """HELP should list all available commands."""
    client = MagicMock()
    result = handle_help(client, [])
    assert "SET" in result
    assert "GET" in result
    assert "DEL" in result
    assert "EXISTS" in result
    assert "STATS" in result
    assert "NODES" in result
    assert "TOPOLOGY" in result
    assert "FLUSH" in result
    assert "PING" in result
    assert "HELP" in result
    assert "EXIT" in result


def test_handle_exit():
    """EXIT should call sys.exit(0)."""
    client = MagicMock()
    with pytest.raises(SystemExit) as exc_info:
        handle_exit(client, [])
    assert exc_info.value.code == 0


# ---------------------------------------------------------------------------
# Case-insensitive command dispatch
# ---------------------------------------------------------------------------

def test_commands_dict_has_all_commands():
    """Verify COMMANDS dict contains all expected commands."""
    assert "SET" in COMMANDS
    assert "GET" in COMMANDS
    assert "DEL" in COMMANDS
    assert "EXISTS" in COMMANDS
    assert "STATS" in COMMANDS
    assert "NODES" in COMMANDS
    assert "TOPOLOGY" in COMMANDS
    assert "FLUSH" in COMMANDS
    assert "PING" in COMMANDS
    assert "HELP" in COMMANDS
    assert "EXIT" in COMMANDS
    assert "QUIT" in COMMANDS


def test_command_case_normalization():
    """Commands should be case-insensitive (normalized to uppercase)."""
    # The REPL loop calls cmd.upper() before dispatching
    # Here we just verify that the uppercase keys exist
    assert COMMANDS["SET"] is handle_set
    assert "get" not in COMMANDS  # lowercase not in dict
    # The actual normalization happens in run_repl, which we test below


# ---------------------------------------------------------------------------
# Banner and REPL loop tests
# ---------------------------------------------------------------------------

def test_run_repl_prints_banner(capsys):
    """REPL should print startup banner with mode and version."""
    client = MagicMock()
    client.nodes = {}

    # Simulate user entering "EXIT" immediately
    with patch("iscache.cli.PromptSession") as mock_session_cls:
        mock_session_inst = MagicMock()
        mock_session_cls.return_value = mock_session_inst
        mock_session_inst.prompt.side_effect = ["exit"]

        with pytest.raises(SystemExit):
            run_repl(client, "test-mode")

    captured = capsys.readouterr()
    assert "isCache CLI" in captured.out
    assert "Mode: test-mode" in captured.out
    assert "Type HELP for available commands" in captured.out


def test_run_repl_unknown_command(capsys):
    """Unknown command should print error and continue."""
    client = MagicMock()
    client.nodes = {}

    with patch("iscache.cli.PromptSession") as mock_session_cls:
        mock_session_inst = MagicMock()
        mock_session_cls.return_value = mock_session_inst
        mock_session_inst.prompt.side_effect = ["BADCMD", "exit"]

        with pytest.raises(SystemExit):
            run_repl(client, "test")

    captured = capsys.readouterr()
    assert "Unknown command: BADCMD" in captured.out


def test_run_repl_exception_handling(capsys):
    """Exceptions from cache operations should be caught and printed."""
    client = MagicMock()
    client.set.side_effect = Exception("Mock error")
    client.nodes = {}

    with patch("iscache.cli.PromptSession") as mock_session_cls:
        mock_session_inst = MagicMock()
        mock_session_cls.return_value = mock_session_inst
        mock_session_inst.prompt.side_effect = ["set key val", "exit"]

        with pytest.raises(SystemExit):
            run_repl(client, "test")

    captured = capsys.readouterr()
    assert "Mock error" in captured.out


def test_run_repl_case_insensitive(capsys):
    """Commands should work in any case."""
    client = MagicMock()
    client.nodes = {}

    with patch("iscache.cli.PromptSession") as mock_session_cls:
        mock_session_inst = MagicMock()
        mock_session_cls.return_value = mock_session_inst
        # Use lowercase "ping" and "exit"
        mock_session_inst.prompt.side_effect = ["ping", "exit"]

        with pytest.raises(SystemExit):
            run_repl(client, "test")

    captured = capsys.readouterr()
    assert "PONG" in captured.out


# ---------------------------------------------------------------------------
# Integration test with real CacheClient
# ---------------------------------------------------------------------------

def test_integration_set_get():
    """Integration test: SET and GET should work with real CacheClient."""
    client = CacheClient(["test-node"])

    # SET command
    result = handle_set(client, ["mykey", "myvalue"])
    assert "OK" in result

    # GET command
    result = handle_get(client, ["mykey"])
    assert "myvalue" in result

    # GET non-existent key
    result = handle_get(client, ["nokey"])
    assert "(nil)" in result


def test_integration_del_exists():
    """Integration test: DEL and EXISTS should work with real CacheClient."""
    client = CacheClient(["test-node"])

    # Set a key first
    handle_set(client, ["delkey", "delvalue"])

    # EXISTS should return 1
    result = handle_exists(client, ["delkey"])
    assert "1" in result

    # DEL the key
    result = handle_del(client, ["delkey"])
    assert "OK" in result

    # EXISTS should now return 0
    result = handle_exists(client, ["delkey"])
    assert "0" in result


def test_integration_stats_nodes():
    """Integration test: STATS and NODES should work with real CacheClient."""
    client = CacheClient(["node1", "node2"])

    # Perform some operations to generate stats
    handle_set(client, ["k1", "v1"])
    handle_get(client, ["k1"])
    handle_get(client, ["nonexistent"])

    # STATS should include node IDs
    result = handle_stats(client, [])
    assert "node1" in result or "node2" in result
    assert "HITS" in result
    assert "MISSES" in result

    # NODES should include policy and capacity
    result = handle_nodes(client, [])
    assert "node1" in result or "node2" in result
    assert "LRU" in result
    assert "CAPACITY" in result


def test_integration_flush():
    """Integration test: FLUSH should delete all keys."""
    client = CacheClient(["flush-node"])

    # Add some keys
    handle_set(client, ["k1", "v1"])
    handle_set(client, ["k2", "v2"])
    handle_set(client, ["k3", "v3"])

    # Flush all
    result = handle_flush(client, [])
    assert "Flushed" in result

    # Verify all keys are gone
    assert handle_get(client, ["k1"]) == yellow("(nil)")
    assert handle_get(client, ["k2"]) == yellow("(nil)")
    assert handle_get(client, ["k3"]) == yellow("(nil)")
