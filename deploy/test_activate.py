"""Archive boundaries plus actual HTTP activation/rollback on Linux."""
import functools
import hashlib
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import io
import json
import os
from pathlib import Path
import tarfile
import tempfile
import threading
import unittest

from activate import activate


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


class ActivationTests(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory()
        self.base = Path(self.temporary.name)
        (self.base / "incoming").mkdir()
        (self.base / "releases").mkdir()
        (self.base / ".site-id").write_text("faghihyar\n")
        self.release_id = "a" * 40 + "-123-1"

    def tearDown(self):
        self.temporary.cleanup()

    def bundle(self, extras=None):
        archive = self.base / "incoming" / (self.release_id + ".tar.gz")
        files = {
            "index.html": b"<!doctype html><title>preview</title>",
            "release.json": json.dumps({"site": "faghihyar", "release": self.release_id}).encode(),
            "app-config.json": b'{"bffEnabled":false,"bffBasePath":"/bff"}',
        }
        files.update(extras or {})
        with tarfile.open(archive, "w:gz") as bundle:
            for name, body in files.items():
                member = tarfile.TarInfo(name)
                member.size = len(body)
                bundle.addfile(member, io.BytesIO(body))
        return hashlib.sha256(archive.read_bytes()).hexdigest()

    def test_checksum_failure_does_not_create_release(self):
        self.bundle()
        with self.assertRaisesRegex(ValueError, "checksum"):
            activate(self.base, self.release_id, "0" * 64)
        self.assertFalse((self.base / "releases" / self.release_id).exists())

    def test_archive_cannot_escape_release(self):
        digest = self.bundle({"../outside.txt": b"escape"})
        with self.assertRaisesRegex(ValueError, "Unsafe archive"):
            activate(self.base, self.release_id, digest)
        self.assertFalse((self.base / "releases" / "outside.txt").exists())
        self.assertFalse((self.base / "current").exists())

    def test_hidden_secrets_are_rejected(self):
        digest = self.bundle({".env": b"must not be published"})
        with self.assertRaisesRegex(ValueError, "Hidden files"):
            activate(self.base, self.release_id, digest)

    def test_preview_cannot_enable_bff(self):
        digest = self.bundle({"app-config.json": b'{"bffEnabled":true,"bffBasePath":"/bff"}'})
        with self.assertRaisesRegex(ValueError, "BFF-disabled"):
            activate(self.base, self.release_id, digest)

    @unittest.skipIf(os.name == "nt", "Activation uses Linux symlinks")
    def test_real_http_activation_and_failed_update_rollback(self):
        handler = functools.partial(QuietHandler, directory=str(self.base / "current"))
        server = ThreadingHTTPServer(("127.0.0.1", 0), handler)
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            origin = "http://127.0.0.1:" + str(server.server_port)
            first = self.release_id
            activate(self.base, first, self.bundle(), origin)
            self.assertEqual(os.readlink(self.base / "current"), "releases/" + first)
            self.release_id = "b" * 40 + "-124-1"
            digest = self.bundle()
            with self.assertRaisesRegex(RuntimeError, "health check"):
                activate(self.base, self.release_id, digest, origin + "/missing")
            self.assertEqual(os.readlink(self.base / "current"), "releases/" + first)
            self.release_id = "c" * 40 + "-125-1"
            activate(self.base, self.release_id, self.bundle(), origin)
            self.assertEqual(os.readlink(self.base / "previous"), "releases/" + first)
            self.assertEqual(os.readlink(self.base / "current"), "releases/" + self.release_id)
        finally:
            server.shutdown()
            server.server_close()
            thread.join()


if __name__ == "__main__":
    unittest.main()
