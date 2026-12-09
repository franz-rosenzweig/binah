/* Binah's Write — the pen.
   Pens as Moshe and Daf have them (each kind keeps its own size, colour and opacity); the
   kulmus itself is Moshe's flat nib, thick across and thin along. Iron-gall ink goes down
   blue and dries dark. The strokes are drawn by Moshe's own engine (vendor/moshe), as SVG on
   a page that scrolls and grows, so what's on the screen is what Moshe gets; only the stroke
   being written is on a canvas. The page is 1000 units wide, so writing keeps its place when
   the tablet turns. */
(function () {
  'use strict';
  const K = window.KUL;
  const $ = K.$;
  const NS = 'http://www.w3.org/2000/svg';
  const PAGE = 1414;          // a page, as Moshe's: 1000 wide, A4 tall
  const GROW_AT = 220;        // writing this close to the bottom adds a page

  const KINDS = {
    kulmus: { name: 'Kulmus', moshe: 'calligraphy' },
    fountain: { name: 'Fountain', moshe: 'fountain' },
    ballpoint: { name: 'Ballpoint', moshe: 'pen' },
    pencil: { name: 'Pencil', moshe: 'pencil' },
    brush: { name: 'Brush', moshe: 'brush' },
    marker: { name: 'Marker', moshe: 'marker' },
    hi: { name: 'Highlighter', moshe: 'highlighter' }
  };
  const WRITING = ['kulmus', 'fountain', 'ballpoint', 'pencil', 'brush', 'marker'];
  const INKS = [
    { id: 'iron', name: 'Iron-gall ink, dries dark', tok: '--ink-iron', wet: '--ink-iron-wet' },
    { id: 'sepia', name: 'Sepia', tok: '--ink-sepia' },
    { id: 'black', name: 'Black', tok: '--ink-black' },
    { id: 'blue', name: 'Blue pencil', tok: '--ink-blue' },
    { id: 'red', name: 'Red', tok: '--ink-red' }
  ];
  const HIS = [
    { id: 'yellow', name: 'Yellow', tok: '--hi-yellow' },
    { id: 'green', name: 'Green', tok: '--hi-green' },
    { id: 'hblue', name: 'Blue', tok: '--hi-blue' }
  ];
  const GRAPHITE = { id: 'graphite', name: 'Graphite', tok: '--ink-graphite' };
  const DRY_MS = 2400;

  const saved = K.store.get('pens', null);
  const T = {
    tool: 'pen', pen: 'kulmus',
    pens: {
      kulmus: { size: 30, color: 'iron', opacity: 100 }, fountain: { size: 25, color: 'iron', opacity: 100 },
      ballpoint: { size: 20, color: 'blue', opacity: 100 }, pencil: { size: 25, color: 'graphite', opacity: 100 },
      brush: { size: 40, color: 'black', opacity: 100 }, marker: { size: 30, color: 'red', opacity: 80 },
      hi: { size: 40, color: 'yellow', opacity: 100 }
    },
    eraser: { mode: 'stroke', size: 24 },
    favorites: [{ pen: 'kulmus', size: 30, color: 'iron', opacity: 100 }, { pen: 'pencil', size: 25, color: 'graphite', opacity: 100 }, { pen: 'fountain', size: 18, color: 'red', opacity: 100 }],
    paper: 'lined'
  };
  if (saved) { try { Object.assign(T, { pen: saved.pen || T.pen, paper: saved.paper || T.paper, favorites: saved.favorites || T.favorites }); Object.keys(saved.pens || {}).forEach((k) => { if (T.pens[k]) Object.assign(T.pens[k], saved.pens[k]); }); } catch (e) { /* old settings */ } }
  function keep() { K.store.set('pens', { pen: T.pen, pens: T.pens, paper: T.paper, favorites: T.favorites }); }

  const S = {
    strokes: [], undo: [], redo: [], live: null, seenPen: false, active: false, pages: 1,
    W: 0, H: 0, U: 1, dpr: 1, seed: 1, key: null, saveT: 0, saver: null, raf: 0,
    sel: null, lassoPts: null, drag: null, still: null, pan: null, touches: new Set(), glide: 0
  };
  let M = null;
  const ready = import(new URL('vendor/moshe/ink.js', document.baseURI).href).then((m) => { M = m; }).catch(() => { K.toast('The pens didn’t load'); });
  let surf, scroller, page, svg, gInk, gHi, gSel, live, lx;

  function colorOf(role, wet) {
    const c = INKS.find((i) => i.id === role) || HIS.find((i) => i.id === role) || GRAPHITE;
    return (wet && c.wet ? K.token(c.wet) : K.token(c.tok)) || '#222';
  }

  /* ---------- a stroke, as Moshe draws it ---------- */
  function item(st) {
    const pen = KINDS[st.pen] ? KINDS[st.pen].moshe : 'fountain';
    return { kind: 'stroke', pen, color: '#000', width: M.across(pen, st.size), opacity: st.opacity, points: st.pts.map((p) => [p.x, p.y, p.p]) };
  }
  function widthOf(st) { return M ? M.across(KINDS[st.pen] ? KINDS[st.pen].moshe : 'fountain', st.size) : 4; }
  function pathOf(st) { if (!st._d) st._d = M.strokePath(item(st)); return st._d; }
  function opacityOf(st) { return Math.max(0.05, Math.min(1, st.opacity / 100 * (st.pen === 'pencil' ? 0.9 : 1))); }

  function addEl(st, fresh) {
    if (!M || !gInk) return;
    const el = document.createElementNS(NS, 'path');
    el.setAttribute('d', pathOf(st));
    const op = opacityOf(st);
    if (op < 1 && st.pen !== 'hi') el.setAttribute('fill-opacity', op.toFixed(2));
    if (st.pen === 'pencil') el.setAttribute('filter', 'url(#kgrain)');
    const wet = fresh && st.color === 'iron';
    el.style.fill = colorOf(st.color, wet);
    if (wet) { el.style.transition = 'fill ' + DRY_MS + 'ms ease-out'; requestAnimationFrame(() => requestAnimationFrame(() => { el.style.fill = colorOf(st.color); })); }
    st._el = el;
    (st.pen === 'hi' ? gHi : gInk).appendChild(el);
  }
  function renderAll() {
    if (!M || !gInk) return;
    gInk.textContent = ''; gHi.textContent = '';
    for (const st of S.strokes) addEl(st, false);
    drawSel();
  }
  function recolor() { for (const st of S.strokes) if (st._el) { st._el.style.transition = ''; st._el.style.fill = colorOf(st.color); } }

  /* ---------- the page: paper, size, scrolling ---------- */
  function setup() {
    surf = $('#inkSurface'); scroller = $('#inkScroll'); page = $('#inkPage'); svg = $('#inkSvg');
    gInk = $('#gInk'); gHi = $('#gHi'); gSel = $('#gSel'); live = $('#cvLive'); lx = live.getContext('2d');
    new ResizeObserver(() => resize()).observe(surf);
    window.addEventListener('kulmus:layout', () => setTimeout(resize, 360));
    K.themeListeners.push(() => recolor());
    bindPointer();
    $('#addPage').addEventListener('click', () => { setPages(S.pages + 1); persist(); scroller.scrollBy({ top: S.H * 0.7, behavior: K.reduced() ? 'auto' : 'smooth' }); });
    page.setAttribute('data-paper', T.paper);
    buildRail(); buildPanels(); buildRound();
  }
  function resize() {
    const r = surf.getBoundingClientRect();
    if (!r.width || !r.height) return;
    S.dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    S.H = r.height;
    live.width = Math.round(r.width * S.dpr); live.height = Math.round(r.height * S.dpr);
    const w = scroller.clientWidth || r.width;
    S.W = w; S.U = w / 1000;
    page.style.setProperty('--u', S.U + 'px');
    sizePage();
    placeLassoBar();
  }
  function pageUnits() { return Math.max(S.pages * PAGE, Math.ceil(S.H / S.U)); }
  function sizePage() {
    const h = pageUnits();
    page.style.height = (h * S.U) + 'px';
    svg.setAttribute('viewBox', '0 0 1000 ' + h);
    // where one page ends and the next begins
    const breaks = page.querySelectorAll('.page-break');
    for (let i = breaks.length + 1; i < S.pages; i++) { const b = document.createElement('div'); b.className = 'page-break'; b.style.top = 'calc(' + (i * PAGE) + ' * var(--u))'; page.insertBefore(b, svg); }
    for (let i = breaks.length; i >= S.pages; i--) if (breaks[i - 1]) breaks[i - 1].remove();
  }
  function setPages(n) { S.pages = Math.max(1, n); sizePage(); }
  function lowest() { let y = 0; for (const st of S.strokes) for (const p of st.pts) if (p.y > y) y = p.y; return y; }

  /* ---------- history ---------- */
  function snapshot() { S.undo.push(S.strokes.slice()); if (S.undo.length > 200) S.undo.shift(); S.redo = []; railState(); }
  // each exercise keeps its own handwritten page, on the server and on this device
  function persist() {
    clearTimeout(S.saveT);
    S.saveT = setTimeout(() => {
      if (!S.key) return;
      const raw = serial();
      K.store.set('ink.' + S.key, { strokes: raw, pages: S.pages });
      if (S.saver) S.saver(S.key, raw, S.pages);
    }, 500);
  }
  function serial() {
    const r = (n) => Math.round(n * 10) / 10;
    return S.strokes.map((st) => ({ pen: st.pen, size: st.size, color: st.color, opacity: st.opacity, seed: st.seed, pts: st.pts.map((p) => [r(p.x), r(p.y), Math.round(p.p * 100) / 100]) }));
  }
  function load(key, raw) {
    if (!raw) { const local = K.store.get('ink.' + key, []); raw = Array.isArray(local) ? local : (local.strokes || []); }
    let list = [];
    for (const st of raw || []) {
      const pts = st.pts.map((a) => ({ x: a[0], y: a[1], p: a[2] }));
      // pages from before cut what the eraser passed over; the strokes keep only what's left
      if (st.pen === 'erase') { for (const q of pts) list = cutAt(list, q, st.size / 2); continue; }
      list.push(Object.assign({}, st, { pts }));
    }
    return list;
  }
  function undo() { if (!S.undo.length) return; S.redo.push(S.strokes.slice()); S.strokes = S.undo.pop(); after(); }
  function redo() { if (!S.redo.length) return; S.undo.push(S.strokes.slice()); S.strokes = S.redo.pop(); after(); }
  function after() { clearSel(); renderAll(); railState(); persist(); }

  /* ---------- the pointer ---------- */
  function toUnits(e) {
    const r = page.getBoundingClientRect();
    let p = e.pointerType === 'mouse' ? 0.5 : (e.pressure || 0);
    if (e.pointerType === 'touch' && (p === 0 || p === 1)) p = 0.5;
    if (e.pointerType === 'pen' && p === 0) p = 0.3;
    return { x: (e.clientX - r.left) / r.width * 1000, y: (e.clientY - r.top) / r.width * 1000, p, t: e.timeStamp || performance.now() };
  }
  function ring(e, show) {
    const ringEl = $('#hoverRing');
    if (!show) { ringEl.classList.remove('on'); return; }
    const r = surf.getBoundingClientRect();
    let d;
    if (T.tool === 'eraser') d = T.eraser.size * S.U;
    else if (T.tool === 'lasso') d = 10;
    else { const pen = T.tool === 'hi' ? 'hi' : T.pen; d = Math.max(4, (M ? M.across(KINDS[pen].moshe, T.pens[pen].size) : 6) * S.U); }
    ringEl.style.width = ringEl.style.height = d + 'px';
    ringEl.style.left = (e.clientX - r.left) + 'px'; ringEl.style.top = (e.clientY - r.top) + 'px';
    ringEl.classList.add('on');
  }
  function popOpen() { return ['#penPanel', '#eraserPanel', '#roundMenu', '#aaPanel'].some((s) => { const el = $(s); return el && !el.hidden; }); }
  function closeAll() { closePops(); const aa = $('#aaPanel'); if (aa) aa.hidden = true; }
  // the S Pen's button, right-click and the corner button all open it and close it again
  function toggleRound(x, y) {
    if (Date.now() - (S.roundT || 0) < 350) return;
    S.roundT = Date.now();
    if (!$('#roundMenu').hidden) closePops(); else openRound(x, y);
  }

  function bindPointer() {
    surf.addEventListener('contextmenu', (e) => { e.preventDefault(); toggleRound(e.clientX, e.clientY); });
    surf.addEventListener('pointerdown', down);
    surf.addEventListener('pointermove', move);
    surf.addEventListener('pointerup', up);
    surf.addEventListener('pointercancel', up);
    surf.addEventListener('pointerleave', (e) => { if (!S.live) ring(e, false); });
  }
  function startPan(e) {
    cancelAnimationFrame(S.glide);
    S.pan = { id: e.pointerId, y: e.clientY, top: scroller.scrollTop, last: e.clientY, t: performance.now(), v: 0, moved: false };
  }
  function down(e) {
    S.swallow = null;
    if (e.target.closest && e.target.closest('button')) return;           // Add Page, the lasso's buttons
    if (e.button === 2 && e.pointerType !== 'pen') return;                 // the round menu, by right-click
    if (e.pointerType === 'pen') S.seenPen = true;
    if (e.pointerType === 'touch') {
      S.touches.add(e.pointerId);
      // fingers scroll; before the pen has touched the page, one finger writes and two scroll
      if (S.seenPen || S.touches.size > 1) {
        if (S.live && S.live.st && S.live.finger) { S.live = null; clearLive(); K.Sound.nibStop(); }
        try { surf.setPointerCapture(e.pointerId); } catch (err) { /* fine */ }
        startPan(e); return;
      }
    }
    // the S Pen's button over the glass opens the round menu, and closes it again
    if (e.pointerType === 'pen' && e.button === 2 && e.pressure === 0) { toggleRound(e.clientX, e.clientY); return; }
    // a tap while a menu or a panel is open only closes it: no mark on the page
    if (popOpen()) {
      e.preventDefault(); closeAll(); S.swallow = e.pointerId;
      try { surf.setPointerCapture(e.pointerId); } catch (err) { /* fine */ }
      return;
    }
    if (e.target.closest && e.target.closest('.ink-more')) return;        // below the paper
    if (!M) return;
    e.preventDefault();
    try { surf.setPointerCapture(e.pointerId); } catch (err) { /* fine */ }
    K.Focus.quiet();
    const q = toUnits(e);
    // holding the S Pen's button (or the eraser end) while writing erases
    const erasing = T.tool === 'eraser' || (e.pointerType === 'pen' && ((e.buttons & 2) || (e.buttons & 32)));
    if (T.tool === 'lasso' && !erasing) { lassoDown(q); return; }
    if (erasing) {
      S.live = { erasing: T.eraser.mode, before: S.strokes.slice(), changed: false };
      eraseAt(q); ring(e, true); return;
    }
    const pen = T.tool === 'hi' ? 'hi' : T.pen, cfg = T.pens[pen];
    const st = { pen, size: cfg.size, color: cfg.color, opacity: cfg.opacity, pts: [q], seed: (S.seed++ * 9973) >>> 0 };
    S.live = { st, finger: e.pointerType === 'touch' };
    live.style.opacity = pen === 'hi' ? getComputedStyle(gHi).opacity : (cfg.opacity < 100 || pen === 'marker' ? Math.min(cfg.opacity / 100, 0.92) : 1);
    live.style.mixBlendMode = pen === 'hi' ? getComputedStyle(gHi).mixBlendMode : 'normal';
    drawLive();
    K.Sound.nibStart(pen);
    S.still = setTimeout(snapCheck, 600);
    ring(e, pen !== 'hi');
  }
  function move(e) {
    if (S.pan && e.pointerId === S.pan.id) {
      const now = performance.now(), dy = e.clientY - S.pan.last;
      S.pan.v = 0.8 * S.pan.v + 0.2 * (dy / Math.max(1, now - S.pan.t));
      S.pan.last = e.clientY; S.pan.t = now;
      if (Math.abs(e.clientY - S.pan.y) > 4) S.pan.moved = true;
      scroller.scrollTop = S.pan.top - (e.clientY - S.pan.y);
      return;
    }
    if (S.swallow === e.pointerId) return;
    if (!S.live) {
      if (S.drag) { dragMove(toUnits(e)); return; }
      if (S.lassoPts) { lassoMove(toUnits(e)); return; }
      if (e.pointerType === 'pen' || e.pointerType === 'mouse') ring(e, !e.buttons || T.tool === 'eraser');
      return;
    }
    const list = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
    const evs = list.length ? list : [e];
    ring(e, true);
    if (S.live.erasing) { evs.forEach((ev) => eraseAt(toUnits(ev))); return; }
    const p = S.live.st.pts;
    let speed = 0;
    for (const ev of evs) {
      const q = toUnits(ev), last = p[p.length - 1];
      const d = Math.hypot(q.x - last.x, q.y - last.y);
      if (d < 0.35) continue;
      speed = d / Math.max(1, q.t - last.t);
      p.push(q);
      clearTimeout(S.still); S.still = setTimeout(snapCheck, 600);
    }
    if (speed) K.Sound.nibSpeed(speed, p[p.length - 1].p);
    if (!S.raf) S.raf = requestAnimationFrame(() => { S.raf = 0; drawLive(); });
  }
  function up(e) {
    clearTimeout(S.still);
    if (e && e.pointerType === 'touch') S.touches.delete(e.pointerId);
    if (S.pan && e && e.pointerId === S.pan.id) {
      const pan = S.pan; S.pan = null;
      if (!pan.moved) { K.tapReveal(); return; }
      // a flick keeps the page moving a little
      let v = -pan.v * 16;
      const glide = () => { if (Math.abs(v) < 0.5) return; scroller.scrollTop += v; v *= 0.94; S.glide = requestAnimationFrame(glide); };
      if (!K.reduced()) S.glide = requestAnimationFrame(glide);
      return;
    }
    if (e && S.swallow === e.pointerId) { S.swallow = null; return; }
    if (S.drag) { dragUp(); return; }
    if (S.lassoPts) { lassoUp(); return; }
    if (!S.live) return;
    K.Sound.nibStop();
    if (S.live.erasing) {
      if (S.live.changed) { S.undo.push(S.live.before); S.redo = []; railState(); persist(); }
      S.live = null; return;
    }
    const st = S.live.st; S.live = null;
    cancelAnimationFrame(S.raf); S.raf = 0;
    clearLive();
    snapshot();
    S.strokes.push(st);
    addEl(st, true);
    // near the bottom of the paper: another page
    if (Math.max(...st.pts.map((q) => q.y)) > pageUnits() - GROW_AT) setPages(Math.ceil((pageUnits() + 1) / PAGE));
    railState(); persist();
    if (e && e.pointerType !== 'touch') ring(e, true);
  }

  /* ---------- the stroke being written ---------- */
  function clearLive() { lx.setTransform(1, 0, 0, 1, 0, 0); lx.clearRect(0, 0, live.width, live.height); }
  function drawLive() {
    if (!S.live || !S.live.st || !M) return;
    const st = S.live.st;
    clearLive();
    const pr = page.getBoundingClientRect(), sr = surf.getBoundingClientRect();
    lx.setTransform(S.dpr * S.U, 0, 0, S.dpr * S.U, S.dpr * (pr.left - sr.left), S.dpr * (pr.top - sr.top));
    lx.fillStyle = colorOf(st.color, st.color === 'iron');
    const d = M.strokePath(item(st));
    if (d) lx.fill(new Path2D(d));
  }

  /* ---------- the eraser ---------- */
  function cutAt(list, q, r) {
    // what the eraser passes over, cut out of the strokes it touches (as Moshe's eraser does)
    const out = [];
    for (const st of list) {
      const reach = r + widthOf(st) / 2;
      if (!st.pts.some((p) => Math.abs(p.x - q.x) <= reach && Math.abs(p.y - q.y) <= reach && Math.hypot(p.x - q.x, p.y - q.y) <= reach)) { out.push(st); continue; }
      let run = [];
      const flush = () => { if (run.length >= 2) out.push(Object.assign({}, st, { pts: run, _d: null, _el: null })); run = []; };
      for (const p of st.pts) { if (Math.hypot(p.x - q.x, p.y - q.y) <= reach) flush(); else run.push(p); }
      flush();
    }
    return out;
  }
  function eraseAt(q) {
    const r = T.eraser.size / 2;
    let next;
    if (S.live.erasing === 'stroke') {
      next = S.strokes.filter((st) => { const reach = r + widthOf(st) / 2; return !st.pts.some((p) => Math.abs(p.x - q.x) < reach && Math.abs(p.y - q.y) < reach && Math.hypot(p.x - q.x, p.y - q.y) < reach); });
    } else next = cutAt(S.strokes, q, r);
    if (next.length === S.strokes.length && next.every((st, i) => st === S.strokes[i])) return;
    const keepSet = new Set(next);
    for (const st of S.strokes) if (!keepSet.has(st) && st._el) { st._el.remove(); st._el = null; }
    for (const st of next) if (!st._el) addEl(st, false);
    S.strokes = next; S.live.changed = true;
  }

  // a line, or a circle, held still at its end comes out clean
  function snapCheck() {
    if (!S.live || !S.live.st) return;
    const st = S.live.st, p = st.pts; if (p.length < 8 || st.pen === 'hi') return;
    const a = p[0], b = p[p.length - 1], L = Math.hypot(b.x - a.x, b.y - a.y);
    let path = 0; for (let i = 1; i < p.length; i++) path += Math.hypot(p[i].x - p[i - 1].x, p[i].y - p[i - 1].y);
    let pts = null;
    if (L > 40 && path / L < 1.08) {
      const n = Math.max(2, Math.round(L / 3));
      pts = []; for (let i = 0; i <= n; i++) pts.push({ x: a.x + (b.x - a.x) * i / n, y: a.y + (b.y - a.y) * i / n, p: 0.55, t: a.t + i });
    } else if (path > 90 && L < path * 0.16) {
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; p.forEach((q) => { x0 = Math.min(x0, q.x); y0 = Math.min(y0, q.y); x1 = Math.max(x1, q.x); y1 = Math.max(y1, q.y); });
      const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, rx = (x1 - x0) / 2, ry = (y1 - y0) / 2;
      if (rx < 8 || ry < 8) return;
      const n = 72; pts = []; const a0 = Math.atan2(a.y - cy, a.x - cx);
      for (let i = 0; i <= n + 2; i++) { const t = a0 + i / n * 6.283; pts.push({ x: cx + Math.cos(t) * rx, y: cy + Math.sin(t) * ry, p: 0.55, t: a.t + i }); }
    }
    if (!pts) return;
    st.pts = pts; st.shape = true;
    drawLive();
    K.Sound.tick();
  }

  /* ---------- the lasso ---------- */
  function svgEl(tag, attrs) { const el = document.createElementNS(NS, tag); Object.keys(attrs).forEach((k) => el.setAttribute(k, attrs[k])); return el; }
  function lassoDown(q) {
    if (S.sel && inBox(q, S.sel.box)) { S.drag = { from: q, dx: 0, dy: 0 }; return; }
    clearSel(); S.lassoPts = [q]; drawSel();
  }
  function lassoMove(q) { S.lassoPts.push(q); drawSel(); }
  function drawSel() {
    if (!gSel) return;
    gSel.textContent = '';
    const blue = K.token('--accent');
    if (S.lassoPts) gSel.appendChild(svgEl('polyline', { points: S.lassoPts.map((p) => p.x.toFixed(1) + ',' + p.y.toFixed(1)).join(' '), fill: 'rgba(47,106,224,.06)', stroke: blue, 'stroke-width': 1.5, 'stroke-dasharray': '5 4', 'vector-effect': 'non-scaling-stroke' }));
    if (S.sel) { const b = S.sel.box, dx = S.drag ? S.drag.dx : 0, dy = S.drag ? S.drag.dy : 0; gSel.appendChild(svgEl('rect', { x: b.x0 + dx - 8, y: b.y0 + dy - 8, width: b.x1 - b.x0 + 16, height: b.y1 - b.y0 + 16, rx: 8, fill: 'rgba(47,106,224,.05)', stroke: blue, 'stroke-width': 1.5, 'stroke-dasharray': '6 4', 'vector-effect': 'non-scaling-stroke' })); }
  }
  function inPoly(p, poly) { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if (((a.y > p.y) !== (b.y > p.y)) && (p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y || 1e-9) + a.x)) c = !c; } return c; }
  function inBox(q, b) { return q.x > b.x0 - 8 && q.x < b.x1 + 8 && q.y > b.y0 - 8 && q.y < b.y1 + 8; }
  function lassoUp() {
    const poly = S.lassoPts; S.lassoPts = null;
    const picked = [];
    if (poly.length > 4) S.strokes.forEach((st) => { const n = st.pts.filter((p) => inPoly(p, poly)).length; if (n / st.pts.length > 0.5) picked.push(st); });
    if (!picked.length) { clearSel(); return; }
    const box = { x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9 };
    picked.forEach((st) => st.pts.forEach((p) => { box.x0 = Math.min(box.x0, p.x); box.y0 = Math.min(box.y0, p.y); box.x1 = Math.max(box.x1, p.x); box.y1 = Math.max(box.y1, p.y); }));
    S.sel = { picked, box }; drawSel(); placeLassoBar();
  }
  function placeLassoBar() {
    const bar = $('#lassoBar'); if (!bar) return;
    if (!S.sel) { bar.hidden = true; return; }
    const pr = page.getBoundingClientRect(), sr = surf.getBoundingClientRect(), b = S.sel.box;
    bar.hidden = false;
    bar.style.left = Math.max(8, Math.min(sr.width - 180, pr.left - sr.left + b.x0 * S.U)) + 'px';
    bar.style.top = Math.max(8, pr.top - sr.top + b.y0 * S.U - 58) + 'px';
  }
  function dragMove(q) {
    S.drag.dx = q.x - S.drag.from.x; S.drag.dy = q.y - S.drag.from.y;
    for (const st of S.sel.picked) if (st._el) st._el.setAttribute('transform', 'translate(' + S.drag.dx.toFixed(1) + ' ' + S.drag.dy.toFixed(1) + ')');
    drawSel();
  }
  function dragUp() {
    const { dx, dy } = S.drag; S.drag = null;
    if (Math.abs(dx) + Math.abs(dy) < 0.5) { for (const st of S.sel.picked) if (st._el) st._el.removeAttribute('transform'); return; }
    snapshot();
    const moved = new Map();
    S.strokes = S.strokes.map((st) => { if (S.sel.picked.indexOf(st) < 0) return st; const n = shift(st, dx, dy); moved.set(st, n); return n; });
    S.sel.picked = S.sel.picked.map((st) => moved.get(st) || st);
    const b = S.sel.box; S.sel.box = { x0: b.x0 + dx, y0: b.y0 + dy, x1: b.x1 + dx, y1: b.y1 + dy };
    renderAll(); placeLassoBar(); persist();
  }
  function shift(st, dx, dy) { return Object.assign({}, st, { pts: st.pts.map((p) => Object.assign({}, p, { x: p.x + dx, y: p.y + dy })), _d: null, _el: null }); }
  function clearSel() { S.sel = null; S.drag = null; S.lassoPts = null; if (gSel) gSel.textContent = ''; const bar = $('#lassoBar'); if (bar) bar.hidden = true; }

  /* ---------- the rail, the panels, the round menu ---------- */
  function nibColor() { const pen = T.tool === 'hi' ? 'hi' : T.pen; return colorOf(T.pens[pen].color); }
  function railState() {
    $('#penNib').style.setProperty('--nib', colorOf(T.pens[T.pen].color));
    K.$$('#penRail .tool[data-tool]').forEach((b) => { const on = b.getAttribute('data-tool') === T.tool; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', String(on)); });
    const pen = T.tool === 'hi' ? 'hi' : T.pen;
    K.$$('#railInks .swatch').forEach((b) => b.setAttribute('aria-pressed', String(b.getAttribute('data-c') === T.pens[pen].color)));
    $('#undoBtn').disabled = !S.undo.length; $('#redoBtn').disabled = !S.redo.length;
    $('#rmNib').style.setProperty('--nib', nibColor());
    $('#rmName').textContent = KINDS[pen].name;
    const d = Math.max(4, Math.min(26, (M ? M.across(KINDS[pen].moshe, T.pens[pen].size) : 6) * 1.1));
    $('#rmSize').style.setProperty('--d', d + 'px');
    $('#rmSize i').style.background = nibColor();
  }
  function swatch(c, id, name) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'swatch'; b.setAttribute('data-c', id); b.setAttribute('aria-label', name);
    b.setAttribute('aria-pressed', 'false'); const i = document.createElement('i'); i.style.setProperty('--c', c); b.appendChild(i); return b;
  }
  function inksFor(pen) { return pen === 'hi' ? HIS : (pen === 'pencil' ? [GRAPHITE].concat(INKS.slice(3)) : INKS); }
  function buildInks() {
    const box = $('#railInks'); box.innerHTML = '';
    const pen = T.tool === 'hi' ? 'hi' : T.pen;
    inksFor(pen).forEach((c) => box.appendChild(swatch(colorOf(c.id), c.id, c.name)));
    railState();
  }
  function choose(tool, pen) {
    if (tool !== 'lasso') clearSel();
    T.tool = tool; if (pen) T.pen = pen; keep(); buildInks(); buildRound();
  }
  function buildRail() {
    $('#penRail').addEventListener('click', (e) => {
      const t = e.target.closest('[data-tool]');
      if (t) {
        const tool = t.getAttribute('data-tool');
        if (tool === T.tool && (tool === 'pen' || tool === 'hi')) { togglePop('#penPanel'); return; }
        if (tool === T.tool && tool === 'eraser') { togglePop('#eraserPanel'); return; }
        closePops(); choose(tool); return;
      }
      const s = e.target.closest('.swatch');
      if (s) { const pen = T.tool === 'hi' ? 'hi' : T.pen; if (T.tool !== 'hi') T.tool = 'pen'; T.pens[pen].color = s.getAttribute('data-c'); keep(); railState(); buildInks(); paintKinds(); sample(); }
    });
    $('#undoBtn').addEventListener('click', undo);
    $('#redoBtn').addEventListener('click', redo);
    $('#lassoDel').addEventListener('click', () => { if (!S.sel) return; snapshot(); const gone = new Set(S.sel.picked); S.strokes = S.strokes.filter((st) => !gone.has(st)); after(); });
    $('#lassoDone').addEventListener('click', clearSel);
    document.addEventListener('keydown', (e) => {
      if (K.current() !== 'page' || !S.active) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) redo(); else undo(); }
    });
    scroller && scroller.addEventListener('scroll', () => { placeLassoBar(); if (S.live && S.live.st) drawLive(); }, { passive: true });
    buildInks();
  }
  function togglePop(sel) { const el = $(sel); const open = el.hidden; closePops(); el.hidden = !open; if (open && sel === '#penPanel') { paintKinds(); sample(); syncSliders(); } }
  function closePops() { ['#penPanel', '#eraserPanel', '#roundMenu'].forEach((s) => { const el = $(s); if (el) el.hidden = true; }); }

  function buildPanels() {
    const kinds = $('#ppKinds'); kinds.innerHTML = '';
    WRITING.concat(['hi']).forEach((k) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'kind'; b.setAttribute('data-kind', k); b.setAttribute('aria-pressed', 'false');
      const c = document.createElement('canvas'); c.width = 120; c.height = 60; b.appendChild(c);
      const s = document.createElement('span'); s.textContent = KINDS[k].name; b.appendChild(s);
      kinds.appendChild(b);
    });
    kinds.addEventListener('click', (e) => { const b = e.target.closest('.kind'); if (!b) return; const k = b.getAttribute('data-kind'); if (k === 'hi') choose('hi'); else choose('pen', k); paintKinds(); syncSliders(); sample(); });
    const size = $('#ppSize'), op = $('#ppOpacity');
    size.addEventListener('input', () => { cfgNow().size = +size.value; $('#ppSizeOut').textContent = size.value; keep(); sample(); railState(); });
    op.addEventListener('input', () => { cfgNow().opacity = +op.value; $('#ppOpOut').textContent = op.value; keep(); sample(); });
    const sb = $('#soundBtn');
    const paintSound = () => { sb.setAttribute('aria-pressed', String(K.Sound.on)); sb.querySelector('span').textContent = K.Sound.on ? 'On' : 'Off'; };
    sb.addEventListener('click', () => { K.Sound.setOn(!K.Sound.on); paintSound(); }); paintSound();
    K.$$('#eraserPanel [data-erase]').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-erase') === T.eraser.mode));
      b.addEventListener('click', () => { T.eraser.mode = b.getAttribute('data-erase'); K.$$('#eraserPanel [data-erase]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); });
    });
    $('#eraseAll').addEventListener('click', () => { if (!S.strokes.length) return; snapshot(); S.strokes = []; after(); closePops(); K.toast('Erased'); });
    K.$$('#aaPanel [data-paper]').forEach((b) => b.addEventListener('click', () => { T.paper = b.getAttribute('data-paper'); keep(); K.$$('#aaPanel [data-paper]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); page.setAttribute('data-paper', T.paper); }));
    K.$$('#aaPanel [data-paper]').forEach((x) => x.setAttribute('aria-pressed', String(x.getAttribute('data-paper') === T.paper)));
    document.addEventListener('pointerdown', (e) => {
      if (e.target.closest('.pop, .round-menu, #penRail, #roundCorner, #aaBtn')) return;
      if (e.target.closest('#inkSurface')) return;
      closePops();
    });
  }
  function cfgNow() { return T.pens[T.tool === 'hi' ? 'hi' : T.pen]; }
  function syncSliders() { const c = cfgNow(); $('#ppSize').value = c.size; $('#ppSizeOut').textContent = c.size; $('#ppOpacity').value = c.opacity; $('#ppOpOut').textContent = c.opacity; }
  function demoStroke(pen, cfg, w, h) {
    const pts = []; const n = 40;
    for (let i = 0; i <= n; i++) { const t = i / n; pts.push({ x: 0.1 * w + t * 0.8 * w, y: h / 2 + Math.sin(t * 6.283 * 1.15) * h * 0.24, p: 0.3 + 0.6 * Math.sin(t * 3.14) }); }
    return { pen, size: cfg.size, color: cfg.color, opacity: cfg.opacity, pts };
  }
  function paintCanvasStroke(c, st, w) {
    const ctx = c.getContext('2d'); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, c.width, c.height);
    if (!M) return;
    const sc = c.width / w; ctx.setTransform(sc, 0, 0, sc, 0, 0);
    ctx.globalAlpha = st.pen === 'hi' ? 0.55 : opacityOf(st);
    ctx.fillStyle = colorOf(st.color);
    const d = M.strokePath(item(st)); if (d) ctx.fill(new Path2D(d));
    ctx.globalAlpha = 1;
  }
  // the pen samples are drawn on a page 300 units wide, so a size looks as it will on the page
  function paintKinds() {
    K.$$('#ppKinds .kind').forEach((b) => {
      const k = b.getAttribute('data-kind'); const on = (k === 'hi' && T.tool === 'hi') || (k === T.pen && T.tool === 'pen');
      b.setAttribute('aria-pressed', String(on));
      paintCanvasStroke(b.querySelector('canvas'), demoStroke(k, T.pens[k], 200, 100), 200);
    });
  }
  function sample() { const k = T.tool === 'hi' ? 'hi' : T.pen; paintCanvasStroke($('#ppSample'), demoStroke(k, T.pens[k], 560, 90), 560); }

  function buildRound() {
    const box = $('#rmColors'); box.innerHTML = '';
    const pen = T.tool === 'hi' ? 'hi' : T.pen;
    const list = inksFor(pen);
    list.forEach((c, i) => {
      const a = (-34 + i * (76 / Math.max(1, list.length - 1))) * Math.PI / 180;
      const b = swatch(colorOf(c.id), c.id, c.name); b.setAttribute('aria-pressed', String(T.pens[pen].color === c.id));
      b.style.left = (118 + Math.cos(a) * 88 - 18) + 'px'; b.style.top = (118 + Math.sin(a) * 88 - 18) + 'px';
      box.appendChild(b);
    });
    const favs = $('#rmFavs'); favs.innerHTML = '';
    T.favorites.slice(0, 3).forEach((f) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'fav'; b.setAttribute('aria-label', 'Favourite pen: ' + KINDS[f.pen].name);
      const dot = document.createElement('i'); dot.style.setProperty('--c', colorOf(f.color)); b.appendChild(dot);
      b.addEventListener('click', () => { T.pens[f.pen] = { size: f.size, color: f.color, opacity: f.opacity }; choose(f.pen === 'hi' ? 'hi' : 'pen', f.pen === 'hi' ? null : f.pen); closePops(); });
      favs.appendChild(b);
    });
    const add = document.createElement('button'); add.type = 'button'; add.textContent = '+'; add.setAttribute('aria-label', 'Keep this pen as a favourite');
    add.addEventListener('click', () => { const p = T.tool === 'hi' ? 'hi' : T.pen; T.favorites.unshift(Object.assign({ pen: p }, T.pens[p])); T.favorites = T.favorites.slice(0, 3); keep(); buildRound(); K.toast('Saved'); });
    favs.appendChild(add);
    railState();
  }
  function openRound(x, y) {
    const m = $('#roundMenu'), st = $('#pageStage').getBoundingClientRect();
    closePops(); buildRound();
    m.style.left = Math.max(126, Math.min(st.width - 126, x - st.left)) + 'px';
    m.style.top = Math.max(126, Math.min(st.height - 126, y - st.top)) + 'px';
    m.hidden = false;
  }
  function initRound() {
    $('#roundCorner').addEventListener('click', () => { const r = $('#roundCorner').getBoundingClientRect(); toggleRound(r.left - 170, r.top - 110); });
    $('#rmCenter').addEventListener('click', () => {
      if (T.tool !== 'pen') { choose('pen'); return; }
      const i = WRITING.indexOf(T.pen); choose('pen', WRITING[(i + 1) % WRITING.length]);
    });
    $('#rmUndo').addEventListener('click', undo); $('#rmRedo').addEventListener('click', redo);
    $('#rmMinus').addEventListener('click', () => { const c = cfgNow(); c.size = Math.max(1, c.size - 4); keep(); railState(); });
    $('#rmPlus').addEventListener('click', () => { const c = cfgNow(); c.size = Math.min(100, c.size + 4); keep(); railState(); });
    // the S Pen's button, from the Android app (the WebView doesn't pass it to the page): open, and close again
    window.binahStylusButton = (x, y) => { if (S.active) toggleRound(x, y); };
    $('#rmColors').addEventListener('click', (e) => { const s = e.target.closest('.swatch'); if (!s) return; cfgNow().color = s.getAttribute('data-c'); if (T.tool !== 'hi') T.tool = 'pen'; keep(); buildInks(); buildRound(); });
  }

  window.KUL_INK = {
    init() { setup(); initRound(); },
    async activate() {
      S.active = true; await ready;
      // Moshe's pencil grain, as Moshe's pages have it
      if (M && !$('#kgrain')) $('#inkDefs').innerHTML = M.GRAIN.replace('id="grain"', 'id="kgrain"');
      requestAnimationFrame(() => { resize(); renderAll(); railState(); });
    },
    deactivate() { S.active = false; closePops(); clearSel(); K.Sound.nibStop(); },
    resize, closePops, strokes: () => S.strokes.length,
    async setKey(key, raw, pages) {
      await ready;
      if (!raw) { const local = K.store.get('ink.' + key, null); if (local && local.pages) pages = Math.max(pages || 1, local.pages); }
      S.key = key; S.strokes = load(key, raw); S.undo = []; S.redo = []; clearSel();
      S.pages = Math.max(1, pages || 1, Math.ceil((lowest() + GROW_AT) / PAGE));
      if (S.W) sizePage();
      renderAll(); railState();
      if (scroller) scroller.scrollTop = 0;
    },
    onSave(fn) { S.saver = fn; },
    raw() { return serial(); },
    pages() { return S.pages; },
    paperType() { return T.paper; },
    clearPage() { S.strokes = []; S.undo = []; S.redo = []; S.pages = 1; if (S.W) sizePage(); clearSel(); renderAll(); railState(); persist(); }
  };
})();
