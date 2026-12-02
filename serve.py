#!/usr/bin/env python3
"""Serve the portfolio on the local machine."""

import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path


class PortfolioHandler(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, ".mjs": "text/javascript"}

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=8000, help="Local port (default: 8000, 0 picks a free port)")
    args = parser.parse_args()
    if not 0 <= args.port <= 65535:
        parser.error("--port must be between 0 and 65535")

    host = "127.0.0.1"
    handler = partial(PortfolioHandler, directory=Path(__file__).resolve().parent)
    try:
        server = ThreadingHTTPServer((host, args.port), handler)
    except OSError as error:
        parser.exit(1, f"Could not serve the portfolio on {host}:{args.port}: {error}\n")

    with server:
        print(f"Portfolio running at http://{host}:{server.server_port}/ (Ctrl+C to stop)", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
