/* Binah's Write — the room: views, the lamp, sound, focus mode, small helpers. */
(function () {
  'use strict';
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
  const reduced = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // inside the Android or Mac app: the user agent says so, and each gives the page a way to talk back
  const SHELL = (/BinahWrite \((Android|Mac)\)/.exec(navigator.userAgent) || [])[1] || '';
  if (SHELL) document.documentElement.classList.add('shell-' + SHELL.toLowerCase());
  function toShell(msg) {
    try {
      if (window.BinahShell && window.BinahShell.post) { window.BinahShell.post(JSON.stringify(msg)); return true; }
      if (window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.binah) { window.webkit.messageHandlers.binah.postMessage(msg); return true; }
    } catch (e) { /* no app around the page */ }
    return false;
  }

  // per-viewer conveniences only
  const store = {
    get(k, d) { try { const v = localStorage.getItem('write.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('write.' + k, JSON.stringify(v)); } catch (e) { /* no storage here */ } }
  };

  function mulberry(seed) {
    let a = seed >>> 0;
    return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  function token(name) { return getComputedStyle(document.documentElement).getPropertyValue(name).trim(); }
  function fmtClock(s) { const m = Math.floor(s / 60), r = s % 60; return m + ':' + (r < 10 ? '0' : '') + r; }

  let toastTimer = null;
  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, 2600);
  }

  /* ---------- the lamp: day desk / night desk ---------- */
  const themeListeners = [];
  function isDark() {
    const t = document.documentElement.getAttribute('data-theme');
    if (t) return t === 'dark';
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  }
  function paintLamp() {
    const b = $('#themeBtn'); if (!b) return;
    const dark = isDark();
    b.querySelector('use').setAttribute('href', dark ? '#i-sun' : '#i-moon');
    b.setAttribute('aria-label', dark ? 'Light' : 'Dark');
  }
  function setTheme(t) {
    document.documentElement.setAttribute('data-theme', t);
    store.set('theme', t); paintLamp(); themeListeners.forEach((f) => f());
  }
  /* ---------- the look: Desk, Paper or Flat ---------- */
  function look() { return 'flat'; }
  function setLook() {}
  function initLook() {}
  function initTheme() {
    const saved = store.get('theme', null);
    if (saved && !document.documentElement.getAttribute('data-theme')) document.documentElement.setAttribute('data-theme', saved);
    paintLamp();
    $('#themeBtn').addEventListener('click', () => setTheme(isDark() ? 'light' : 'dark'));
    if (window.matchMedia) window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { paintLamp(); themeListeners.forEach((f) => f()); });
    new MutationObserver(() => { paintLamp(); themeListeners.forEach((f) => f()); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  }

  /* ---------- sound, all of it made here ---------- */
  const Sound = {
    ctx: null, on: store.get('sound', true), scratch: null,
    ensure() {
      if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return this.ctx; }
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
      try { this.ctx = new AC(); } catch (e) { return null; }
      return this.ctx;
    },
    noiseBuffer(ctx) {
      const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; b0 = .99765 * b0 + w * .099; b1 = .963 * b1 + w * .2965; b2 = .57 * b2 + w * 1.0527; d[i] = (b0 + b1 + b2 + w * .1848) * .2; }
      return buf;
    },
    // the nib on paper: pink noise through a band-pass, louder the faster the pen moves
    nibStart(kind) {
      if (!this.on) return; const ctx = this.ensure(); if (!ctx) return;
      if (!this.scratch) {
        const src = ctx.createBufferSource(); src.buffer = this.noiseBuffer(ctx); src.loop = true;
        const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 0.9;
        const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 900;
        const g = ctx.createGain(); g.gain.value = 0;
        src.connect(hp); hp.connect(bp); bp.connect(g); g.connect(ctx.destination); src.start();
        this.scratch = { src, bp, g };
      }
      const f = { pencil: 5200, kulmus: 2600, fountain: 3400, ballpoint: 4200, brush: 1500, marker: 2000, hi: 1700 }[kind] || 3000;
      this.scratch.bp.frequency.setTargetAtTime(f, ctx.currentTime, 0.02);
    },
    nibSpeed(v, pressure) {
      if (!this.scratch || !this.on) return;
      const ctx = this.ctx, target = Math.min(0.12, v * 0.05) * (0.5 + (pressure || 0.5));
      this.scratch.g.gain.setTargetAtTime(target, ctx.currentTime, 0.03);
    },
    nibStop() { if (this.scratch) this.scratch.g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05); },
    chime() {
      if (!this.on) return; const ctx = this.ensure(); if (!ctx) return; const t = ctx.currentTime;
      [880, 1318.5, 1760].forEach((f, i) => {
        const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = f;
        g.gain.setValueAtTime(0, t + i * 0.09); g.gain.linearRampToValueAtTime(0.07, t + i * 0.09 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.09 + 1.6);
        o.connect(g); g.connect(ctx.destination); o.start(t + i * 0.09); o.stop(t + i * 0.09 + 1.7);
      });
    },
    thunk() {
      if (!this.on) return; const ctx = this.ensure(); if (!ctx) return; const t = ctx.currentTime;
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(52, t + 0.12);
      g.gain.setValueAtTime(0.32, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
      o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + 0.25);
      const n = ctx.createBufferSource(); n.buffer = this.noiseBuffer(ctx); const ng = ctx.createGain(), lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900;
      ng.gain.setValueAtTime(0.25, t); ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.08); n.connect(lp); lp.connect(ng); ng.connect(ctx.destination); n.start(t); n.stop(t + 0.1);
    },
    tick() {
      if (!this.on) return; const ctx = this.ensure(); if (!ctx) return; const t = ctx.currentTime;
      const n = ctx.createBufferSource(); n.buffer = this.noiseBuffer(ctx); const g = ctx.createGain(), bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2400; bp.Q.value = 3;
      g.gain.setValueAtTime(0.18, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05); n.connect(bp); bp.connect(g); g.connect(ctx.destination); n.start(t); n.stop(t + 0.06);
    },
    setOn(v) { this.on = v; store.set('sound', v); if (!v) this.nibStop(); }
  };

  /* ---------- a countdown that inks a line ---------- */
  function Timer(seconds, onTick, onEnd) {
    this.total = seconds; this.left = seconds; this.running = false; this.id = null;
    this.toggle = () => {
      if (this.running) { clearInterval(this.id); this.running = false; onTick(this); return; }
      if (this.left <= 0) this.left = this.total;
      this.running = true; onTick(this);
      this.id = setInterval(() => {
        this.left -= 1;
        if (this.left <= 0) { this.left = 0; clearInterval(this.id); this.running = false; onTick(this); onEnd && onEnd(this); return; }
        onTick(this);
      }, 1000);
    };
    this.reset = (s) => { clearInterval(this.id); this.running = false; this.total = s || this.total; this.left = this.total; onTick(this); };
    this.label = () => fmtClock(this.left);
  }

  /* ---------- views ---------- */
  const VIEWS = ['home', 'page', 'after', 'cut', 'case', 'cards', 'lines'];
  const ALIAS = { desk: 'home', shelf: 'home', library: 'home' };
  const enter = {}, leave = {};
  let current = null;
  function show(name, opts) {
    if (ALIAS[name]) { opts = Object.assign({ nav: name === 'shelf' ? 'shelf' : null }, opts || {}); name = ALIAS[name]; }
    if (VIEWS.indexOf(name) < 0) name = 'home';
    const swap = () => {
      if (current && leave[current]) leave[current]();
      VIEWS.forEach((v) => { const el = $('#v-' + v); if (el) el.hidden = v !== name; });
      current = name;
      toShell({ view: name });   // the apps give the page more room while it's being written on
      if (enter[name]) enter[name](opts || {});
      window.scrollTo(0, 0);
    };
    if (document.startViewTransition && !reduced() && current) document.startViewTransition(swap); else swap();
    const h = '#' + name;
    if (location.hash !== h) { try { history.replaceState(null, '', h); } catch (e) { /* the frame may refuse */ } }
  }
  function go(name, opts) { show(name, opts); }
  // the library's places and exercises (#pages, #ex/<id>, ...) are the library's own links (views.js)
  window.addEventListener('hashchange', () => { const n = location.hash.replace('#', ''); if (/^(desk|all|pages|revisit|shelf|ex\/|pen\/|keys\/)/.test(n)) return; if (n !== current) show(n); });
  document.addEventListener('click', (e) => {
    const g = e.target.closest('[data-go]'); if (g) { e.preventDefault(); go(g.getAttribute('data-go')); return; }
    const a = e.target.closest('a[href^="#"]');
    if (a) { const n = a.getAttribute('href').slice(1); if (VIEWS.indexOf(n) >= 0 || ALIAS[n]) { e.preventDefault(); go(n); } }
  });

  /* ---------- focus mode, as Moshe and Daf have it ---------- */
  const Focus = {
    on: false, timers: {},
    el() { return $('#v-page'); },
    toggle(v) {
      this.on = v == null ? !this.on : v;
      const el = this.el(); el.classList.toggle('is-focus', this.on);
      $('#focusBtn').setAttribute('aria-pressed', String(this.on));
      ['top', 'bottom', 'left', 'right'].forEach((s) => el.classList.remove('show-' + s));
      if (toShell({ fullscreen: this.on })) { /* the app makes the window whole */ }
      else if (this.on) {
        const d = document.documentElement;
        if (d.requestFullscreen && !document.fullscreenElement) d.requestFullscreen().catch(() => {});
      } else if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {});
      window.dispatchEvent(new Event('write:layout'));
    },
    reveal(side, ms) {
      if (!this.on) return;
      const el = this.el(); el.classList.add('show-' + side);
      clearTimeout(this.timers[side]);
      if (ms) this.timers[side] = setTimeout(() => el.classList.remove('show-' + side), ms);
    },
    hide(side) { clearTimeout(this.timers[side]); this.el().classList.remove('show-' + side); },
    // writing or typing sends them away
    quiet() { if (!this.on) return; ['top', 'bottom', 'left', 'right'].forEach((s) => this.hide(s)); }
  };
  function initFocus() {
    $('#focusBtn').addEventListener('click', () => Focus.toggle());
    document.addEventListener('keydown', (e) => {
      if (current !== 'page') return;
      if ((e.metaKey || e.ctrlKey) && e.key === '.') { e.preventDefault(); Focus.toggle(); }
      else if (e.key === 'Escape' && Focus.on) { Focus.toggle(false); }
    });
    const el = Focus.el();
    // the pointer (or a pen hovering) near an edge brings that edge back while it's there
    el.addEventListener('pointermove', (e) => {
      if (!Focus.on || e.buttons) return;
      const r = el.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      const near = { top: y < 70, bottom: y > r.height - 64, left: x < 40, right: x > r.width - 90 };
      Object.keys(near).forEach((s) => {
        const over = e.target.closest && e.target.closest(s === 'top' ? '.bar' : s === 'bottom' ? '.rules-rail' : s === 'right' ? '.pen-rail, .pop, .round-corner' : '.pcard');
        if (near[s] || over) Focus.reveal(s); else if (!Focus.timers[s + 'tap']) Focus.hide(s);
      });
    });
    $$('.edge', el).forEach((ed) => ed.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') Focus.reveal(ed.getAttribute('data-edge'), 3200); }));
    document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && Focus.on && current === 'page') { /* leaving full screen keeps focus mode, as in Moshe */ } });
  }

  // a finger tap on the page, in focus mode, brings the bars back for a few seconds
  function tapReveal() { Focus.reveal('top', 3200); Focus.reveal('bottom', 3200); }

  let wake = null;
  async function keepAwake(on) {
    if (toShell({ keepAwake: !!on })) return;
    try {
      if (on && 'wakeLock' in navigator && !wake) { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => { wake = null; }); }
      else if (!on && wake) { await wake.release(); wake = null; }
    } catch (e) { wake = null; }
  }

  window.KUL = { $, $$, store, look, setLook, SHELL, toShell, mulberry, token, fmtClock, toast, Sound, Timer, Focus, tapReveal, keepAwake, isDark, themeListeners, enter, leave, go, show, reduced, current: () => current };

  document.addEventListener('DOMContentLoaded', () => { initLook(); initTheme(); initFocus(); });
})();
