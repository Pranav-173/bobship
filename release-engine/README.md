# Python release engine
The engine uses Python's standard library. Run the regression suite from the repository root with `python -m unittest discover -s release-engine/tests`.

## Snapshot input and output
Use `python e2e_pipeline.py snapshot.json --repository owner/project --output-dir dashboard/reports` to publish an assessment. The JSON and Markdown are generated from the same ReleaseReport instance. The MCP publish_release_report tool calls this entry point. See [the walkthrough](../docs/BOB_WORKFLOW.md).

Version 1 JSON includes schema_version, run_id, repository, scanned_at, generated_at, commit, checks, evidence_issues, legacy, findings, score and decision. The nested score contains numeric score, readiness band and finding counts. Use the top-level decision for release approval. The [severity guide](../.bob/skills/release-engineer/severity-guide.md) describes precedence. Legacy scanner snapshots use toolsRun with known unavailable-runner evidence marked incomplete.

## Python and CLI entry points
From release-engine, import src.assessment.assess and pass a release_snapshot dict plus the repository name. Use report.to_dict() or report.to_json() for serialization. src.report_generator.generate_report(report, output_dir=False) produces Markdown in memory. The public normalize, score and generate functions are retained for existing callers.

For findings-only input, run `python release-engine/__main__.py findings.json --repository owner/project --no-write --json`. This CLI is a diagnostic preview: its findings do not prove check completion. The --no-write option avoids report files.
