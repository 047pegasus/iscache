"""iscache-dashboard — serves the pre-built React dashboard UI."""
import sys
import threading
import time
import webbrowser
from pathlib import Path

STATIC_DIR = Path(__file__).parent / "dashboard_static"


def create_app(daemon_url: str = "http://localhost:6380"):
    """Create and return the Flask app for serving dashboard static assets."""
    try:
        from flask import Flask, send_from_directory
    except ImportError:
        raise ImportError("iscache[dashboard] is required: pip install iscache[dashboard]")

    app = Flask(__name__, static_folder=str(STATIC_DIR), static_url_path="")

    @app.route("/")
    def index():
        if not STATIC_DIR.exists():
            return (
                "<h1>Dashboard not built yet</h1>"
                "<p>Run: cd iscache/dashboard_ui && npm install && npm run build</p>",
                503,
            )
        return send_from_directory(str(STATIC_DIR), "index.html")

    @app.route("/<path:path>")
    def static_files(path: str):
        return send_from_directory(str(STATIC_DIR), path)

    return app


def main() -> None:
    """Entry point for iscache-dashboard console script."""
    # Dependency guard
    try:
        import flask  # noqa: F401
        import click  # noqa: F401
    except ImportError:
        print("iscache[dashboard] is required: pip install iscache[dashboard]")
        sys.exit(1)

    import click as _click

    @_click.command()
    @_click.option("--port", default=6381, type=int, help="Port to serve on (default 6381)")
    @_click.option(
        "--daemon-url",
        default="http://localhost:6380",
        help="Daemon URL (default http://localhost:6380)",
    )
    def _main(port: int, daemon_url: str) -> None:
        """Start the isCache dashboard web server."""
        app = create_app(daemon_url=daemon_url)

        # Open browser after short delay so server is ready
        def _open_browser():
            time.sleep(1.0)
            webbrowser.open(f"http://localhost:{port}")

        threading.Thread(target=_open_browser, daemon=True).start()

        print(f"isCache Dashboard running at http://localhost:{port}")
        print(f"Fetching metrics from daemon at {daemon_url}")
        app.run(host="127.0.0.1", port=port, debug=False)

    _main()
