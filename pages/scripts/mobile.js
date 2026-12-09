// Material Design 3 mobile layer. Loaded (without defer) in every screen's <head> after the
// stylesheets, so the saved light/dark theme is applied before the first paint. Once the DOM is
// ready it adds the phone/tablet shell (top app bar actions, navigation bar, modal navigation
// drawer, home FAB, bottom sheets, snackbar, sticky action bar) and touch mechanics (ripples,
// loading states, swipe, drag-to-scroll and long-press menus). It never changes booking data:
// form handling stays in common.js.
(() => {
  'use strict';

  const root = document.documentElement;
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

  // ---- Theme (runs before first paint) ----
  const THEME_KEY = 'dfa-theme:v1';
  const darkQuery = window.matchMedia('(prefers-color-scheme: dark)');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  // Theme switches in the app bar; filled once the DOM is ready.
  const themeButtons = [];

  function getThemePreference() {
    try {
      const value = localStorage.getItem(THEME_KEY);
      return value === 'light' || value === 'dark' ? value : 'system';
    } catch {
      return 'system';
    }
  }

  function applyTheme() {
    const preference = getThemePreference();
    const theme = preference === 'system' ? (darkQuery.matches ? 'dark' : 'light') : preference;
    root.dataset.theme = theme;
    root.dataset.themePreference = preference;
    let meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) {
      meta = document.createElement('meta');
      meta.name = 'theme-color';
      document.head?.append(meta);
    }
    meta.content = theme === 'dark' ? '#1d2025' : '#103a67';
    updateThemeControls();
  }

  function setThemePreference(preference) {
    try {
      if (preference === 'system') localStorage.removeItem(THEME_KEY);
      else localStorage.setItem(THEME_KEY, preference);
    } catch {
      // Without storage the choice still applies to this screen.
      root.dataset.themePreference = preference;
    }
    // Cross-fade colours while the theme changes.
    root.classList.add('m3-theme-switching');
    window.setTimeout(() => root.classList.remove('m3-theme-switching'), 300);
    if (preference === 'system') applyTheme();
    else {
      root.dataset.theme = preference;
      root.dataset.themePreference = preference;
      applyTheme();
    }
  }

  root.classList.add('m3');
  applyTheme();
  // Let other layers (the assistant) change the theme through the same path as the app bar switch.
  window.dfaTheme = {
    get: () => root.dataset.theme,
    getPreference: getThemePreference,
    set: setThemePreference,
  };
  darkQuery.addEventListener?.('change', applyTheme);
  window.addEventListener('storage', (event) => {
    if (event.key === THEME_KEY) applyTheme();
  });

  // ---- Icons (Material Symbols, 24dp) ----
  const ICONS = {
    openInNew: 'M19 19H5V5h7V3H5c-1.11 0-2 .9-2 2v14c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2v-7h-2v7zM14 3v2h3.59l-9.83 9.83 1.41 1.41L19 6.41V10h2V3h-7z',
    menu: 'M3 18h18v-2H3v2zm0-5h18v-2H3v2zm0-7v2h18V6H3z',
    close: 'M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z',
    home: 'M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z',
    description: 'M14 2H6c-1.1 0-1.99.9-1.99 2L4 20c0 1.1.89 2 1.99 2H18c1.1 0 2-.9 2-2V8l-6-6zm2 16H8v-2h8v2zm0-4H8v-2h8v2zm-3-5V3.5L18.5 9H13z',
    event: 'M17 12h-5v5h5v-5zM16 1v2H8V1H6v2H5c-1.11 0-1.99.9-1.99 2L3 19a2 2 0 0 0 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2h-1V1h-2zm3 18H5V8h14v11z',
    search: 'M15.5 14h-.79l-.28-.27A6.47 6.47 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z',
    campaign: 'M20 2H4c-1.1 0-1.99.9-1.99 2L2 22l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm-7 9h-2V5h2v6zm0 4h-2v-2h2v2z',
    policy: 'M12 1 3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4zm-2 16-4-4 1.41-1.41L10 14.17l6.59-6.59L18 9l-8 8z',
    light: 'M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM2 13h2a1 1 0 0 0 0-2H2a1 1 0 0 0 0 2zm18 0h2a1 1 0 0 0 0-2h-2a1 1 0 0 0 0 2zM11 2v2a1 1 0 0 0 2 0V2a1 1 0 0 0-2 0zm0 18v2a1 1 0 0 0 2 0v-2a1 1 0 0 0-2 0zM5.99 4.58a1 1 0 0 0-1.41 1.41l1.06 1.06a1 1 0 0 0 1.41-1.41L5.99 4.58zm12.37 12.37a1 1 0 0 0-1.41 1.41l1.06 1.06a1 1 0 0 0 1.41-1.41l-1.06-1.06zm1.06-10.96a1 1 0 0 0-1.41-1.41l-1.06 1.06a1 1 0 0 0 1.41 1.41l1.06-1.06zM7.05 18.36a1 1 0 0 0-1.41-1.41l-1.06 1.06a1 1 0 0 0 1.41 1.41l1.06-1.06z',
    dark: 'M12 3a9 9 0 1 0 9 9c0-.46-.04-.92-.1-1.36a5.389 5.389 0 0 1-4.4 2.26 5.403 5.403 0 0 1-3.14-9.8c-.44-.06-.9-.1-1.36-.1z',
    copy: 'M16 1H4c-1.1 0-2 .9-2 2v14h2V3h12V1zm3 4H8c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h11c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm0 16H8V7h11v14z',
    share: 'M18 16.08c-.76 0-1.44.3-1.96.77L8.91 12.7c.05-.23.09-.46.09-.7s-.04-.47-.09-.7l7.05-4.11c.54.5 1.25.81 2.04.81 1.66 0 3-1.34 3-3s-1.34-3-3-3-3 1.34-3 3c0 .24.04.47.09.7L8.04 9.81C7.5 9.31 6.79 9 6 9c-1.66 0-3 1.34-3 3s1.34 3 3 3c.79 0 1.5-.31 2.04-.81l7.12 4.16c-.05.21-.08.43-.08.65 0 1.61 1.31 2.92 2.92 2.92s2.92-1.31 2.92-2.92-1.31-2.92-2.92-2.92z',
    up: 'M7.41 15.41 12 10.83l4.59 4.58L18 14l-6-6-6 6z',
    down: 'M7.41 8.59 12 13.17l4.59-4.58L18 10l-6 6-6-6z',
    groupAdd: 'M8 10H5V7H3v3H0v2h3v3h2v-3h3v-2zm10 1c1.66 0 2.99-1.34 2.99-3S19.66 5 18 5c-.32 0-.63.05-.91.14.57.81.9 1.79.9 2.86s-.34 2.04-.9 2.86c.28.09.59.14.91.14zm-5 0c1.66 0 2.99-1.34 2.99-3S14.66 5 13 5c-1.66 0-3 1.34-3 3s1.34 3 3 3zm6.62 2.16c.83.73 1.38 1.66 1.38 2.84v2h3v-2c0-1.54-2.37-2.49-4.38-2.84zM13 13c-2 0-6 1-6 3v2h12v-2c0-2-4-3-6-3z',
    person: 'M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z',
  };
  const icon = (name) => `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="${ICONS[name]}"/></svg>`;

  // ---- Shared helpers ----
  const shellQuery = window.matchMedia('(max-width: 1023px)');
  const compactQuery = window.matchMedia('(max-width: 599px)');
  const page = location.pathname.split('/').pop() || 'index.html';
  const folder = location.pathname.split('/').slice(-2, -1)[0] || '';
  const wait = (ms) => new Promise((resolve) => window.setTimeout(resolve, reducedMotion.matches ? 0 : ms));

  function createElement(tag, attributes = {}, html = '') {
    const element = document.createElement(tag);
    Object.entries(attributes).forEach(([name, value]) => {
      if (value === false || value === null || value === undefined) return;
      if (name === 'className') element.className = value;
      else element.setAttribute(name, value === true ? '' : value);
    });
    if (html) element.innerHTML = html;
    return element;
  }

  // Snackbar: a short, polite status message near the bottom of the screen.
  let snackbar;
  let snackbarTimer;
  function showSnackbar(message) {
    if (!snackbar) {
      snackbar = createElement('div', { className: 'm3-snackbar', role: 'status', 'aria-live': 'polite' });
      document.body.append(snackbar);
    }
    snackbar.textContent = message;
    snackbar.classList.add('is-visible');
    window.clearTimeout(snackbarTimer);
    snackbarTimer = window.setTimeout(() => snackbar.classList.remove('is-visible'), 4000);
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      const helper = createElement('textarea', { readonly: true, 'aria-hidden': 'true' });
      helper.value = text;
      helper.style.cssText = 'position:fixed;opacity:0;pointer-events:none';
      document.body.append(helper);
      helper.select();
      let copied = false;
      try {
        copied = document.execCommand('copy');
      } catch {
        copied = false;
      }
      helper.remove();
      return copied;
    }
  }

  // Track a one-finger or mouse drag on an element. Calls onMove(dx, dy) and onEnd(dx, dy, velocity).
  function trackDrag(element, { onStart, onMove, onEnd, filter } = {}) {
    let start = null;
    element.addEventListener('pointerdown', (event) => {
      if (event.button !== 0 || (filter && !filter(event))) return;
      start = { x: event.clientX, y: event.clientY, time: performance.now(), id: event.pointerId, moved: false };
      onStart?.(event);
    });
    element.addEventListener('pointermove', (event) => {
      if (!start || event.pointerId !== start.id) return;
      const dx = event.clientX - start.x;
      const dy = event.clientY - start.y;
      if (!start.moved && Math.hypot(dx, dy) > 6) {
        start.moved = true;
        try {
          element.setPointerCapture(event.pointerId);
        } catch {
          // Capture is optional; the drag still tracks while the pointer stays over the element.
        }
      }
      if (start.moved) onMove?.(dx, dy, event);
    });
    const finish = (event) => {
      if (!start || event.pointerId !== start.id) return;
      const dx = event.clientX - start.x;
      const dy = event.clientY - start.y;
      const elapsed = Math.max(1, performance.now() - start.time);
      const moved = start.moved;
      start = null;
      if (moved) onEnd?.(dx, dy, { x: dx / elapsed, y: dy / elapsed }, event);
      else onEnd?.(0, 0, { x: 0, y: 0 }, event, true);
    };
    element.addEventListener('pointerup', finish);
    element.addEventListener('pointercancel', finish);
  }

  // ---- Destinations ----
  const destinations = [
    { id: 'home', label: 'Home', name: 'Home', icon: 'home', href: siteUrl('pages/homepage/index.html') },
    { id: 'requirements', label: 'Requirements', name: 'Requirements', icon: 'description', href: 'https://consular.dfa.gov.ph/passport-requirements-page/', external: true, confirm: true },
    { id: 'book', label: 'Book', name: 'Book Appointment', icon: 'event', href: siteUrl('pages/homepage/book-appointment.html') },
    { id: 'view', label: 'View', name: 'View Appointment', icon: 'search', href: siteUrl('pages/other/view-appointment.html') },
    { id: 'advisories', label: 'Advisories', name: 'Advisories', icon: 'campaign', href: 'https://consular.dfa.gov.ph/advisories/', external: true, confirm: true },
  ];

  function currentDestination() {
    if (/view-appointment|appointment-details|cancel-appointment|cancel-group|cancellation-result/.test(page)) return 'view';
    if (folder === 'homepage' && page === 'index.html') return 'home';
    if (page === 'requirements.html') return 'requirements';
    if (page === 'advisories.html') return 'advisories';
    if (folder === 'individual' || folder === 'group' || page === 'book-appointment.html' || page === 'terms-privacy.html') return 'book';
    return '';
  }

  // ---- Screen roles ----
  // The script runs in <head>, so <body> is looked up once the DOM is ready.
  let body = null;
  let isBookingStep = false;
  let isTaskFlow = false;
  let appBar = null;

  function detectScreen() {
    body = document.body;
    isBookingStep = Boolean(document.querySelector('.sidebar .step.current')) && !body.classList.contains('confirmation-screen');
    isTaskFlow = isBookingStep || body.classList.contains('merchant') || body.classList.contains('modal-page');
    appBar = document.querySelector('body > header > .agency, body > header.agency');
  }

  // ---- Top app bar ----
  let menuButton = null;

  function updateThemeControls() {
    const theme = root.dataset.theme;
    const preference = root.dataset.themePreference;
    themeButtons.forEach((button) => {
      const next = theme === 'dark' ? 'light' : 'dark';
      button.innerHTML = icon(theme === 'dark' ? 'light' : 'dark');
      button.setAttribute('aria-label', `Switch to ${next} theme`);
      button.title = `Switch to ${next} theme`;
    });
    document.querySelectorAll('.m3-segmented [data-theme-choice]').forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.themeChoice === preference));
    });
  }

  function buildAppBar() {
    const themeButton = createElement('button', { type: 'button', className: 'm3-icon-btn m3-theme-btn' });
    themeButton.addEventListener('click', () => {
      setThemePreference(root.dataset.theme === 'dark' ? 'light' : 'dark');
      showSnackbar(`${root.dataset.theme === 'dark' ? 'Dark' : 'Light'} theme on`);
    });
    themeButtons.push(themeButton);

    if (appBar && !body.classList.contains('oca')) {
      menuButton = createElement('button', {
        type: 'button',
        className: 'm3-icon-btn m3-menu-btn',
        'aria-label': 'Open navigation menu',
        'aria-haspopup': 'dialog',
        'aria-controls': 'm3-drawer',
        'aria-expanded': 'false',
      }, icon('menu'));
      appBar.prepend(menuButton);
      appBar.append(themeButton);
    } else {
      // Checkout, OCA and dialog screens keep their own header; the theme switch joins it where one exists.
      const header = document.querySelector('.checkout-header, body > header.agency, body > header');
      if (header) header.append(themeButton);
    }
    updateThemeControls();

    // Elevate the app bar once content scrolls beneath it; hide the navigation bar while scrolling down.
    let lastY = window.scrollY;
    let ticking = false;
    window.addEventListener('scroll', () => {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(() => {
        const y = window.scrollY;
        root.classList.toggle('m3-scrolled', y > 4);
        const delta = y - lastY;
        if (Math.abs(delta) > 8) {
          const nearBottom = window.innerHeight + y >= document.documentElement.scrollHeight - 24;
          root.classList.toggle('m3-nav-hidden', delta > 0 && y > 96 && !nearBottom);
          lastY = y;
        }
        ticking = false;
      });
    }, { passive: true });
  }

  // ---- Navigation bar ----
  function buildNavigationBar() {
    if (isTaskFlow || body.classList.contains('oca') || !appBar) return;
    const current = currentDestination();
    const nav = createElement('nav', { className: 'm3-nav-bar', 'aria-label': 'Primary' });
    nav.style.setProperty('--m3-nav-count', String(destinations.length));
    destinations.forEach((item) => {
      const link = createElement('a', {
        className: 'm3-nav-item',
        href: item.href,
        'aria-label': item.external ? `${item.name} (opens in a new tab)` : item.name,
        'aria-current': item.id === current ? 'page' : null,
        target: item.external ? '_blank' : null,
        rel: item.external ? 'noopener noreferrer' : null,
        'data-m3-confirm': item.confirm ? item.id : null,
        'aria-haspopup': item.confirm ? 'dialog' : null,
      }, `<span class="m3-nav-indicator">${icon(item.icon)}</span><span class="m3-nav-label">${item.label}</span>`);
      nav.append(link);
    });
    nav.addEventListener('focusin', () => root.classList.remove('m3-nav-hidden'));
    body.append(nav);
    root.classList.add('has-nav-bar');
  }

  // ---- Extended FAB (home) ----
  function buildFab() {
    if (!body.classList.contains('home')) return;
    const fab = createElement('a', {
      className: 'm3-fab',
      href: siteUrl('pages/homepage/book-appointment.html'),
      'aria-label': 'Book an appointment',
    }, `${icon('event')}<span class="m3-fab-label">Book appointment</span>`);
    body.append(fab);
    root.classList.add('has-fab');
  }

  // ---- Modal navigation drawer ----
  let drawer = null;

  const bookingSteps = {
    individual: ['appointment-schedule.html', 'applicant-family.html', 'application-contact.html', 'review-payment.html'],
    group: ['group-site.html', 'group-personal.html', 'group-step-3.html', 'group-review.html'],
  };

  function bookingStepItems() {
    if (!isBookingStep) return '';
    const flow = folder === 'group' ? 'group' : 'individual';
    const steps = [...document.querySelectorAll('.sidebar[aria-label="Booking progress"] .step, .sidebar .step')];
    const unique = [...new Set(steps)];
    if (!unique.length) return '';
    const heading = document.querySelector('.sidebar h2')?.textContent.trim() || 'Booking progress';
    const items = unique.map((step, index) => {
      const label = (step.querySelector('div')?.firstChild?.textContent || step.textContent).trim();
      const href = bookingSteps[flow][index];
      const badge = `<span class="m3-step-badge" aria-hidden="true">${step.classList.contains('done') ? '✓' : index + 1}</span>`;
      if (step.classList.contains('current')) {
        return `<a class="m3-drawer-item" href="${href}" aria-current="step">${badge}<span>${label}</span><small>Now</small></a>`;
      }
      if (step.classList.contains('done') && href) {
        return `<a class="m3-drawer-item is-done" href="${href}">${badge}<span>${label}</span><small>Done</small></a>`;
      }
      // Testing mode lets any step be opened, so later steps link instead of showing as locked.
      if (href && isTestingMode()) {
        return `<a class="m3-drawer-item" href="${href}">${badge}<span>${label}</span><small>Test</small></a>`;
      }
      return `<span class="m3-drawer-item" aria-disabled="true">${badge}<span>${label}</span><small>Locked</small></span>`;
    }).join('');
    return `<hr><p class="m3-drawer-section" id="m3-drawer-steps">This booking · ${heading}</p><nav aria-labelledby="m3-drawer-steps">${items}</nav>`;
  }

  function buildDrawer() {
    if (!menuButton) return;
    const current = currentDestination();
    const destinationItems = destinations.map((item) => `<a class="m3-drawer-item" href="${item.href}"${item.id === current ? ' aria-current="page"' : ''}${item.external ? ' target="_blank" rel="noopener noreferrer"' : ''}${item.confirm ? ` data-m3-confirm="${item.id}" aria-haspopup="dialog"` : ''}>${icon(item.icon)}<span>${item.name}</span>${item.external ? '<small aria-label="opens in a new tab">↗</small>' : ''}</a>`).join('');
    const termsCurrent = page === 'terms-privacy.html' ? ' aria-current="page"' : '';
    drawer = createElement('dialog', { className: 'm3-drawer', id: 'm3-drawer', 'aria-label': 'Navigation menu' }, `
      <div class="m3-drawer-inner">
        <div class="m3-drawer-header">
          <img src="${siteUrl('assets/images/bd88b.png')}" alt="" width="40" height="40">
          <p>Passport Appointment System</p>
          <button type="button" class="m3-icon-btn" data-drawer-close aria-label="Close navigation menu">${icon('close')}</button>
        </div>
        <nav aria-label="Main navigation">${destinationItems}
          <a class="m3-drawer-item" href="${siteUrl('pages/other/terms-privacy.html')}"${termsCurrent}>${icon('policy')}<span>Terms &amp; Privacy</span></a>
        </nav>
        ${bookingStepItems()}
        <hr>
        <p class="m3-drawer-section" id="m3-theme-label">Appearance</p>
        <div class="m3-segmented" role="group" aria-labelledby="m3-theme-label">
          <button type="button" data-theme-choice="light">Light</button>
          <button type="button" data-theme-choice="dark">Dark</button>
          <button type="button" data-theme-choice="system">Auto</button>
        </div>
      </div>`);
    body.append(drawer);
    updateThemeControls();

    menuButton.addEventListener('click', openDrawer);
    drawer.querySelector('[data-drawer-close]').addEventListener('click', closeDrawer);
    drawer.addEventListener('cancel', (event) => {
      event.preventDefault();
      closeDrawer();
    });
    // A click on the dialog element itself is a click on its backdrop scrim.
    drawer.addEventListener('click', (event) => {
      if (event.target === drawer) closeDrawer();
    });
    drawer.querySelectorAll('[data-theme-choice]').forEach((button) => {
      button.addEventListener('click', () => setThemePreference(button.dataset.themeChoice));
    });

    // Swipe the drawer toward the left edge to dismiss it.
    trackDrag(drawer, {
      filter: (event) => event.pointerType !== 'mouse',
      onMove: (dx) => {
        if (dx >= 0) return;
        drawer.classList.add('is-dragging');
        drawer.style.transform = `translateX(${dx}px)`;
      },
      onEnd: (dx, dy, velocity) => {
        drawer.classList.remove('is-dragging');
        drawer.style.transform = '';
        if (dx < -drawer.offsetWidth * 0.3 || velocity.x < -0.5) closeDrawer();
      },
    });

    // Swipe in from the left screen edge to open the drawer.
    let edge = null;
    document.addEventListener('touchstart', (event) => {
      const touch = event.touches[0];
      edge = shellQuery.matches && !drawer.open && event.touches.length === 1 && touch.clientX < 20
        ? { x: touch.clientX, y: touch.clientY }
        : null;
    }, { passive: true });
    document.addEventListener('touchmove', (event) => {
      if (!edge) return;
      const touch = event.touches[0];
      const dx = touch.clientX - edge.x;
      const dy = Math.abs(touch.clientY - edge.y);
      if (dx > 48 && dx > dy * 1.5) {
        edge = null;
        openDrawer();
      }
    }, { passive: true });
  }

  let drawerCloseTimer;
  function openDrawer() {
    if (!drawer || drawer.open) return;
    window.clearTimeout(drawerCloseTimer);
    drawer.showModal();
    void drawer.offsetWidth;
    drawer.classList.add('is-open');
    root.classList.add('m3-overlay-open');
    menuButton?.setAttribute('aria-expanded', 'true');
    (drawer.querySelector('[aria-current]') || drawer.querySelector('.m3-drawer-item'))?.focus();
  }

  function closeDrawer() {
    if (!drawer?.open) return;
    drawer.classList.remove('is-open');
    root.classList.remove('m3-overlay-open');
    menuButton?.setAttribute('aria-expanded', 'false');
    drawerCloseTimer = window.setTimeout(() => {
      drawer.close();
      menuButton?.focus();
    }, reducedMotion.matches ? 0 : 250);
  }

  // ---- Action sheet (modal bottom sheet) ----
  let sheet = null;
  let sheetReturnFocus = null;

  function ensureSheet() {
    if (sheet) return sheet;
    sheet = createElement('dialog', { className: 'm3-sheet', 'aria-labelledby': 'm3-sheet-title' });
    body.append(sheet);
    sheet.addEventListener('cancel', (event) => {
      event.preventDefault();
      closeSheet();
    });
    sheet.addEventListener('click', (event) => {
      if (event.target === sheet) closeSheet();
    });
    return sheet;
  }

  // Make a handle drag its sheet downward and dismiss it past a threshold or on a flick.
  function attachSheetDrag(handle, panel, dismiss) {
    trackDrag(handle, {
      onMove: (dx, dy) => {
        if (dy <= 0) return;
        panel.classList.add('is-dragging');
        panel.style.transform = `translateY(${dy}px)`;
      },
      onEnd: (dx, dy, velocity, event, tapped) => {
        panel.classList.remove('is-dragging');
        panel.style.transform = '';
        if (tapped || dy > panel.offsetHeight * 0.25 || velocity.y > 0.5) dismiss();
      },
    });
  }

  function openSheet({ title, subtitle, actions }) {
    const dialog = ensureSheet();
    sheetReturnFocus = document.activeElement;
    dialog.innerHTML = `<button type="button" class="m3-sheet-handle" aria-label="Close menu"></button>
      <h2 class="m3-sheet-title" id="m3-sheet-title">${title}</h2>
      ${subtitle ? `<p class="m3-sheet-subtitle">${subtitle}</p>` : ''}
      <div role="menu" aria-labelledby="m3-sheet-title"></div>`;
    const menu = dialog.querySelector('[role="menu"]');
    actions.forEach((action) => {
      const item = createElement('button', { type: 'button', className: 'm3-sheet-action', role: 'menuitem' }, `${icon(action.icon)}<span>${action.label}</span>`);
      item.addEventListener('click', async () => {
        await closeSheet(false);
        action.run();
      });
      menu.append(item);
    });
    // Arrow keys move between menu items.
    menu.addEventListener('keydown', (event) => {
      const items = [...menu.querySelectorAll('[role="menuitem"]')];
      const index = items.indexOf(document.activeElement);
      if (event.key === 'ArrowDown') items[(index + 1) % items.length]?.focus();
      else if (event.key === 'ArrowUp') items[(index - 1 + items.length) % items.length]?.focus();
      else return;
      event.preventDefault();
    });
    attachSheetDrag(dialog.querySelector('.m3-sheet-handle'), dialog, () => closeSheet());
    dialog.showModal();
    void dialog.offsetWidth;
    dialog.classList.add('is-open');
    root.classList.add('m3-overlay-open');
    menu.querySelector('[role="menuitem"]')?.focus();
  }

  async function closeSheet(restoreFocus = true) {
    if (!sheet?.open) return;
    sheet.classList.remove('is-open');
    root.classList.remove('m3-overlay-open');
    await wait(250);
    sheet.close();
    if (restoreFocus) sheetReturnFocus?.focus?.();
  }

  // ---- Leave confirmation (Requirements and Advisories) ----
  // These two destinations are on the DFA Consular website. Ask before opening them; nothing is
  // opened unless the user picks Continue.
  let confirmDialog = null;
  let confirmReturnFocus = null;

  function closeLeaveConfirm(restoreFocus = true) {
    if (!confirmDialog?.open) return Promise.resolve();
    confirmDialog.classList.remove('is-open');
    if (!drawer?.open) root.classList.remove('m3-overlay-open');
    return wait(250).then(() => {
      confirmDialog.close();
      if (restoreFocus) confirmReturnFocus?.focus?.();
    });
  }

  function openLeaveConfirm(item, origin) {
    if (!confirmDialog) {
      confirmDialog = createElement('dialog', { className: 'm3-sheet m3-confirm', role: 'alertdialog', 'aria-modal': 'true', 'aria-labelledby': 'm3-confirm-title', 'aria-describedby': 'm3-confirm-text' });
      body.append(confirmDialog);
      confirmDialog.addEventListener('cancel', (event) => {
        event.preventDefault();
        closeLeaveConfirm();
      });
      confirmDialog.addEventListener('click', (event) => {
        if (event.target === confirmDialog) closeLeaveConfirm();
      });
    }
    const url = new URL(item.href);
    const shown = `${url.hostname}${url.pathname.replace(/\/$/, '')}`;
    confirmReturnFocus = origin;
    confirmDialog.innerHTML = `<button type="button" class="m3-sheet-handle" aria-label="Close"></button>
      <div class="m3-confirm-body">
        <span class="m3-confirm-icon" aria-hidden="true">${icon(item.icon)}</span>
        <h2 class="m3-sheet-title" id="m3-confirm-title">Go to ${item.name}?</h2>
        <p class="m3-confirm-text" id="m3-confirm-text">You are about to open the <strong>${item.name}</strong> page on the DFA Consular website in a new tab. Your booking progress here stays as it is.</p>
        <p class="m3-confirm-url">${icon('openInNew')}<span>${shown}</span></p>
      </div>
      <div class="m3-confirm-actions">
        <button type="button" class="btn secondary" data-confirm-cancel>Cancel</button>
        <button type="button" class="btn primary" data-confirm-continue>Continue</button>
      </div>`;
    confirmDialog.querySelector('[data-confirm-cancel]').addEventListener('click', () => closeLeaveConfirm());
    confirmDialog.querySelector('[data-confirm-continue]').addEventListener('click', () => {
      // Open synchronously inside the click so pop-up blockers allow the new tab.
      window.open(item.href, '_blank', 'noopener,noreferrer');
      closeLeaveConfirm(false);
      closeDrawer();
    });
    attachSheetDrag(confirmDialog.querySelector('.m3-sheet-handle'), confirmDialog, () => closeLeaveConfirm());
    confirmDialog.showModal();
    void confirmDialog.offsetWidth;
    confirmDialog.classList.add('is-open');
    root.classList.add('m3-overlay-open');
    confirmDialog.querySelector('[data-confirm-cancel]').focus();
  }

  function enhanceLeaveConfirm() {
    document.addEventListener('click', (event) => {
      const link = event.target.closest('a[data-m3-confirm]');
      if (!link) return;
      const item = destinations.find((entry) => entry.id === link.dataset.m3Confirm);
      if (!item) return;
      event.preventDefault();
      openLeaveConfirm(item, link);
    });
  }

  // ---- Long-press context menus ----
  function addLongPress(element, getMenu, hintText) {
    if (element.dataset.m3LongPress) return;
    element.dataset.m3LongPress = 'true';
    element.classList.add('m3-longpress');
    if (!element.matches('a, button, input, select, textarea, [tabindex]')) element.tabIndex = 0;
    element.setAttribute('aria-haspopup', 'menu');
    if (hintText && !element.getAttribute('aria-description')) element.setAttribute('aria-description', hintText);

    let timer = null;
    let origin = null;
    let opened = false;
    const cancel = () => {
      window.clearTimeout(timer);
      timer = null;
      element.classList.remove('is-pressing');
    };
    const open = () => {
      cancel();
      if (sheet?.open) return;
      opened = true;
      navigator.vibrate?.(12);
      openSheet(getMenu());
    };
    element.addEventListener('pointerdown', (event) => {
      if (event.button !== 0 || event.pointerType === 'mouse') return;
      opened = false;
      origin = { x: event.clientX, y: event.clientY };
      element.classList.add('is-pressing');
      timer = window.setTimeout(open, 500);
    });
    element.addEventListener('pointermove', (event) => {
      if (timer && origin && Math.hypot(event.clientX - origin.x, event.clientY - origin.y) > 10) cancel();
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((type) => element.addEventListener(type, cancel));
    // Right-click, the context-menu key and Shift+F10 open the same menu without a long press.
    element.addEventListener('contextmenu', (event) => {
      event.preventDefault();
      if (!opened) open();
      opened = false;
    });
    // Swallow the click that follows a completed long press.
    element.addEventListener('click', (event) => {
      if (opened) {
        event.preventDefault();
        event.stopPropagation();
        opened = false;
      }
    }, true);
  }

  function enhanceLongPress() {
    // Appointment code: copy, share or look it up.
    document.querySelectorAll('.code-row > .code').forEach((code) => {
      addLongPress(code, () => {
        const value = code.textContent.trim();
        const actions = [{
          label: 'Copy appointment code',
          icon: 'copy',
          run: async () => showSnackbar(await copyText(value) ? `Copied ${value}` : 'Copy is not available in this browser'),
        }];
        if (navigator.share) {
          actions.push({
            label: 'Share appointment code',
            icon: 'share',
            run: () => navigator.share({ title: 'DFA passport appointment', text: `My DFA passport appointment code: ${value}` }).catch(() => {}),
          });
        }
        actions.push({ label: 'View this appointment', icon: 'search', run: () => { location.href = siteUrl('pages/other/view-appointment.html'); } });
        return { title: 'Appointment code', subtitle: value, actions };
      }, 'Press and hold, or right-click, for copy and share options.');
      if (!code.parentElement.nextElementSibling?.classList.contains('m3-longpress-hint')) {
        code.parentElement.after(createElement('small', { className: 'm3-longpress-hint', 'aria-hidden': 'true' }, 'Tip: press and hold the code to copy or share it.'));
      }
    });

    // Group applicant headings: move between applicants and reach the add/remove controls.
    const labels = [...document.querySelectorAll('.applicant-group > .applicant-label')];
    labels.forEach((label, index) => {
      addLongPress(label, () => {
        const actions = [];
        const name = applicantName(label);
        if (labels[index - 1]) actions.push({ label: `Go to ${labels[index - 1].firstChild.textContent.trim()}`, icon: 'up', run: () => focusHeading(labels[index - 1]) });
        if (labels[index + 1]) actions.push({ label: `Go to ${labels[index + 1].firstChild.textContent.trim()}`, icon: 'down', run: () => focusHeading(labels[index + 1]) });
        const manager = document.querySelector('#applicant-manager');
        if (manager?.querySelector('.manager-actions')) {
          actions.push({ label: 'Add or remove applicants', icon: 'groupAdd', run: () => { manager.scrollIntoView({ behavior: reducedMotion.matches ? 'auto' : 'smooth', block: 'center' }); manager.querySelector('button:not(:disabled)')?.focus({ preventScroll: true }); } });
        }
        if (name) actions.push({ label: 'Copy applicant name', icon: 'copy', run: async () => showSnackbar(await copyText(name) ? `Copied ${name}` : 'Copy is not available in this browser') });
        return { title: label.firstChild.textContent.trim(), subtitle: name || label.querySelector('span')?.textContent.trim(), actions };
      }, 'Press and hold, or right-click, for applicant shortcuts.');
    });
  }

  function applicantName(label) {
    const group = label.closest('.applicant-group');
    const carried = group?.querySelector(':scope > .applicant-name:not(.missing)')?.textContent.trim();
    if (carried) return carried;
    const given = group?.querySelector('input[id$="given"], #given-name')?.value.trim();
    const last = group?.querySelector('input[id$="-last"], #last-name')?.value.trim();
    return [given, last].filter(Boolean).join(' ');
  }

  function focusHeading(heading) {
    heading.scrollIntoView({ behavior: reducedMotion.matches ? 'auto' : 'smooth', block: 'start' });
    heading.focus({ preventScroll: true });
  }

  // Re-scan when common.js adds applicant cards (Step 2 "Add 1 Applicant").
  function watchApplicantCards() {
    document.querySelectorAll('.additional').forEach((list) => {
      new MutationObserver(enhanceLongPress).observe(list, { childList: true });
    });
  }

  // ---- Pickers as modal bottom sheets (compact windows) ----
  function enhancePickerSheets() {
    const selector = '.calendar-picker, details.dob';
    const contentOf = (details) => details.querySelector(':scope > .calendar, :scope > .dob-content');

    function closePicker(details, focusSummary = true) {
      details.open = false;
      if (focusSummary) details.querySelector('summary')?.focus();
    }

    // Toggle does not bubble, so listen in the capture phase for pickers added later.
    document.addEventListener('toggle', (event) => {
      const details = event.target;
      if (!(details instanceof HTMLDetailsElement) || !details.matches(selector)) return;
      const content = contentOf(details);
      if (details.open && compactQuery.matches && content) {
        if (!content.querySelector(':scope > .m3-sheet-handle')) {
          const handle = createElement('button', { type: 'button', className: 'm3-sheet-handle', 'aria-label': 'Close' });
          content.prepend(handle);
          attachSheetDrag(handle, content, () => closePicker(details));
        }
        root.classList.add('m3-overlay-open');
      } else if (!document.querySelector(`${selector.split(', ').map((item) => `${item}[open]`).join(', ')}`)) {
        root.classList.remove('m3-overlay-open');
      }
    }, true);

    // Tapping the scrim (the details element's own backdrop) closes the sheet.
    document.addEventListener('click', (event) => {
      const details = event.target;
      if (details instanceof HTMLDetailsElement && details.matches(selector) && details.open && compactQuery.matches) {
        event.preventDefault();
        closePicker(details);
      }
    });

    document.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape') return;
      const open = document.activeElement?.closest?.(`${selector.split(', ').map((item) => `${item}[open]`).join(', ')}`);
      if (open) closePicker(open);
    });
  }

  // Cancellation screens are bottom sheets on phones: drag down or tap the scrim to keep the appointment.
  function enhanceModalPage() {
    if (!body.classList.contains('modal-page')) return;
    const dialog = document.querySelector('.modal-page > .dialog');
    const dismissLink = dialog?.querySelector('.actions a.btn.secondary, .actions a.btn');
    if (!dialog || !dismissLink) return;
    const dismiss = () => {
      dialog.style.transition = `transform ${reducedMotion.matches ? 0 : 250}ms cubic-bezier(0.3, 0, 0.8, 0.15)`;
      dialog.style.transform = 'translateY(100%)';
      window.setTimeout(() => dismissLink.click(), reducedMotion.matches ? 0 : 250);
    };
    trackDrag(dialog, {
      filter: (event) => compactQuery.matches && event.clientY - dialog.getBoundingClientRect().top < 48,
      onMove: (dx, dy) => {
        if (dy <= 0) return;
        dialog.classList.add('is-dragging');
        dialog.style.transform = `translateY(${dy}px)`;
      },
      onEnd: (dx, dy, velocity, event, tapped) => {
        dialog.classList.remove('is-dragging');
        if (!tapped && (dy > dialog.offsetHeight * 0.25 || velocity.y > 0.5)) dismiss();
        else dialog.style.transform = '';
      },
    });
    body.addEventListener('click', (event) => {
      if (event.target === body && compactQuery.matches) dismiss();
    });
  }

  // ---- Sticky action bar on booking steps ----
  function enhanceActionBar() {
    if (!isBookingStep) return;
    const bars = [...document.querySelectorAll('main .panel .actions')];
    const bar = bars[bars.length - 1];
    if (!bar || !bar.querySelector('.btn.primary, button.btn, a.btn')) return;
    bar.classList.add('m3-action-bar');
    // Mark the bar while it floats over content so it can show elevation.
    const sentinel = createElement('div', { 'aria-hidden': 'true' });
    sentinel.style.cssText = 'height:1px;margin-top:-1px';
    bar.after(sentinel);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([entry]) => bar.classList.toggle('is-stuck', !entry.isIntersecting && entry.boundingClientRect.top > 0))
        .observe(sentinel);
    }
  }

  // ---- Loading state for navigation actions ----
  function enhanceLoadingStates() {
    // Window listeners run after common.js's document listeners, so a blocked (invalid) action is skipped.
    window.addEventListener('click', (event) => {
      const action = event.target.closest?.('a.btn.primary, .m3-action-bar a.btn, .pay-summary a.btn.primary, a.m3-fab');
      if (!action || event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      const href = action.getAttribute('href') || '';
      if (!href || href.startsWith('#') || /^(mailto|tel|javascript):/i.test(href) || action.target === '_blank' || action.hasAttribute('download')) return;
      action.classList.add('is-loading');
      action.setAttribute('aria-busy', 'true');
      // Clear the state if navigation does not happen (for example, a blocked download or a slow file:// load).
      window.setTimeout(() => clearLoading(action), 4000);
    });
    window.addEventListener('pageshow', () => document.querySelectorAll('.is-loading').forEach(clearLoading));
  }

  function clearLoading(element) {
    element.classList.remove('is-loading');
    element.removeAttribute('aria-busy');
  }

  // ---- Ripple ----
  function enhanceRipples() {
    const hosts = '.btn, .m3-fab, .m3-icon-btn, .m3-nav-item, .m3-drawer-item, .m3-sheet-action, .service, .day.available, .navigation a, .m3-segmented button';
    document.addEventListener('pointerdown', (event) => {
      if (reducedMotion.matches || event.button !== 0) return;
      let host = event.target.closest?.(hosts);
      if (!host || host.disabled || host.getAttribute('aria-disabled') === 'true' || host.classList.contains('is-loading')) return;
      if (host.classList.contains('m3-nav-item')) host = host.querySelector('.m3-nav-indicator') || host;
      if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
      let layer = host.querySelector(':scope > .m3-ripple-layer');
      if (!layer) {
        layer = createElement('span', { className: 'm3-ripple-layer', 'aria-hidden': 'true' });
        host.append(layer);
      }
      const rect = host.getBoundingClientRect();
      const size = Math.hypot(rect.width, rect.height) * 2;
      const ripple = createElement('span', { className: 'm3-ripple' });
      ripple.style.width = ripple.style.height = `${size}px`;
      ripple.style.left = `${event.clientX - rect.left - size / 2}px`;
      ripple.style.top = `${event.clientY - rect.top - size / 2}px`;
      layer.append(ripple);
      ripple.addEventListener('animationend', () => ripple.remove(), { once: true });
    }, { passive: true });
  }

  // ---- Horizontal swipe between payment channels ----
  function enhanceChannelSwipe() {
    const tabs = document.querySelector('.channel-tabs, .merchant-channel-tabs');
    const surface = document.querySelector('.channel-box, #merchant-provider-surface, .merchant-provider-surface');
    if (!tabs || !surface) return;
    const items = () => [...tabs.querySelectorAll('a, button')];
    const currentIndex = () => items().findIndex((item) => item.getAttribute('aria-current') === 'page' || item.getAttribute('aria-pressed') === 'true' || item.getAttribute('aria-selected') === 'true');

    let start = null;
    surface.addEventListener('touchstart', (event) => {
      if (event.touches.length !== 1) return;
      start = { x: event.touches[0].clientX, y: event.touches[0].clientY };
    }, { passive: true });
    surface.addEventListener('touchend', (event) => {
      if (!start) return;
      const touch = event.changedTouches[0];
      const dx = touch.clientX - start.x;
      const dy = touch.clientY - start.y;
      start = null;
      if (Math.abs(dx) < 64 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
      const list = items();
      const index = currentIndex();
      const target = list[index + (dx < 0 ? 1 : -1)];
      if (!target) {
        showSnackbar(dx < 0 ? 'This is the last payment channel' : 'This is the first payment channel');
        return;
      }
      const label = target.textContent.replace('✓', '').trim();
      if (target.tagName === 'A') {
        surface.classList.add(dx < 0 ? 'm3-swipe-out-left' : 'm3-swipe-out-right');
        window.setTimeout(() => { location.href = target.href; }, reducedMotion.matches ? 0 : 200);
      } else {
        target.click();
        showSnackbar(`${label} selected`);
      }
    }, { passive: true });

    if (!tabs.nextElementSibling?.classList.contains('m3-swipe-hint')) {
      tabs.after(createElement('p', { className: 'm3-swipe-hint', 'aria-hidden': 'true' }, 'Swipe the panel below left or right to switch channels.'));
    }
  }

  // ---- Home services carousel: swipe, drag-to-scroll and page dots ----
  function enhanceServicesCarousel() {
    const carousel = document.querySelector('.home .services');
    if (!carousel) return;
    const cards = [...carousel.querySelectorAll(':scope > .service')];
    const dots = createElement('div', { className: 'm3-carousel-dots', role: 'group', 'aria-label': 'Choose a service card' });
    cards.forEach((card, index) => {
      const name = card.textContent.replace(/\s+/g, ' ').trim();
      const dot = createElement('button', { type: 'button', 'aria-label': `Show ${name}`, 'aria-current': index === 0 ? 'true' : 'false' });
      dot.addEventListener('click', () => {
        carousel.scrollTo({ left: card.offsetLeft - carousel.offsetLeft - parseFloat(getComputedStyle(carousel).paddingLeft), behavior: reducedMotion.matches ? 'auto' : 'smooth' });
      });
      dots.append(dot);
    });
    carousel.after(dots);

    const updateDots = () => {
      const center = carousel.scrollLeft + carousel.clientWidth / 3;
      let active = 0;
      cards.forEach((card, index) => {
        if (card.offsetLeft - carousel.offsetLeft <= center) active = index;
      });
      if (carousel.scrollLeft + carousel.clientWidth >= carousel.scrollWidth - 4) active = cards.length - 1;
      [...dots.children].forEach((dot, index) => dot.setAttribute('aria-current', String(index === active)));
    };
    carousel.addEventListener('scroll', () => window.requestAnimationFrame(updateDots), { passive: true });
    enableDragScroll(carousel);
  }

  // Let mouse users drag a horizontal strip as touch users swipe it.
  function enableDragScroll(strip) {
    strip.classList.add('m3-drag-scroll');
    let drag = null;
    let suppressClick = false;
    strip.addEventListener('pointerdown', (event) => {
      if (event.pointerType !== 'mouse' || event.button !== 0) return;
      drag = { x: event.clientX, left: strip.scrollLeft, moved: false, id: event.pointerId };
    });
    strip.addEventListener('pointermove', (event) => {
      if (!drag) return;
      const dx = event.clientX - drag.x;
      if (!drag.moved && Math.abs(dx) > 6) {
        drag.moved = true;
        strip.classList.add('is-dragging');
        strip.setPointerCapture(drag.id);
      }
      if (drag.moved) strip.scrollLeft = drag.left - dx;
    });
    const end = () => {
      if (!drag) return;
      suppressClick = drag.moved;
      drag = null;
      strip.classList.remove('is-dragging');
    };
    strip.addEventListener('pointerup', end);
    strip.addEventListener('pointercancel', end);
    strip.addEventListener('click', (event) => {
      if (suppressClick) {
        event.preventDefault();
        event.stopPropagation();
        suppressClick = false;
      }
    }, true);
    strip.addEventListener('dragstart', (event) => event.preventDefault());
  }

  // ---- Touch-target audit (developer aid: add ?m3-audit=1 to any screen URL) ----
  function runTouchAudit() {
    if (new URLSearchParams(location.search).get('m3-audit') !== '1') return;
    window.setTimeout(() => {
      const controls = document.querySelectorAll('a[href], button, input:not([type="hidden"]), select, textarea, summary, [role="button"], [tabindex]:not([tabindex="-1"])');
      const small = [];
      controls.forEach((control) => {
        const rect = control.getBoundingClientRect();
        if (!rect.width || !rect.height || getComputedStyle(control).visibility === 'hidden') return;
        if (control.closest('dialog:not([open]), details:not([open]) > :not(summary)')) return;
        // Inline links inside running text are exempt under WCAG 2.5.8.
        if (control.tagName === 'A' && getComputedStyle(control).display === 'inline') return;
        // Radios and checkboxes are measured by their label, which is the touch target.
        const target = control.matches('input[type="radio"], input[type="checkbox"]') ? control.closest('label') || control : control;
        const box = target.getBoundingClientRect();
        if (box.width < 44 || box.height < 44) {
          target.style.outline = '3px dashed #d00';
          small.push(`${target.tagName.toLowerCase()}${target.id ? `#${target.id}` : ''}.${[...target.classList].join('.')} ${Math.round(box.width)}x${Math.round(box.height)} "${target.textContent.trim().slice(0, 24)}"`);
        }
      });
      root.dataset.m3Audit = JSON.stringify(small);
    }, 600);
  }

  function init() {
    detectScreen();
    buildAppBar();
    buildNavigationBar();
    buildFab();
    buildDrawer();
    enhanceActionBar();
    enhancePickerSheets();
    enhanceModalPage();
    enhanceLeaveConfirm();
    enhanceLongPress();
    watchApplicantCards();
    enhanceLoadingStates();
    enhanceRipples();
    enhanceChannelSwipe();
    enhanceServicesCarousel();
    runTouchAudit();
    // Close overlays when the window grows past the phone/tablet shell.
    shellQuery.addEventListener?.('change', (event) => {
      if (!event.matches) closeDrawer();
    });
  }

  // common.js (deferred) also starts on DOMContentLoaded and builds applicant cards, codes and
  // progress markup; wait one task so this layer enhances the finished screen.
  const start = () => window.setTimeout(init, 0);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
})();
