import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "release-engine"))
from src.assessment import REQUIRED, assess
from src.report_generator import generate_report


class AssessmentTests(unittest.TestCase):
    def snapshot(self):
        return dict(tool="release_snapshot", target="repo", generatedAt="2026-09-27T11:00:00Z",
                    checks=dict.fromkeys(REQUIRED, "completed"), findings=[])

    def test_missing_evidence(self):
        self.assertEqual(assess({}).decision, "ASSESSMENT INCOMPLETE")

    def test_complete_clean(self):
        self.assertEqual(assess(self.snapshot()).decision, "READY")

    def test_skipped_tests(self):
        snapshot = self.snapshot()
        snapshot["checks"]["run_tests"] = "skipped"
        self.assertEqual(assess(snapshot).decision, "ASSESSMENT INCOMPLETE")

    def test_failed_scanner(self):
        snapshot = self.snapshot()
        snapshot["checks"]["scan_secrets"] = "error"
        self.assertEqual(assess(snapshot).decision, "ASSESSMENT INCOMPLETE")

    def test_invalid_row(self):
        snapshot = self.snapshot()
        snapshot["findings"].append(None)
        self.assertTrue(assess(snapshot).evidence_issues)

    def test_blocker_overrides_band(self):
        snapshot = self.snapshot()
        snapshot["findings"].append(dict(severity="high", status="fail", category="testing", message="Tests failed"))
        report = assess(snapshot)
        self.assertEqual(report.score.score, 75)
        self.assertEqual(report.to_dict()["decision"], "BLOCKED")
        self.assertIn("**Release decision:** `BLOCKED`", generate_report(report, output_dir=False))

    def test_historical_no_runner(self):
        data = json.loads((ROOT / "e2e-snapshot-afterfix.json").read_text(encoding="utf-8-sig"))
        report = assess(data)
        self.assertEqual((report.score.score, report.checks["run_tests"]), (45, "skipped"))
        self.assertEqual(report.decision, "ASSESSMENT INCOMPLETE")
