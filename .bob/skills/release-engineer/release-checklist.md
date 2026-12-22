# Release checklist
- Identify the repository and commit being reviewed. Record unknown revision explicitly.
- Run secret, Docker, environment, OpenAPI, dependency, Git and test checks. Record completed, skipped or error for each.
- Distinguish a completed check with adverse findings from a check that could not execute. Review tool-specific limits and applicability in the findings.
- Publish the JSON and Markdown from the same engine run. An incomplete decision needs further evidence. Resolve blockers before approving a release.
- Re-run after fixes and compare matching repositories with comparable evidence.
