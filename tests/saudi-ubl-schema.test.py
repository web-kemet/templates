"""Failure-path tests for the optional schema-reference loader."""
import hashlib
import importlib.util
import json
from pathlib import Path
import tempfile
import sys
import unittest
from unittest.mock import patch

sys.dont_write_bytecode = True

spec = importlib.util.spec_from_file_location(
    'schema_check', Path(__file__).resolve().parent.parent / 'scripts/test-saudi-ubl-schema.py')
check = importlib.util.module_from_spec(spec)
spec.loader.exec_module(check)


class ReferenceIntegrity(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        root = Path(self.temp.name)
        self.cache = root / 'cache'
        self.cache.mkdir()
        self.manifest = root / 'manifest.json'
        self.data = b'<reference/>'
        self.manifest.write_text(json.dumps([{
            'file': 'reference.xsd', 'repository': 'phax/ph-xsds',
            'commit': 'ddd7cc49f2fd67a157750dc37e2a2fc1cb68afc1',
            'source': 'reference.xsd',
            'sha256': hashlib.sha256(self.data).hexdigest(),
        }]))
        for name, value in [('CACHE', self.cache), ('MANIFEST', self.manifest)]:
            patcher = patch.object(check, name, value)
            patcher.start()
            self.addCleanup(patcher.stop)

    def test_valid_cache_never_fetches(self):
        (self.cache / 'reference.xsd').write_bytes(self.data)
        with patch.object(check.subprocess, 'run') as fetch:
            check.resources(False)
            fetch.assert_not_called()

    def test_missing_cache_fails_offline(self):
        with patch.object(check.subprocess, 'run') as fetch:
            with self.assertRaisesRegex(RuntimeError, 'Missing reference'):
                check.resources(False)
            fetch.assert_not_called()

    def test_changed_cache_fails_even_with_prepare(self):
        (self.cache / 'reference.xsd').write_bytes(b'changed')
        with patch.object(check.subprocess, 'run') as fetch:
            with self.assertRaisesRegex(RuntimeError, 'Cached reference checksum mismatch'):
                check.resources(True)
            fetch.assert_not_called()

    def test_changed_download_is_not_written(self):
        response = type('Response', (), {'stdout': json.dumps({
            'encoding': 'base64', 'content': 'Y2hhbmdlZA=='})})()
        with patch.object(check.subprocess, 'run', return_value=response):
            with self.assertRaisesRegex(RuntimeError, 'Reference checksum mismatch'):
                check.resources(True)
        self.assertFalse((self.cache / 'reference.xsd').exists())

    def test_successful_prepare_then_offline(self):
        import base64
        response = type('Response', (), {'stdout': json.dumps({
            'encoding': 'base64', 'content': base64.b64encode(self.data).decode()})})()
        with patch.object(check.subprocess, 'run', return_value=response) as fetch:
            check.resources(True)
            self.assertEqual(fetch.call_count, 1)
            check.resources(False)
            self.assertEqual(fetch.call_count, 1)


if __name__ == '__main__':
    unittest.main()
