# Release dashboard
Serve this directory with `python -m http.server 8000 --directory dashboard` from the repository root. Open /release-dashboard.html. View demo loads sample-report.json, an archived fixture assessment.

## Report interface
GET /reports/{run_id}.json reads an engine-generated report. Run IDs are 32 lowercase hexadecimal characters. Open /release-dashboard.html?run={run_id} for a shareable view. Load report accepts one version 1 report or an object containing before and after reports from the same named repository. Incomplete evidence suppresses score comparisons. Filters support keyboard navigation. Raw scanner snapshots first go through e2e_pipeline.py.

## Deployment
Select dashboard as the Vercel project root and serve it as a static site with no build command. The included vercel.json maps / to the viewer. Publish reports locally with Bob or the CLI before deploying this directory. Keep previously shared JSON files in subsequent deployments to preserve old URLs. Only deploy reports intended for the site's audience. The local preview option supports reviewing private findings.
