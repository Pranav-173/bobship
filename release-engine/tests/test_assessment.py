import json
import os
import stat
import subprocess
import sys
import tempfile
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
        md = generate_report(report, output_dir=False)
        self.assertIn("**Release decision:** `BLOCKED`", md)
        self.assertIn("**Score band:**", md)
        self.assertNotIn("**Score band:****", md)

    def test_historical_no_runner(self):
        # Self-contained legacy snapshot (no 'checks' field, uses 'toolsRun') matching
        # the archived after-fix evidence in dashboard/sample-report.json.
        findings = [
            dict(status="pass", severity="info", category="security",
                 message="No obvious hardcoded secrets found across 6 text file(s) scanned."),
            dict(status="warning", severity="medium", category="deployment",
                 message="No Dockerfile or docker-compose file found in the project."),
            dict(status="pass", severity="info", category="documentation",
                 message="No environment variables referenced in code, and no .env.example needed."),
            dict(status="info", severity="info", category="api",
                 message="No OpenAPI spec file found (looked for openapi.yaml/json, swagger.yaml/json) — skipping API contract check."),
            dict(status="info", severity="info", category="dependencies",
                 message="No package.json or requirements.txt found — nothing to check."),
            dict(status="info", severity="info", category="git",
                 message="9 file(s) changed on branch 'main' vs working tree."),
            *[
                dict(status="warning", severity="low", category="git",
                     message=f"untracked: artifact-{i}.json", file=f"artifact-{i}.json")
                for i in range(9)
            ],
            dict(status="warning", severity="medium", category="testing",
                 message="No test runner detected (no package.json 'test' script, pytest config, or tests/ directory)."),
        ]
        data = {
            "tool": "release_snapshot",
            "target": ".",
            "generatedAt": "2026-09-27T11:31:23.810Z",
            "toolsRun": list(REQUIRED),
            "findings": findings,
            "counts": {"pass": 2, "warning": 11, "fail": 0, "info": 3},
        }
        report = assess(data)
        self.assertTrue(report.legacy)
        self.assertEqual((report.score.score, report.checks["run_tests"]), (45, "skipped"))
        self.assertEqual(report.checks["validate_openapi"], "skipped")
        self.assertEqual(report.decision, "ASSESSMENT INCOMPLETE")

    def test_whitespace_metadata_normalized(self):
        snapshot = self.snapshot()
        snapshot["target"] = "   "
        snapshot["commit"] = "   "
        report = assess(snapshot, repository="   ")
        self.assertEqual(report.repository, "unknown")
        self.assertIsNone(report.commit)
        self.assertTrue(report.evidence_issues)

    def test_bool_counts_rejected(self):
        snapshot = self.snapshot()
        snapshot["counts"] = {"pass": False, "warning": False, "fail": False, "info": False}
        report = assess(snapshot)
        self.assertIn("Finding counts disagree with the snapshot envelope.", report.evidence_issues)
        self.assertEqual(report.decision, "ASSESSMENT INCOMPLETE")

    def test_e2e_pipeline_utf8_bom_stdin_and_permissions(self):
        snapshot = self.snapshot()
        snapshot["findings"].append(
            dict(status="info", severity="info", category="api", message="Check — UTF-8 em-dash preserved")
        )
        payload = ("\ufeff" + json.dumps(snapshot)).encode("utf-8")
        with tempfile.TemporaryDirectory() as tmpdir:
            proc = subprocess.run(
                [sys.executable, str(ROOT / "e2e_pipeline.py"), "-", "--repository=qa/demo", f"--output-dir={tmpdir}"],
                input=payload,
                capture_output=True,
                check=False,
            )
            self.assertEqual(proc.returncode, 0, proc.stderr.decode("utf-8", errors="replace"))
            run_id = proc.stdout.decode("utf-8").strip()
            self.assertRegex(run_id, r"^[a-f0-9]{32}$")
            json_path = Path(tmpdir) / f"{run_id}.json"
            md_path = Path(tmpdir) / f"{run_id}.md"
            self.assertTrue(json_path.exists())
            self.assertTrue(md_path.exists())
            written = json.loads(json_path.read_text(encoding="utf-8"))
            self.assertEqual(written["findings"][0]["title"], "Check — UTF-8 em-dash preserved")
            if os.name == "posix":
                mode = stat.S_IMODE(json_path.stat().st_mode)
                self.assertTrue(mode & stat.S_IROTH, f"Expected world-readable report, got {oct(mode)}")

    def test_cli_main_writes_report_without_name_error(self):
        with tempfile.TemporaryDirectory() as tmpdir:
            proc = subprocess.run(
                [sys.executable, str(ROOT / "release-engine" / "__main__.py"), "--output-dir", tmpdir],
                input=b"[]",
                capture_output=True,
                check=False,
            )
            self.assertEqual(proc.returncode, 0, proc.stderr.decode("utf-8", errors="replace"))
            self.assertEqual(len(list(Path(tmpdir).glob("release-report-*.md"))), 1)
            self.assertIn(tmpdir, proc.stderr.decode("utf-8", errors="replace"))
