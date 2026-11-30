"""Real HTTP negotiation and byte preservation for review delivery."""
from functools import partial
import gzip
from http.server import ThreadingHTTPServer
import importlib.util
from pathlib import Path
import tempfile
import threading
import unittest
from urllib.error import HTTPError
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('delivery_transport', ROOT / 'scripts/delivery_transport.py')
transport = importlib.util.module_from_spec(spec)
spec.loader.exec_module(transport)


class QuietHandler(transport.DeliveryHandler):
    def log_message(self, *args):
        pass


class TransportTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.folder = Path(self.temp.name)
        self.original = bytes(range(256)) * 20
        (self.folder / 'techdown.glb').write_bytes(self.original)
        (self.folder / 'preview.html').write_text('<html>Utekos</html>')
        self.manifest = transport.prepare_transport(self.folder)
        self.server = ThreadingHTTPServer(('127.0.0.1', 0), partial(QuietHandler, directory=self.folder))
        self.thread = threading.Thread(target=self.server.serve_forever, daemon=True)
        self.thread.start()
        self.addCleanup(self.stop)
        self.url = f'http://127.0.0.1:{self.server.server_port}/techdown.glb'

    def stop(self):
        self.server.shutdown()
        self.server.server_close()
        self.thread.join()

    def test_gzip_get_roundtrips_to_original_bytes(self):
        with urlopen(Request(self.url, headers={'Accept-Encoding': 'br, gzip'})) as response:
            body = response.read()
            self.assertEqual(response.headers['Content-Encoding'], 'gzip')
            self.assertEqual(response.headers['Vary'], 'Accept-Encoding')
            self.assertEqual(int(response.headers['Content-Length']), len(body))
            self.assertEqual(gzip.decompress(body), self.original)
        self.assertEqual((self.folder / 'techdown.glb').read_bytes(), self.original)

    def test_explicit_gzip_refusal_overrides_wildcard(self):
        with urlopen(Request(self.url, headers={'Accept-Encoding': '*;q=1, gzip;q=0'})) as response:
            self.assertIsNone(response.headers['Content-Encoding'])
            self.assertEqual(response.read(), self.original)
            self.assertEqual(response.headers['Vary'], 'Accept-Encoding')

    def test_head_has_same_encoded_length_without_body(self):
        with urlopen(Request(self.url, method='HEAD', headers={'Accept-Encoding': 'gzip'})) as response:
            self.assertEqual(response.headers['Content-Encoding'], 'gzip')
            self.assertEqual(int(response.headers['Content-Length']), self.manifest['techdown.glb']['gzip_bytes'])
            self.assertEqual(response.read(), b'')

    def test_stale_sidecar_is_reported_instead_of_served(self):
        (self.folder / 'techdown.glb.gz').write_bytes(b'wrong compressed asset')
        with self.assertRaises(HTTPError) as error:
            urlopen(Request(self.url, headers={'Accept-Encoding': 'gzip'}))
        self.assertEqual(error.exception.code, 500)
        error.exception.close()

    def test_invalid_quality_does_not_enable_gzip(self):
        for header in ['gzip;q=NaN', 'gzip;q=2', 'gzip;q=bad', 'identity']:
            self.assertFalse(transport.accepts_gzip(header))
