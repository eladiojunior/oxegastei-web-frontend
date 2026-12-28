import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import deploy

SHA = "a" * 40
REPO = deploy.REPOS["frontend"]
DIGEST = "sha256:" + "b" * 64
NEW = {"sha": SHA, "image": f"ghcr.io/eladiojunior/{REPO}@{DIGEST}"}
OLD = {"sha": "c" * 40, "image": "previous"}


class DeployTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.path = Path(tmp.name) / "frontend.json"
        for key in ["ROOT", "STATE"]:
            self.mock(key, self.path.parent)

    def mock(self, name, *args, **kwargs):
        ctx = patch.object(deploy, name, *args, **kwargs)
        self.addCleanup(ctx.stop)
        return ctx.start()

    def test_status(self):
        status = dict(id=1, context="oxegastei/image", description=DIGEST, state="success")
        full = dict(status, creator={"login": "github-actions[bot]"})
        api = self.mock("github", side_effect=[dict(sha=SHA, statuses=[status]), [full]])
        self.assertEqual(deploy.release(REPO), NEW)
        api.side_effect = None
        api.return_value = dict(sha=SHA, statuses=[full])
        full["creator"]["login"] = "unknown"
        self.assertIsNone(deploy.release(REPO))
        full["creator"]["login"] = "github-actions[bot]"
        full["description"] = "latest"
        with self.assertRaises(ValueError):
            deploy.release(REPO)

    def test_rollback(self):
        deploy.save(self.path, {"current": OLD})
        self.mock("release", return_value=NEW)
        self.mock("docker", return_value=SHA)
        start = self.mock("start", side_effect=[RuntimeError("unhealthy"), None])
        with self.assertRaisesRegex(RuntimeError, "unhealthy"):
            deploy.update("frontend", REPO)
        self.assertEqual(start.call_args.args, ("frontend", OLD))
        self.assertEqual(json.loads(self.path.read_text()), {"current": OLD, "failed": NEW})
        with self.assertRaisesRegex(RuntimeError, "blocked"):
            deploy.update("frontend", REPO)

    def test_success_and_repeat(self):
        self.mock("release", return_value=NEW)
        self.mock("docker", return_value=SHA)
        start = self.mock("start")
        deploy.update("frontend", REPO)
        deploy.update("frontend", REPO)
        start.assert_called_once_with("frontend", NEW)
        self.assertEqual(json.loads(self.path.read_text())["current"], NEW)

    def test_changed_head(self):
        self.mock("release", side_effect=[NEW, None])
        self.mock("docker", return_value=SHA)
        start = self.mock("start")
        with self.assertRaisesRegex(RuntimeError, "revision"):
            deploy.update("frontend", REPO)
        start.assert_not_called()


if __name__ == "__main__":
    unittest.main()
