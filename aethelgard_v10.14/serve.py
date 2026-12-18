#!/usr/bin/env python3
"""Zero-dependency local HTTP server for Aethelgard (supports ES modules cleanly)."""
import http.server
import socketserver
import webbrowser
import os

PORT = 8080
os.chdir(os.path.dirname(os.path.abspath(__file__)))

class QuietHandler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        '.js': 'application/javascript',
        '.mjs': 'application/javascript',
        '.css': 'text/css',
        '.html': 'text/html',
    }

with socketserver.TCPServer(("", PORT), QuietHandler) as httpd:
    url = f"http://localhost:{PORT}/index.html"
    print(f"Aethelgard running at {url} (Press Ctrl+C to stop)")
    try:
        webbrowser.open(url)
    except Exception:
        pass
    httpd.serve_forever()
