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
  classList = {add() {}, remove() {}, toggle() {}};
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
  await el("loadSample").onclick();
  assert.equal(el("scoreTag").textContent, "ASSESSMENT INCOMPLETE");
  assert.match(el("footerMeta").textContent, /Demo/);
  el("chips").children.find(b => b.dataset.level === "WARNING").onclick();
  assert.equal(el("tbody").children.length, 11);
  const single = {...demo, repository:"qa/repo", checks:{...demo.checks,run_tests:"completed"},
    evidence_issues:[], decision:"BLOCKED"};
  function paste(value) {
    el("jsonInput").value = JSON.stringify(value);
    el("renderBtn").onclick();
  }
  paste(single);
  assert.equal(el("scoreNum").textContent, 45);
  assert.equal(el("scoreTag").textContent, "BLOCKED");
  paste({before:single, after:single});
  assert.match(el("baContent").textContent, /45 → 45/);
  paste({before:single, after:{...demo, repository:single.repository}});
  assert.match(el("baContent").textContent, /incomplete/);
  paste({before:single, after:demo});
  assert.match(el("parseError").textContent, /same named repository/);
  paste({});
  assert.match(el("parseError").textContent, /Expected a version/);
  await vm.runInNewContext('load("reports/unknown.json")', sandbox);
  assert.equal(el("parseError").textContent, "Report not found.");
  console.log("Dashboard interaction checks passed.");
}
test().catch(error => { console.error(error); process.exitCode = 1; });
