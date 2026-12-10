/* The Parijat Retreat · site behaviour. No dependencies. */
(() => {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const root = document.documentElement;
  const motionOK = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const smooth = motionOK ? 'smooth' : 'auto';

  /* ---------- Site data ---------- */
  let site = {};
  try { site = JSON.parse($('#site-data').textContent); } catch (e) { /* defaults below */ }
  const WHATSAPP = site.whatsapp || '917579201521';
  const EMAIL = site.email || 'theparijatretreat@gmail.com';
  const ROOMS = site.rooms || {
    standard: { name: 'Standard Room', price: 2500, guests: 4 },
    deluxe: { name: 'Deluxe Suite', price: 3000, guests: 5 }
  };
  const roomList = Object.values(ROOMS);
  const lowest = roomList.reduce((a, b) => (b.price < a.price ? b : a), roomList[0]);
  const largest = Math.max(...roomList.map(r => r.guests));

  const inr = n => '₹' + Math.round(n).toLocaleString('en-IN');
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

  /* ---------- Dates ---------- */
  const pad = n => String(n).padStart(2, '0');
  const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parse = s => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || '');
    return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
  };
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const today = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
  const nightsBetween = (a, b) => Math.round((b - a) / 864e5);
  const short = d => d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
  const long = d => d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

  function syncDates(form, changed) {
    const ci = form.elements.checkin, co = form.elements.checkout;
    if (!ci || !co) return;
    const t = today();
    ci.min = iso(t);
    let a = parse(ci.value);
    if (a && a < t) { a = t; ci.value = iso(t); }
    co.min = iso(addDays(a || t, 1));
    const b = parse(co.value);
    if (a && (!b || b <= a)) {
      if (b || changed === 'checkin') co.value = iso(addDays(a, 2));
    }
    if (!a && b && b <= t) co.value = '';
  }

  /* ---------- Year ---------- */
  $$('[data-year]').forEach(el => { el.textContent = new Date().getFullYear(); });

  /* ---------- Page visibility (pauses ambient motion) ---------- */
  document.addEventListener('visibilitychange', () => {
    root.classList.toggle('is-hidden', document.hidden);
  });

  /* ---------- Header ---------- */
  const header = $('[data-header]');
  if (header) {
    if (!$('.hero, .page-hero, .book-page')) header.classList.add('is-solid');
    let ticking = false;
    const onScroll = () => {
      header.classList.toggle('is-scrolled', window.scrollY > 24);
      ticking = false;
    };
    window.addEventListener('scroll', () => {
      if (!ticking) { ticking = true; requestAnimationFrame(onScroll); }
    }, { passive: true });
    onScroll();
  }

  /* ---------- Focus trap helper ---------- */
  const focusables = box => $$('a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select, textarea, [tabindex]:not([tabindex="-1"])', box)
    .filter(el => el.offsetParent !== null || el === document.activeElement);

  /* ---------- Mobile menu ---------- */
  const menu = $('[data-menu]');
  const menuToggle = $('[data-menu-toggle]');
  let menuReturn = null;

  function openMenu() {
    if (!menu) return;
    menuReturn = document.activeElement;
    menu.hidden = false;
    menu.classList.add('is-open');
    root.classList.add('no-scroll');
    menuToggle && menuToggle.setAttribute('aria-expanded', 'true');
    const closeBtn = $('[data-menu-close]', menu);
    closeBtn && closeBtn.focus();
  }
  function closeMenu(restore = true) {
    if (!menu || menu.hidden) return;
    menu.hidden = true;
    menu.classList.remove('is-open');
    root.classList.remove('no-scroll');
    menuToggle && menuToggle.setAttribute('aria-expanded', 'false');
    if (restore && menuReturn && menuReturn.focus) menuReturn.focus();
  }
  if (menu && menuToggle) {
    menuToggle.setAttribute('aria-expanded', 'false');
    menuToggle.setAttribute('aria-controls', menu.id || 'menu');
    menuToggle.addEventListener('click', openMenu);
    $$('[data-menu-close]', menu).forEach(b => b.addEventListener('click', () => closeMenu()));
    menu.addEventListener('click', e => {
      const a = e.target.closest('a[href]');
      if (a && !a.hasAttribute('data-book')) closeMenu(false);
    });
    menu.addEventListener('keydown', e => {
      if (e.key === 'Escape') { e.preventDefault(); closeMenu(); return; }
      if (e.key !== 'Tab') return;
      const f = focusables(menu);
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
    matchMedia('(min-width: 1080px)').addEventListener('change', e => { if (e.matches) closeMenu(false); });
  }

  /* ---------- Stay storage (dates and party only; never name or phone) ---------- */
  const STORE = 'parijat-stay';
  const KEYS = ['checkin', 'checkout', 'adults', 'children', 'rooms', 'room'];
  function loadStay() {
    try {
      const v = JSON.parse(sessionStorage.getItem(STORE) || '{}');
      const a = parse(v.checkin);
      if (a && a < today()) { delete v.checkin; delete v.checkout; }
      return v;
    } catch (e) { return {}; }
  }
  function saveStay(v) {
    try {
      const keep = {};
      KEYS.forEach(k => { if (v[k] != null && v[k] !== '') keep[k] = String(v[k]); });
      sessionStorage.setItem(STORE, JSON.stringify(Object.assign(loadStay(), keep)));
    } catch (e) { /* private mode */ }
  }

  /* ---------- Booking bar (home) ---------- */
  $$('[data-bookbar]').forEach(bar => {
    const stay = loadStay();
    ['checkin', 'checkout', 'adults', 'room'].forEach(k => {
      const el = bar.elements[k];
      if (el && stay[k] && (el.tagName !== 'SELECT' || $(`option[value="${stay[k]}"]`, el))) el.value = stay[k];
    });
    syncDates(bar);
    bar.addEventListener('change', e => {
      syncDates(bar, e.target.name);
      saveStay(readBar(bar));
    });
    bar.addEventListener('submit', e => {
      const v = readBar(bar);
      if (openBooking(v)) e.preventDefault();
    });
  });
  function readBar(bar) {
    const v = {};
    ['checkin', 'checkout', 'adults', 'room'].forEach(k => { const el = bar.elements[k]; if (el) v[k] = el.value; });
    return v;
  }

  /* ---------- Booking request form ---------- */
  function setupBookingForm(form) {
    const E = form.elements;
    const nightsEl = $('[data-nights]', form);
    const estimateEl = $('[data-estimate]', form);
    const detailEl = $('[data-estimate-detail]', form);
    const hintEl = $('[data-capacity-hint]', form);
    const errorEl = $('[data-form-error]', form);
    let lastSubmitter = null;

    const num = name => {
      const el = E[name];
      if (!el) return 0;
      const n = parseInt(el.value, 10);
      return Number.isFinite(n) ? n : parseInt(el.min || '0', 10);
    };
    const clamp = el => {
      const min = parseInt(el.min || '0', 10), max = parseInt(el.max || '99', 10);
      let n = parseInt(el.value, 10);
      if (!Number.isFinite(n)) n = min;
      el.value = Math.max(min, Math.min(max, n));
    };

    /* steppers */
    $$('.stepper', form).forEach(st => {
      const input = $('input', st);
      const btns = $$('[data-step]', st);
      const refresh = () => {
        const n = parseInt(input.value, 10);
        btns.forEach(b => {
          const step = +b.dataset.step;
          b.disabled = step < 0 ? n <= +input.min : n >= +input.max;
        });
      };
      btns.forEach(b => b.addEventListener('click', () => {
        input.value = (parseInt(input.value, 10) || 0) + (+b.dataset.step);
        clamp(input);
        refresh();
        input.dispatchEvent(new Event('change', { bubbles: true }));
      }));
      input.addEventListener('change', () => { clamp(input); refresh(); });
      input.addEventListener('input', refresh);
      st._refresh = refresh;
      refresh();
    });

    function room() { return (E.room && E.room.value) || 'any'; }

    function update() {
      const a = parse(E.checkin.value), b = parse(E.checkout.value);
      const nights = a && b && b > a ? nightsBetween(a, b) : 0;
      const rooms = Math.max(1, num('rooms'));
      const guests = num('adults') + num('children');
      const type = room();
      const r = ROOMS[type];

      if (nightsEl) nightsEl.textContent = nights
        ? `${plural(nights, 'night', 'nights')} · ${short(a)} → ${short(b)}`
        : '';

      if (estimateEl) {
        if (!nights) {
          estimateEl.textContent = '—';
          detailEl.textContent = a ? 'Choose your check-out date' : 'Choose your dates';
        } else if (r) {
          estimateEl.textContent = inr(r.price * nights * rooms);
          detailEl.textContent = `${plural(nights, 'night', 'nights')} × ${plural(rooms, 'room', 'rooms')} · ${r.name} from ${inr(r.price)} a night`;
        } else {
          estimateEl.textContent = 'from ' + inr(lowest.price * nights * rooms);
          detailEl.textContent = `${plural(nights, 'night', 'nights')} × ${plural(rooms, 'room', 'rooms')} at the ${lowest.name} rate`;
        }
      }

      if (hintEl) {
        const cap = r ? r.guests : largest;
        const need = Math.ceil(guests / cap);
        if (guests > 0 && need > rooms) {
          const what = r ? `a ${r.name} sleeps up to ${r.guests}` : `our largest room sleeps ${largest}`;
          hintEl.textContent = `${plural(guests, 'guest', 'guests')} usually need ${plural(need, 'room', 'rooms')} (${what}). Add a room above, or tell us in the note and the retreat will suggest the best arrangement.`;
          hintEl.hidden = false;
        } else {
          hintEl.hidden = true;
        }
      }
    }

    function values() {
      const v = {};
      KEYS.forEach(k => { if (E[k]) v[k] = E[k].value; });
      return v;
    }

    form._set = (v = {}) => {
      Object.keys(v).forEach(k => {
        if (!KEYS.includes(k) || v[k] == null || v[k] === '') return;
        const el = E[k];
        if (!el) return;
        if (k === 'room') {
          const opt = $(`input[name="room"][value="${CSS.escape(v[k])}"]`, form);
          if (opt) opt.checked = true;
        } else {
          el.value = v[k];
          if (el.type === 'number') clamp(el);
        }
      });
      syncDates(form, 'checkin');
      $$('.stepper', form).forEach(st => st._refresh && st._refresh());
      update();
    };

    form.addEventListener('change', e => {
      if (e.target.name === 'checkin' || e.target.name === 'checkout') syncDates(form, e.target.name);
      if (e.target.getAttribute('aria-invalid')) e.target.removeAttribute('aria-invalid');
      update();
      saveStay(values());
    });
    form.addEventListener('input', e => {
      if (e.target.getAttribute('aria-invalid') && e.target.value.trim()) e.target.removeAttribute('aria-invalid');
      if (e.target.type === 'number') update();
    });

    $$('button[type="submit"]', form).forEach(b => b.addEventListener('click', () => { lastSubmitter = b; }));

    function fail(msg, el) {
      errorEl.textContent = msg;
      errorEl.hidden = false;
      if (el) { el.setAttribute('aria-invalid', 'true'); el.focus(); }
    }

    form.addEventListener('submit', e => {
      e.preventDefault();
      errorEl.hidden = true;
      $$('[aria-invalid]', form).forEach(el => el.removeAttribute('aria-invalid'));
      const via = (e.submitter || lastSubmitter || {}).value || 'whatsapp';

      const a = parse(E.checkin.value), b = parse(E.checkout.value);
      if (!a) return fail('Please choose your check-in date.', E.checkin);
      if (a < today()) return fail('Check-in can’t be in the past. Please choose another date.', E.checkin);
      if (!b) return fail('Please choose your check-out date.', E.checkout);
      if (b <= a) return fail('Check-out needs to be at least one night after check-in.', E.checkout);
      const name = E.name.value.trim();
      if (!name) return fail('Please add your name so the retreat knows who to reply to.', E.name);

      const nights = nightsBetween(a, b);
      const adults = num('adults'), children = num('children'), rooms = Math.max(1, num('rooms'));
      const type = room();
      const r = ROOMS[type];
      const phone = E.phone ? E.phone.value.trim() : '';
      const note = E.note ? E.note.value.trim() : '';
      const est = r ? inr(r.price * nights * rooms) : 'from ' + inr(lowest.price * nights * rooms);
      const party = [plural(adults, 'adult', 'adults')];
      if (children) party.push(plural(children, 'child', 'children'));

      const lines = [
        'Namaste! I would like to request a stay at The Parijat Retreat, Mandal Valley.',
        '',
        `Check-in: ${long(a)}`,
        `Check-out: ${long(b)} (${plural(nights, 'night', 'nights')})`,
        `Room: ${r ? r.name : 'Any room (happy with your suggestion)'}${rooms > 1 ? ` × ${rooms}` : ''}`,
        `Guests: ${party.join(', ')}`,
        `Name: ${name}`
      ];
      if (phone) lines.push(`Phone: ${phone}`);
      if (note) lines.push(`Note: ${note}`);
      lines.push('', `Website estimate: ${est}. Please confirm availability and the final rate. Thank you!`);
      const msg = lines.join('\n');

      saveStay(values());

      if (via === 'email') {
        const subject = `Stay request: ${short(a)} to ${short(b)} · ${name}`;
        location.href = `mailto:${EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(msg)}`;
      } else {
        const url = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(msg)}`;
        const w = window.open(url, '_blank');
        if (w) { try { w.opener = null; } catch (err) { /* cross-origin */ } }
        else location.href = url;
      }
      showDone(form, via);
    });

    syncDates(form);
    update();
    return form;
  }

  function showDone(form, via) {
    hideDone(form);
    const done = document.createElement('div');
    done.className = 'bk__done';
    done.setAttribute('role', 'status');
    done.tabIndex = -1;
    const how = via === 'email'
      ? 'Your email app should now be open with the request written out. Press send there'
      : 'WhatsApp should now be open with your request written out. Press send there';
    done.innerHTML = `
      <svg class="flower" viewBox="0 0 60 60" aria-hidden="true"><use href="#parijat"/></svg>
      <h3>Your request is <em>on its way</em></h3>
      <p>${how}, and the retreat will reply personally to confirm availability and your final rate. No payment is taken now.</p>
      <p>Didn’t open? WhatsApp <a class="link-inline" href="https://wa.me/${WHATSAPP}">+91 75792 01521</a>, call <a class="link-inline" href="tel:+919412964381">+91 94129 64381</a> or email <a class="link-inline" href="mailto:${EMAIL}">${EMAIL}</a>.</p>
      <div class="bk__done-actions"><button type="button" class="btn btn--ghost" data-done-edit>Edit my request</button></div>`;
    form.hidden = true;
    form.after(done);
    done.focus({ preventScroll: true });
    $('[data-done-edit]', done).addEventListener('click', () => {
      hideDone(form);
      form.elements.checkin.focus();
    });
  }
  function hideDone(form) {
    const next = form.nextElementSibling;
    if (next && next.classList.contains('bk__done')) next.remove();
    form.hidden = false;
  }

  const bookingForms = $$('[data-booking-form]').map(setupBookingForm);

  /* ---------- Opening the booking request ---------- */
  const dialog = $('[data-book-dialog]');
  const dialogForm = dialog ? $('[data-booking-form]', dialog) : null;
  const pageCard = $('#request');
  const pageForm = pageCard ? $('[data-booking-form]', pageCard) : null;

  function openBooking(v = {}) {
    closeMenu(false);
    const merged = Object.assign(loadStay(), v);
    if (pageForm) {
      hideDone(pageForm);
      pageForm._set(merged);
      pageCard.scrollIntoView({ behavior: smooth, block: 'start' });
      setTimeout(() => {
        const first = !pageForm.elements.checkin.value ? pageForm.elements.checkin : pageForm.elements.name;
        first && first.focus({ preventScroll: true });
      }, motionOK ? 450 : 0);
      return true;
    }
    if (dialog && dialogForm && typeof dialog.showModal === 'function') {
      hideDone(dialogForm);
      dialogForm._set(merged);
      if (!dialog.open) dialog.showModal();
      root.classList.add('no-scroll');
      const panel = $('.book-dialog__panel', dialog);
      if (panel) panel.scrollTop = 0;
      return true;
    }
    return false;
  }

  document.addEventListener('click', e => {
    const t = e.target.closest('[data-book]');
    if (!t || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const room = t.getAttribute('data-book');
    if (openBooking(room ? { room } : {})) e.preventDefault();
  });

  if (dialog) {
    $$('[data-dialog-close]', dialog).forEach(b => b.addEventListener('click', () => dialog.close()));
    let downOnBackdrop = false;
    dialog.addEventListener('pointerdown', e => { downOnBackdrop = e.target === dialog; });
    dialog.addEventListener('click', e => {
      if (e.target === dialog && downOnBackdrop) dialog.close();
      downOnBackdrop = false;
    });
    dialog.addEventListener('close', () => {
      root.classList.remove('no-scroll');
      if (dialogForm) setTimeout(() => hideDone(dialogForm), 300);
    });
  }

  /* /book/: prefill from the URL, else from this visit */
  if (pageForm) {
    const params = new URLSearchParams(location.search);
    const fromUrl = {};
    KEYS.forEach(k => { if (params.get(k)) fromUrl[k] = params.get(k); });
    pageForm._set(Object.assign(loadStay(), fromUrl));
  } else if (dialogForm) {
    dialogForm._set(loadStay());
  }

  /* ---------- Phone action bar: step aside while a booking form is on screen ---------- */
  const actionBar = $('.action-bar');
  const forms = $$('.bookbar, .book-page__card');
  if (actionBar && forms.length && 'IntersectionObserver' in window) {
    const inView = new Set();
    const aio = new IntersectionObserver(entries => {
      entries.forEach(en => (en.isIntersecting ? inView.add(en.target) : inView.delete(en.target)));
      actionBar.classList.toggle('is-tucked', inView.size > 0);
    }, { rootMargin: '0px 0px -12% 0px' });
    forms.forEach(f => aio.observe(f));
  }

  /* ---------- Altitude chart: fade whichever edge still has more mountains ---------- */
  $$('.elevation__scroll').forEach(sc => {
    const edges = () => {
      const max = sc.scrollWidth - sc.clientWidth;
      sc.classList.toggle('can-left', sc.scrollLeft > 4);
      sc.classList.toggle('can-right', max - sc.scrollLeft > 4);
    };
    sc.addEventListener('scroll', edges, { passive: true });
    window.addEventListener('resize', edges);
    edges();
  });

  /* ---------- Room photo carousels ---------- */
  $$('[data-slides]').forEach(sl => {
    const track = $('[data-slides-track]', sl);
    if (!track) return;
    const items = $$('.slides__item', track);
    const prev = $('[data-slides-prev]', sl);
    const next = $('[data-slides-next]', sl);
    const dots = $$('.slides__dot', sl);
    const holder = sl.closest('.room-detail__gallery') || sl.parentElement;
    const thumbs = $$('[data-gal-thumb]', holder);
    let current = -1;

    const go = i => {
      i = Math.max(0, Math.min(items.length - 1, i));
      const img = $('img', items[i]);
      if (img) img.loading = 'eager';
      track.scrollTo({ left: i * track.clientWidth, behavior: smooth });
    };
    const mark = i => {
      if (i === current) return;
      current = i;
      dots.forEach((d, k) => { d.classList.toggle('is-active', k === i); d.setAttribute('aria-current', k === i ? 'true' : 'false'); });
      thumbs.forEach((t, k) => { t.classList.toggle('is-active', k === i); t.setAttribute('aria-current', k === i ? 'true' : 'false'); });
      if (prev) prev.disabled = i === 0;
      if (next) next.disabled = i === items.length - 1;
      const ahead = items[i + 1] && $('img', items[i + 1]);
      if (ahead) ahead.loading = 'eager';
    };
    let raf = 0;
    track.addEventListener('scroll', () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => mark(Math.round(track.scrollLeft / Math.max(1, track.clientWidth))));
    }, { passive: true });
    prev && prev.addEventListener('click', () => go(current - 1));
    next && next.addEventListener('click', () => go(current + 1));
    dots.forEach((d, k) => d.addEventListener('click', () => go(k)));
    thumbs.forEach(t => t.addEventListener('click', () => go(+t.dataset.galThumb)));
    track.addEventListener('keydown', e => {
      if (e.key === 'ArrowRight') { e.preventDefault(); go(current + 1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); go(current - 1); }
    });
    mark(0);
  });

  /* ---------- "A day in the valley" rail ---------- */
  $$('[data-rail]').forEach(rail => {
    const scope = rail.closest('section') || document;
    const prev = $('[data-rail-prev]', scope);
    const next = $('[data-rail-next]', scope);
    const step = () => {
      const card = $('li', rail);
      const gap = parseFloat(getComputedStyle(rail).columnGap) || 24;
      return card ? card.getBoundingClientRect().width + gap : rail.clientWidth * 0.8;
    };
    const refresh = () => {
      if (prev) prev.disabled = rail.scrollLeft < 4;
      if (next) next.disabled = rail.scrollLeft + rail.clientWidth >= rail.scrollWidth - 4;
    };
    prev && prev.addEventListener('click', () => rail.scrollBy({ left: -step(), behavior: smooth }));
    next && next.addEventListener('click', () => rail.scrollBy({ left: step(), behavior: smooth }));
    rail.addEventListener('scroll', () => requestAnimationFrame(refresh), { passive: true });
    window.addEventListener('resize', refresh);
    refresh();
  });

  /* ---------- Gallery lightbox ---------- */
  const lb = $('[data-lightbox-dialog]');
  if (lb && typeof lb.showModal === 'function') {
    let photos = [];
    try { photos = JSON.parse($('#gallery-data').textContent); } catch (e) { /* none */ }
    const img = $('[data-lightbox-img]', lb);
    const cap = $('[data-lightbox-cap]', lb);
    let at = 0;
    const show = n => {
      if (!photos.length) return;
      at = (n + photos.length) % photos.length;
      img.src = photos[at].src;
      img.alt = photos[at].cap;
      cap.textContent = `${photos[at].cap} · ${at + 1} of ${photos.length}`;
      const pre = new Image();
      pre.src = photos[(at + 1) % photos.length].src;
    };
    $$('[data-lightbox]').forEach(b => b.addEventListener('click', () => {
      show(+b.dataset.lightbox);
      lb.showModal();
      root.classList.add('no-scroll');
    }));
    $('[data-lightbox-prev]', lb).addEventListener('click', () => show(at - 1));
    $('[data-lightbox-next]', lb).addEventListener('click', () => show(at + 1));
    $('[data-lightbox-close]', lb).addEventListener('click', () => lb.close());
    lb.addEventListener('keydown', e => {
      if (e.key === 'ArrowRight') { e.preventDefault(); show(at + 1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); show(at - 1); }
    });
    lb.addEventListener('click', e => {
      if (e.target === lb || e.target.tagName === 'FIGURE') lb.close();
    });
    let x0 = null;
    lb.addEventListener('pointerdown', e => { x0 = e.clientX; });
    lb.addEventListener('pointerup', e => {
      if (x0 == null) return;
      const dx = e.clientX - x0;
      x0 = null;
      if (Math.abs(dx) > 50) show(at + (dx < 0 ? 1 : -1));
    });
    lb.addEventListener('close', () => root.classList.remove('no-scroll'));
  }

  /* ---------- Reveal on scroll ---------- */
  const reveals = $$('[data-reveal]');
  if (reveals.length && 'IntersectionObserver' in window && motionOK) {
    // a gentle stagger among siblings
    const groups = new Map();
    reveals.forEach(el => {
      const p = el.parentElement;
      const k = groups.get(p) || 0;
      groups.set(p, k + 1);
      if (k) el.style.setProperty('--rd', `${Math.min(k, 5) * 0.09}s`);
    });
    // anything already on screen stays put, so nothing flashes
    const vh = window.innerHeight;
    reveals.forEach(el => {
      const r = el.getBoundingClientRect();
      if (r.top < vh * 0.9 && r.bottom > 0) el.classList.add('is-in');
    });
    root.classList.add('reveal-ready');
    const io = new IntersectionObserver(entries => {
      entries.forEach(en => {
        if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.01 });
    reveals.forEach(el => { if (!el.classList.contains('is-in')) io.observe(el); });
  } else {
    reveals.forEach(el => el.classList.add('is-in'));
  }

  /* ---------- Falling parijat blossoms ---------- */
  if (motionOK) {
    const boxes = $$('[data-petals]');
    const setFall = box => box.style.setProperty('--fall', `${box.offsetHeight + 80}px`);
    boxes.forEach(box => {
      const n = Math.max(1, parseInt(box.dataset.petals, 10) || 6);
      const frag = document.createDocumentFragment();
      for (let k = 0; k < n; k++) {
        const p = document.createElement('span');
        const size = 12 + Math.random() * 16;
        const dur = 16 + Math.random() * 16;
        p.className = size < 16 ? 'petal is-far' : 'petal';
        p.style.cssText = [
          `--x:${(((k + Math.random()) / n) * 100).toFixed(1)}%`,
          `--s:${size.toFixed(1)}px`,
          `--d:${dur.toFixed(1)}s`,
          `--delay:${(-Math.random() * dur).toFixed(1)}s`,
          `--drift:${Math.round((Math.random() - 0.5) * 160)}px`,
          `--rot:${(Math.random() < 0.5 ? -1 : 1) * Math.round(180 + Math.random() * 360)}deg`,
          `--sway:${(2.6 + Math.random() * 2.4).toFixed(1)}s`
        ].join(';');
        p.innerHTML = '<svg viewBox="0 0 60 60" aria-hidden="true"><use href="#parijat"/></svg>';
        frag.appendChild(p);
      }
      box.appendChild(frag);
      setFall(box);
    });
    let rt = 0;
    window.addEventListener('resize', () => {
      clearTimeout(rt);
      rt = setTimeout(() => boxes.forEach(setFall), 200);
    });
    if ('IntersectionObserver' in window) {
      const pio = new IntersectionObserver(entries => {
        entries.forEach(en => en.target.classList.toggle('is-paused', !en.isIntersecting));
      });
      boxes.forEach(b => pio.observe(b));
    }
  }

  // expose for debugging in the console
  window.__parijat = { openBooking, forms: bookingForms };
})();
