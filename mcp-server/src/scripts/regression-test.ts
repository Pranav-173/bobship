import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { runTests, getTestCoverage } from "../tools/test-tools.js";
import { releaseSnapshot } from "../tools/release-tools.js";
import { fileExists, resolveTarget, resolveTargetDir } from "../lib/fsutils.js";
import { validateOpenapi } from "../tools/api-tools.js";
import { gitDiff } from "../tools/git-tools.js";
import { inspectDocker } from "../tools/docker-tools.js";
import { inspectEnvironment } from "../tools/env-tools.js";
import { dependencyCheck } from "../tools/dependency-tools.js";
import { scanSecrets } from "../tools/security-tools.js";

const root = await fs.mkdtemp(path.join(os.tmpdir(), "bobship-check-"));
try {
  assert.throws(() => resolveTarget(root, "../" + path.basename(root) + "-other"));
  assert.throws(() => resolveTarget(root, "bad\0path"));
  assert.throws(() => resolveTargetDir(root, "does-not-exist"));

  await fs.writeFile(path.join(root, "openapi.json"), JSON.stringify({ paths: { "/health": { get: {} } } }));
  assert.throws(() => resolveTargetDir(root, "openapi.json"));
  await fs.writeFile(path.join(root, "app.py"), '@app.get("/health")\ndef health(): return True\n');
  const api = await validateOpenapi(root, root, {});
  assert(api.findings.some(f => f.message.includes("against 1 route(s)")));

  // OpenAPI null path entry should not crash
  await fs.writeFile(path.join(root, "empty-path.yaml"), "openapi: 3.0.0\npaths:\n  /empty:\n");
  const emptyPathApi = await validateOpenapi(root, root, { specFile: "empty-path.yaml" });
  assert(emptyPathApi.findings.some(f => f.message.includes("has no 'paths' defined")));

  // git_diff rejects flag/option injection in 'against' without writing files
  const evilOutput = path.join(root, "should-not-exist");
  const badRef = await gitDiff(root, root, { against: `--output=${evilOutput}` });
  assert.equal(badRef.error, "Invalid git ref");
  assert.equal(await fileExists(evilOutput), false);
  const badRefWhitespace = await gitDiff(root, root, { against: "HEAD --ext-diff" });
  assert.equal(badRefWhitespace.error, "Invalid git ref");

  // Symlink rejected by resolveTarget and fileExists
  const linkPath = path.join(root, "link.txt");
  try {
    await fs.symlink(path.join(root, "app.py"), linkPath);
    assert.throws(() => resolveTarget(root, "link.txt"));
    assert.equal(await fileExists(linkPath), false);
  } catch (err: any) {
    if (err?.code !== "EPERM" && err?.code !== "EACCES") throw err;
  }

  // Dockerfile USER root, HEALTHCHECK NONE, FROM unpinned AS stage, and empty compose service
  await fs.writeFile(
    path.join(root, "Dockerfile"),
    "FROM python AS builder\nUSER app\nUSER root\nHEALTHCHECK NONE\n"
  );
  await fs.writeFile(path.join(root, "docker-compose.yml"), "services:\n  web:\n");
  const docker = await inspectDocker(root, root, {});
  assert(docker.findings.some(f => /run as root/i.test(f.message)));
  assert(docker.findings.some(f => /no HEALTHCHECK/i.test(f.message)));
  assert(docker.findings.some(f => /latest/i.test(f.message)));
  assert(docker.findings.some(f => /Service 'web' has no configuration defined/i.test(f.message)));

  // Explicit missing envExampleFile fails instead of silently reading empty string
  const missingEnv = await inspectEnvironment(root, root, { envExampleFile: "missing.env" });
  assert(missingEnv.findings.some(f => f.status === "fail" && /Could not read specified env example file/.test(f.message)));

  // requirements.txt ignores pip options (-r) and inline comments
  await fs.writeFile(path.join(root, "requirements.txt"), "-r base.txt\nfastapi==0.115.0 # web\n");
  const deps = await dependencyCheck(root, root, {});
  assert(!deps.findings.some(f => f.message.includes("-r base.txt")));
  assert(deps.findings.some(f => f.status === "pass" && f.message.includes("version-pinned")));

  // scan_secrets scans .pem files for private key headers
  await fs.writeFile(path.join(root, "leaked.pem"), "-----BEGIN RSA PRIVATE KEY-----\nfake\n");
  const secrets = await scanSecrets(root, root, {});
  assert(secrets.findings.some(f => f.file === "leaked.pem" && f.severity === "critical"));

  // get_test_coverage ignores Istanbul "Unknown" pct instead of emitting bogus fail
  await fs.mkdir(path.join(root, "coverage"), { recursive: true });
  await fs.writeFile(path.join(root, "coverage", "coverage-summary.json"), JSON.stringify({ total: { lines: { pct: "Unknown" } } }));
  const cov = await getTestCoverage(root, root, {});
  assert(!cov.findings.some(f => f.message.includes("Unknown%")));
  assert.equal(cov.findings[0].status, "info");

  for (const [output, exit] of [["Tests: 3 passed", 1], ["Tests: 2 failed, 8 passed", 0]] as const) {
    await fs.writeFile(path.join(root, "run.cjs"), `console.log(${JSON.stringify(output)});process.exit(${exit});`);
    await fs.writeFile(path.join(root, "package.json"), JSON.stringify({ scripts: { test: "node run.cjs" } }));
    const result = await runTests(root, root, {});
    assert.equal(result.findings[0].status, "fail");
    if (exit === 0) assert.match(result.findings[0].message, /8 passed, 2 failed/);
  }
  const snapshot = await releaseSnapshot(root, root, { skipTests: true });
  assert.equal(snapshot.checks.run_tests, "skipped");
  assert.equal(snapshot.checks.git_diff, "error");
  console.log("Scanner regressions passed.");
} finally {
  await fs.rm(root, { recursive: true, force: true });
}
