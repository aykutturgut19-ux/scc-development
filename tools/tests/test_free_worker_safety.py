#!/usr/bin/env python3
"""Offline guard for the SCC free coding worker. No credentials or network."""
from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[2]
WORKFLOW = ROOT / ".github/workflows/scc-codex-development-worker.yml"

class FreeWorkerSafetyTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.source = WORKFLOW.read_text(encoding="utf-8")

    def test_explicit_manual_trigger(self):
        self.assertIn("workflow_dispatch:", self.source)

    def test_no_production_deploy_step(self):
        self.assertNotIn("vercel deploy", self.source.lower())
        self.assertNotIn("vercel --prod", self.source.lower())

    def test_isolated_aider_history(self):
        self.assertIn("--chat-history-file /tmp/scc-aider-history.md", self.source)
        self.assertIn("--input-history-file /tmp/scc-aider-input.md", self.source)

    def test_scoped_changes_and_syntax_checks(self):
        self.assertIn("git add -A -- tools/scc-worker tools/tests", self.source)
        self.assertIn("git diff --cached --check", self.source)
        self.assertIn("bash -n tools/scc-worker/*.sh", self.source)

    def test_no_secret_echo(self):
        self.assertNotIn("echo ${OPENROUTER_API_KEY}", self.source)
        self.assertIn("unset NOTION_TOKEN VERCEL_TOKEN", self.source)

if __name__ == "__main__":
    unittest.main()
