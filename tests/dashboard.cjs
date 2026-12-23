// Exercise the actual viewer script and event handlers without browser dependencies.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");
const source = fs.readFileSync(path.join(__dirname, "..", "dashboard", "release-dashboard.js"), "utf8");
const html = fs.readFileSync(path.join(__dirname, "..", "dashboard", "release-dashboard.html"), "utf8");
const demo = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "dashboard", "sample-report.json"), "utf8"));

class Element {
  children = [];
  dataset = {};
  style = {};
  #classes = new Set();
  classList = {
    add: name => { this.#classes.add(name); },
    remove: name => { this.#classes.delete(name); },
    toggle: name => {
      if (this.#classes.has(name)) { this.#classes.delete(name); return false; }
      this.#classes.add(name);
      return true;
    },
    contains: name => this.#classes.has(name),
  };
  append(...nodes) { this.children.push(...nodes); }
  replaceChildren(...nodes) { this.children = nodes; }
  setAttribute(key, value) { this[key] = value; }
}

async function test() {
  const elements = new Map([...html.matchAll(/id="([^"]+)"/g)].map(m => [m[1], new Element()]));
  const el = id => elements.get(id);
  const document = {getElementById: el, createElement: () => new Element()};
  const sandbox = {document, location: {search: ""}, URLSearchParams, fetch: async url => {
    if (url === "sample-report.json") return {ok:true, json:async () => demo};
    return {ok:false, status:404};
  }};
  vm.runInNewContext(source, sandbox);

  // Sample report must not contain UTF-8 mojibake
  assert.ok(!JSON.stringify(demo).includes("\u0393\u00c7\u00f6"), "sample-report.json should not contain mojibake");

  // Input panel toggle updates aria-expanded
  el("toggleInput").onclick();
  assert.equal(el("toggleInput")["aria-expanded"], "true");
  el("toggleInput").onclick();
  assert.equal(el("toggleInput")["aria-expanded"], "false");

  await el("loadSample").onclick();
  assert.equal(el("scoreTag").textContent, "ASSESSMENT INCOMPLETE");
  assert.equal(el("parseError").dataset.state, "info");
  assert.match(el("footerMeta").textContent, /Demo/);
  const warnChip = el("chips").children.find(b => b.dataset.level === "WARNING");
  assert.equal(warnChip.type, "button");
  assert.equal(warnChip.className, "chip");
  warnChip.onclick();
  assert.equal(el("tbody").children.length, 11);

  const single = {
    ...demo,
    repository: "qa/repo",
    checks: {...demo.checks, validate_openapi: "completed", run_tests: "completed"},
    evidence_issues: [],
    decision: "BLOCKED",
  };
  function paste(value) {
    el("jsonInput").value = JSON.stringify(value);
    el("renderBtn").onclick();
  }
  paste(single);
  assert.equal(el("scoreNum").textContent, 45);
  assert.equal(el("scoreTag").textContent, "BLOCKED");
  assert.equal(el("toggleInput")["aria-expanded"], "false");

  // Incomplete check evidence with non-incomplete decision is rejected
  paste({...single, checks: {...demo.checks, run_tests: "completed"}});
  assert.match(el("parseError").textContent, /missing check evidence/);
  assert.equal(el("parseError").dataset.state, "error");

  // Unresolved blocker finding with READY decision is rejected
  paste({
    ...single,
    decision: "READY",
    findings: [{
      source: "security", category: "security", severity: "BLOCKER",
      title: "Leaked key", message: "Leaked key", file_path: "a.py", line: 1, remediation: null,
    }],
  });
  assert.match(el("parseError").textContent, /unresolved blocker/);

  paste({before:single, after:single});
  assert.match(el("baContent").textContent, /45 → 45/);
  paste({before:single, after:{...demo, repository:single.repository}});
  assert.match(el("baContent").textContent, /incomplete/);
  paste({before:single, after:demo});
  assert.match(el("parseError").textContent, /same named repository/);
  paste({before:{...single, repository:" unknown "}, after:{...single, repository:" unknown "}});
  assert.match(el("parseError").textContent, /same named repository/);
  paste({});
  assert.match(el("parseError").textContent, /Expected a version/);
  await vm.runInNewContext('load("reports/unknown.json")', sandbox);
  assert.equal(el("parseError").textContent, "Report not found.");
  assert.equal(el("parseError").dataset.state, "error");
  console.log("Dashboard interaction checks passed.");
}
test().catch(error => { console.error(error); process.exitCode = 1; });
