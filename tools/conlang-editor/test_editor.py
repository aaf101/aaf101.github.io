"""Integration checks use an isolated dictionary, never the real wordbook."""
import copy
import http.client
import json
from pathlib import Path
import tempfile
import threading
import unittest

from server import DATA, EditorServer, validate


class EditorTests(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory()
        self.path = Path(self.temporary.name) / 'dictionary.json'
        self.original = DATA.read_bytes()
        self.path.write_bytes(self.original)
        self.server = EditorServer(('127.0.0.1', 0), self.path)
        self.thread = threading.Thread(target=self.server.serve_forever, daemon=True)
        self.thread.start()

    def tearDown(self):
        self.server.shutdown()
        self.server.server_close()
        self.thread.join()
        self.temporary.cleanup()

    def request(self, method, path='/api/dictionary', data=None, authorized=True):
        connection = http.client.HTTPConnection('127.0.0.1', self.server.server_port)
        headers = {'Content-Type': 'application/json'}
        if authorized:
            headers.update({'Origin': self.server.origin, 'X-Editor-Token': self.server.token})
        connection.request(method, path, json.dumps(data) if data is not None else None, headers)
        response = connection.getresponse()
        raw = response.read()
        status = response.status
        connection.close()
        return status, json.loads(raw)

    def test_round_trip_backup_and_conflict(self):
        status, initial = self.request('GET')
        self.assertEqual(status, 200)
        data = copy.deepcopy(initial['data'])
        entry = dict(id='test-unicode', english='test greeting', ithaneian='թեստ ɛ θ', englishAliases=['test hello'], partOfSpeech='phrase', notes='Unicode preserved: ը', englishDefinition='', ithaneianDefinition='')
        data['entries'].append(entry)
        status, saved = self.request('PUT', data={'data': data, 'revision': initial['revision']})
        self.assertEqual(status, 200)
        self.assertEqual(json.loads(self.path.read_bytes())['entries'][-1], entry)
        backups = list((self.path.parent / '.dictionary-backups').glob('*.json'))
        self.assertEqual(len(backups), 1)
        self.assertEqual(backups[0].read_bytes(), self.original)
        status, _ = self.request('PUT', data={'data': initial['data'], 'revision': initial['revision']})
        self.assertEqual(status, 409)
        self.assertEqual(json.loads(self.path.read_bytes()), saved['data'])
        data['entries'][-1]['notes'] = 'Edited note'
        status, edited = self.request('PUT', data={'data': data, 'revision': saved['revision']})
        self.assertEqual(status, 200)
        data['entries'].pop()
        status, _ = self.request('PUT', data={'data': data, 'revision': edited['revision']})
        self.assertEqual(status, 200)
        self.assertEqual(json.loads(self.path.read_bytes()), initial['data'])

    def test_rejected_writes_do_not_touch_file(self):
        _, initial = self.request('GET')
        status, _ = self.request('PUT', data=initial, authorized=False)
        self.assertEqual(status, 403)
        data = copy.deepcopy(initial['data'])
        data['entries'][1]['englishAliases'].append('HELLO')
        status, _ = self.request('PUT', data={'data': data, 'revision': initial['revision']})
        self.assertEqual(status, 400)
        status, _ = self.request('PUT', data={'data': {'version': 1, 'entries': [None]}, 'revision': initial['revision']})
        self.assertEqual(status, 400)
        self.assertEqual(self.path.read_bytes(), self.original)
        self.assertFalse((self.path.parent / '.dictionary-backups').exists())

    def test_server_exposes_only_editor_assets(self):
        for path in ['/server.py', '/../../research.html', '/data/ithaneian-dictionary.json']:
            status, _ = self.request('GET', path)
            self.assertEqual(status, 404)

    def test_unicode_equivalent_duplicates(self):
        data = json.loads(self.original)
        data['entries'][0]['englishAliases'] = ['caf\u00e9', 'cafe\u0301']
        with self.assertRaisesRegex(ValueError, 'already exists'):
            validate(data)


if __name__ == '__main__':
    unittest.main()
