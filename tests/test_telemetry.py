"""Unit tests for iscache telemetry SDK."""

import unittest
from unittest.mock import Mock, MagicMock, patch, call
import time
import threading
from iscache.telemetry import TelemetryAgent, connect_telemetry


class TestConnectTelemetry(unittest.TestCase):
    """Tests for the connect_telemetry function."""

    def test_raises_import_error_when_requests_not_available(self):
        """Test that connect_telemetry raises ImportError when requests is not installed."""
        client = Mock()

        with patch.dict("sys.modules", {"requests": None}):
            with patch("builtins.__import__", side_effect=ImportError("No module named 'requests'")):
                with self.assertRaises(ImportError) as cm:
                    connect_telemetry(client, "test-app")

                self.assertIn("iscache[dashboard] is required", str(cm.exception))
                self.assertIn("pip install iscache[dashboard]", str(cm.exception))

    def test_idempotent_returns_same_agent(self):
        """Test that calling connect_telemetry twice on the same client returns the same agent."""
        client = Mock()
        client.nodes = {"node1": Mock()}
        # Explicitly initialise so the idempotency guard sees None on first call
        client._telemetry_agent = None

        # Mock requests module
        mock_requests = MagicMock()
        mock_response = Mock()
        mock_response.json.return_value = {"client_id": "test-client-id"}
        mock_requests.post.return_value = mock_response

        with patch.dict("sys.modules", {"requests": mock_requests}):
            # First call
            agent1 = connect_telemetry(client, "test-app")

            # Second call
            agent2 = connect_telemetry(client, "test-app")

            # Should return the same instance
            self.assertIs(agent1, agent2)
            self.assertIs(agent1, client._telemetry_agent)

            # Registration should only happen once
            self.assertEqual(mock_requests.post.call_count, 1)


class TestTelemetryAgentStart(unittest.TestCase):
    """Tests for TelemetryAgent.start() method."""

    def test_start_calls_post_register_with_correct_fields(self):
        """Test that start() calls POST /register with app_name, pid, hostname, and node_list."""
        client = Mock()
        client.nodes = {"node1": Mock(), "node2": Mock()}

        agent = TelemetryAgent(client, "test-app", "http://localhost:6380")

        # Mock requests
        mock_requests = MagicMock()
        mock_response = Mock()
        mock_response.json.return_value = {"client_id": "test-uuid"}
        mock_requests.post.return_value = mock_response

        with patch.dict("sys.modules", {"requests": mock_requests}):
            agent.start()

        # Verify POST /register was called
        mock_requests.post.assert_called_once()
        call_args = mock_requests.post.call_args

        self.assertEqual(call_args[0][0], "http://localhost:6380/register")

        # Check JSON payload
        json_data = call_args[1]["json"]
        self.assertEqual(json_data["app_name"], "test-app")
        self.assertIsInstance(json_data["pid"], int)
        self.assertIsInstance(json_data["hostname"], str)
        self.assertEqual(json_data["node_list"], ["node1", "node2"])

    def test_start_logs_warning_when_registration_fails(self):
        """Test that start() logs a warning when registration fails without raising exception."""
        client = Mock()
        client.nodes = {"node1": Mock()}

        agent = TelemetryAgent(client, "test-app", "http://localhost:6380")

        # Mock requests to raise an exception
        mock_requests = MagicMock()
        mock_requests.post.side_effect = Exception("Connection refused")

        with patch.dict("sys.modules", {"requests": mock_requests}):
            with patch("iscache.telemetry.logger") as mock_logger:
                agent.start()

                # Should log warning
                mock_logger.warning.assert_called_once()
                self.assertIn("Failed to register", str(mock_logger.warning.call_args))

                # Should not set client_id or start threads
                self.assertIsNone(agent._client_id)
                self.assertFalse(agent._running)


class TestTelemetryAgentMetrics(unittest.TestCase):
    """Tests for TelemetryAgent metrics aggregation and pushing."""

    def test_metrics_loop_aggregates_stats_from_all_nodes(self):
        """Test that _aggregate_stats sums hits, misses, and evictions across all nodes."""
        node1 = Mock()
        node1.get_stats.return_value = {"hits": 10, "misses": 5, "evictions": 2}

        node2 = Mock()
        node2.get_stats.return_value = {"hits": 15, "misses": 8, "evictions": 3}

        client = Mock()
        client.nodes = {"node1": node1, "node2": node2}

        agent = TelemetryAgent(client, "test-app", "http://localhost:6380")
        aggregated = agent._aggregate_stats()

        self.assertEqual(aggregated["hits"], 25)
        self.assertEqual(aggregated["misses"], 13)
        self.assertEqual(aggregated["evictions"], 5)
        self.assertEqual(aggregated["gets"], 25)  # gets = hits
        self.assertEqual(aggregated["sets"], 0)
        self.assertEqual(aggregated["dels"], 0)

    def test_metrics_loop_pushes_to_daemon(self):
        """Test that _metrics_loop calls POST /metrics with aggregated stats."""
        node1 = Mock()
        node1.get_stats.return_value = {"hits": 10, "misses": 5, "evictions": 2}

        client = Mock()
        client.nodes = {"node1": node1}

        agent = TelemetryAgent(client, "test-app", "http://localhost:6380")
        agent._client_id = "test-uuid"
        agent._running = True

        # Mock requests
        mock_requests = MagicMock()

        # Run one iteration of metrics loop manually
        with patch.dict("sys.modules", {"requests": mock_requests}):
            with patch("time.sleep") as mock_sleep:
                # Stop after first iteration
                def stop_running(*args):
                    agent._running = False

                mock_sleep.side_effect = stop_running

                agent._metrics_loop()

        # Verify POST /metrics was called
        mock_requests.post.assert_called()
        call_args = mock_requests.post.call_args

        self.assertEqual(call_args[0][0], "http://localhost:6380/metrics")
        json_data = call_args[1]["json"]
        self.assertEqual(json_data["client_id"], "test-uuid")
        self.assertEqual(json_data["hits"], 10)
        self.assertEqual(json_data["misses"], 5)
        self.assertEqual(json_data["evictions"], 2)


class TestTelemetryAgentShutdown(unittest.TestCase):
    """Tests for TelemetryAgent shutdown behavior."""

    def test_shutdown_sends_final_metrics_and_delete(self):
        """Test that _shutdown sends final POST /metrics and DELETE /register."""
        node1 = Mock()
        node1.get_stats.return_value = {"hits": 100, "misses": 50, "evictions": 10}

        client = Mock()
        client.nodes = {"node1": node1}

        agent = TelemetryAgent(client, "test-app", "http://localhost:6380")
        agent._client_id = "test-uuid"
        agent._running = True

        # Mock requests
        mock_requests = MagicMock()

        with patch.dict("sys.modules", {"requests": mock_requests}):
            agent._shutdown()

        # Should have called POST /metrics and DELETE /register
        self.assertEqual(mock_requests.post.call_count, 1)
        self.assertEqual(mock_requests.delete.call_count, 1)

        # Check POST /metrics
        post_call = mock_requests.post.call_args
        self.assertEqual(post_call[0][0], "http://localhost:6380/metrics")
        self.assertEqual(post_call[1]["json"]["client_id"], "test-uuid")

        # Check DELETE /register
        delete_call = mock_requests.delete.call_args
        self.assertEqual(delete_call[0][0], "http://localhost:6380/register/test-uuid")

        # Should set _running to False
        self.assertFalse(agent._running)

    def test_shutdown_swallows_all_exceptions(self):
        """Test that _shutdown doesn't raise exceptions even if requests fail."""
        client = Mock()
        client.nodes = {"node1": Mock()}

        agent = TelemetryAgent(client, "test-app", "http://localhost:6380")
        agent._client_id = "test-uuid"

        # Mock requests to raise exceptions
        mock_requests = MagicMock()
        mock_requests.post.side_effect = Exception("Network error")
        mock_requests.delete.side_effect = Exception("Network error")

        with patch.dict("sys.modules", {"requests": mock_requests}):
            # Should not raise
            try:
                agent._shutdown()
            except Exception as e:
                self.fail(f"_shutdown raised exception: {e}")


if __name__ == "__main__":
    unittest.main()
