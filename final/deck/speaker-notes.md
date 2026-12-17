# Speaker Notes — Final Defense (20 minutes, 20 slides)

Every member presents; the presenter for each slide is in brackets. Times are cumulative targets.

| # | Slide | Presenter | Ends at |
|---|---|---|---|
| 1–3 | Title, roles, outline | Ganon | 1:45 |
| 4–5 | Midterm recap, evolution | Ganon | 4:30 |
| 6–12 | Platform, screens, flows, gestures, website on a phone, **live demo** | Laurente | 11:00 |
| 13–16 | AI features, AI on the website, ethics, architecture | Sabarillo | 16:30 |
| 17–20 | Method, results, iteration, Q&A | Layson | 20:00 |

---

**1 · Title [Ganon]** — "We took our Midterm DFA passport redesign and rebuilt it as a native-grade mobile app, then added an AI assistant designed to be trustworthy rather than impressive."

**2 · Roles [Ganon]** — Introduce each member in one line with their research focus. Mention the role names match the project brief.

**3 · Outline [Ganon]** — Five parts. The demo is in part 3, and the AI demo in part 4.

**4 · Midterm recap [Ganon]** — What worked (IA, chunking, tokens). What still hurt: 14 steps, code-and-email lookup, static requirements, and 8 contrast failures we measured with an automated scan.

**5 · Evolution [Ganon]** — Walk the table top to bottom. Point at the tokens: same palette and 8-pt grid, now as light/dark role pairs; purple is new and reserved for AI.

**6 · Material 3 [Laurente]** — Six rules we followed. Point at the green thumb zone: every primary action sits there. "We scanned 42 app states — zero targets under 44 px."

**7 · Screens [Laurente]** — The six required screen types, plus the extra states listed at the bottom.

**8 · Flow 1 [Laurente]** — Book: office, date (note Full/Closed labels), applicant (AI autofill is optional), review with a payment bottom sheet, then confirmation.

**9 · Flows 2 & 3 [Laurente]** — Cancel: swipe, confirm, Undo. Requirements: ask, answer, save as checklist.

**10 · Gestures [Laurente]** — Every gesture has feedback and a visible alternative (⋮ menu for long-press, Cancel button for swipe).

**11 · Website on a phone [Laurente]** — The same Material 3 rules now cover the real 34-page booking website, including group booking. Four fixes from our own review: the month grid (the dropdown ran off-screen), confirm before leaving for the DFA site, and the group "View Group Details" → cancel path that used to show "Loading appointment…".

**12 · LIVE DEMO [Laurente]** (≈ 4 min) — Use the Figma prototype in Mirror or the coded prototype on a phone. Before you start: Profile → Reset demo data. Follow steps 1–4 on the slide; step 5 is the booking website (open Step 1 of an individual booking beforehand, not in testing mode). Backup: screenshots on slides 8–11 and 14.

**13 · AI patterns [Sabarillo]** — The four Track A patterns. Stress "all optional": the app works fully with AI off.

**14 · AI on the website [Sabarillo]** — Walk left to right: the task card lists every step and waits; after Confirm the steps tick off and the "Applied" pop-up says exactly what changed and where (Show jumps there). Then the missing-fields list. Close with the rule: it proposes, you confirm; it never pays, agrees or cancels.

**15 · Ethics [Sabarillo]** — Live: open "Why this answer?" and the privacy sheet. Explain that profile use is off by default, and that slots are sorted by date only (bias).

**16 · Architecture [Sabarillo]** — Follow the numbered arrows. The orange confirmation gate is the key idea: the AI can propose, but only the user can act.

**17 · Method [Layson]** — Within-subjects and counterbalanced, the same tasks on both versions; the Midterm baseline is the commit we submitted (30bae80). T4 tests the app's AI and privacy controls; T5 tests the website assistant's confirm step.

**18 · Results [Layson]** — Read each row as before → after → what we changed. Say plainly whether SUS cleared 78. If a target was missed, say so and point to slide 19.

**19 · Iteration [Layson]** — The top findings from the sessions and what you changed; the pre-test audit fixes; next steps.

**20 · Q&A [all]** — Likely questions:
- *Is the AI real?* The prototype uses deterministic rules, so every tester sees identical, safe answers. Production would use a grounded LLM with the same UI safeguards (Brief section 7).
- *Why Android Material 3 instead of iOS?* Most Filipino smartphone users are on Android, and M3's 48 dp targets exceed the 44 pt requirement.
- *How did you measure WCAG?* With an automated headless-Chrome scan of contrast and target size on every Midterm page and every Final state; the raw JSON is in `final/data/`.
