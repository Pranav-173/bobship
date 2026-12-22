# Architecture
| Component | Input | Output |
|---|---|---|
| IBM Bob | User-selected repository and release request | Calls to the scanner and publisher |
| TypeScript MCP server | Scoped path in the configured working tree | Snapshot with findings, per-tool execution outcomes, scan time and Git revision when available |
| Python engine | Snapshot and stable repository identity | Version 1 report, unique run ID, release decision, diagnostic score and evidence gaps |
| Report publisher | Engine report | JSON and Markdown sharing the same run ID in the static output directory |
| Dashboard | Published JSON or pasted engine report | Release decision, check evidence and filterable findings |

Bob communicates with MCP over stdio. The browser reads static JSON over HTTP. A browser request cannot start repository tests. Hosting serves the dashboard directory selected for deployment. Bob's publish tool writes local artifacts; deployment transfers them to the host. Only include reports appropriate for the audience. Run checks on trusted checkouts; an external-repository service would require an isolated worker.

The numeric score band describes findings. A release decision also considers execution evidence and unresolved blockers. Findings-only library calls provide a preview. See the [severity policy](../.bob/skills/release-engineer/severity-guide.md).
