# Figma Build Guide — Deliverable 2 (Interactive High-Fidelity Mobile Prototype)

The coded prototype in `final/prototype/` is the **source of truth**: every screen, state, timing and token below already exists there and is screenshotted in `final/screenshots/`. This guide turns it into the required public Figma prototype (play mode, organised flows, reusable component library).

Owner: **Lead Mobile UI/UX & Figma Prototype Architect**. Estimated effort: 8–12 hours.

---

## 0. Fast start (optional accelerator)

1. Host the coded prototype (see README → "Put it on a phone").
2. In Figma, run the **html.to.design** plugin on each screen URL at 412 px wide (use `?screen=home`, `?screen=appts`, `?screen=assistant`, `?screen=profile` after finishing onboarding once). This imports editable layers.
3. Replace the imported layers with the components from section 3 so the file has a real component library. Don't submit raw imports: the rubric asks for a *reusable component library*.

Either way, drop the matching screenshot from `final/screenshots/` into each frame as a locked, hidden reference layer to check pixel alignment.

## 1. File structure (Figma pages)

| Page | Contents |
|---|---|
| `00 Cover` | Title, team, roles, links |
| `01 Foundations` | Variables, text styles, elevation, grid, motion specs |
| `02 Components` | All components with variants (section 3) |
| `03 Screens — Light` | All frames, light mode |
| `04 Screens — Dark` | Same frames with the variable mode set to Dark |
| `05 Prototype` | Flow frames wired for play mode (section 5) |
| `06 Midterm reference` | Midterm frames, for the "evolution" part of the defense |

Frame size: **Android Large / Pixel 7 — 412 × 915**. Layout grid: 4 columns, 16 margin, 16 gutter, plus an 8 px baseline grid.

## 2. Variables (Foundations)

Create a collection **Color** with two modes, **Light** and **Dark**. Values are copied from `prototype/app.css`.

| Variable | Light | Dark |
|---|---|---|
| primary | #185D9D | #A6C8FF |
| on-primary | #FFFFFF | #00315E |
| primary-container | #D5E4F7 | #1D4A7A |
| on-primary-container | #0B2A4A | #D6E6FF |
| secondary | #103A67 | #BCC8DB |
| secondary-container | #DFE8F3 | #3C4858 |
| on-secondary-container | #172F50 | #D8E3F7 |
| tertiary (AI) | #6750A4 | #CFBCFF |
| tertiary-container (AI) | #EBE3FB | #4F378B |
| on-tertiary-container | #21005D | #EADDFF |
| error | #B3261E | #FFB4AB |
| error-container | #F9DEDC | #93000A |
| success | #1E6B3A | #8FD9A8 |
| success-container | #D6F0DD | #0F4F28 |
| surface | #F8FAFD | #0F1620 |
| surface-container-low | #F2F6FB | #151D28 |
| surface-container | #ECF1F7 | #19222E |
| surface-container-high | #E5EBF2 | #232D3A |
| surface-container-highest | #DDE5EE | #2E3946 |
| on-surface | #172F50 | #E2E8F0 |
| on-surface-variant | #44566C | #B6C2D1 |
| outline | #6F7F93 | #8C99AA |
| outline-variant | #C4D0DC | #414C5A |
| inverse-surface | #2A3442 | #E2E8F0 |
| focus | #9A3412 | #FDBA74 |

Collection **Spacing** (number): `s-half 4, s1 8, s2 16, s3 24, s4 32, s5 40, s6 48, touch 48`.
Collection **Radius**: `xs 4, sm 8, md 12, lg 16, xl 28, full 999`.

**Text styles** (Roboto): Display 32/40 Regular · Headline 24/32 Regular · Title L 22/28 Regular · Title M 16/24 Medium · Title S 14/20 Medium · Body L 16/24 · Body M 14/20 · Body S 12/16 · Label 12/16 Medium +0.5.

**Effect styles**: Elevation 1 / 2 / 3 (see `--shadow-1..3`).

**Motion note** (text on Foundations page): Short 150 ms · Medium 250 ms · Long 300 ms · Easing *emphasized* `cubic-bezier(0.2, 0, 0, 1)` (Figma: Custom bezier 0.2, 0, 0, 1).

Theme switching: select a frame → right panel → **Layer → Mode → Dark**. Every component must use variables only (no raw hex), or dark mode breaks.

## 3. Component library (variants)

Use auto layout everywhere. Every interactive component must be ≥ 48 × 48 (put a transparent 48 px hit area around 40 px visuals).

| Component | Variant properties | Notes |
|---|---|---|
| Button | Style = Filled / Tonal / Outlined / Text / AI / Danger · State = Default / Pressed / Disabled / Loading · Icon = on/off | Height 48, radius full. Pressed = 12 % on-color overlay + scale 97 %. Loading = spinner + "Processing…" |
| Icon button | State = Default / Pressed · Badge = none / count | 48 hit area, 24 icon |
| FAB (extended) | Expanded = true/false | 56 h, radius 16, primary-container |
| Navigation bar | Active = Home / Appointments / Assistant / Profile | 80 h, pill 64 × 32, AI dot on Assistant |
| Nav item | State = Active / Inactive | |
| Top app bar | Type = Brand / Title+back / Title+close · Scrolled = true/false | Scrolled = surface-container fill |
| Text field (outlined) | State = Empty / Focused / Filled / Error / Valid / AI-filled | Error: 2 px error border + icon + message. AI-filled: tertiary tint + "Filled by assistant — please check" |
| Select | State = Empty / Filled / Error | |
| Checkbox | Checked = on/off · Error = on/off | 18 box inside 48 row |
| Switch | On = true/false | 52 × 32 |
| Segmented button | Selected = 1 / 2 / 3 | 48 h |
| Chip | Type = Filter / Suggestion · Selected = on/off | 32 visual, 48 hit |
| Date tile | Status = Open / Full / Closed / Selected | 60 × 80 |
| Time slot | State = Default / Selected / Taken / Skeleton | |
| Stepper | Step = 1 / 2 / 3 / 4 | |
| Appointment card | Status = Upcoming / Cancelled / Completed · Swipe = Closed / Open · Pressed = on/off | Swipe Open = card x −104 revealing red Cancel |
| Context menu | — | 4 items, last = danger |
| Bottom sheet | Content slot | Drag handle 32 × 4, radius 28 top |
| Dialog | Type = Destructive / Info | |
| Snackbar | Action = on/off | inverse-surface |
| Push banner | — | |
| AI badge | Label = AI / AI suggestion / AI-generated / Generating… / Proposed action | tertiary-container |
| Chat message | Role = User / Bot / Typing · Why = collapsed/expanded · Feedback = none/up/down | |
| Proposed-action card | — | tertiary outline |
| Voice sheet | State = Listening / Got it | animated bars |
| Checklist item | Checked = on/off | |
| Empty state | Icon, title, body, action | |

## 4. Screens (frames)

Name the frames like this, so the flows read clearly in play mode. Screenshot references are in brackets.

1. `01 Onboarding / 1, 2, 3` [01, 02]
2. `02 Home` (+ `Home – Why sheet` [04], `Home – Dark` [33])
3. `03 Book / 1 Office` [05] · `2 Date` [06] · `2 Date – Full day snackbar` [06b] · `2 Date – Slots loading` [06c] · `2 Date – Time selected` [07]
4. `03 Book / 3 Applicant – Empty`, `– Errors` [08], `– Autofill sheet` [09], `– Filled` [10]
5. `03 Book / 4 Review – Consent error` [11] · `Payment sheet` [12] · `Paying` [13] · `Confirmed` [14] · `Confirmed – Reminder banner` [14b]
6. `04 Appointments` [15] · `– Swiped` [16] · `– Long-press menu` [17] · `– Cancel dialog` [18] · `– Cancelled + Undo` [19] · `– Past tab` [20]
7. `05 Appointment details` [35]
8. `06 Assistant – Intro` [21] · `– Typing` [22] · `– Answer` [23] · `– Why expanded` [24] · `– Proposed action` [25] · `– Voice` [26] · `– Privacy sheet` [27] · `– Report sheet` [28]
9. `07 Checklist` [29]
10. `08 Notifications` [30]
11. `09 Profile` [31] · `Profile – Dark` [32]

## 5. Prototype wiring (Smart Animate 150–300 ms)

Set **Prototype → Device: Android Large**, background #DFE6EE. Create **flow starting points** for the three required end-to-end flows plus the AI flow:

### Flow 1 — "Book & pay" (start: `02 Home`)
| From | Trigger | Action | Animation |
|---|---|---|---|
| Home FAB / "Schedule an appointment" | On tap | Navigate → Book 1 | Smart Animate, Custom bezier (0.2,0,0,1), **300 ms** (Push left) |
| Office row "DFA Iloilo" | On tap | Change to → selected variant | Smart Animate **150 ms** |
| Continue | On tap | Navigate → Book 2 | Push left 300 ms |
| Date strip | — | Overflow: **Horizontal scrolling** | — |
| Tile Dec 1 (Full) | On tap | Open overlay → snackbar (bottom, auto-close 3000 ms) | Dissolve 150 ms |
| Tile Dec 3 | On tap | Navigate → "Slots loading" → **After delay 550 ms** → "Time selected" | Smart Animate 250 ms |
| "Fill from my profile" | On tap | Open overlay → Autofill sheet (bottom) | Move in from bottom **300 ms** |
| Fill selected | On tap | Navigate → Applicant Filled | Smart Animate 250 ms |
| Continue (empty form) | On tap | Navigate → Applicant Errors | Instant (shows inline validation) |
| Pay ₱950 (no consent) | On tap | Navigate → Review Consent error | Smart Animate 150 ms |
| Pay ₱950 | On tap | Open overlay → Payment sheet | Move in from bottom 300 ms |
| Sheet drag handle | **On drag** | Close overlay | Move out 250 ms |
| Pay (sheet) | On tap | Change to Loading variant → **After delay 1400 ms** → Navigate Confirmed | Smart Animate 250 ms |
| Confirmed | **After delay 1400 ms** | Open overlay → Reminder banner (top) | Move in from top 300 ms |

### Flow 2 — "Cancel" (start: `04 Appointments`)
| From | Trigger | Action | Animation |
|---|---|---|---|
| Jose's card | **On drag** (left) | Change to → Swipe = Open | Smart Animate 250 ms |
| Jose's card | **While pressing** → after **500 ms** (use *After delay* on a pressed variant) | Open overlay → Context menu (manual position) | Dissolve 150 ms |
| Red "Cancel" / menu "Cancel appointment" | On tap | Open overlay → Cancel dialog (center) | Dissolve 200 ms + scale |
| "Cancel appointment" | On tap | Navigate → Cancelled + Undo | Smart Animate 250 ms |
| Undo | On tap | Navigate → Appointments | Smart Animate 250 ms |

### Flow 3 — "Requirements via assistant" (start: `06 Assistant – Intro`)
| From | Trigger | Action | Animation |
|---|---|---|---|
| Suggestion chip "What do I need to renew…" | On tap | Navigate → Typing → **After delay 800 ms** → Answer | Smart Animate 250 ms |
| "Why this answer?" | On tap | Change to → Why expanded | Smart Animate 200 ms |
| Mic | On tap | Open overlay → Voice sheet | Move in from bottom 300 ms |
| Save as checklist | On tap | Navigate → Checklist | Push left 300 ms |
| Checklist item | On tap | Change to → checked | Smart Animate 150 ms |

### Flow 4 — "AI slot proposal & privacy" (start: Assistant – Answer)
Proposed-action "Review booking" → Book 2 (pre-selected) · Shield icon → Privacy sheet · "Save chat history" switch → On tap: change to Off (Smart Animate 150 ms).

Global: every tab in the navigation bar → **Navigate → tab frame, Dissolve 200 ms**. Every back arrow → **Back**. Scroll containers: set **Vertical scrolling** with the top app bar and nav bar **Fixed** (Fix position when scrolling).

Pressed states: on every Button/Card instance add **While pressing → Change to Pressed** (Smart Animate 100–150 ms).

## 6. Accessibility checks in Figma

- Run the **Stark** or **Contrast** plugin on Light and Dark pages. Target 0 failures; the coded version measured 0.
- Check every hit area is ≥ 48 px with the Spacing variable `touch`.
- Add the focus-ring style (3 px, focus colour, 2 px offset) as a variant on Button and Text field.

## 7. Publish (Deliverable 2)

1. Prototype tab → set flow starting points and **flow descriptions** (shown in play mode).
2. Share → **Anyone with the link → can view**, and enable "Show prototype settings".
3. Copy the **prototype** link (Present → Share prototype), not the design-file link.
4. Paste it in `final/data/figma-link.js` (`window.FIGMA_URL = '…'`) and run `final/build-pdfs.ps1` so it appears in the deck.
5. Test on a phone with the **Figma mobile app (Mirror)** before the defense.
