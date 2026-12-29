"""sync_schedule.py runs unattended in GitHub Actions: a refusal must say who refused and why, not end in a traceback."""
import subprocess
import sys
import threading
import unittest
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

SCRIPTS = Path(__file__).resolve().parent.parent


class Refuses(BaseHTTPRequestHandler):
    def do_GET(self):
        body = b'{"ok": false, "reason": "Not allowed"}'
        self.send_response(403)
        self.send_header('content-type', 'application/json')
        self.send_header('content-length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, *a):
        pass


class SaysWhyItWasRefused(unittest.TestCase):
    def test_prints_the_status_and_the_reason(self):
        srv = HTTPServer(('127.0.0.1', 0), Refuses)
        threading.Thread(target=srv.serve_forever, daemon=True).start()
        try:
            env = {'PATH': '/usr/bin:/bin', 'ADMIN_ORIGIN': f'http://127.0.0.1:{srv.server_port}',
                   'POSTER_CLIENT_ID': 'id', 'POSTER_CLIENT_SECRET': 'secret'}
            r = subprocess.run([sys.executable, 'sync_schedule.py'], cwd=SCRIPTS, env=env, capture_output=True, text=True)
        finally:
            srv.shutdown()
        self.assertNotEqual(r.returncode, 0)
        self.assertNotIn('Traceback', r.stderr)
        self.assertIn('403', r.stderr)
        self.assertIn('Not allowed', r.stderr)
