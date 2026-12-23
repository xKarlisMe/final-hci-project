// Usability study recorder. Loaded by common.js only when a page is opened with ?study=1.
// Records what the participant really does (time, taps, rejected entries, wrong screens, ease, SUS).
// Results stay in this browser until someone copies, downloads or deletes them. Nothing is uploaded.
(() => {
  const STATE = 'dfa-study-state';
  const RESULTS = 'dfa-study-results';
  const HOME = '../homepage/index.html';
  const GATE = ['homepage/index.html', 'homepage/book-appointment.html', 'other/terms-privacy.html'];
  const SCHEDULE = ['appointment-schedule', 'applicant-family', 'application-contact', 'review-payment'].map((p) => `individual/${p}.html`);
  const pay = (kind) => ['wallet', 'bank', 'qr'].map((c) => `${kind}/${kind === 'group' ? 'group-' : ''}payment-${c}.html`);
  const YOU = [['Name', 'Ana Lopez Cruz'], ['Date of birth', 'February 15, 2004'], ['Sex, civil status', 'Female, Single'],
    ['Mobile', '09171234567'], ['Email', 'ana.cruz@example.com'], ['Father', 'Ramon Diaz Cruz'], ['Mother (maiden)', 'Elena Reyes Lopez'],
    ['Application', 'New passport, Filipino, no foreign passport'], ['Emergency contact', 'Elena Cruz, 09181234567'],
    ['Address', '12 Rizal Street, Iloilo City, Iloilo, 5000'], ['Occupation', 'Student']];
  const BROTHER = [['Name', 'Marco Lopez Cruz'], ['Date of birth', 'February 15, 2005'], ['Sex, civil status', 'Male, Single'],
    ['Mobile', '09191234567'], ['Email', 'marco.cruz@example.com'], ['Parents, address, other details', 'Same as yours']];
  // allowed = screens on the way to the goal; opening any other screen counts as a wrong screen.
  const TASKS = [
    { name: 'Individual booking', base: 240, start: HOME, allowed: [...GATE, ...SCHEDULE], done: () => pay('individual').includes(page()),
      text: 'You need your first passport. Book an appointment for yourself at the DFA office in SM City Iloilo. Choose any available date and time. Stop when you reach the payment page.', people: [['Your details', YOU]] },
    { name: 'Payment', base: 30, allowed: [...pay('individual'), 'other/payment-merchant.html'], done: () => page() === 'individual/confirmation.html',
      text: 'Pay for your appointment with GCash and find your appointment code.' },
    { name: 'Group booking', base: 420, start: HOME, allowed: [...GATE, 'group/group-site.html', 'group/group-personal.html', 'group/group-step-3.html', 'group/group-review.html', ...pay('group'), 'other/payment-merchant.html'],
      done: () => page() === 'group/group-confirmation.html', text: 'Book and pay for one appointment for you and your brother.', people: [['Your details', YOU], ['Your brother', BROTHER]] },
    { name: 'View appointment', base: 60, start: HOME, allowed: ['homepage/index.html', 'other/view-appointment.html'],
      done: () => page() === 'other/appointment-details.html', text: 'Find the individual appointment you booked earlier. Look for its office, date and time.', lookup: true },
    { name: 'Cancel appointment', base: 30, allowed: ['other/appointment-details.html', 'other/cancel-appointment.html'],
      done: () => document.querySelector('#dialog-title')?.textContent.trim() === 'Cancellation confirmed', text: 'You can no longer attend. Cancel this appointment.' }
  ];
  const SUS = ['I think that I would like to use this system frequently.', 'I found the system unnecessarily complex.', 'I thought the system was easy to use.',
    'I think that I would need the support of a technical person to be able to use this system.', 'I found the various functions in this system were well integrated.',
    'I thought there was too much inconsistency in this system.', 'I would imagine that most people would learn to use this system very quickly.',
    'I found the system very cumbersome to use.', 'I felt very confident using the system.', 'I needed to learn a lot of things before I could get going with this system.'];

  const page = () => location.pathname.split('/').slice(-2).join('/');
  const read = (store, key, fallback) => { try { return JSON.parse(store.getItem(key)) ?? fallback; } catch { return fallback; } };
  const esc = (v) => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  let state = read(sessionStorage, STATE, { phase: 'intro' });
  const save = () => sessionStorage.setItem(STATE, JSON.stringify(state));
  const results = () => read(localStorage, RESULTS, []);

  // The recorder lives in a shadow root, so site styles and scripts do not touch it and its taps are not counted.
  const host = document.createElement('div');
  host.id = 'dfa-study';
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = `<style>
    *{box-sizing:border-box}[hidden]{display:none!important}:host{all:initial}
    .full{position:fixed;inset:0;z-index:2147483647;background:#0b1f3a;overflow:auto;padding:20px 14px;font:16px/1.5 system-ui,Arial,sans-serif;color:#14213d}
    .card{max-width:560px;margin:0 auto;background:#fff;border-radius:12px;padding:20px}
    h2{margin:0 0 8px;font-size:21px;line-height:1.3}h3{margin:16px 0 4px;font-size:16px}p{margin:0 0 12px}.muted{color:#4a5568;font-size:14px}
    label{display:block;margin:0 0 12px;font-weight:600}input,select{display:block;width:100%;min-height:46px;margin-top:4px;padding:8px 10px;border:1px solid #64748b;border-radius:8px;font:inherit;background:#fff;color:inherit}
    label.check{display:flex;gap:10px;font-weight:400}label.check input{width:22px;min-height:22px;margin:0;flex:none}
    button{min-height:48px;padding:10px 16px;border:1px solid #0b3d91;border-radius:8px;background:#fff;color:#0b3d91;font:600 16px system-ui,Arial,sans-serif;cursor:pointer}
    button.go{background:#0b3d91;color:#fff;width:100%}button:focus-visible,input:focus-visible,select:focus-visible{outline:3px solid #d97706;outline-offset:2px}
    .row{display:flex;gap:8px;flex-wrap:wrap;margin:8px 0 12px}.scale button{flex:1;min-width:44px;padding:8px 0}.scale button[aria-pressed=true]{background:#0b3d91;color:#fff}
    .bar{position:fixed;left:8px;right:8px;top:calc(8px + env(safe-area-inset-top));z-index:2147483646;display:flex;gap:6px;align-items:center;justify-content:flex-end;pointer-events:none}
    .bar button{pointer-events:auto;min-height:44px;padding:6px 12px;font-size:14px;box-shadow:0 2px 8px #0005}
    dl{margin:0;font-size:15px}dl div{display:flex;gap:10px;padding:5px 0;border-bottom:1px solid #e2e8f0}dt{flex:0 0 38%;color:#4a5568}dd{margin:0;overflow-wrap:anywhere}
    .scroll{overflow-x:auto}table{border-collapse:collapse;font-size:14px;width:100%}td,th{border:1px solid #cbd5e1;padding:5px 7px;text-align:left}.err{color:#b42318;font-weight:600}
  </style><div class="full" hidden><div class="card" role="dialog" aria-modal="true" aria-label="Usability test"></div></div>
  <div class="bar" hidden><button data-a="card">Task card</button><button data-a="help">I need help</button></div>`;
  const full = root.querySelector('.full');
  const card = root.querySelector('.card');
  const bar = root.querySelector('.bar');
  const scale = (key, value) => `<div class="row scale" data-scale="${key}">${[1, 2, 3, 4, 5].map((n) => `<button type="button" data-n="${n}" aria-pressed="${value === n}">${n}</button>`).join('')}</div>`;
  const details = (task) => `${task.lookup ? `<h3>Appointment details</h3><dl><div><dt>Code</dt><dd>${esc(state.code)}</dd></div><div><dt>Email</dt><dd>ana.cruz@example.com</dd></div></dl>` : ''}${(task.people || []).map(([title, list]) => `<h3>${title}</h3><dl>${list.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`).join('')}`;

  const views = {
    intro: () => `<h2>Usability test</h2><p>You will do five short tasks. We are testing the system, not you. This page records your time, taps and errors on this device only.</p><p class="muted">Sample details are given. Do not type real personal information into the booking forms. Starting clears earlier demo bookings in this browser.</p>
      <label>Name or ID<input id="who" autocomplete="off"></label><label>Age<input id="age" type="number" inputmode="numeric" min="18" max="99"></label>
      <label>Phone<select id="phone"><option value="">Select</option><option>Android</option><option>iPhone</option><option>Computer</option></select></label>
      <label>How often do you book online?<select id="online"><option value="">Select</option><option>Often</option><option>Sometimes</option><option>Rarely</option></select></label>
      <label>Are you a member of the project team?<select id="team"><option value="">Select</option><option>Yes</option><option>No</option></select></label>
      <label class="check"><input type="checkbox" id="ok">I agree to take part and to have my results recorded.</label><p class="err" role="alert"></p>
      <button class="go" data-a="begin">Begin</button>${results().length ? '<div class="row"><button data-a="results">See saved results</button></div>' : ''}<div class="row"><button data-a="exit">Exit test mode</button></div>`,
    ready: () => { const t = TASKS[state.task]; return `<p class="muted">Task ${state.task + 1} of ${TASKS.length}</p><h2>${t.name}</h2><p>${t.text}</p>${details(t)}<h3>Ready?</h3><p>The timer starts when you press the button. You can open this card again at any time.</p><button class="go" data-a="start">Start task</button>`; },
    card: () => { const t = TASKS[state.task]; return `<h2>${t.name}</h2><p>${t.text}</p>${details(t)}<p class="muted">The timer is still running.</p><button class="go" data-a="close">Back to the task</button><div class="row"><button data-a="giveup">Stop this task</button></div>`; },
    rate: () => `<h2>Task ${state.task + 1} is finished</h2><p>How easy was this task?</p><p class="muted">1 = very difficult, 5 = very easy</p>${scale('ease', state.ease)}<label>What was confusing, if anything?<input id="note" autocomplete="off"></label><p class="err" role="alert"></p><button class="go" data-a="rated">Continue</button>`,
    sus: () => `<h2>Final questions</h2><p>Choose one number for each statement.</p><p class="muted">1 = strongly disagree, 5 = strongly agree</p>${SUS.map((q, i) => `<h3>${i + 1}. ${q}</h3>${scale(i, state.sus?.[i])}`).join('')}<p class="err" role="alert"></p><button class="go" data-a="finish">Finish</button>`,
    results: () => { const all = results(); return `<h2>${state.finished ? 'Thank you. The test is finished.' : 'Saved results'}</h2><p>${all.length} participant${all.length === 1 ? '' : 's'} saved on this device. Copy or download the results before you clear the browser.</p>${all.map((r) => `<h3>${esc(r.who)} · SUS ${r.susScore}</h3><div class="scroll"><table><tr><th>Task</th><th>Time (s)</th><th>Outcome</th><th>Taps</th><th>Errors</th><th>Ease</th></tr>${r.tasks.map((t) => `<tr><td>${t.task}. ${t.name}</td><td>${t.time}</td><td>${t.outcome}</td><td>${t.taps}</td><td>${t.errors}</td><td>${t.ease}</td></tr>`).join('')}</table></div>`).join('')}<div class="row"><button data-a="copy">Copy results</button><button data-a="csv">Download CSV</button></div><p class="err" role="status"></p><button class="go" data-a="new">Next participant</button><div class="row"><button data-a="wipe">Delete saved results</button><button data-a="exit">Exit test mode</button></div>`; }
  };
  function show(view) {
    full.hidden = !view;
    bar.hidden = state.phase !== 'run' || !!view;
    if (view) { card.innerHTML = views[view](); full.scrollTop = 0; }
  }
  const fail = (message) => { card.querySelector('.err').textContent = message; };
  const go = (phase) => { state.phase = phase; save(); show(phase === 'run' ? null : phase); };

  // Close the running task. Over twice the baseline is recorded as failed, as the protocol states.
  function endTask(gaveUp) {
    if (state.phase !== 'run') return;
    const seconds = Math.round((Date.now() - state.t0) / 100) / 10;
    const task = TASKS[state.task];
    const outcome = gaveUp || seconds > task.base * 2 ? 'F' : state.help ? 'H' : 'C';
    if (state.task === 1) state.code = document.querySelector('.code')?.textContent.trim() || state.code;
    state.tasks.push({ task: state.task + 1, name: task.name, baseline: task.base, time: seconds, outcome, reason: gaveUp ? 'stopped' : outcome === 'F' ? 'over twice the baseline' : '', taps: state.taps, errors: state.input + state.wrong, inputErrors: state.input, wrongScreens: state.wrong, usedAssistant: state.assistant });
    state.ease = null;
    go('rate');
  }

  function rows() {
    const head = ['Participant', 'Age', 'Phone', 'Books online', 'Team member', 'Date', 'Task', 'Task name', 'Baseline (s)', 'Time (s)', 'Outcome', 'Reason', 'Taps', 'Errors', 'Rejected entries', 'Wrong screens', 'Used assistant', 'Ease (1-5)', 'Note', 'SUS score', ...SUS.map((_, i) => `SUS${i + 1}`)];
    return [head, ...results().flatMap((r) => r.tasks.map((t) => [r.who, r.age, r.phone, r.online, r.team, r.date, t.task, t.name, t.baseline, t.time, t.outcome, t.reason, t.taps, t.errors, t.inputErrors, t.wrongScreens, t.usedAssistant ? 'Yes' : 'No', t.ease, t.note, r.susScore, ...r.sus]))];
  }
  // Prefix cells that a spreadsheet would run as a formula, then quote them.
  const csv = () => rows().map((r) => r.map((v) => { const s = String(v ?? ''); return `"${(/^[=+\-@]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`; }).join(',')).join('\r\n');

  const actions = {
    begin() {
      const get = (id) => card.querySelector(`#${id}`);
      const values = Object.fromEntries(['who', 'age', 'phone', 'online', 'team'].map((id) => [id, get(id).value.trim()]));
      if (Object.values(values).some((v) => !v)) return fail('Please complete every field.');
      if (!get('ok').checked) return fail('Please agree before you begin.');
      const keep = localStorage.getItem(RESULTS);
      sessionStorage.clear();
      Object.keys(localStorage).filter((k) => k.startsWith('dfa-') && k !== RESULTS).forEach((k) => localStorage.removeItem(k));
      if (keep) localStorage.setItem(RESULTS, keep);
      state = { ...values, date: new Date().toISOString(), task: 0, tasks: [], sus: [], phase: 'ready' };
      save(); show('ready');
    },
    start() {
      const task = TASKS[state.task];
      Object.assign(state, { phase: 'run', t0: Date.now(), taps: 0, input: 0, wrong: 0, help: false, assistant: false, last: page() });
      save();
      if (task.start) location.href = task.start; else show(null);
    },
    card: () => show('card'),
    close: () => show(null),
    help() { state.help = true; save(); show('card'); },
    giveup: () => endTask(true),
    rated() {
      if (!state.ease) return fail('Please choose a number.');
      const done = state.tasks[state.tasks.length - 1];
      done.ease = state.ease; done.note = card.querySelector('#note').value.trim();
      // Payment needs a finished booking, and cancelling needs an opened appointment, so a stopped task skips its follow-up.
      const skip = done.reason === 'stopped' ? { 0: [1, 3, 4], 1: [3, 4], 3: [4] }[state.task] || [] : [];
      state.skipped = [...(state.skipped || []), ...skip];
      let next = state.task + 1;
      while (state.skipped.includes(next)) next++;
      if (next >= TASKS.length) return go('sus');
      state.task = next; go('ready');
    },
    finish() {
      if ([...SUS.keys()].some((i) => !state.sus[i])) return fail('Please answer all ten statements.');
      const susScore = state.sus.reduce((sum, v, i) => sum + (i % 2 ? 5 - v : v - 1), 0) * 2.5;
      const { who, age, phone, online, team, date, tasks, sus } = state;
      localStorage.setItem(RESULTS, JSON.stringify([...results(), { who, age, phone, online, team, date, tasks, sus, susScore }]));
      state.finished = true; go('results');
    },
    results: () => go('results'),
    async copy() {
      const text = rows().map((r) => r.map((v) => String(v ?? '').replace(/[\t\r\n]/g, ' ')).join('\t')).join('\n');
      try { await navigator.clipboard.writeText(text); fail('Copied. Paste it into the chat or a spreadsheet.'); } catch { fail('Copy is blocked here. Use Download CSV.'); }
    },
    csv() {
      const link = document.createElement('a');
      link.href = URL.createObjectURL(new Blob(['\ufeff', csv()], { type: 'text/csv' }));
      link.download = 'usability-results.csv'; link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    },
    new() { state = { phase: 'intro' }; go('intro'); },
    wipe() { if (window.confirm('Delete all saved results on this device?')) { localStorage.removeItem(RESULTS); show('results'); } },
    exit() { sessionStorage.removeItem(STATE); location.href = HOME; }
  };
  root.addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    const group = button.closest('[data-scale]');
    if (group) {
      const n = Number(button.dataset.n);
      if (group.dataset.scale === 'ease') state.ease = n; else state.sus[Number(group.dataset.scale)] = n;
      save();
      group.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === button)));
    } else actions[button.dataset.a]?.();
  });

  // Count one tap per press. A label press also fires a click on its field at once, so near-simultaneous clicks are merged.
  // A drop-down counts as two taps (open and choose) when its value changes.
  let lastClick = -100;
  document.addEventListener('click', (event) => {
    if (state.phase !== 'run' || !event.isTrusted || event.composedPath().includes(host)) return;
    const inAssistant = !!event.target.closest?.('[class^="ai-"],[class*=" ai-"]');
    if (inAssistant) state.assistant = true;
    if (event.target.closest?.('select,option') || event.timeStamp - lastClick < 20) { save(); return; }
    lastClick = event.timeStamp;
    state.taps++; save();
    const pressed = event.target.closest?.('a,button');
    // The assistant's own Confirm button does not submit a form, so it is never a rejected entry.
    if (inAssistant || !pressed || !/^(continue|view appointment details|confirm)/i.test(pressed.textContent.trim())) return;
    // A press that leaves a visible message on the page is one rejected entry. Confirming a birth date checks only its own message.
    const messages = pressed.matches('.dob-confirm') ? '.dob-reminder' : '.field-error,.dob-reminder,#lookup-alert-copy';
    setTimeout(() => {
      if (state.phase !== 'run') return;
      const shown = [...document.querySelectorAll(messages)].some((e) => e.textContent.trim() && e.getClientRects().length);
      if (shown) { state.input++; save(); }
    }, 350);
  }, true);
  document.addEventListener('change', (event) => {
    if (state.phase === 'run' && event.isTrusted && event.target.matches?.('select')) { state.taps += 2; save(); }
  }, true);

  // Check progress whenever a page opens or its content changes.
  function check() {
    if (state.phase !== 'run') return;
    const task = TASKS[state.task];
    if (task.done()) { setTimeout(() => endTask(false), 0); return; }
    if (state.last !== page()) {
      state.last = page();
      if (!task.allowed.includes(page())) state.wrong++;
      save();
    }
  }
  function mount() {
    if (host.isConnected) return;
    document.body.append(host);
    show(state.phase === 'run' ? null : state.phase);
    check();
    new MutationObserver(() => { if (state.phase === 'run' && TASKS[state.task].done()) endTask(false); }).observe(document.body, { childList: true, subtree: true, characterData: true });
  }
  window.addEventListener('pageshow', (event) => { if (event.persisted) location.reload(); });
  save(); mount();
})();
