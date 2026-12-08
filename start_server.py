#!/usr/bin/env python3
"""Local HTTP server for the hanakakusen game (ES modules need http://, not file://).

Run:  python start_server.py [port]        (default port 8080)
Then: http://localhost:8080/hanakakusen/index.html
"""
import datetime
import http.server
import json
import os
import re
import socketserver
import sys

DEFAULT_PORT = 8080
DIRECTORY = os.path.dirname(os.path.abspath(__file__))


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=DIRECTORY, **kwargs)

    def end_headers(self):
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Cross-Origin-Opener-Policy', 'same-origin')
        self.send_header('Cache-Control', 'no-cache')
        super().end_headers()

    # --- tiny Range support so <audio> seeking works ---
    def send_head(self):
        rng = self.headers.get('Range')
        path = self.translate_path(self.path)
        if not rng or not os.path.isfile(path):
            return super().send_head()
        m = re.match(r'bytes=(\d*)-(\d*)$', rng.strip())
        if not m:
            return super().send_head()
        size = os.path.getsize(path)
        start = int(m.group(1)) if m.group(1) else 0
        end = int(m.group(2)) if m.group(2) else size - 1
        end = min(end, size - 1)
        if start > end:
            self.send_error(416)
            return None
        f = open(path, 'rb')
        f.seek(start)
        self.send_response(206)
        self.send_header('Content-Type', self.guess_type(path))
        self.send_header('Content-Range', 'bytes %d-%d/%d' % (start, end, size))
        self.send_header('Accept-Ranges', 'bytes')
        self.send_header('Content-Length', str(end - start + 1))
        self.end_headers()
        return _RangeFile(f, end - start + 1)

    def log_message(self, fmt, *args):
        pass  # quiet

    # --- ご意見箱 (feedback box) works offline: save posts to koe_inbox.jsonl ---
    def do_POST(self):
        if not self.path.split('?')[0].rstrip('/').endswith('/api/koe/post'):
            self.send_error(404)
            return
        try:
            n = int(self.headers.get('Content-Length') or 0)
            raw = self.rfile.read(n) if n else b'{}'
            data = json.loads(raw.decode('utf-8', 'replace') or '{}')
            rec = {'at': datetime.datetime.now().isoformat(timespec='seconds'), 'data': data}
            os.makedirs(os.path.join(DIRECTORY, 'koe_inbox'), exist_ok=True)
            with open(os.path.join(DIRECTORY, 'koe_inbox', 'koe_inbox.jsonl'), 'a', encoding='utf-8') as f:
                f.write(json.dumps(rec, ensure_ascii=False) + '\n')
            body = b'{"ok":true}'
        except Exception:
            body = b'{"ok":false}'
        self.send_response(200)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)


class _RangeFile:
    def __init__(self, f, remaining):
        self.f = f
        self.left = remaining

    def read(self, n=-1):
        if self.left <= 0:
            return b''
        if n < 0 or n > self.left:
            n = self.left
        data = self.f.read(n)
        self.left -= len(data)
        return data

    def close(self):
        self.f.close()


class Server(socketserver.ThreadingTCPServer):
    allow_reuse_address = True
    daemon_threads = True


if __name__ == '__main__':
    port = int(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT_PORT
    os.chdir(DIRECTORY)
    print('Serving %s at http://localhost:%d' % (DIRECTORY, port))
    print('Open http://localhost:%d/hanakakusen/index.html' % port)
    try:
        with Server(('', port), Handler) as httpd:
            httpd.serve_forever()
    except KeyboardInterrupt:
        print('\nServer stopped.')
    except OSError as e:
        print('Could not start on port %d (%s). Try another port: python start_server.py 8081' % (port, e))
