# IT 114 Final Group Project — DFA Passport Appointment: Mobile Prototype + AI (Track A)

This continues the Midterm "Comprehensive UX/UI Ecosystem Redesign" (the web prototype in `../pages/`). Everything for the Final is in this `final/` folder.

**Platform:** Android Material Design 3 · **Emerging HCI track:** A — Artificial Intelligence in UX

## Folder map

| Path | What it is | Deliverable |
|---|---|---|
| `prototype/` | Working high-fidelity mobile prototype (HTML/CSS/JS, no install) | Source for Deliverable 2; used in testing and the demo |
| `figma/FIGMA-BUILD-GUIDE.md` | Step-by-step rebuild in Figma: variables, components, flows, Smart Animate timings | **Deliverable 2** |
| `usability-kit/index.html` | Test protocol (T1–T5), script, session logger with stopwatch, SUS form, auto-calculated metrics and comparison matrix, raw logs, blank paper sheets, print-to-PDF | **Deliverable 3** |
| `brief/hci-brief.html` | 2-page Architectural & Ethical Impact Brief with data-flow diagram | **Deliverable 4** |
| `deck/deck.html` + `deck/speaker-notes.md` | 20-slide, 20-minute defense deck + who says what | **Deliverable 1** |
| `pdf/` | Built PDFs of the deck, usability report and brief | Submit these |
| `screenshots/` | 46 screenshots: every app screen and state (light and dark) plus the booking website on a phone (`40-`–`46-web-…`) | Deck, Figma reference |
| `.shots/` | Script that retakes the website screenshots (`./shoot.sh <shot> <name>`) | — |
| `data/wcag-scan.json` | Raw automated WCAG scan (Midterm 33 pages vs Final 42 states) | Evidence for Deliverable 3 |
| `data/figma-link.js` | Paste the Figma prototype link here | Used by the deck |
| `build-pdfs.ps1` | Rebuilds the deck and brief PDFs | — |

## Team roles

The leader can reassign these; then update slide 2 in `deck/deck.html` and rebuild.

| Member | Role |
|---|---|
| Ganon, Andrew Vinz | Project Lead (group leader) — integration, recruitment, co-moderation |
| Laurente, Karl Andrei | Lead Mobile UI/UX & Figma Prototype Architect |
| Sabarillo, Kirk Axl Dend | Emerging HCI & Interaction Designer |
| Layson, Gilmar | Usability & Accessibility QA Analyst |

## Run the prototype

Open `prototype/index.html` in Chrome or Edge. On a desktop it shows inside a phone frame; on a phone it fills the screen.

- `Profile → Reset demo data` restores the starting state. Do this before every test participant.
- `?screen=assistant` (or `home`, `appts`, `profile`, `checklist`, `notifs`) opens a screen directly.

### Put it on a phone (needed for testing on real mobile viewports)

Pick one:

1. **Netlify Drop** (easiest): go to app.netlify.com/drop and drag the `final` folder in. Open `…/prototype/` on the phone. Upload the Midterm site the same way (the `HCI-New Update` folder) for baseline sessions.
2. **GitHub Pages**: push the project to a repository → Settings → Pages → deploy from the main branch.
3. **Same Wi-Fi**: in `HCI-New Update`, run `python -m http.server 8000`, then on the phone open `http://<laptop-IP>:8000/final/prototype/`.

## What's already done vs. what your team must still do

| Requirement (from the brief) | Status |
|---|---|
| ≥ 6 connected hi-fi mobile screens | Done: 11 screens + 6 sheets + 4 dialogs (coded) |
| ≥ 3 end-to-end task flows | Done: book & pay · cancel · requirements via AI (+ AI slot/privacy) |
| Component states (default, pressed, loading, filter, modal, inline validation) | Done in code; build as Figma variants (guide §3) |
| Material 3: nav bar, FAB, bottom sheets, dialogs | Done |
| Touch targets ≥ 44 pt, thumb zone | Done: measured 0 targets under 44 px across 42 states |
| Gestures: tap, swipe, drag/scroll, long-press | Done in code; wire in Figma (guide §5) |
| Transitions 150–300 ms, dark/light, 8-pt variables | Done in code; Figma variables listed in guide §2 |
| Track A AI: assistant, voice, predictive card, agentic automation, generative UI | Done |
| AI ethics: badges, explainability, privacy controls, bias mitigation | Done |
| 2-page Impact Brief with flow diagrams | Done → `pdf/4-…Brief.pdf` (includes the website task assistant) |
| WCAG contrast baseline vs final | **Measured**: Midterm 8 → Final 0 |
| **Figma prototype (public link)** | **TO DO**: follow `figma/FIGMA-BUILD-GUIDE.md`, then paste the link into `data/figma-link.js` |
| **Usability sessions with ≥ 5 participants** | **TO DO**: run them with `usability-kit/` (no results have been made up) |
| **Usability report PDF** | Pre-session edition built → `pdf/3-…Summary.pdf` (protocol, tasks, metrics, blank sheets; results empty and marked as such). **TO DO** after the sessions: kit → Data → *Print / Save report as PDF* and save over that file |
| **Results in the deck** | **TO DO**: kit → Data → *Export results.js* → save into `data/` → run `build-pdfs.ps1` |

## Testing-day checklist

1. Host both versions; test that the links open on a phone.
2. Laptop: open `usability-kit/index.html` (always in the **same browser**, because data is saved there). *Export JSON backup* after every session.
3. For each participant: Logger → *Add participant* → fill in their background → follow the script in the Protocol tab → time T1–T3 on the version they start with, then the other version, then T4 on the Final → SUS for each version + the 3 AI questions.
4. In the Final prototype, *Reset demo data* between participants. For the Midterm site, give them the scenario card (code `OCA-7Q2K-1194`, email `maria.santos@example.com`).
   - The Midterm baseline is the website as it was at commit `30bae80` (before the mobile layer and assistant). Host it separately: `git worktree add ../midterm-baseline 30bae80`.
   - For T5, open the current booking website in a fresh private tab, accept the Terms, choose Individual and stop on Step 1. Don't use testing mode.
5. After all sessions: fill in *Key findings & iteration log* (Results tab), make any fixes, export `results.js`, rebuild PDFs, print the report.

## Rebuild the PDFs

```powershell
powershell -ExecutionPolicy Bypass -File ".\final\build-pdfs.ps1"
```

This writes `pdf/1-Final-Defense-Slide-Deck.pdf`, `pdf/3-Usability-Testing-Dataset-Metric-Summary.pdf` (pre-session edition, from a clean browser profile) and `pdf/4-Emerging-HCI-Architectural-Ethical-Brief.pdf`. Once you have session data, print Deliverable 3 from the kit instead, or the rebuild will overwrite it with the empty edition. To change slide text, edit `deck/deck.html` and rebuild.

## Honest limits

- The assistant is a **rule-based simulation**, so every test participant sees the same safe answers. The Brief explains the production path.
- Voice uses the browser's speech recognition when it's available (Chrome on Android); otherwise it plays a labelled simulated transcript.
- Payment, booking and notifications are simulated, and no data leaves the device. This is a student prototype, not an official DFA service.
