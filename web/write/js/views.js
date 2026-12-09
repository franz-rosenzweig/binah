/* Binah's Write — the library (books, exercises, an exercise with its book text),
   the page's frame, the pages you wrote, and the drills. */
(function () {
  'use strict';
  const K = window.KUL, D = window.KUL_DATA, R = window.KUL_RULES, Ink = window.KUL_INK, Type = window.KUL_TYPE;
  const $ = K.$, $$ = K.$$;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const book = (id) => D.BOOKS.find((b) => b.id === id);
  const phone = window.matchMedia('(max-width: 760px)');
  const narrow = window.matchMedia('(max-width: 1180px)');

  /* ================= the corpus ================= */
  const C = { full: false, ex: [], byId: new Map(), byBook: new Map() };
  function setCorpus(list, full) {
    C.full = full; C.ex = list; C.byId = new Map(); C.byBook = new Map();
    list.forEach((e) => { C.byId.set(e.id, e); if (!C.byBook.has(e.book)) C.byBook.set(e.book, []); C.byBook.get(e.book).push(e); });
  }
  async function loadCorpus() {
    try {
      const r = await fetch('/api/write/corpus');
      if (r.ok) { const d = await r.json(); setCorpus(d.exercises || [], true); return; }
    } catch (e) { /* offline */ }
    setCorpus([], true); K.toast('The library didn’t load');
  }
  const api = {
    // signed out somewhere else (or the year ran out): back to the sign-in page
    // signed out: Binah's sign-in, then back here
    gone: (r) => { if (r.status === 401) { try { sessionStorage.setItem('binah.next', location.pathname + location.hash); } catch (e) { /* fine */ } location.href = '/'; } return r; },
    get: (u) => fetch(u).then((r) => api.gone(r)).then((r) => (r.ok ? r.json() : Promise.reject(r.status))),
    send: (method, u, body) => fetch(u, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then((r) => api.gone(r)).then((r) => (r.ok ? r.json() : r.json().catch(() => ({})).then((j) => Promise.reject(j.detail || j.error || r.status))))
  };
  const short = (s, n) => { const w = (s || '').split(/\s+/); return w.length <= n ? s : w.slice(0, n).join(' ') + '…'; };
  function titleOf(e) { return e.title || short(e.prompt[0] || '', 12); }
  function numOf(e) { return e.book === 'clark' ? e.n : e.n; }
  function subOf(e) {
    if (e.book === 'kinder') return e.chapter;
    if (e.book === 'clark') return e.before[0] || '';
    if (e.book === 'pillow') return (e.material[0] || '');
    return e.prompt[0] || e.chapter || '';
  }
  // the surname, particle and all: Le Guin, not Guin
  function surname(a) { if (a.includes('&')) return a; const w = a.split(' '); const i = w.findIndex((x, k) => k > 0 && k < w.length - 1 && /^(le|la|de|du|da|di|van|von|der)$/i.test(x)); return w.slice(i > 0 ? i : -1).join(' '); }
  function hueOf(p) { const e = C.byId.get(p.ex); return e ? book(e.book).hue : 'var(--accent)'; }
  function nextOf(e) { const list = C.byBook.get(e.book) || []; const i = list.indexOf(e); return i >= 0 ? list[i + 1] : null; }

  /* ================= pages you wrote (this device) ================= */
  const Pages = {
    list: [],
    async load() { try { this.list = await api.get('/api/write/pages'); } catch (e) { /* keep what we had */ } return this.list; },
    all() { return this.list; },
    of(exId) { return this.list.filter((p) => p.ex === exId); },
    get(path) { return this.list.find((p) => p.path === path); },
    due() { const t = today(); return this.list.filter((p) => p.revisit && p.revisit <= t); },
    put(p) { const i = this.list.findIndex((x) => x.path === p.path); if (i >= 0) this.list[i] = p; else this.list.unshift(p); }
  };
  const media = (rel) => '/api/write/media?path=' + encodeURIComponent(rel);

  /* ================= the library ================= */
  const S = { nav: 'today', sel: null, q: '', tab: 'before' };
  const split = () => $('#split');
  function level(l) { split().setAttribute('data-level', l); }
  function navTo(nav) {
    S.nav = nav; S.q = ''; $('#search').value = '';
    split().classList.toggle('shelf', nav === 'shelf');
    $('#shelfpane').hidden = nav !== 'shelf';
    split().classList.remove('side-open');
    paintSidebar(); paintList();
    if (nav === 'shelf') { level('list'); return; }
    if (phone.matches) level('list');
    else if (!S.sel || !visible().some((e) => e.id === S.sel)) { const first = visible()[0]; if (first && nav !== 'pages' && nav !== 'revisit') select(first.id, true); else if (nav === 'pages' || nav === 'revisit') { const p = (nav === 'pages' ? Pages.all() : Pages.due())[0]; if (p) showPage(p.path); else $('#detail').innerHTML = ''; } }
  }
  function paintSidebar() {
    $('#cAll').textContent = C.ex.length.toLocaleString();
    const n = Pages.all().length; $('#cPages').textContent = n ? n : '';
    const due = Pages.due().length; $('#cRevisit').textContent = due ? due : '';
    $$('.sb-item[data-nav]').forEach((b) => b.setAttribute('aria-current', String(b.getAttribute('data-nav') === S.nav)));
    const have = $('#sbBooks'), draft = $('#sbDraft');
    if (!have.childElementCount) {
      D.BOOKS.forEach((b) => {
        const list = C.byBook.get(b.id);
        const item = el('button', 'sb-item'); item.type = 'button'; item.setAttribute('data-nav', 'book:' + b.id);
        const sp = el('i', 'sb-spine'); sp.style.setProperty('--h', b.hue); item.appendChild(sp);
        item.appendChild(el('span', null, b.title));
        if (list) item.appendChild(el('em', null, list.length.toLocaleString()));
        (list ? have : draft).appendChild(item);
      });
    }
    $$('#sbBooks .sb-item, #sbDraft .sb-item').forEach((b) => b.setAttribute('aria-current', String(b.getAttribute('data-nav') === S.nav)));
  }
  function visible() {
    let list;
    if (S.nav === 'today') {
      const t = todayPlan();
      list = [t.page, t.warm, t.revise].concat(t.next).map((id) => C.byId.get(id)).filter(Boolean);
    } else if (S.nav === 'all') list = C.ex;
    else if (S.nav.startsWith('book:')) list = C.byBook.get(S.nav.slice(5)) || [];
    else list = [];
    if (S.q) { const q = S.q.toLowerCase(); list = list.filter((e) => (titleOf(e) + ' ' + e.prompt.join(' ') + ' ' + e.chapter).toLowerCase().includes(q)); }
    return list;
  }
  function row(e, opts) {
    const b = el('button', 'row'); b.type = 'button'; b.setAttribute('role', 'option'); b.setAttribute('data-id', e.id);
    b.setAttribute('aria-selected', String(S.sel === e.id));
    if (opts && opts.dot) { const d = el('i', 'dot'); d.style.setProperty('--h', book(e.book).hue); b.appendChild(d); }
    else b.appendChild(el('span', 'num', numOf(e)));
    const tx = el('div');
    tx.appendChild(el('b', null, titleOf(e)));
    const sub = opts && opts.dot ? book(e.book).title + (e.chapter ? ' · ' + e.chapter : '') : subOf(e);
    if (sub && sub !== titleOf(e)) tx.appendChild(el('span', null, sub));
    b.appendChild(tx);
    if (Pages.of(e.id).length) { const ck = el('i', 'done'); ck.innerHTML = '<svg width="16" height="16" aria-hidden="true"><use href="#i-check"/></svg>'; b.appendChild(ck); }
    return b;
  }
  // Today: a page from a different book each day (the first exercise in it I haven't written), a warm-up from
  // the lists or the prompts, a page that's due back, and what's next in the other books
  function todayPlan() {
    const d = new Date(), day = Math.floor((d.getTime() - d.getTimezoneOffset() * 6e4) / 864e5);
    const main = D.BOOKS.filter((b) => b.group === 'ex' && b.id !== 'kinder' && C.byBook.get(b.id));
    const nextIn = (b) => C.byBook.get(b.id).find((e) => !Pages.of(e.id).length);
    const firsts = main.map((_, i) => nextIn(main[(day + i) % main.length])).filter(Boolean);
    // once a page has been written today, that's today's page (as on Binah's Today, binah/write.py)
    const t0 = today(), mainIds = new Set(main.map((b) => b.id));
    const written = Pages.all().find((p) => p.date === t0 && C.byId.get(p.ex) && mainIds.has(C.byId.get(p.ex).book));
    const warmList = C.byBook.get(day % 2 ? 'pillow' : 'kinder') || C.byBook.get('kinder') || [];
    const warm = warmList.length ? warmList[day % warmList.length] : null;
    const due = Pages.due()[0];
    return { date: d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }), he: hebrewDate(d),
      page: written ? written.ex : firsts[0] && firsts[0].id, warm: warm && warm.id, revise: due && due.ex,
      next: (written ? firsts : firsts.slice(1)).slice(0, 3).map((e) => e.id) };
  }
  // the day of the Hebrew month in letters, י״ד בחשוון
  function hebrewDate(d) {
    try {
      const parts = new Intl.DateTimeFormat('he-u-ca-hebrew', { day: 'numeric', month: 'long' }).formatToParts(d);
      const n = +parts.find((x) => x.type === 'day').value, month = parts.find((x) => x.type === 'month').value;
      const L = n === 15 ? 'טו' : n === 16 ? 'טז' : ['', 'י', 'כ', 'ל'][Math.floor(n / 10)] + ['', 'א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ז', 'ח', 'ט'][n % 10];
      return (L.length > 1 ? L.slice(0, -1) + '״' + L.slice(-1) : L + '׳') + ' ב' + month;
    } catch (e) { return ''; }
  }
  function paintList() {
    const rows = $('#rows'); rows.innerHTML = '';
    const head = $('#lcTitle'), sub = $('#lcSub');
    if (S.nav === 'today') {
      const t = todayPlan();
      head.textContent = 'Desk'; sub.textContent = t.date + (t.he ? ' · ' + t.he : '');
      const groups = [['Today’s Page', [t.page]], ['Warm-up', [t.warm]], ['Revise', [t.revise]], ['Up Next', t.next]];
      groups.forEach(([g, ids]) => {
        const es = ids.map((id) => C.byId.get(id)).filter(Boolean).filter((e) => !S.q || (titleOf(e) + e.prompt.join(' ')).toLowerCase().includes(S.q.toLowerCase()));
        if (!es.length) return;
        rows.appendChild(el('div', 'group-h', g));
        es.forEach((e) => rows.appendChild(row(e, { dot: true })));
      });
      return;
    }
    if (S.nav === 'pages' || S.nav === 'revisit') {
      const rv = S.nav === 'revisit';
      head.textContent = rv ? 'Revisit' : 'My Pages'; const ps = rv ? Pages.due() : Pages.all(); sub.textContent = ps.length ? ps.length + (ps.length === 1 ? ' page' : ' pages') : '';
      if (!ps.length) { rows.appendChild(el('p', 'rows-empty', rv ? 'Nothing to revisit' : 'No pages yet')); return; }
      ps.filter((p) => !S.q || (p.title + ' ' + p.book).toLowerCase().includes(S.q.toLowerCase())).forEach((p) => {
        const b = el('button', 'row'); b.type = 'button'; b.setAttribute('data-page', p.path); b.setAttribute('aria-selected', String(S.selPage === p.path));
        const d = el('i', 'dot'); d.style.setProperty('--h', hueOf(p)); b.appendChild(d);
        const tx = el('div'); tx.appendChild(el('b', null, p.title)); tx.appendChild(el('span', null, p.date + ' · ' + (p.mode === 'pen' ? 'by hand' : p.words + ' words'))); b.appendChild(tx);
        rows.appendChild(b);
      });
      return;
    }
    if (S.nav === 'shelf') { head.textContent = 'Shelf'; sub.textContent = ''; return; }
    let list = visible();
    if (S.nav === 'all') { head.textContent = 'All Exercises'; sub.textContent = C.ex.length.toLocaleString() + ' from ' + C.byBook.size + ' books'; }
    else {
      const b = book(S.nav.slice(5)); head.textContent = b.title;
      const n = (C.byBook.get(b.id) || []).length; sub.textContent = b.author + (n ? ' · ' + n.toLocaleString() : '');
      if (!n) { rows.appendChild(el('p', 'rows-empty', 'No drills yet')); const mk = el('button', 'btn btn-tint btn-sm', 'Make Drills'); mk.type = 'button'; mk.addEventListener('click', () => K.toast('Drafting tonight')); const w = el('div', 'rows-empty'); w.appendChild(mk); rows.appendChild(w); return; }
      if (b.id === 'kinder') { const sh = el('button', 'btn btn-tint btn-sm', 'Shuffle'); sh.type = 'button'; sh.style.margin = '0 0 8px 10px'; sh.addEventListener('click', () => { const l = visible(); const e = l[Math.floor(Math.random() * l.length)]; if (e) { select(e.id); const r = $('.row[data-id="' + e.id + '"]'); if (r) r.scrollIntoView({ block: 'center' }); } }); rows.appendChild(sh); }
    }
    let lastGroup = null;
    const frag = document.createDocumentFragment();
    list.forEach((e) => {
      const g = S.nav === 'all' ? book(e.book).title : (e.chapter || '');
      if (g && g !== lastGroup) { frag.appendChild(el('div', 'group-h', g)); lastGroup = g; }
      frag.appendChild(row(e));
    });
    rows.appendChild(frag);
    if (!list.length) rows.appendChild(el('p', 'rows-empty', 'Nothing found'));
  }
  function select(id, quiet) {
    S.sel = id; S.selPage = null; S.tab = 'before';
    $$('#rows .row').forEach((r) => r.setAttribute('aria-selected', String(r.getAttribute('data-id') === id)));
    paintDetail();
    if (phone.matches && !quiet) level('detail');
    $('#detail').scrollTop = 0;
  }

  // the book's small capitals at the start of a chapter come through as capitals; set them small again
  function paras(box, list, cls) {
    list.forEach((t) => {
      const p = el('p', cls || null); const m = /^([A-Z][A-Z’'\-,.;:\u2014 ]{6,}?)(?=\s+[a-z])/.exec(t);
      if (m) { p.appendChild(el('span', 'sc', m[1])); p.appendChild(document.createTextNode(t.slice(m[1].length))); } else p.textContent = t;
      box.appendChild(p);
    });
  }
  function paintDetail() {
    const e = C.byId.get(S.sel); const box = $('#detail'); box.innerHTML = '';
    if (!e) return;
    const b = book(e.book);
    const art = el('article', 'ex');
    const back = el('button', 'dt-back'); back.type = 'button'; back.innerHTML = '<svg width="20" height="20" aria-hidden="true"><use href="#i-back"/></svg>'; back.appendChild(document.createTextNode($('#lcTitle').textContent)); back.addEventListener('click', () => level('list')); art.appendChild(back);
    const meta = el('div', 'ex-meta'); const sp = el('i'); sp.style.setProperty('--h', b.hue); meta.appendChild(sp);
    meta.appendChild(document.createTextNode(b.title + (e.chapter && e.book !== 'pillow' ? ' · ' + e.chapter : '') + (e.book === 'leguin' ? ' · Exercise ' + e.n : e.book === 'clark' ? ' · Tool ' + e.n : e.book === 'kinder' ? ' · No. ' + e.n : '')));
    art.appendChild(meta);
    art.appendChild(el('h2', 'ex-title', e.book === 'kinder' ? 'Prompt ' + e.n : titleOf(e)));
    const pr = el('div', 'ex-prompt'); paras(pr, e.prompt.length ? e.prompt : [titleOf(e)]); art.appendChild(pr);
    const rules = D.RULES[e.id];
    if (rules) {
      const ch = el('div', 'chips');
      const add = (t) => ch.appendChild(el('span', 'chip', t));
      if (rules.min != null) add(rules.min === rules.max ? rules.min + ' words' : rules.min + '–' + rules.max + ' words');
      if (rules.adj) add('No adjectives'); if (rules.adv) add('No adverbs'); if (rules.dialogue) add('No dialogue');
      if (rules.punct) add('No punctuation'); if (rules.maxSentence) add('Sentences of ' + rules.maxSentence + ' words or fewer');
      art.appendChild(ch);
    }
    const act = el('div', 'ex-actions');
    const pen = el('button', 'btn btn-fill'); pen.type = 'button'; pen.innerHTML = '<svg width="18" height="18" aria-hidden="true"><use href="#i-pen"/></svg>Pen'; pen.addEventListener('click', () => startPage(e.id, 'pen'));
    const keys = el('button', 'btn btn-tint'); keys.type = 'button'; keys.innerHTML = '<svg width="18" height="18" aria-hidden="true"><use href="#i-keys"/></svg>Keys'; keys.addEventListener('click', () => startPage(e.id, 'keys'));
    act.appendChild(pen); act.appendChild(keys);
    if (e.drill) { const dr = el('button', 'btn btn-tint'); dr.type = 'button'; dr.innerHTML = '<svg width="18" height="18" aria-hidden="true"><use href="#i-drill"/></svg>' + D.DRILLS[e.drill]; dr.addEventListener('click', () => K.go(e.drill)); act.appendChild(dr); }
    art.appendChild(act);
    // the book around it
    const tabs = el('div', 'tabs'); tabs.setAttribute('role', 'tablist');
    const mine = Pages.of(e.id);
    const T = [['before', 'Before', e.words_before ? e.words_before.toLocaleString() : (e.before.length ? '' : null)], ['text', e.book === 'pillow' ? 'Her List' : 'Text', e.material.length ? '' : null], ['after', 'After', e.after.length ? '' : null], ['pages', 'My Pages', mine.length ? String(mine.length) : '']]
      .filter((t) => t[2] !== null);
    if (!T.some((t) => t[0] === S.tab)) S.tab = T[0][0];
    T.forEach(([k, label, n]) => {
      const tb = el('button'); tb.type = 'button'; tb.setAttribute('role', 'tab'); tb.setAttribute('aria-selected', String(S.tab === k)); tb.textContent = label;
      if (n) tb.appendChild(el('em', null, n));
      tb.addEventListener('click', () => { S.tab = k; paintDetail(); });
      tabs.appendChild(tb);
    });
    art.appendChild(tabs);
    const tx = el('div', 'ex-text');
    if (S.tab === 'before') paras(tx, e.before);
    else if (S.tab === 'text') paras(tx, e.material);
    else if (S.tab === 'after') paras(tx, e.after);
    else {
      if (!mine.length) tx.appendChild(el('p', 'muted', 'No pages yet'));
      mine.forEach((p) => { const r = el('button', 'row'); r.type = 'button'; const d = el('i', 'dot'); d.style.setProperty('--h', b.hue); r.appendChild(d); const t = el('div'); t.appendChild(el('b', null, p.date)); t.appendChild(el('span', null, p.mode === 'pen' ? 'by hand' : p.words + ' words')); r.appendChild(t); r.addEventListener('click', () => openAfter(p.path)); tx.appendChild(r); });
    }
    art.appendChild(tx);
    box.appendChild(art);
  }
  async function showPage(path) {
    const p = Pages.get(path); if (!p) return;
    S.selPage = path; S.sel = null;
    $$('#rows .row').forEach((r) => r.setAttribute('aria-selected', String(r.getAttribute('data-page') === path)));
    const box = $('#detail'); box.innerHTML = '';
    const art = el('article', 'ex');
    const back = el('button', 'dt-back'); back.type = 'button'; back.innerHTML = '<svg width="20" height="20" aria-hidden="true"><use href="#i-back"/></svg>My Pages'; back.addEventListener('click', () => level('list')); art.appendChild(back);
    const meta = el('div', 'ex-meta'); const sp = el('i'); sp.style.setProperty('--h', hueOf(p)); meta.appendChild(sp); meta.appendChild(document.createTextNode(p.book + ' · ' + p.date + ' · ' + (p.mode === 'pen' ? 'by hand' : p.words + ' words'))); art.appendChild(meta);
    art.appendChild(el('h2', 'ex-title', p.title));
    const act = el('div', 'ex-actions');
    const open = el('button', 'btn btn-fill', 'Open'); open.type = 'button'; open.addEventListener('click', () => openAfter(p.path));
    const ex = el('button', 'btn btn-tint', 'Exercise'); ex.type = 'button'; ex.addEventListener('click', () => { const e = C.byId.get(p.ex); if (e) { navTo('book:' + e.book); select(p.ex); } });
    act.appendChild(open); act.appendChild(ex); art.appendChild(act);
    const tx = el('div', 'ex-text');
    if (p.svg) { const im = el('img', 'page-thumb'); im.src = media(p.svg); im.alt = 'Handwritten page'; tx.appendChild(im); }
    art.appendChild(tx); box.appendChild(art);
    if (p.mode === 'keys') { try { const full = await api.get('/api/write/page?path=' + encodeURIComponent(p.path)); if (S.selPage === path) tx.appendChild(el('p', 'ex-page', full.text)); } catch (e) { /* gone */ } }
    if (phone.matches) level('detail');
  }
  function bindLibrary() {
    $('#sidebar').addEventListener('click', (ev) => { const b = ev.target.closest('[data-nav]'); if (b) navTo(b.getAttribute('data-nav')); });
    $('#rows').addEventListener('click', (ev) => {
      const r = ev.target.closest('.row'); if (!r) return;
      if (r.hasAttribute('data-page')) showPage(r.getAttribute('data-page')); else select(r.getAttribute('data-id'));
    });
    $('#rows').addEventListener('keydown', (ev) => {
      if (ev.key !== 'ArrowDown' && ev.key !== 'ArrowUp') return;
      const rs = $$('#rows .row'); const i = rs.indexOf(document.activeElement); if (i < 0) return;
      const n = rs[i + (ev.key === 'ArrowDown' ? 1 : -1)]; if (n) { ev.preventDefault(); n.focus(); n.click(); }
    });
    let t = 0;
    $('#search').addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => { S.q = $('#search').value.trim(); paintList(); }, 120); });
    $('#sideBtn').addEventListener('click', () => split().classList.toggle('side-open'));
    $('#lcBack').addEventListener('click', () => level('side'));
    document.addEventListener('pointerdown', (ev) => { if (narrow.matches && !phone.matches && split().classList.contains('side-open') && !ev.target.closest('#sidebar, #sideBtn')) split().classList.remove('side-open'); });
  }
  K.enter.home = (opts) => { if (opts && opts.nav) navTo(opts.nav); else { paintSidebar(); paintList(); if (S.sel) paintDetail(); } };

  /* ================= the page ================= */
  let P = { id: null, mode: 'pen', t0: 0, draft: '' }, timer = null, saveT = 0, inkT = 0;
  function startPage(id, how) { P = { id, mode: how === 'keys' ? 'keys' : 'pen', t0: Date.now() }; K.go('page'); }
  function setMode(m) {
    P.mode = m;
    $('#modePen').setAttribute('aria-pressed', String(m === 'pen'));
    $('#modeKeys').setAttribute('aria-pressed', String(m === 'keys'));
    $('#inkSurface').hidden = m !== 'pen';
    $('#typeSurface').hidden = m !== 'keys';
    $('#penRail').hidden = m !== 'pen';
    $('#paperGroup').hidden = m !== 'pen';
    $('#rulesRail').hidden = m === 'pen';
    if (m === 'pen') { Ink.activate(); } else { Ink.deactivate(); Type.activate(P.draft); }
    rules(m === 'keys' ? Type.text() : '');
  }
  function rules(text) {
    const page = D.RULES[P.id] || {};
    const r = R.check(text, page);
    $('#rrWords').textContent = r.words;
    $('#rrWordsNote').textContent = page.min != null ? '/ ' + page.min + '–' + page.max : 'words';
    const fill = $('#rrFill'); fill.parentElement.hidden = page.max == null;
    if (page.max) { fill.style.width = Math.min(100, r.words / page.max * 100) + '%'; fill.classList.toggle('in', r.inRange); fill.classList.toggle('over', r.over); }
    const live = Type.live();
    const set = (id, on, n, txt) => { const x = $(id); x.hidden = !(live && on); const bad = n > 0; x.classList.toggle('bad', bad); x.querySelector('b').textContent = txt != null ? txt : n; };
    set('#rrAdj', page.adj, r.adj.length); set('#rrAdv', page.adv, r.adv.length);
    set('#rrDlg', page.dialogue, r.dialogue ? 1 : 0, r.dialogue ? 'quote marks' : 'none');
  }
  async function pageEnter() {
    const e = C.byId.get(P.id); if (!e) { K.go('home'); return; }
    const [d, ink] = await Promise.all([api.get('/api/write/draft?ex=' + encodeURIComponent(e.id)).catch(() => null), api.get('/api/write/ink?ex=' + encodeURIComponent(e.id)).catch(() => null)]);
    P.draft = (d && d.text) || K.store.get('draft.' + e.id, '');
    const b = book(e.book);
    $('#pgTitle').textContent = e.book === 'kinder' ? 'Prompt ' + e.n : titleOf(e);
    $('#pgWhere').textContent = surname(b.author) + (e.book === 'leguin' ? ' · Exercise ' + e.n : e.book === 'clark' ? ' · Tool ' + e.n : '');
    $('#pcSrc').textContent = b.title + (e.chapter && e.book !== 'pillow' ? ' · ' + e.chapter : '');
    $('#pcText').textContent = e.prompt[0] || titleOf(e);
    $('#pcard').setAttribute('aria-expanded', 'true');
    Type.setRules(D.RULES[e.id] || {});
    Ink.setKey(e.id, ink && ink.strokes && ink.strokes.length ? ink.strokes : null, ink && ink.pages);
    const mins = e.book === 'pillow' || e.book === 'kinder' ? 10 : 20;
    if (!timer) timer = new K.Timer(mins * 60, paintClock, () => { K.Sound.chime(); K.toast('Time'); });
    timer.reset(mins * 60);
    setMode(P.mode);
    K.keepAwake(true);
  }
  function paintClock(tm) {
    $('#pgClock').textContent = tm.label();
    $('#pgTimer').classList.toggle('is-running', tm.running);
    $('#pgTimer').setAttribute('aria-label', tm.running ? 'Pause the timer' : 'Start the timer');
    $('#fuse').style.width = ((1 - tm.left / tm.total) * 100) + '%';
  }
  function today() { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  const PENMAP = { kulmus: 'calligraphy', fountain: 'fountain', ballpoint: 'pen', pencil: 'pencil', brush: 'brush', marker: 'marker', hi: 'highlighter' };
  const HEX = { iron: '#1c2241', sepia: '#6a4a2c', black: '#141414', blue: '#2c62c6', red: '#c2412d', graphite: '#4b4f58', yellow: '#ffd43b', green: '#8ce99a', hblue: '#74c0fc' };
  // the handwriting in Moshe's own files: an Excalidraw drawing and a picture of the page
  async function mosheFiles() {
    const M = await import(new URL('vendor/moshe/ink.js', document.baseURI).href);
    let items = [];
    for (const st of Ink.raw()) {
      if (st.pen === 'erase') { for (const p of st.pts) items = M.eraseArea(items, p[0], p[1], st.size / 2); continue; }
      const pen = PENMAP[st.pen] || 'fountain';
      items.push({ kind: 'stroke', pen, color: HEX[st.color] || '#1e1e1e', width: M.across(pen, st.size), opacity: st.opacity, points: st.pts.map((p) => [p[0], p[1], p[2]]) });
    }
    if (!items.length) return null;
    // as long as the paper was: every page added, written on or not
    const paper = Ink.paperType(), minHeight = Ink.pages() * M.PAGE_HEIGHT;
    return { ink: M.writeInkFile(null, M.sceneFromInk(items), { paper, view: 'scroll' }), svg: M.inkSvg(items, { paper, view: 'scroll', minHeight }) };
  }
  async function finish() {
    const e = C.byId.get(P.id); const b = book(e.book);
    const body = { ex: e.id, bookTitle: b.title, title: e.book === 'kinder' ? 'Prompt ' + e.n : titleOf(e), mode: P.mode, mins: Math.max(1, Math.round((Date.now() - P.t0) / 60000)), revisit: true };
    if (P.mode === 'keys') {
      body.text = Type.text().trim();
      if (!body.text) { K.toast('Nothing written yet'); return; }
    } else {
      let files = null;
      try { files = await mosheFiles(); } catch (err) { K.toast('The page couldn’t be drawn'); return; }
      if (!files) { K.toast('Nothing written yet'); return; }
      Object.assign(body, files);
    }
    $('#doneBtn').disabled = true;
    try {
      const page = await api.send('POST', '/api/write/pages', body);
      Pages.put(page);
      if (P.mode === 'keys') { clearTimeout(saveT); Type.set(''); P.draft = ''; K.store.set('draft.' + e.id, ''); api.send('PUT', '/api/write/draft?ex=' + encodeURIComponent(e.id), { text: '' }).catch(() => {}); }
      else Ink.clearPage();
      openAfter(page.path);
    } catch (err) { K.toast('Not saved: ' + err); }
    finally { $('#doneBtn').disabled = false; }
  }
  function bindPage() {
    $('#modePen').addEventListener('click', () => setMode('pen'));
    $('#modeKeys').addEventListener('click', () => setMode('keys'));
    $('#pgTimer').addEventListener('click', () => { K.Sound.ensure(); timer.toggle(); });
    $('#pcard').addEventListener('click', () => { const p = $('#pcard'); p.setAttribute('aria-expanded', String(p.getAttribute('aria-expanded') !== 'true')); setTimeout(() => Ink.resize(), 340); });
    $('#aaBtn').addEventListener('click', () => { const p = $('#aaPanel'); p.hidden = !p.hidden; $('#aaBtn').setAttribute('aria-expanded', String(!p.hidden)); Ink.closePops(); });
    document.addEventListener('pointerdown', (ev) => { if (!ev.target.closest('#aaPanel, #aaBtn')) { $('#aaPanel').hidden = true; $('#aaBtn').setAttribute('aria-expanded', 'false'); } });
    $('#doneBtn').addEventListener('click', finish);
    Type.onChange((text) => {
      if (P.mode !== 'keys') return;
      rules(text); P.draft = text;
      clearTimeout(saveT); saveT = setTimeout(() => { K.store.set('draft.' + P.id, text); api.send('PUT', '/api/write/draft?ex=' + encodeURIComponent(P.id), { text }).catch(() => {}); }, 600);
    });
    Ink.onSave((key, raw, pages) => { clearTimeout(inkT); inkT = setTimeout(() => api.send('PUT', '/api/write/ink?ex=' + encodeURIComponent(key), { strokes: raw, pages }).catch(() => {}), 800); });
  }
  K.enter.page = pageEnter;
  K.leave.page = () => { Ink.deactivate(); if (K.Focus.on) K.Focus.toggle(false); K.keepAwake(false); if (timer && timer.running) timer.toggle(); };

  /* ================= after the page ================= */
  let A = null, reading = false, audio = null;
  function openAfter(path) { A = Pages.get(path); K.go('after'); }
  async function afterEnter() {
    const p = A; if (!p) { K.go('home'); return; }
    if (p.mode === 'keys' && p.text == null) { try { p.text = (await api.get('/api/write/page?path=' + encodeURIComponent(p.path))).text; } catch (err) { p.text = ''; } }
    const e = C.byId.get(p.ex), b = e ? book(e.book) : { title: p.book };
    $('#afTitle').textContent = p.title; $('#afMeta').textContent = (p.mode === 'pen' ? 'By hand' : p.words + ' words') + ' · ' + p.mins + ' min';
    $('#afH').textContent = p.title; $('#afSrc').textContent = b.title + (e && e.chapter && e.book !== 'pillow' ? ' · ' + e.chapter : '');
    const box = $('#afterText'); box.innerHTML = '';
    if (p.svg) { const im = el('img'); im.src = media(p.svg); im.alt = 'Handwritten page'; box.appendChild(im); }
    if (p.text) {
      p.text.split(/\n\s*\n|\n/).filter((x) => x.trim()).forEach((para, pi) => {
        const pe = el('p'); let off = 0;
        para.split(/(\s+)/).forEach((tok) => { if (!tok || /^\s+$/.test(tok)) pe.appendChild(document.createTextNode(tok)); else { const s = el('span', 'w', tok); s.setAttribute('data-p', pi); s.setAttribute('data-o', off); pe.appendChild(s); } off += tok.length; });
        box.appendChild(pe);
      });
    }
    // the rules, checked now that the page is done
    const ck = $('#afterRules'); ck.innerHTML = '';
    const rl = (e && D.RULES[e.id]) || null;
    if (rl && p.text) {
      const r = R.check(p.text, rl);
      const line = (ok, txt) => { const d = el('div', 'ck' + (ok ? '' : ' bad')); d.innerHTML = ok ? '<svg width="18" height="18" aria-hidden="true"><use href="#i-check"/></svg>' : '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7 7 17" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>'; d.appendChild(document.createTextNode(txt)); ck.appendChild(d); };
      line(r.inRange, r.words + ' words');
      if (rl.adj) line(!r.adj.length, r.adj.length ? 'Adjectives: ' + Array.from(new Set(r.adj)).join(', ') : 'No adjectives');
      if (rl.adv) line(!r.adv.length, r.adv.length ? 'Adverbs: ' + Array.from(new Set(r.adv)).join(', ') : 'No adverbs');
      if (rl.dialogue) line(!r.dialogue, r.dialogue ? 'Dialogue' : 'No dialogue');
      if (rl.punct) line(!r.punct, r.punct ? r.punct + ' punctuation marks' : 'No punctuation');
      if (rl.maxSentence) line(r.longest <= rl.maxSentence, 'Longest sentence: ' + r.longest + ' words');
    }
    // the author's own notes after the exercise
    const notes = $('#afNotes'); notes.innerHTML = '';
    const after = e ? e.after : [];
    $('#afSlip').hidden = !after.length;
    after.forEach((t) => notes.appendChild(el('p', null, t)));
    $('#afFile').textContent = p.path;
    const rv = $('#revisit'); rv.checked = !!p.revisit;
    rv.onchange = async () => { const when = rv.checked ? new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10) : null; try { const np = await api.send('PATCH', '/api/write/page', { path: p.path, revisit: when }); Object.assign(p, np); Pages.put(p); paintSidebar(); } catch (err) { K.toast('Not saved'); rv.checked = !rv.checked; } };
    $('#readBtn').parentElement.hidden = !p.text;
    const nx = e ? nextOf(e) : null;
    const nc = $('#afNext'); nc.hidden = !nx;
    if (nx) { nc.innerHTML = ''; nc.appendChild(el('small', null, 'Up next')); nc.appendChild(el('b', null, nx.book === 'kinder' ? 'Prompt ' + nx.n : titleOf(nx))); if (nx.prompt[0] && nx.prompt[0] !== titleOf(nx)) nc.appendChild(el('span', null, short(nx.prompt[0], 16))); nc.onclick = () => { navTo('book:' + nx.book); select(nx.id); K.go('home'); }; }
  }
  function readBack() {
    const btn = $('#readBtn'), use = btn.querySelector('use');
    const ps = $$('#afterText p');
    const stop = () => { reading = false; if (audio) { audio.pause(); audio = null; } if (window.speechSynthesis) window.speechSynthesis.cancel(); use.setAttribute('href', '#i-play'); btn.setAttribute('aria-label', 'Read aloud'); ps.forEach((x) => x.classList.remove('now')); };
    if (reading) { stop(); return; }
    if (!ps.length) return;
    reading = true; use.setAttribute('href', '#i-stop'); btn.setAttribute('aria-label', 'Stop');
    const fetchVoice = (i) => fetch('/api/write/speak', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: ps[i].textContent }) }).then((r) => (r.ok ? r.blob() : Promise.reject(r.status)));
    let next = fetchVoice(0);
    const browserVoice = (from) => {
      if (!('speechSynthesis' in window)) { stop(); K.toast('No voice'); return; }
      const synth = window.speechSynthesis; synth.cancel();
      ps.slice(from).forEach((pe, k) => { const u = new SpeechSynthesisUtterance(pe.textContent); u.rate = 0.95; u.onstart = () => ps.forEach((x) => x.classList.toggle('now', x === pe)); if (k === ps.length - from - 1) u.onend = stop; synth.speak(u); });
    };
    const play = async (i) => {
      if (!reading) return;
      if (i >= ps.length) { stop(); return; }
      let blob; try { blob = await next; } catch (err) { browserVoice(i); return; }
      if (!reading) return;
      if (i + 1 < ps.length) next = fetchVoice(i + 1);
      ps.forEach((x, k) => x.classList.toggle('now', k === i));
      audio = new Audio(URL.createObjectURL(blob));
      audio.onended = () => play(i + 1);
      audio.play().catch(() => browserVoice(i));
    };
    play(0);
  }
  K.enter.after = afterEnter;
  K.leave.after = () => { if (reading) { reading = false; if (audio) { audio.pause(); audio = null; } if (window.speechSynthesis) window.speechSynthesis.cancel(); } };

  /* ================= cut (Saunders, Appendix A) ================= */
  const CUT = { cut: [], round: 1, roundStart: 0, rounds: [], better: null, timer: null, built: false };
  function buildCut() {
    const src = (C.byId.get('saunders-A') || {}).material;
    const text = src && src.length > 2 ? src : D.DRAFT;
    const box = $('#cutText'); box.innerHTML = ''; let idx = 0;
    text.forEach((para) => {
      const p = el('p');
      para.split(/\s+/).filter(Boolean).forEach((w) => { const b = el('button', 'cw', w); b.type = 'button'; b.setAttribute('data-i', idx++); p.appendChild(b); p.appendChild(document.createTextNode(' ')); });
      box.appendChild(p);
    });
    CUT.total = idx; CUT.cut = new Array(idx).fill(false); CUT.round = 1; CUT.roundStart = 0; CUT.rounds = [];
    $('#floor').innerHTML = '';
    const ticks = $('#cutTicks'); ticks.innerHTML = '';
    const step = CUT.total > 300 ? 50 : 10, lab = CUT.total > 300 ? 100 : 20;
    for (let n = 0; n <= CUT.total; n += step) { const i = el('i'); i.style.left = (n / CUT.total * 100) + '%'; i.style.height = (n % (step * 5) === 0 ? 12 : 7) + 'px'; ticks.appendChild(i); if (n % lab === 0 && n > 0 && n < CUT.total - step && Math.abs(n / CUT.total - .5) > .06) { const b = el('b', null, n); b.style.left = (n / CUT.total * 100) + '%'; ticks.appendChild(b); } }
    paintCut();
  }
  function bindCut() {
    $('#cutText').addEventListener('click', (ev) => { const b = ev.target.closest('.cw'); if (b) toggleCut(+b.getAttribute('data-i')); });
    $('#floor').addEventListener('click', (ev) => { const s = ev.target.closest('.slipword'); if (s) toggleCut(+s.getAttribute('data-i')); });
    CUT.timer = new K.Timer(300, (t) => { $('#cutClock').textContent = t.label(); $('#cutTimer').classList.toggle('is-running', t.running); }, () => { K.Sound.chime(); K.toast('Time'); });
    $('#cutTimer').addEventListener('click', () => { K.Sound.ensure(); CUT.timer.toggle(); });
    $$('.better button').forEach((b) => b.addEventListener('click', () => { CUT.better = b.getAttribute('data-better'); $$('.better button').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); }));
    $('#cutNext').addEventListener('click', () => {
      const n = CUT.cut.filter(Boolean).length;
      CUT.rounds.push({ n: CUT.round, cut: n - CUT.roundStart, why: $('#cutWhat').value.trim(), better: CUT.better });
      CUT.round++; CUT.roundStart = n; CUT.better = null; $('#cutWhat').value = '';
      $$('.better button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
      CUT.timer.reset(300); paintCut();
    });
  }
  function toggleCut(i) {
    CUT.cut[i] = !CUT.cut[i];
    const b = $('.cw[data-i="' + i + '"]'); b.classList.toggle('cut', CUT.cut[i]);
    const floor = $('#floor');
    if (CUT.cut[i]) { const s = el('button', 'slipword', b.textContent.replace(/[,.;:]$/, '')); s.type = 'button'; s.setAttribute('data-i', i); s.setAttribute('aria-label', 'Put back: ' + b.textContent); floor.appendChild(s); K.Sound.tick(); }
    else { const s = $('.slipword[data-i="' + i + '"]', floor); if (s) s.remove(); }
    paintCut();
  }
  function paintCut() {
    const cutN = CUT.cut.filter(Boolean).length, left = CUT.total - cutN, goal = Math.ceil(CUT.total / 2);
    $('#cutLeft').textContent = left; $('#cutOf').textContent = '/ ' + CUT.total;
    $('#cutFill').style.width = (left / CUT.total * 100) + '%';
    const note = $('#cutNote'); note.textContent = left <= goal ? 'Half' : 'Half: ' + goal; note.classList.toggle('ok', left <= goal);
    $('#cutRound').textContent = 'Round ' + CUT.round + ' · ' + (cutN - CUT.roundStart) + '/20';
    const ol = $('#cutRounds'); ol.innerHTML = '';
    CUT.rounds.forEach((r) => { const li = el('li'); li.appendChild(el('b', null, 'Round ' + r.n)); li.appendChild(document.createTextNode(': ' + r.cut + ' words' + (r.better ? ', ' + r.better : '') + (r.why ? ' — ' + r.why : ''))); ol.appendChild(li); });
  }
  K.enter.cut = () => { if (!CUT.built) { buildCut(); CUT.built = true; } };
  K.leave.cut = () => { if (CUT.timer && CUT.timer.running) CUT.timer.toggle(); };

  /* ================= the type case (Saunders, Appendix B) ================= */
  function buildCase() {
    const grid = $('#tcGrid');
    for (let i = 0; i < 50; i++) grid.appendChild(el('div', 'cell'));
    const ta = $('#caseText');
    ta.value = K.store.get('draft.case', '');
    let prevOver = 0;
    const paint = () => {
      const words = ta.value.match(R.WORD) || [];
      const order = [], counts = new Map();
      words.forEach((raw) => { let w = raw.toLowerCase().replace(/[’']/g, ''); if (w.length > 3 && /s$/.test(w) && !/ss$/.test(w)) w = w.slice(0, -1); if (!counts.has(w)) order.push(w); counts.set(w, (counts.get(w) || 0) + 1); });
      $$('.cell', grid).forEach((c, i) => {
        const w = order[i]; const cur = c.firstChild && c.firstChild.getAttribute('data-w');
        if (!w) { c.innerHTML = ''; return; }
        if (cur === w) { c.firstChild.querySelector('sup').textContent = counts.get(w) > 1 ? '×' + counts.get(w) : ''; return; }
        c.innerHTML = ''; const s = el('span', 'sort', w); s.setAttribute('data-w', w); s.appendChild(el('sup', null, counts.get(w) > 1 ? '×' + counts.get(w) : '')); c.appendChild(s);
      });
      const over = order.slice(50);
      $('#tcCount').textContent = Math.min(50, order.length) + ' of 50';
      $('#nofit').hidden = !over.length;
      const nl = $('#nofitList'); nl.innerHTML = ''; over.forEach((w) => nl.appendChild(el('i', null, w)));
      if (over.length > prevOver) { const tc = $('#typecase'); tc.classList.remove('shake'); void tc.offsetWidth; tc.classList.add('shake'); }
      prevOver = over.length;
      const n = words.length;
      $('#stickNum').textContent = n; $('#stickFill').style.width = Math.min(100, n / 200 * 100) + '%';
      const st = $('.stick'); st.classList.toggle('exact', n === 200); st.classList.toggle('over', n > 200);
      K.store.set('draft.case', ta.value);
    };
    ta.addEventListener('input', paint); paint();
  }

  /* ================= catalogue cards (Saunders, Appendix C) ================= */
  let order = ['jps', 'dr', 'ylt', 'kjv', 'darby'], flipped = false;
  function buildCards() {
    const he = $('#hebrew'); he.innerHTML = '';
    D.HEBREW.words.forEach((w, i) => {
      const g = D.HEBREW.gloss[i];
      if (g) { const b = el('button', 'hw has', w); b.type = 'button'; b.addEventListener('click', () => { $$('.hw', he).forEach((x) => x.classList.toggle('on', x === b)); $('#gloss').textContent = w.replace(/[,.]/g, '') + ': ' + g; }); he.appendChild(b); }
      else he.appendChild(el('span', 'hw', w));
      he.appendChild(document.createTextNode(' '));
    });
    paintCards();
    $('#flipAll').addEventListener('click', () => {
      flipped = !flipped; $('#flipAll').setAttribute('aria-pressed', String(flipped)); $('#flipAll').textContent = flipped ? 'Turn Back' : 'Turn Over';
      $$('#catalog .cc').forEach((c, i) => setTimeout(() => c.classList.toggle('flipped', flipped), i * 80));
    });
    const mine = $('#mine'); mine.addEventListener('input', () => { $('#mineCount').textContent = (mine.value.match(R.WORD) || []).length + ' words'; });
  }
  function paintCards() {
    const ol = $('#catalog'); ol.innerHTML = '';
    order.forEach((id, i) => {
      const v = D.VERSIONS.find((x) => x.id === id);
      const li = el('li', 'cc' + (flipped ? ' flipped' : '')); li.setAttribute('data-id', id);
      const inner = el('div', 'cc-inner'), front = el('div', 'cc-face');
      front.appendChild(el('span', 'cc-rank', String(i + 1)));
      front.appendChild(el('span', 'cc-text', v.text));
      const ar = el('div', 'cc-arrows');
      const mk = (d, label, path) => { const b = el('button'); b.type = 'button'; b.setAttribute('aria-label', label); b.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="' + path + '" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>'; b.addEventListener('click', (ev) => { ev.stopPropagation(); moveCard(i, d); }); return b; };
      ar.appendChild(mk(-1, 'Move up', 'M6 15l6-6 6 6')); ar.appendChild(mk(1, 'Move down', 'M6 9l6 6 6-6'));
      front.appendChild(ar);
      const back = el('div', 'cc-face cc-back'); back.appendChild(el('span', 'cc-who', v.who)); back.appendChild(el('span', 'cc-year', v.year));
      inner.appendChild(front); inner.appendChild(back); li.appendChild(inner); ol.appendChild(li);
      dragCard(li);
    });
  }
  function moveCard(i, d) { const j = i + d; if (j < 0 || j >= order.length) return; const t = order[i]; order[i] = order[j]; order[j] = t; K.Sound.tick(); paintCards(); }
  function dragCard(li) {
    let start = null, idx = 0, h = 0, moved = false;
    li.addEventListener('pointerdown', (ev) => { if (ev.target.closest('button') || flipped) return; start = ev.clientY; idx = order.indexOf(li.getAttribute('data-id')); h = li.getBoundingClientRect().height + 10; moved = false; li.setPointerCapture(ev.pointerId); li.classList.add('dragging'); });
    li.addEventListener('pointermove', (ev) => {
      if (start == null) return; const dy = ev.clientY - start; if (Math.abs(dy) > 4) moved = true;
      li.style.transform = 'translateY(' + dy + 'px)';
      const target = Math.max(0, Math.min(order.length - 1, idx + Math.round(dy / h)));
      $$('#catalog .cc').forEach((c) => { if (c === li) return; const ci = order.indexOf(c.getAttribute('data-id')); let off = 0; if (idx < target && ci > idx && ci <= target) off = -h; if (idx > target && ci < idx && ci >= target) off = h; c.style.transition = 'transform .2s'; c.style.transform = off ? 'translateY(' + off + 'px)' : ''; });
    });
    const end = (ev) => { if (start == null) return; const dy = ev.clientY - start; start = null; li.classList.remove('dragging'); const target = Math.max(0, Math.min(order.length - 1, idx + Math.round(dy / h))); if (moved && target !== idx) { const id = order.splice(idx, 1)[0]; order.splice(target, 0, id); K.Sound.tick(); } paintCards(); };
    li.addEventListener('pointerup', end); li.addEventListener('pointercancel', end);
  }

  /* ================= the shelf ================= */
  function buildShelf() {
    const bc = $('#bookcase'); bc.innerHTML = '';
    const sh = el('div', 'shelf'), books = el('div', 'books');
    D.GROUPS.forEach((g) => {
      D.BOOKS.filter((b) => b.group === g.id).forEach((b) => {
        const wrap = el('div', 'bk-wrap');
        const sp = el('button', 'spine' + (g.id === 'art' ? ' art' : '')); sp.type = 'button'; sp.setAttribute('data-book', b.id);
        const n = (C.byBook.get(b.id) || []).length;
        sp.setAttribute('aria-label', b.title + ', ' + b.author + (n ? ', ' + n + ' exercises' : ''));
        const w = Math.max(20, Math.min(46, 13 + b.words / 4200)); const rnd = K.mulberry(b.words);
        const hgt = g.id === 'art' ? 160 : Math.round(150 + rnd() * 34);
        sp.style.setProperty('--w', w.toFixed(0) + 'px'); sp.style.setProperty('--hgt', hgt + 'px'); sp.style.setProperty('--h', b.hue); if (b.ink) sp.style.setProperty('--t', b.ink);
        if (g.id !== 'art' && rnd() < 0.55) { const t1 = el('span', 'band'); t1.style.top = '6px'; sp.appendChild(t1); const t2 = el('span', 'band'); t2.style.bottom = '6px'; sp.appendChild(t2); }
        sp.appendChild(el('span', 'spine-t', g.id === 'art' ? b.title.replace('The Art of ', '') : b.title));
        sp.appendChild(el('span', 'spine-a', surname(b.author)));
        if (n) { const r = el('span', 'ribbon-tail'); r.style.setProperty('--rbn', '#c2412d'); sp.appendChild(r); }
        sp.title = b.title + ' · ' + b.author;
        sp.addEventListener('click', () => navTo('book:' + b.id));
        wrap.appendChild(sp); books.appendChild(wrap);
      });
    });
    sh.appendChild(books); bc.appendChild(sh);
  }

  /* ================= for the apps around the page ================= */
  // Back on Android: a step back inside the page first; false when there is nowhere left to go
  window.binahBack = () => {
    const v = K.current();
    if (K.Focus.on) { K.Focus.toggle(false); return true; }
    if (v === 'page' || v === 'after' || v === 'cut' || v === 'case' || v === 'cards') { K.go('home'); return true; }
    if (phone.matches) { const l = split().getAttribute('data-level'); if (l === 'detail') { level('list'); return true; } if (l === 'list') { level('side'); return true; } }
    if (split().classList.contains('side-open')) { split().classList.remove('side-open'); return true; }
    return false;
  };
  // the menus of the Mac app
  window.binahNav = (where) => { if (K.current() !== 'home') K.go('home'); navTo(where); };
  window.binahFocus = () => { if (K.current() === 'page') K.Focus.toggle(); };

  // a place or an exercise asked for from a link while the page is open (#pages, #ex/<id>, ...)
  window.addEventListener('hashchange', () => {
    const [w, arg] = location.hash.slice(1).split('/');
    const PLACES = { desk: 'today', all: 'all', pages: 'pages', revisit: 'revisit', shelf: 'shelf' };
    const ex = arg ? C.byId.get(arg) : null;
    if (PLACES[w]) { if (K.current() !== 'home') K.show('home'); navTo(PLACES[w]); }
    else if (w === 'ex' && ex) { if (K.current() !== 'home') K.show('home'); navTo('book:' + ex.book); select(ex.id, true); if (phone.matches) level('detail'); }
    else if ((w === 'pen' || w === 'keys') && ex && K.current() === 'home') startPage(ex.id, w);
  });

  /* ================= boot ================= */
  document.addEventListener('DOMContentLoaded', async () => {
    bindLibrary(); bindPage(); bindCut(); Ink.init(); Type.init();
    $('#readBtn').addEventListener('click', readBack);
    $('#againBtn').addEventListener('click', () => { if (A) startPage(A.ex, A.mode); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) Pages.load().then(() => { if (K.current() === 'home') { paintSidebar(); if (S.nav === 'pages' || S.nav === 'revisit') paintList(); } }); });
    buildCase(); buildCards();
    await Promise.all([loadCorpus(), Pages.load()]);
    buildShelf(); paintSidebar();
    if ('serviceWorker' in navigator && window.isSecureContext) navigator.serviceWorker.register('/sw.js').catch(() => {});
    // where to open: a place in the library (#desk, #all, #pages, #revisit, #shelf, from Binah's sidebar),
    // an exercise (#ex/<id>), a page on one (#pen/<id>, #keys/<id>, from Binah's Today), or a drill
    const [first, arg] = (location.hash || '#desk').slice(1).split('/');
    const ex = arg ? C.byId.get(arg) : null;
    const PLACES = { all: 'all', pages: 'pages', revisit: 'revisit', shelf: 'shelf' };
    if ((first === 'pen' || first === 'keys') && ex) { K.show('home'); paintList(); startPage(ex.id, first); }
    else if (['cut', 'case', 'cards', 'lines'].indexOf(first) >= 0) K.show(first);
    else {
      K.show('home');
      if (PLACES[first]) navTo(PLACES[first]);
      else if (first === 'ex' && ex) { navTo('book:' + ex.book); select(ex.id, true); if (phone.matches) level('detail'); }
      else if (!phone.matches) select(todayPlan().page, true); else level('list');
      paintList();
    }
    document.documentElement.classList.add('ready');
  });
})();
