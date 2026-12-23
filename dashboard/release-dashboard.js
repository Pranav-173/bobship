"use strict";
const byId = id => document.getElementById(id);
const levels = ["BLOCKER", "WARNING", "INFO"];
const decisions = ["READY", "READY WITH WARNINGS", "NOT READY", "BLOCKED", "ASSESSMENT INCOMPLETE"];
const checkNames = ["scan_secrets", "inspect_docker", "inspect_environment", "validate_openapi", "dependency_check", "git_diff", "run_tests"];
const isText = x => typeof x === "string";
const optionalText = x => x == null || isText(x);
const object = x => x !== null && typeof x === "object" && !Array.isArray(x);
let request = 0;

function validate(report) {
  if (!object(report) || report.schema_version !== 1 || !object(report.score) ||
      !decisions.includes(report.decision) || !isText(report.repository) || !report.repository.trim() ||
      !/^[a-f0-9]{32}$/.test(report.run_id) || !Number.isInteger(report.score.score) ||
      report.score.score < 0 || report.score.score > 100 || !object(report.checks) ||
      !Object.values(report.checks).every(x => ["completed","skipped","error","missing"].includes(x)) ||
      !Array.isArray(report.evidence_issues) || !report.evidence_issues.every(isText) ||
      !optionalText(report.commit) || !optionalText(report.scanned_at) || !Array.isArray(report.findings) ||
      !report.findings.every(f => object(f) && levels.includes(f.severity) && isText(f.title) &&
        isText(f.category) && optionalText(f.file_path) && optionalText(f.remediation) &&
        (f.line == null || (Number.isInteger(f.line) && f.line > 0)))) {
    throw new Error("Expected a version 1 BobShip engine report. Convert raw snapshots with e2e_pipeline.py.");
  }
  if (report.decision !== "ASSESSMENT INCOMPLETE" &&
      (report.evidence_issues.length || checkNames.some(name => report.checks[name] !== "completed"))) {
    throw new Error("Release decision conflicts with missing check evidence.");
  }
  if (report.decision !== "ASSESSMENT INCOMPLETE" && report.decision !== "BLOCKED" &&
      report.findings.some(f => f.severity === "BLOCKER")) {
    throw new Error("Release decision conflicts with unresolved blocker findings.");
  }
  return report;
}

function node(tag, text) {
  const element = document.createElement(tag);
  element.textContent = text;
  return element;
}

function status(text, isError = false) {
  const el = byId("parseError");
  el.textContent = text;
  el.dataset.state = isError ? "error" : "info";
  el.style.display = text ? "block" : "none";
}

function render(data, demo = false) {
  const pair = object(data) && (Object.hasOwn(data, "before") || Object.hasOwn(data, "after"));
  const after = validate(pair ? data.after : data);
  const before = pair ? validate(data.before) : null;
  let comparison = "Load two reports to compare runs.";
  if (before) {
    const beforeRepo = before.repository.trim();
    const afterRepo = after.repository.trim();
    if (beforeRepo !== afterRepo || ["unknown", "."].includes(afterRepo)) {
      throw new Error("Comparison requires the same named repository.");
    }
    const comparable = [before, after].every(r => r.decision !== "ASSESSMENT INCOMPLETE") &&
      checkNames.every(k => before.checks[k] === after.checks[k]);
    comparison = comparable ? `${before.score.score} → ${after.score.score} points · ${before.decision} → ${after.decision}`
                            : "Check coverage differs or is incomplete. Score change unavailable.";
  }
  byId("scoreNum").textContent = after.decision === "ASSESSMENT INCOMPLETE" ? "—" : after.score.score;
  byId("scoreTag").textContent = after.decision;
  byId("scoreTag").dataset.decision = after.decision;
  byId("targetLine").textContent = `${after.repository} · commit ${after.commit || "unknown"} · scanned ${after.scanned_at || "unknown"}`;
  byId("baContent").textContent = comparison;
  byId("checks").replaceChildren(...Object.entries(after.checks).map(([k,v]) => node("li", k + " · " + v)),
    ...after.evidence_issues.map(issue => node("li", issue)));
  const rows = [...after.findings].sort((a,b) => levels.indexOf(a.severity) - levels.indexOf(b.severity));
  const chips = byId("chips");
  function filter(level) {
    for (const button of chips.children) button.setAttribute("aria-pressed", String(button.dataset.level === level));
    const visible = rows.filter(f => level === "All" || f.severity === level);
    byId("tbody").replaceChildren(...visible.map(f => {
      const row = document.createElement("tr");
      const location = f.file_path ? f.file_path + (f.line ? ":" + f.line : "") : "—";
      for (const value of [f.severity, f.category, location, f.title, f.remediation || "—"]) row.append(node("td", value));
      return row;
    }));
    if (!visible.length) {
      const row = document.createElement("tr");
      const cell = node("td", "No findings for this filter.");
      cell.colSpan = 5; row.append(cell); byId("tbody").append(row);
    }
  }
  chips.replaceChildren(...["All", ...levels].map(level => {
    const button = node("button", level + " (" + rows.filter(f => level === "All" || f.severity === level).length + ")");
    button.type = "button";
    button.className = "chip";
    button.dataset.level = level;
    button.onclick = () => filter(level);
    return button;
  }));
  filter("All");
  byId("footerMeta").textContent = (demo ? "Demo · " : "") + "Run " + after.run_id +
    (after.decision === "ASSESSMENT INCOMPLETE" ? " · Diagnostic points from available findings: " + after.score.score : "") +
    (after.legacy ? " · Historical snapshot, coverage inferred from toolsRun" : "");
  byId("empty").style.display = "none";
  byId("report").classList.add("open");
  status(demo ? "Demo report · archived fixture scan" : "");
}

function failure(error) {
  byId("report").classList.remove("open");
  byId("empty").style.display = "block";
  status(error && error.message ? error.message : "Failed to load report.", true);
}

async function load(url, demo = false) {
  const token = ++request;
  byId("report").classList.remove("open");
  status("Loading report…");
  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error(response.status === 404 ? "Report not found." : "Report request failed.");
    const report = await response.json();
    if (token === request) render(report, demo);
  } catch (error) {
    if (token === request) failure(error);
  }
}

byId("toggleInput").onclick = () => {
  const open = byId("inputPanel").classList.toggle("open");
  byId("toggleInput").setAttribute("aria-expanded", String(Boolean(open)));
};
byId("renderBtn").onclick = () => {
  ++request;
  try {
    render(JSON.parse(byId("jsonInput").value));
    byId("inputPanel").classList.remove("open");
    byId("toggleInput").setAttribute("aria-expanded", "false");
  } catch (error) { failure(error); }
};
byId("loadSample").onclick = () => load("sample-report.json", true);
const run = new URLSearchParams(location.search).get("run");
if (run !== null) {
  if (/^[a-f0-9]{32}$/.test(run)) load("reports/" + run + ".json");
  else failure(new Error("Invalid run ID."));
}
