import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { runTests } from "../tools/test-tools.js";
import { releaseSnapshot } from "../tools/release-tools.js";
import { resolveTarget } from "../lib/fsutils.js";
import { validateOpenapi } from "../tools/api-tools.js";

const root = await fs.mkdtemp(path.join(os.tmpdir(), "bobship-check-"));
try {
  assert.throws(() => resolveTarget(root, "../" + path.basename(root) + "-other"));
  await fs.writeFile(path.join(root, "openapi.json"), JSON.stringify({paths:{"/health":{get:{}}}}));
  await fs.writeFile(path.join(root, "app.py"), '@app.get("/health")\ndef health(): return True\n');
  const api = await validateOpenapi(root, root, {});
  assert(api.findings.some(f => f.message.includes("against 1 route(s)")));
  for (const [output, exit] of [["Tests: 3 passed", 1], ["Tests: 2 failed, 8 passed", 0]] as const) {
    await fs.writeFile(path.join(root, "run.cjs"), `console.log(${JSON.stringify(output)});process.exit(${exit});`);
    await fs.writeFile(path.join(root, "package.json"), JSON.stringify({scripts:{test:"node run.cjs"}}));
    const result = await runTests(root, root, {});
    assert.equal(result.findings[0].status, "fail");
    if (exit === 0) assert.match(result.findings[0].message, /8 passed, 2 failed/);
  }
  const snapshot = await releaseSnapshot(root, root, {skipTests:true});
  assert.equal(snapshot.checks.run_tests, "skipped");
  assert.equal(snapshot.checks.git_diff, "error");
  console.log("Scanner regressions passed.");
} finally {
  await fs.rm(root, {recursive:true, force:true});
}
