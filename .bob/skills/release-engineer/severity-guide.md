# Severity and release approval
MCP critical and high map to BLOCKER. Medium and low map to WARNING. Info maps to INFO. For example, a high-severity source credential requires intervention, while a medium configuration warning reduces the diagnostic score.

The diagnostic score starts at 100, deducts 25 per blocker and 5 per warning, and bottoms out at zero. Bands are READY (90–100), READY WITH WARNINGS (75–89), NOT READY (50–74), and BLOCKED (0–49).

The release decision is ASSESSMENT INCOMPLETE for missing required evidence. With complete evidence, any unresolved blocker sets the decision to BLOCKED. Otherwise use the numeric band. One blocker alone gives 75 diagnostic points and a BLOCKED decision. A fully completed scan with no issues can receive 100 and READY.
