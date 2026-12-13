import importlib.util
import json
from pathlib import Path
import tempfile
import unittest

spec = importlib.util.spec_from_file_location('araz_deploy', Path(__file__).with_name('araz-deploy.py'))
deploy = importlib.util.module_from_spec(spec)
spec.loader.exec_module(deploy)
A = 'a' * 40
B = 'b' * 40


def runtime(path, sha):
    (path / '.next/static').mkdir(parents=True)
    (path / 'public').mkdir()
    (path / 'server.js').write_text('// fixture')
    (path / 'public/release.json').write_text(json.dumps({'commit': sha, 'accountsEnabled': False}))


class DeploymentTests(unittest.TestCase):
    def test_requires_a_marker_for_exact_production_head(self):
        head = f'{A}\trefs/heads/production'
        self.assertIsNone(deploy.verified_candidate(head, ''))
        self.assertIsNone(deploy.verified_candidate(head, f'{B}\trefs/tags/araz-ci/{A}'))
        self.assertEqual(deploy.verified_candidate(head, f'{A}\trefs/tags/araz-ci/{A}'), A)
        with self.assertRaises(ValueError):
            deploy.verified_candidate(f'{A}\trefs/heads/main', '')

    def test_rejects_an_escaping_artifact_symlink_and_wrong_metadata(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory) / 'runtime'
            runtime(root, A)
            deploy.validate_runtime(root, A)
            with self.assertRaises(ValueError):
                deploy.validate_runtime(root, B)
            (root / 'escape').symlink_to(Path(directory) / 'outside')
            with self.assertRaises(ValueError):
                deploy.validate_runtime(root, A)

    def test_unhealthy_release_restores_actual_previous_symlink(self):
        with tempfile.TemporaryDirectory() as directory:
            base = Path(directory)
            old = base / 'releases' / A
            new = base / 'releases' / B
            runtime(old, A)
            runtime(new, B)
            (base / 'current').symlink_to(old, target_is_directory=True)
            restarts = []
            checked = []

            def restart():
                restarts.append((base / 'current').resolve())

            def health(sha):
                checked.append(sha)
                if sha == B:
                    raise RuntimeError('Candidate is unhealthy')

            with self.assertRaisesRegex(RuntimeError, 'previous release restored and verified'):
                deploy.activate(base, new, restart, health)
            self.assertEqual((base / 'current').resolve(), old)
            self.assertEqual(restarts, [new, old])
            self.assertEqual(checked, [B, A])
            self.assertFalse((base / 'previous').exists())

    def test_success_preserves_previous_release(self):
        with tempfile.TemporaryDirectory() as directory:
            base = Path(directory)
            old = base / 'releases' / A
            new = base / 'releases' / B
            runtime(old, A)
            runtime(new, B)
            (base / 'current').symlink_to(old, target_is_directory=True)
            self.assertEqual(deploy.activate(base, new, lambda: None, lambda sha: None), old)
            self.assertEqual((base / 'current').resolve(), new)
            self.assertEqual((base / 'previous').resolve(), old)
            self.assertTrue((old / 'server.js').exists())


if __name__ == '__main__':
    unittest.main()
