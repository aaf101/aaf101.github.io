#!/usr/bin/env python3
"""Local Ithaneian dictionary editor. Python 3, standard library only."""
import argparse
import fcntl
import hashlib
import json
import os
from pathlib import Path
import secrets
import tempfile
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import webbrowser

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
DATA = ROOT / 'data' / 'ithaneian-dictionary.json'
FIELDS = ('english', 'ithaneian', 'partOfSpeech', 'notes', 'englishDefinition', 'ithaneianDefinition')


def revision(raw):
    return hashlib.sha256(raw).hexdigest()


def validate(data):
    if not isinstance(data, dict) or data.get('version') != 1 or not isinstance(data.get('entries'), list):
        raise ValueError('Unsupported dictionary format.')
    if len(data['entries']) > 20000:
        raise ValueError('Dictionary exceeds 20,000 entries.')
    ids, seen = set(), {'english': set(), 'ithaneian': set()}
    for entry in data['entries']:
        if not isinstance(entry, dict):
            raise ValueError('Each entry must be an object.')
        identifier = entry.get('id')
        if not isinstance(identifier, str) or not identifier or len(identifier) > 200 or identifier in ids:
            raise ValueError('Every entry needs a unique ID.')
        ids.add(identifier)
        for field in FIELDS:
            if not isinstance(entry.get(field), str) or len(entry[field]) > 10000:
                raise ValueError(f'Invalid {field} field.')
            entry[field] = entry[field].strip()
        aliases = entry.get('englishAliases')
        if not isinstance(aliases, list) or any(not isinstance(a, str) or not a.strip() or len(a) > 1000 for a in aliases):
            raise ValueError('Aliases must be a list of nonempty words.')
        entry['englishAliases'] = [a.strip() for a in aliases]
        if not entry['english'] and not entry['ithaneian']:
            raise ValueError('Enter at least one word.')
        if not entry['english'] and (aliases or not entry['ithaneianDefinition']):
            raise ValueError('An entry without English needs an Ithaneian display definition.')
        if not entry['ithaneian'] and not entry['englishDefinition']:
            raise ValueError('An entry without Ithaneian needs an English display definition.')
        for language in seen:
            words = [entry[language]] + (entry['englishAliases'] if language == 'english' else [])
            for word in filter(None, words):
                import unicodedata
                key = unicodedata.normalize('NFC', word).casefold()
                if key in seen[language]:
                    raise ValueError(f'“{word}” already exists in {language}. Edit its existing entry instead.')
                seen[language].add(key)
    return data


def atomic_write(path, raw):
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, temporary = tempfile.mkstemp(prefix='.' + path.name, dir=path.parent)
    try:
        with os.fdopen(fd, 'wb') as stream:
            stream.write(raw)
            stream.flush()
            os.fsync(stream.fileno())
        os.replace(temporary, path)
    finally:
        if os.path.exists(temporary):
            os.unlink(temporary)


class EditorServer(ThreadingHTTPServer):
    def __init__(self, address, data_path=DATA):
        super().__init__(address, Handler)
        self.data_path = Path(data_path)
        self.token = secrets.token_urlsafe(32)
        self.origin = f'http://127.0.0.1:{self.server_port}'
        self.lock = threading.Lock()


class Handler(BaseHTTPRequestHandler):
    def send(self, code, content, mime='application/json; charset=utf-8'):
        raw = json.dumps(content, ensure_ascii=False).encode() if isinstance(content, dict) else content
        self.send_response(code)
        self.send_header('Content-Type', mime)
        self.send_header('Content-Length', str(len(raw)))
        self.send_header('Cache-Control', 'no-store')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.end_headers()
        self.wfile.write(raw)

    def local_host(self):
        return self.headers.get('Host') == f'127.0.0.1:{self.server.server_port}'

    def do_GET(self):
        if not self.local_host():
            return self.send(403, {'error': 'Use the local editor address printed in the terminal.'})
        if self.path == '/api/dictionary':
            try:
                raw = self.server.data_path.read_bytes()
                data = validate(json.loads(raw))
                return self.send(200, {'data': data, 'revision': revision(raw), 'token': self.server.token})
            except (OSError, ValueError) as error:
                return self.send(500, {'error': f'Cannot read dictionary: {error}'})
        assets = {'/': ('index.html', 'text/html; charset=utf-8'), '/editor.css': ('editor.css', 'text/css'), '/editor.js': ('editor.js', 'text/javascript')}
        asset = assets.get(self.path)
        if not asset:
            return self.send(404, {'error': 'Not found'})
        self.send(200, (HERE / asset[0]).read_bytes(), asset[1])

    def do_PUT(self):
        if not self.local_host() or self.headers.get('Origin') != self.server.origin or self.headers.get('X-Editor-Token') != self.server.token:
            return self.send(403, {'error': 'Please reload the local editor and try again.'})
        if self.path != '/api/dictionary':
            return self.send(404, {'error': 'Not found'})
        if self.headers.get('Content-Type', '').split(';')[0] != 'application/json':
            return self.send(415, {'error': 'Expected JSON.'})
        try:
            size = int(self.headers.get('Content-Length', '0'))
            if not 0 < size <= 8_000_000:
                return self.send(413, {'error': 'Request is too large or empty.'})
            payload = json.loads(self.rfile.read(size))
            if not isinstance(payload, dict):
                raise ValueError('Expected a save request.')
            data = validate(payload.get('data'))
            raw = (json.dumps(data, ensure_ascii=False, indent=2) + '\n').encode()
            path = self.server.data_path
            # The file lock also protects against a second editor process.
            lock_path = Path(tempfile.gettempdir()) / ('ithaneian-' + revision(str(path.resolve()).encode()) + '.lock')
            with self.server.lock, lock_path.open('a') as lock:
                fcntl.flock(lock, fcntl.LOCK_EX)
                previous = path.read_bytes()
                if payload.get('revision') != revision(previous):
                    return self.send(409, {'error': 'The dictionary changed elsewhere. Your form is still here. Reload the library before saving again.'})
                backup = path.parent / '.dictionary-backups' / f'{time.time_ns()}.json'
                atomic_write(backup, previous)
                atomic_write(path, raw)
            self.send(200, {'data': data, 'revision': revision(raw)})
        except (ValueError, TypeError) as error:
            self.send(400, {'error': str(error)})
        except OSError as error:
            self.send(500, {'error': f'Could not save dictionary: {error}'})


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--port', type=int, default=8766)
    parser.add_argument('--no-browser', action='store_true')
    args = parser.parse_args()
    try:
        server = EditorServer(('127.0.0.1', args.port))
    except OSError as error:
        parser.exit(1, f'Cannot start editor: {error}\nTry --port 8767 if another editor is already running.\n')
    print(f'Ithaneian dictionary editor: {server.origin}\nSaving to: {DATA}\nPress Ctrl+C to stop.', flush=True)
    if not args.no_browser:
        webbrowser.open(server.origin)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == '__main__':
    main()
