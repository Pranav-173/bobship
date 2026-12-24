# Run a release assessment
From the BobShip repository root, build the tools with `npm --prefix mcp-server ci` and `npm --prefix mcp-server run build`. Make Python available as python3 on Unix or python on Windows, or set BOBSHIP_PYTHON. Install the target project's dependencies and test runner in the scan environment. Git information requires a Git working tree with a commit.

## In IBM Bob
1. Load the release-engineer skill and choose the repository. The bundled demonstration target is `mcp-server/fixtures/sample-repo`. For an external trusted checkout set BOBSHIP_REPO_ROOT and restart the MCP server.
2. Call `release_snapshot` with the relative target path. It includes test execution by default. Call `project_structure` or `get_test_coverage` separately when needed.
3. Pass the structured snapshot object and a stable repository name to `publish_release_report`. This runs the Python engine and writes a JSON/Markdown pair under `dashboard/reports/`. Open the returned viewer path on the local static server.
4. Review incomplete checks and blockers, get approval for risky edits, and rerun after changes. Compare two reports from the same named project. A missing revision is displayed as unknown.
5. Deploy the dashboard directory, including approved reports, to make the run URL available on the hosted site.

## Reproduce the same path locally
Run these from the repository root in a POSIX shell. The runner defaults to the demo fixture. On Windows, supply the printed run ID in the viewer URL manually.
```sh
node mcp-server/e2e-snapshot-runner.mjs > snapshot.json
python e2e_pipeline.py snapshot.json --repository BobShip/fixtures/sample-repo --output-dir dashboard/reports
python -m http.server 8000 --directory dashboard
```
Open `http://localhost:8000/release-dashboard.html?run=PRINTED_RUN_ID`. An incomplete assessment still writes its evidence and exits with code 2. A valid blocked assessment exits 0 because conversion succeeded. Use the JSON decision for any release gate. For a read-only Markdown preview add `--no-write`. To replay historical evidence, pass any saved `release_snapshot` JSON file as input. The sample on the dashboard (`dashboard/sample-report.json`) uses archived after-fix evidence, including the missing test runner.
