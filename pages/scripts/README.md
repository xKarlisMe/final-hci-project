# final-hci-project

<!-- Project overview for the DFA passport appointment prototype. Records setup, screen routes, design references, and Phase 1 QA. -->
## DFA Passport Appointment System — Phase 1

Open index.html directly in a browser, or use VS Code Live Server. No installation, CDN or build step is required. All imagery, fonts and styles load locally.

The screens are static HTML/CSS with local JavaScript for browser-side required-field reminders, placeholder examples, location dropdown choices, and appointment-date selection. No installation, CDN or build step is required. Booking and payment are simulated; no information is sent to DFA.

## Design source

Figma HCI Group Project: Ii4q5GPJ5WO9i1HoOm2RpP. Every HTML screen records its source frame as data-figma-node. Page 3 is the source of truth. The connected four-step individual flow (162:129 → 164:129 → 164:413 → 165:129) supersedes older standalone eight-step form frames. Group forms remain separate. Page 2 supplies controls, Page 4 supplies focus color #9A3412, and Page 5 supplies tablet/laptop layout guidance.

## Screens

Homepage; booking gateway; terms and privacy; individual appointment schedule; individual applicant/family; individual application/contact; individual review/payment; group appointment schedule with location and date selection; group personal, family, application, residential/work contact, group contact, review and final consent; three merchant states each for individual and group (wallet, bank and QR); individual and group confirmation; appointment lookup; individual and group details; cancellation confirmation for each; cancellation result; requirements; advisories.

The group applicant manager initially shows two applicants, as in Figma. Add/remove behavior, server-side booking, fee calculation, and payment processing are not implemented. The lookup and cancellation screens remain prototype presentations.

Original Figma seal, icons, QR and building illustration are local in assets. Fonts are local Inter/Roboto variable TTF files from the Google Fonts repository; licenses are in assets/fonts. Reference screenshots are comparison material and are never used as screen backgrounds.

The cancellation dialog is represented as a standalone static page. No live booking, payment or cancellation occurs.


## Phase 1 checks and known differences

The original 34 screens were rendered in installed Chrome. Layout widths checked: 1440, 1280, 768, 390 and 320 CSS pixels. Screenshots and machine-readable results are in `.qa/`. Flow pages are grouped under `pages/homepage/`, `pages/individual/`, `pages/group/`, and `pages/other/`; shared CSS, images, icons and fonts remain under their existing root folders.

Remaining prototype limitations: native select and birthdate option menus vary by browser; the birthdate picker uses native month/day/year controls inside a details disclosure. The calendar shows the current month and the next two; past days, weekends and fixed Philippine holidays are closed, and the fully booked days are sample data. Cancellation is a standalone static presentation rather than a live overlay. Page 5 breakpoint layouts adapt the current Page 3 content; they do not replace that content with the older wording shown in some breakpoint studies. Advisory article details and requirement-category detail pages are outside the connected booking/management flow and are not implemented.

Required controls display a reminder when left blank or when a user tries to continue. Mobile number fields need 11 digits starting with 09, office telephones accept 7 to 15 digits, email fields use browser email validation, and name fields accept letters and common name punctuation. Sample values are shown as placeholders rather than prefilled answers.

## Mobile platform layer (Material Design 3)

Phones and tablets (up to 1023px) follow Android Material Design 3. The layer is additive: `css/mobile.css` and `pages/scripts/mobile.js` load after the original styles on every screen, and `common.js` form handling is unchanged.

- **Navigation:** the navy header becomes a pinned top app bar with a menu button and a light/dark switch. The menu opens a modal navigation drawer that lists every destination, Terms & Privacy, and the current booking's steps. Swipe it closed, or swipe in from the left edge to open it. Top-level screens get a five-item navigation bar that hides while you scroll down. Home has an extended "Book appointment" FAB. Booking steps hide the navigation bar and pin Back/Continue to the bottom of the screen.
- **Sheets:** on phones, the calendar and date-of-birth pickers, the cancellation dialogs, the payment reminder and the long-press menus open as modal bottom sheets. Drag a sheet down or tap the scrim to close it.
- **Touch:** controls get ripples, a pressed state and a loading spinner on Continue. You can swipe left or right between payment channels, and swipe or mouse-drag the home service cards. Press and hold (or right-click) an appointment code or a group applicant heading to open a context menu.
- **Tokens:** M3 colour roles, a type scale, an 8pt spacing grid, 4/8-column layouts, 48dp touch targets and 150–300ms motion. All motion respects reduced-motion settings.
- **Themes:** light, dark, or automatic (follows the device). The choice is saved per browser. `css/theme-dark.css` is generated from `styles.css` by `python tools/generate-dark-theme.py`; run the script again after changing colours in `styles.css`. Hand-tuned dark styles live in `mobile.css`.
- **Touch-target check:** add `m3-audit=1` to a screen's query string. Controls smaller than 44×44 get a dashed red outline, and the list is stored in `<html data-m3-audit>`.

## AI assistant (Track A)

`pages/scripts/assistant.js` and `css/assistant.css` add an AI assistant to every screen except the cancellation dialogs. Open it with the sparkle button in the top bar, or from the menu drawer.

- **Conversation:** type or speak. Language understanding is rule-based and runs in the browser: weighted keywords, typo tolerance, and English plus common Filipino phrasing. It also picks out numbers, dates, appointment codes and fee options from what you type. No text is sent to a server. Voice uses the browser's speech recognition (some browsers process audio online), so the assistant asks before the first use.
- **Contextual cards:** "AI suggestion" cards appear under the page title, for example:
  - the earliest available date
  - required fields left (updates as you type)
  - room for more applicants
  - an estimated total before payment
  - continuing a saved draft
  - keeping your appointment code safe
- **Tasks:** picking a date and time, adding or removing applicants, filling in the look-up form, changing the theme, and deleting a draft are each shown as a plan first and run only after you confirm. The Tasks tab lists every task step by step, and you can stop or undo where possible. The assistant never accepts the terms, pays, submits a form or cancels an appointment for you.
- **Generated answers:** replies can include lists, checklists, fee breakdowns, date chips, missing-field links, step plans and task cards. They use the same design system components.
- **Fairness:**
  - Suggestions use only the screen, the calendar and booking progress, never personal characteristics.
  - Requests to rank people by a personal trait are declined.
  - All open dates are always listed, not just one.
- **Transparency:**
  - Everything the assistant produces carries an "AI" badge, uses a violet colour, and has a "Why this answer?" or "Why am I seeing this?" note.
  - A status line shows Ready, Listening, Thinking, Writing, Running, Done or Error.
- **Privacy tab:**
  - Each feature can be switched on or off: suggestions, form checks, use of typed details (off by default), voice, read aloud (on-device voices only), and history.
  - History is kept for this tab only, with emails, numbers and codes masked.
  - You can delete the history and reset the settings.

## Developer/testing mode

Testing mode runs on the same pages and code as the normal site, so it always includes the latest changes. It works only on local addresses (`localhost`, `127.0.0.1`, `*.test` or `file://`). Turn it on by adding `?dfa-testing=1` to any page, for example `http://localhost/HCI-New%20Update/index.html?dfa-testing=1`. It stays on for that browser tab until you press **Exit testing mode** or open a page with `?dfa-testing=0`.

- Required-field, dropdown, step-order and Terms consent checks are skipped, so you can open any stage. The amber banner on each page has a "Jump to any page" list.
- Bookings are saved as TEST RECORDS and labelled as such in View Appointment. Payments are simulated.
- On phones and tablets, the menu drawer links every booking step instead of showing later steps as locked.
- The AI assistant works as usual. When it lists missing fields, it notes that testing mode lets you continue without them.
- Without the flag, regular users get the normal checks.

## Open screens

- [Index](index.html)
- [Homepage](pages/homepage/index.html)
- [Homepage booking gateway](pages/homepage/book-appointment.html)
- [Individual appointment screens](pages/individual/)
- [Group appointment screens](pages/group/)
- [Other task flows](pages/other/)

Flow-specific pages and scripts are organized under `pages/`.
