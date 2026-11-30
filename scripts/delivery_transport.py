"""Verified lossless HTTP sidecars for the local product review."""
from functools import lru_cache
import gzip
import hashlib
from http.server import SimpleHTTPRequestHandler
import json
from pathlib import Path
import shutil
from urllib.parse import urlsplit


def digest(path):
    with Path(path).open('rb') as stream:
        return hashlib.file_digest(stream, 'sha256').hexdigest()


def prepare_transport(folder):
    folder = Path(folder)
    manifest = {}
    for name in ('preview.html', 'techdown.glb'):
        source = folder / name
        encoded = folder / (name + '.gz')
        original_hash = digest(source)
        with source.open('rb') as raw, encoded.open('wb') as target:
            with gzip.GzipFile(filename='', mode='wb', fileobj=target,
                               compresslevel=9, mtime=0) as stream:
                shutil.copyfileobj(raw, stream)
        with gzip.open(encoded, 'rb') as stream:
            decoded_hash = hashlib.file_digest(stream, 'sha256').hexdigest()
        if decoded_hash != original_hash or digest(source) != original_hash:
            raise RuntimeError('Compressed delivery does not preserve its original bytes')
        manifest[name] = {'sha256': original_hash, 'bytes': source.stat().st_size,
                          'gzip_sha256': digest(encoded), 'gzip_bytes': encoded.stat().st_size}
    (folder / 'transport.json').write_text(json.dumps(manifest, indent=2) + '\n')
    return manifest


def accepts_gzip(header):
    choices = {}
    for item in header.split(','):
        parts = [p.strip() for p in item.split(';')]
        quality = 1.0
        for option in parts[1:]:
            if option.lower().startswith('q='):
                try:
                    quality = float(option[2:])
                except ValueError:
                    quality = 0
        choices[parts[0].lower()] = quality if 0 <= quality <= 1 else 0
    return choices.get('gzip', choices.get('*', 0)) > 0


@lru_cache(maxsize=128)
def verify_sidecar(source, encoded, source_stamp, encoded_stamp, source_hash, encoded_hash):
    # Stat identities invalidate the cache when files change; hashes bind the
    # chosen sidecar to the atomically published delivery generation.
    if digest(source) != source_hash or digest(encoded) != encoded_hash:
        raise RuntimeError('Compression manifest mismatch; rebuild the review')


class DeliveryHandler(SimpleHTTPRequestHandler):
    def end_headers(self):
        if Path(urlsplit(self.path).path).suffix in {'.html', '.glb'}:
            self.send_header('Vary', 'Accept-Encoding')
        super().end_headers()

    def send_head(self):
        source = Path(self.translate_path(self.path)).resolve()
        encoded = source.with_name(source.name + '.gz')
        manifest = source.parent / 'transport.json'
        if (source.suffix not in {'.html', '.glb'} or not source.is_file()
                or not accepts_gzip(self.headers.get('Accept-Encoding', ''))
                or not encoded.is_file() or not manifest.is_file()):
            return super().send_head()
        try:
            entry = json.loads(manifest.read_text())[source.name]
            a, b = source.stat(), encoded.stat()
            verify_sidecar(str(source), str(encoded), (a.st_mtime_ns, a.st_size),
                           (b.st_mtime_ns, b.st_size), entry['sha256'], entry['gzip_sha256'])
            stream = encoded.open('rb')
        except (OSError, KeyError, ValueError, RuntimeError) as error:
            self.log_error('Invalid compressed delivery: %s', error)
            self.send_error(500, 'Compressed delivery failed verification; rebuild the review')
            return None
        self.send_response(200)
        self.send_header('Content-Type', self.guess_type(str(source)))
        self.send_header('Content-Encoding', 'gzip')
        self.send_header('Content-Length', str(b.st_size))
        self.send_header('Last-Modified', self.date_time_string(a.st_mtime))
        self.end_headers()
        return stream
