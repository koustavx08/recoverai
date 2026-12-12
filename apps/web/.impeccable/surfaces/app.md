---
version: 1
slug: "app"
primary_target: "app"
related_targets: ["components"]
---

# RecoverAI dashboard (apps/web)

Scope: every dashboard route (login, overview, payments, payment journey, recovery run, how it decides, audit log) and the shell. Visitor mode: Operate.
Audience and task: public-demo visitors (judges, developers, prospects) who must understand within a minute that RecoverAI knows when not to act, then follow any one payment to its decision and evidence; secondary, merchant ops checking payments at risk.
Constraints: data loading, auth, merchant isolation and CSP unchanged; read-only demo; "simulated" said once in one shell line; rules-first voice, AI labelled only where it ran; one number, one meaning across pages; every page reads its decisions from lib/decisions.ts.
Memorable moment: the decision band, where the rupees at risk split into Act, Wait, Block and Escalate and most of the bar is money RecoverAI chose not to chase.
Unresolved: none.

## Direction contract

THESIS: Recovery reported like a company's annual accounts: one strict grid, large grotesk figures, and every rupee at risk shown going to Act, Wait, Block or Escalate. It refuses the KPI-card admin grid, rounded panels and decoration.

OWN-WORLD: White paper, near-black ink (#111111), Schibsted Grotesk for everything with tabular figures, hairline rules instead of boxes, square corners. Swiss red (#D52B1E) only for the brand mark and the current selection. Four decision series (Act #1F6F43, Wait #B07A12, Block #6B6B6B, Escalate #4B4BC8) used only for decisions and their data. Exactly one reversed (black) plate per screen, holding that screen's verdict. Raised from the declined challengers: scores on a stepped five-tone ramp (exposure record); prose held to a fixed measure and colour only in data and state (lexicon); one reversed plate per screen (timetable); the next case one step away, previous and next (vertical feed); audit entries identified by their chain sequence number (catalogue sleeve).

STORY: The visitor sees the rupees at risk, reads in one sentence how many payments RecoverAI acted on and how many it held back, sees the split on the decision band, opens one payment, reads its decision, journey and evidence, and can check the audit chain.

FIRST VIEWPORT: Black left rail with the red square mark and text navigation; one plain line stating the demo is read-only and recoveries are simulated; page title over a full ink rule, with the merchant named in its description (no merchant switch: each login is scoped to exactly one merchant); the at-risk figure large on the left and the black verdict plate on the right of a 12-column grid; the full-width decision band beneath with each segment labelled under its own rule; a ruled row of key figures; then the decisions list. Primary action: open a payment's journey from a row or a band segment.

FORM: The Annual Report, the roll's assigned direction (candidate 7 of the grounded list), adopted by the user after a first build in the Transit Diagram challenger. seed:818b7549868d24f6

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
