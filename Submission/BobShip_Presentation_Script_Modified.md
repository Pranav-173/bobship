# BobShip — Presentation Script for Charan

**IBM Bob 2.0 Hackathon · matches `BobShip_Hackathon_Deck.pptx` (12 slides) · ~4:00 runtime**

This version is rewritten slide-for-slide against the actual deck you'll be presenting — I read the real file, not a guess at what might be in it. Read the primer first, then the 12 slide scripts in order. One thing to understand up front: **the deck itself is intentionally conceptual** — it explains the architecture and the framework, but no slide shows our actual verified test run. That's fine, and it's a common, good choice for a clean-looking deck — but it means *you* are the one who makes it concrete. A handful of slides below have a "real number to drop in" callout — that's you, in your own words, anchoring the deck's abstract claims to something you actually ran. Don't skip those; they're what separates this from a deck anyone could have made without building anything.

---

## The 90-second primer (read this first)

**What problem does BobShip solve?**
Before you release any piece of software, you have to answer a boring but critical question: *is this actually safe to ship?* That means checking a pile of unrelated things — hardcoded secrets, whether tests pass, whether the API matches its documentation, whether Docker is production-ready, whether environment variables are documented. Normally each of those lives in a different tool, checked separately, by hand.

**What does BobShip actually do?**
BobShip turns that whole checklist into one request to IBM Bob: *"Analyze this repository for release readiness."* Bob doesn't guess — it orchestrates a Model Context Protocol (MCP) server, a toolbox of small, deterministic tools that each check one specific thing (same input, same answer, every time — no AI randomness in the checking itself). The findings flow into a Python release engine we built, which normalizes and scores them into one of four outcomes: READY, READY WITH WARNINGS, NOT READY, or BLOCKED.

**One number that will come up twice in the deck and might confuse people if you don't pre-empt it:** the deck says **"7 engineering dimensions"** (Secrets, Tests, APIs, Dependencies, Docker, Environment, Git). That's correct — it's the count of *categories* checked. What it doesn't say is that those 7 categories are covered by **10 individual MCP tools** (some categories, like Testing, need two tools — one to run tests, one to check coverage). If anyone asks "how many tools do you have," the answer is ten; if they ask "how many things do you check," it's seven. Both numbers are real and both are right — just for different questions.

**The sentence to fall back on if you forget everything else:**
> "BobShip doesn't just use IBM Bob to build software — it turns Bob into the engineer responsible for deciding whether that software is ready to ship."

---

## Quick facts cheat-sheet

Keep this open during Q&A and for the "real number" call-outs below. Every number here was verified directly against the repo, not copied from planning notes.

| Fact | Number |
|---|---|
| Engineering dimensions checked (matches deck slide 5) | **7** — Secrets, Tests, APIs, Dependencies, Docker, Environment, Git |
| Individual MCP tools built (repo has all of these registered and working) | **10** — `project_structure`, `git_diff`, `run_tests`, `get_test_coverage`, `scan_secrets`, `validate_openapi`, `inspect_docker`, `inspect_environment`, `dependency_check`, `release_snapshot` |
| MCP server smoke tests | **10/10 passing** against the seeded fixture |
| Release engine (Python) test suite | **132/132 passing** |
| Real end-to-end run — score | **0 / 100** |
| Real end-to-end run — status | **BLOCKED** |
| Blockers / Warnings / Info / Total findings | **4 / 8 / 3 / 15** |
| Bob session screenshots (evidence of real orchestration) | **26** |
| Where the real report lives | `reports/e2e-release-report-20260927-124724.md` |

The 4 real blockers, by name (use these as your "real number" call-ins — they're concrete and specific, which is what makes a claim land):
1. Hardcoded Stripe-style live secret key — `backend/config.py`, line 4
2. Database connection string with embedded username/password — `.env.example`, line 1
3. `DEBUG` environment variable used in code but never documented — `backend/config.py`, line 6
4. `GET /orders` documented in `openapi.yaml` but no matching route found in the backend code

---

## Things NOT to say (avoid overclaiming — judges do check repos)

- Don't say Bob "automatically fixed" anything — that workflow is designed (see `AGENTS.md`) but not run and verified end-to-end. Say "reports and scores," not "fixes," unless your team actually runs and commits a fix-and-reverify pass before you present.
- Don't call anything a finished "Custom Mode" — `.bob/modes/release-engineer.md` is currently an empty file. If asked: "orchestration is skill-based, driven by AGENTS.md and our release-engineer skill — a dedicated custom mode is next."
- The deck's slide 9 sample finding (`config/settings.py:42`, generic "API key") is an illustrative example, not one of our real findings — it's fine to present as-is since it's clearly labeled "SAMPLE FINDING," but know the difference so you don't accidentally call it a real result. Your real finding, if asked, is the Stripe-style key at `backend/config.py:4`.
- The full SmartPay demo app described in early planning docs was never built — don't reference it. The real, working demo target is the seeded fixture at `mcp-server/fixtures/sample-repo/`, which is what the "real number" call-outs below are drawn from.

---

## Full slide-by-slide script (matches the actual deck, in order)

### Slide 1 — Title
**On screen:** "BobShip · AI-Powered Release Readiness" · "One evidence-backed answer to the question every team asks before deploying: 'Can we safely release this application?'" · "Built with IBM Bob · Model Context Protocol · Deterministic Release Engine"
**Duration:** ~12s

**Say:**
> "Hi, I'm Charan, presenting BobShip for the IBM Bob 2.0 Hackathon. BobShip gives you one evidence-backed answer to the question every team asks before deploying: can we safely release this application?"

**Notes for Charan:** Just read the slide's own hook naturally — it's well-written, don't over-embellish it.

---

### Slide 2 — The Challenge
**On screen:** "Release checks are scattered across too many tools" — four categories: Security & Secrets, Tests & APIs, Dependencies & Docker, Environment & Git State, each with a one-line description of how it's checked in isolation today.
**Duration:** ~25s

**Say:**
> "Today, release checks are scattered across too many tools. Secret scanning lives in its own tool, disconnected from everything else. Test execution and API validation are checked independently, with no shared context. Dependency analysis and Docker configuration checks return separate outputs. Environment configuration and git state need yet another manual pass. Developers have to manually interpret results from every single tool before deciding whether an application is actually safe to release."

**Notes for Charan:** This slide is the pain point — say it a little wearily, like you've lived it. No need to add anything; the four categories on screen do the work.

---

### Slide 3 — Our Solution
**On screen:** "One orchestrated workflow, powered by IBM Bob" · "A developer simply asks Bob to analyze a repository — Bob coordinates every specialized check automatically." · Goal: "Replace manual, tool-by-tool verification with one clear, evidence-backed release decision." · category list: Secrets · Tests · APIs · Dependencies · Docker · Environment · Git
**Duration:** ~20s

**Say:**
> "BobShip turns release readiness into a single orchestrated workflow. A developer simply asks Bob to analyze a repository — Bob coordinates every specialized check automatically, across secrets, tests, APIs, dependencies, Docker, environment, and git. The goal is simple: replace manual, tool-by-tool verification with one clear, evidence-backed release decision."

**Notes for Charan:** This is the thesis statement of the whole pitch. Say it with a little more weight and a slightly slower pace than the surrounding slides.

---

### Slide 4 — The Workflow
**On screen:** A five-step pipeline: Developer Request → Bob Orchestration → MCP Inspection → Release Engine → Readiness Report, each with a one-line caption ("Ask Bob to check release readiness" / "Runs the release-engineer workflow" / "7 engineering dimensions checked" / "Normalizes, classifies & scores findings" / "READY · WARNING · NOT READY · BLOCKED"). Footer note about the integration adapter decoupling MCP from the Release Engine.
**Duration:** ~25s

**Say:**
> "Here's the path from request to decision. The developer asks Bob to check release readiness. Bob runs the release-engineer workflow. That workflow triggers MCP inspection across seven engineering dimensions. The release engine normalizes, classifies, and scores every finding. And the output is one of four readiness states: ready, ready with warnings, not ready, or blocked. A lightweight integration adapter sits between MCP and the release engine, so the scoring logic never has to know the details of any individual tool — that's what keeps this extensible."

**Notes for Charan:** This is the slide most likely to get a technical follow-up question. If someone asks "why have an adapter at all," the answer is: it means you can add or change an MCP tool without touching the scoring engine, and vice versa — the two are decoupled on purpose, not by accident. That's also *why* the release engine has its own 132-test suite that runs independently of the MCP tools.

---

### Slide 5 — MCP Inspection
**On screen:** "Seven engineering dimensions, one workflow" — icon grid: Secrets, Tests, APIs, Dependencies, Docker Config, Environment, Git State.
**Duration:** ~20s

**Say:**
> "Each of these seven dimensions is inspected by a specialized MCP tool, coordinated by Bob's release-engineer workflow. Secrets scanning, test execution, API contract validation, dependency checks, Docker configuration, environment variable consistency, and git state."

**Notes for Charan — real number to drop in:**
> "Under the hood, those seven dimensions are actually covered by ten individual tools we built and smoke-tested — some dimensions, like testing, need more than one tool to fully cover."

That second sentence isn't on the slide — say it as a natural aside. It's the first of a few places where you turn an architecture diagram into proof that something real was built.

---

### Slide 6 — System Architecture
**On screen:** Layer-by-layer diagram: Developer → IBM Bob → MCP Tools → Release Engine → Readiness Report, each with a one-line responsibility caption.
**Duration:** ~20s

**Say:**
> "Layer by layer: the developer requests a release-readiness analysis. IBM Bob orchestrates the release-engineer workflow end to end. MCP tools inspect secrets, tests, APIs, dependencies, Docker, environment, and git. The release engine normalizes findings, classifies severity, and calculates the readiness score. And the readiness report is the output — ready, ready with warnings, not ready, or blocked."

**Notes for Charan:** This slide repeats the pipeline from slide 4 but framed as "who's responsible for what" rather than "what happens in sequence." You can go a little faster here since the audience has already seen the flow once — don't re-explain it from scratch, just walk the layers.

---

### Slide 7 — Design Principle
**On screen:** "Transparent by design — not an opaque AI decision" — three responsibility blocks: IBM Bob (orchestration), MCP (inspection), Release Engine (deterministic normalization, severity classification, scoring, reporting). Closing line: "a workflow that's transparent, testable, and extensible — never a black-box release decision."
**Duration:** ~20s

**Say:**
> "This separation is deliberate. IBM Bob handles orchestration — it runs the workflow and coordinates every tool. MCP provides repository inspection. The release engine performs deterministic normalization, severity classification, scoring, and reporting. The result is a workflow that's transparent, testable, and extensible — never a black-box release decision."

**Notes for Charan:** "Transparent" and "deterministic" are the two words judges evaluating an AI hackathon project want to hear — they mean "this isn't just an AI vibe-checking your code and giving you a number it made up." Say those two words clearly, don't rush past them.

---

### Slide 8 — Scoring & Outcomes
**On screen:** Aggregate Findings → Classify by Severity → Calculate Readiness Score, leading to four outcome badges: READY (Safe to ship) · READY WITH WARNINGS (Ship with caution) · NOT READY (Needs fixes first) · BLOCKED (Release halted). Caption: "Severity and finding count determine the outcome — deterministically, every time."
**Duration:** ~25s

**Say:**
> "Findings get aggregated, classified by severity, and turned into a readiness score. Severity and finding count determine the outcome, deterministically, every time — ready, ready with warnings, not ready, or blocked."

**Notes for Charan — real number to drop in (important one):**
> "To make that concrete: we actually ran this against a seeded test repository with realistic problems planted in it. The result was a score of zero out of one hundred — blocked. Four blockers, eight warnings, three informational findings — fifteen findings total, every one of them tied to an exact file and line number."

This is the single most important sentence in the whole script. Say "zero out of one hundred" slowly, as two distinct beats, and let it sit for a second before moving to the next slide. The deck doesn't put this number anywhere on screen — you saying it out loud, with total confidence, is what makes this slide land as proof instead of just a diagram.

---

### Slide 9 — Evidence, Not Just Alerts
**On screen:** "Every finding comes with what to fix, and how" — a worked sample finding, broken into: Category (Secrets Scan), Severity (HIGH), Affected File & Line (`config/settings.py : 42`), Explanation ("Hardcoded API key detected in a committed source file"), Remediation Guidance ("Move the key to an environment variable and rotate it immediately"). Footer: findings also compile into a persistent Markdown report.
**Duration:** ~30s

**Say:**
> "Every finding follows this same shape: which category produced it, how severe it is, exactly where it lives — file and line, when available — a plain-language explanation of what's wrong, and a concrete remediation step. This example shows a hardcoded API key at config settings line 42, classified high severity, with the fix spelled out: move it to an environment variable and rotate it."

**Notes for Charan — real number to drop in:**
> "That's the same shape our real findings take — for example, in our actual test run, we caught a live-looking secret key hardcoded at backend slash config dot p y, line 4, and a database connection string with real-looking credentials sitting in dot-env-example. Findings compile into a persistent Markdown report your team keeps with every release — not a popup that disappears, an audit trail."

Say the slide's sample finding as written first — don't skip it, it's clearly labeled as a sample and shows the format well. Then bridge to your real finding as the "and here's a real one we actually caught" moment. This is the second load-bearing proof slide, right after slide 8 — the two of them together are what convince a technical judge this is real.

---

### Slide 10 — Impact
**On screen:** Three stats — 7 (Engineering Dimensions Inspected), 4 (Deterministic Release Outcomes), 1 (Evidence-Backed Answer). "Built for": Developers, Engineering Teams, DevOps Teams, Technical Leads. Closing line: "BobShip reduces manual verification effort and gives teams one clear, evidence-backed answer: 'Can we safely release this application?'"
**Duration:** ~20s

**Say:**
> "Seven engineering dimensions inspected. Four deterministic release outcomes. One evidence-backed answer. BobShip is built for developers, engineering teams, DevOps teams, and technical leads — anyone who currently has to manually stitch together a release-readiness answer from a dozen different tools. It gives them one clear, evidence-backed answer instead: can we safely release this application?"

**Notes for Charan:** Keep this one brisk — it's a summary slide, not a new idea. Don't add extra numbers here; you've already spent your two "real number" moments on slides 8 and 9, and stacking a third here dilutes both.

---

### Slide 11 — Built With
**On screen:** Five components with one-line descriptions: IBM Bob (orchestrates the release-engineer workflow), MCP (specialized tools for repository inspection), Release Engine (deterministic scoring & classification), Markdown Reports (persistent, auditable release artifacts), Git (tracks repository & release state).
**Duration:** ~20s

**Say:**
> "Under the hood: IBM Bob orchestrates the release-engineer workflow. MCP provides specialized tools for repository inspection. The release engine handles deterministic scoring and classification. Markdown reports are our persistent, auditable release artifact. And git tracks repository and release state throughout."

**Notes for Charan — real number to drop in:**
> "Every one of these components is real, not a placeholder — ten MCP tools, all smoke-tested; a release engine with a hundred and thirty-two passing tests; and twenty-six real Bob session screenshots in our repo showing this actually getting built, step by step."

This is your "receipts" slide — it's the natural home for the proof-of-work numbers that didn't fit earlier (the 132 tests, the 26 screenshots). Say it like you're proud of it, not like you're reading a spec sheet.

---

### Slide 12 — Thank You
**On screen:** "Thank You" · "BobShip — AI-Powered Release Readiness" · "Built with IBM Bob · MCP · Deterministic Release Engine"
**Duration:** ~10s

**Say:**
> "That's BobShip — turning 'is this safe to release' from a scattered manual checklist into one orchestrated question you ask Bob. Thank you."

**Notes for Charan:** Land on "one orchestrated question you ask Bob" — it's the closest thing this version of the script has to the closing line from before ("Bob IS the engineer"), so if you want to end on that exact line instead, it fits naturally here too:
> "BobShip doesn't just use IBM Bob to build software — it turns Bob into the engineer responsible for deciding whether that software is ready to ship. Thank you."

---

## Delivery tips

- **Total run time is ~4:00.** If you're cut off early, slides 8 and 9 are the two that must not get rushed or cut — they're the only places the real, verified proof enters the pitch. Everything else can be trimmed first.
- The three "real number to drop in" moments (slides 5, 8, 9, 11) are the whole reason this script is stronger than reading the deck verbatim — a deck alone shows a diagram, your voice is what proves it's real. Don't skip them even if you're running long; cut length elsewhere instead.
- Practice saying "zero out of one hundred" and "a hundred and thirty-two" out loud once before presenting — numbers said too fast sound like filler; said deliberately, they sound like proof.
- If someone asks a question you don't know the answer to, "that's Amal's area, let me get you the exact answer" beats guessing.
