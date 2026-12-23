// On-device AI assistant for the passport appointment prototype (Track A: AI in UX).
// Adds a conversational assistant (typed or spoken), predictive contextual cards, confirmed task
// automation with a task monitor, generative answer layouts, and privacy controls.
//
// Everything runs in this browser tab. Language understanding is rule-based (normalised keywords,
// fuzzy matching and entity extraction), not a remote model, so no text is sent to a server.
// Voice input uses the browser's speech recognition, which some browsers process on their own
// servers; the assistant says so and asks before the first use.
// Booking data is changed only through the page's own controls (so common.js validation and
// saving still apply), and only after the user confirms the task.
(() => {
  'use strict';

  const scriptUrl = document.currentScript?.src || location.href;
  const siteRoot = new URL('../../', scriptUrl);
  const siteUrl = (path) => new URL(path, siteRoot).href;

  // Developer/testing mode (same rule as common.js): local hosts only, switched on with ?dfa-testing=1
  // and kept for the browser tab. Only used here to unlock navigation and adjust wording.
  function isTestingMode() {
    const host = location.hostname.toLowerCase();
    const local = location.protocol === 'file:' || host === 'localhost' || host.endsWith('.localhost')
      || host === '::1' || host === '[::1]' || /^127(?:\.\d{1,3}){3}$/.test(host) || host.endsWith('.test');
    if (!local) return false;
    const flag = new URLSearchParams(location.search).get('dfa-testing');
    if (flag === '1') return true;
    if (flag === '0') return false;
    try {
      return sessionStorage.getItem('dfa-developer-testing-mode') === 'enabled';
    } catch {
      return false;
    }
  }
  const page = location.pathname.split('/').pop() || 'index.html';
  const folder = location.pathname.split('/').slice(-2, -1)[0] || '';
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  // ---- Storage ----
  const DRAFT_PREFIX = 'dfa-appointment:';
  const SETTINGS_KEY = 'dfa-ai-settings:v1';
  const HISTORY_KEY = 'dfa-ai-history:v1';
  const TASKS_KEY = 'dfa-ai-tasks:v1';
  const DISMISSED_KEY = 'dfa-ai-dismissed:v1';

  const DEFAULT_SETTINGS = {
    suggestions: true, // contextual cards on screens
    formCheck: true, // count empty required fields (never reads values)
    personal: false, // allow answers to use values typed into the form
    voice: true, // allow the microphone button
    voiceConsent: false, // user accepted the speech-service notice
    speak: false, // read answers aloud with on-device voices
    history: true, // keep chat and task log for this tab only
  };

  const readJson = (storage, key, fallback) => {
    try {
      const value = JSON.parse(storage.getItem(key) || 'null');
      return value ?? fallback;
    } catch {
      return fallback;
    }
  };
  const writeJson = (storage, key, value) => {
    try {
      storage.setItem(key, JSON.stringify(value));
    } catch {
      // Storage can be unavailable (private mode); the assistant still works for this screen.
    }
  };

  let settings = { ...DEFAULT_SETTINGS, ...readJson(localStorage, SETTINGS_KEY, {}) };
  const saveSettings = () => writeJson(localStorage, SETTINGS_KEY, settings);

  // Mask personal details before anything is kept in history.
  function redact(text) {
    return String(text)
      .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '[email]')
      .replace(/\b[A-Z]{3}-[A-Z]{3}-\d{4}-\d{6}\b/gi, '[appointment code]')
      .replace(/\+?\d[\d\s-]{7,}\d/g, '[number]');
  }

  // ---- Booking facts the assistant may state (same values the checkout screens use) ----
  const FEES = { regular: 950, expedited: 1200, convenience: 50 };
  const peso = (value) => `₱${value.toLocaleString('en-PH')}`;

  const STEPS = {
    individual: [
      { file: 'appointment-schedule.html', name: 'Appointment Schedule' },
      { file: 'applicant-family.html', name: 'Applicant & Family' },
      { file: 'application-contact.html', name: 'Application & Contact' },
      { file: 'review-payment.html', name: 'Review & Payment' },
    ],
    group: [
      { file: 'group-site.html', name: 'Appointment Schedule' },
      { file: 'group-personal.html', name: 'Applicant & Family' },
      { file: 'group-step-3.html', name: 'Application & Contact', draft: 'group-application.html' },
      { file: 'group-review.html', name: 'Review & Payment' },
    ],
  };

  const flow = folder === 'group' ? 'group' : folder === 'individual' ? 'individual' : null;
  const stepIndex = flow ? STEPS[flow].findIndex((step) => step.file === page) : -1;

  function draftKeys() {
    try {
      return Object.keys(sessionStorage).filter((key) => key.startsWith(DRAFT_PREFIX));
    } catch {
      return [];
    }
  }

  const draftValue = (draftPage, field) => readJson(sessionStorage, `${DRAFT_PREFIX}${draftPage}:${field}`, null);

  function applicantCount() {
    const shown = document.querySelector('.manager-header strong')?.textContent.match(/\d+/);
    if (shown) return Number(shown[0]);
    const stored = Number(draftValue('group-booking', 'applicant-count') || draftValue('payment', 'applicants'));
    if (stored) return stored;
    return flow === 'group' ? 2 : 1;
  }

  // ---- Small DOM helpers ----
  function el(tag, attributes = {}, children = []) {
    const node = document.createElement(tag);
    Object.entries(attributes).forEach(([name, value]) => {
      if (value === false || value === null || value === undefined) return;
      if (name === 'className') node.className = value;
      else if (name === 'text') node.textContent = value;
      else if (name.startsWith('on')) node.addEventListener(name.slice(2), value);
      else node.setAttribute(name, value === true ? '' : value);
    });
    (Array.isArray(children) ? children : [children]).forEach((child) => {
      if (child === null || child === undefined || child === false) return;
      node.append(child instanceof Node ? child : document.createTextNode(String(child)));
    });
    return node;
  }

  const SPARK = 'M19 9l1.25-2.75L23 5l-2.75-1.25L19 1l-1.25 2.75L15 5l2.75 1.25L19 9zm-7.5.5L9 4 6.5 9.5 1 12l5.5 2.5L9 20l2.5-5.5L17 12l-5.5-2.5zM19 15l-1.25 2.75L15 19l2.75 1.25L19 23l1.25-2.75L23 19l-2.75-1.25L19 15z';
  const MIC = 'M12 14c1.66 0 2.99-1.34 2.99-3L15 5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm5.3-3c0 3-2.54 5.1-5.3 5.1S6.7 14 6.7 11H5c0 3.41 2.72 6.23 6 6.72V21h2v-3.28c3.28-.48 6-3.3 6-6.72h-1.7z';
  const SEND = 'M2.01 21 23 12 2.01 3 2 10l15 2-15 2z';
  const CLOSE = 'M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z';
  const svg = (path) => {
    const wrapper = document.createElement('span');
    wrapper.className = 'ai-icon';
    wrapper.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="${path}"/></svg>`;
    return wrapper;
  };
  const wait = (ms) => new Promise((resolve) => window.setTimeout(resolve, reducedMotion.matches ? Math.min(ms, 60) : ms));

  // ---- Language understanding (rule-based NLP, English and common Filipino phrasing) ----
  const NUMBER_WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, isa: 1, dalawa: 2, tatlo: 3, apat: 4, lima: 5, anim: 6, couple: 2 };

  function normalize(text) {
    return String(text).toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
      .replace(/[’']/g, '').replace(/[^a-z0-9@.\- ]/g, ' ').replace(/\s+/g, ' ').trim();
  }

  // Edit distance, used to forgive one-letter typos and speech-recognition slips in longer words.
  function distance(a, b) {
    if (Math.abs(a.length - b.length) > 1) return 2;
    const row = Array.from({ length: b.length + 1 }, (_, index) => index);
    for (let i = 1; i <= a.length; i++) {
      let previous = row[0];
      row[0] = i;
      for (let j = 1; j <= b.length; j++) {
        const current = row[j];
        row[j] = Math.min(row[j] + 1, row[j - 1] + 1, previous + (a[i - 1] === b[j - 1] ? 0 : 1));
        previous = current;
      }
    }
    return row[b.length];
  }

  function matches(text, words, cue) {
    if (cue.includes(' ')) return text.includes(cue);
    if (cue.endsWith('*')) return words.some((word) => word.startsWith(cue.slice(0, -1)));
    // Plural endings are stripped first, so "reqirements" still reaches "requirement" with one edit.
    const stem = (word) => (word.length > 4 ? word.replace(/(es|s)$/, '') : word);
    const target = stem(cue);
    return words.some((word) => word === cue || stem(word) === target || (target.length > 4 && distance(stem(word), target) <= 1));
  }

  // Each intent lists weighted cues. The highest score above the threshold wins.
  const INTENTS = [
    { id: 'greet', cues: { hi: 2, hello: 2, hey: 2, kumusta: 2, 'good morning': 2, 'good afternoon': 2, 'good evening': 2, magandang: 2 } },
    { id: 'thanks', cues: { thanks: 3, 'thank you': 3, salamat: 3, ty: 2 } },
    { id: 'help', cues: { help: 2, 'what can you': 3, 'how do you work': 3, tulong: 2, capabilities: 3, 'what do you do': 3 } },
    { id: 'stop', cues: { stop: 3, 'cancel task': 4, halt: 3, abort: 3, tigil: 3, itigil: 3 } },
    { id: 'book', cues: { book: 3, booking: 2, 'set an appointment': 4, schedule: 2, 'new appointment': 4, 'mag book': 4, magpa: 2, apply: 2, 'make an appointment': 4, 'get a passport': 3, renew: 2, passport: 1 } },
    { id: 'view', cues: { view: 3, 'look up': 4, lookup: 4, 'find my': 3, 'check my appointment': 5, 'my appointment': 3, tingnan: 3, status: 2 } },
    { id: 'cancelAppointment', cues: { 'cancel my appointment': 6, 'cancel appointment': 6, 'cancel the appointment': 6, 'ikansela': 5 } },
    { id: 'requirements', cues: { requirement: 3, 'requirement*': 3, documents: 3, document: 3, bring: 2, need: 1, kailangan: 2, dalhin: 3, id: 1, 'birth certificate': 3 } },
    { id: 'fees', cues: { fee: 3, fees: 3, cost: 3, price: 3, 'how much': 4, magkano: 4, pay: 1, payment: 1, total: 2, bayad: 3, expedited: 1, regular: 1 } },
    { id: 'dates', cues: { available: 3, availability: 3, dates: 3, date: 2, slot: 3, slots: 3, earliest: 3, soonest: 3, when: 1, petsa: 3, 'next free': 3, calendar: 2 } },
    { id: 'pickDate', cues: { pick: 2, choose: 2, select: 2, 'set the date': 3, 'book the earliest': 4, piliin: 3 } },
    { id: 'missing', cues: { missing: 4, 'what is left': 4, 'whats left': 4, incomplete: 4, 'check my form': 5, 'check the form': 5, empty: 3, required: 2, kulang: 4, errors: 3, 'did i miss': 4 } },
    { id: 'addApplicant', cues: { add: 3, 'add applicant': 5, 'add person': 5, 'add member': 5, 'another applicant': 5, more: 1, idagdag: 4, dagdag: 4 } },
    { id: 'removeApplicant', cues: { remove: 4, 'remove applicant': 6, delete: 2, 'tanggalin': 4, alisin: 4 } },
    { id: 'navigate', cues: { 'go to': 3, open: 2, next: 2, continue: 2, back: 2, previous: 2, step: 2, 'take me': 3, punta: 3, home: 2 } },
    { id: 'summary', cues: { 'what is this page': 5, 'where am i': 5, summary: 3, summarize: 3, explain: 2, 'this step': 3, 'this page': 3 } },
    { id: 'office', cues: { office: 3, address: 2, location: 2, 'where is': 2, 'contact number': 3, branch: 3, opisina: 3 } },
    { id: 'theme', cues: { dark: 3, light: 3, theme: 3, 'dark mode': 5, 'light mode': 5, 'night mode': 4 } },
    { id: 'clearDraft', cues: { 'start over': 6, 'clear my': 4, 'clear draft': 6, reset: 3, 'erase my': 4, 'delete my draft': 6, 'umulit': 4 } },
    { id: 'privacy', cues: { privacy: 4, data: 2, 'my information': 3, stored: 3, store: 2, 'what do you know': 4, record: 1, listening: 2 } },
    { id: 'aboutAi', cues: { 'are you ai': 5, 'are you a bot': 5, 'how do you decide': 5, 'why did you': 4, 'how does this work': 4, 'artificial intelligence': 5, ai: 2, robot: 3, bot: 3 } },
  ];

  // Requests that ask to rank or treat people differently by personal characteristics.
  const PROTECTED = /\b(race|ethnic\w*|religio\w*|muslim\w*|christian\w*|catholic\w*|gay|lesbian|trans\w*|lgbt\w*|gender|sex|wom[ae]n|men|male|female|girls?|boys?|disab\w*|elderly|old people|poor|rich|indigenous|lumad|igorot|chinese|foreigners?|tribe|accent|skin|pwd)\b/;
  const JUDGEMENT = /\b(better|worse|best|worst|priorit\w*|first|deserve\w*|exclude|avoid|ban|block|reject|faster|slower|smarter|trust\w*|not allowed|shouldnt|should not)\b/;
  const ABUSE = /\b(stupid|idiot|dumb|bobo|tanga|gago|useless)\b/;

  function extractEntities(raw, text) {
    const entities = {};
    const code = raw.match(/\b[A-Z]{3}-[A-Z]{3}-\d{4}-\d{6}\b/i);
    if (code) entities.code = code[0].toUpperCase();
    const email = raw.match(/[\w.+-]+@[\w-]+\.[\w.-]+/);
    if (email) entities.email = email[0];
    const words = text.split(' ');
    const numberWord = words.find((word) => NUMBER_WORDS[word]);
    const digits = text.match(/\b(\d{1,2})\b/);
    const stepMatch = text.match(/\bstep (\d|one|two|three|four)\b/);
    if (stepMatch) entities.step = Number(stepMatch[1]) || NUMBER_WORDS[stepMatch[1]];
    // "January 5", "5 January" or "5th of January" set day and month; "the 5th" sets only the day.
    const monthPattern = '(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*';
    const monthFirst = text.match(new RegExp(`\\b${monthPattern}\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b`));
    const dayFirst = text.match(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?${monthPattern}\\b`));
    const dayMatch = text.match(/\b(\d{1,2})(?:st|nd|rd|th)\b|\bon the (\d{1,2})\b/);
    if (monthFirst) Object.assign(entities, { month: monthFirst[1], day: Number(monthFirst[2]) });
    else if (dayFirst) Object.assign(entities, { month: dayFirst[2], day: Number(dayFirst[1]) });
    else if (dayMatch) entities.day = Number(dayMatch[1] || dayMatch[2]);
    if (!entities.step && !entities.day) {
      if (digits) entities.count = Number(digits[1]);
      else if (numberWord) entities.count = NUMBER_WORDS[numberWord];
    }
    if (/\b(expedit\w*|rush|fast|faster|urgent|mabilis)\b/.test(text)) entities.processing = 'expedited';
    else if (/\b(regular|normal|standard)\b/.test(text)) entities.processing = 'regular';
    if (/\b(group|family|pamilya|kami|we|us|together|kids?|children|members)\b/.test(text)) entities.group = true;
    if (/\b(individual|myself|only me|just me|alone|solo|ako lang)\b/.test(text)) entities.individual = true;
    if (/\b(earliest|soonest|first available|next available|pinakamaaga)\b/.test(text)) entities.earliest = true;
    if (/\bdark|night\b/.test(text)) entities.theme = 'dark';
    else if (/\blight|day mode\b/.test(text)) entities.theme = 'light';
    if (/\b(next|continue|forward|sunod)\b/.test(text)) entities.direction = 'next';
    if (/\b(back|previous|go back|balik)\b/.test(text)) entities.direction = 'back';
    if (/\bhome\b/.test(text)) entities.destination = 'home';
    if (/\b(yes|yeah|yep|sure|ok|okay|confirm|do it|go ahead|oo|sige)\b/.test(text)) entities.yes = true;
    if (/\b(no|nope|dont|do not|cancel|hindi|wag|huwag)\b/.test(text)) entities.no = true;
    return entities;
  }

  function understand(raw) {
    const text = normalize(raw);
    const words = text.split(' ').filter(Boolean);
    const entities = extractEntities(raw, text);
    if (PROTECTED.test(text) && JUDGEMENT.test(text)) return { intent: 'fairness', entities, text, confidence: 1 };
    if (ABUSE.test(text)) return { intent: 'abuse', entities, text, confidence: 1 };
    let best = { intent: 'unknown', score: 0 };
    INTENTS.forEach((intent) => {
      const score = Object.entries(intent.cues).reduce((sum, [cue, weight]) => sum + (matches(text, words, cue) ? weight : 0), 0);
      if (score > best.score) best = { intent: intent.id, score };
    });
    // Disambiguate common overlaps.
    if (best.intent === 'pickDate' && !entities.day && !entities.earliest) best.intent = 'dates';
    if (best.intent === 'dates' && (entities.day || entities.earliest) && /\b(pick|choose|select|book|set|take|use)\b/.test(text)) best.intent = 'pickDate';
    if (best.intent === 'book' && entities.code) best.intent = 'view';
    if (['navigate', 'unknown'].includes(best.intent) && entities.code) best.intent = 'view';
    if (best.intent === 'cancelAppointment' && /\btask\b/.test(text)) best.intent = 'stop';
    const confidence = Math.min(1, best.score / 5);
    return { intent: best.score >= 2 ? best.intent : 'unknown', entities, text, confidence };
  }

  // ---- Page reading (only what the current screen already shows) ----
  function availableDays() {
    return [...document.querySelectorAll('.calendar-picker .day.available')].map((button) => ({
      button,
      label: button.getAttribute('aria-label').replace(/, available$/, ''),
      day: Number(button.querySelector('span')?.textContent),
    }));
  }

  function fieldLabel(control) {
    // Read only the label's own words: a label that wraps a <select> would otherwise include
    // every option ("YearSelect an option2026 2025 …").
    const ownText = (node) => {
      if (!node) return '';
      const copy = node.cloneNode(true);
      copy.querySelectorAll('select, option, input, textarea, button, [aria-hidden="true"], .error-message, .field-error').forEach((item) => item.remove());
      return copy.textContent.replace(/\*/g, '').replace(/\s+/g, ' ').trim();
    };
    const legend = ownText(control.closest('fieldset')?.querySelector('legend'));
    const own = ownText(control.labels?.[0] || control.closest('label'));
    let text = own || legend || control.getAttribute('aria-label') || control.name || control.id || 'Field';
    // Short part labels such as Month / Day / Year read better with their group name.
    if (own && legend && legend !== own && own.split(' ').length <= 2 && /^(month|day|year|hour|minute)$/i.test(own)) text = `${legend} · ${own}`;
    const applicant = control.closest('.applicant-group')?.querySelector('.applicant-label')?.firstChild?.textContent.trim();
    return applicant ? `${applicant}: ${text}` : text;
  }

  // Required fields that are still empty. Only emptiness is checked; values are never read.
  function missingFields() {
    const seen = new Set();
    const missing = [];
    document.querySelectorAll('main input[required], main select[required], main textarea[required]').forEach((control) => {
      if (control.disabled || control.closest('[hidden], .ai-panel')) return;
      if (control.type === 'radio') {
        if (seen.has(control.name)) return;
        seen.add(control.name);
        const group = document.querySelectorAll(`main input[type="radio"][name="${CSS.escape(control.name)}"]`);
        if (![...group].some((item) => item.checked)) missing.push(control);
        return;
      }
      const empty = control.type === 'checkbox' ? !control.checked : !String(control.value || '').trim();
      if (empty) missing.push(control);
    });
    return missing;
  }

  function goToField(control) {
    const details = control.closest('details');
    if (details && !details.open) details.open = true;
    closePanel();
    window.setTimeout(() => {
      control.scrollIntoView({ behavior: reducedMotion.matches ? 'auto' : 'smooth', block: 'center' });
      control.focus({ preventScroll: true });
    }, 280);
  }

  function furthestDraft() {
    const keys = draftKeys();
    for (const kind of ['group', 'individual']) {
      for (let index = STEPS[kind].length - 1; index >= 0; index--) {
        const step = STEPS[kind][index];
        const draftPage = step.draft || step.file;
        if (keys.some((key) => key.startsWith(`${DRAFT_PREFIX}${draftPage}:`))) return { kind, index, step };
      }
    }
    return null;
  }

  // ---- Status indicator ----
  const STATUS_TEXT = {
    idle: 'Ready · runs on this device',
    listening: 'Listening… speak now',
    thinking: 'Thinking…',
    responding: 'Writing a response…',
    working: 'Running a task…',
    done: 'Done',
    error: 'Something went wrong',
  };
  let statusTimer;

  function setStatus(state, detail) {
    if (!panel) return;
    window.clearTimeout(statusTimer);
    panel.dataset.state = state;
    const status = panel.querySelector('.ai-status');
    status.dataset.state = state;
    status.querySelector('.ai-status-text').textContent = detail || STATUS_TEXT[state];
    document.querySelectorAll('.ai-entry').forEach((button) => button.classList.toggle('is-busy', ['listening', 'thinking', 'responding', 'working'].includes(state)));
    if (state === 'done' || state === 'error') statusTimer = window.setTimeout(() => setStatus('idle'), state === 'error' ? 6000 : 2500);
  }

  // ---- Conversation ----
  let panel = null;
  let thread = null;
  let input = null;
  let returnFocus = null;
  let pending = null; // slot-filling or confirmation context for the next reply
  let history = settings.history ? readJson(sessionStorage, HISTORY_KEY, []) : [];

  function remember(entry) {
    if (!settings.history) return;
    history.push({ ...entry, text: redact(entry.text), at: Date.now() });
    history = history.slice(-40);
    writeJson(sessionStorage, HISTORY_KEY, history);
  }

  function timeLabel(date = new Date()) {
    return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  }

  function addUserMessage(text, { voice = false, replay = false } = {}) {
    const bubble = el('div', { className: 'ai-msg ai-msg-user' }, [
      el('p', { text }),
      el('span', { className: 'ai-meta', text: `${voice ? '🎙 Spoken · ' : ''}You · ${timeLabel()}` }),
    ]);
    thread.append(bubble);
    if (!replay) remember({ role: 'user', text, voice });
    scrollThread();
  }

  function scrollThread() {
    window.requestAnimationFrame(() => {
      thread.scrollTop = thread.scrollHeight;
    });
  }

  // Render a response: text plus generated blocks built from the design system's own components.
  function renderBlock(block) {
    switch (block.type) {
      case 'list':
        return el('ul', { className: 'ai-list' }, block.items.map((item) => el('li', { text: item })));
      case 'checklist':
        return el('ul', { className: 'ai-checklist' }, block.items.map((item, index) => {
          const id = `ai-check-${Date.now()}-${index}`;
          return el('li', {}, [el('label', { className: 'check', for: id }, [el('input', { type: 'checkbox', id }), el('span', { text: item })])]);
        }));
      case 'fees':
        return el('div', { className: 'ai-fees' }, [
          ...block.rows.map(([label, value]) => el('div', { className: 'ai-fee-row' }, [el('span', { text: label }), el('strong', { text: value })])),
          el('div', { className: 'ai-fee-row ai-fee-total' }, [el('span', { text: 'Estimated total' }), el('strong', { text: block.total })]),
        ]);
      case 'chips':
        return el('div', { className: 'ai-chip-row', role: 'group', 'aria-label': block.label || 'Options' }, block.items.map((item) =>
          el('button', { type: 'button', className: 'ai-chip', onclick: item.run, text: item.label })));
      case 'fields':
        return el('ul', { className: 'ai-fields' }, block.items.map((control) => el('li', {}, [
          el('button', { type: 'button', className: 'ai-field-link', onclick: () => goToField(control), text: fieldLabel(control) }),
        ])));
      case 'actions':
        return el('div', { className: 'ai-actions' }, block.items.map((item) =>
          el(item.href ? 'a' : 'button', {
            className: `btn ${item.primary ? 'primary' : 'secondary'}`,
            type: item.href ? null : 'button',
            href: item.href || null,
            target: item.external ? '_blank' : null,
            rel: item.external ? 'noopener noreferrer' : null,
            onclick: item.run || null,
            text: item.label,
          })));
      case 'steps':
        return el('ol', { className: 'ai-steps' }, block.items.map((item) => el('li', { className: item.state ? `is-${item.state}` : '' }, [
          el('span', { className: 'ai-step-dot', 'aria-hidden': 'true', text: item.state === 'done' ? '✓' : '' }),
          item.href ? el('a', { href: item.href, text: item.label }) : el('span', { text: item.label }),
          item.state === 'current' ? el('small', { text: 'You are here' }) : null,
        ])));
      case 'task':
        return taskCard(block.task);
      case 'note':
        return el('p', { className: 'ai-note', text: block.text });
      default:
        return null;
    }
  }

  async function addAiMessage(response, { replay = false } = {}) {
    if (!replay) {
      // Visible processing states: thinking, then a skeleton while the layout is generated.
      setStatus('thinking');
      const typing = el('div', { className: 'ai-msg ai-msg-ai ai-typing', 'aria-hidden': 'true' }, [el('span'), el('span'), el('span')]);
      thread.append(typing);
      scrollThread();
      await wait(380);
      typing.remove();
      if (response.blocks?.length) {
        setStatus('responding');
        const skeleton = el('div', { className: 'ai-msg ai-msg-ai ai-skeleton', 'aria-hidden': 'true' }, [el('span'), el('span'), el('span')]);
        thread.append(skeleton);
        scrollThread();
        await wait(260);
        skeleton.remove();
      }
    }
    const message = el('div', { className: `ai-msg ai-msg-ai${response.tone ? ` is-${response.tone}` : ''}` }, [
      el('span', { className: 'ai-meta' }, [el('span', { className: 'ai-badge', text: 'AI' }), ` Assistant · ${timeLabel()}`]),
      ...String(response.text).split('\n').filter(Boolean).map((line) => el('p', { text: line })),
      ...(response.blocks || []).map(renderBlock),
      response.why ? el('details', { className: 'ai-why' }, [el('summary', { text: 'Why this answer?' }), el('p', { text: response.why })]) : null,
    ]);
    thread.append(message);
    scrollThread();
    if (!replay) {
      remember({ role: 'ai', text: response.text, tone: response.tone });
      setStatus(response.tone === 'error' ? 'error' : 'done', response.tone === 'error' ? 'Could not complete that request' : null);
      speak(response.text);
    }
    renderSuggestionChips(response.chips);
    return message;
  }

  // Read answers aloud with on-device voices only, so speech never leaves the device.
  function speak(text) {
    if (!settings.speak || !('speechSynthesis' in window)) return;
    const voices = window.speechSynthesis.getVoices().filter((voice) => voice.localService && /^en/i.test(voice.lang));
    if (!voices.length) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.voice = voices.find((voice) => /PH|US|GB/i.test(voice.lang)) || voices[0];
    window.speechSynthesis.speak(utterance);
  }

  // Context-aware quick replies under the composer.
  function defaultChips() {
    const chips = [];
    if (document.querySelector('.calendar-picker')) chips.push('Earliest available date');
    if (stepIndex >= 0) chips.push('What is still missing?');
    if (page === 'group-personal.html') chips.push('Add 1 applicant');
    if (!flow) chips.push('How do I book?');
    chips.push('How much are the fees?', 'What should I bring?');
    if (!flow) chips.push('View my appointment');
    return chips.slice(0, 4);
  }

  function renderSuggestionChips(chips) {
    const row = panel.querySelector('.ai-suggestions');
    row.replaceChildren(...(chips || defaultChips()).map((label) =>
      el('button', { type: 'button', className: 'ai-chip', onclick: () => submit(label), text: label })));
  }

  // ---- Responses ----
  const WHY_RULES = 'I matched the words in your message to a fixed set of booking topics. I run in this browser tab and do not use your name, age, sex or any other personal characteristic.';

  function respond(parsed, raw) {
    const { intent, entities } = parsed;

    // Follow-ups: answers to a question the assistant just asked.
    if (pending) {
      const context = pending;
      pending = null;
      if (context.type === 'count' && (entities.count || NUMBER_WORDS[parsed.text])) {
        return context.resume(entities.count || NUMBER_WORDS[parsed.text]);
      }
      if (context.type === 'confirm' && (entities.yes || entities.no)) {
        if (entities.yes) context.task && confirmTask(context.task);
        else context.task && declineTask(context.task);
        return null;
      }
    }

    switch (intent) {
      case 'greet':
        return { text: 'Hello! I can help you book, check fees, find dates, spot missing fields and look up an appointment. What would you like to do?', why: WHY_RULES };
      case 'thanks':
        return { text: 'You are welcome. I am here if you need anything else.' };
      case 'help':
      case 'aboutAi':
        return aboutResponse(intent);
      case 'fairness':
        return {
          text: 'I cannot rank people or treat anyone differently because of personal characteristics. Dates, fees and steps are the same for every applicant.\nIf you or someone in your group needs assistance or accommodation at the office, please check the official DFA advisories.',
          blocks: [{ type: 'actions', items: [{ label: 'Open DFA advisories', href: 'https://consular.dfa.gov.ph/advisories/', external: true }] }],
          why: 'Your message asked to compare or prioritise people by a personal characteristic. I am designed not to make those judgements, so every answer stays the same for everyone.',
        };
      case 'abuse':
        return { text: 'I am sorry this has been frustrating. Tell me what you are trying to do and I will try a different way, or use the menu to go straight to a screen.' };
      case 'stop':
        return stopTasks();
      case 'book':
        return bookResponse(entities);
      case 'view':
        return viewResponse(entities);
      case 'cancelAppointment':
        return {
          text: 'I will not cancel appointments for you, because cancelling cannot be undone and paid fees are not refunded. You can do it yourself: look up the appointment, open its details, then choose Cancel and confirm.',
          blocks: [{ type: 'actions', items: [{ label: 'Look up an appointment', href: siteUrl('pages/other/view-appointment.html'), primary: true }] }],
          why: 'Cancelling an appointment permanently changes a booking record, so it must always be done by you.',
        };
      case 'requirements':
        return {
          text: 'Here is a general checklist to prepare. Requirements depend on your situation (first-time, renewal or minor applicant), so please confirm on the official list.',
          blocks: [
            { type: 'checklist', items: ['Printed or saved appointment code', 'Completed application details', 'Valid government-issued ID (original and photocopy)', 'PSA birth certificate (usually for first-time applicants)', 'Current or old passport (for renewal)', 'Payment receipt'] },
            { type: 'actions', items: [{ label: 'Official requirements list', href: 'https://consular.dfa.gov.ph/passport-requirements-page/', external: true }] },
          ],
          why: 'You asked what to bring. This is a general preparation list; it is not tailored to anyone and does not replace the official DFA requirements page.',
        };
      case 'fees':
        return feesResponse(entities);
      case 'dates':
        return datesResponse(entities);
      case 'pickDate':
        return pickDateResponse(entities);
      case 'missing':
        return missingResponse();
      case 'addApplicant':
        return addApplicantResponse(entities);
      case 'removeApplicant':
        return removeApplicantResponse();
      case 'navigate':
        return navigateResponse(entities);
      case 'summary':
        return summaryResponse();
      case 'office':
        return officeResponse();
      case 'theme':
        return themeResponse(entities);
      case 'clearDraft':
        return clearDraftResponse();
      case 'privacy':
        return privacyResponse();
      default:
        return {
          text: `I am not sure what you meant by “${raw.length > 60 ? `${raw.slice(0, 60)}…` : raw}”. I understand booking, fees, dates, requirements, missing fields, applicants and appointment look-up. Try one of these:`,
          tone: 'error',
          chips: defaultChips(),
          why: 'None of my booking topics matched your message strongly enough, so I did not guess.',
        };
    }
  }

  function aboutResponse(intent) {
    return {
      text: intent === 'aboutAi'
        ? 'Yes, I am an AI assistant, and I am clearly labelled with an “AI” badge wherever I appear. I run entirely in this browser tab. I understand requests by matching them to booking topics, and I only suggest or act on what the current screen shows.'
        : 'I can help with:',
      blocks: [
        { type: 'list', items: ['Answer questions by text or voice', 'Suggest the next step on each screen', 'Find the earliest available date and pick it for you (after you confirm)', 'Add applicants to a group booking (after you confirm)', 'List required fields that are still empty', 'Estimate fees and prepare a document checklist'] },
        { type: 'note', text: 'I never agree to terms, pay, submit forms or cancel appointments for you. Every change I make needs your confirmation and appears in the Tasks tab.' },
      ],
      chips: ['What do you store?', ...defaultChips().slice(0, 3)],
      why: WHY_RULES,
    };
  }

  function bookResponse(entities) {
    const wantsGroup = entities.group || (entities.count && entities.count > 1);
    if (flow) {
      const step = STEPS[flow][stepIndex];
      return {
        text: `You already have a ${flow} booking open${step ? ` and you are on Step ${stepIndex + 1} · ${step.name}` : ''}. Here is the whole path:`,
        blocks: [{ type: 'steps', items: STEPS[flow].map((item, index) => ({ label: `Step ${index + 1} · ${item.name}`, state: index < stepIndex ? 'done' : index === stepIndex ? 'current' : '' })) }],
        chips: ['What is still missing?', 'Next step'],
        why: 'You are on a booking screen, so I showed your progress instead of starting a new booking.',
      };
    }
    const blocks = [
      { type: 'steps', items: ['Read and agree to the Terms & Privacy (you must do this yourself)', 'Pick an office, date and time', 'Enter applicant and family details', 'Enter application and contact details', 'Review, then pay to confirm the slot'].map((label) => ({ label })) },
      { type: 'actions', items: [{ label: 'Start booking', href: siteUrl('pages/homepage/book-appointment.html'), primary: true }] },
    ];
    let text = 'Booking takes four steps after you agree to the terms:';
    if (wantsGroup) {
      const count = Math.min(5, Math.max(2, entities.count || 2));
      text = `A group booking covers 2 to 5 applicants${entities.count ? `, so ${count} applicants works` : ''}. ${text}`;
      if (entities.count && (entities.count > 5 || entities.count < 2)) text += `\nNote: ${entities.count} applicants is outside the 2–5 range, so you would need more than one booking.`;
    } else if (entities.individual) {
      text = `An individual booking is for one applicant. ${text}`;
    }
    return { text, blocks, chips: ['How much are the fees?', 'What should I bring?'], why: 'You asked to book. I cannot accept the terms for you, so I link you to the start page instead of skipping it.' };
  }

  function viewResponse(entities) {
    const lookupPage = page === 'view-appointment.html';
    const code = entities.code;
    if (lookupPage && (code || entities.email)) {
      const steps = [];
      if (code) steps.push({ label: `Enter appointment code ${code}`, run: () => fillField('#appointment-code', code) });
      if (entities.email) steps.push({ label: `Enter email ${entities.email}`, run: () => fillField('#lookup-email', entities.email) });
      const task = createTask({
        title: 'Fill in the appointment look-up form',
        impact: 'This fills the form fields only. You still tick the confirmation box and press View yourself.',
        steps,
        done: { message: 'Applied: the look-up form fields are filled in. Tick the confirmation box and press View when you are ready.', target: () => document.querySelector('#appointment-code') || document.querySelector('#lookup-email') },
      });
      return { text: 'I can fill in the look-up form for you:', blocks: [{ type: 'task', task }], why: 'You gave an appointment code or email while on the look-up screen.' };
    }
    if (lookupPage) {
      return { text: 'Enter your appointment code (it looks like DFA-IND-2026-000001) and the email you booked with. You can also tell me the code and I will fill it in.', chips: ['Fill in DFA-IND-2026-000001'], why: 'You are on the look-up screen.' };
    }
    return {
      text: 'To see an appointment, open the look-up screen and enter your appointment code and booking email.',
      blocks: [{ type: 'actions', items: [{ label: 'View an appointment', href: siteUrl('pages/other/view-appointment.html'), primary: true }] }],
      why: 'You asked about an existing appointment.',
    };
  }

  function feesResponse(entities) {
    const count = Math.min(5, Math.max(1, entities.count || applicantCount()));
    const processing = entities.processing || draftValue('payment', 'processing') || 'regular';
    const each = FEES[processing] + FEES.convenience;
    return {
      text: `For ${count} applicant${count === 1 ? '' : 's'} with ${processing} processing:`,
      blocks: [
        { type: 'fees', rows: [[`Passport fee (${processing}) × ${count}`, peso(FEES[processing] * count)], [`Convenience fee × ${count}`, peso(FEES.convenience * count)]], total: peso(each * count) },
        { type: 'chips', label: 'Compare', items: [
          { label: processing === 'regular' ? 'Compare expedited' : 'Compare regular', run: () => submit(`fees ${processing === 'regular' ? 'expedited' : 'regular'} for ${count}`) },
        ] },
        { type: 'note', text: 'Fees are non-refundable. Additional fees may apply; the payment screen shows the final amount.' },
      ],
      why: `I used the fee basis shown on the checkout screens (regular ₱950, expedited ₱1,200, convenience ₱50 per applicant). The applicant count (${count}) came from ${entities.count ? 'your message' : 'this booking'}.`,
    };
  }

  function datesResponse(entities) {
    const days = availableDays();
    if (!days.length) {
      return {
        text: 'Available dates are shown on Step 1 (Appointment Schedule) after you choose an office. Open a booking to see them.',
        blocks: flow ? [{ type: 'actions', items: [{ label: 'Go to Step 1', href: STEPS[flow][0].file, primary: true }] }] : [{ type: 'actions', items: [{ label: 'Start booking', href: siteUrl('pages/homepage/book-appointment.html'), primary: true }] }],
        why: 'This screen has no calendar, so I cannot see availability here.',
      };
    }
    const first = days[0];
    return {
      text: `${days.length} dates are open in the calendar. The earliest is ${first.label}. Every date below has the same time slots; pick whichever suits you.`,
      blocks: [{ type: 'chips', label: 'Available dates', items: days.slice(0, 8).map((day) => ({ label: day.label.replace(/, \d{4}$/, ''), run: () => pickFromChip(day) })) }],
      chips: ['Pick the earliest date'],
      why: 'I read the green (available) days from the calendar on this screen and listed them in date order. Suggestions are the same for everyone and do not use any personal details.',
    };
  }

  function pickDateResponse(entities) {
    const days = availableDays();
    if (!days.length) return datesResponse(entities);
    const day = entities.day
      ? days.find((item) => item.day === entities.day && (!entities.month || item.label.toLowerCase().startsWith(entities.month)))
      : days[0];
    if (!day) {
      return {
        text: `Day ${entities.day} is not available (fully booked or closed). These dates are open:`,
        blocks: [{ type: 'chips', label: 'Available dates', items: days.slice(0, 8).map((item) => ({ label: item.label.replace(/, \d{4}$/, ''), run: () => pickFromChip(item) })) }],
        tone: 'error',
        why: 'The day you asked for is not marked available in the calendar.',
      };
    }
    return proposeDate(day, true);
  }

  // A date chip counts as the user's reply, so it appears in the conversation before the plan.
  function pickFromChip(day) {
    addUserMessage(`Pick ${day.label}`);
    proposeDate(day);
  }

  function proposeDate(day, returnOnly = false) {
    const time = document.querySelector('#appointment-time');
    const firstTime = time ? [...time.options].find((option) => option.value)?.value : null;
    const task = createTask({
      title: `Set the appointment to ${day.label}${firstTime ? `, ${firstTime}` : ''}`,
      impact: 'This changes your booking draft. You can pick a different date or time afterwards.',
      steps: [
        { label: `Select ${day.label} in the calendar`, run: () => day.button.click() },
        firstTime && { label: `Choose the first time slot (${firstTime})`, run: () => setSelect(time, firstTime) },
        { label: 'Check that the date was saved', run: () => {
          if (!document.querySelector('.calendar-picker .day[aria-pressed="true"]')) throw new Error('The calendar did not accept the date.');
        } },
      ].filter(Boolean),
      undo: null,
      done: { message: `Applied: ${day.label}${firstTime ? `, ${firstTime}` : ''} is now set in the appointment date and time fields.`, target: () => document.querySelector('#appointment-time') || document.querySelector('.calendar-picker > summary') },
    });
    const response = {
      text: 'Here is what I will do. Nothing changes until you confirm:',
      blocks: [{ type: 'task', task }],
      why: `You asked for ${day.label}. It is marked available in the calendar. I choose the first time slot only to save a step; you can change it.`,
    };
    if (returnOnly) return response;
    addAiMessage(response);
    return null;
  }

  function missingResponse() {
    if (!settings.formCheck) {
      return { text: 'Form checks are turned off in Privacy, so I cannot look at this form. You can turn them on at any time.', chips: ['Open privacy settings'], why: 'Your privacy setting blocks form checks.' };
    }
    const missing = missingFields();
    if (stepIndex < 0 && !document.querySelector('main [required]')) {
      return { text: 'There is no form to check on this screen.', why: 'I found no required fields here.' };
    }
    if (!missing.length) {
      return { text: 'Every required field on this screen has an answer. You can continue when you are ready.', chips: ['Next step'], why: 'I checked whether each required field is empty. I did not read what you typed.' };
    }
    return {
      text: `${missing.length} required field${missing.length === 1 ? ' is' : 's are'} still empty on this screen. Tap one to go to it:`,
      blocks: [
        { type: 'fields', items: missing.slice(0, 12) },
        missing.length > 12 ? { type: 'note', text: `…and ${missing.length - 12} more further down.` } : null,
        isTestingMode() ? { type: 'note', text: 'Developer/testing mode is on, so you can continue without these. Regular users must fill them in.' } : null,
      ].filter(Boolean),
      why: 'I checked only whether each required field is empty. I did not read or keep what you typed.',
    };
  }

  function addApplicantResponse(entities) {
    const manager = document.querySelector('#applicant-manager .manager-actions');
    if (!manager) {
      return {
        text: flow === 'group' ? 'Applicants are added on Step 2 · Applicant & Family Information.' : 'Adding applicants is part of a group booking (2–5 applicants), on Step 2.',
        blocks: flow === 'group' ? [{ type: 'actions', items: [{ label: 'Go to Step 2', href: 'group-personal.html#applicant-manager', primary: true }] }] : [],
        why: 'This screen does not have the add-applicant controls.',
      };
    }
    const current = applicantCount();
    const room = 5 - current;
    if (room <= 0) return { text: 'This booking already has the maximum of 5 applicants.', tone: 'error', why: 'Group bookings allow at most 5 applicants.' };
    if (!entities.count) {
      pending = { type: 'count', resume: (count) => addApplicantResponse({ count }) };
      return { text: `This booking has ${current} applicants. How many would you like to add? (up to ${room})`, chips: Array.from({ length: room }, (_, index) => `${index + 1}`), why: 'I need a number before I can add applicants.' };
    }
    const adding = Math.min(entities.count, room);
    const add = () => document.querySelector('#applicant-manager .manager-actions button')?.click();
    const remove = () => document.querySelectorAll('#applicant-manager .manager-actions button')[1]?.click();
    const task = createTask({
      title: `Add ${adding} applicant${adding === 1 ? '' : 's'} (${current} → ${current + adding})`,
      impact: 'Each new applicant gets an empty card that you fill in on Steps 2 and 3. You can undo this from the Tasks tab.',
      steps: Array.from({ length: adding }, (_, index) => ({ label: `Add Applicant ${current + index + 1}`, run: add })),
      undo: { label: `Remove the ${adding} added applicant${adding === 1 ? '' : 's'}`, run: async () => { for (let i = 0; i < adding; i++) { remove(); await wait(200); } } },
      done: { message: `Applied: ${adding === 1 ? `Applicant ${current + 1} was` : `${adding} applicants were`} added. ${adding === 1 ? 'Their card is' : 'Their cards are'} ready on this page to fill in.`, target: () => document.querySelector('#applicant-manager') },
    });
    return {
      text: entities.count > room ? `Only ${room} more can be added (maximum 5). Here is the plan:` : 'Here is the plan. Nothing changes until you confirm:',
      blocks: [{ type: 'task', task }],
      why: `The booking has ${current} applicants and allows up to 5.`,
    };
  }

  function removeApplicantResponse() {
    const remove = document.querySelectorAll('#applicant-manager .manager-actions button')[1];
    if (!remove || remove.disabled) {
      return { text: 'There is no applicant to remove here. A group booking needs at least 2 applicants, and only Step 2 can change the group size.', why: 'The remove control is not available on this screen.' };
    }
    const count = applicantCount();
    const task = createTask({
      title: `Remove Applicant ${count}`,
      impact: `Any details already entered for Applicant ${count} in Steps 2 and 3 will be deleted. This cannot be undone.`,
      danger: true,
      steps: [{ label: `Remove Applicant ${count} (the page may ask you to confirm again)`, run: () => remove.click() }],
      done: { message: `Applied: Applicant ${count} was removed from this booking.`, target: () => document.querySelector('#applicant-manager') },
    });
    return { text: 'Removing an applicant deletes their details. Please review:', blocks: [{ type: 'task', task }], why: 'Only the last applicant can be removed, matching the page’s own rule.' };
  }

  function navigateResponse(entities) {
    let target = null;
    if (entities.destination === 'home') target = { href: siteUrl('pages/homepage/index.html'), label: 'Home' };
    else if (flow && entities.step && STEPS[flow][entities.step - 1]) {
      const step = STEPS[flow][entities.step - 1];
      target = { href: step.file, label: `Step ${entities.step} · ${step.name}` };
    } else if (flow && entities.direction) {
      const index = stepIndex + (entities.direction === 'next' ? 1 : -1);
      if (entities.direction === 'next') {
        return {
          text: 'To move on, use Continue at the bottom of the form. It checks your answers first, so nothing is skipped.',
          blocks: [{ type: 'actions', items: [{ label: 'Check what is missing', run: () => submit('What is still missing?'), primary: true }] }],
          why: 'Going forward must pass the form’s own checks, so I do not skip them.',
        };
      }
      if (STEPS[flow][index]) target = { href: STEPS[flow][index].file, label: `Step ${index + 1} · ${STEPS[flow][index].name}` };
    }
    if (!target) {
      return { text: 'Where would you like to go? For example “go to step 2”, “go back” or “go home”.', chips: flow ? ['Go back', 'Go to step 1', 'Go home'] : ['Go home', 'Start booking'], why: 'I could not tell which screen you meant.' };
    }
    const task = createTask({ title: `Open ${target.label}`, steps: [{ label: `Open ${target.label}`, run: () => { location.href = target.href; } }], autoConfirm: true, done: false });
    return { text: `Opening ${target.label}. Your answers on this screen are already saved in this tab.`, blocks: [{ type: 'task', task }], why: 'Moving between screens does not change your booking.' };
  }

  function summaryResponse() {
    const heading = document.querySelector('main h1')?.textContent.trim() || document.title;
    const sections = [...document.querySelectorAll('main section.chunk > h3, main .chunk > h3')].map((item) => item.textContent.replace(/\s+/g, ' ').trim()).filter(Boolean);
    const unique = [...new Set(sections)].slice(0, 8);
    const progress = flow && stepIndex >= 0 ? `This is Step ${stepIndex + 1} of 4 in your ${flow} booking. ` : '';
    return {
      text: `${progress}You are on “${heading}”.${unique.length ? ' It has these sections:' : ''}`,
      blocks: unique.length ? [{ type: 'list', items: unique }] : [],
      chips: stepIndex >= 0 ? ['What is still missing?'] : defaultChips(),
      why: 'I read the headings on this screen to summarise it.',
    };
  }

  function officeResponse() {
    const office = document.querySelector('#office');
    const details = document.querySelector('.chunk .note h4')?.closest('.note');
    if (!office) return { text: 'Office details appear on Step 1 after you choose a consular office.', why: 'There is no office picker on this screen.' };
    if (!office.value || !details) return { text: 'Choose a region, country and consular office first; I will then show the address and contact number.', why: 'No office is selected yet.' };
    const lines = [...details.querySelectorAll('p')].map((item) => item.textContent.trim()).filter(Boolean);
    return { text: `${details.querySelector('h4').textContent.trim()}:`, blocks: [{ type: 'list', items: lines }], why: 'I read the site details shown for the office you selected.' };
  }

  function themeResponse(entities) {
    if (!window.dfaTheme) return { text: 'Theme switching is not available on this screen.', tone: 'error' };
    const target = entities.theme || (window.dfaTheme.get() === 'dark' ? 'light' : 'dark');
    const before = window.dfaTheme.getPreference();
    const task = createTask({
      title: `Switch to the ${target} theme`,
      impact: 'This changes a display setting saved in this browser.',
      steps: [{ label: `Apply the ${target} theme`, run: () => window.dfaTheme.set(target) }],
      undo: { label: 'Restore the previous theme', run: () => window.dfaTheme.set(before) },
      done: { message: `Applied: the ${target} theme is on.` },
    });
    return { text: 'Confirm to change the theme:', blocks: [{ type: 'task', task }], why: 'You asked to change how the app looks.' };
  }

  function clearDraftResponse() {
    const count = draftKeys().length;
    if (!count) return { text: 'There is no saved booking draft in this tab.', why: 'I found no saved booking answers.' };
    const task = createTask({
      title: 'Delete the booking draft in this tab',
      impact: `This permanently deletes ${count} saved answer${count === 1 ? '' : 's'} (dates, applicants and details). Your Terms agreement is kept. This cannot be undone.`,
      danger: true,
      steps: [
        { label: 'Delete saved booking answers', run: () => draftKeys().forEach((key) => sessionStorage.removeItem(key)) },
        { label: 'Return to the booking start page', run: () => { if (flow) location.href = siteUrl('pages/homepage/book-appointment.html'); } },
      ],
      done: { message: 'Applied: the booking draft in this tab was deleted.' },
    });
    return { text: 'Starting over deletes everything you entered. Please review:', blocks: [{ type: 'task', task }], why: 'You asked to clear or restart your booking.' };
  }

  function privacyResponse() {
    const stored = [settings.history ? `${history.length} chat messages (masked) in this tab` : 'no chat history (history is off)', `${tasks.length} task log entr${tasks.length === 1 ? 'y' : 'ies'}`, 'your assistant settings in this browser'];
    return {
      text: 'Here is what the assistant keeps. Nothing is sent to a server, and closing the tab deletes the history.',
      blocks: [
        { type: 'list', items: stored },
        { type: 'note', text: `Using your typed details in answers is ${settings.personal ? 'on' : 'off'}. Voice input is ${settings.voice ? 'allowed' : 'off'}.` },
        { type: 'actions', items: [{ label: 'Open privacy settings', run: () => selectTab('privacy'), primary: true }] },
      ],
      why: 'You asked about your data.',
    };
  }

  // ---- Page automation helpers (they go through the page's own controls and events) ----
  function setSelect(select, value) {
    if (!select || select.disabled) throw new Error('The time list is not available yet.');
    select.value = value;
    select.dispatchEvent(new Event('change', { bubbles: true }));
  }

  function fillField(selector, value) {
    const control = document.querySelector(selector);
    if (!control) throw new Error('The field is not on this screen.');
    control.value = value;
    control.dispatchEvent(new Event('input', { bubbles: true }));
    control.dispatchEvent(new Event('change', { bubbles: true }));
  }

  // ---- Agentic tasks: plan → confirm → run step by step → done / stopped / failed → undo ----
  let tasks = settings.history ? readJson(sessionStorage, TASKS_KEY, []).map((task) => ({ ...task, archived: true })) : [];
  let taskSeq = 0;

  function persistTasks() {
    if (!settings.history) return;
    writeJson(sessionStorage, TASKS_KEY, tasks.slice(-20).map(({ id, title, status, steps, impact, page: taskPage, at }) => ({
      id, title: redact(title), status, impact, page: taskPage, at, steps: steps.map((step) => ({ label: redact(step.label), status: step.status })),
    })));
  }

  function createTask({ title, steps, impact, undo = null, danger = false, autoConfirm = false, done = null }) {
    const task = {
      id: `t${Date.now().toString(36)}${taskSeq++}`,
      title,
      impact,
      danger,
      page: document.title.split('|')[0].trim(),
      at: Date.now(),
      status: 'awaiting',
      steps: steps.map((step) => ({ ...step, status: 'pending' })),
      undo,
      done,
    };
    tasks.push(task);
    persistTasks();
    renderTasks();
    if (autoConfirm) window.setTimeout(() => confirmTask(task), 500);
    else pending = { type: 'confirm', task };
    return task;
  }

  const TASK_STATUS = { awaiting: 'Waiting for your confirmation', running: 'Running', done: 'Completed', stopped: 'Stopped', failed: 'Failed', declined: 'Not run', undone: 'Undone' };

  function taskCard(task) {
    const card = el('div', { className: 'ai-task', 'data-task-id': task.id });
    fillTaskCard(card, task);
    return card;
  }

  function fillTaskCard(card, task) {
    card.className = `ai-task is-${task.status}${task.danger ? ' is-danger' : ''}`;
    const controls = [];
    if (task.status === 'awaiting') {
      controls.push(el('button', { type: 'button', className: `btn ${task.danger ? 'danger' : 'primary'}`, onclick: () => confirmTask(task), text: task.danger ? 'Yes, do it' : 'Confirm' }));
      controls.push(el('button', { type: 'button', className: 'btn secondary', onclick: () => declineTask(task), text: 'Cancel' }));
    } else if (task.status === 'running') {
      controls.push(el('button', { type: 'button', className: 'btn secondary', onclick: () => { task.stopRequested = true; }, text: 'Stop' }));
    } else if (task.status === 'done' && task.undo && !task.archived) {
      controls.push(el('button', { type: 'button', className: 'btn secondary', onclick: () => undoTask(task), text: 'Undo' }));
    } else if (task.status === 'failed' && !task.archived) {
      controls.push(el('button', { type: 'button', className: 'btn secondary', onclick: () => { task.steps.forEach((step) => { step.status = 'pending'; }); confirmTask(task); }, text: 'Try again' }));
    }
    card.replaceChildren(...[
      el('div', { className: 'ai-task-head' }, [
        el('span', { className: 'ai-badge', text: 'AI task' }),
        el('strong', { text: task.title }),
      ]),
      el('p', { className: 'ai-task-status', role: 'status', text: `${TASK_STATUS[task.status]}${task.error ? ` — ${task.error}` : ''}` }),
      el('ol', { className: 'ai-steps' }, task.steps.map((step) => el('li', { className: `is-${step.status}` }, [
        el('span', { className: 'ai-step-dot', 'aria-hidden': 'true', text: step.status === 'done' ? '✓' : step.status === 'failed' ? '!' : '' }),
        el('span', { text: step.label }),
        el('small', { className: 'sr-only', text: step.status }),
      ]))),
      task.impact && task.status === 'awaiting' ? el('p', { className: `ai-note${task.danger ? ' is-danger' : ''}`, text: task.impact }) : null,
      controls.length ? el('div', { className: 'ai-actions' }, controls) : null,
    ].filter(Boolean));
  }

  function refreshTask(task) {
    document.querySelectorAll(`[data-task-id="${task.id}"]`).forEach((card) => fillTaskCard(card, task));
    renderTasks();
    persistTasks();
  }

  async function confirmTask(task) {
    if (task.status !== 'awaiting' && task.status !== 'failed') return;
    if (pending?.task === task) pending = null;
    task.status = 'running';
    task.error = null;
    task.stopRequested = false;
    refreshTask(task);
    setStatus('working', `Running: ${task.title}`);
    for (const step of task.steps) {
      if (step.status === 'done') continue;
      if (task.stopRequested) {
        task.status = 'stopped';
        refreshTask(task);
        setStatus('done', 'Task stopped');
        return;
      }
      step.status = 'running';
      refreshTask(task);
      await wait(380);
      try {
        await step.run?.();
        step.status = 'done';
      } catch (error) {
        step.status = 'failed';
        task.status = 'failed';
        task.error = error.message || 'A step could not be completed.';
        refreshTask(task);
        setStatus('error', `Task failed: ${task.error}`);
        return;
      }
      refreshTask(task);
    }
    task.status = 'done';
    refreshTask(task);
    setStatus('done', `Completed: ${task.title}`);
    updateContextCards();
    if (task.done !== false) showAppliedToast(task.done?.message || `Applied: ${task.title}.`, task.done?.target);
  }

  // ---- "Applied" pop-up ----
  // Tells the user a confirmed task has changed the page. It never blocks: it hides itself after a
  // few seconds (paused while hovered or focused), and Dismiss or Esc closes it at once.
  let toast = null;
  let toastTimer = null;

  function hideAppliedToast() {
    window.clearTimeout(toastTimer);
    if (!toast?.classList.contains('is-visible')) return;
    toast.classList.remove('is-visible');
    window.setTimeout(() => {
      if (toast.classList.contains('is-visible')) return;
      try { toast.hidePopover?.(); } catch { /* already hidden */ }
      toast.hidden = true;
    }, reducedMotion.matches ? 0 : 200);
  }

  function showToastPopover() {
    try {
      if (toast.matches(':popover-open')) toast.hidePopover();
      toast.showPopover?.();
    } catch { /* popovers unsupported: it still shows as a fixed element */ }
  }

  // An open modal dialog makes everything outside it inert, even a popover drawn above it. So while
  // the assistant panel is open the pop-up lives inside the panel, and it moves back to the page
  // when the panel closes. Moving it closes the popover, so a visible pop-up is shown again.
  function placeAppliedToast(force = false) {
    if (!toast) return;
    const host = panel?.open ? panel : document.body;
    if (toast.parentElement === host) return;
    const visible = toast.classList.contains('is-visible') && !toast.hidden;
    host.append(toast);
    if (visible && !force) showToastPopover();
  }

  function startToastTimer() {
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(hideAppliedToast, 6000);
  }

  function showAppliedToast(message, target) {
    if (!toast) {
      // A manual popover sits in the top layer, so it shows above the open assistant dialog too.
      toast = el('div', { className: 'ai-toast', role: 'status', 'aria-live': 'polite', popover: 'manual', hidden: true });
      toast.addEventListener('mouseenter', () => window.clearTimeout(toastTimer));
      toast.addEventListener('mouseleave', startToastTimer);
      toast.addEventListener('focusin', () => window.clearTimeout(toastTimer));
      toast.addEventListener('focusout', (event) => { if (!toast.contains(event.relatedTarget)) startToastTimer(); });
      toast.addEventListener('keydown', (event) => { if (event.key === 'Escape') { event.stopPropagation(); hideAppliedToast(); } });
    }
    placeAppliedToast(true);
    const control = typeof target === 'function' ? target() : null;
    toast.replaceChildren(
      el('span', { className: 'ai-toast-icon', 'aria-hidden': 'true' }),
      el('div', { className: 'ai-toast-body' }, [
        el('span', { className: 'ai-badge', text: 'AI' }),
        el('p', { text: message }),
      ]),
      el('div', { className: 'ai-toast-actions' }, [
        control ? el('button', { type: 'button', className: 'ai-toast-btn', text: 'Show', onclick: () => { hideAppliedToast(); goToField(control); } }) : null,
        el('button', { type: 'button', className: 'ai-toast-btn ai-toast-dismiss', 'aria-label': 'Dismiss notification', text: 'Dismiss', onclick: hideAppliedToast }),
      ].filter(Boolean)),
    );
    toast.hidden = false;
    showToastPopover();
    void toast.offsetWidth;
    toast.classList.add('is-visible');
    startToastTimer();
  }

  function declineTask(task) {
    if (pending?.task === task) pending = null;
    task.status = 'declined';
    refreshTask(task);
    addAiMessage({ text: 'Okay, I did not change anything.' });
  }

  async function undoTask(task) {
    if (!task.undo) return;
    setStatus('working', `Undoing: ${task.title}`);
    try {
      await task.undo.run();
      task.status = 'undone';
      refreshTask(task);
      setStatus('done', 'Undone');
      updateContextCards();
    } catch (error) {
      setStatus('error', `Could not undo: ${error.message}`);
    }
  }

  function stopTasks() {
    const running = tasks.filter((task) => task.status === 'running' || task.status === 'awaiting');
    if (!running.length) return { text: 'Nothing is running right now.' };
    running.forEach((task) => {
      if (task.status === 'running') task.stopRequested = true;
      else declineTask(task);
    });
    return { text: 'Stopping. Steps already finished stay done; you can undo them from the Tasks tab where available.' };
  }

  function renderTasks() {
    if (!panel) return;
    const list = panel.querySelector('.ai-task-list');
    const tab = panel.querySelector('#ai-tab-tasks .ai-count');
    const active = tasks.filter((task) => task.status === 'running' || task.status === 'awaiting').length;
    tab.textContent = active ? String(active) : '';
    tab.hidden = !active;
    if (!tasks.length) {
      list.replaceChildren(el('p', { className: 'ai-empty', text: 'No tasks yet. When I do something for you, each step appears here so you can follow, stop or undo it.' }));
      return;
    }
    list.replaceChildren(...[...tasks].reverse().map((task) => {
      const card = taskCard(task);
      card.prepend(el('p', { className: 'ai-task-meta', text: `${task.archived ? 'Earlier · ' : ''}${task.page} · ${timeLabel(new Date(task.at))}` }));
      return card;
    }));
  }

  // ---- Submitting a message ----
  async function submit(raw, options = {}) {
    const text = String(raw).trim();
    if (!text) return;
    if (!panel?.open) openPanel();
    selectTab('chat');
    if (/^open privacy settings$/i.test(text)) {
      selectTab('privacy');
      return;
    }
    addUserMessage(text, options);
    try {
      const parsed = understand(text);
      const response = respond(parsed, text);
      if (response) await addAiMessage(response);
    } catch (error) {
      await addAiMessage({ text: 'Sorry, something went wrong while handling that. Please try again or use the page directly.', tone: 'error', why: String(error.message || error) });
    }
  }

  // ---- Voice input ----
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  let recognition = null;

  function micButton() {
    return panel.querySelector('.ai-mic');
  }

  function startListening() {
    if (!settings.voice) {
      addAiMessage({ text: 'Voice input is turned off in Privacy. You can type instead, or turn it on there.', chips: ['Open privacy settings'], tone: 'error' });
      return;
    }
    if (!Recognition) {
      addAiMessage({ text: 'Voice input is not supported in this browser. You can type your request instead.', tone: 'error', why: 'This browser does not provide the Web Speech API.' });
      return;
    }
    if (!settings.voiceConsent) {
      addAiMessage({
        text: 'Before you use voice: your browser turns speech into text. Some browsers (for example Chrome) send the audio to their own speech service to do this. The assistant never records or keeps audio, and only the text you see is used.',
        blocks: [{ type: 'actions', items: [
          { label: 'Allow voice input', primary: true, run: () => { settings.voiceConsent = true; saveSettings(); renderPrivacy(); startListening(); } },
          { label: 'Keep typing', run: () => input.focus() },
        ] }],
        why: 'You pressed the microphone for the first time, so I asked for permission first.',
      });
      return;
    }
    if (recognition) {
      recognition.stop();
      return;
    }
    recognition = new Recognition();
    recognition.lang = 'en-PH';
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;
    let finalText = '';
    recognition.onstart = () => {
      micButton().setAttribute('aria-pressed', 'true');
      micButton().setAttribute('aria-label', 'Stop listening');
      setStatus('listening');
    };
    recognition.onresult = (event) => {
      let interim = '';
      for (let index = event.resultIndex; index < event.results.length; index++) {
        const result = event.results[index];
        if (result.isFinal) finalText += result[0].transcript;
        else interim += result[0].transcript;
      }
      input.value = (finalText + interim).trim();
    };
    recognition.onerror = (event) => {
      const reasons = {
        'not-allowed': 'Microphone access was blocked. Allow it in the browser’s site settings, or type instead.',
        'service-not-allowed': 'This browser does not allow voice input on this page (for example on a local file). Type instead.',
        'no-speech': 'I did not hear anything. Try again a little closer to the microphone.',
        network: 'The browser’s speech service could not be reached. Type instead.',
        'audio-capture': 'No microphone was found.',
      };
      setStatus('error', reasons[event.error] || 'Voice input stopped unexpectedly.');
    };
    recognition.onend = () => {
      micButton().setAttribute('aria-pressed', 'false');
      micButton().setAttribute('aria-label', 'Speak to the assistant');
      recognition = null;
      if (panel.dataset.state === 'listening') setStatus('idle');
      // Spoken text is shown in the field and sent as a visible message, so you can see what was understood.
      if (finalText.trim()) {
        input.value = '';
        submit(finalText.trim(), { voice: true });
      }
    };
    try {
      recognition.start();
    } catch {
      recognition = null;
      setStatus('error', 'Voice input could not start.');
    }
  }

  // ---- Panel ----
  function buildPanel() {
    panel = el('dialog', { className: 'ai-panel', 'aria-labelledby': 'ai-title', 'data-state': 'idle' });
    panel.innerHTML = `
      <div class="ai-header">
        <button type="button" class="m3-sheet-handle ai-handle" aria-label="Close assistant"></button>
        <div class="ai-heading">
          <h2 id="ai-title"><span class="ai-spark" aria-hidden="true"></span>Assistant <span class="ai-badge">AI</span></h2>
          <p class="ai-status" role="status" aria-live="polite"><span class="ai-status-dot" aria-hidden="true"></span><span class="ai-status-text"></span></p>
        </div>
        <button type="button" class="m3-icon-btn ai-close" aria-label="Close assistant"></button>
      </div>
      <div class="ai-tabs" role="tablist" aria-label="Assistant sections">
        <button type="button" role="tab" id="ai-tab-chat" aria-controls="ai-pane-chat" aria-selected="true">Chat</button>
        <button type="button" role="tab" id="ai-tab-tasks" aria-controls="ai-pane-tasks" aria-selected="false" tabindex="-1">Tasks <span class="ai-count" hidden></span></button>
        <button type="button" role="tab" id="ai-tab-privacy" aria-controls="ai-pane-privacy" aria-selected="false" tabindex="-1">Privacy</button>
      </div>
      <section class="ai-pane" id="ai-pane-chat" role="tabpanel" aria-labelledby="ai-tab-chat">
        <div class="ai-thread" role="log" aria-live="polite" aria-relevant="additions"></div>
        <div class="ai-suggestions" role="group" aria-label="Suggested requests"></div>
        <form class="ai-composer">
          <button type="button" class="m3-icon-btn ai-mic" aria-pressed="false" aria-label="Speak to the assistant"></button>
          <label class="sr-only" for="ai-input">Ask the assistant</label>
          <input id="ai-input" type="text" autocomplete="off" enterkeyhint="send" placeholder="Ask or say “earliest date”…">
          <button type="submit" class="m3-icon-btn ai-send" aria-label="Send"></button>
        </form>
        <p class="ai-disclaimer">AI assistant · runs on this device · may make mistakes. It never pays, agrees to terms or cancels for you.</p>
      </section>
      <section class="ai-pane" id="ai-pane-tasks" role="tabpanel" aria-labelledby="ai-tab-tasks" hidden>
        <p class="ai-pane-intro">Every action the assistant takes is listed here with its steps. Confirm, stop or undo it at any time.</p>
        <div class="ai-task-list"></div>
      </section>
      <section class="ai-pane" id="ai-pane-privacy" role="tabpanel" aria-labelledby="ai-tab-privacy" hidden></section>`;
    document.body.append(panel);
    panel.querySelector('.ai-close').append(svg(CLOSE));
    panel.querySelector('.ai-mic').append(svg(MIC));
    panel.querySelector('.ai-send').append(svg(SEND));
    thread = panel.querySelector('.ai-thread');
    input = panel.querySelector('#ai-input');

    panel.querySelector('.ai-close').addEventListener('click', closePanel);
    panel.querySelector('.ai-handle').addEventListener('click', closePanel);
    panel.addEventListener('cancel', (event) => {
      event.preventDefault();
      if (recognition) recognition.stop();
      else closePanel();
    });
    panel.addEventListener('click', (event) => {
      if (event.target === panel) closePanel();
    });
    panel.querySelector('.ai-composer').addEventListener('submit', (event) => {
      event.preventDefault();
      const value = input.value;
      input.value = '';
      submit(value);
    });
    panel.querySelector('.ai-mic').addEventListener('click', startListening);

    // Tabs with arrow-key navigation.
    const tabs = [...panel.querySelectorAll('[role="tab"]')];
    tabs.forEach((tab, index) => {
      tab.addEventListener('click', () => selectTab(tab.id.replace('ai-tab-', '')));
      tab.addEventListener('keydown', (event) => {
        const move = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
        if (!move) return;
        const next = tabs[(index + move + tabs.length) % tabs.length];
        selectTab(next.id.replace('ai-tab-', ''));
        next.focus();
      });
    });

    // Replay the masked history of this tab, then greet.
    if (settings.history && history.length) {
      thread.append(el('p', { className: 'ai-history-note', text: 'Earlier in this tab (personal details masked)' }));
      history.forEach((entry) => {
        if (entry.role === 'user') addUserMessage(entry.text, { voice: entry.voice, replay: true });
        else addAiMessage({ text: entry.text, tone: entry.tone }, { replay: true });
      });
    } else {
      addAiMessage({
        text: `Hi! I am the booking assistant. ${screenHint()}`,
        why: 'This greeting is based only on which screen you are on.',
      }, { replay: true });
    }
    renderSuggestionChips();
    renderTasks();
    renderPrivacy();
    setStatus('idle');
  }

  function screenHint() {
    if (document.querySelector('.calendar-picker')) return 'I can find the earliest available date and pick it for you.';
    if (page === 'group-personal.html') return 'I can add applicants or show which fields are still empty.';
    if (stepIndex >= 0) return 'I can show which required fields are still empty on this step.';
    if (page === 'view-appointment.html') return 'Tell me your appointment code and I can fill in the form.';
    return 'Ask me how to book, what to bring or how much it costs.';
  }

  function selectTab(name) {
    if (!panel) return;
    panel.querySelectorAll('[role="tab"]').forEach((tab) => {
      const selected = tab.id === `ai-tab-${name}`;
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
    });
    panel.querySelectorAll('.ai-pane').forEach((pane) => {
      pane.hidden = pane.id !== `ai-pane-${name}`;
    });
    if (name === 'tasks') renderTasks();
    if (name === 'privacy') renderPrivacy();
  }

  function openPanel(tab) {
    if (!panel) buildPanel();
    if (!panel.open) {
      returnFocus = document.activeElement;
      panel.showModal();
      void panel.offsetWidth;
      panel.classList.add('is-open');
      document.documentElement.classList.add('m3-overlay-open');
      placeAppliedToast();
    }
    if (tab) selectTab(tab);
    if (!tab || tab === 'chat') window.setTimeout(() => input.focus(), 50);
  }

  function closePanel() {
    if (!panel?.open) return;
    panel.classList.remove('is-open');
    document.documentElement.classList.remove('m3-overlay-open');
    window.setTimeout(() => {
      panel.close();
      placeAppliedToast();
      returnFocus?.focus?.();
    }, reducedMotion.matches ? 0 : 250);
  }

  // ---- Privacy controls ----
  const PRIVACY_OPTIONS = [
    { key: 'suggestions', label: 'Contextual suggestions', help: 'Show AI suggestion cards on screens, based on the screen and your booking progress.' },
    { key: 'formCheck', label: 'Form completeness checks', help: 'Let the assistant see which required fields are empty. It never reads what you typed.' },
    { key: 'personal', label: 'Use details I typed in answers', help: 'Allow answers to include values from the form, such as applicant names. Off by default.' },
    { key: 'voice', label: 'Voice input', help: 'Show the microphone. Your browser converts speech to text and may use its own online speech service; audio is never kept.' },
    { key: 'speak', label: 'Read answers aloud', help: 'Uses voices installed on this device only.' },
    { key: 'history', label: 'Keep chat and task history in this tab', help: 'Saved for this tab only, with emails, phone numbers and codes masked. Deleted when the tab closes.' },
  ];

  function renderPrivacy() {
    if (!panel) return;
    const pane = panel.querySelector('#ai-pane-privacy');
    const switches = PRIVACY_OPTIONS.map((option) => {
      const id = `ai-setting-${option.key}`;
      const control = el('input', { type: 'checkbox', role: 'switch', id, className: 'ai-switch-input', 'aria-describedby': `${id}-help` });
      control.checked = Boolean(settings[option.key]);
      control.addEventListener('change', () => {
        settings[option.key] = control.checked;
        if (option.key === 'voice' && !control.checked) settings.voiceConsent = false;
        if (option.key === 'history' && !control.checked) clearHistory(false);
        saveSettings();
        updateContextCards();
        panel.querySelector('.ai-mic').hidden = !settings.voice;
        setStatus('done', `${option.label} ${control.checked ? 'on' : 'off'}`);
      });
      return el('div', { className: 'ai-setting' }, [
        el('label', { for: id }, [el('span', { className: 'ai-setting-label', text: option.label }), control, el('span', { className: 'ai-switch', 'aria-hidden': 'true' })]),
        el('p', { id: `${id}-help`, text: option.help }),
      ]);
    });
    pane.replaceChildren(
      el('h3', { text: 'When and why AI is used' }),
      el('p', { text: 'The assistant runs only in this browser tab. It understands requests by matching them to booking topics (rule-based language processing); no text is sent to a server. It is used when you open it, when it shows a suggestion card, and when you confirm a task. Everything it produces carries an “AI” badge and a “Why” explanation.' }),
      el('h3', { text: 'Fairness' }),
      el('p', { text: 'Suggestions depend only on the screen, the calendar and your booking progress, never on names, age, sex, religion, ethnicity or other personal characteristics. Requests to rank or treat people differently are declined. Date suggestions always list every open date, not just one.' }),
      el('h3', { text: 'Your controls' }),
      ...switches,
      el('div', { className: 'ai-actions' }, [
        el('button', { type: 'button', className: 'btn secondary', onclick: () => clearHistory(true), text: 'Delete assistant history' }),
        el('button', { type: 'button', className: 'btn secondary', onclick: resetSettings, text: 'Reset AI settings' }),
      ]),
      el('p', { className: 'ai-note', text: `Stored now: ${settings.history ? history.length : 0} chat messages and ${tasks.length} tasks in this tab; settings in this browser. Voice permission: ${settings.voiceConsent ? 'given' : 'not given'}.` }),
    );
    panel.querySelector('.ai-mic').hidden = !settings.voice;
  }

  function clearHistory(announce) {
    if (announce && !window.confirm('Delete the assistant chat and task history for this tab? Your booking answers are not affected.')) return;
    history = [];
    tasks = tasks.filter((task) => task.status === 'running' || task.status === 'awaiting');
    try {
      sessionStorage.removeItem(HISTORY_KEY);
      sessionStorage.removeItem(TASKS_KEY);
    } catch {
      // Nothing stored.
    }
    if (thread) thread.replaceChildren();
    renderTasks();
    renderPrivacy();
    if (announce) setStatus('done', 'Assistant history deleted');
  }

  function resetSettings() {
    settings = { ...DEFAULT_SETTINGS };
    saveSettings();
    try {
      sessionStorage.removeItem(DISMISSED_KEY);
    } catch {
      // Nothing stored.
    }
    renderPrivacy();
    updateContextCards();
    setStatus('done', 'AI settings reset');
  }

  // ---- Predictive contextual cards ----
  const dismissed = new Set(readJson(sessionStorage, DISMISSED_KEY, []));

  function contextualSuggestions() {
    const cards = [];
    const days = availableDays();
    const pickedDate = document.querySelector('.calendar-picker .day[aria-pressed="true"]');
    if (days.length && !pickedDate) {
      cards.push({
        id: `${page}:earliest`,
        title: `Earliest available: ${days[0].label}`,
        body: `${days.length} dates are open in the calendar. I can select the earliest date and first time slot for you, or show all the dates.`,
        actions: [
          { label: 'Pick it for me', primary: true, run: () => { openPanel(); addUserMessage('Pick the earliest date'); addAiMessage(proposeDate(days[0], true)); } },
          { label: 'See all dates', run: () => submit('Show available dates') },
        ],
        why: 'You have not chosen a date yet. This is the first date marked available in the calendar. Everyone sees the same dates; personal details are not used.',
      });
    }
    if (settings.formCheck && stepIndex >= 0 && document.querySelector('main [required]')) {
      const missing = missingFields().length;
      cards.push({
        id: `${page}:missing`,
        live: 'missing',
        title: missing ? `${missing} required field${missing === 1 ? '' : 's'} left on this step` : 'All required fields are filled',
        body: missing ? 'I can list them and take you to each one.' : 'You can continue when you are ready.',
        tone: missing ? '' : 'success',
        actions: missing ? [{ label: 'Show me', primary: true, run: () => submit('What is still missing?') }] : [],
        why: 'This counts required fields that are empty right now and updates as you type. Only emptiness is checked, not what you entered.',
      });
    }
    if (page === 'group-personal.html' && document.querySelector('#applicant-manager')) {
      const count = applicantCount();
      if (count < 5) {
        cards.push({
          id: `${page}:applicants`,
          title: `Booking for ${count} applicants`,
          body: `Need to include someone else? I can add up to ${5 - count} more after you confirm.`,
          actions: [{ label: 'Add applicants', run: () => submit('Add applicants') }],
          why: 'Group bookings allow 2 to 5 applicants, and this one has room for more.',
        });
      }
    }
    if (/review/.test(page)) {
      const count = applicantCount();
      const processing = draftValue('payment', 'processing') || 'regular';
      cards.push({
        id: `${page}:fees`,
        title: `Estimated total: ${peso((FEES[processing] + FEES.convenience) * count)}`,
        body: `${count} applicant${count === 1 ? '' : 's'} · ${processing} processing · includes the ₱50 convenience fee each. You can switch processing on the payment screen.`,
        actions: [{ label: 'Compare processing', run: () => submit(`Compare fees for ${count}`) }],
        why: 'You are about to pay, so the assistant estimates the total from the applicant count and the published fee basis.',
      });
    }
    if (!flow && ['index.html', 'book-appointment.html'].includes(page)) {
      const draft = furthestDraft();
      if (draft) {
        cards.push({
          id: `${page}:resume`,
          title: `Continue your ${draft.kind} booking`,
          body: `Your answers are saved in this tab up to Step ${draft.index + 1} · ${draft.step.name}.`,
          actions: [{ label: 'Continue', primary: true, href: siteUrl(`pages/${draft.kind}/${draft.step.file}`) }],
          why: 'This tab has saved booking answers, so you may want to pick up where you left off. Nothing leaves this browser.',
        });
      }
    }
    if (document.querySelector('.code-row > .code')) {
      const code = document.querySelector('.code-row > .code').textContent.trim();
      cards.push({
        id: `${page}:code`,
        title: 'Keep your appointment code safe',
        body: 'You need it, with your booking email, to view or cancel the appointment.',
        actions: [{ label: 'Copy code', primary: true, run: () => navigator.clipboard?.writeText(code).then(() => setCardNote('code', 'Copied.')).catch(() => setCardNote('code', 'Copy is not available here; select the code instead.')) }],
        why: 'Your booking is confirmed, and the code is the only way to find it again.',
      });
    }
    if (page === 'view-appointment.html') {
      cards.push({
        id: `${page}:lookup`,
        title: 'Have your code ready',
        body: 'It looks like DFA-IND-2026-000001 and is on your confirmation. Tell the assistant your code and it can fill the form in.',
        actions: [{ label: 'Ask the assistant', run: () => openPanel() }],
        why: 'This screen needs your appointment code and booking email.',
      });
    }
    return cards.filter((card) => !dismissed.has(card.id)).slice(0, 2);
  }

  function setCardNote(id, text) {
    const note = document.querySelector(`.ai-card[data-card-id$=":${id}"] .ai-card-note`);
    if (note) note.textContent = text;
  }

  function renderCard(card) {
    return el('section', { className: `ai-card chunk${card.tone ? ` is-${card.tone}` : ''}`, 'data-card-id': card.id, 'aria-label': `AI suggestion: ${card.title}` }, [
      el('div', { className: 'ai-card-head' }, [
        el('span', { className: 'ai-badge', text: 'AI suggestion' }),
        el('button', { type: 'button', className: 'm3-icon-btn ai-card-dismiss', 'aria-label': 'Dismiss this suggestion', onclick: () => {
          dismissed.add(card.id);
          writeJson(sessionStorage, DISMISSED_KEY, [...dismissed]);
          updateContextCards();
        } }, svg(CLOSE)),
      ]),
      el('h3', { text: card.title }),
      el('p', { text: card.body }),
      card.actions.length ? el('div', { className: 'ai-actions' }, card.actions.map((action) => el(action.href ? 'a' : 'button', {
        className: `btn ${action.primary ? 'primary' : 'secondary'}`, type: action.href ? null : 'button', href: action.href || null, onclick: action.run || null, text: action.label,
      }))) : null,
      el('p', { className: 'ai-card-note', role: 'status' }),
      el('details', { className: 'ai-why' }, [
        el('summary', { text: 'Why am I seeing this?' }),
        el('p', { text: card.why }),
        el('button', { type: 'button', className: 'ai-link', onclick: () => openPanel('privacy'), text: 'Manage AI suggestions' }),
      ]),
    ]);
  }

  let cardHost = null;
  function updateContextCards() {
    if (!cardHost) {
      const anchor = document.querySelector('main .intro, .home-title');
      if (!anchor) return;
      cardHost = el('div', { className: 'ai-card-host' });
      anchor.after(cardHost);
    }
    const cards = settings.suggestions ? contextualSuggestions() : [];
    cardHost.replaceChildren(...cards.map(renderCard));
    cardHost.hidden = !cards.length;
  }

  // Keep the live "fields left" card in step with typing (generative, adaptive UI).
  let cardTimer;
  function scheduleCardUpdate() {
    window.clearTimeout(cardTimer);
    cardTimer = window.setTimeout(() => {
      const live = cardHost?.querySelector('.ai-card[data-card-id$=":missing"]');
      if (!live && !document.querySelector('.calendar-picker')) return;
      const focused = document.activeElement;
      if (cardHost?.contains(focused)) return;
      updateContextCards();
    }, 400);
  }

  // ---- Entry points ----
  function addEntryButtons() {
    const makeButton = () => {
      const button = el('button', { type: 'button', className: 'm3-icon-btn ai-entry', 'aria-label': 'Open the AI assistant', 'aria-haspopup': 'dialog', title: 'AI assistant' }, svg(SPARK));
      button.addEventListener('click', () => openPanel());
      return button;
    };
    document.querySelectorAll('.m3-theme-btn').forEach((theme) => theme.before(makeButton()));
    const drawerNav = document.querySelector('#m3-drawer nav');
    if (drawerNav) {
      const item = el('button', { type: 'button', className: 'm3-drawer-item ai-drawer-item', onclick: () => { document.querySelector('[data-drawer-close]')?.click(); window.setTimeout(() => openPanel(), 260); } }, [svg(SPARK), el('span', { text: 'AI assistant' }), el('small', { className: 'ai-badge', text: 'AI' })]);
      drawerNav.prepend(item);
    }
  }

  function init() {
    if (document.body.classList.contains('modal-page')) return; // keep confirmation dialogs focused
    addEntryButtons();
    updateContextCards();
    document.addEventListener('input', scheduleCardUpdate);
    document.addEventListener('change', scheduleCardUpdate);
    document.addEventListener('click', (event) => {
      if (event.target.closest('.calendar-picker .day, #applicant-manager button')) scheduleCardUpdate();
    });
    new MutationObserver(scheduleCardUpdate).observe(document.querySelector('main') || document.body, { childList: true, subtree: false });
  }

  // Start after common.js and mobile.js have built the screen and the app bar.
  const start = () => window.setTimeout(init, 20);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
})();
