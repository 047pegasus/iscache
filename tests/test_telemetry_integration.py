"""Integration tests for the TelemetryAgent + daemon flow."""
import time
import threading
import pytest
from unittest.mock import patch, MagicMock, call
from iscache import CacheClient
from iscache.telemetry import TelemetryAgent, connect_telemetry


def make_mock_post(client_id="test-client-id"):
    mock_response = MagicMock()
    mock_response.raise_for_status.return_value = None
    mock_response.json.return_value = {"client_id": client_id}
    return mock_response


class TestTelemetryAgentRegistration:
    def test_start_posts_to_register(self):
        client = CacheClient(["node1", "node2"])
        agent = TelemetryAgent(client, "my-app", "http://localhost:6380")

        with patch('requests.post', return_value=make_mock_post()) as mock_post:
            agent.start()

        register_call = mock_post.call_args_list[0]
        assert '/register' in register_call[0][0]
        payload = register_call[1]['json']
        assert payload['app_name'] == 'my-app'
        assert 'pid' in payload
        assert 'hostname' in payload
        assert 'node_list' in payload
        assert set(payload['node_list']) == {'node1', 'node2'}

    def test_start_stores_client_id(self):
        client = CacheClient(["node1"])
        agent = TelemetryAgent(client, "my-app", "http://localhost:6380")

        with patch('requests.post', return_value=make_mock_post("abc-123")):
            agent.start()

        assert agent._client_id == "abc-123"

    def test_start_logs_warning_on_registration_failure(self, caplog):
        import logging
        client = CacheClient(["node1"])
        agent = TelemetryAgent(client, "my-app", "http://localhost:6380")

        with patch('requests.post', side_effect=Exception("connection refused")):
            with caplog.at_level(logging.WARNING):
                agent.start()

        assert agent._client_id is None
        assert any("Failed to register" in r.message for r in caplog.records)

    def test_start_does_not_raise_on_failure(self):
        client = CacheClient(["node1"])
        agent = TelemetryAgent(client, "my-app", "http://localhost:6380")

        with patch('requests.post', side_effect=Exception("boom")):
            agent.start()  # should not raise


class TestTelemetryAgentStats:
    def test_aggregate_stats_sums_across_nodes(self):
        client = CacheClient(["node1", "node2"])
        # Perform operations to generate stats
        client.set("k1", "v1")
        client.get("k1")
        client.get("missing")

        agent = TelemetryAgent(client, "test", "http://localhost:6380")
        stats = agent._aggregate_stats()

        assert stats['hits'] >= 1
        assert stats['misses'] >= 1
        assert 'evictions' in stats
        assert 'gets' in stats


class TestTelemetryAgentShutdown:
    def test_shutdown_sends_final_metrics_and_deregisters(self):
        client = CacheClient(["node1"])
        agent = TelemetryAgent(client, "my-app", "http://localhost:6380")
        agent._client_id = "shutdown-test-id"
        agent._running = True

        with patch('requests.post') as mock_post, \
             patch('requests.delete') as mock_delete:
            mock_post.return_value = make_mock_post()
            mock_delete.return_value = MagicMock()
            agent._shutdown()

        assert mock_post.called
        assert mock_delete.called
        delete_url = mock_delete.call_args[0][0]
        assert 'shutdown-test-id' in delete_url

    def test_shutdown_with_no_client_id_does_not_raise(self):
        client = CacheClient(["node1"])
        agent = TelemetryAgent(client, "my-app", "http://localhost:6380")
        agent._client_id = None
        agent._shutdown()  # should not raise


class TestConnectTelemetry:
    def test_connect_telemetry_returns_agent(self):
        client = CacheClient(["node1"])
        if hasattr(client, '_telemetry_agent'):
            client._telemetry_agent = None

        with patch('requests.post', return_value=make_mock_post()):
            agent = connect_telemetry(client, "test-app", "http://localhost:6380")

        assert agent is not None
        assert isinstance(agent, TelemetryAgent)

    def test_connect_telemetry_sets_agent_on_client(self):
        client = CacheClient(["node1"])
        if hasattr(client, '_telemetry_agent'):
            client._telemetry_agent = None

        with patch('requests.post', return_value=make_mock_post()):
            agent = connect_telemetry(client, "test-app", "http://localhost:6380")

        assert client._telemetry_agent is agent

    def test_connect_telemetry_idempotent(self):
        client = CacheClient(["node1"])
        if hasattr(client, '_telemetry_agent'):
            client._telemetry_agent = None

        with patch('requests.post', return_value=make_mock_post()):
            agent1 = connect_telemetry(client, "test-app", "http://localhost:6380")
            agent2 = connect_telemetry(client, "test-app", "http://localhost:6380")

        assert agent1 is agent2
