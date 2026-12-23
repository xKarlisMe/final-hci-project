// Applies shared browser behavior across the static passport appointment prototype.
// Drafts and checkout state use session storage. Demo appointment records use local storage.
(() => {
  // Shared DOM and storage conventions used by form preparation, validation, and navigation.
  const controls = 'input:not([type="hidden"]):not([type="search"]):not([type="submit"]):not([type="button"]), select, textarea';
  const errorClass = 'field-error';
  const storagePrefix = 'dfa-appointment:';
  const testingModeStorageKey = 'dfa-developer-testing-mode';
  // Map form submissions that advance to the next booking page.
  const nextPages = {
    'applicant-family.html': 'application-contact.html',
    'application-contact.html': 'review-payment.html',
    'review-payment.html': 'payment-wallet.html',
    'group-personal.html': 'group-step-3.html',
    'group-step-3.html': 'group-review.html',
    'group-review.html': 'group-payment-wallet.html'
  };
  // Sample options added to the matching selects alongside options supplied by the HTML.
  const choices = {
    region: ['ASIA PACIFIC', 'AMERICAS', 'EUROPE', 'MIDDLE EAST AND AFRICA'],
    country: ['Philippines', 'Australia', 'China', 'Hong Kong', 'India', 'Indonesia', 'Japan', 'Malaysia', 'New Zealand', 'Singapore', 'South Korea', 'Taiwan', 'Thailand', 'United Arab Emirates', 'United Kingdom', 'United States', 'Canada'],
    office: [
      'DFA ASEANA', 'BAGUIO (SM CITY BAGUIO)', 'CONSULAR OFFICE CENTRAL (ROBINSONS GALLERIA)',
      'CONSULAR OFFICE EAST (SM MEGAMALL)', 'CONSULAR OFFICE NORTH (ROBINSONS NOVALICHES)',
      'CONSULAR OFFICE NORTHEAST (ALI MALL)', 'CONSULAR OFFICE SOUTH (FESTIVAL MALL)',
      'CONSULAR OFFICE WEST (SM CITY MANILA)', 'CEBU (ROBINSONS GALLERIA CEBU)',
      'DAVAO (SM CITY DAVAO)', 'CAGAYAN DE ORO (SM CITY CDO)', 'ILOILO (SM CITY ILOILO)',
      'BACOLOD (AYALA MALLS CAPITOL CENTRAL)', 'SAN FERNANDO (ROBINSONS STARMILLS)',
      'ANGELES (ROBINSONS PLACE ANGELES)', 'PUERTO PRINCESA (SM CITY PUERTO PRINCESA)'
    ],
    province: ['Metro Manila', 'Abra', 'Agusan del Norte', 'Aklan', 'Albay', 'Batangas', 'Benguet', 'Bulacan', 'Cavite', 'Cebu', 'Davao del Sur', 'Iloilo', 'Laguna', 'Pampanga', 'Rizal', 'Zambales', 'Other'],
    city: ['Paranaque City', 'Manila City', 'Quezon City', 'Makati City', 'Pasay City', 'Taguig City', 'Mandaluyong City', 'Pasig City', 'Muntinlupa City', 'Caloocan City', 'Cebu City', 'Davao City', 'Baguio City', 'Iloilo City', 'Cagayan de Oro City']
  };
  // Office profiles keyed by the exact option value. Contact details and hours are optional.
  const officeDetails = {
    'DFA ASEANA': {
      address: 'Aseana Business Park, Bradco Avenue, Diosdado Macapagal Boulevard, Parañaque City'
    },
    'BAGUIO (SM CITY BAGUIO)': {
      address: 'SM City Baguio, Upper Basement, Luneta Hill, Upper Session Road corner Gov. Pack Road, Baguio City 2600',
      phone: '(074) 422-1465'
    },
    'CONSULAR OFFICE CENTRAL (ROBINSONS GALLERIA)': {
      address: 'Lower Ground Floor, Lingkod Pinoy Center, Robinsons Galleria, West Lane, EDSA corner Ortigas Avenue, Quezon City',
      phone: '(02) 8631-0806',
      hours: 'Monday to Friday, 8:00 AM to 5:00 PM'
    },
    'CONSULAR OFFICE EAST (SM MEGAMALL)': {
      address: '7th Floor, SM Megamall Building C, EDSA corner Julia Vargas Avenue, Mandaluyong City',
      phone: '(02) 8234-2478',
      hours: 'Monday to Friday, 8:00 AM to 5:00 PM'
    },
    'CONSULAR OFFICE NORTH (ROBINSONS NOVALICHES)': {
      address: '3rd Floor, Lingkod Pinoy Center Building B, Robinsons Novaliches, Quirino Highway, Barangay Pasong Putik, Quezon City',
      phone: '(02) 8372-7902',
      hours: 'Monday to Friday, 8:00 AM to 5:00 PM'
    },
    'CONSULAR OFFICE NORTHEAST (ALI MALL)': {
      address: 'Level 2, Ali Mall, Araneta City, Cubao, Quezon City',
      phone: '(02) 8293-0105',
      hours: 'Monday to Friday, 8:00 AM to 5:00 PM'
    },
    'CONSULAR OFFICE SOUTH (FESTIVAL MALL)': {
      address: '3rd Level, West Wing of Festival Mall, Alabang, Muntinlupa City',
      phone: '(02) 8551-1051',
      hours: 'Monday to Friday, 8:00 AM to 5:00 PM'
    },
    'CONSULAR OFFICE WEST (SM CITY MANILA)': {
      address: '5th Floor, SM City Manila, Natividad Almeda Lopez Street corner San Marcelino Street, Ermita, Manila',
      phone: '(02) 8536-9995',
      hours: 'Monday to Friday, 8:00 AM to 5:00 PM'
    }
  };

  // Extend matching location selects with sample choices while keeping existing options unique.
  function addChoices() {
    Object.entries(choices).forEach(([id, options]) => {
      // City and Province lists are shared by Applicant 1 and every additional applicant.
      const selector = id === 'city' ? 'select#city, select[id$="-contact-1"]'
        : id === 'province' ? 'select#province, select[id$="-province"]'
          : `select#${id}`;
      document.querySelectorAll(selector).forEach((select) => {
        [...select.options].forEach((option) => {
          // Use the same stored value for the existing Parañaque option and the added city choice.
          if (option.value.toLowerCase().startsWith('para') && option.textContent.includes('City')) {
            option.value = 'Paranaque City';
            option.textContent = 'Paranaque City';
          }
        });
        const existing = new Set([...select.options].map((option) => option.value));
        options.forEach((value) => {
          if (existing.has(value)) return;
          select.add(new Option(value, value));
          existing.add(value);
        });
      });
    });
  }

  // Render the selected office's details in the site panel, using the official directory when a profile is unavailable.
  function updateSiteDetails() {
    const officeSelect = document.querySelector('#office');
    const section = [...document.querySelectorAll('section.chunk')].find((item) =>
      item.querySelector(':scope > h3')?.textContent.trim() === 'Site details'
    );
    if (!officeSelect || !section) return;

    let panel = section.querySelector('.site-details')
      || section.querySelector(':scope > .note')
      || section.querySelector(':scope > p');
    if (!panel) {
      panel = document.createElement('div');
      panel.setAttribute('aria-live', 'polite');
      section.append(panel);
    }
    if (panel.tagName !== 'P') section.querySelectorAll(':scope > p').forEach((item) => item.remove());
    panel.className = 'note site-details';
    panel.setAttribute('aria-live', 'polite');
    panel.replaceChildren();
    const officeName = officeSelect.value;
    if (!officeName) {
      const prompt = document.createElement('p');
      prompt.textContent = 'Select a consular office to view its details.';
      panel.append(prompt);
      return;
    }

    const heading = document.createElement('h4');
    heading.textContent = officeName;
    panel.append(heading);
    const details = officeDetails[officeName];
    if (!details) {
      const note = document.createElement('p');
      note.textContent = 'Check the official directory for current address and contact information.';
      const directory = document.createElement('a');
      directory.href = 'https://consular.dfa.gov.ph/directory-co/';
      directory.target = '_blank';
      directory.rel = 'noopener noreferrer';
      directory.textContent = 'DFA Consular Office Directory';
      panel.append(note, directory);
      return;
    }

    const address = document.createElement('p');
    address.textContent = `Office address: ${details.address}`;
    panel.append(address);
    if (details.phone) {
      const phone = document.createElement('p');
      phone.textContent = `Contact number: ${details.phone}`;
      panel.append(phone);
    }
    if (details.hours) {
      const hours = document.createElement('p');
      hours.textContent = `Office hours: ${details.hours}`;
      panel.append(hours);
    }
  }

  // ---- Terms & Privacy consent ----
  // Given only on the full Terms page and kept for this browser-tab session (outside the booking-draft
  // prefix, so starting a new booking does not ask again). Every booking-flow page requires it.
  const termsConsentKey = 'dfa-terms-consent:v1';
  const termsVersion = '2026-11';
  const termsNoticeKey = 'dfa-terms-notice:v1';
  const consentRequiredPages = new Set([
    'appointment-schedule.html', 'applicant-family.html', 'application-contact.html', 'review-payment.html',
    'payment-wallet.html', 'payment-bank.html', 'payment-qr.html',
    'group-site.html', 'group-personal.html', 'group-step-3.html', 'group-application.html', 'group-family.html',
    'group-contact.html', 'group-contact-person.html', 'group-consent.html', 'group-review.html',
    'group-payment-wallet.html', 'group-payment-bank.html', 'group-payment-qr.html',
    'payment-merchant.html'
  ]);

  // Return the recorded consent ({ agreedAt, version }) for the current terms, or null.
  function getTermsConsent() {
    try {
      const consent = JSON.parse(sessionStorage.getItem(termsConsentKey) || 'null');
      return consent?.agreedAt && consent.version === termsVersion ? consent : null;
    } catch {
      return null;
    }
  }

  function formatConsentTime(iso) {
    const date = new Date(iso);
    return Number.isNaN(date.getTime()) ? '' : new Intl.DateTimeFormat('en-PH', {
      dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Manila'
    }).format(date);
  }

  // Booking-flow pages: without consent, go back to the booking page (no way around it by URL or refresh).
  // Returns true when the page is being redirected.
  function enforceTermsConsent() {
    const page = location.pathname.split('/').pop();
    // Developer/testing mode lets testers open any booking stage without agreeing first.
    if (!consentRequiredPages.has(page) || getTermsConsent() || isDeveloperTestingMode()) return false;
    try {
      sessionStorage.setItem(termsNoticeKey, 'Please read the full Terms & Conditions and Privacy Policy and agree at the bottom of that page before booking an appointment.');
    } catch {
      // The redirect still happens without the note.
    }
    location.replace('../homepage/book-appointment.html#consent-status');
    return true;
  }

  // Terms page: the agreement checkbox (never pre-ticked) enables "Agree and continue", which records consent.
  // Booking page: show the consent status and lock or unlock the Start buttons.
  function initializeTermsConsent() {
    const consent = getTermsConsent();
    const checkbox = document.querySelector('#terms-consent');
    if (checkbox) {
      const box = checkbox.closest('.consent-box');
      const button = document.querySelector('#consent-continue');
      const confirmation = document.querySelector('#consent-confirmation');
      checkbox.checked = false;
      if (consent && confirmation) {
        confirmation.hidden = false;
        confirmation.textContent = `You already agreed on ${formatConsentTime(consent.agreedAt)}. You can go back and start booking.`;
      }
      const sync = () => {
        button.disabled = !checkbox.checked;
        box?.classList.toggle('agreed', checkbox.checked);
      };
      checkbox.addEventListener('change', sync);
      sync();
      button.addEventListener('click', () => {
        if (!checkbox.checked) return;
        const record = { agreedAt: new Date().toISOString(), version: termsVersion };
        try {
          sessionStorage.setItem(termsConsentKey, JSON.stringify(record));
        } catch {
          confirmation.hidden = false;
          confirmation.textContent = 'Your agreement could not be saved in this browser. Please allow site storage and try again.';
          return;
        }
        confirmation.hidden = false;
        confirmation.textContent = '✓ Agreement recorded. Returning to booking…';
        button.disabled = true;
        location.href = '../homepage/book-appointment.html#consent-status';
      });
    }

    const status = document.querySelector('#consent-status');
    if (!status) return;
    const testing = isDeveloperTestingMode();
    const starts = document.querySelectorAll('.gateway .type-buttons a');
    starts.forEach((link) => {
      if (consent || testing) link.removeAttribute('aria-disabled');
      else link.setAttribute('aria-disabled', 'true');
    });
    if (testing && !consent) {
      status.classList.add('testing-bypass');
      const note = document.createElement('p');
      note.className = 'consent-testing-note';
      note.textContent = 'Developer/testing mode: the agreement requirement is bypassed so every booking stage can be inspected. No consent is recorded. Regular users must still agree.';
      status.append(note);
    }
    status.classList.toggle('agreed', Boolean(consent));
    const state = status.querySelector('.consent-state');
    if (consent) {
      state.replaceChildren();
      const strong = document.createElement('strong');
      strong.textContent = '✓ Terms and Privacy Policy accepted';
      state.append(strong, ` on ${formatConsentTime(consent.agreedAt)}. You can now start an Individual or Group appointment.`);
    }
    let notice = null;
    try {
      notice = sessionStorage.getItem(termsNoticeKey);
      sessionStorage.removeItem(termsNoticeKey);
    } catch {
      notice = null;
    }
    if (notice && !consent) showConsentReminder(notice);
  }

  // Explain on the booking page why booking is locked.
  function showConsentReminder(text) {
    const status = document.querySelector('#consent-status');
    if (!status) return;
    let reminder = status.querySelector('.consent-reminder');
    if (!reminder) {
      reminder = document.createElement('p');
      reminder.className = 'consent-reminder field-error';
      reminder.setAttribute('role', 'alert');
      status.append(reminder);
    }
    reminder.textContent = text;
    status.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  // ---- Step 1 "Back": confirm before leaving the booking ----
  // Set when the user confirms leaving, so the page does not save its fields again on the way out.
  let discardingBooking = false;

  // Remove every temporary booking value for this tab: drafts, group size, payment, lookup and handoff notes.
  // Terms consent is kept, so the user is not asked to agree again in the same session.
  function discardBookingSession() {
    discardingBooking = true;
    clearAppointmentSession();
    try {
      [lookupHandoffKey, groupStepNoticeKey].forEach((key) => sessionStorage.removeItem(key));
    } catch {
      // Nothing else to clear if storage is unavailable.
    }
  }

  // Step 1 (individual schedule and group schedule): the Back button asks before leaving and clearing the booking.
  function initializeStepOneBackConfirm() {
    const page = location.pathname.split('/').pop();
    if (page !== 'appointment-schedule.html' && page !== 'group-site.html') return;
    const back = document.querySelector('main .actions a.btn.secondary[href$="book-appointment.html"]');
    if (!back) return;

    const dialog = document.createElement('dialog');
    dialog.className = 'payment-reminder-dialog leave-booking-dialog';
    dialog.setAttribute('aria-labelledby', 'leave-booking-title');
    dialog.setAttribute('aria-describedby', 'leave-booking-copy');
    const title = document.createElement('h2');
    title.id = 'leave-booking-title';
    title.textContent = 'Leave Appointment Booking?';
    const warning = document.createElement('p');
    warning.id = 'leave-booking-copy';
    warning.className = 'leave-booking-warning';
    warning.textContent = 'Are you sure you want to go back to the appointment booking start page? All information you have entered and completed throughout the booking process will be permanently lost.';
    const actions = document.createElement('div');
    actions.className = 'actions';
    const cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.className = 'btn secondary';
    cancel.textContent = 'Cancel';
    const confirm = document.createElement('button');
    confirm.type = 'button';
    confirm.className = 'btn leave-booking-confirm';
    confirm.textContent = 'Yes, Go Back';
    actions.append(cancel, confirm);
    dialog.append(title, warning, actions);
    document.body.append(dialog);

    back.addEventListener('click', (event) => {
      event.preventDefault();
      dialog.showModal();
      cancel.focus();
    });
    cancel.addEventListener('click', () => dialog.close());
    // Clicking the dimmed backdrop (outside the box) also cancels.
    dialog.addEventListener('click', (event) => {
      if (event.target !== dialog) return;
      const box = dialog.getBoundingClientRect();
      const outside = event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom;
      if (outside) dialog.close();
    });
    dialog.addEventListener('close', () => back.focus());
    confirm.addEventListener('click', () => {
      discardBookingSession();
      location.href = back.href;
    });
  }

  // Return the page's draft-storage name. The current group Step 3 page shares the legacy application key.
  function getPageName() {
    const page = location.pathname.split('/').pop();
    return page === 'group-step-3.html' ? 'group-application.html' : page;
  }

  // Read a JSON draft value by page and field. Missing, unreadable, or malformed values return null.
  function getStoredValue(page, field) {
    try {
      const value = sessionStorage.getItem(`${storagePrefix}${page}:${field}`);
      return value === null ? null : JSON.parse(value);
    } catch {
      return null;
    }
  }

  // Save a JSON draft value by page and field for the current browser session.
  function storeValue(page, field, value) {
    try {
      sessionStorage.setItem(`${storagePrefix}${page}:${field}`, JSON.stringify(value));
    } catch {
      return;
    }
  }

  // Identify file URLs and local development hosts where testing mode is available.
  function isLocalDevelopmentHost() {
    const hostname = location.hostname.toLowerCase();
    return location.protocol === 'file:' || hostname === 'localhost' || hostname.endsWith('.localhost')
      || hostname === '::1' || hostname === '[::1]' || /^127(?:\.\d{1,3}){3}$/.test(hostname)
      || hostname.endsWith('.test');
  }

  // Resolve testing mode from the local URL and session setting. The query flag can enable or clear it.
  function isDeveloperTestingMode() {
    if (!isLocalDevelopmentHost()) return false;
    try {
      const requestedMode = new URLSearchParams(location.search).get('dfa-testing');
      if (requestedMode === '1') sessionStorage.setItem(testingModeStorageKey, 'enabled');
      if (requestedMode === '0') sessionStorage.removeItem(testingModeStorageKey);
      return sessionStorage.getItem(testingModeStorageKey) === 'enabled';
    } catch {
      return new URLSearchParams(location.search).get('dfa-testing') === '1';
    }
  }

  // Show active testing-mode context and provide an exit that restores normal validation on reload.
  function addDeveloperTestingBanner() {
    if (!isDeveloperTestingMode()) return;
    const main = document.querySelector('main');
    if (!main) return;
    const banner = document.createElement('aside');
    banner.className = 'developer-testing-banner';
    banner.setAttribute('role', 'status');
    const message = document.createElement('span');
    const progressHeading = document.querySelector('.sidebar[aria-label="Booking progress"] h2')?.textContent.trim();
    const progressStatus = progressHeading ? ` Progress tracker preview is active (${progressHeading}).` : '';
    const combinedGroupStage = location.pathname.endsWith('/group-step-3.html') || location.pathname.endsWith('/group-application.html')
      ? ' Group Step 3 includes application and contact sections for every applicant on this page.'
      : '';
    const merchantPreviewStatus = document.body.classList.contains('merchant-preview')
      ? ' Testing includes GCash, Maya, BPI, BDO, UnionBank, and QR Ph previews with a simulated receipt; no funds are transferred.'
      : '';
    message.textContent = `DEVELOPER / TESTING MODE - Required-field, dropdown, step-order and Terms consent checks are bypassed. Bookings made now are saved as TEST RECORDS; payments are simulated and nothing is sent.${progressStatus}${combinedGroupStage}${merchantPreviewStatus}`;
    const exit = document.createElement('button');
    exit.type = 'button';
    exit.textContent = 'Exit testing mode';
    // Clear the persisted flag and remove it from the URL before reloading.
    exit.addEventListener('click', () => {
      try {
        sessionStorage.removeItem(testingModeStorageKey);
      } catch {
        // Reload still exits when session storage is unavailable.
      }
      const url = new URL(location.href);
      url.searchParams.delete('dfa-testing');
      history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
      location.reload();
    });
    banner.append(message, exit, buildTestingPageIndex());
    const intro = main.querySelector('.intro');
    if (intro) intro.after(banner);
    else main.prepend(banner);
  }

  // Testing mode: a collapsible list linking to every page, grouped by flow, so any stage can be opened directly.
  function buildTestingPageIndex() {
    const path = location.pathname;
    const marker = path.lastIndexOf('/pages/');
    const root = marker >= 0 ? path.slice(0, marker + 1) : path.slice(0, path.lastIndexOf('/') + 1);
    const groups = [
      ['Start', [['Homepage', 'pages/homepage/index.html'], ['Booking start (Terms)', 'pages/homepage/book-appointment.html'], ['Full Terms & Privacy', 'pages/other/terms-privacy.html']]],
      ['Individual booking', [['Step 1 · Schedule', 'pages/individual/appointment-schedule.html'], ['Step 2 · Applicant & family', 'pages/individual/applicant-family.html'],
        ['Step 3 · Application & contact', 'pages/individual/application-contact.html'], ['Step 4 · Review & payment', 'pages/individual/review-payment.html'],
        ['Payment · E-wallet', 'pages/individual/payment-wallet.html'], ['Payment · Bank', 'pages/individual/payment-bank.html'], ['Payment · QR', 'pages/individual/payment-qr.html'],
        ['Confirmation', 'pages/individual/confirmation.html']]],
      ['Group booking', [['Step 1 · Schedule', 'pages/group/group-site.html'], ['Step 2 · Applicants & family (add/remove)', 'pages/group/group-personal.html'],
        ['Step 3 · Application & contact', 'pages/group/group-step-3.html'], ['Step 4 · Review', 'pages/group/group-review.html'],
        ['Payment · E-wallet', 'pages/group/group-payment-wallet.html'], ['Payment · Bank', 'pages/group/group-payment-bank.html'], ['Payment · QR', 'pages/group/group-payment-qr.html'],
        ['Confirmation', 'pages/group/group-confirmation.html']]],
      ['Payment merchant & records', [['Merchant checkout (simulated)', 'pages/other/payment-merchant.html'], ['View Appointment lookup', 'pages/other/view-appointment.html'],
        ['Appointment details', 'pages/other/appointment-details.html'], ['Group appointment details', 'pages/group/group-appointment-details.html'],
        ['Cancel appointment', 'pages/other/cancel-appointment.html'], ['Cancel group appointment', 'pages/group/cancel-group.html'], ['Cancellation result', 'pages/other/cancellation-result.html']]],
      ['Information', [['Requirements', 'pages/other/requirements.html'], ['Advisories', 'pages/other/advisories.html']]]
    ];
    const details = document.createElement('details');
    details.className = 'testing-page-index';
    const summary = document.createElement('summary');
    summary.textContent = 'Jump to any page';
    // Browsers do not lay out <details> itself as a grid, so the groups get their own container.
    const grid = document.createElement('div');
    grid.className = 'testing-page-grid';
    details.append(summary, grid);
    const current = path.split('/').slice(-2).join('/');
    groups.forEach(([title, links]) => {
      const section = document.createElement('div');
      const heading = document.createElement('strong');
      heading.textContent = title;
      const list = document.createElement('ul');
      links.forEach(([label, href]) => {
        const item = document.createElement('li');
        const link = document.createElement('a');
        link.href = root + href;
        link.textContent = label;
        if (href.endsWith(current)) link.setAttribute('aria-current', 'page');
        item.append(link);
        list.append(item);
      });
      section.append(heading, list);
      grid.append(section);
    });
    return details;
  }

  // Convert the page's booking steps into horizontal progress using the marked current or completed step.
  function initializeHorizontalProgress() {
    const sidebar = document.querySelector('.sidebar[aria-label="Booking progress"]');
    const list = sidebar?.querySelector('ol');
    if (!sidebar || !list) return;
    const steps = [...list.querySelectorAll(':scope > .step')];
    if (!steps.length) return;

    const currentIndex = steps.findIndex((step) => step.classList.contains('current'));
    const completedCount = steps.filter((step) => step.classList.contains('done')).length;
    const activeIndex = currentIndex >= 0 ? currentIndex : Math.max(0, completedCount - 1);
    // Inset the track by half a step so it starts and ends at the marker centers.
    const trackInset = 50 / steps.length;
    const trackLength = 100 - trackInset * 2;
    const progressRatio = steps.length === 1 ? 1 : activeIndex / (steps.length - 1);
    const targetWidth = `${trackLength * progressRatio}%`;
    const progressStorageKey = `${storagePrefix}progress-width`;
    let previousRatio = 0;
    try {
      const savedRatio = Number(sessionStorage.getItem(progressStorageKey));
      if (Number.isFinite(savedRatio)) previousRatio = Math.max(0, Math.min(1, savedRatio));
      sessionStorage.setItem(progressStorageKey, String(progressRatio));
    } catch {
      previousRatio = 0;
    }

    document.body.classList.add('has-horizontal-progress');
    list.classList.add('horizontal-progress-list');
    list.style.setProperty('--step-count', steps.length);
    list.style.setProperty('--track-inset', `${trackInset}%`);
    list.style.setProperty('--progress-fill-width', `${trackLength * previousRatio}%`);

    // Wrap each step number and optional icon together for CSS to render as one marker.
    steps.forEach((step) => {
      const number = step.querySelector(':scope > .number');
      const icon = step.querySelector(':scope > img.icon');
      if (!number || step.querySelector(':scope > .progress-marker')) return;
      const marker = document.createElement('span');
      marker.className = 'progress-marker';
      marker.append(number);
      if (icon) marker.append(icon);
      step.prepend(marker);
    });

    // Allow the browser to paint the stored width before applying the new width for the transition.
    requestAnimationFrame(() => {
      requestAnimationFrame(() => list.style.setProperty('--progress-fill-width', targetWidth));
    });
  }

  // Remove draft and checkout values in the appointment session namespace when starting a new booking.
  function clearAppointmentSession() {
    try {
      // Collect the keys first: removing while indexing can skip keys because storage order may change.
      Object.keys(sessionStorage)
        .filter((key) => key.startsWith(storagePrefix))
        .forEach((key) => sessionStorage.removeItem(key));
    } catch {
      return;
    }
  }

  // Persist an identified control in the current page draft. Radios store the selected group value and checkboxes store booleans.
  function saveControl(control) {
    if (!control.id && !control.name) return;
    if (control.type === 'radio' && !control.checked) return;
    const field = control.type === 'radio' ? control.name : control.id || control.name;
    const value = control.type === 'checkbox' ? control.checked : control.value;
    storeValue(getPageName(), field, value);
  }

  // Save all matching controls currently in the document before navigation or submission.
  function saveVisibleControls() {
    document.querySelectorAll(controls).forEach(saveControl);
  }

  // Reapply stored values to controls whose IDs or names match. The booking gateway requires fresh terms consent.
  function restoreControls() {
    const page = getPageName();
    document.querySelectorAll(controls).forEach((control) => {
      if (page === 'book-appointment.html' && control.id === 'terms') return;
      // The Terms agreement box is never pre-ticked from a saved draft; consent is recorded separately.
      if (control.id === 'terms-consent') return;
      if (!control.id && !control.name) return;
      const field = control.type === 'radio' ? control.name : control.id || control.name;
      const value = getStoredValue(page, field);
      if (value === null) return;
      if (control.type === 'radio') control.checked = control.value === value;
      else if (control.type === 'checkbox') control.checked = Boolean(value);
      else if (control.tagName !== 'SELECT') {
        control.value = typeof value === 'string' ? value.toUpperCase() : value;
      } else {
        const option = [...control.options].find((item) => item.value.toLowerCase() === String(value).toLowerCase());
        if (option) control.value = option.value;
      }
    });
  }

  // Philippine holidays with fixed dates (month-day). Consular offices are shown as closed on these days.
  const closedHolidays = new Set(['1-1', '4-9', '5-1', '6-12', '8-21', '11-1', '11-2', '11-30', '12-8', '12-24', '12-25', '12-30', '12-31']);
  const calendarMonths = 3;

  // Midnight tomorrow: the earliest day that can be booked.
  function firstBookableDate() {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  }

  // Replace the sample month in the page with the current month and the next two. Past days, weekends and
  // fixed holidays are closed. Which open days are "fully booked" is sample data, the same for every user.
  function buildCalendar() {
    const calendar = document.querySelector('.calendar-picker .calendar');
    const sample = calendar?.querySelector('.days');
    const title = calendar?.querySelector('h2');
    if (!sample || !title) return;
    const earliest = firstBookableDate();
    const now = new Date();
    const weekdays = [...sample.querySelectorAll('.weekday')];
    const months = [];
    for (let offset = 0; months.length < calendarMonths; offset++) {
      const first = new Date(now.getFullYear(), now.getMonth() + offset, 1);
      const monthName = new Intl.DateTimeFormat('en-US', { month: 'long' }).format(first);
      const grid = document.createElement('div');
      grid.className = 'days';
      grid.append(...weekdays.map((item) => item.cloneNode(true)));
      const dayCount = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
      for (let number = 1; number <= dayCount; number++) {
        const date = new Date(first.getFullYear(), first.getMonth(), number);
        const closed = date < earliest || [0, 6].includes(date.getDay()) || closedHolidays.has(`${first.getMonth() + 1}-${number}`);
        const state = closed ? 'closed' : (number * 5 + first.getMonth()) % 6 === 0 ? 'booked' : 'available';
        const button = document.createElement('button');
        button.type = 'button';
        button.className = `day ${state}`;
        button.disabled = state !== 'available';
        button.setAttribute('aria-label', `${monthName} ${number}, ${first.getFullYear()}, ${state === 'booked' ? 'fully booked' : state}`);
        if (number === 1) button.style.gridColumnStart = String(first.getDay() + 1);
        const label = document.createElement('span');
        label.textContent = number;
        const mark = document.createElement('small');
        mark.textContent = { available: '✓', booked: '×', closed: '–' }[state];
        button.append(label, mark);
        grid.append(button);
      }
      // Skip the current month when nothing in it can still be booked.
      if (offset || grid.querySelector('.day.available')) months.push({ grid, name: `${monthName} ${first.getFullYear()}` });
    }

    // Every month stays in the page and only one is visible, so the assistant can read all open dates.
    let shown = 0;
    const nav = document.createElement('div');
    nav.className = 'calendar-nav';
    const [previous, next] = [['‹ Previous month', -1], ['Next month ›', 1]].map(([text, step]) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'btn secondary';
      button.textContent = text;
      button.addEventListener('click', () => showMonth(shown + step));
      nav.append(button);
      return button;
    });
    function showMonth(index) {
      shown = Math.max(0, Math.min(months.length - 1, index));
      months.forEach((month, position) => { month.grid.hidden = position !== shown; });
      title.textContent = months[shown].name;
      previous.disabled = shown === 0;
      next.disabled = shown === months.length - 1;
    }
    title.setAttribute('aria-live', 'polite');
    title.after(nav);
    sample.replaceWith(...months.map((month) => month.grid));
    showMonth(0);
    // Open the picker on the month of the chosen date.
    calendar.closest('.calendar-picker').addEventListener('toggle', (event) => {
      const chosen = months.findIndex((month) => month.grid.querySelector('[aria-pressed="true"]'));
      if (event.target.open && chosen >= 0) showMonth(chosen);
    });
  }

  // Apply a selected date to the calendar disclosure, its status text, and the matching available day.
  function updateDatePicker(picker, date) {
    if (!picker || !date) return;
    picker.dataset.selectedDate = date;
    const summary = picker.querySelector('summary');
    if (summary) {
      summary.replaceChildren(document.createTextNode(date));
      summary.classList.add('has-selected-date');
      summary.setAttribute('aria-label', `Appointment date ${date}`);
    }
    const status = picker.parentElement.querySelector('.calendar-status');
    if (status) {
      status.textContent = `Selected date: ${date}.`;
      status.setAttribute('aria-live', 'polite');
    }
    const selectedDay = [...picker.querySelectorAll('.day.available')]
      .find((day) => day.getAttribute('aria-label')?.replace(/, available$/, '') === date);
    selectedDay?.setAttribute('aria-pressed', 'true');
    picker.open = false;
  }

  // Enable time selection once a date exists. Clear a stale slot on date changes or restore a stored option still present in the select.
  function updateAppointmentTime(date, clearSelection = false) {
    const select = document.querySelector('#appointment-time');
    if (!select) return;
    select.disabled = !date;
    if (clearSelection) {
      select.value = '';
      storeValue(getPageName(), 'appointment-time', '');
    }
    const savedTime = getStoredValue(getPageName(), 'appointment-time');
    if (date && savedTime && [...select.options].some((option) => option.value === savedTime)) {
      select.value = savedTime;
    }
  }

  // Restore the saved date and time and unlock the schedule's date-gated Continue button.
  function restoreDatePicker() {
    const picker = document.querySelector('.calendar-picker');
    const date = getStoredValue(getPageName(), 'appointment-date');
    if (!picker || !date) return;
    // A draft saved earlier can hold a date that has passed or is no longer offered.
    const stillOpen = [...picker.querySelectorAll('.day.available')].some((day) => day.getAttribute('aria-label') === `${date}, available`);
    if (!stillOpen) {
      storeValue(getPageName(), 'appointment-date', '');
      return;
    }
    updateDatePicker(picker, date);
    updateAppointmentTime(date);
    const next = document.querySelector('.actions button:disabled');
    if (next?.textContent.includes('Select date first')) {
      next.disabled = false;
      next.classList.add('primary');
      next.textContent = 'Continue';
    }
  }

  // Return a getter for one stored field so review sections can resolve values by label.
  function makeField(page, id) {
    return () => getStoredValue(page, id);
  }

  // Return a review getter that formats the stored month, day, and year when all three values exist.
  function makeBirthDate(page, monthId, dayId, yearId) {
    return () => {
      const month = getStoredValue(page, monthId);
      const day = getStoredValue(page, dayId);
      const year = getStoredValue(page, yearId);
      return month && day && year ? `${month} ${day}, ${year}` : null;
    };
  }

  // Populate an existing review section by pairing its displayed definition labels with stored-value getters.
  function updateReviewSection(title, values) {
    const section = [...document.querySelectorAll('section.chunk')].find((item) =>
      item.querySelector(':scope > h3')?.textContent.trim().toLowerCase() === title.toLowerCase()
    );
    if (!section) return;
    const fields = new Map(Object.entries(values).map(([label, getter]) => [normalizeLabel(label), getter]));
    section.querySelectorAll('dt').forEach((term) => {
      const getter = fields.get(normalizeLabel(term.textContent));
      const definition = term.nextElementSibling;
      if (!getter || !definition) return;
      const value = getter();
      if (value !== null && value !== undefined) definition.textContent = String(value).trim() || 'Not provided';
    });
  }

  // Replace or append a definition-list row for an extra review field, using a missing-value label when needed.
  function updateReviewDetail(section, label, value) {
    if (!section) return;
    const list = section.querySelector('dl');
    if (!list) return;
    const existing = [...list.querySelectorAll('dt')].find((term) =>
      normalizeLabel(term.textContent) === normalizeLabel(label)
    );
    if (existing?.nextElementSibling) {
      existing.nextElementSibling.textContent = value || 'Not provided';
      return;
    }
    const row = document.createElement('div');
    const term = document.createElement('dt');
    const detail = document.createElement('dd');
    term.textContent = label;
    detail.textContent = value || 'Not provided';
    row.append(term, detail);
    list.append(row);
  }

  // Normalize a displayed label into a lowercase alphanumeric key for matching across page variants.
  function normalizeLabel(value) {
    return value.toLowerCase().replace(/[^a-z0-9]/g, '');
  }

  // Format a numeric amount using a peso sign and en-US number grouping.
  function formatPeso(amount) {
    return `₱${amount.toLocaleString('en-US')}`;
  }

  // Calculate demo checkout fees from processing, applicant count, and the ₱50 convenience fee per applicant. Update the panel and return the amounts for checkout.
  function updatePaymentSummary() {
    const summary = document.querySelector('.pay-summary');
    if (!summary) return null;

    const processing = summary.querySelector('input[name="processing"]:checked')?.value || 'regular';
    const applicantsText = [...summary.querySelectorAll('.amount-row')]
      .find((row) => row.querySelector('span')?.textContent.trim() === 'Applicants')
      ?.querySelector('strong')?.textContent || '1';
    const applicants = Number.parseInt(applicantsText, 10) || 1;
    const feeRows = [...summary.querySelectorAll('.fee-lines .amount-row')];
    const feeRow = feeRows.find((row) => row.querySelector('span')?.textContent.includes('Passport fee'));
    const convenienceRow = feeRows.find((row) => row.querySelector('span')?.textContent.includes('Convenience fee'));
    const totalRow = summary.querySelector('.amount-row.total');
    const feePerApplicant = processing === 'expedited' ? 1200 : 950;
    const convenienceFee = 50 * applicants;
    const total = feePerApplicant * applicants + convenienceFee;

    if (feeRow) feeRow.querySelector('strong').textContent = formatPeso(feePerApplicant);
    if (convenienceRow) convenienceRow.querySelector('strong').textContent = formatPeso(convenienceFee);
    if (totalRow) totalRow.querySelector('strong').textContent = formatPeso(total);
    const selectedLabel = summary.querySelector('.selected-processing strong');
    if (selectedLabel) selectedLabel.textContent = `${processing === 'expedited' ? 'Expedited' : 'Regular'} processing`;
    // Carry totals across payment channels and into the simulated merchant page.
    storeValue('payment', 'processing', processing);
    storeValue('payment', 'applicants', applicants);
    storeValue('payment', 'total', total);
    return { processing, applicants, feePerApplicant, convenienceFee, total };
  }

  // Show the selected radio provider in its panel and persist the choice for checkout.
  function updatePaymentProvider() {
    const providers = document.querySelector('.providers');
    const selected = providers?.querySelector('input[name="provider"]:checked');
    if (!selected) return;
    const caption = [...providers.parentElement.querySelectorAll('.caption')]
      .find((item) => item.textContent.trim().startsWith('SELECTED '));
    if (caption?.nextElementSibling) caption.nextElementSibling.textContent = selected.value;
    storeValue('payment', 'provider', selected.value);
  }

  // Restore processing and provider choices when their controls exist, then refresh the current fee summary.
  function initializePayment() {
    // The merchant page reuses the pay-summary class but has no fee controls; recalculating there
    // would overwrite the saved processing type, applicant count and total with defaults.
    if (!document.querySelector('.pay-summary') || document.querySelector('.merchant-summary')) return;
    const savedProcessing = getStoredValue('payment', 'processing');
    if (savedProcessing) {
      const option = document.querySelector(`.pay-summary input[name="processing"][value="${CSS.escape(savedProcessing)}"]`);
      if (option) option.checked = true;
    }
    const savedProvider = getStoredValue('payment', 'provider');
    if (savedProvider) {
      const option = document.querySelector(`.providers input[name="provider"][value="${CSS.escape(savedProvider)}"]`);
      if (option) option.checked = true;
    }
    updatePaymentProvider();
    updatePaymentSummary();
  }

  // Validate saved group data when applicable, capture the current checkout selections, and open the shared demo merchant.
  function startMerchantCheckout() {
    if (location.pathname.includes('/group/') && !validateStoredGroupApplicants()) return;
    const totals = updatePaymentSummary();
    if (!totals) return;
    const folder = location.pathname.split('/').slice(-2, -1)[0];
    const file = getPageName();
    const channel = file.includes('-bank') ? 'Online banking' : file.includes('-qr') ? 'QR payment' : 'E-wallet';
    const provider = document.querySelector('.providers input[name="provider"]:checked')?.value || 'QR Ph';
    storeValue('payment', 'mode', folder === 'group' ? 'group' : 'individual');
    storeValue('payment', 'channel', channel);
    storeValue('payment', 'provider', provider);
    storeValue('payment', 'return-url', `../${folder}/${file}`);
    storeValue('payment', 'confirmation-url', folder === 'group'
      ? '../group/group-confirmation.html'
      : '../individual/confirmation.html');
    window.location.href = '../other/payment-merchant.html';
  }

  // Return the first required Step 2/3 value missing for any group applicant as { page, field, applicant },
  // or null when every applicant is complete. Lead fields belong to applicant 1.
  function findMissingGroupField(pages = ['group-personal.html', 'group-application.html']) {
    const count = Number(getStoredValue('group-booking', 'applicant-count')) || 2;
    const requiredValues = [];
    // Build the lead applicant's required field list, including occupation-dependent fields.
    const leadFields = {
      'group-personal.html': ['given-name', 'last-name', 'middle-name', 'mobile', 'email', 'dob-month', 'dob-day', 'dob-year', 'sex', 'civil-status', 'field-42', 'field-43', 'field-44', 'field-45', 'field-46', 'field-47'],
      'group-application.html': ['application-type', 'citizenship', 'foreign-passport', 'emergency-name', 'emergency-mobile', 'street', 'city', 'province', 'occupation']
    };
    Object.entries(leadFields).forEach(([page, fields]) => fields.forEach((field) => requiredValues.push([page, field])));
    const leadOccupation = String(getStoredValue('group-application.html', 'occupation') || '').toUpperCase();
    if (leadOccupation !== 'STUDENT') requiredValues.push(['group-application.html', 'office-phone']);
    if (leadOccupation === 'OTHERS') requiredValues.push(['group-application.html', 'occupation-other']);
    if (getStoredValue('group-application.html', 'province') === 'Other') requiredValues.push(['group-application.html', 'province-other']);
    requiredValues.push(['group-application.html', 'postal-code']);
    // Use numbered field IDs for additional applicants and apply their occupation rules independently.
    for (let index = 2; index <= count; index++) {
      ['last', 'given', 'middle', 'dob-month', 'dob-day', 'dob-year', 'sex', 'civil-status']
        .forEach((suffix) => requiredValues.push(['group-personal.html', `applicant-${index}-${suffix}`]));
      ['family-0', 'family-1', 'family-2', 'family-3', 'family-4', 'family-5']
        .forEach((suffix) => requiredValues.push(['group-personal.html', `applicant-${index}-${suffix}`]));
      ['application-0', 'application-1', 'application-2', 'application-3', 'foreign-passport']
        .forEach((suffix) => requiredValues.push(['group-application.html', `applicant-${index}-${suffix}`]));
      ['contact-0', 'contact-1', 'contact-2', 'contact-3', 'province', 'postal-code', 'occupation']
        .forEach((suffix) => requiredValues.push(['group-application.html', `applicant-${index}-${suffix}`]));
      const occupation = String(getStoredValue('group-application.html', `applicant-${index}-occupation`) || '').toUpperCase();
      if (occupation !== 'STUDENT') requiredValues.push(['group-application.html', `applicant-${index}-office-phone`]);
      if (occupation === 'OTHERS') requiredValues.push(['group-application.html', `applicant-${index}-occupation-other`]);
      if (getStoredValue('group-application.html', `applicant-${index}-province`) === 'Other') {
        requiredValues.push(['group-application.html', `applicant-${index}-province-other`]);
      }
    }
    const missing = requiredValues.find(([page, field]) => {
      if (!pages.includes(page)) return false;
      const value = getStoredValue(page, field);
      return value === null || value === undefined || value === '' || value === false;
    });
    if (!missing) return null;
    const applicant = Number(missing[1].match(/^(?:applicant|group-member)-(\d+)-/)?.[1]) || 1;
    return { page: missing[0], field: missing[1], applicant };
  }

  // Map a draft-storage page to the group step that collects it.
  function groupStepForPage(page) {
    return page === 'group-personal.html'
      ? { url: 'group-personal.html', name: 'Step 2 · Applicant & Family Information' }
      : { url: 'group-step-3.html', name: 'Step 3 · Application & Contact Information' };
  }

  // Applicants can only be added on Step 2. If an applicant was added (or details are otherwise missing),
  // later group steps send the user back to the first step with missing details instead of skipping ahead.
  const groupStepNoticeKey = 'dfa-group-step-notice:v1';
  function enforceGroupStepOrder() {
    if (!location.pathname.includes('/group/') || isDeveloperTestingMode()) return;
    const page = location.pathname.split('/').pop();
    const earlierPages = page === 'group-step-3.html'
      ? ['group-personal.html']
      : page === 'group-review.html' || page.startsWith('group-payment-')
        ? ['group-personal.html', 'group-application.html']
        : [];
    if (earlierPages.length) {
      const missing = findMissingGroupField(earlierPages);
      if (missing) {
        const step = groupStepForPage(missing.page);
        try {
          sessionStorage.setItem(groupStepNoticeKey, `Complete Applicant ${missing.applicant}’s details on this step before continuing. Every applicant in the group needs their information in Steps 2 and 3.`);
        } catch {
          // The redirect still happens without the explanatory note.
        }
        location.replace(`${step.url}#applicant-${missing.applicant}-label`);
        return;
      }
    }
    // Show (once) why the user was sent back to this step.
    let notice = null;
    try {
      notice = sessionStorage.getItem(groupStepNoticeKey);
      sessionStorage.removeItem(groupStepNoticeKey);
    } catch {
      notice = null;
    }
    if (!notice) return;
    const panel = document.querySelector('main .panel');
    const message = document.createElement('p');
    message.className = 'note field-error group-step-notice';
    message.setAttribute('role', 'alert');
    message.textContent = notice;
    // Put the note inside the applicant card the redirect scrolled to, so it is in view.
    const target = location.hash ? document.getElementById(decodeURIComponent(location.hash.slice(1))) : null;
    const label = target?.closest('.applicant-group')?.querySelector(':scope > .applicant-label');
    const manager = panel?.querySelector(':scope > .manager');
    if (label) label.after(message);
    else if (manager) manager.after(message);
    else panel?.prepend(message);
  }

  // Check saved required fields for every group applicant and show a link back to the form if any values are missing.
  function validateStoredGroupApplicants() {
    if (isDeveloperTestingMode()) return true;
    const missing = findMissingGroupField();
    if (!missing) return true;
    let message = document.querySelector('#group-applicant-error');
    if (!message) {
      message = document.createElement('p');
      message.id = 'group-applicant-error';
      message.className = 'note field-error';
      message.setAttribute('role', 'alert');
      document.querySelector('.pay-summary')?.prepend(message);
    }
      message.replaceChildren(document.createTextNode('Some applicant information is incomplete. Complete the required fields for every applicant before payment. '));
      const link = document.createElement('a');
      const step = groupStepForPage(missing.page);
      link.href = `${step.url}#applicant-${missing.applicant}-label`;
      link.textContent = `Complete Applicant ${missing.applicant} in ${step.name}`;
      message.append(link);
    message.scrollIntoView({ behavior: 'smooth', block: 'center' });
    return false;
  }

  // Render the simulated merchant using saved booking details or sample defaults when opened directly.
  function initializeMerchantPreview() {
    if (!document.body.classList.contains('merchant-preview')) return;
    const mode = getStoredValue('payment', 'mode') || 'individual';
    // Map each demo provider to a payment channel and the presentation used in its preview.
    const providerChannels = {
      GCash: 'E-wallet',
      Maya: 'E-wallet',
      BPI: 'Online banking',
      BDO: 'Online banking',
      UnionBank: 'Online banking',
      'QR Ph': 'QR payment'
    };
    const providersByChannel = {
      'E-wallet': ['GCash', 'Maya'],
      'Online banking': ['BPI', 'BDO', 'UnionBank'],
      'QR payment': ['QR Ph']
    };
    const providerInfo = {
      GCash: { mark: 'G', theme: 'gcash', instruction: 'GCash wallet payment preview', details: 'A GCash payment would normally be reviewed in the GCash app. This demo does not connect to an account or request a PIN or OTP.' },
      Maya: { mark: 'M', theme: 'maya', instruction: 'Maya wallet payment preview', details: 'A Maya payment would normally be reviewed in the Maya app. This demo does not connect to an account or request a password or OTP.' },
      BPI: { mark: 'BPI', theme: 'bpi', instruction: 'BPI bank transfer preview', details: 'Demo beneficiary: DFA Passport Appointments - demo account ending 0412. No bank transfer can be initiated from this screen.' },
      BDO: { mark: 'BDO', theme: 'bdo', instruction: 'BDO bank transfer preview', details: 'Demo beneficiary: DFA Passport Appointments - demo account ending 7820. No bank transfer can be initiated from this screen.' },
      UnionBank: { mark: 'UB', theme: 'unionbank', instruction: 'UnionBank transfer preview', details: 'Demo beneficiary: DFA Passport Appointments - demo account ending 5638. No bank transfer can be initiated from this screen.' },
      'QR Ph': { mark: 'QR', theme: 'qrph', instruction: 'QR Ph digital payment preview', details: 'A QR Ph checkout would normally show a payable QR code. The pattern shown here is decorative and cannot be scanned or paid.' }
    };
    const processing = getStoredValue('payment', 'processing') || 'regular';
    const applicants = getStoredValue('payment', 'applicants') || (mode === 'group' ? 2 : 1);
    const total = getStoredValue('payment', 'total') || (mode === 'group' ? 2000 : 1000);
    const schedulePage = mode === 'group' ? 'group-site.html' : 'appointment-schedule.html';
    const appointmentDate = getStoredValue(schedulePage, 'appointment-date');
    const appointmentTime = getStoredValue(schedulePage, 'appointment-time');
    const dateTime = new Intl.DateTimeFormat('en-PH', {
      dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Manila'
    }).format(new Date());
    // Reuse transaction identifiers within the current draft so the preview and receipt show the same references.
    let transactionId = getStoredValue('payment', 'demo-transaction-id');
    let reference = getStoredValue('payment', 'demo-reference');
    if (!transactionId) {
      transactionId = `DEMO-${Date.now().toString(36).toUpperCase()}`;
      storeValue('payment', 'demo-transaction-id', transactionId);
    }
    if (!reference) {
      reference = `DFA-${Date.now().toString().slice(-8)}`;
      storeValue('payment', 'demo-reference', reference);
    }

    const initialProvider = getStoredValue('payment', 'provider') || 'GCash';
    const initialChannel = providerChannels[initialProvider] || getStoredValue('payment', 'channel') || 'E-wallet';
    const nav = document.querySelector('#merchant-provider-nav');
    const surface = document.querySelector('#merchant-provider-surface');
    const channelButtons = [...document.querySelectorAll('[data-merchant-channel]')];
    let currentChannel = providersByChannel[initialChannel] ? initialChannel : 'E-wallet';

    document.querySelector('#merchant-appointment').textContent = mode === 'group' ? 'Group appointment' : 'Individual appointment';
    document.querySelector('#merchant-schedule').textContent = [appointmentDate, appointmentTime].filter(Boolean).join(' / ') || 'Sample appointment schedule';
    document.querySelector('#merchant-applicants').textContent = `${applicants} applicant${Number(applicants) === 1 ? '' : 's'}`;
    document.querySelector('#merchant-processing').textContent = `${processing === 'expedited' ? 'Expedited' : 'Regular'} processing`;
    document.querySelector('#merchant-total').textContent = formatPeso(total);
    document.querySelector('#merchant-back').href = getStoredValue('payment', 'return-url') || (mode === 'group' ? '../group/group-payment-wallet.html' : '../individual/payment-wallet.html');

    // Apply a provider's demo branding and instructions, then sync its transaction details and selected states.
    function showProvider(provider) {
      const info = providerInfo[provider] || providerInfo.GCash;
      const channel = providerChannels[provider] || currentChannel;
      currentChannel = channel;
      storeValue('payment', 'provider', provider);
      storeValue('payment', 'channel', channel);
      document.querySelector('#merchant-title').textContent = `${provider} demo checkout`;
      document.querySelector('#merchant-description').textContent = `Review this simulated ${channel.toLowerCase()} interface. No real payment will be processed.`;
      document.querySelector('#merchant-provider').textContent = `${provider} - ${channel}`;
      document.querySelector('#merchant-brand-name').textContent = provider;
      document.querySelector('#merchant-brand-mark').textContent = info.mark;
      document.querySelector('#merchant-provider-description').textContent = info.instruction;
      document.querySelector('#merchant-provider-instructions').textContent = info.details;
      surface.dataset.provider = info.theme;
      surface.className = `merchant-provider-surface provider-${info.theme}`;
      document.querySelector('#merchant-transaction-id').textContent = transactionId;
      document.querySelector('#merchant-reference').textContent = reference;
      document.querySelector('#merchant-amount').textContent = formatPeso(total);
      document.querySelector('#merchant-datetime').textContent = dateTime;
      document.querySelector('#merchant-status').textContent = 'DEMO ONLY - NOT PAID';
      document.querySelector('#merchant-qr-preview').hidden = provider !== 'QR Ph';
      nav.querySelectorAll('[data-merchant-provider]').forEach((button) => {
        const selected = button.dataset.merchantProvider === provider;
        button.setAttribute('aria-pressed', String(selected));
      });
      channelButtons.forEach((button) => {
        const selected = button.dataset.merchantChannel === channel;
        button.classList.toggle('primary', selected);
        button.classList.toggle('secondary', !selected);
        button.setAttribute('aria-pressed', String(selected));
      });
    }

    // Rebuild the provider choices for a channel, keeping the preferred provider when it belongs to that channel.
    function showChannel(channel, preferredProvider) {
      currentChannel = providersByChannel[channel] ? channel : 'E-wallet';
      nav.replaceChildren();
      providersByChannel[currentChannel].forEach((provider) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'btn secondary merchant-provider-choice';
        button.dataset.merchantProvider = provider;
        button.textContent = provider;
        nav.append(button);
      });
      const provider = providersByChannel[currentChannel].includes(preferredProvider)
        ? preferredProvider
        : providersByChannel[currentChannel][0];
      showProvider(provider);
    }

    // Switch channels from the tabs and delegate provider changes to the dynamically rebuilt navigation.
    channelButtons.forEach((button) => button.addEventListener('click', () => {
      showChannel(button.dataset.merchantChannel, '');
    }));
    nav.addEventListener('click', (event) => {
      const button = event.target.closest('[data-merchant-provider]');
      if (button) showProvider(button.dataset.merchantProvider);
    });
    showChannel(currentChannel, initialProvider);
  }

  // Configure the lookup code input to match the individual and group demo record formats.
  function configureLookupCode() {
    const control = document.querySelector('#appointment-code');
    if (!control) return;
    control.pattern = 'DFA-(IND|GRP)-[0-9]{4}-[0-9]{6}';
    control.maxLength = 19;
    control.placeholder = 'DFA-IND-2026-000001';
    control.title = 'Enter the appointment code shown on your confirmation.';
    control.autocomplete = 'off';
    control.dataset.characterRule = 'appointment-code';
  }

  // Open an accessible lookup error dialog and remove it when dismissed.
  function showLookupAlert(message) {
    const dialog = document.createElement('dialog');
    dialog.className = 'payment-reminder-dialog';
    dialog.setAttribute('aria-labelledby', 'lookup-alert-title');
    dialog.setAttribute('aria-describedby', 'lookup-alert-copy');
    const eyebrow = document.createElement('p');
    eyebrow.className = 'eyebrow';
    eyebrow.textContent = 'APPOINTMENT LOOKUP';
    const title = document.createElement('h2');
    title.id = 'lookup-alert-title';
    title.textContent = 'Appointment not found';
    const copy = document.createElement('p');
    copy.id = 'lookup-alert-copy';
    copy.setAttribute('role', 'alert');
    copy.textContent = message;
    const actions = document.createElement('div');
    actions.className = 'actions';
    actions.style.gridTemplateColumns = '1fr';
    const close = document.createElement('button');
    close.className = 'btn primary';
    close.type = 'button';
    close.textContent = 'Close';
    // Close and remove the temporary dialog once the user dismisses it.
    close.addEventListener('click', () => dialog.close());
    actions.append(close);
    dialog.append(eyebrow, title, copy, actions);
    dialog.addEventListener('close', () => dialog.remove(), { once: true });
    document.body.append(dialog);
    dialog.showModal();
    close.focus();
  }

  // Keep demo appointment records and cancellation markers across browser sessions.
  const appointmentStoreKey = 'dfa-appointment-records:v1';
  const cancelledAppointmentStoreKey = 'dfa-cancelled-appointments:v1';

  // Return the stored demo records as an array, falling back to an empty list if storage is unusable.
  function getAppointmentRecords() {
    try {
      const records = JSON.parse(localStorage.getItem(appointmentStoreKey) || '[]');
      return Array.isArray(records) ? records : [];
    } catch {
      return [];
    }
  }

  // Write the complete demo record list to local storage when it is available.
  function saveAppointmentRecords(records) {
    try {
      localStorage.setItem(appointmentStoreKey, JSON.stringify(records));
    } catch {
      return;
    }
  }

  // Return stored draft values for a page keyed by field name, including values read before a storage error.
  function getStoredPageValues(page) {
    const values = {};
    try {
      const prefix = `${storagePrefix}${page}:`;
      for (let index = 0; index < sessionStorage.length; index++) {
        const key = sessionStorage.key(index);
        if (key?.startsWith(prefix)) values[key.slice(prefix.length)] = JSON.parse(sessionStorage.getItem(key));
      }
    } catch {
      return values;
    }
    return values;
  }

  // Build numbered group applicant records from personal and application drafts. Unnumbered fields belong to the lead applicant.
  function collectGroupApplicantDetails(count) {
    const pages = ['group-personal.html', 'group-application.html'];
    const pageValues = Object.fromEntries(pages.map((page) => [page, getStoredPageValues(page)]));
    return Array.from({ length: count }, (_, offset) => {
      const number = offset + 1;
      const fields = {};
      pages.forEach((page) => {
        Object.entries(pageValues[page]).forEach(([name, value]) => {
          const belongsToApplicant = number === 1
            ? !/^applicant-\d+-/.test(name) && !/^group-member-\d+-/.test(name)
            : name.startsWith(`applicant-${number}-`) || name.startsWith(`group-member-${number}-`);
          if (belongsToApplicant && value !== null && value !== '') fields[name] = value;
        });
      });
      return { applicantNumber: number, fields };
    });
  }

  // Seed sample records for lookup when absent, respecting cancellation markers so cancelled samples stay removed.
  function ensureBaselineAppointments() {
    const records = getAppointmentRecords();
    let cancelledCodes = [];
    try {
      const storedCodes = JSON.parse(localStorage.getItem(cancelledAppointmentStoreKey) || '[]');
      if (Array.isArray(storedCodes)) cancelledCodes = storedCodes;
    } catch {
      cancelledCodes = [];
    }
    const defaults = [
      {
        code: 'DFA-IND-2026-000001',
        email: 'alex.reyes@example.com',
        mode: 'individual',
        url: 'appointment-details.html'
      },
      {
        code: 'DFA-GRP-2026-000001',
        email: 'alex.reyes@example.com',
        mode: 'group',
        url: '../group/group-appointment-details.html'
      }
    ];
    let changed = false;
    defaults.forEach((defaultRecord) => {
      if (!cancelledCodes.includes(defaultRecord.code) && !records.some((record) => record.code === defaultRecord.code)) {
        records.push(defaultRecord);
        changed = true;
      }
    });
    if (changed) saveAppointmentRecords(records);
  }

  // Build and save a demo appointment from the active booking. Return the record, or null when it lacks a registered email.
  function registerSubmittedAppointment() {
    const mode = getStoredValue('payment', 'mode') || 'individual';
    const prefix = mode === 'group' ? 'DFA-GRP' : 'DFA-IND';
    const year = new Date().getFullYear();
    const records = getAppointmentRecords();

    const page = mode === 'group' ? 'group-personal.html' : 'applicant-family.html';
    const testing = isDeveloperTestingMode();
    // Testing mode may skip the email; use a reserved example.com address so the simulated
    // confirmation and View Appointment can still be inspected. Such records are flagged as tests.
    const email = (getStoredValue(page, 'email') || '').trim().toLowerCase() || (testing ? 'testing.mode@example.com' : '');
    if (!email) return null;

    // Use the next available sequence after the highest stored code for this booking type and year.
    const existingNumbers = records
      .filter((record) => record.code?.startsWith(`${prefix}-${year}-`))
      .map((record) => Number.parseInt(record.code.split('-').pop(), 10))
      .filter((number) => Number.isFinite(number));
    const sequence = existingNumbers.length ? Math.max(...existingNumbers) + 1 : 1;
    const code = `${prefix}-${year}-${String(sequence).padStart(6, '0')}`;

    const officePage = mode === 'group' ? 'group-site.html' : 'appointment-schedule.html';
    const record = {
      code,
      email,
      mode,
      url: mode === 'group' ? '../group/group-appointment-details.html' : 'appointment-details.html',
      office: getStoredValue(officePage, 'office'),
      date: getStoredValue(officePage, 'appointment-date'),
      time: getStoredValue(officePage, 'appointment-time'),
      applicant: [
        getStoredValue(page, 'given-name'),
        getStoredValue(page, 'last-name')
      ].filter(Boolean).join(' '),
      mobile: getStoredValue(page, 'mobile'),
      applicants: getStoredValue('payment', 'applicants') || (mode === 'group' ? 2 : 1),
      ...(mode === 'group' ? { applicantDetails: collectGroupApplicantDetails(Number(getStoredValue('payment', 'applicants')) || 2) } : {}),
      processing: getStoredValue('payment', 'processing') || 'regular',
      total: getStoredValue('payment', 'total'),
      // Full copy of every booking-form answer, so View Appointment can show everything submitted.
      submission: collectSubmissionSnapshot(mode),
      submittedAt: new Date().toISOString(),
      // Bookings made in developer/testing mode are test records, never real appointments.
      ...(testing ? { testRecord: true } : {}),
      // When (and to which terms version) the applicant agreed before booking.
      termsConsent: getTermsConsent()
    };

    records.push(record);
    saveAppointmentRecords(records);
    storeValue('payment', 'appointment-code', code);
    return record;
  }

  // Draft-storage pages that make up each booking flow (group Step 3 saves under group-application.html).
  const bookingPages = {
    individual: {
      schedule: 'appointment-schedule.html',
      personal: 'applicant-family.html',
      application: 'application-contact.html',
      review: 'review-payment.html'
    },
    group: {
      schedule: 'group-site.html',
      personal: 'group-personal.html',
      application: 'group-application.html',
      review: 'group-review.html'
    }
  };

  // Copy every stored booking answer for this flow, plus payment and group-size values, into one object.
  function collectSubmissionSnapshot(mode) {
    const pageNames = [...Object.values(bookingPages[mode] || bookingPages.individual), 'payment', 'group-booking'];
    const pages = {};
    pageNames.forEach((page) => {
      const values = getStoredPageValues(page);
      if (Object.keys(values).length) pages[page] = values;
    });
    return { version: 1, pages };
  }

  // Fields that are consent ticks or internal navigation state rather than applicant information.
  const hiddenSubmissionFields = new Set([
    'review-ack', 'terms', 'verification',
    'payment:return-url', 'payment:confirmation-url', 'payment:mode', 'payment:appointment-code',
    'payment:status', 'payment:applicants', 'group-booking:applicant-count'
  ]);

  // Turn a stored field key into a readable label for anything the section layout does not name.
  function humanizeFieldKey(key) {
    return key.replace(/[-_]+/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
  }

  // Build the full View Appointment sections from a looked-up record. Returns { sections, complete }.
  function buildAppointmentSections(record) {
    const isGroup = record.mode === 'group';
    const pages = bookingPages[isGroup ? 'group' : 'individual'];
    const complete = Boolean(record.submission?.pages);
    let snapshot = record.submission?.pages || {};

    // Older group records only kept per-applicant fields; map them back onto their pages.
    if (!complete && isGroup && Array.isArray(record.applicantDetails)) {
      const merged = {};
      record.applicantDetails.forEach((applicant) => Object.assign(merged, applicant.fields || {}));
      snapshot = { [pages.personal]: merged, [pages.application]: merged };
    }

    const used = new Set();
    const get = (page, key) => {
      used.add(`${page}:${key}`);
      const value = snapshot[page]?.[key];
      return value === null || value === undefined || String(value).trim() === '' ? null : value;
    };
    const yesNo = (value) => (value === 'yes' ? 'Yes' : value === 'no' ? 'No' : value);
    const join = (...parts) => parts.filter(Boolean).join(' ') || null;
    const birthDate = (page, prefix) => {
      const month = get(page, `${prefix}dob-month`);
      const day = get(page, `${prefix}dob-day`);
      const year = get(page, `${prefix}dob-year`);
      return month && day && year ? `${month} ${day}, ${year}` : null;
    };
    // "Other" province shows the province the applicant typed in.
    const province = (page, prefix) => {
      const value = get(page, `${prefix}province`);
      const other = get(page, `${prefix}province-other`);
      return value === 'Other' && other ? other : value;
    };
    const occupation = (page, prefix) => {
      const value = get(page, `${prefix}occupation`);
      const other = get(page, `${prefix}occupation-other`);
      return value === 'OTHERS' && other ? `Others: ${other}` : value;
    };

    // Create one card (or a sub-group inside a card) with a heading and a definition list.
    const makeList = (rows, columns) => {
      const list = document.createElement('dl');
      list.className = columns === 3 ? 'summary-grid three' : 'summary-grid';
      // Older records never stored most fields, so leave those rows out rather than calling them "Not provided".
      const shown = complete ? rows : rows.filter(([, value]) => value !== null && value !== undefined && String(value).trim() !== '');
      shown.forEach(([label, value]) => {
        const row = document.createElement('div');
        const term = document.createElement('dt');
        const detail = document.createElement('dd');
        term.textContent = label;
        const hasValue = value !== null && value !== undefined && String(value).trim() !== '';
        detail.textContent = hasValue ? String(value) : 'Not provided';
        if (!hasValue) detail.classList.add('not-provided');
        row.append(term, detail);
        list.append(row);
      });
      return list;
    };
    const hasAnyValue = (rows) => rows.some(([, value]) => value !== null && value !== undefined && String(value).trim() !== '');
    const sections = [];
    const addSection = (title, rows, columns) => {
      // Older records show only the sections they actually contain.
      if (!complete && !hasAnyValue(rows)) return null;
      const section = document.createElement('section');
      section.className = 'chunk appointment-record';
      const heading = document.createElement('h3');
      heading.textContent = title;
      section.append(heading, makeList(rows, columns));
      sections.push(section);
      return section;
    };
    const addGroupedSection = (title, subtitle, groups, className) => {
      const visible = groups.filter(([, rows]) => complete || hasAnyValue(rows));
      if (!visible.length) return;
      const section = document.createElement('section');
      section.className = `chunk appointment-record ${className || ''}`.trim();
      const heading = document.createElement('h3');
      heading.textContent = title;
      section.append(heading);
      if (subtitle) {
        const note = document.createElement('p');
        note.className = 'record-subtitle';
        note.textContent = subtitle;
        section.append(note);
      }
      visible.forEach(([groupTitle, rows]) => {
        const group = document.createElement('div');
        group.className = 'record-group';
        const groupHeading = document.createElement('h4');
        groupHeading.textContent = groupTitle;
        group.append(groupHeading, makeList(rows));
        section.append(group);
      });
      sections.push(section);
    };

    const P = pages.personal;
    const A = pages.application;
    const S = pages.schedule;

    addSection(isGroup ? 'Group booking reference' : 'Lookup details', [
      [isGroup ? 'Group appointment code' : 'Appointment code', record.code],
      ['Registered email', record.email],
      ...(isGroup ? [['Number of applicants', record.applicants || get('payment', 'applicants')]] : []),
      // Shown only for bookings made after consent recording was added.
      ...(record.termsConsent?.agreedAt ? [['Terms & Privacy consent', `Agreed ${formatConsentTime(record.termsConsent.agreedAt)}`]] : [])
    ]);

    addSection(isGroup ? 'Shared appointment schedule' : 'Appointment schedule', [
      ['Region', get(S, 'region')],
      ['Country / SAR', get(S, 'country')],
      ['DFA office', get(S, 'office') || record.office],
      ['Appointment date', get(S, 'appointment-date') || record.date],
      ['Appointment time', get(S, 'appointment-time') || record.time]
    ], 3);

    // Field groups for the lead applicant (individual applicant or group booking representative).
    const fatherKeys = isGroup ? ['field-42', 'field-43', 'field-44'] : ['field-11', 'field-12', 'field-13'];
    const motherKeys = isGroup ? ['field-45', 'field-46', 'field-47'] : ['field-14', 'field-15', 'field-16'];
    const leadGroups = [
      ['Personal information', [
        ['Given name', get(P, 'given-name')],
        ['Middle name', get(P, 'middle-name')],
        ['Last name', get(P, 'last-name')],
        ['Date of birth', birthDate(P, '')],
        ['Sex', get(P, 'sex')],
        ['Civil status', get(P, 'civil-status')]
      ]],
      ['Contact details', [
        ['Mobile number', get(P, 'mobile') || record.mobile],
        ['Email address', get(P, 'email') || record.email]
      ]],
      ['Family information', [
        ['Father’s given name', get(P, fatherKeys[1])],
        ['Father’s middle name', get(P, fatherKeys[2])],
        ['Father’s last name', get(P, fatherKeys[0])],
        ['Mother’s given name', get(P, motherKeys[1])],
        ['Mother’s maiden middle name', get(P, motherKeys[2])],
        ['Mother’s maiden last name', get(P, motherKeys[0])]
      ]],
      ['Application details', [
        ['Application type', get(A, 'application-type')],
        ['Citizenship', get(A, 'citizenship')],
        ['Foreign passport holder', yesNo(get(A, 'foreign-passport'))]
      ]],
      ['Residential address', [
        ['House and street', get(A, 'street')],
        ['City / Municipality', get(A, 'city')],
        ['Province', province(A, '')],
        ['Postal code', get(A, 'postal-code')]
      ]],
      ['Work details', [
        ['Occupation', occupation(A, '')],
        ['Office telephone', get(A, 'office-phone')]
      ]],
      ['Emergency contact', [
        ['Contact person', get(A, 'emergency-name')],
        ['Contact number', get(A, 'emergency-mobile')]
      ]]
    ];

    if (!isGroup) {
      // Individual bookings: one card per topic, matching the existing overview cards.
      // Older records only kept the name and mobile, so they keep the original single card.
      if (complete) leadGroups.forEach(([title, rows]) => addSection(title, rows));
      else addSection('Applicant information', [['Applicant', record.applicant], ['Contact number', record.mobile]]);
    } else {
      // Applicant 1 (booking representative) is the primary contact. Older records also stored a separate
      // contact person (field-70 to field-73); those keys are read here only so they are not listed again.
      ['field-70', 'field-71', 'field-72', 'field-73'].forEach((key) => get(A, key));
      const primaryName = join(get(P, 'given-name'), get(P, 'last-name')) || record.applicant;
      addSection('Primary contact person', [
        ['Primary contact', primaryName ? `${primaryName} (Applicant 1)` : null],
        ['Mobile number', get(P, 'mobile') || record.mobile],
        ['Email address', record.email]
      ]);

      const leadName = join(get(P, 'given-name'), get(P, 'middle-name'), get(P, 'last-name')) || record.applicant;
      addGroupedSection('Applicant 1 · Booking representative', leadName, leadGroups, 'applicant-record lead-applicant');

      const count = Math.max(2, Number(record.applicants || get('payment', 'applicants')) || 2);
      for (let index = 2; index <= count; index++) {
        const prefix = `applicant-${index}-`;
        // Names are entered on Step 2 and repeated under "Other applicants" on Step 3; read both, prefer Step 2.
        const contactGiven = get(A, `group-member-${index}-given`);
        const contactLast = get(A, `group-member-${index}-last`);
        const given = get(P, `${prefix}given`) || contactGiven;
        const last = get(P, `${prefix}last`) || contactLast;
        const middle = get(P, `${prefix}middle`);
        addGroupedSection(`Applicant ${index} · Group member`, join(given, middle, last), [
          ['Personal information', [
            ['Given name', given],
            ['Middle name', middle],
            ['Last name', last],
            ['Date of birth', birthDate(P, prefix)],
            ['Sex', get(P, `${prefix}sex`)],
            ['Civil status', get(P, `${prefix}civil-status`)]
          ]],
          ['Contact details', [
            ['Mobile number', get(A, `${prefix}contact-2`)],
            ['Email address', get(A, `${prefix}contact-3`)]
          ]],
          ['Family information', [
            ['Father’s given name', get(P, `${prefix}family-0`)],
            ['Father’s middle name', get(P, `${prefix}family-4`)],
            ['Father’s last name', get(P, `${prefix}family-1`)],
            ['Mother’s given name', get(P, `${prefix}family-2`)],
            ['Mother’s maiden middle name', get(P, `${prefix}family-5`)],
            ['Mother’s maiden last name', get(P, `${prefix}family-3`)]
          ]],
          ['Application details', [
            ['Application type', get(A, `${prefix}application-0`)],
            ['Citizenship', get(A, `${prefix}application-1`)],
            ['Foreign passport holder', yesNo(get(A, `${prefix}foreign-passport`))]
          ]],
          ['Residential address', [
            ['House and street', get(A, `${prefix}contact-0`)],
            ['City / Municipality', get(A, `${prefix}contact-1`)],
            ['Province', province(A, prefix)],
            ['Postal code', get(A, `${prefix}postal-code`)]
          ]],
          ['Work details', [
            ['Occupation', occupation(A, prefix)],
            ['Office telephone', get(A, `${prefix}office-phone`)]
          ]],
          ['Emergency contact', [
            ['Contact person', get(A, `${prefix}application-2`)],
            ['Contact number', get(A, `${prefix}application-3`)]
          ]]
        ], 'applicant-record');
      }
    }

    // Payment details saved at checkout.
    const processing = get('payment', 'processing') || record.processing;
    const total = Number(get('payment', 'total') || record.total);
    const provider = get('payment', 'provider');
    const channel = get('payment', 'channel');
    const paymentSection = addSection('Payment summary', [
      ['Payment status', processing ? `Paid · ${processing === 'expedited' ? 'Expedited' : 'Regular'} processing` : null],
      ['Payment method', join(provider, channel ? `(${humanizeFieldKey(String(channel))})` : null)],
      [isGroup ? 'Total group fees' : 'Total fees', Number.isFinite(total) && total > 0 ? formatPeso(total) : null],
      ['Payment reference', get('payment', 'demo-reference')],
      ['Transaction ID', get('payment', 'demo-transaction-id')]
    ]);
    if (isGroup && paymentSection) {
      const warning = document.createElement('p');
      warning.textContent = 'Cancelling a group booking affects every applicant. Paid fees are non-transferable and non-refundable.';
      paymentSection.append(warning);
    }

    // Anything stored that the layout above does not name is still shown, so no answer is dropped.
    const leftovers = [];
    Object.entries(snapshot).forEach(([page, values]) => {
      Object.entries(values || {}).forEach(([key, value]) => {
        if (used.has(`${page}:${key}`) || hiddenSubmissionFields.has(key) || hiddenSubmissionFields.has(`${page}:${key}`)) return;
        if (value === null || value === '' || typeof value === 'boolean' || typeof value === 'object') return;
        // Applicants beyond the current count (removed during booking) are not part of this appointment.
        const applicantNumber = Number(key.match(/^(?:applicant|group-member)-(\d+)-/)?.[1]);
        if (applicantNumber && applicantNumber > (Number(record.applicants) || 2)) return;
        leftovers.push([humanizeFieldKey(key), value]);
      });
    });
    if (complete && leftovers.length) addSection('Other submitted information', leftovers);

    return { sections, complete };
  }

  // Replace the details template's sample sections with the looked-up record's full information.
  function renderFullAppointmentDetails(record) {
    const panel = document.querySelector('main .panel');
    const actions = panel?.querySelector(':scope > .actions');
    if (!panel || !actions || !record?.code) return;
    const { sections, complete } = buildAppointmentSections(record);
    panel.querySelectorAll(':scope > section.chunk').forEach((section) => section.remove());
    if (record.testRecord) {
      const flag = document.createElement('p');
      flag.className = 'note test-record-note';
      flag.textContent = 'TEST RECORD: created in developer/testing mode. This is not a real appointment and no payment or notification was made.';
      sections.unshift(flag);
    }
    if (!complete) {
      const note = document.createElement('p');
      note.className = 'note appointment-record-note';
      note.textContent = 'This appointment was saved before full booking details were recorded, so only the details below are available.';
      sections.unshift(note);
    }
    sections.forEach((section) => panel.insertBefore(section, actions));
  }

  // The one appointment lookup: a stored record matches only when both its code and its registered
  // email match. Manual lookup, "View Group Details", the details pages and cancellation all use it.
  function findAppointmentRecord(code, email) {
    ensureBaselineAppointments();
    const wantedCode = String(code || '').trim().toUpperCase();
    const wantedEmail = String(email || '').trim().toLowerCase();
    if (!wantedCode || !wantedEmail) return null;
    return getAppointmentRecords().find((item) =>
      item.code?.trim().toUpperCase() === wantedCode &&
      (item.email || '').trim().toLowerCase() === wantedEmail
    ) || null;
  }

  // Remember the verified appointment for this tab's details and cancellation pages.
  function selectAppointment(record) {
    storeValue('lookup', 'appointment-code', record.code.trim().toUpperCase());
    storeValue('lookup', 'email', (record.email || '').trim().toLowerCase());
    storeValue('lookup', 'record', record);
  }

  function clearAppointmentSelection() {
    storeValue('lookup', 'record', null);
    storeValue('lookup', 'appointment-code', null);
    storeValue('lookup', 'email', null);
  }

  // Re-verify the selected appointment against the stored records each time a details or cancel
  // page opens (including after a refresh), and refresh the saved copy. Returns null when the
  // selection is missing or no longer exists, for example after it was cancelled.
  function resolveSelectedAppointment() {
    const code = getStoredValue('lookup', 'appointment-code');
    const email = getStoredValue('lookup', 'email');
    if (!code && !email) return { record: null, hadSelection: false };
    const record = findAppointmentRecord(code, email);
    storeValue('lookup', 'record', record);
    return { record, hadSelection: true };
  }

  // Details and cancel pages exist per booking type. Return the matching page for a record, or
  // null when the current page already matches (so a group record never opens an individual page).
  function appointmentPageFor(record, kind) {
    const page = getPageName();
    const isGroupPage = ['group-appointment-details.html', 'cancel-group.html'].includes(page);
    if ((record.mode === 'group') === isGroupPage) return null;
    const target = kind === 'cancel'
      ? (record.mode === 'group' ? '../group/cancel-group.html' : '../other/cancel-appointment.html')
      : (record.mode === 'group' ? '../group/group-appointment-details.html' : '../other/appointment-details.html');
    return new URL(target, location.href).href;
  }

  // Match the entered code and registered email against local records, then open the matching details page or display an error.
  function lookupAppointment() {
    const code = document.querySelector('#appointment-code').value;
    const email = document.querySelector('#lookup-email').value;
    const record = findAppointmentRecord(code, email);

    if (!record) {
      showLookupAlert('We could not find an appointment matching that code and registered email. Check both details and try again.');
      return;
    }
    selectAppointment(record);
    window.location.href = record.url;
  }

  // Confirm cancellation of the selected local record and update the dialog with the result.
  function cancelSelectedAppointment() {
    const status = document.querySelector('#cancellation-status');
    const button = document.querySelector('#cancel-appointment-confirm');
    const { record } = resolveSelectedAppointment();
    const code = record?.code;
    if (!code) {
      status.textContent = 'We could not find the selected appointment. It may already have been cancelled. Look it up again from View Appointment.';
      status.hidden = false;
      status.setAttribute('role', 'alert');
      return;
    }
    if (!window.confirm(`Cancel appointment ${code}? This cannot be undone.`)) return;

    // Persist the cancellation marker before removing the record to prevent sample reseeding.
    button.disabled = true;
    let addedCancellationMarker = false;
    try {
      const records = JSON.parse(localStorage.getItem(appointmentStoreKey) || '[]');
      if (!Array.isArray(records)) throw new Error('Appointment records are unavailable.');
      const remaining = records.filter((item) => item.code !== code);
      if (remaining.length === records.length) {
        throw new Error('This appointment could not be found. It may already have been cancelled.');
      }
      const cancelledCodes = JSON.parse(localStorage.getItem(cancelledAppointmentStoreKey) || '[]');
      if (!Array.isArray(cancelledCodes)) throw new Error('Cancellation records are unavailable.');
      if (!cancelledCodes.includes(code)) {
        cancelledCodes.push(code);
        localStorage.setItem(cancelledAppointmentStoreKey, JSON.stringify(cancelledCodes));
        addedCancellationMarker = true;
      }
      localStorage.setItem(appointmentStoreKey, JSON.stringify(remaining));
      const savedRecords = JSON.parse(localStorage.getItem(appointmentStoreKey) || '[]');
      if (!Array.isArray(savedRecords) || savedRecords.some((item) => item.code === code)) throw new Error('The appointment could not be removed from storage.');

      // Clear the lookup selection and show the success state only after verifying removal.
      clearAppointmentSelection();
      document.querySelector('#dialog-title').textContent = 'Cancellation confirmed';
      status.className = 'note';
      status.textContent = `Appointment ${code} was successfully cancelled.`;
      status.hidden = false;
      status.setAttribute('role', 'status');
      button.hidden = true;
      const keepLink = document.querySelector('#keep-appointment');
      if (keepLink) {
        keepLink.href = '../other/view-appointment.html';
        keepLink.textContent = 'Return to View Appointment';
      }
      document.querySelector('.warning')?.setAttribute('hidden', '');
    } catch (error) {
      // Try to undo a newly added marker if the storage update fails, then restore the retry action.
      if (addedCancellationMarker) {
        try {
          const cancelledCodes = JSON.parse(localStorage.getItem(cancelledAppointmentStoreKey) || '[]');
          localStorage.setItem(cancelledAppointmentStoreKey, JSON.stringify(cancelledCodes.filter((item) => item !== code)));
        } catch {
          // Keep the original storage failure visible to the user.
        }
      }
      status.className = 'note field-error';
      status.textContent = error instanceof Error ? error.message : 'We could not cancel the appointment. Please try again.';
      status.hidden = false;
      status.setAttribute('role', 'alert');
      button.disabled = false;
    }
  }

  // Shown on a details or cancel page when the remembered appointment no longer exists.
  function showMissingAppointmentNotice() {
    const panel = document.querySelector('main .panel') || document.querySelector('main');
    if (!panel || panel.querySelector('.appointment-missing-note')) return;
    const note = document.createElement('p');
    note.className = 'note field-error appointment-missing-note';
    note.setAttribute('role', 'alert');
    note.append('We could not find this appointment. It may have been cancelled. ');
    const link = document.createElement('a');
    link.href = new URL('../other/view-appointment.html', location.href).href;
    link.textContent = 'Look it up again';
    note.append(link, '.');
    panel.prepend(note);
  }

  // Overlay lookup values on the matching individual or group record template.
  function updateAppointmentDetails() {
    if (getPageName() !== 'appointment-details.html' && getPageName() !== 'group-appointment-details.html') return;
    const { record, hadSelection } = resolveSelectedAppointment();
    if (record) {
      const correctPage = appointmentPageFor(record, 'details');
      if (correctPage) {
        location.replace(correctPage);
        return;
      }
    } else if (hadSelection) {
      showMissingAppointmentNotice();
      return;
    }
    const code = record?.code || null;
    const email = record?.email || null;
    document.querySelectorAll('dt').forEach((term) => {
      const label = normalizeLabel(term.textContent);
      const detail = term.nextElementSibling;
      if (!detail) return;
      if (code && (label === 'appointmentcode' || label === 'groupappointmentcode')) detail.textContent = code;
      if (email && label === 'registeredemail') detail.textContent = email;
      if (record?.office && label === 'dfaoffice') detail.textContent = record.office;
      if (record?.date && label === 'appointmentdate') detail.textContent = record.date;
      if (record?.time && label === 'appointmenttime') detail.textContent = record.time;
      if (record?.applicant && (label === 'applicant' || label === 'primaryapplicantadultbooker' || label === 'applicant1bookingrepresentative')) detail.textContent = record.applicant;
      if (record?.mobile && label === 'contactnumber') detail.textContent = record.mobile;
      if (record?.processing && label === 'paymentstatus') detail.textContent = `Paid · ${record.processing === 'expedited' ? 'Expedited' : 'Regular'} processing`;
      if (record?.total && label === 'totalfees' || record?.total && label === 'totalgroupfees') detail.textContent = formatPeso(record.total);
    });
    // After a verified lookup, show every detail saved with the appointment instead of the template's sample cards.
    if (record?.code && code && record.code.toUpperCase() === String(code).toUpperCase()) renderFullAppointmentDetails(record);
  }

  // Complete the simulated checkout once per page view, register a local appointment when possible, and reveal the demo receipt.
  function finishMerchantPreview() {
    if (document.body.dataset.demoReceiptShown === 'true') return;
    const record = registerSubmittedAppointment();
    storeValue('payment', 'status', 'demo-paid');
    document.body.dataset.demoReceiptShown = 'true';
    const provider = getStoredValue('payment', 'provider') || 'GCash';
    const transactionId = getStoredValue('payment', 'demo-transaction-id') || 'DEMO-TRANSACTION';
    const reference = getStoredValue('payment', 'demo-reference') || 'DFA-DEMO-REFERENCE';
    const total = getStoredValue('payment', 'total') || 1000;
    const dateTime = new Intl.DateTimeFormat('en-PH', {
      dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Manila'
    }).format(new Date());
    document.querySelector('#receipt-provider').textContent = provider;
    document.querySelector('#receipt-transaction-id').textContent = transactionId;
    document.querySelector('#receipt-reference').textContent = reference;
    document.querySelector('#receipt-amount').textContent = formatPeso(total);
    document.querySelector('#receipt-datetime').textContent = dateTime;
    if (record?.code) storeValue('payment', 'appointment-code', record.code);
    document.querySelector('#merchant-checkout-content').hidden = true;
    document.querySelector('#merchant-receipt').hidden = false;
    document.querySelector('#merchant-receipt').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  // Send the completed demo checkout to the confirmation page for the stored booking type.
  function completeMerchantPreview() {
    const isGroup = getStoredValue('payment', 'mode') === 'group';
    window.location.href = isGroup
      ? '../group/group-confirmation.html'
      : '../individual/confirmation.html';
  }

  // Show the submitted appointment code on the confirmation screen when the current checkout has one.
  function initializeConfirmation() {
    if (!document.querySelector('body.confirmation-screen')) return;
    ensureBaselineAppointments();
    initializeCopyCode();
    initializeViewNewAppointment();
    initializeViewNewDetails();
    const code = getStoredValue('payment', 'appointment-code');
    if (!code) return;
    const codeElement = document.querySelector('.code');
    if (codeElement) codeElement.textContent = code;
  }

  // One-time handoff from the confirmation screen to View Appointment. Kept in this tab's
  // sessionStorage (never in the URL), outside the booking-draft prefix, read once, then deleted.
  const lookupHandoffKey = 'dfa-lookup-handoff:v1';
  const lookupHandoffMaxAgeMs = 10 * 60 * 1000;

  // On "View Appointment", hand over the code shown on screen and the email saved on that exact record.
  function initializeViewNewAppointment() {
    const link = document.querySelector('#view-new-appointment');
    if (!link) return;
    link.addEventListener('click', () => {
      try {
        sessionStorage.removeItem(lookupHandoffKey);
        const code = document.querySelector('.code')?.textContent.trim().toUpperCase();
        // Take the email from the stored record for this code, so the pair always belongs to the same appointment.
        const record = code && getAppointmentRecords().find((item) => item.code?.trim().toUpperCase() === code);
        if (!record?.email) return;
        sessionStorage.setItem(lookupHandoffKey, JSON.stringify({ code, email: record.email, createdAt: Date.now() }));
      } catch {
        // Without storage the link still opens View Appointment; the user can type the details.
      }
    });
  }

  // "View Group Details" opens the appointment just booked. It selects that record through the same
  // code + registered email lookup as View Appointment, so the details and cancel pages get the
  // same complete record. Without a stored record it falls back to the View Appointment form.
  function initializeViewNewDetails() {
    document.querySelectorAll('.actions a[href$="appointment-details.html"]').forEach((link) => {
      link.addEventListener('click', (event) => {
        const code = document.querySelector('.code')?.textContent.trim().toUpperCase();
        const stored = code && getAppointmentRecords().find((item) => item.code?.trim().toUpperCase() === code);
        const record = stored && findAppointmentRecord(code, stored.email);
        event.preventDefault();
        if (!record) {
          document.querySelector('#view-new-appointment')?.click();
          return;
        }
        selectAppointment(record);
        window.location.href = new URL(record.url, new URL('../other/', location.href)).href;
      });
    });
  }

  // On View Appointment, fill the code and email from a fresh handoff. The usual verification
  // checkbox and lookupAppointment() check still run before any details are shown.
  function applyLookupHandoff() {
    const codeInput = document.querySelector('#appointment-code');
    const emailInput = document.querySelector('#lookup-email');
    if (!codeInput || !emailInput) return;
    let handoff = null;
    try {
      handoff = JSON.parse(sessionStorage.getItem(lookupHandoffKey) || 'null');
      sessionStorage.removeItem(lookupHandoffKey);
    } catch {
      return;
    }
    const fresh = handoff && Date.now() - Number(handoff.createdAt) < lookupHandoffMaxAgeMs;
    if (!fresh || typeof handoff.code !== 'string' || typeof handoff.email !== 'string') return;
    if (!/^DFA-(IND|GRP)-\d{4}-\d{6}$/.test(handoff.code)) return;

    codeInput.value = handoff.code;
    emailInput.value = handoff.email;
    [codeInput, emailInput].forEach((control) => {
      saveControl(control);
      clearMessage(control);
    });

    const note = document.createElement('p');
    note.className = 'note success lookup-prefill-note';
    note.setAttribute('role', 'status');
    note.textContent = 'We filled in the appointment code and email from the booking you just confirmed. Tick the confirmation box, then select View appointment details.';
    codeInput.closest('.chunk')?.before(note);
    document.querySelector('#verification')?.focus();
  }

  // Copy text to the clipboard, falling back to a hidden textarea where the Clipboard API is unavailable (for example file:// pages).
  async function copyTextToClipboard(text) {
    if (navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch {
        // Fall through to the legacy method below.
      }
    }
    const helper = document.createElement('textarea');
    helper.value = text;
    helper.setAttribute('readonly', '');
    helper.style.position = 'fixed';
    helper.style.opacity = '0';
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

  // Wire the confirmation screen's copy button to copy exactly the code shown on screen and announce the result.
  function initializeCopyCode() {
    const button = document.querySelector('.copy-code');
    const codeElement = document.querySelector('.code');
    const status = document.querySelector('#copy-code-status');
    const label = button?.querySelector('.copy-label');
    if (!button || !codeElement || !status || !label) return;
    let resetTimer;
    button.addEventListener('click', async () => {
      const code = codeElement.textContent.trim();
      const copied = code ? await copyTextToClipboard(code) : false;
      clearTimeout(resetTimer);
      button.classList.toggle('copied', copied);
      label.textContent = copied ? 'Copied!' : 'Copy appointment code';
      status.classList.toggle('field-error', !copied);
      status.textContent = copied
        ? 'Appointment code copied!'
        : 'Could not copy automatically. Select the code above and copy it manually.';
      resetTimer = setTimeout(() => {
        button.classList.remove('copied');
        label.textContent = 'Copy appointment code';
        status.textContent = '';
        status.classList.remove('field-error');
      }, 3000);
    });
  }

  // Populate the individual or group review screen from the saved booking steps.
  function updateReview() {
    const page = getPageName();
    const isGroup = page === 'group-review.html';
    if (page !== 'review-payment.html' && !isGroup) return;

    const schedulePage = isGroup ? 'group-site.html' : 'appointment-schedule.html';
    const datePage = isGroup ? 'group-site.html' : 'appointment-schedule.html';
    const personalPage = isGroup ? 'group-personal.html' : 'applicant-family.html';
    const familyPage = isGroup ? 'group-personal.html' : 'applicant-family.html';
    const applicationPage = isGroup ? 'group-application.html' : 'application-contact.html';
    const contactPage = isGroup ? 'group-application.html' : 'application-contact.html';
    const field = makeField;

    // Map review labels to the corresponding draft fields for the current booking type.
    const scheduleValues = {
      REGION: field(schedulePage, 'region'),
      COUNTRY: field(schedulePage, 'country'),
      'DFA CONSULAR OFFICE': field(schedulePage, 'office'),
      'CONSULAR OFFICE': field(schedulePage, 'office'),
      'APPOINTMENT DATE': () => getStoredValue(datePage, 'appointment-date'),
      'APPOINTMENT TIME': () => getStoredValue(datePage, 'appointment-time')
    };
    updateReviewSection('Appointment schedule', scheduleValues);

    updateReviewSection('Personal information', {
      'FIRST NAME': field(personalPage, 'given-name'),
      'MIDDLE NAME': field(personalPage, 'middle-name'),
      'LAST NAME': field(personalPage, 'last-name'),
      'DATE OF BIRTH': makeBirthDate(personalPage, 'dob-month', 'dob-day', 'dob-year'),
      SEX: field(personalPage, 'sex'),
      'CIVIL STATUS': field(personalPage, 'civil-status'),
      'MOBILE NUMBER': field(personalPage, 'mobile'),
      'EMAIL ADDRESS': field(personalPage, 'email')
    });

    updateReviewSection('Family information', {
      'FATHER’S GIVEN NAME': field(familyPage, isGroup ? 'field-43' : 'field-12'),
      'FATHER’S MIDDLE NAME': field(familyPage, isGroup ? 'field-44' : 'field-13'),
      'FATHER’S LAST NAME': field(familyPage, isGroup ? 'field-42' : 'field-11'),
      'MOTHER’S GIVEN NAME': field(familyPage, isGroup ? 'field-46' : 'field-15'),
      'MOTHER’S MAIDEN MIDDLE NAME': field(familyPage, isGroup ? 'field-47' : 'field-16'),
      'MOTHER’S MAIDEN LAST NAME': field(familyPage, isGroup ? 'field-45' : 'field-14')
    });

    updateReviewSection('Application information', {
      'APPLICATION TYPE': field(applicationPage, 'application-type'),
      CITIZENSHIP: field(applicationPage, 'citizenship'),
      'FOREIGN PASSPORT HOLDER': field(applicationPage, 'foreign-passport'),
      'EMERGENCY CONTACT': field(applicationPage, 'emergency-name'),
      'EMERGENCY MOBILE': field(applicationPage, 'emergency-mobile')
    });

    updateReviewSection('Contact information', {
      'STREET AND BARANGAY': field(contactPage, 'street'),
      'CITY / MUNICIPALITY': field(contactPage, 'city'),
      // Show the typed province when "Other" was chosen.
      PROVINCE: () => {
        const value = getStoredValue(contactPage, 'province');
        const other = getStoredValue(contactPage, 'province-other');
        return value === 'Other' && other ? other : value;
      },
      'POSTAL CODE': field(contactPage, 'postal-code'),
      // Include the custom occupation when the applicant chose Others.
      OCCUPATION: () => {
        const occupation = getStoredValue(contactPage, 'occupation');
        const other = getStoredValue(contactPage, 'occupation-other');
        return occupation === 'OTHERS' && other ? `Others: ${other}` : occupation;
      },
      'OFFICE TELEPHONE': field(contactPage, 'office-phone')
    });

    // Fill group-only applicant and representative details in the review.
    if (isGroup) {
      const applicants = [...document.querySelectorAll('section.chunk')].find((item) =>
        item.querySelector(':scope > h3')?.textContent.trim() === 'Group applicants'
      );
      if (applicants) {
        const leadGiven = getStoredValue(personalPage, 'given-name');
        const leadLast = getStoredValue(personalPage, 'last-name');
        // Names are entered once, on Step 2.
        const memberGiven = getStoredValue(personalPage, 'applicant-2-given');
        const memberLast = getStoredValue(personalPage, 'applicant-2-last');
        const lead = [leadGiven, leadLast].filter(Boolean).join(' ');
        const member = [memberGiven, memberLast].filter(Boolean).join(' ');
        if (lead) applicants.querySelector('h4')?.replaceChildren(`Applicant 1 — ${lead}`);
        if (member) applicants.querySelector('.applicant-review-row p')?.replaceChildren(member);
      }

      renderAdditionalApplicantReviews();
      // Applicant 1 (the booking representative) is the group's primary contact; show their Step 2 details.
      const contactDetails = document.querySelector('#group-contact-review');
      const contactName = [
        getStoredValue(personalPage, 'given-name'),
        getStoredValue(personalPage, 'last-name')
      ].filter(Boolean).join(' ');
      updateReviewDetail(contactDetails, 'PRIMARY CONTACT', contactName ? `${contactName} (Applicant 1)` : '');
      updateReviewDetail(contactDetails, 'MOBILE NUMBER', getStoredValue(personalPage, 'mobile'));
      updateReviewDetail(contactDetails, 'EMAIL ADDRESS', getStoredValue(personalPage, 'email'));
    }
  }

  // Group review: one card per additional applicant (2, 3, ...) built from the Step 2 and Step 3 drafts,
  // reusing the View Appointment layout so every answer appears under its applicant.
  function renderAdditionalApplicantReviews() {
    const list = document.querySelector('#additional-applicant-reviews');
    if (!list) return;
    const count = Math.max(2, Number(getStoredValue('group-booking', 'applicant-count')) || 2);
    const draft = { code: 'review', mode: 'group', applicants: count, submission: collectSubmissionSnapshot('group') };
    const cards = buildAppointmentSections(draft).sections
      .filter((section) => section.classList.contains('applicant-record') && !section.classList.contains('lead-applicant'));
    list.replaceChildren(...cards);
    cards.forEach((card, offset) => {
      const index = offset + 2;
      card.classList.add('applicant-group');
      const heading = card.querySelector(':scope > h3');
      if (heading) {
        // Match the "Applicant N" label used on the form pages.
        const label = document.createElement('h2');
        label.className = 'applicant-label';
        label.id = `applicant-${index}-review-label`;
        const role = document.createElement('span');
        role.textContent = 'Group member';
        label.append(`Applicant ${index} `, role);
        heading.replaceWith(label);
        card.setAttribute('aria-labelledby', label.id);
      }
      [['group-personal.html', 'personal and family information'], ['group-step-3.html', 'application and contact information']]
        .forEach(([page, text]) => {
          const link = document.createElement('a');
          link.className = 'edit';
          link.href = `${page}#applicant-${index}-label`;
          link.textContent = `✎ Edit Applicant ${index} ${text} →`;
          card.append(link);
        });
    });
  }

  // Return all radios with the same name for group validation, or the single control for other inputs.
  function getGroup(control) {
    if (control.type === 'radio') {
      return [...document.querySelectorAll(`input[type="radio"][name="${CSS.escape(control.name)}"]`)];
    }
    return [control];
  }

  // Find the field container that should display a control's validation message.
  function getMessageTarget(control) {
    // Birth date messages go below the picker button, because the picker itself is usually closed.
    const birthdateField = control.closest('details.dob')?.closest('.field');
    return birthdateField || control.closest('.field, .check, fieldset') || control.parentElement;
  }

  // Show a validation alert next to the control and mark the affected control or radio group invalid.
  function setMessage(control, message) {
    const target = getMessageTarget(control);
    if (!target) return;
    let note = target.querySelector(`:scope > .${errorClass}`);
    if (!note) {
      note = document.createElement('small');
      note.className = errorClass;
      note.setAttribute('role', 'alert');
      target.append(note);
    }
    note.textContent = message;
    getGroup(control).forEach((item) => item.setAttribute('aria-invalid', 'true'));
    // The birth date selects are inside a closed disclosure, so mark the visible button too.
    control.closest('details.dob')?.querySelector('summary')?.setAttribute('aria-invalid', 'true');
  }

  // Remove the control's validation alert and reset the invalid state for its group.
  function clearMessage(control) {
    // Month, day and year share one message, so keep it until all three are chosen.
    const birthdate = control.closest('details.dob');
    if (birthdate) {
      control.removeAttribute('aria-invalid');
      if ([...birthdate.querySelectorAll('select')].some((item) => !item.checkValidity()) && !isDeveloperTestingMode()) return;
      birthdate.querySelector('summary')?.removeAttribute('aria-invalid');
    }
    const target = getMessageTarget(control);
    target?.querySelector(`:scope > .${errorClass}`)?.remove();
    getGroup(control).forEach((item) => item.removeAttribute('aria-invalid'));
  }

  // Show a calendar-specific validation alert and mark its summary invalid.
  function setCalendarMessage(picker, message) {
    let note = picker.querySelector(`:scope > .${errorClass}`);
    if (!note) {
      note = document.createElement('small');
      note.className = errorClass;
      note.setAttribute('role', 'alert');
      picker.append(note);
    }
    note.textContent = message;
    picker.querySelector('summary')?.setAttribute('aria-invalid', 'true');
  }

  // Clear the calendar's validation alert and invalid summary state after a date is selected.
  function clearCalendarMessage(picker) {
    picker.querySelector(`:scope > .${errorClass}`)?.remove();
    picker.querySelector('summary')?.removeAttribute('aria-invalid');
  }

  // Infer email, phone, or name input rules from the control's type, identifiers, or label.
  function configureInput(control) {
    if (control.tagName !== 'INPUT' || !['text', 'email', 'tel', 'search'].includes(control.type)) return;
    const label = [...(control.labels || [])].map((item) => item.textContent).join(' ');
    const description = `${control.id} ${control.name} ${label}`.toLowerCase();
    if (control.type === 'email' || /\bemail\b/.test(description)) {
      control.type = 'email';
      control.inputMode = 'email';
      control.title = 'Enter a valid email address.';
      control.dataset.characterRule = 'email';
    } else if (control.type === 'tel' || /\b(phone|telephone|mobile|contact number)\b/.test(description)) {
      control.type = 'tel';
      control.inputMode = 'numeric';
      // Office telephones can be landlines; every other phone field takes a Philippine mobile number.
      const landline = /\b(office|telephone)\b/.test(description);
      control.pattern = landline ? '[0-9]{7,15}' : '09[0-9]{9}';
      control.title = landline ? 'Enter 7 to 15 digits.' : 'Enter an 11-digit mobile number that starts with 09.';
      control.dataset.characterRule = landline ? 'digits' : 'mobile';
    } else if (/\b(name|surname|contact person)\b/.test(description)) {
      control.inputMode = 'text';
      control.title = 'Use letters, spaces, apostrophes, periods, and hyphens only.';
      control.dataset.characterRule = 'name';
    }
  }

  // Confirm the selected month, day, and year. Prompt for missing parts and enforce the minimum age for the primary applicant.
  function confirmBirthdate(disclosure) {
    const month = disclosure.querySelector('select[name$="-dob-month"], select[id$="dob-month"]');
    const day = disclosure.querySelector('select[name$="-dob-day"], select[id$="dob-day"]');
    const year = disclosure.querySelector('select[name$="-dob-year"], select[id$="dob-year"]');
    if (!month || !day || !year) return;

    if (!month.value || !day.value || !year.value) {
      const incomplete = !month.value ? month : !day.value ? day : year;
      incomplete.focus();
      const fields = disclosure.querySelector('.dob-content');
      let reminder = fields?.querySelector('.dob-reminder');
      if (!reminder && fields) {
        reminder = document.createElement('small');
        reminder.className = 'dob-reminder field-error';
        reminder.setAttribute('role', 'alert');
        fields.append(reminder);
      }
      if (reminder) reminder.textContent = 'Please select a month, day, and year.';
      return;
    }

    disclosure.querySelector('.dob-reminder')?.remove();

    // Recognize the primary applicant by the unnumbered month control and check whether their 18th birthday has passed.
    const isPrimary = disclosure.querySelector('select[id="dob-month"]');
    if (isPrimary) {
      const months = ['JANUARY','FEBRUARY','MARCH','APRIL','MAY','JUNE','JULY','AUGUST','SEPTEMBER','OCTOBER','NOVEMBER','DECEMBER'];
      const birthYear = Number.parseInt(year.value, 10);
      const birthMonth = months.indexOf(month.value.toUpperCase());
      const birthDay = Number.parseInt(day.value, 10);
      const today = new Date();
      let age = today.getFullYear() - birthYear;
      if (today.getMonth() < birthMonth || (today.getMonth() === birthMonth && today.getDate() < birthDay)) age--;

      if (age < 18) {
        const fields = disclosure.querySelector('.dob-content');
        let reminder = fields?.querySelector('.dob-reminder');
        if (!reminder && fields) {
          reminder = document.createElement('small');
          reminder.className = 'dob-reminder dob-age-reminder';
          reminder.setAttribute('role', 'alert');
          reminder.setAttribute('aria-live', 'assertive');
          fields.append(reminder);
        } else {
          reminder.className = 'dob-reminder dob-age-reminder';
        }
        if (reminder) reminder.textContent = 'THE PRIMARY APPLICANT MUST BE AT LEAST 18 YEARS OLD.';
        disclosure.dataset.primaryUnderage = 'true';
        disclosure.open = true;
        return;
      }
      disclosure.dataset.primaryUnderage = 'false';
    }

    // Show the confirmed date in the disclosure summary and persist the selections.
    const value = `${month.value} ${day.value}, ${year.value}`;
    const summaryValue = disclosure.querySelector('#dob-value, [id$="-dob-value"]');
    if (summaryValue) summaryValue.textContent = value;
    disclosure.dataset.confirmedBirthdate = value;
    disclosure.open = false;

    disclosure.querySelectorAll('select').forEach((control) => {
      clearMessage(control);
      saveControl(control);
    });
  }

  // Show the birth month as a grid of all twelve months instead of a native dropdown, whose list
  // the browser draws and can run off small screens. The <select> stays in the form (visually
  // hidden) so saving, restoring and validation keep working; the grid only sets its value.
  function buildMonthGrid(disclosure) {
    const select = disclosure.querySelector('select[id$="dob-month"]');
    const label = select?.closest('label');
    if (!select || !label) return;
    label.querySelector('.dob-month-grid')?.remove();
    label.classList.add('dob-month-field');
    select.classList.add('dob-native');
    select.tabIndex = -1;
    select.setAttribute('aria-hidden', 'true');

    const grid = document.createElement('div');
    grid.className = 'dob-month-grid';
    grid.setAttribute('role', 'group');
    grid.setAttribute('aria-label', 'Month');
    const buttons = [...select.options].filter((option) => option.value && !option.disabled).map((option) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'dob-month';
      button.dataset.value = option.value;
      button.textContent = option.value.slice(0, 3);
      button.setAttribute('aria-label', option.value);
      button.addEventListener('click', (event) => {
        event.preventDefault();
        select.value = option.value;
        select.dispatchEvent(new Event('input', { bubbles: true }));
        select.dispatchEvent(new Event('change', { bubbles: true }));
        sync();
      });
      grid.append(button);
      return button;
    });
    const sync = () => {
      buttons.forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.value === select.value)));
      grid.classList.toggle('is-invalid', select.getAttribute('aria-invalid') === 'true');
    };
    // Arrow keys move through the grid in reading order; Up/Down jump a row of four.
    grid.addEventListener('keydown', (event) => {
      const index = buttons.indexOf(document.activeElement);
      if (index < 0) return;
      const step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 4, ArrowUp: -4 }[event.key];
      if (!step) return;
      event.preventDefault();
      buttons[Math.min(buttons.length - 1, Math.max(0, index + step))].focus();
    });
    // Anything that focuses the hidden select (a reminder, the assistant) lands on the grid instead.
    select.addEventListener('focus', () => (buttons.find((button) => button.dataset.value === select.value) || buttons[0])?.focus());
    select.addEventListener('change', sync);
    disclosure.addEventListener('toggle', sync);
    new MutationObserver(sync).observe(select, { attributes: true, attributeFilter: ['aria-invalid'] });
    label.append(grid);
    sync();
  }

  // Add confirmation and change handlers to each birthdate disclosure once, then display any restored date.
  function initializeBirthdates() {
    document.querySelectorAll('details.dob').forEach((disclosure) => {
      if (disclosure.querySelector('.dob-confirm')) return;
      const content = disclosure.querySelector('.dob-content');
      if (!content) return;
      buildMonthGrid(disclosure);
      // Add the action that verifies and confirms all three date components.
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'btn secondary dob-confirm';
      button.textContent = 'Confirm';
      button.addEventListener('click', () => confirmBirthdate(disclosure));
      content.append(button);

      // Save edits to individual date components and clear any prior reminder.
      disclosure.querySelectorAll('select').forEach((control) => {
        control.addEventListener('change', () => {
          disclosure.querySelector('.dob-reminder')?.remove();
          saveControl(control);
        });
      });

      const month = disclosure.querySelector('select[id$="dob-month"]');
      const day = disclosure.querySelector('select[id$="dob-day"]');
      const year = disclosure.querySelector('select[id$="dob-year"]');
      if (month?.value && day?.value && year?.value) {
        disclosure.dataset.confirmedBirthdate = `${month.value} ${day.value}, ${year.value}`;
        const summaryValue = disclosure.querySelector('#dob-value, [id$="-dob-value"]');
        if (summaryValue) summaryValue.textContent = disclosure.dataset.confirmedBirthdate;
      }
    });
  }

  // Uppercase free-text input and apply its configured character rule, adjusting the caret where supported.
  function filterInput(control) {
    const original = control.value;
    let filtered = original;
    const rule = control.dataset.characterRule;

    if ((control.tagName === 'INPUT' && ['text', 'email', 'tel', 'search'].includes(control.type)) || control.tagName === 'TEXTAREA') {
      filtered = filtered.toUpperCase();
    }

    if (rule === 'digits') {
      filtered = filtered.replace(/\D/g, '').slice(0, 15);
    } else if (rule === 'mobile') {
      filtered = filtered.replace(/\D/g, '').slice(0, 11);
    } else if (rule === 'name') {
      filtered = filtered.replace(/[^\p{L}\p{M} .'-]/gu, '').replace(/\s{2,}/g, ' ');
    } else if (rule === 'appointment-code') {
      filtered = filtered.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 19);
    }

    if (filtered === original) return;
    const position = control.selectionStart;
    control.value = filtered;
    if (position !== null) {
      const removed = original.length - filtered.length;
      control.setSelectionRange(Math.max(0, position - removed), Math.max(0, position - removed));
    }
  }

  // Return whether the control meets native constraints and radio-selection rules. Show a validation message when requested.
  function validate(control, showRequiredState = false) {
    if (isDeveloperTestingMode()) {
      clearMessage(control);
      return true;
    }
    const group = getGroup(control);
    const checked = control.type === 'radio' ? group.some((item) => item.checked) : true;
    const valid = checked && control.checkValidity();
    if (valid) {
      clearMessage(control);
      return true;
    }
    if (!showRequiredState) {
      clearMessage(control);
      return false;
    }
    const message = control.closest('details.dob')
      ? 'Please select a complete date of birth.'
      : control.validity.valueMissing || !checked
        ? 'Please complete this field before continuing.'
        : control.validity.patternMismatch ? control.title : control.validationMessage;
    setMessage(control, message);
    return false;
  }

  // Validate the active page, including the primary applicant's age and calendar selection, and focus the first problem.
  function validatePage() {
    if (isDeveloperTestingMode()) return true;
    const primaryBirthdate = document.querySelector('details.dob select[id="dob-month"]')?.closest('details.dob');
    if (primaryBirthdate?.dataset.primaryUnderage === 'true') {
      primaryBirthdate.open = true;
      primaryBirthdate.scrollIntoView({ behavior: 'smooth', block: 'center' });
      primaryBirthdate.querySelector('select[id$="dob-month"]')?.focus();
      return false;
    }

    const fields = [...document.querySelectorAll(`${controls}[required]`)];
    let firstInvalid;
    fields.forEach((control) => {
      if (!validate(control, true) && !firstInvalid) firstInvalid = control;
    });
    const picker = document.querySelector('.calendar-picker');
    if (picker && !picker.dataset.selectedDate) {
      setCalendarMessage(picker, 'Please select an appointment date before continuing.');
      if (!firstInvalid) firstInvalid = picker.querySelector('summary');
    }
    if (firstInvalid) {
      // Fields inside a closed birth date picker cannot be focused or scrolled to; use its button instead.
      const closedBirthdate = firstInvalid.closest('details.dob:not([open])');
      if (closedBirthdate) firstInvalid = closedBirthdate.querySelector('summary');
      firstInvalid.focus();
      firstInvalid.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return false;
    }
    return true;
  }

  // Prepare initial form controls with input rules, required markers, and example values displayed as placeholders.
  function prepareControls() {
    document.querySelectorAll(controls).forEach((control) => {
      configureInput(control);
      control.required = true;
      const label = control.type === 'radio'
        ? control.closest('fieldset')?.querySelector('legend')
        : control.labels?.[0];
      if (label && !label.textContent.trim().endsWith('*')) {
        const marker = document.createElement('span');
        marker.className = 'required-marker';
        marker.textContent = ' *';
        label.append(marker);
      }
      // Start selects at a disabled prompt and move prefilled examples into placeholders.
      if (control.tagName === 'SELECT') {
        const prompt = document.createElement('option');
        prompt.value = '';
        prompt.textContent = 'Select an option';
        prompt.disabled = true;
        control.prepend(prompt);
        control.selectedIndex = 0;
      } else if (['text', 'email', 'tel', 'number', 'url'].includes(control.type) && control.value.trim()) {
        if (!control.placeholder) control.placeholder = control.value;
        control.value = '';
      }
    });
  }

  // Update work fields for the lead and numbered applicants. Students skip office phone, and Others enables a custom occupation.
  // Province dropdowns (Applicant 1 and every additional applicant): "Other" reveals a required
  // "Please specify your province" field; any other choice hides, disables and clears its reminder.
  function updateProvinceFields() {
    document.querySelectorAll('select#province, select[id$="-province"]').forEach((province) => {
      const prefix = province.id.replace(/province$/, '');
      const other = document.getElementById(`${prefix}province-other`);
      const otherField = document.getElementById(`${prefix}province-other-field`);
      const isOther = province.value === 'Other';
      if (other) {
        other.required = isOther;
        other.disabled = !isOther;
        if (!isOther) clearMessage(other);
      }
      if (otherField) otherField.hidden = !isOther;
    });
  }

  // Earlier drafts stored a typed province for additional applicants. If that text is not in the list,
  // select "Other" and move the text into the specify field so nothing entered is lost.
  function migrateTypedProvinces() {
    const page = getPageName();
    document.querySelectorAll('select[id$="-province"]').forEach((province) => {
      const stored = getStoredValue(page, province.id);
      if (!stored || province.value) return;
      const other = document.getElementById(`${province.id}-other`);
      if (!other || ![...province.options].some((option) => option.value === 'Other')) return;
      province.value = 'Other';
      if (!other.value) other.value = String(stored);
      saveControl(province);
      saveControl(other);
    });
  }

  function updateOccupationFields() {
    document.querySelectorAll('#occupation, select[id$="-occupation"]').forEach((occupation) => {
      const prefix = occupation.id === 'occupation' ? '' : occupation.id.replace(/occupation$/, '');
      const officePhone = document.getElementById(`${prefix}office-phone`);
      const officePhoneField = document.getElementById(`${prefix}office-phone-field`);
      const otherOccupation = document.getElementById(`${prefix}occupation-other`);
      const otherOccupationField = document.getElementById(`${prefix}occupation-other-field`);
      const isStudent = occupation.value === 'STUDENT';
      const isOther = occupation.value === 'OTHERS';
      if (officePhone) {
        officePhone.required = !isStudent;
        officePhone.disabled = isStudent;
        if (isStudent) clearMessage(officePhone);
      }
      if (officePhoneField) officePhoneField.hidden = isStudent;
      if (otherOccupation) {
        otherOccupation.required = isOther;
        otherOccupation.disabled = !isOther;
        if (!isOther) clearMessage(otherOccupation);
      }
      if (otherOccupationField) otherOccupationField.hidden = !isOther;

      // Keep the required markers in sync with the conditional controls.
      [[officePhone, isStudent], [otherOccupation, !isOther]].forEach(([control, remove]) => {
        const label = control?.labels?.[0];
        const marker = label?.querySelector('.required-marker');
        if (remove) marker?.remove();
        else if (label && !marker) {
          const requiredMarker = document.createElement('span');
          requiredMarker.className = 'required-marker';
          requiredMarker.textContent = ' *';
          label.append(requiredMarker);
        }
      });
    });
  }

  // Allow a maximum of five applicants in a group booking.
  const groupApplicantLimit = 5;

  // Discard all draft fields for the removed applicant index so a replacement starts with empty data.
  function clearApplicantValues(index) {
    try {
      const match = new RegExp(`(?:^|-)applicant-${index}(?:-|$)|(?:^|-)group-member-${index}(?:-|$)`);
      Object.keys(sessionStorage)
        .filter((key) => key.startsWith(storagePrefix) && match.test(key.slice(key.lastIndexOf(':') + 1)))
        .forEach((key) => sessionStorage.removeItem(key));
    } catch {
      return;
    }
  }

  // Step 3 no longer asks for names: show each applicant's Step 2 name under their "Applicant N" heading.
  function showStepThreeApplicantNames() {
    if (getPageName() !== 'group-application.html') return;
    document.querySelectorAll('.applicant-group > .applicant-label[id$="-label"]').forEach((label) => {
      const index = Number(label.id.match(/^applicant-(\d+)-label$/)?.[1]);
      if (!index) return;
      const given = getStoredValue('group-personal.html', index === 1 ? 'given-name' : `applicant-${index}-given`);
      const last = getStoredValue('group-personal.html', index === 1 ? 'last-name' : `applicant-${index}-last`);
      const name = [given, last].filter((part) => part && String(part).trim()).join(' ');
      let line = label.parentElement.querySelector(':scope > .applicant-name');
      if (!line) {
        line = document.createElement('p');
        line.className = 'applicant-name';
        label.after(line);
      }
      line.classList.toggle('missing', !name);
      line.textContent = name || 'Name not entered yet. Add it in Step 2 · Applicant & Family Information.';
    });
  }

  // True when any Step 2 or Step 3 value has been saved for the given applicant number.
  function hasStoredApplicantValues(index) {
    const match = new RegExp(`^(?:applicant|group-member)-${index}-`);
    return ['group-personal.html', 'group-application.html'].some((page) =>
      Object.entries(getStoredPageValues(page)).some(([key, value]) => match.test(key) && value !== null && value !== ''));
  }

  // Clone the Applicant 2 template for another applicant, rekey its controls and labels, and return the ready-to-insert section.
  function createApplicantSection(template, index) {
    const section = template.cloneNode(true);
    const replacements = section.querySelectorAll('[id], [name], [for], [aria-labelledby], [aria-label]');
    // Keep label and accessibility references aligned with the new IDs and names.
    [section, ...replacements].forEach((element) => {
      ['id', 'name', 'for', 'aria-labelledby', 'aria-label'].forEach((attribute) => {
        const value = element.getAttribute?.(attribute);
        if (value) element.setAttribute(attribute, value
          .replaceAll('applicant-2', `applicant-${index}`)
          .replaceAll('group-member-2', `group-member-${index}`)
          .replace(/Applicant 2/g, `Applicant ${index}`));
      });
    });
    section.dataset.applicantIndex = String(index);
    section.dataset.generatedApplicant = 'true';
    // Renumber visible text (card label, headings, legends) without replacing nested elements such as the label's <span>.
    const walker = document.createTreeWalker(section, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (node.nodeValue.includes('Applicant 2')) node.nodeValue = node.nodeValue.replace(/Applicant 2/g, `Applicant ${index}`);
    }
    // Strip transient validation and selection state carried over from the source template.
    section.querySelectorAll('.dob-confirm, .field-error, .required-marker').forEach((item) => item.remove());
    section.querySelectorAll('[aria-invalid]').forEach((item) => item.removeAttribute('aria-invalid'));
    section.querySelectorAll('input, textarea').forEach((control) => {
      if (control.type === 'radio' || control.type === 'checkbox') control.checked = false;
      else control.value = '';
    });
    section.querySelectorAll('select').forEach((control) => { control.selectedIndex = 0; });
    section.querySelectorAll('details.dob').forEach((disclosure) => {
      disclosure.open = false;
      delete disclosure.dataset.confirmedBirthdate;
      delete disclosure.dataset.primaryUnderage;
      const summaryValue = disclosure.querySelector('[id$="-dob-value"]');
      if (summaryValue) summaryValue.textContent = 'Select date of birth';
    });
    section.querySelectorAll('input, select, textarea').forEach((control) => {
      configureInput(control);
      control.required = true;
      // The clone is not in the document yet, so control.labels is empty; find the label inside the clone.
      const label = control.type === 'radio'
        ? control.closest('fieldset')?.querySelector('legend')
        : control.labels?.[0] || (control.id ? section.querySelector(`label[for="${CSS.escape(control.id)}"]`) : null);
      if (control.required && label && !label.querySelector('.required-marker') && !label.textContent.trim().endsWith('*')) {
        const marker = document.createElement('span');
        marker.className = 'required-marker';
        marker.textContent = ' *';
        label.append(marker);
      }
    });
    // No per-card remove button: the group size is managed only by the Step 2 manager.
    return section;
  }

  // Restore group size, manage additions and removals, and populate applicant sections where the page provides templates.
  function initializeGroupApplicants() {
    if (!location.pathname.includes('/group/')) return;
    let count = Number.parseInt(getStoredValue('group-booking', 'applicant-count'), 10);
    if (!Number.isFinite(count)) count = 2;
    count = Math.max(2, Math.min(groupApplicantLimit, count));
    // Older layout kept Step 3 member names in their own list; the applicant-centric layout clones them with each card.
    const namesTemplate = document.querySelector('#other-applicants:not(.additional) > section.chunk');
    const managers = document.querySelectorAll('.manager');

    // Keep existing sections mounted so adding an applicant preserves entries and control state.
    function syncApplicantSections(root, template) {
      const existing = new Set();
      root.querySelectorAll(':scope > [data-generated-applicant="true"]').forEach((section) => {
        const index = Number(section.dataset.applicantIndex);
        if (index > count) section.remove();
        else existing.add(index);
      });
      for (let index = 3; index <= count; index++) {
        if (!existing.has(index)) root.append(createApplicantSection(template, index));
      }
    }

    // Synchronize applicant sections, count controls, and group fees where present.
    function renderApplicants() {
      document.querySelectorAll('.additional').forEach((root) => {
        const template = root.querySelector(':scope > section.chunk');
        if (template) syncApplicantSections(root, template);
      });
      if (namesTemplate) syncApplicantSections(namesTemplate.parentElement, namesTemplate);
      // Keep removal limited to the last applicant and update controls for the minimum and maximum group sizes.
      document.querySelectorAll('.remove-applicant').forEach((button) => {
        button.disabled = Number.parseInt(button.closest('[data-applicant-index]')?.dataset.applicantIndex, 10) !== count;
      });
      managers.forEach((item) => {
        const total = item.querySelector('.manager-header strong');
        if (total) total.textContent = `${count} applicants`;
        const [add, remove] = item.querySelectorAll('.manager-actions button');
        if (add) {
          add.disabled = count >= groupApplicantLimit;
          add.removeAttribute('aria-label');
          add.textContent = count >= groupApplicantLimit ? 'Maximum 5 Applicants' : '+ Add 1 Applicant';
        }
        if (remove) {
          remove.disabled = count <= 2;
          remove.textContent = count <= 2 ? 'Minimum 2 applicants' : '− Remove 1 Applicant';
          remove.setAttribute('aria-label', count <= 2 ? 'Minimum 2 applicants' : `Remove Applicant ${count}`);
        }
        const status = item.querySelector('.manager-status');
        if (status) {
          status.classList.toggle('limit', count >= groupApplicantLimit);
          status.textContent = count >= groupApplicantLimit
            ? 'Maximum reached: a group booking can include up to 5 applicants.'
            : `You can add ${groupApplicantLimit - count} more applicant${groupApplicantLimit - count === 1 ? '' : 's'}.`;
        }
      });
      const overviewCount = [...document.querySelectorAll('section.chunk dt')]
        .find((term) => normalizeLabel(term.textContent) === 'applicants')?.nextElementSibling;
      if (overviewCount) overviewCount.textContent = `${count} applicants`;
      const paymentCount = [...document.querySelectorAll('.pay-summary .amount-row')]
        .find((row) => row.querySelector('span')?.textContent.trim() === 'Applicants')?.querySelector('strong');
      if (paymentCount) paymentCount.textContent = `${count} applicants`;
      storeValue('payment', 'applicants', count);
      storeValue('group-booking', 'applicant-count', count);
      if (document.querySelector('.pay-summary')) updatePaymentSummary();
    }

    renderApplicants();
    managers.forEach((manager) => {
      // Handle add and remove actions from each manager and initialize newly added controls.
      manager.addEventListener('click', (event) => {
        const action = event.target.closest('.manager-actions button');
        if (!action) return;
        const [add, remove] = manager.querySelectorAll('.manager-actions button');
        let added = false;
        if (action === add && count < groupApplicantLimit) {
          count++;
          added = true;
        } else if (action === remove && count > 2) {
          // Removing the last applicant deletes the details already entered for them, so confirm first.
          if (hasStoredApplicantValues(count) && !window.confirm(`Remove Applicant ${count}? The details already entered for Applicant ${count} in Steps 2 and 3 will be deleted.`)) return;
          clearApplicantValues(count);
          count--;
        } else return;
        renderApplicants();
        initializeBirthdates();
        updateOccupationFields();
        updateProvinceFields();
        // Bring the new applicant's card into view and focus its first field.
        if (added) {
          const card = document.querySelector(`.additional > [data-applicant-index="${count}"]`);
          card?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          card?.querySelector('input, select, textarea')?.focus({ preventScroll: true });
        }
      });
    });

    // Handle removal from a generated applicant section, then refresh the dependent controls.
    document.addEventListener('click', (event) => {
      const remove = event.target.closest('.remove-applicant');
      if (!remove || count <= 2) return;
      clearApplicantValues(count);
      count--;
      renderApplicants();
      initializeBirthdates();
      updateOccupationFields();
      updateProvinceFields();
    });

    // Use the second applicant's review row as the template for names of later applicants.
    if (document.body.classList.contains('review-screen') || getPageName() === 'group-review.html') {
      const applicantsSection = [...document.querySelectorAll('section.chunk')].find((item) =>
        item.querySelector(':scope > h3')?.textContent.trim() === 'Group applicants'
      );
      const memberRow = applicantsSection?.querySelector('.applicant-review-row');
      if (applicantsSection && memberRow) {
        applicantsSection.querySelectorAll('[data-generated-applicant="true"]').forEach((item) => item.remove());
        const secondGiven = getStoredValue('group-personal.html', 'applicant-2-given');
        const secondLast = getStoredValue('group-personal.html', 'applicant-2-last');
        memberRow.querySelector('p').textContent = [secondGiven, secondLast].filter(Boolean).join(' ') || 'Name entered in Step 2 · Applicant & Family Information';
        for (let index = 3; index <= count; index++) {
          const row = memberRow.cloneNode(true);
          row.dataset.generatedApplicant = 'true';
          row.querySelector('strong').textContent = `Applicant ${index}`;
          const given = getStoredValue('group-personal.html', `applicant-${index}-given`);
          const last = getStoredValue('group-personal.html', `applicant-${index}-last`);
          row.querySelector('p').textContent = [given, last].filter(Boolean).join(' ') || 'Name entered in Step 2 · Applicant & Family Information';
          applicantsSection.insertBefore(row, applicantsSection.querySelector('.edit'));
        }
      }
    }
  }

  // Load the usability study recorder only for a tab opened with ?study=1 (see pages/scripts/study.js).
  function loadStudyRecorder() {
    try {
      if (new URLSearchParams(location.search).get('study') !== '1' && !sessionStorage.getItem('dfa-study-state')) return;
    } catch {
      return;
    }
    const script = document.createElement('script');
    script.src = '../scripts/study.js';
    document.head.append(script);
  }

  // Initialize the current screen after its DOM is ready and register shared form and navigation handlers.
  function init() {
    // Booking pages need recorded Terms consent; stop here if the page is redirecting to the booking page.
    if (enforceTermsConsent()) return;
    loadStudyRecorder();
    // Install styles for dynamically added validation, normalization, and local testing indicators.
    const styles = document.createElement('style');
    styles.textContent = 'input[type="text"],input[type="email"],input[type="tel"],input[type="search"],textarea{text-transform:uppercase}[hidden]{display:none!important}.field-error{display:block;color:#9a3412;font-size:13px;line-height:20px;margin-top:4px}.required-marker{color:#9a3412}.calendar-nav{display:flex;justify-content:space-between;gap:8px;margin:0 0 12px}.calendar-nav .btn{flex:1;min-height:44px;padding:8px 10px;font-size:14px}.field [aria-invalid="true"],.check [aria-invalid="true"]{outline:2px solid #be2338;outline-offset:2px;border:2px solid #be2338!important}.field [aria-invalid="true"]:focus-visible,.check [aria-invalid="true"]:focus-visible{outline:3px solid #266fab;outline-offset:3px;border:2px solid #be2338!important}.developer-testing-banner{display:flex;align-items:center;justify-content:space-between;gap:16px;margin:0 0 20px;padding:14px 18px;border:2px solid #a15c00;border-radius:8px;background:#fff4d6;color:#633900;font-weight:700}.developer-testing-banner button{padding:8px 12px;border:1px solid #633900;border-radius:6px;background:white;color:#633900;font:inherit;cursor:pointer}';
    document.head.append(styles);
    // Create options and group fields before restoring drafts, then refresh dependent summaries and widgets.
    addChoices();
    prepareControls();
    configureLookupCode();
    initializeGroupApplicants();
    enforceGroupStepOrder();
    showStepThreeApplicantNames();
    ensureBaselineAppointments();
    restoreControls();
    applyLookupHandoff();
    updateOccupationFields();
    migrateTypedProvinces();
    updateProvinceFields();
    initializeBirthdates();
    updateSiteDetails();
    buildCalendar();
    restoreDatePicker();
    updateReview();
    updateAppointmentDetails();
    initializeConfirmation();
    initializeTermsConsent();
    initializeStepOneBackConfirm();
    initializePayment();
    initializeMerchantPreview();
    addDeveloperTestingBanner();
    initializeHorizontalProgress();

    // Connect the cancellation screen to the code selected during lookup.
    const cancelButton = document.querySelector('#cancel-appointment-confirm');
    if (cancelButton) {
      const { record } = resolveSelectedAppointment();
      const correctPage = record && appointmentPageFor(record, 'cancel');
      if (correctPage) {
        location.replace(correctPage);
        return;
      }
      const codeElement = document.querySelector('#cancel-appointment-code');
      if (record) {
        if (codeElement) {
          const people = record.mode === 'group' ? ` · ${Number(record.applicants) || 2} applicants` : '';
          codeElement.textContent = `${record.code}${people}`;
        }
      } else {
        // Nothing verified to cancel: say so instead of leaving "Loading appointment…" on screen.
        if (codeElement) codeElement.textContent = 'No appointment selected';
        const status = document.querySelector('#cancellation-status');
        if (status) {
          status.className = 'note field-error';
          status.textContent = 'We could not find the selected appointment. It may already have been cancelled. Look it up again from View Appointment.';
          status.hidden = false;
          status.setAttribute('role', 'alert');
        }
        cancelButton.disabled = true;
        const keepLink = document.querySelector('#keep-appointment');
        if (keepLink) {
          keepLink.href = new URL('../other/view-appointment.html', location.href).href;
          keepLink.textContent = 'Go to View Appointment';
        }
      }
      cancelButton.addEventListener('click', cancelSelectedAppointment);
    }

    // Enable the lookup action for the browser-side record search.
    const lookupAction = document.querySelector('.management button.disabled');
    if (lookupAction) {
      lookupAction.disabled = false;
      lookupAction.classList.remove('disabled');
      lookupAction.classList.add('primary');
      lookupAction.id = 'lookup-submit';
      lookupAction.type = 'button';
    }

    // When the user leaves a control, clear a resolved validation alert or show a format problem.
    document.addEventListener('focusout', (event) => {
      const control = event.target;
      if (!control.matches(`${controls}[required]`)) return;
      if (control.checkValidity()) clearMessage(control);
      // Report a wrong format (phone length, email without @) as soon as the user leaves the field.
      else if (control.matches('input') && control.value) validate(control, true);
    });

    // Normalize and save live input, clearing any validation message once the field is valid.
    document.addEventListener('input', (event) => {
      const control = event.target;
      filterInput(control);
      saveControl(control);
      if (control.matches(`${controls}[required]`) && control.checkValidity()) clearMessage(control);
    });

    // Persist changed selections and refresh office, occupation, and payment sections that depend on them.
    document.addEventListener('change', (event) => {
      const control = event.target;
      saveControl(control);
      if (control.matches('#office')) updateSiteDetails();
      if (control.matches('#occupation, select[id$="-occupation"]')) updateOccupationFields();
      if (control.matches('select#province, select[id$="-province"]')) updateProvinceFields();
      if (control.name === 'processing') updatePaymentSummary();
      if (control.name === 'provider') updatePaymentProvider();
      if (control.matches(`${controls}[required]`) && control.checkValidity()) clearMessage(control);
    });

    // Save the visible answers when leaving, unless the user just chose to discard the whole booking.
    window.addEventListener('pagehide', () => {
      if (!discardingBooking) saveVisibleControls();
    });

    // Handle available date buttons, carrying the date into the draft and enabling time and continuation controls.
    document.addEventListener('click', (event) => {
      const day = event.target.closest('.calendar-picker .day.available');
      if (day) {
        const picker = day.closest('.calendar-picker');
        const date = day.getAttribute('aria-label')?.replace(/, available$/, '');
        picker.querySelectorAll('.day[aria-pressed]').forEach((item) => item.removeAttribute('aria-pressed'));
        day.setAttribute('aria-pressed', 'true');
        const summary = picker.querySelector('summary');
        const previousDate = getStoredValue(getPageName(), 'appointment-date');
        updateDatePicker(picker, date);
        storeValue(getPageName(), 'appointment-date', date);
        updateAppointmentTime(date, Boolean(previousDate && previousDate !== date));
        clearCalendarMessage(picker);
        summary?.focus();
        const next = document.querySelector('.actions button:disabled');
        if (next?.textContent.includes('Select date first')) {
          next.disabled = false;
          next.classList.add('primary');
          next.textContent = 'Continue';
        }
      }
    });

    // Save the selected slot under the schedule key used by review and checkout.
    const timeSelect = document.querySelector('#appointment-time');
    if (timeSelect) {
      timeSelect.addEventListener('change', () => {
        storeValue(getPageName(), 'appointment-time', timeSelect.value);
      });
    }

    // Use shared validation for form submits and navigate explicitly for pages with a mapped next step.
    document.querySelectorAll('form').forEach((form) => {
      form.noValidate = true;
      form.addEventListener('submit', (event) => {
        saveVisibleControls();
        if (!validatePage()) {
          event.preventDefault();
          return;
        }
        const nextPage = nextPages[location.pathname.split('/').pop()];
        if (nextPage) {
          event.preventDefault();
          window.location.href = nextPage;
        }
      });
    });

    // Start buttons stay locked until consent is recorded on the full Terms page; then a new draft starts.
    document.addEventListener('click', (event) => {
      const startBooking = event.target.closest('.gateway .type-buttons a');
      if (startBooking) {
        if (!getTermsConsent() && !isDeveloperTestingMode()) {
          event.preventDefault();
          showConsentReminder('To start booking, open “View Full Terms & Conditions and Privacy Policy”, read them, and agree at the bottom of that page.');
          document.querySelector('.gateway .terms-link')?.focus();
          return;
        }
        clearAppointmentSession();
      }
    });

    // Route primary actions through demo payment, lookup, or shared validation as appropriate.
    document.addEventListener('click', (event) => {
      if (event.target.closest('.dob-confirm')) return;

      // Keep the merchant preview open when the user dismisses the reminder.
      const dismissReminder = event.target.closest('#payment-reminder-back');
      if (dismissReminder) {
        event.preventDefault();
        document.querySelector('#payment-reminder')?.close();
        return;
      }
      const action = event.target.closest('a.btn.primary, button.btn.primary');
      if (!action) return;
      // Handle the receipt and reminder actions before the shared booking validation path.
      if (action.id === 'merchant-complete') {
        event.preventDefault();
        completeMerchantPreview();
        return;
      }
      if (action.id === 'merchant-confirm') {
        event.preventDefault();
        document.querySelector('#payment-reminder')?.showModal();
        document.querySelector('#payment-reminder-accept')?.focus();
        return;
      }
      if (action.id === 'payment-reminder-accept') {
        event.preventDefault();
        document.querySelector('#payment-reminder')?.close();
        finishMerchantPreview();
        return;
      }
      // Persist the current draft before handing a validated action to lookup or checkout.
      saveVisibleControls();
      if (!validatePage()) {
        event.preventDefault();
      } else if (action.id === 'lookup-submit') {
        event.preventDefault();
        lookupAppointment();
      } else if (action.closest('.pay-summary')) {
        event.preventDefault();
        startMerchantCheckout();
      }
    });
  }

  // Keep the mobile Menu button vertically centred on the navy header bar, even when the
  // title wraps onto extra lines, by exposing the bar's height to CSS.
  const syncHeaderMenu = () => {
    document.querySelectorAll('header:has(> .mobile-menu) > .agency').forEach((bar) => {
      const header = bar.parentElement;
      const update = () => header.style.setProperty('--agency-block-size', `${bar.offsetHeight}px`);
      update();
      if ('ResizeObserver' in window) new ResizeObserver(update).observe(bar);
      else window.addEventListener('resize', update);
    });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', syncHeaderMenu, { once: true });
  else syncHeaderMenu();

  // Start once the markup is ready, including when the script loads after DOMContentLoaded.
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();
