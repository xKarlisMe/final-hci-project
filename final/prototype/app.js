/* DFA Passport Appointment — Final mobile prototype logic.
   Screens, router, gestures (tap, swipe, drag, long-press), AI assistant (Track A),
   state persistence. All data is simulated and stays on this device. */
'use strict';

/* ------------------------------------------------------------------ helpers */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const hash = s => { let h = 7; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h); };
const peso = n => '₱' + n.toLocaleString('en-PH');
const wait = ms => new Promise(r => setTimeout(r, ms));
const reduced = () => document.documentElement.dataset.motion === 'reduced';

const ICONS = {
  home: 'M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z',
  event: 'M19 4h-1V2h-2v2H8V2H6v2H5c-1.11 0-2 .9-2 2v14a2 2 0 0 0 2 2h14c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 16H5V9h14v11zM7 11h5v5H7z',
  person: 'M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z',
  add: 'M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z',
  back: 'M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z',
  close: 'M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z',
  check: 'M9 16.17 4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z',
  search: 'M15.5 14h-.79l-.28-.27A6.47 6.47 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z',
  mic: 'M12 14c1.66 0 2.99-1.34 2.99-3L15 5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm5.3-3c0 3-2.54 5.1-5.3 5.1S6.7 14 6.7 11H5c0 3.41 2.72 6.23 6 6.72V21h2v-3.28c3.28-.48 6-3.3 6-6.72h-1.7z',
  bell: 'M12 22c1.1 0 2-.9 2-2h-4c0 1.1.89 2 2 2zm6-6v-5c0-3.07-1.64-5.64-4.5-6.32V4c0-.83-.67-1.5-1.5-1.5s-1.5.67-1.5 1.5v.68C7.63 5.36 6 7.92 6 11v5l-2 2v1h16v-1l-2-2z',
  info: 'M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z',
  shield: 'M12 1 3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4zm-2 16-4-4 1.41-1.41L10 14.17l6.59-6.59L18 9l-8 8z',
  more: 'M12 8c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm0 2c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0 6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z',
  place: 'M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5a2.5 2.5 0 0 1 0-5 2.5 2.5 0 0 1 0 5z',
  clock: 'M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zM12 20c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8zm.5-13H11v6l5.25 3.15.75-1.23-4.5-2.67z',
  doc: 'M14 2H6c-1.1 0-1.99.9-1.99 2L4 20c0 1.1.89 2 1.99 2H18c1.1 0 2-.9 2-2V8l-6-6zm2 16H8v-2h8v2zm0-4H8v-2h8v2zm-3-5V3.5L18.5 9H13z',
  campaign: 'M18 11v2h4v-2h-4zm-2 6.61c.96.71 2.21 1.65 3.2 2.39.4-.53.8-1.07 1.2-1.6-.99-.74-2.24-1.68-3.2-2.4-.4.54-.8 1.08-1.2 1.61zM20.4 5.6c-.4-.53-.8-1.07-1.2-1.6-.99.74-2.24 1.68-3.2 2.4.4.53.8 1.07 1.2 1.6.96-.72 2.21-1.65 3.2-2.4zM4 9c-1.1 0-2 .9-2 2v2c0 1.1.9 2 2 2h1v4h2v-4h1l5 3V6L8 9H4zm11.5 3c0-1.33-.58-2.53-1.5-3.35v6.69c.92-.81 1.5-2.01 1.5-3.34z',
  ai: 'M19 9l1.25-2.75L23 5l-2.75-1.25L19 1l-1.25 2.75L15 5l2.75 1.25L19 9zm-7.5.5L9 4 6.5 9.5 1 12l5.5 2.5L9 20l2.5-5.5L17 12l-5.5-2.5zM19 15l-1.25 2.75L15 19l2.75 1.25L19 23l1.25-2.75L23 19l-2.75-1.25L19 15z',
  up: 'M1 21h4V9H1v12zm22-11c0-1.1-.9-2-2-2h-6.31l.95-4.57.03-.32c0-.41-.17-.79-.44-1.06L14.17 1 7.59 7.59C7.22 7.95 7 8.45 7 9v10c0 1.1.9 2 2 2h9c.83 0 1.54-.5 1.84-1.22l3.02-7.05c.09-.23.14-.47.14-.73v-2z',
  down: 'M15 3H6c-.83 0-1.54.5-1.84 1.22l-3.02 7.05c-.09.23-.14.47-.14.73v2c0 1.1.9 2 2 2h6.31l-.95 4.57-.03.32c0 .41.17.79.44 1.06L9.83 23l6.59-6.59c.36-.36.58-.86.58-1.41V5c0-1.1-.9-2-2-2zm4 0v12h4V3h-4z',
  delete: 'M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z',
  send: 'M2.01 21 23 12 2.01 3 2 10l15 2-15 2z',
  chev: 'M10 6 8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z',
  wallet: 'M21 18v1c0 1.1-.9 2-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14c1.1 0 2 .9 2 2v1h-9a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h9zm-9-2h10V8H12v8zm4-2.5c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5z',
  bank: 'M4 10v7h3v-7H4zm6 0v7h3v-7h-3zM2 22h19v-3H2v3zm14-12v7h3v-7h-3zm-4.5-9L2 6v2h19V6l-9.5-5z',
  qr: 'M3 11h8V3H3v8zm2-6h4v4H5V5zM3 21h8v-8H3v8zm2-6h4v4H5v-4zm8-12v8h8V3h-8zm6 6h-4V5h4v4zm0 10h2v2h-2zm-6-6h2v2h-2zm2 2h2v2h-2zm-2 2h2v2h-2zm2 2h2v2h-2zm2-2h2v2h-2zm0-4h2v2h-2zm2 2h2v2h-2z',
  share: 'M18 16.08c-.76 0-1.44.3-1.96.77L8.91 12.7c.05-.23.09-.46.09-.7s-.04-.47-.09-.7l7.05-4.11c.54.5 1.25.81 2.04.81 1.66 0 3-1.34 3-3s-1.34-3-3-3-3 1.34-3 3c0 .24.04.47.09.7L8.04 9.81C7.5 9.31 6.79 9 6 9c-1.66 0-3 1.34-3 3s1.34 3 3 3c.79 0 1.5-.31 2.04-.81l7.12 4.16c-.05.21-.08.43-.08.65 0 1.61 1.31 2.92 2.92 2.92s2.92-1.31 2.92-2.92-1.31-2.92-2.92-2.92z',
  eye: 'M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5c-1.73-4.39-6-7.5-11-7.5zM12 17c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5zm0-8c-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3-1.34-3-3-3z',
  checklist: 'M22 7h-9v2h9V7zm0 8h-9v2h9v-2zM5.54 11 2 7.46l1.41-1.41 2.12 2.12 4.24-4.24 1.41 1.41L5.54 11zm0 8L2 15.46l1.41-1.41 2.12 2.12 4.24-4.24 1.41 1.41L5.54 19z',
  group: 'M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5c-1.66 0-3 1.34-3 3s1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5C6.34 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z',
  error: 'M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z',
  ok: 'M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z',
  tune: 'M3 17v2h6v-2H3zM3 5v2h10V5H3zm10 16v-2h8v-2h-8v-2h-2v6h2zM7 9v2H3v2h4v2h2V9H7zm14 4v-2H11v2h10zm-6-4h2V7h4V5h-4V3h-2v6z',
  download: 'M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z',
  history: 'M13 3a9 9 0 0 0-9 9H1l3.89 3.89.07.14L9 12H6c0-3.87 3.13-7 7-7s7 3.13 7 7-3.13 7-7 7c-1.93 0-3.68-.79-4.94-2.06l-1.42 1.42A8.954 8.954 0 0 0 13 21a9 9 0 0 0 0-18zm-1 5v5l4.28 2.54.72-1.21-3.5-2.08V8H12z',
  text: 'M9 4v3h5v12h3V7h5V4H9zm-6 8h3v7h3v-7h3V9H3v3z',
  phone: 'M6.62 10.79c1.44 2.83 3.76 5.14 6.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.39 0-17-7.61-17-17 0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02l-2.2 2.2z',
  stop: 'M6 6h12v12H6z',
  refresh: 'M17.65 6.35A7.958 7.958 0 0 0 12 4c-4.42 0-7.99 3.58-7.99 8s3.57 8 7.99 8c3.73 0 6.84-2.55 7.73-6h-2.08A5.99 5.99 0 0 1 12 18c-3.31 0-6-2.69-6-6s2.69-6 6-6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35z',
  moon: 'M12 3a9 9 0 1 0 9 9c0-.46-.04-.92-.1-1.36a5.389 5.389 0 0 1-4.4 2.26 5.403 5.403 0 0 1-3.14-9.8c-.44-.06-.9-.1-1.36-.1z',
  swipe: 'M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z',
  touch: 'M9 11.24V7.5a2.5 2.5 0 0 1 5 0v3.74c1.21-.81 2-2.18 2-3.74C16 5.01 13.99 3 11.5 3S7 5.01 7 7.5c0 1.56.79 2.93 2 3.74zm9.84 4.63-4.54-2.26c-.17-.07-.35-.11-.54-.11H13v-6c0-.83-.67-1.5-1.5-1.5S10 6.67 10 7.5v10.74l-3.43-.72c-.08-.01-.15-.03-.24-.03-.31 0-.59.13-.79.33l-.79.8 4.94 4.94c.27.27.65.44 1.06.44h6.79c.75 0 1.33-.55 1.44-1.28l.75-5.27c.01-.07.02-.14.02-.2 0-.62-.38-1.16-.91-1.38z',
};
const ic = (n, cls = 'ic') => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[n]}"/></svg>`;

/* ------------------------------------------------------------- domain data */
const TODAY = new Date(2026, 10, 25); // fixed prototype "today" so every test session sees the same calendar
const parseISO = iso => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d); };
const toISO = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const fmtDay = iso => parseISO(iso).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
const fmtLong = iso => parseISO(iso).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });

const SITES = [
  { id: 'iloilo', name: 'DFA Iloilo', place: 'Robinsons Place Iloilo, Iloilo City', region: 'Visayas' },
  { id: 'bacolod', name: 'DFA Bacolod', place: 'Robinsons Place Bacolod, Bacolod City', region: 'Visayas' },
  { id: 'cebu', name: 'DFA Cebu', place: 'Pacific Mall, Mandaue City', region: 'Visayas' },
  { id: 'aseana', name: 'DFA Manila (Aseana)', place: 'Aseana Business Park, Parañaque City', region: 'Metro Manila' },
  { id: 'ncreast', name: 'DFA NCR East', place: 'SM Megamall, Mandaluyong City', region: 'Metro Manila' },
  { id: 'pampanga', name: 'DFA Pampanga', place: 'SM City Pampanga, San Fernando', region: 'Luzon' },
  { id: 'davao', name: 'DFA Davao', place: 'SM City Davao, Davao City', region: 'Mindanao' },
  { id: 'cdo', name: 'DFA Cagayan de Oro', place: 'SM CDO Downtown Premier', region: 'Mindanao' },
];
const site = id => SITES.find(s => s.id === id) || { name: '—', place: '' };
const REGIONS = ['All', 'Metro Manila', 'Luzon', 'Visayas', 'Mindanao'];
const CLOSED = ['2026-12-08', '2026-12-24', '2026-12-25', '2026-12-30', '2026-12-31', '2027-01-01'];
const FORCED_FULL = { iloilo: ['2026-12-01', '2026-12-02', '2026-12-15'] };
const TIMES = ['8:00 AM', '9:00 AM', '10:00 AM', '11:00 AM', '1:00 PM', '2:00 PM', '3:00 PM'];
const FEE = 950;

function bookableDays() {
  const out = []; const d = new Date(2026, 11, 1);
  while (d <= new Date(2027, 0, 22)) { if (d.getDay() % 6) out.push(toISO(d)); d.setDate(d.getDate() + 1); }
  return out;
}
function dayStatus(siteId, iso) {
  if (CLOSED.includes(iso)) return 'closed';
  if ((FORCED_FULL[siteId] || []).includes(iso)) return 'full';
  if (siteId !== 'iloilo' && hash(siteId + iso) % 4 === 0) return 'full';
  return 'open';
}
function slotsFor(siteId, iso) { return TIMES.map((t, i) => ({ t, taken: i > 0 && hash(siteId + iso + t) % 3 === 0 })); }
function earliest(siteId) { const iso = bookableDays().find(d => dayStatus(siteId, d) === 'open'); return { iso, time: slotsFor(siteId, iso).find(s => !s.taken).t }; }

/* Requirements content — prototype copy of the midterm "List of Requirements" screen. */
const KB = {
  renewal: { title: 'Passport renewal (adult)', items: ['Confirmed online appointment (reference code)', 'Personal appearance of the applicant', 'Accomplished passport application form', 'Current passport (original)', 'Photocopy of the passport data page', 'If your name or civil status changed: PSA marriage certificate or court order (original + photocopy)'] },
  new: { title: 'First-time passport (adult)', items: ['Confirmed online appointment (reference code)', 'Personal appearance of the applicant', 'Accomplished passport application form', 'PSA birth certificate (original + photocopy)', 'Valid government-issued ID (original + photocopy)', 'Supporting documents if your ID is not enough to prove identity'] },
  minor: { title: 'Passport for a minor (below 18)', items: ['Confirmed group appointment booked by a parent', 'Personal appearance of the minor and a parent', 'Accomplished passport application form', 'PSA birth certificate of the minor', 'Valid ID of the accompanying parent', 'PSA marriage certificate of the parents (if applicable)', 'DSWD travel clearance if the minor travels without a parent'] },
  lost: { title: 'Replacement for a lost passport', items: ['Confirmed online appointment (reference code)', 'Personal appearance of the applicant', 'Accomplished passport application form', 'Notarized affidavit of loss', 'PSA birth certificate (original + photocopy)', 'Valid government-issued ID (original + photocopy)', 'Police report if the passport was stolen'] },
};

/* ------------------------------------------------------------------- state */
const STORE = 'dfa-final-proto-v1';
const defaults = () => ({
  onboarded: false, theme: 'light', scale: 1, reduceMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
  ai: { enabled: true, predictive: true, history: true, voice: true, personalize: false },
  profile: { first: 'Maria Clara', last: 'Santos', birth: '1994-03-18', email: 'maria.santos@example.com', mobile: '09171234567', passportEnd: '4821', passportExp: '2027-04-18' },
  appts: [
    { id: 'a1', ref: 'OCA-7Q2K-1194', site: 'iloilo', date: '2026-12-09', time: '9:00 AM', type: 'Individual', count: 1, applicant: 'Jose Santos', purpose: 'New passport', status: 'upcoming', pay: 'E-wallet' },
    { id: 'a0', ref: 'OCA-3M8D-0420', site: 'iloilo', date: '2021-06-14', time: '10:00 AM', type: 'Individual', count: 1, applicant: 'Maria Clara Santos', purpose: 'New passport', status: 'completed', pay: 'Online banking' },
  ],
  notifs: [
    { id: 'n1', kind: 'event', title: 'Appointment in 2 weeks', body: 'Jose Santos · DFA Iloilo · Wed, Dec 9, 9:00 AM', go: 'appt:a1', read: false },
    { id: 'n2', kind: 'ai', title: 'Suggestion: renew your passport', body: 'Your passport ending 4821 expires Apr 18, 2027.', go: 'home', read: false },
    { id: 'n3', kind: 'campaign', title: 'Holiday closures', body: 'Consular offices are closed Dec 8, 24, 25, 30, 31 and Jan 1.', go: 'home', read: true },
  ],
  chat: [], checklist: null, suggestDismissed: false, hintSeen: false, apptTab: 'upcoming', draft: null,
});
let S = load();
function load() { try { const s = JSON.parse(localStorage.getItem(STORE)); if (s && s.profile) return Object.assign(defaults(), s); } catch (e) { /* first run */ } return defaults(); }
function save() { const copy = { ...S }; if (!S.ai.history) copy.chat = []; localStorage.setItem(STORE, JSON.stringify(copy)); }
function emit(name, detail) { document.dispatchEvent(new CustomEvent('proto:' + name, { detail })); }

function applyPrefs() {
  const root = document.documentElement;
  const dark = S.theme === 'dark' || (S.theme === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  root.dataset.theme = dark ? 'dark' : 'light';
  root.dataset.motion = S.reduceMotion ? 'reduced' : 'full';
  $('#device').style.setProperty('--scale', S.scale);
  $('meta[name="theme-color"]').content = dark ? '#0f1620' : '#f8fafd';
}

/* ------------------------------------------------------------------ router */
const viewport = () => $('#viewport');
let stack = [];
const cur = () => stack[stack.length - 1];
const R = {}; // route renderers

function show(route, anim) {
  const [name, arg] = route.split(':');
  const r = R[name](arg);
  const old = $$('.screen', viewport()).pop();
  const el = document.createElement('section');
  el.className = 'screen' + (r.tab ? ' has-nav' : '');
  el.setAttribute('aria-label', r.label || name);
  el.innerHTML = r.html;
  if (!anim && old) { // in-place refresh, keep scroll
    const st = $('.content', old)?.scrollTop || 0;
    old.replaceWith(el);
    const c = $('.content', el); if (c) c.scrollTop = st;
  } else {
    viewport().insertBefore(el, $('#navbar'));
    if (old) { old.classList.add('exit-' + anim); old.setAttribute('aria-hidden', 'true'); setTimeout(() => old.remove(), reduced() ? 0 : 260); }
    el.classList.add('enter-' + anim);
    setTimeout(() => el.classList.remove('enter-' + anim), 320);
    const h = $('h1', el); if (h && anim !== 'fade') { h.tabIndex = -1; h.focus({ preventScroll: true }); }
  }
  if (anim && Date.now() - snackAt > 400) $('#snackbar').classList.remove('show');
  renderNav(r.tab);
  bindScroll(el);
  r.after?.(el, !!anim);
}
function go(route) { stack.push(route); history.pushState({ n: stack.length }, ''); show(route, 'push'); }
function back() { if (stack.length > 1) history.back(); }
function tab(route) { stack = [route]; show(route, 'fade'); }
function refresh() { show(cur(), null); }
window.addEventListener('popstate', () => {
  if ($('#overlay').classList.contains('open')) { closeOverlay(); history.pushState({ n: stack.length }, ''); return; }
  if (stack.length > 1) { stack.pop(); show(cur(), 'pop'); }
});

function bindScroll(el) {
  const c = $('.content', el), bar = $('.topbar', el), fab = $('.fab', el);
  if (!c) return;
  let last = 0;
  c.addEventListener('scroll', () => {
    bar?.classList.toggle('scrolled', c.scrollTop > 4);
    if (fab) { fab.classList.toggle('collapsed', c.scrollTop > last && c.scrollTop > 40); last = c.scrollTop; }
  }, { passive: true });
}

const NAV = [['home', 'home', 'Home'], ['appts', 'event', 'Appointments'], ['assistant', 'ai', 'Assistant'], ['profile', 'person', 'Profile']];
function renderNav(active) {
  const nav = $('#navbar');
  nav.hidden = !active;
  if (!active) return;
  nav.innerHTML = NAV.map(([r, icon, label]) => `
    <button class="nav-item" data-tab="${r}" ${active === r ? 'aria-current="page"' : ''}>
      <span class="pill sl">${ic(icon)}${r === 'assistant' && S.ai.enabled ? '<span class="ai-dot" aria-hidden="true"></span>' : ''}</span>${label}
    </button>`).join('');
  $$('.nav-item', nav).forEach(b => b.classList.toggle('active', b.dataset.tab === active));
}

/* --------------------------------------------------------------- overlays */
let lastFocus = null, overlayClose = null, overlayTimer = null;
function openOverlay(inner, { onClose, kind = 'sheet' } = {}) {
  const o = $('#overlay');
  clearTimeout(overlayTimer); o.classList.remove('open');
  lastFocus = document.activeElement;
  overlayClose = onClose || null;
  o.innerHTML = `<div class="scrim ${kind === 'menu' ? 'clear' : ''}" data-act="closeOverlay"></div>${inner}`;
  o.style.pointerEvents = 'auto';
  requestAnimationFrame(() => requestAnimationFrame(() => o.classList.add('open')));
  setTimeout(() => $('[autofocus], .sheet button, .dialog button, .menu button, .sheet input', o)?.focus(), 60);
  const sheet = $('.sheet', o); if (sheet) bindSheetDrag(sheet);
}
function closeOverlay() {
  const o = $('#overlay');
  if (!o.classList.contains('open')) return;
  o.classList.remove('open');
  overlayTimer = setTimeout(() => { o.innerHTML = ''; o.style.pointerEvents = 'none'; }, reduced() ? 0 : 280);
  const cb = overlayClose; overlayClose = null; cb?.();
  lastFocus?.focus?.({ preventScroll: true });
}
const sheet = (title, body, foot = '', extra = '') => `
  <div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}" ${extra}>
    <div class="handle" aria-hidden="true"></div>
    <div class="sheet-h"><h2 class="title-l grow">${title}</h2></div>
    <div class="sheet-body">${body}</div>
    ${foot ? `<div class="sheet-foot">${foot}</div>` : ''}
  </div>`;
const dialog = (icon, title, body, actions) => `
  <div class="dialog" role="alertdialog" aria-modal="true" aria-labelledby="dlg-t">
    ${icon ? `<div class="d-icon">${ic(icon)}</div>` : ''}<h2 id="dlg-t">${title}</h2>
    <div class="body-m muted">${body}</div><div class="d-actions">${actions}</div>
  </div>`;
function openMenu(items, x, y) {
  const vr = viewport().getBoundingClientRect();
  const left = Math.min(Math.max(8, x - vr.left), vr.width - 216);
  const top = Math.min(y - vr.top, vr.height - (items.length * 48 + 120));
  openOverlay(`<div class="menu" role="menu" style="left:${left}px;top:${top}px">${items.map(i =>
    `<button role="menuitem" class="sl ${i.danger ? 'danger' : ''}" data-act="${i.act}" data-id="${i.id || ''}">${ic(i.icon)}${i.label}</button>`).join('')}</div>`, { kind: 'menu' });
}

let snackTimer, snackAt = 0;
function snack(msg, action, fn) {
  const s = $('#snackbar');
  s.classList.toggle('no-nav', $('#navbar').hidden);
  s.style.bottom = $$('.screen', viewport()).pop()?.querySelector('.composer') ? '156px' : '';
  s.innerHTML = `<span class="msg">${msg}</span>${action ? `<button id="snack-act">${action}</button>` : ''}`;
  s.classList.add('show'); snackAt = Date.now();
  if (action) $('#snack-act').onclick = () => { s.classList.remove('show'); fn(); };
  clearTimeout(snackTimer); snackTimer = setTimeout(() => s.classList.remove('show'), action ? 6000 : 3500);
}
function banner(title, body) {
  const b = $('#banner');
  b.innerHTML = `<img src="assets/seal.png" alt=""><div class="grow"><div class="title-s">${title}</div><div class="body-s muted">${body}</div></div>`;
  b.classList.add('show'); vibrate(15);
  setTimeout(() => b.classList.remove('show'), 4200);
}
const vibrate = ms => { try { navigator.vibrate?.(ms); } catch (e) { /* unsupported */ } };

/* ------------------------------------------------------- shared fragments */
const topbar = (title, { backBtn = true, close = false, actions = '' } = {}) => `
  <header class="topbar">
    ${backBtn ? `<button class="icon-btn sl" ${close ? 'data-act="exitBooking"' : 'data-back'} aria-label="${close ? 'Close booking' : 'Back'}">${ic(close ? 'close' : 'back')}</button>` : ''}
    <h1 ${backBtn ? '' : 'style="padding-left:12px"'}>${title}</h1>${actions}
  </header>`;
const aiBadge = (txt = 'AI') => `<span class="ai-badge">${ic('ai')}${txt}</span>`;
const unread = () => S.notifs.filter(n => !n.read).length;
const bellBtn = () => `<button class="icon-btn sl" data-go="notifs" aria-label="Notifications, ${unread()} unread">${ic('bell')}${unread() ? `<span class="badge-dot">${unread()}</span>` : ''}</button>`;
function apptBody(a) {
  const d = parseISO(a.date);
  return `<div class="appt ${a.status === 'cancelled' ? 'cancelled' : ''}">
    <div class="date-tile" aria-hidden="true"><div class="m">${d.toLocaleDateString('en-US', { month: 'short' })}</div><div class="d">${d.getDate()}</div></div>
    <div class="grow">
      <div class="title-m">${esc(site(a.site).name)}</div>
      <div class="body-m muted">${fmtDay(a.date)} · ${a.time}</div>
      <div class="body-m muted">${esc(a.applicant)}${a.count > 1 ? ` +${a.count - 1}` : ''} · ${a.purpose}</div>
      ${a.status === 'cancelled' ? '<span class="tag err" style="margin-top:6px">Cancelled</span>' : a.status === 'completed' ? '<span class="tag" style="margin-top:6px">Completed</span>' : '<span class="tag ok" style="margin-top:6px">Confirmed · Paid</span>'}
    </div>
  </div>`;
}
function qrSvg(seed) {
  let h = hash(seed), cells = '';
  for (let y = 0; y < 21; y++) for (let x = 0; x < 21; x++) {
    const inF = (x < 7 && y < 7) || (x > 13 && y < 7) || (x < 7 && y > 13);
    if (inF) { const fx = x > 13 ? x - 14 : x, fy = y > 13 ? y - 14 : y; if (fx === 0 || fx === 6 || fy === 0 || fy === 6 || (fx > 1 && fx < 5 && fy > 1 && fy < 5)) cells += `<rect x="${x}" y="${y}" width="1" height="1"/>`; continue; }
    h = (h * 1103515245 + 12345) & 0x7fffffff; if ((h >> 8) % 2) cells += `<rect x="${x}" y="${y}" width="1" height="1"/>`;
  }
  return `<svg class="qr" viewBox="-1 -1 23 23" role="img" aria-label="Check-in code for ${seed}" shape-rendering="crispEdges"><rect x="-1" y="-1" width="23" height="23" fill="#fff"/><g fill="#0b1b2e">${cells}</g></svg>`;
}

/* ================================================================ SCREENS */

/* ---------- Onboarding (swipe carousel) ---------- */
R.onboarding = () => ({
  label: 'Welcome',
  html: `
  <div class="row" style="justify-content:flex-end;padding:8px 8px 0"><button class="btn text" data-act="finishOnboarding">Skip</button></div>
  <div class="onb" id="onb" aria-roledescription="carousel">
    <div class="onb-page" aria-roledescription="slide" aria-label="1 of 3">
      <div class="onb-art"><img src="assets/seal.png" alt=""></div>
      <h1 class="headline">Passport appointments, in your pocket</h1>
      <p class="body-l muted">Book, pay for, and manage DFA passport appointments in a few taps — the same steps as the website, built for your phone.</p>
    </div>
    <div class="onb-page" aria-roledescription="slide" aria-label="2 of 3">
      <div class="onb-art">${ic('event')}</div>
      <h2 class="headline">Manage on the go</h2>
      <p class="body-l muted">Swipe an appointment left to cancel, press and hold for more options, and get a reminder the day before your visit.</p>
    </div>
    <div class="onb-page" aria-roledescription="slide" aria-label="3 of 3">
      <div class="onb-art ai">${ic('ai')}</div>
      <h2 class="headline">Meet the Passport Assistant</h2>
      <p class="body-l muted">Ask about requirements by typing or speaking. AI answers are always labelled ${aiBadge()}, explain why, and never book or pay without your OK.</p>
      <div class="list" style="margin-top:8px">
        <button class="switch-row sl" data-act="toggleAI" data-key="enabled" role="switch" aria-checked="${S.ai.enabled}">
          <span class="grow"><span class="title-m" style="display:block">Use the assistant</span><span class="body-m muted">You can change this anytime in Profile.</span></span>
          <span class="switch" aria-checked="${S.ai.enabled}"></span>
        </button>
      </div>
    </div>
  </div>
  <div class="dots" id="dots" aria-hidden="true"><i class="on"></i><i></i><i></i></div>
  <div style="padding:0 24px 24px;display:flex;flex-direction:column;gap:8px">
    <button class="btn filled block" id="onb-next" data-act="onbNext">Next</button>
    <p class="body-s muted" style="text-align:center">Student prototype for IT 114 — not an official DFA service.</p>
  </div>`,
  after(el) {
    const c = $('#onb', el);
    c.addEventListener('scroll', () => {
      const i = Math.round(c.scrollLeft / c.clientWidth);
      $$('#dots i', el).forEach((d, k) => d.classList.toggle('on', k === i));
      $('#onb-next', el).textContent = i === 2 ? 'Get started' : 'Next';
    }, { passive: true });
  },
});

/* ---------- Home (core feature hub) ---------- */
R.home = () => {
  const next = S.appts.filter(a => a.status === 'upcoming').sort((a, b) => a.date.localeCompare(b.date))[0];
  const p = S.profile;
  const showSuggest = S.ai.enabled && S.ai.predictive && !S.suggestDismissed && !S.appts.some(a => a.status === 'upcoming' && a.applicant.startsWith(p.first) && a.purpose === 'Renewal');
  const hr = new Date().getHours();
  return {
    tab: 'home', label: 'Home',
    html: `
    <header class="topbar">
      <div class="brand"><img src="assets/seal.png" alt="Department of Foreign Affairs seal"><div><div class="t1">Office of Consular Affairs</div><div class="t2">Passport Appointment</div></div></div>
      ${bellBtn()}
    </header>
    <div class="content">
      <h1 class="headline" style="margin:8px 0 16px">Good ${hr < 12 ? 'morning' : hr < 18 ? 'afternoon' : 'evening'}, ${esc(p.first.split(' ')[0])}</h1>
      ${next ? `
      <div class="section-h" style="margin-top:0"><h2>Next appointment</h2><button class="btn text" data-tab="appts">See all</button></div>
      <button class="card elevated sl press" style="width:100%;text-align:left" data-go="appt:${next.id}" aria-label="Next appointment: ${esc(site(next.site).name)}, ${fmtLong(next.date)}, ${next.time}">${apptBody(next)}</button>` : ''}
      ${showSuggest ? `
      <div class="ai-card" style="margin-top:16px" id="suggest">
        <div class="row" style="justify-content:space-between">${aiBadge('AI suggestion')}
          <button class="icon-btn sl" data-act="dismissSuggest" aria-label="Dismiss suggestion" style="margin:-12px -12px -12px 0;color:inherit">${ic('close')}</button></div>
        <h3 class="title-m" style="margin-top:8px">Your passport expires in under 5 months</h3>
        <p class="body-m muted" style="margin-top:4px">Passport ending ${p.passportEnd} expires ${fmtLong(p.passportExp)}. Many countries require 6 months' validity. The earliest renewal slot at DFA Iloilo is ${fmtDay(earliest('iloilo').iso)}.</p>
        <div class="row" style="margin-top:12px;flex-wrap:wrap">
          <button class="btn filled" data-act="startRenewal">Start renewal</button>
          <button class="btn text" data-act="whySuggest">${ic('eye')}Why this?</button>
        </div>
      </div>` : ''}
      <div class="section-h"><h2>Services</h2></div>
      <div class="qa-grid">
        <button class="qa sl press" data-act="startBooking"><span class="ic-wrap">${ic('event')}</span><span class="title-s">Schedule an appointment</span></button>
        <button class="qa sl press" data-tab="appts"><span class="ic-wrap">${ic('clock')}</span><span class="title-s">Manage appointments</span></button>
        <button class="qa sl press" data-go="checklist"><span class="ic-wrap">${ic('checklist')}</span><span class="title-s">My requirements checklist</span></button>
        <button class="qa sl press" data-tab="assistant"><span class="ic-wrap" style="background:var(--tertiary-container);color:var(--on-tertiary-container)">${ic('ai')}</span><span class="title-s">Ask the assistant</span></button>
      </div>
      <div class="section-h"><h2>Consular advisories</h2><span class="body-s muted">Swipe ›</span></div>
      <div class="hscroll" role="list">
        ${ADVISORIES.map((a, i) => `<button class="adv-card sl press" role="listitem" data-act="openAdvisory" data-id="${i}">
          <span class="tag ${a.tag === 'Important' ? 'warn' : ''}">${ic('campaign')}${a.tag}</span><span class="title-s">${a.title}</span><span class="body-s muted">${a.short}</span></button>`).join('')}
      </div>
    </div>
    <button class="fab sl" data-act="startBooking" aria-label="Book an appointment">${ic('add')}<span class="lbl">Book appointment</span></button>`,
  };
};
const ADVISORIES = [
  { tag: 'Important', title: 'Don\'t buy tickets yet', short: 'Wait until your passport is in your hands.', body: 'It is advisable NOT to purchase outbound travel tickets until your passport is actually in your possession. The DFA is not responsible for rebooking charges or losses from travel arranged before release.' },
  { tag: 'Safety', title: 'Beware of fixers', short: 'Booking is free. Pay only the passport fee.', body: 'Appointments are booked only through this app or the official website. Pay the passport fee only through the payment options shown at checkout. Report anyone offering paid "slots".' },
  { tag: 'Schedule', title: 'Holiday closures', short: 'Closed Dec 8, 24, 25, 30, 31 and Jan 1.', body: 'Consular offices are closed on Dec 8, 24, 25, 30, 31 and Jan 1. Those dates are marked "Closed" in the date picker.' },
];

/* ---------- Booking flow (4 steps) ---------- */
const STEP_NAMES = ['Office', 'Date & time', 'Applicant', 'Review & pay'];
const stepper = n => `<div class="step-label">STEP ${n} OF 4 · ${STEP_NAMES[n - 1].toUpperCase()}</div><div class="stepper" aria-hidden="true">${[1, 2, 3, 4].map(i => `<span class="${i <= n ? 'done' : ''}"></span>`).join('')}</div>`;
function newDraft(preset = {}) {
  return Object.assign({ mode: 'new', type: 'Individual', count: 2, site: null, date: null, time: null, first: '', last: '', birth: '', email: '', mobile: '', purpose: '', aiFilled: [], errors: {}, touched: {}, consent1: false, consent2: false, pay: 'E-wallet', region: 'All', q: '' }, preset);
}
R['book-site'] = () => {
  const d = S.draft;
  const list = SITES.filter(s => (d.region === 'All' || s.region === d.region) && (s.name + s.place).toLowerCase().includes(d.q.toLowerCase()));
  return {
    label: 'Choose office',
    html: `${topbar('Book appointment', { close: true })}${stepper(1)}
    <div class="content">
      <div class="seg" role="radiogroup" aria-label="Booking type" style="margin:8px 0 8px">
        <button role="radio" aria-checked="${d.type === 'Individual'}" class="${d.type === 'Individual' ? 'on' : ''}" data-act="setType" data-id="Individual">${d.type === 'Individual' ? ic('check') : ic('person')}Individual</button>
        <button role="radio" aria-checked="${d.type === 'Group'}" class="${d.type === 'Group' ? 'on' : ''}" data-act="setType" data-id="Group">${d.type === 'Group' ? ic('check') : ic('group')}Group</button>
      </div>
      ${d.type === 'Group' ? `<div class="card row" style="margin-bottom:8px"><span class="grow"><span class="title-s" style="display:block">Number of applicants</span><span class="body-s muted">2 to 10 · lead applicant must be 18+</span></span>
        <button class="icon-btn sl" data-act="count" data-id="-1" aria-label="Fewer applicants">−</button><output class="title-l" aria-live="polite" style="min-width:24px;text-align:center">${d.count}</output><button class="icon-btn sl" data-act="count" data-id="1" aria-label="More applicants">${ic('add')}</button></div>` : ''}
      <label class="search">${ic('search')}<span class="sr-only">Search offices</span><input id="site-q" type="search" placeholder="Search DFA offices" value="${esc(d.q)}" autocomplete="off"></label>
      <div class="chips" role="group" aria-label="Filter by region">${REGIONS.map(r => `<button class="chip ${d.region === r ? 'on' : ''}" aria-pressed="${d.region === r}" data-act="region" data-id="${r}">${d.region === r ? ic('check') : ''}${r}</button>`).join('')}</div>
      <div class="list" role="radiogroup" aria-label="DFA offices" style="margin-top:8px">
        ${list.length ? list.map(s => `<button class="li sl ${d.site === s.id ? 'selected' : ''}" role="radio" aria-checked="${d.site === s.id}" data-act="pickSite" data-id="${s.id}">
          <span class="lead">${ic('place')}</span><span class="txt"><span class="h" style="display:block">${s.name}</span><span class="s">${s.place}</span></span>
          ${d.site === s.id ? ic('ok') : ''}</button>`).join('') : `<div class="empty"><div class="em-ic">${ic('search')}</div><div class="title-m">No offices match</div><button class="btn text" data-act="clearSiteFilter">Clear search</button></div>`}
      </div>
    </div>
    <div class="action-bar"><button class="btn filled ${d.site ? '' : 'is-disabled'}" data-act="toDate" aria-disabled="${!d.site}">Continue</button></div>`,
    after(el) {
      const q = $('#site-q', el);
      q.addEventListener('input', () => { S.draft.q = q.value; refresh(); const n = $('#site-q'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); });
    },
  };
};
R['book-date'] = () => {
  const d = S.draft, s = site(d.site);
  const days = bookableDays();
  const resched = d.mode === 'reschedule';
  return {
    label: 'Choose date and time',
    html: `${topbar(resched ? 'Reschedule' : 'Book appointment', { close: !resched })}${resched ? '' : stepper(2)}
    <div class="content">
      <div class="card row" style="margin-top:8px"><span class="lead" style="width:40px;height:40px;border-radius:50%;display:grid;place-items:center;background:var(--secondary-container);color:var(--on-secondary-container)">${ic('place')}</span>
        <span class="grow"><span class="title-s" style="display:block">${s.name}</span><span class="body-s muted">${s.place}</span></span>${resched ? '' : '<button class="btn text" data-back>Change</button>'}</div>
      <div class="month-h"><h2 class="title-m">${d.date ? parseISO(d.date).toLocaleDateString('en-US', { month: 'long', year: 'numeric' }) : 'December 2026'}</h2><span class="body-s muted">Swipe for more dates ›</span></div>
      <div class="date-strip" id="strip" role="radiogroup" aria-label="Available dates">
        ${days.map(iso => {
          const st = dayStatus(d.site, iso), dt = parseISO(iso), sel = d.date === iso;
          return `<button class="day sl ${st !== 'open' ? 'full' : ''} ${sel ? 'sel' : ''}" role="radio" aria-checked="${sel}" ${st !== 'open' ? 'aria-disabled="true"' : ''} data-act="pickDate" data-id="${iso}" aria-label="${fmtLong(iso)}, ${st === 'open' ? 'available' : st}">
            <span class="dw">${dt.getDate() === 1 ? dt.toLocaleDateString('en-US', { month: 'short' }) : dt.toLocaleDateString('en-US', { weekday: 'short' })}</span><span class="dn">${dt.getDate()}</span><span class="av">${st === 'open' ? 'Open' : st === 'full' ? 'Full' : 'Closed'}</span></button>`;
        }).join('')}
      </div>
      <div class="section-h"><h2>${d.date ? 'Times on ' + fmtDay(d.date) : 'Choose a date to see times'}</h2></div>
      <div class="slots" id="slots" role="radiogroup" aria-label="Available times" aria-live="polite">
        ${d.date ? (d._loading ? TIMES.map(() => '<div class="skeleton"></div>').join('') : slotsFor(d.site, d.date).map(t => `<button class="slot sl ${d.time === t.t ? 'sel' : ''}" role="radio" aria-checked="${d.time === t.t}" ${t.taken ? 'disabled aria-label="' + t.t + ', taken"' : ''} data-act="pickTime" data-id="${t.t}">${t.t}</button>`).join('')) : ''}
      </div>
      ${d.date && !d._loading ? '<p class="body-s muted" style="margin-top:12px">Crossed-out times are already taken.</p>' : ''}
    </div>
    <div class="action-bar"><button class="btn filled ${d.date && d.time ? '' : 'is-disabled'}" data-act="${resched ? 'confirmReschedule' : 'toDetails'}" aria-disabled="${!(d.date && d.time)}">${resched ? 'Confirm new schedule' : 'Continue'}</button></div>`,
    after(el) {
      const strip = $('#strip', el), sel = $('.day.sel', el);
      if (sel) strip.scrollLeft = Math.max(0, sel.getBoundingClientRect().left - strip.getBoundingClientRect().left + strip.scrollLeft - 16 - 68);
    },
  };
};
const FIELDS = {
  first: { label: 'First name', type: 'text', ac: 'given-name', hint: 'As written on your PSA birth certificate' },
  last: { label: 'Last name', type: 'text', ac: 'family-name', hint: '' },
  birth: { label: 'Birthdate', type: 'date', ac: 'bday', hint: 'Lead applicant must be 18 or older' },
  email: { label: 'Email', type: 'email', ac: 'email', hint: 'We send your confirmation here', im: 'email' },
  mobile: { label: 'Mobile number', type: 'tel', ac: 'tel', hint: '11 digits, e.g. 09171234567', im: 'numeric' },
};
const ageOn = iso => { const b = parseISO(iso); let a = TODAY.getFullYear() - b.getFullYear(); if (TODAY < new Date(TODAY.getFullYear(), b.getMonth(), b.getDate())) a--; return a; };
const VALID = {
  first: v => !v.trim() ? 'Enter a first name' : /^[A-Za-zÀ-ÿñÑ .'-]+$/.test(v) ? '' : 'Use letters only',
  last: v => !v.trim() ? 'Enter a last name' : /^[A-Za-zÀ-ÿñÑ .'-]+$/.test(v) ? '' : 'Use letters only',
  birth: v => !v ? 'Enter a birthdate' : ageOn(v) > 120 || ageOn(v) < 0 ? 'Check the year' : ageOn(v) < 18 ? 'Must be 18 or older. Minors are booked through Group booking by a parent.' : '',
  email: v => !v.trim() ? 'Enter an email' : /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) ? '' : 'Enter a valid email, like name@example.com',
  mobile: v => !v.trim() ? 'Enter a mobile number' : /^09\d{9}$/.test(v.replace(/\s/g, '')) ? '' : 'Use 11 digits starting with 09',
  purpose: v => !v ? 'Choose a purpose' : '',
};
function fieldHTML(name) {
  const d = S.draft, f = FIELDS[name], err = d.errors[name], ok = d.touched[name] && !err && d[name];
  const ai = d.aiFilled.includes(name);
  return `<div class="field ${err ? 'invalid' : ok ? 'valid' : ''} ${ai ? 'ai-filled' : ''}" data-f="${name}">
    <label for="f-${name}">${f.label}</label>
    <input id="f-${name}" name="${name}" type="${f.type}" value="${esc(d[name])}" autocomplete="${f.ac}" ${f.im ? `inputmode="${f.im}"` : ''} ${name === 'birth' ? `max="${toISO(TODAY)}"` : ''} aria-invalid="${!!err}" aria-describedby="s-${name}" data-field="${name}">
    ${err ? `<svg class="fi" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS.error}"/></svg>` : ok ? `<svg class="fi" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS.ok}"/></svg>` : ''}
    <div class="support" id="s-${name}">${err ? ic('error', 'ic sm') + esc(err) : ai ? ic('ai', 'ic sm') + 'Filled by assistant from your profile — please check' : f.hint}</div>
  </div>`;
}
R['book-details'] = () => {
  const d = S.draft;
  return {
    label: 'Applicant details',
    html: `${topbar('Book appointment', { close: true })}${stepper(3)}
    <div class="content">
      <h2 class="title-l" style="margin:8px 0 4px">${d.type === 'Group' ? 'Lead applicant' : 'Applicant details'}</h2>
      <p class="body-m muted">${d.type === 'Group' ? `You'll add the other ${d.count - 1} applicant${d.count > 2 ? 's' : ''} at the office counter.` : 'Enter details exactly as they appear on your documents.'}</p>
      ${S.ai.enabled ? `<button class="btn ai block" style="margin-top:16px" data-act="aiAutofill">${ic('ai')}Fill from my profile</button>` : ''}
      <form id="details" novalidate>
        ${fieldHTML('first')}${fieldHTML('last')}${fieldHTML('birth')}${fieldHTML('email')}${fieldHTML('mobile')}
        <div class="field ${d.errors.purpose ? 'invalid' : ''} ${d.aiFilled.includes('purpose') ? 'ai-filled' : ''}" data-f="purpose">
          <label for="f-purpose">Purpose</label>
          <select id="f-purpose" data-field="purpose" aria-invalid="${!!d.errors.purpose}" aria-describedby="s-purpose">
            <option value="" ${!d.purpose ? 'selected' : ''} disabled>Choose…</option>
            ${['New passport', 'Renewal', 'Lost passport replacement'].map(p => `<option ${d.purpose === p ? 'selected' : ''}>${p}</option>`).join('')}
          </select>
          <svg class="fi" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10l5 5 5-5z"/></svg>
          <div class="support" id="s-purpose">${d.errors.purpose ? ic('error', 'ic sm') + d.errors.purpose : ''}</div>
        </div>
      </form>
    </div>
    <div class="action-bar"><button class="btn outlined" data-back>Back</button><button class="btn filled" data-act="toReview">Continue</button></div>`,
  };
};
R['book-review'] = () => {
  const d = S.draft, s = site(d.site), n = d.type === 'Group' ? d.count : 1;
  const consentErr = d.consentErr;
  return {
    label: 'Review and pay',
    html: `${topbar('Book appointment', { close: true })}${stepper(4)}
    <div class="content">
      <h2 class="title-l" style="margin:8px 0 12px">Review your booking</h2>
      <div class="card">
        <div class="row" style="justify-content:space-between"><h3 class="title-s">Appointment</h3><button class="btn text" data-act="editStep" data-id="book-date" aria-label="Edit appointment date and time">Edit</button></div>
        <div class="kv"><span class="k">Office</span><span class="v">${s.name}</span></div>
        <div class="kv"><span class="k">Date</span><span class="v">${fmtLong(d.date)}</span></div>
        <div class="kv"><span class="k">Time</span><span class="v">${d.time}</span></div>
        <div class="kv"><span class="k">Type</span><span class="v">${d.type}${n > 1 ? ` · ${n} applicants` : ''}</span></div>
      </div>
      <div class="card">
        <div class="row" style="justify-content:space-between"><h3 class="title-s">Applicant</h3><button class="btn text" data-act="editStep" data-id="book-details" aria-label="Edit applicant details">Edit</button></div>
        <div class="kv"><span class="k">Name</span><span class="v">${esc(d.first)} ${esc(d.last)}</span></div>
        <div class="kv"><span class="k">Birthdate</span><span class="v">${parseISO(d.birth).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</span></div>
        <div class="kv"><span class="k">Email</span><span class="v">${esc(d.email)}</span></div>
        <div class="kv"><span class="k">Mobile</span><span class="v">${esc(d.mobile)}</span></div>
        <div class="kv"><span class="k">Purpose</span><span class="v">${esc(d.purpose)}</span></div>
      </div>
      <div class="card">
        <h3 class="title-s">Payment summary</h3>
        <div class="kv"><span class="k">Passport fee (regular) × ${n}</span><span class="v">${peso(FEE * n)}</span></div>
        <div class="kv"><span class="k title-s" style="color:var(--on-surface)">Total</span><span class="v title-m">${peso(FEE * n)}</span></div>
        <p class="body-s muted">The fee is non-refundable once paid.</p>
      </div>
      <fieldset style="margin-top:8px">
        <legend class="sr-only">Consent</legend>
        <button type="button" class="btn text" style="padding:0 8px;margin-left:-8px" data-act="openPrivacyTerms">${ic('doc')}Read Terms &amp; Privacy Policy</button>
        <label class="check ${consentErr && !d.consent1 ? 'invalid' : ''}"><input type="checkbox" data-consent="consent1" ${d.consent1 ? 'checked' : ''}><span class="box"></span><span class="body-m">I have read the Terms &amp; Privacy Policy and agree to the processing of my data.</span></label>
        <label class="check ${consentErr && !d.consent2 ? 'invalid' : ''}"><input type="checkbox" data-consent="consent2" ${d.consent2 ? 'checked' : ''}><span class="box"></span><span class="body-m">I confirm the information above is true and correct.</span></label>
        <div class="body-s" id="consent-err" role="alert" style="color:var(--error);display:${consentErr && !(d.consent1 && d.consent2) ? 'flex' : 'none'};gap:4px;align-items:center">${ic('error', 'ic sm')}Check both boxes to continue</div>
      </fieldset>
    </div>
    <div class="action-bar"><button class="btn outlined" data-back>Back</button><button class="btn filled" data-act="openPayment">Pay ${peso(FEE * n)}</button></div>`,
  };
};
R['book-done'] = id => {
  const a = S.appts.find(x => x.id === id);
  return {
    label: 'Booking confirmed',
    html: `
    <div class="content" style="text-align:center">
      <div class="success-ic">${ic('check')}</div>
      <h1 class="headline">Appointment confirmed</h1>
      <p class="body-m muted" style="margin-top:8px">Payment received. A copy was sent to ${esc(S.profile.email)}.</p>
      <div class="card outlined" style="margin-top:24px;text-align:left">
        <div class="label muted">REFERENCE CODE</div><div class="title-l" style="letter-spacing:1px">${a.ref}</div>
        <div class="kv" style="margin-top:8px"><span class="k">Office</span><span class="v">${site(a.site).name}</span></div>
        <div class="kv"><span class="k">When</span><span class="v">${fmtDay(a.date)} · ${a.time}</span></div>
        <div class="kv"><span class="k">Applicant</span><span class="v">${esc(a.applicant)}${a.count > 1 ? ` +${a.count - 1}` : ''}</span></div>
        <div class="kv"><span class="k">Paid</span><span class="v">${peso(FEE * a.count)} · ${a.pay}</span></div>
      </div>
      <button class="btn tonal block" style="margin-top:16px" data-act="addCal">${ic('event')}Add to calendar</button>
      ${S.ai.enabled ? `<button class="btn ai block" style="margin-top:8px" data-act="checklistFor" data-id="${a.purpose === 'Renewal' ? 'renewal' : a.purpose === 'Lost passport replacement' ? 'lost' : 'new'}">${ic('ai')}Get my requirements checklist</button>` : ''}
    </div>
    <div class="action-bar"><button class="btn outlined" data-act="doneHome">Done</button><button class="btn filled" data-act="doneAppts">View appointments</button></div>`,
    after(el, fresh) { if (fresh) setTimeout(() => banner('Reminder set', `We'll notify you on ${fmtDay(toISO(new Date(parseISO(a.date).getTime() - 864e5)))}, the day before your visit.`), 1400); },
  };
};

/* ---------- Appointments (manage) ---------- */
R.appts = () => {
  const up = S.appts.filter(a => a.status === 'upcoming').sort((a, b) => a.date.localeCompare(b.date));
  const past = S.appts.filter(a => a.status !== 'upcoming').sort((a, b) => b.date.localeCompare(a.date));
  const showUp = S.apptTab === 'upcoming', list = showUp ? up : past;
  return {
    tab: 'appts', label: 'Appointments',
    html: `${topbar('Appointments', { backBtn: false, actions: bellBtn() })}
    <div class="content">
      <div class="seg" role="tablist" style="margin:4px 0 16px">
        <button role="tab" aria-selected="${showUp}" class="${showUp ? 'on' : ''}" data-act="apptTab" data-id="upcoming">Upcoming (${up.length})</button>
        <button role="tab" aria-selected="${!showUp}" class="${!showUp ? 'on' : ''}" data-act="apptTab" data-id="past">Past &amp; cancelled</button>
      </div>
      ${showUp && up.length && !S.hintSeen ? `<div class="card filled row body-s" style="margin-bottom:12px">${ic('touch')}<span class="grow">Swipe a card left to cancel, or press and hold for more options.</span><button class="icon-btn sl" data-act="hideHint" aria-label="Dismiss tip" style="margin:-12px">${ic('close')}</button></div>` : ''}
      ${list.length ? list.map(a => `
        <div class="swipe-wrap ${a.status !== 'upcoming' ? 'no-swipe' : ''}">
          ${a.status === 'upcoming' ? `<div class="swipe-actions"><button data-act="askCancel" data-id="${a.id}" tabindex="-1" aria-hidden="true">${ic('delete')}Cancel</button></div>` : ''}
          <div class="swipe-row sl" role="button" tabindex="0" ${a.status === 'upcoming' ? 'data-swipe data-longpress="apptMenu"' : ''} data-id="${a.id}" data-go="appt:${a.id}"
            aria-label="${esc(site(a.site).name)}, ${fmtLong(a.date)}, ${a.time}, ${esc(a.applicant)}, ${a.status}">
            <div class="row" style="align-items:flex-start"><div class="grow">${apptBody(a)}</div>
            ${a.status === 'upcoming' ? `<button class="icon-btn sl" data-act="apptMenuBtn" data-id="${a.id}" aria-label="More options for ${esc(a.applicant)}'s appointment" style="margin:-8px -8px 0 0">${ic('more')}</button>` : ''}</div>
          </div>
        </div>`).join('') : `
        <div class="empty"><div class="em-ic">${ic('event')}</div><div class="title-m">${showUp ? 'No upcoming appointments' : 'Nothing here yet'}</div>
          <p class="body-m muted">${showUp ? 'Book a slot at any DFA consular office.' : 'Completed and cancelled appointments appear here.'}</p>
          ${showUp ? '<button class="btn filled" style="margin-top:8px" data-act="startBooking">Book appointment</button>' : ''}</div>`}
    </div>
    <button class="fab sl" data-act="startBooking" aria-label="Book an appointment">${ic('add')}<span class="lbl">Book</span></button>`,
    after: bindSwipeRows,
  };
};
R.appt = id => {
  const a = S.appts.find(x => x.id === id); if (!a) return R.appts();
  const s = site(a.site);
  const up = a.status === 'upcoming';
  return {
    label: 'Appointment details',
    html: `${topbar('Appointment', { actions: up ? `<button class="icon-btn sl" data-act="apptMenuBtn" data-id="${a.id}" aria-label="More options">${ic('more')}</button>` : '' })}
    <div class="content">
      <div class="row" style="margin-top:8px">${up ? '<span class="tag ok">Confirmed · Paid</span>' : a.status === 'cancelled' ? '<span class="tag err">Cancelled</span>' : '<span class="tag">Completed</span>'}<span class="body-s muted">Ref ${a.ref}</span></div>
      <h2 class="headline" style="margin-top:12px">${fmtLong(a.date)}</h2>
      <p class="title-m muted">${a.time} · ${s.name}</p>
      ${up ? `${qrSvg(a.ref)}<p class="body-s muted" style="text-align:center">Show this code at the office entrance</p>` : ''}
      <div class="card" style="margin-top:16px">
        <div class="kv"><span class="k">Applicant</span><span class="v">${esc(a.applicant)}${a.count > 1 ? ` +${a.count - 1}` : ''}</span></div>
        <div class="kv"><span class="k">Purpose</span><span class="v">${a.purpose}</span></div>
        <div class="kv"><span class="k">Address</span><span class="v">${s.place}</span></div>
        <div class="kv"><span class="k">Payment</span><span class="v">${peso(FEE * a.count)} · ${a.pay}</span></div>
      </div>
      ${up ? `<button class="card sl press row" style="width:100%;text-align:left;margin-top:12px" data-go="checklist">${ic('checklist')}<span class="grow"><span class="title-s" style="display:block">What to bring</span><span class="body-s muted">${S.checklist ? `${S.checklist.items.filter(i => i.done).length} of ${S.checklist.items.length} items ready` : 'Open your requirements checklist'}</span></span>${ic('chev')}</button>` : ''}
    </div>
    ${up ? `<div class="action-bar"><button class="btn outlined" style="color:var(--error);border-color:var(--error)" data-act="askCancel" data-id="${a.id}">Cancel</button><button class="btn filled" data-act="reschedule" data-id="${a.id}">Reschedule</button></div>` : ''}`,
  };
};

/* ---------- Assistant (Track A: AI) ---------- */
let listening = null;
R.assistant = () => {
  if (!S.ai.enabled) return {
    tab: 'assistant', label: 'Assistant',
    html: `${topbar('Assistant', { backBtn: false })}<div class="content"><div class="empty"><div class="em-ic">${ic('ai')}</div>
      <div class="title-m">The assistant is turned off</div><p class="body-m muted">You can still book and browse requirements without AI. Turn it on to ask questions by text or voice.</p>
      <button class="btn filled" style="margin-top:8px" data-act="toggleAI" data-key="enabled">Turn on assistant</button>
      <button class="btn text" data-go="checklist">Browse requirements without AI</button></div></div>`,
  };
  return {
    tab: 'assistant', label: 'Passport Assistant',
    html: `${topbar(`Assistant <span class="ai-badge" style="vertical-align:middle">${ic('ai')}AI</span>`, { backBtn: false, actions: `
      <button class="icon-btn sl" data-act="openPrivacy" aria-label="Assistant privacy controls">${ic('shield')}</button>
      <button class="icon-btn sl" data-act="clearChatAsk" aria-label="Clear conversation">${ic('delete')}</button>` })}
    <div class="ai-strip">${ic('info')}<span>AI can make mistakes. Answers come from the DFA requirements list — check before your visit.</span><button data-act="openPrivacy">Privacy</button></div>
    <div class="chat" id="chat" aria-live="polite" aria-label="Conversation"></div>
    <form class="composer" id="composer">
      <div class="inp"><label class="sr-only" for="chat-in">Message the assistant</label><input id="chat-in" placeholder="Ask about requirements, fees, slots…" autocomplete="off" enterkeyhint="send"></div>
      ${S.ai.voice ? `<button type="button" class="icon-btn sl mic" data-act="voice" aria-label="Speak your question">${ic('mic')}</button>` : ''}
      <button type="submit" class="icon-btn sl send" aria-label="Send">${ic('send')}</button>
    </form>`,
    after(el) {
      renderChat();
      $('#composer', el).addEventListener('submit', e => { e.preventDefault(); const v = $('#chat-in').value.trim(); if (v) { $('#chat-in').value = ''; ask(v); } });
    },
  };
};
const SUGGESTIONS = ['What do I need to renew my passport?', 'Requirements for a minor', 'How much is the passport fee?', 'Find the earliest slot at DFA Iloilo'];
function renderChat() {
  const c = $('#chat'); if (!c) return;
  const intro = `<div class="msg bot"><div class="meta">${aiBadge('Passport Assistant')}</div>Hi! I can explain passport requirements, fees and open slots. I won't book, pay or share anything without your confirmation.
    <div class="acts">${SUGGESTIONS.map(s => `<button class="chip suggest sl" data-act="askChip" data-id="${esc(s)}">${esc(s)}</button>`).join('')}</div></div>`;
  c.innerHTML = intro + S.chat.map(msgHTML).join('');
  c.scrollTop = c.scrollHeight;
}
function msgHTML(m, i) {
  i = S.chat.indexOf(m);
  if (m.role === 'user') return `<div class="msg user">${esc(m.text)}</div>`;
  if (m.typing) return `<div class="msg bot" aria-label="Assistant is generating an answer"><div class="meta">${aiBadge('Generating…')}</div><span class="typing"><i></i><i></i><i></i></span></div>`;
  return `<div class="msg bot">
    <div class="meta">${aiBadge('AI-generated')}<span class="tag ${m.conf === 'High' ? 'ok' : 'warn'}">${m.conf} match</span></div>
    ${m.html}
    ${m.src ? `<div class="src">Source: ${m.src}</div>` : ''}
    <details class="why"><summary>${ic('eye')}Why this answer?</summary><dl class="wb">
      <dt>What I understood</dt><dd>${m.why.topic}</dd>
      <dt>Based on</dt><dd>${m.why.basis}</dd>
      <dt>Not used</dt><dd>${S.ai.personalize ? 'Your name, sex, age or location. (Personalization is on: only your passport expiry date and last office may be used.)' : 'Your name, sex, age, location, profile or past appointments. Everyone asking this gets the same answer.'}</dd>
    </dl></details>
    <div class="fb"><button class="icon-btn sl ${m.fb === 'up' ? 'on' : ''}" data-act="fb" data-id="${i}:up" aria-label="Helpful" aria-pressed="${m.fb === 'up'}">${ic('up')}</button>
      <button class="icon-btn sl ${m.fb === 'down' ? 'on' : ''}" data-act="fb" data-id="${i}:down" aria-label="Not helpful or report a problem" aria-pressed="${m.fb === 'down'}">${ic('down')}</button></div>
  </div>`;
}
async function ask(text) {
  S.chat.push({ role: 'user', text });
  const typing = { role: 'bot', typing: true }; S.chat.push(typing); renderChat();
  await wait(reduced() ? 150 : 650 + Math.random() * 400);
  S.chat.splice(S.chat.indexOf(typing), 1, answer(text)); save(); renderChat();
}
function listHTML(key) {
  const k = KB[key];
  return `<p><strong>${k.title}</strong> — bring these:</p><ol>${k.items.map(i => `<li>${i}</li>`).join('')}</ol>
    <div class="acts"><button class="btn filled" style="background:var(--tertiary);color:var(--on-tertiary)" data-act="saveChecklist" data-id="${key}">${ic('checklist')}Save as checklist</button>
    ${key !== 'minor' ? `<button class="btn text" data-act="bookFromChat" data-id="${key}">Book appointment</button>` : ''}</div>`;
}
function answer(text) {
  const t = text.toLowerCase();
  const SRC = 'DFA List of Requirements (prototype copy of the midterm Requirements screen)';
  const intents = [
    ['manage', /cancel|resched|move my|change my (appointment|schedule)/],
    ['minor', /minor|child|kid|anak|son|daughter|baby|below 18|under 18/],
    ['lost', /lost|stolen|nawala|missing/],
    ['renewal', /renew|expir|old passport/],
    ['new', /first|new passport|never had|new applicant/],
    ['fee', /fee|cost|how much|price|bayad|magkano/],
    ['slot', /earliest|slot|available|book|schedule|open date/],
    ['hello', /^(hi|hello|hey|kumusta|good (morning|afternoon|evening))\b/],
  ];
  const hit = intents.find(([, re]) => re.test(t));
  const kw = hit ? `your words “${esc(t.match(hit[1])[0])}”` : 'no recognised keywords';
  if (!hit) return { conf: 'Low', html: `I'm not confident I understood that. I can help with:<div class="acts">${SUGGESTIONS.map(s => `<button class="chip suggest sl" data-act="askChip" data-id="${esc(s)}">${esc(s)}</button>`).join('')}</div><p style="margin-top:8px">For anything else, call the appointment hotline <strong>(02) 8234 3488</strong>.</p>`, why: { topic: 'Unclear question', basis: kw }, src: '' };
  const k = hit[0];
  if (KB[k]) return { conf: 'High', html: listHTML(k), why: { topic: KB[k].title + ' requirements', basis: kw }, src: SRC };
  if (k === 'fee') return { conf: 'High', html: `<ul><li><strong>Regular processing:</strong> ${peso(950)}</li><li><strong>Expedited processing:</strong> ${peso(1200)}</li></ul><p style="margin-top:6px">You pay in the app after choosing a slot (e-wallet, online banking or QR Ph). Booking itself is free — never pay anyone for a slot.</p>`, why: { topic: 'Passport fees', basis: kw }, src: 'DFA fee schedule (prototype values — verify on the official site)' };
  if (k === 'manage') return { conf: 'High', html: `You can cancel or reschedule from <strong>Appointments</strong>: swipe a card left to cancel, or open it and tap <em>Reschedule</em>. The fee is non-refundable.<div class="acts"><button class="btn text" data-act="openAppts">Open appointments</button></div>`, why: { topic: 'Managing an appointment', basis: kw }, src: 'App help' };
  if (k === 'hello') return { conf: 'High', html: 'Hello! What would you like to know about your passport?', why: { topic: 'Greeting', basis: kw }, src: '' };
  // slot — agentic proposal, human-in-the-loop
  const named = SITES.find(s => t.includes(s.name.toLowerCase().replace('dfa ', '')) || t.includes(s.id));
  if (!named) return { conf: 'Low', html: `Which office? I don't guess your location.<div class="acts">${['Iloilo', 'Cebu', 'Manila (Aseana)', 'Davao'].map(n => `<button class="chip suggest sl" data-act="askChip" data-id="Earliest slot at DFA ${n}">DFA ${n}</button>`).join('')}</div>`, why: { topic: 'Find an open slot', basis: kw + '; no office named' }, src: '' };
  const e = earliest(named.id);
  return {
    conf: 'High', html: `The earliest open slot at <strong>${named.name}</strong> is below.
      <div class="action-card"><div class="row">${aiBadge('Proposed action')}</div>
        <div class="title-s" style="margin-top:8px">${named.name} · ${fmtDay(e.iso)} · ${e.time}</div>
        <div class="body-s muted" style="margin-top:4px">I'll fill in the office, date and time. You check your details and pay — nothing is booked until you confirm.</div>
        <div class="acts"><button class="btn filled" style="background:var(--tertiary);color:var(--on-tertiary)" data-act="aiBookSlot" data-id="${named.id}|${e.iso}|${e.time}">Review booking</button><button class="btn text" data-act="aiOtherDates" data-id="${named.id}">Other dates</button></div></div>`,
    why: { topic: 'Find the earliest open slot', basis: `${kw} and the office you named (${named.name}). Slots are sorted by date only.` }, src: 'Live slot list (simulated)',
  };
}
function startVoice() {
  if (listening) return;
  const scr = $$('.screen', viewport()).pop();
  const v = document.createElement('div');
  v.className = 'voice'; v.setAttribute('role', 'dialog'); v.setAttribute('aria-label', 'Voice input');
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  v.innerHTML = `${aiBadge(SR ? 'Voice input' : 'Voice input · simulated')}<div class="wave" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>
    <div class="title-m" id="v-status">Listening…</div><div class="body-m muted" id="v-text" style="padding:0 24px;text-align:center;min-height:40px">Speak your question</div>
    <div class="row"><button class="btn outlined" data-act="voiceCancel">Cancel</button><button class="btn filled" data-act="voiceDone">${ic('stop')}Done</button></div>`;
  scr.append(v); vibrate(10); $('#snackbar').classList.remove('show');
  listening = { el: v, text: '' };
  if (SR) {
    try {
      const rec = new SR(); rec.lang = 'en-PH'; rec.interimResults = true;
      rec.onresult = e => { listening.text = [...e.results].map(r => r[0].transcript).join(' '); $('#v-text').textContent = listening.text; };
      rec.onerror = () => simulateVoice(); rec.onend = () => { if (listening && listening.text) $('#v-status').textContent = 'Got it — tap Done to send'; };
      rec.start(); listening.rec = rec; return;
    } catch (e) { /* fall through to simulation */ }
  }
  simulateVoice();
}
function simulateVoice() {
  const sample = 'What do I need to renew my passport?'; let i = 0;
  const tick = setInterval(() => {
    if (!listening) return clearInterval(tick);
    i += 3; listening.text = sample.slice(0, i); $('#v-text').textContent = listening.text;
    if (i >= sample.length) { clearInterval(tick); $('#v-status').textContent = 'Got it — tap Done to send'; }
  }, 60);
}
function stopVoice(send) {
  if (!listening) return;
  try { listening.rec?.stop(); } catch (e) { /* already stopped */ }
  const txt = listening.text.trim(); listening.el.remove(); listening = null;
  if (send && txt) ask(txt);
}

/* ---------- Requirements checklist ---------- */
R.checklist = () => {
  const c = S.checklist;
  const done = c ? c.items.filter(i => i.done).length : 0;
  return {
    label: 'Requirements checklist',
    html: `${topbar('My checklist', { actions: c ? `<button class="icon-btn sl" data-act="deleteChecklist" aria-label="Delete checklist">${ic('delete')}</button>` : '' })}
    <div class="content">
      ${c ? `
      <h2 class="title-l" style="margin-top:8px">${c.title}</h2>
      <div class="row" style="margin:8px 0">${c.ai ? aiBadge('Generated by assistant') : '<span class="tag">From requirements list</span>'}<span class="body-s muted">${done} of ${c.items.length} ready</span></div>
      <div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="${c.items.length}" aria-valuenow="${done}" aria-label="Checklist progress"><i style="width:${done / c.items.length * 100}%"></i></div>
      <div class="list" style="margin-top:16px;padding:0 16px">
        ${c.items.map((it, i) => `<label class="check"><input type="checkbox" data-check="${i}" ${it.done ? 'checked' : ''}><span class="box"></span><span class="body-l" style="${it.done ? 'text-decoration:line-through;color:var(--on-surface-variant)' : ''}">${esc(it.t)}</span></label>`).join('')}
      </div>
      ${done === c.items.length ? `<div class="card row" style="margin-top:16px;background:var(--success-container);color:var(--on-success-container)">${ic('ok')}<span class="body-m">All set! Bring these to your appointment.</span></div>` : ''}
      <p class="body-s muted" style="margin-top:16px">${c.ai ? 'Created by the assistant from the official requirements list. ' : ''}Requirements can change — check the official DFA list before your visit.</p>` : `
      <div class="empty"><div class="em-ic">${ic('checklist')}</div><div class="title-m">No checklist yet</div>
        <p class="body-m muted">Pick your situation to get a checklist you can tick off.</p></div>`}
      <div class="section-h"><h2>${c ? 'Switch checklist' : 'Browse requirements'}</h2></div>
      <div class="list">${Object.entries(KB).map(([k, v]) => `<button class="li sl" data-act="pickChecklist" data-id="${k}"><span class="lead">${ic('doc')}</span><span class="txt"><span class="h">${v.title}</span></span>${ic('chev')}</button>`).join('')}</div>
      ${S.ai.enabled ? `<button class="btn ai block" style="margin-top:16px" data-tab="assistant">${ic('ai')}Not sure? Ask the assistant</button>` : ''}
    </div>`,
  };
};

/* ---------- Notifications (feedback states) ---------- */
R.notifs = () => ({
  label: 'Notifications',
  html: `${topbar('Notifications', { actions: S.notifs.some(n => !n.read) ? '<button class="btn text" data-act="readAll">Mark all read</button>' : '' })}
  <div class="content">
    ${S.notifs.length ? S.notifs.map(n => `<button class="notif sl ${n.read ? '' : 'unread'}" data-act="openNotif" data-id="${n.id}">
      <span class="lead ${n.kind === 'ai' ? 'ai' : ''}">${ic(n.kind)}</span>
      <span class="grow"><span class="title-s" style="display:block">${esc(n.title)} ${n.kind === 'ai' ? aiBadge() : ''}</span><span class="body-m muted">${esc(n.body)}</span></span>
      ${n.read ? '' : '<span class="dot" aria-label="Unread"></span>'}</button>`).join('') :
      `<div class="empty"><div class="em-ic">${ic('bell')}</div><div class="title-m">You're all caught up</div></div>`}
  </div>`,
});

/* ---------- Profile & settings ---------- */
const sw = (key, title, sub, scope = 'ai') => {
  const on = scope === 'ai' ? S.ai[key] : S[key];
  return `<button class="switch-row sl" role="switch" aria-checked="${on}" data-act="${scope === 'ai' ? 'toggleAI' : 'togglePref'}" data-key="${key}">
    <span class="grow"><span class="title-m" style="display:block">${title}</span><span class="body-m muted">${sub}</span></span><span class="switch" aria-checked="${on}"></span></button>`;
};
R.profile = () => {
  const p = S.profile;
  return {
    tab: 'profile', label: 'Profile and settings',
    html: `${topbar('Profile', { backBtn: false })}
    <div class="content">
      <div class="row" style="gap:16px;margin:8px 0 24px"><div class="avatar" aria-hidden="true">${p.first[0]}${p.last[0]}</div>
        <div><div class="title-l">${esc(p.first)} ${esc(p.last)}</div><div class="body-m muted">${esc(p.email)}</div><div class="body-s muted">Passport ending ${p.passportEnd} · expires ${parseISO(p.passportExp).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}</div></div></div>

      <div class="section-h"><h2>Appearance &amp; accessibility</h2></div>
      <div class="list" style="padding:16px">
        <div class="title-s" id="th-l" style="margin-bottom:8px">Theme</div>
        <div class="seg" role="radiogroup" aria-labelledby="th-l">${['light', 'dark', 'system'].map(t => `<button role="radio" aria-checked="${S.theme === t}" class="${S.theme === t ? 'on' : ''}" data-act="setTheme" data-id="${t}">${S.theme === t ? ic('check') : ''}${t[0].toUpperCase() + t.slice(1)}</button>`).join('')}</div>
        <label class="title-s" for="scale" style="display:block;margin-top:16px">Text size · ${Math.round(S.scale * 100)}%</label>
        <input type="range" id="scale" min="0.9" max="1.3" step="0.1" value="${S.scale}">
      </div>
      <div class="list" style="margin-top:12px">${sw('reduceMotion', 'Reduce motion', 'Turn off slide and fade animations', 'pref')}</div>

      <div class="section-h"><h2>AI &amp; privacy</h2>${aiBadge()}</div>
      <div class="list">
        ${sw('enabled', 'Passport Assistant', 'Chat and voice help with requirements')}
        ${sw('predictive', 'Smart suggestions', 'Cards like "time to renew" on Home')}
        ${sw('personalize', 'Use my profile in answers', 'Lets AI use only your passport expiry and last office')}
        ${sw('history', 'Save chat history', 'Off = chats are erased when you leave')}
        ${sw('voice', 'Voice input', 'Microphone is used only while you hold the mic')}
      </div>
      <div class="list" style="margin-top:12px">
        <button class="li sl" data-act="howAI"><span class="lead">${ic('info')}</span><span class="txt"><span class="h">How the AI works</span><span class="s" style="display:block">Sources, limits and fairness</span></span>${ic('chev')}</button>
        <button class="li sl" data-act="downloadData"><span class="lead">${ic('download')}</span><span class="txt"><span class="h">Download my data</span><span class="s" style="display:block">Profile, appointments and chats (JSON)</span></span></button>
        <button class="li sl" data-act="clearChatAsk"><span class="lead" style="background:var(--error-container);color:var(--on-error-container)">${ic('delete')}</span><span class="txt"><span class="h">Clear assistant history</span></span></button>
      </div>

      <div class="section-h"><h2>Help</h2></div>
      <div class="list">
        <a class="li sl" href="tel:+63282343488" style="color:inherit;text-decoration:none"><span class="lead">${ic('phone')}</span><span class="txt"><span class="h">Appointment hotline</span><span class="s" style="display:block">(02) 8234 3488</span></span></a>
        <button class="li sl" data-act="resetDemo"><span class="lead">${ic('refresh')}</span><span class="txt"><span class="h">Reset demo data</span><span class="s" style="display:block">For usability testing between participants</span></span></button>
      </div>
      <p class="body-s muted" style="margin-top:16px;text-align:center">IT 114 Final Project prototype · not an official DFA service</p>
    </div>`,
    after(el) {
      const r = $('#scale', el);
      r.addEventListener('input', () => { S.scale = +r.value; applyPrefs(); $('label[for=scale]', el).textContent = `Text size · ${Math.round(S.scale * 100)}%`; });
      r.addEventListener('change', save);
    },
  };
};

/* ================================================================ ACTIONS */
function payBody() {
  const d = S.draft, n = d.type === 'Group' ? d.count : 1;
  const opts = [['E-wallet', 'wallet', 'Pay with your mobile wallet app'], ['Online banking', 'bank', 'Log in to your bank'], ['QR Ph', 'qr', 'Scan with any banking app']];
  return `<div role="radiogroup" aria-label="Payment method" class="list">${opts.map(([v, i, s]) => `<button class="li sl ${d.pay === v ? 'selected' : ''}" role="radio" aria-checked="${d.pay === v}" data-act="pickPay" data-id="${v}"><span class="lead">${ic(i)}</span><span class="txt"><span class="h" style="display:block">${v}</span><span class="s">${s}</span></span>${d.pay === v ? ic('ok') : ''}</button>`).join('')}</div>
    <div class="kv" style="margin-top:12px"><span class="k">Total</span><span class="v title-m">${peso(FEE * n)}</span></div>`;
}
function startBooking(preset) {
  S.draft = newDraft(preset); save();
  go(S.draft.site && preset?.date ? 'book-details' : S.draft.site ? 'book-date' : 'book-site');
}
function validateField(name) {
  const d = S.draft; const msg = VALID[name](d[name] || '');
  d.errors[name] = msg; d.touched[name] = true;
  const wrap = $(`[data-f="${name}"]`); if (!wrap) return msg;
  const fresh = document.createElement('div');
  if (name === 'purpose') { refreshKeepFocus(); return msg; }
  fresh.innerHTML = fieldHTML(name);
  const input = $('input', wrap), focused = document.activeElement === input;
  wrap.className = fresh.firstElementChild.className;
  $('.support', wrap).innerHTML = $('.support', fresh).innerHTML;
  $('.fi', wrap)?.remove(); const fi = $('.fi', fresh); if (fi) input.after(fi);
  input.setAttribute('aria-invalid', !!msg);
  if (focused) input.focus();
  return msg;
}
function refreshKeepFocus() { const id = document.activeElement?.id; refresh(); if (id) $('#' + id)?.focus(); }
function cancelAppt(id) {
  const a = S.appts.find(x => x.id === id); const prev = a.status;
  a.status = 'cancelled'; save(); emit('appointment-cancelled', { id }); vibrate([10, 40, 10]);
  if (cur().startsWith('appt:')) { history.back(); } else refresh();
  setTimeout(() => snack('Appointment cancelled', 'Undo', () => { a.status = prev; save(); refresh(); snack('Cancellation undone'); }), 50);
}
function saveChecklist(key, ai) {
  S.checklist = { key, title: KB[key].title, ai, items: KB[key].items.map(t => ({ t, done: false })) };
  save(); emit('checklist-saved', { key, ai });
}
const A = {
  closeOverlay,
  onbNext() { const c = $('#onb'); const i = Math.round(c.scrollLeft / c.clientWidth); if (i >= 2) A.finishOnboarding(); else c.scrollTo({ left: (i + 1) * c.clientWidth, behavior: reduced() ? 'auto' : 'smooth' }); },
  finishOnboarding() { S.onboarded = true; save(); tab('home'); },
  toggleAI(el) {
    const k = el.dataset.key; S.ai[k] = !S.ai[k];
    if (k === 'history' && !S.ai.history) emit('ai-history-off');
    save(); if (cur() === 'onboarding') { el.setAttribute('aria-checked', S.ai[k]); $('.switch', el).setAttribute('aria-checked', S.ai[k]); return; }
    refresh(); snack(`${{ enabled: 'Assistant', predictive: 'Smart suggestions', personalize: 'Profile personalization', history: 'Chat history', voice: 'Voice input' }[k]} turned ${S.ai[k] ? 'on' : 'off'}`);
  },
  togglePref(el) { const k = el.dataset.key; S[k] = !S[k]; save(); applyPrefs(); refresh(); },
  setTheme(el) { S.theme = el.dataset.id; save(); applyPrefs(); refresh(); },
  startBooking() { startBooking(); },
  startRenewal() { startBooking({ site: 'iloilo', purpose: 'Renewal' }); },
  whySuggest() {
    openOverlay(sheet(`Why you're seeing this`, `
      <div class="row" style="margin-bottom:12px">${aiBadge('AI suggestion')}<span class="tag ok">Rule-based · no profiling</span></div>
      <dl class="body-m"><dt class="title-s">Used</dt><dd style="margin:4px 0 12px" class="muted">Your passport expiry date (${fmtLong(S.profile.passportExp)}) and the office of your last appointment (DFA Iloilo).</dd>
      <dt class="title-s">Why</dt><dd style="margin:4px 0 12px" class="muted">Many countries require at least 6 months' passport validity. Renewal slots fill up 2–3 weeks ahead.</dd>
      <dt class="title-s">Never used</dt><dd style="margin:4px 0 0" class="muted">Your name, sex, age, income, or live location. Everyone with the same expiry date sees the same card.</dd></dl>`,
      `<button class="btn outlined" data-act="offSuggest">Turn off suggestions</button><button class="btn filled" data-act="closeOverlay">Got it</button>`));
  },
  offSuggest() { S.ai.predictive = false; save(); closeOverlay(); refresh(); snack('Smart suggestions turned off', 'Undo', () => { S.ai.predictive = true; save(); refresh(); }); },
  dismissSuggest() { S.suggestDismissed = true; save(); const c = $('#suggest'); c.style.transition = 'opacity 200ms, transform 200ms'; c.style.opacity = 0; c.style.transform = 'translateX(40px)'; setTimeout(refresh, 200); snack('Suggestion dismissed', 'Undo', () => { S.suggestDismissed = false; save(); refresh(); }); },
  openAdvisory(el) { const a = ADVISORIES[+el.dataset.id]; openOverlay(sheet(a.title, `<span class="tag ${a.tag === 'Important' ? 'warn' : ''}">${ic('campaign')}${a.tag}</span><p class="body-l" style="margin-top:12px">${a.body}</p>`, `<button class="btn filled" data-act="closeOverlay">Close</button>`)); },
  exitBooking() {
    const d = S.draft;
    if (!d || (!d.site && !d.first)) { stack = [stack[0]]; tab(stack[0]); return; }
    openOverlay(dialog('info', 'Discard this booking?', 'Your selected office, date and details will be lost.', `<button class="btn text" data-act="closeOverlay">Keep editing</button><button class="btn text" style="color:var(--error)" data-act="discardBooking">Discard</button>`), { kind: 'dialog' });
  },
  discardBooking() { closeOverlay(); S.draft = null; save(); tab('home'); },
  setType(el) { S.draft.type = el.dataset.id; refresh(); },
  count(el) { S.draft.count = Math.min(10, Math.max(2, S.draft.count + +el.dataset.id)); refresh(); },
  region(el) { S.draft.region = el.dataset.id; refresh(); },
  clearSiteFilter() { S.draft.q = ''; S.draft.region = 'All'; refresh(); },
  pickSite(el) { if (S.draft.site !== el.dataset.id) { S.draft.date = null; S.draft.time = null; } S.draft.site = el.dataset.id; save(); refresh(); },
  toDate() { if (S.draft.site) go('book-date'); },
  pickDate(el) {
    if (el.getAttribute('aria-disabled') === 'true') { snack(el.querySelector('.av').textContent === 'Closed' ? 'Office closed on this date' : 'No slots left on this date — try another day'); return; }
    S.draft.date = el.dataset.id; S.draft.time = null; S.draft._loading = true; refresh();
    setTimeout(() => { if (S.draft) { S.draft._loading = false; save(); refresh(); } }, reduced() ? 50 : 550);
  },
  pickTime(el) { S.draft.time = el.dataset.id; save(); refresh(); },
  toDetails() { if (S.draft.date && S.draft.time) go('book-details'); },
  aiAutofill() {
    const p = S.profile, rows = [['first', 'First name', p.first], ['last', 'Last name', p.last], ['birth', 'Birthdate', fmtLong(p.birth)], ['email', 'Email', p.email], ['mobile', 'Mobile', p.mobile]];
    openOverlay(sheet('Fill from your profile', `
      <div class="row" style="margin-bottom:8px">${aiBadge('Assistant action')}</div>
      <p class="body-m muted">The assistant will copy these details from your profile on this device. Untick anything you don't want filled. You'll review everything before paying.</p>
      ${rows.map(([k, l, v]) => `<label class="check"><input type="checkbox" data-fill="${k}" checked><span class="box"></span><span><span class="title-s" style="display:block">${l}</span><span class="body-m muted">${esc(v)}</span></span></label>`).join('')}
      ${S.draft.purpose ? '' : '<p class="body-s muted">Purpose is left for you to choose.</p>'}`,
      `<button class="btn outlined" data-act="closeOverlay">Cancel</button><button class="btn filled" data-act="doAutofill">Fill selected</button>`));
  },
  doAutofill() {
    const keys = $$('[data-fill]:checked').map(c => c.dataset.fill);
    const before = { ...S.draft };
    keys.forEach(k => { S.draft[k] = S.profile[k]; S.draft.errors[k] = ''; S.draft.touched[k] = true; });
    S.draft.aiFilled = [...new Set([...S.draft.aiFilled, ...keys])];
    closeOverlay(); save(); refresh(); emit('ai-autofill', { keys });
    snack(`Filled ${keys.length} field${keys.length === 1 ? '' : 's'} — please check them`, 'Undo', () => { S.draft = before; save(); refresh(); });
  },
  toReview() {
    const errs = [...Object.keys(FIELDS), 'purpose'].filter(k => { const m = VALID[k](S.draft[k] || ''); S.draft.errors[k] = m; S.draft.touched[k] = true; return m; });
    save();
    if (errs.length) { refresh(); emit('validation-error', { fields: errs }); vibrate(30); snack(`${errs.length} field${errs.length > 1 ? 's need' : ' needs'} attention`); setTimeout(() => $('#f-' + errs[0])?.focus(), 50); return; }
    go('book-review');
  },
  editStep(el) { const target = el.dataset.id; while (stack.length > 1 && cur() !== target) stack.pop(); show(target, 'pop'); history.pushState({ n: stack.length }, ''); },
  openPrivacyTerms() { openOverlay(sheet('Terms & Privacy', `<p class="body-m">We collect only what's needed to book your appointment: name, birthdate, contact details and purpose. Data is used by the Office of Consular Affairs for scheduling and identity checks, kept for the period required by law, and never sold. You can download or delete your data in Profile.</p><p class="body-s muted" style="margin-top:12px">Prototype text for usability testing.</p>`, `<button class="btn filled" data-act="closeOverlay">Close</button>`)); },
  openPayment() {
    const d = S.draft;
    if (!(d.consent1 && d.consent2)) { d.consentErr = true; refresh(); emit('validation-error', { fields: ['consent'] }); vibrate(30); const ce = $('#consent-err'), ct = $('.content'); if (ce && ct) ct.scrollTop = ct.scrollHeight; return; }
    const n = d.type === 'Group' ? d.count : 1;
    openOverlay(sheet('Choose payment', payBody(), `<button class="btn filled" id="pay-btn" data-act="pay">Pay ${peso(FEE * n)}</button>`, 'id="pay-sheet"'));
  },
  pickPay(el) { S.draft.pay = el.dataset.id; save(); $('#pay-sheet .sheet-body').innerHTML = payBody(); $(`#pay-sheet [data-id="${el.dataset.id}"]`)?.focus(); },
  async pay(el) {
    el.classList.add('loading'); el.innerHTML = '<span class="spinner" aria-hidden="true"></span>Processing…'; el.setAttribute('aria-busy', 'true');
    await wait(reduced() ? 200 : 1400);
    const d = S.draft, n = d.type === 'Group' ? d.count : 1;
    const ref = 'OCA-' + Math.random().toString(36).slice(2, 6).toUpperCase() + '-' + String(1000 + Math.floor(Math.random() * 8999));
    const a = { id: 'a' + Date.now(), ref, site: d.site, date: d.date, time: d.time, type: d.type, count: n, applicant: `${d.first} ${d.last}`, purpose: d.purpose, status: 'upcoming', pay: d.pay };
    S.appts.push(a);
    S.notifs.unshift({ id: 'n' + Date.now(), kind: 'ok', title: 'Booking confirmed', body: `${site(a.site).name} · ${fmtDay(a.date)}, ${a.time}`, go: 'appt:' + a.id, read: false });
    S.draft = null; save(); emit('booking-confirmed', { id: a.id }); vibrate([20, 60, 20]);
    closeOverlay();
    stack = ['home', 'book-done:' + a.id]; history.pushState({ n: 2 }, ''); show(cur(), 'push');
  },
  addCal() { snack('Added to your calendar'); },
  checklistFor(el) { saveChecklist(el.dataset.id, true); go('checklist'); snack('Checklist created by the assistant'); },
  doneHome() { tab('home'); },
  doneAppts() { S.apptTab = 'upcoming'; tab('appts'); },
  apptTab(el) { S.apptTab = el.dataset.id; save(); refresh(); },
  hideHint() { S.hintSeen = true; save(); refresh(); },
  apptMenu(el, ev) {
    S.hintSeen = true; save(); vibrate(15);
    const id = el.dataset.id, x = ev?.clientX ?? el.getBoundingClientRect().left + 40, y = ev?.clientY ?? el.getBoundingClientRect().top + 40;
    el.classList.add('pressed'); setTimeout(() => el.classList.remove('pressed'), 200);
    openMenu([{ act: 'menuView', icon: 'eye', label: 'View details', id }, { act: 'reschedule', icon: 'event', label: 'Reschedule', id }, { act: 'menuShare', icon: 'share', label: 'Share', id }, { act: 'askCancel', icon: 'delete', label: 'Cancel appointment', id, danger: true }], x, y);
  },
  apptMenuBtn(el, ev) { const r = el.getBoundingClientRect(); A.apptMenu(el, { clientX: r.right - 200, clientY: r.bottom }); },
  menuView(el) { closeOverlay(); go('appt:' + el.dataset.id); },
  menuShare(el) {
    closeOverlay(); const a = S.appts.find(x => x.id === el.dataset.id);
    const text = `Passport appointment: ${site(a.site).name}, ${fmtLong(a.date)} ${a.time}. Ref ${a.ref}`;
    if (navigator.share) navigator.share({ title: 'DFA appointment', text }).catch(() => {}); else { navigator.clipboard?.writeText(text); snack('Details copied to clipboard'); }
  },
  askCancel(el) {
    closeOverlay();
    const a = S.appts.find(x => x.id === el.dataset.id), s = site(a.site);
    setTimeout(() => openOverlay(dialog('delete', 'Cancel this appointment?', `
      <p><strong>${esc(a.applicant)}</strong> · ${s.name} · ${fmtDay(a.date)}, ${a.time}</p>
      <p style="margin-top:8px">The ${peso(FEE * a.count)} fee is <strong>non-refundable</strong>. The slot will be released to other applicants.</p>`,
      `<button class="btn text" data-act="closeOverlay" autofocus>Keep it</button><button class="btn text" style="color:var(--error)" data-act="confirmCancel" data-id="${a.id}">Cancel appointment</button>`),
      { kind: 'dialog', onClose: () => $$('.swipe-row').forEach(r => { r.style.transform = ''; }) }), 40);
  },
  confirmCancel(el) { const id = el.dataset.id; closeOverlay(); cancelAppt(id); },
  reschedule(el) {
    closeOverlay(); const a = S.appts.find(x => x.id === el.dataset.id);
    S.draft = newDraft({ mode: 'reschedule', apptId: a.id, site: a.site, type: a.type }); go('book-date');
  },
  confirmReschedule() {
    const d = S.draft; if (!(d.date && d.time)) return;
    const a = S.appts.find(x => x.id === d.apptId); a.date = d.date; a.time = d.time; S.draft = null; save(); emit('appointment-rescheduled', { id: a.id });
    history.back(); setTimeout(() => snack(`Moved to ${fmtDay(a.date)}, ${a.time}`), 80);
  },
  askChip(el) { ask(el.dataset.id); },
  voice() { startVoice(); },
  voiceCancel() { stopVoice(false); },
  voiceDone() { stopVoice(true); },
  fb(el) {
    const [i, v] = el.dataset.id.split(':'); const m = S.chat[+i];
    m.fb = m.fb === v ? null : v; save(); renderChat();
    if (m.fb === 'down') openOverlay(sheet('What went wrong?', `<p class="body-m muted">Your report helps us fix wrong or unfair answers. Only this answer is sent — not your profile.</p>
      <div class="chips" style="flex-wrap:wrap;margin:12px 0 0">${['Incorrect', 'Not helpful', 'Unfair or biased', 'Hard to understand', 'Other'].map(r => `<button class="chip" data-act="fbReason" aria-pressed="false">${r}</button>`).join('')}</div>`,
      `<button class="btn outlined" data-act="closeOverlay">Skip</button><button class="btn filled" data-act="fbSend">Send report</button>`));
  },
  fbReason(el) { const on = !el.classList.contains('on'); el.classList.toggle('on', on); el.setAttribute('aria-pressed', on); },
  fbSend() { closeOverlay(); snack('Thanks — report sent for review'); },
  saveChecklist(el) { saveChecklist(el.dataset.id, true); snack('Checklist saved', 'View', () => go('checklist')); },
  bookFromChat(el) { startBooking({ purpose: { renewal: 'Renewal', lost: 'Lost passport replacement', new: 'New passport' }[el.dataset.id] }); },
  aiBookSlot(el) { const [s, date, time] = el.dataset.id.split('|'); emit('ai-proposal-accepted'); startBooking({ site: s, date, time }); snack('Office, date and time filled by the assistant'); },
  aiOtherDates(el) { startBooking({ site: el.dataset.id }); },
  openAppts() { S.apptTab = 'upcoming'; tab('appts'); },
  openPrivacy() {
    openOverlay(sheet('Your data & the assistant', `
      <div class="row" style="margin-bottom:12px">${aiBadge()}<span class="tag ok">${ic('shield')}Processed on this device</span></div>
      <ul class="body-m muted" style="padding-left:20px;margin:0 0 8px"><li>Only what you type or say in this chat is used to answer.</li><li>Your name, sex, age and location are never used to rank or filter answers.</li><li>The assistant can suggest and pre-fill, but never books, pays or cancels by itself.</li></ul>
      <div class="list">${sw('history', 'Save chat history', 'Off = chats are erased when you leave')}${sw('personalize', 'Use my profile in answers', 'Only passport expiry and last office')}${sw('voice', 'Voice input', 'Mic is on only while listening')}</div>`,
      `<button class="btn outlined" style="color:var(--error);border-color:var(--error)" data-act="clearChatAsk">Clear history</button><button class="btn filled" data-act="closeOverlay">Done</button>`));
  },
  clearChatAsk() {
    closeOverlay();
    setTimeout(() => openOverlay(dialog('delete', 'Clear assistant history?', 'All messages will be permanently deleted from this device. Saved checklists are kept.', `<button class="btn text" data-act="closeOverlay">Cancel</button><button class="btn text" style="color:var(--error)" data-act="clearChat">Clear</button>`), { kind: 'dialog' }), 40);
  },
  clearChat() { closeOverlay(); S.chat = []; save(); renderChat(); emit('ai-history-cleared'); snack('Assistant history cleared'); },
  howAI() {
    openOverlay(sheet('How the AI works', `
      <dl class="body-m">
        <dt class="title-s">What it is</dt><dd class="muted" style="margin:4px 0 12px">A question-answering assistant that matches your question to the official requirements list, fee table and open-slot list. It does not invent requirements.</dd>
        <dt class="title-s">How you can tell</dt><dd class="muted" style="margin:4px 0 12px">Everything the AI creates carries an ${aiBadge()} badge, a match level, its source, and a "Why this answer?" panel.</dd>
        <dt class="title-s">Fairness</dt><dd class="muted" style="margin:4px 0 12px">Answers never depend on your name, sex, age, region or language. Slots are sorted by date only. Use 👎 → "Unfair or biased" to report a problem.</dd>
        <dt class="title-s">You stay in control</dt><dd class="muted" style="margin:4px 0 0">AI actions (autofill, slot proposals) always need your confirmation and can be undone. Every feature works with AI turned off.</dd>
      </dl>`, `<button class="btn filled" data-act="closeOverlay">Got it</button>`));
  },
  downloadData() {
    const blob = new Blob([JSON.stringify({ profile: S.profile, appointments: S.appts, checklist: S.checklist, assistantHistory: S.ai.history ? S.chat.filter(m => !m.typing).map(m => ({ role: m.role, text: m.text || m.html?.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() })) : [], aiSettings: S.ai }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'my-passport-app-data.json'; a.click();
    snack('Your data was downloaded');
  },
  resetDemo() { openOverlay(dialog('refresh', 'Reset demo data?', 'Restores the starting appointments and settings and shows onboarding again. Use this before each test participant.', `<button class="btn text" data-act="closeOverlay">Cancel</button><button class="btn text" style="color:var(--error)" data-act="doReset">Reset</button>`), { kind: 'dialog' }); },
  doReset() { closeOverlay(); localStorage.removeItem(STORE); S = defaults(); applyPrefs(); tab('onboarding'); },
  pickChecklist(el) {
    const k = el.dataset.id;
    openOverlay(sheet(KB[k].title, `<ol class="body-m" style="padding-left:20px;margin:0">${KB[k].items.map(i => `<li style="margin-bottom:6px">${i}</li>`).join('')}</ol>`,
      `<button class="btn outlined" data-act="closeOverlay">Close</button><button class="btn filled" data-act="useChecklist" data-id="${k}">Use as my checklist</button>`));
  },
  useChecklist(el) { closeOverlay(); saveChecklist(el.dataset.id, false); refresh(); snack('Checklist saved'); },
  deleteChecklist() { const prev = S.checklist; S.checklist = null; save(); refresh(); snack('Checklist deleted', 'Undo', () => { S.checklist = prev; save(); refresh(); }); },
  readAll() { S.notifs.forEach(n => { n.read = true; }); save(); refresh(); },
  openNotif(el) { const n = S.notifs.find(x => x.id === el.dataset.id); n.read = true; save(); if (n.go === 'home') { tab('home'); } else go(n.go); },
};

/* ================================================================ EVENTS */
let suppressClick = false;
document.addEventListener('click', e => {
  if (suppressClick) { suppressClick = false; e.preventDefault(); e.stopPropagation(); return; }
  const t = e.target.closest('[data-act],[data-go],[data-tab],[data-back]');
  if (!t || t.getAttribute('aria-disabled') === 'true' && !t.dataset.act?.startsWith('pick')) return;
  if (t.hasAttribute('data-back')) { e.preventDefault(); back(); return; }
  if (t.dataset.act) { e.preventDefault(); A[t.dataset.act]?.(t, e); return; }
  if (t.dataset.tab) { closeOverlay(); if (t.dataset.tab === cur() && stack.length === 1) { $('.content')?.scrollTo({ top: 0, behavior: 'smooth' }); return; } tab(t.dataset.tab); return; }
  if (t.dataset.go) { go(t.dataset.go); }
}, true);
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { if (listening) stopVoice(false); else closeOverlay(); }
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[role=button]:not(button)')) { e.preventDefault(); e.target.click(); }
  if (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) { const r = e.target.closest('[data-longpress]'); if (r) { e.preventDefault(); A[r.dataset.longpress](r); } }
});
document.addEventListener('input', e => {
  const f = e.target.dataset?.field;
  if (f && S.draft) {
    let v = e.target.value;
    if (f === 'mobile') { v = v.replace(/\D/g, '').slice(0, 11); e.target.value = v; }
    S.draft[f] = v; S.draft.aiFilled = S.draft.aiFilled.filter(k => k !== f);
    if (S.draft.errors[f]) validateField(f); save();
  }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.field === 'purpose') { S.draft.purpose = t.value; validateField('purpose'); save(); }
  if (t.dataset.consent) { S.draft[t.dataset.consent] = t.checked; save(); const ok = S.draft.consent1 && S.draft.consent2; const err = $('#consent-err'); if (err && ok) err.style.display = 'none'; t.closest('.check').classList.remove('invalid'); }
  if (t.dataset.check !== undefined) { S.checklist.items[+t.dataset.check].done = t.checked; save(); refresh(); if (t.checked) vibrate(8); }
});
document.addEventListener('focusout', e => { const f = e.target.dataset?.field; if (f && S.draft && f !== 'purpose' && (e.target.value || S.draft.touched[f])) validateField(f); });
document.addEventListener('contextmenu', e => { const r = e.target.closest('[data-longpress]'); if (r) { e.preventDefault(); A[r.dataset.longpress](r, e); } });

/* Long-press (500ms) */
let lpTimer = null, lpStart = null;
document.addEventListener('pointerdown', e => {
  const r = e.target.closest('[data-longpress]'); if (!r || e.button > 0 || e.target.closest('.icon-btn')) return;
  lpStart = { x: e.clientX, y: e.clientY };
  lpTimer = setTimeout(() => { lpTimer = null; suppressClick = true; A[r.dataset.longpress](r, e); setTimeout(() => { suppressClick = false; }, 600); }, 500);
});
document.addEventListener('pointermove', e => { if (lpTimer && lpStart && Math.hypot(e.clientX - lpStart.x, e.clientY - lpStart.y) > 10) { clearTimeout(lpTimer); lpTimer = null; } });
['pointerup', 'pointercancel'].forEach(t => document.addEventListener(t, () => { clearTimeout(lpTimer); lpTimer = null; }));

/* Swipe-to-reveal on appointment cards */
function bindSwipeRows(el) {
  $$('[data-swipe]', el).forEach(row => {
    let x0 = null, y0 = 0, dx = 0, open = false, axis = null;
    row.addEventListener('pointerdown', e => { if (e.target.closest('.icon-btn')) return; x0 = e.clientX; y0 = e.clientY; dx = 0; axis = null; });
    row.addEventListener('pointermove', e => {
      if (x0 === null) return;
      const mx = e.clientX - x0, my = e.clientY - y0;
      if (!axis && Math.hypot(mx, my) > 8) axis = Math.abs(mx) > Math.abs(my) ? 'x' : 'y';
      if (axis !== 'x') return;
      row.setPointerCapture?.(e.pointerId);
      dx = Math.min(0, Math.max(-140, mx + (open ? -104 : 0)));
      row.classList.add('dragging'); row.style.transform = `translateX(${dx}px)`;
    });
    const end = () => {
      if (x0 === null) return; x0 = null; row.classList.remove('dragging');
      if (axis === 'x') {
        suppressClick = true; setTimeout(() => { suppressClick = false; }, 50);
        open = dx < -52; row.style.transform = open ? 'translateX(-104px)' : '';
        const btn = row.parentElement.querySelector('.swipe-actions button'); btn.tabIndex = open ? 0 : -1; btn.setAttribute('aria-hidden', !open);
        if (open) { vibrate(8); if (!S.hintSeen) { S.hintSeen = true; save(); } }
      } else if (open) { open = false; row.style.transform = ''; suppressClick = true; setTimeout(() => { suppressClick = false; }, 50); }
    };
    row.addEventListener('pointerup', end); row.addEventListener('pointercancel', end);
  });
}

/* Drag bottom sheet down to dismiss */
function bindSheetDrag(sh) {
  const handle = $('.handle', sh), head = $('.sheet-h', sh);
  let y0 = null, dy = 0;
  [handle, head].forEach(h => h.addEventListener('pointerdown', e => { y0 = e.clientY; dy = 0; h.setPointerCapture(e.pointerId); sh.classList.add('dragging'); }));
  sh.addEventListener('pointermove', e => { if (y0 === null) return; dy = Math.max(0, e.clientY - y0); sh.style.transform = `translateY(${dy}px)`; });
  const end = () => { if (y0 === null) return; y0 = null; sh.classList.remove('dragging'); sh.style.transform = ''; if (dy > 90) closeOverlay(); };
  sh.addEventListener('pointerup', end); sh.addEventListener('pointercancel', end);
}

/* ================================================================== BOOT */
applyPrefs();
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyPrefs);
history.replaceState({ n: 1 }, '');
const startScreen = new URLSearchParams(location.search).get('screen'); // e.g. ?screen=assistant (for screenshots / Figma import)
if (startScreen && R[startScreen.split(':')[0]]) { S.onboarded = true; tab(startScreen); }
else tab(S.onboarded ? 'home' : 'onboarding');
