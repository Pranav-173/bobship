"""Turn scanner evidence into a publishable release assessment."""
from datetime import datetime, timezone
from uuid import uuid4

from .analyzer import normalize_findings
from .mcp_adapter import findings_from_snapshot
from .models import ReleaseReport
from .scoring import score_findings

REQUIRED = ("scan_secrets", "inspect_docker", "inspect_environment",
            "validate_openapi", "dependency_check", "git_diff", "run_tests")
OUTCOMES = ("completed", "skipped", "error")


def build_report(raw, repository, **metadata):
    findings = normalize_findings(raw)
    return ReleaseReport(score_findings(findings), findings, repository,
                         generated_at=datetime.now(timezone.utc).isoformat(),
                         run_id=uuid4().hex, **metadata)


def assess(snapshot, repository=None):
    issues = []
    if not isinstance(snapshot, dict):
        snapshot = {}
    if snapshot.get("tool") != "release_snapshot":
        issues.append("Expected release_snapshot evidence.")
    entries = snapshot.get("findings")
    if not isinstance(entries, list):
        issues.append("Missing findings array.")
        entries = []
    valid = []
    for index, row in enumerate(entries):
        if (isinstance(row, dict) and row.get("severity") in ("critical", "high", "medium", "low", "info")
                and row.get("status") in ("pass", "fail", "warning", "info")
                and all(isinstance(row.get(k), str) and row[k].strip() for k in ("category", "message"))):
            valid.append(row)
        else:
            issues.append(f"Invalid finding at index {index}.")
    if "counts" in snapshot:
        counts = {key: sum(row["status"] == key for row in valid)
                  for key in ("pass", "warning", "fail", "info")}
        raw_counts = snapshot["counts"]
        if (not isinstance(raw_counts, dict)
                or any(isinstance(v, bool) or not isinstance(v, int) for v in raw_counts.values())
                or raw_counts != counts):
            issues.append("Finding counts disagree with the snapshot envelope.")
    checks = snapshot.get("checks")
    legacy = "checks" not in snapshot
    ran = snapshot.get("toolsRun")
    if legacy and isinstance(ran, list):
        checks = {name: "completed" for name in REQUIRED if name in ran}
        for row in valid:
            message = row["message"].lower()
            if row["category"] == "testing" and ("no test runner detected" in message or "no supported test runner detected" in message):
                checks["run_tests"] = "skipped"
            elif row["category"] == "testing" and ("not installed" in message or "was killed" in message or "is unavailable" in message):
                checks["run_tests"] = "error"
            elif row["category"] == "api" and "skipping api contract" in message:
                checks["validate_openapi"] = "skipped"
            elif row["category"] == "git" and ("not a git repository" in message or "git working tree unavailable" in message or "git inspection did not complete" in message):
                checks["git_diff"] = "error"
    if not isinstance(checks, dict):
        checks = {}
    outcomes = {name: checks[name] if checks.get(name) in OUTCOMES else "missing" for name in REQUIRED}
    for name, state in outcomes.items():
        if state != "completed":
            issues.append(f"{name}: {state}")
    target = snapshot.get("target")
    stamp = snapshot.get("generatedAt")
    if not isinstance(target, str) or not target.strip() or not isinstance(stamp, str) or not stamp.strip():
        issues.append("Missing target or scan time.")
    repo_name = (
        (repository.strip() if isinstance(repository, str) else "")
        or (target.strip() if isinstance(target, str) else "")
        or "unknown"
    )
    commit_val = snapshot.get("commit")
    return build_report(
        findings_from_snapshot({"findings": valid}),
        repo_name,
        checks=outcomes,
        evidence_issues=issues,
        assessed=True,
        scanned_at=stamp.strip() if isinstance(stamp, str) and stamp.strip() else None,
        commit=commit_val.strip() if isinstance(commit_val, str) and commit_val.strip() else None,
        legacy=legacy,
    )
