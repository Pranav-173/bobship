# BobShip
BobShip helps IBM Bob answer a release question: which checks ran against this revision, what needs attention, and can the release proceed?

Bob collects repository evidence through the stdio MCP server. The Python engine produces the release decision and writes matching JSON and Markdown. The static dashboard opens a completed report by run ID and supports inspecting blockers, warnings, locations and remediation.

## Start here
1. Build the MCP server with Node.js 20+ and npm using `npm --prefix mcp-server ci` and `npm --prefix mcp-server run build`. Install Python 3.9+ for the engine and pytest in the scan environment for Python test targets.
2. Open the project in IBM Bob with the checked-in `.bob/mcp.json`. Follow [the release workflow](docs/BOB_WORKFLOW.md) to scan a trusted checkout and publish a report.
3. Preview the viewer with `python -m http.server 8000 --directory dashboard`. Open `http://localhost:8000/release-dashboard.html` and select **View demo** for the archived fixture, or open a run URL.

See [architecture](docs/ARCHITECTURE.md), [MCP tools](docs/MCP_TOOLS.md), [engine API](release-engine/README.md) and [dashboard deployment](dashboard/README.md). Historical submission assets and archived reports describe the hackathon version.
