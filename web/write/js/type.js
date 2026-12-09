/* Binah's Write — the keys.
   The page as Moshe types it: a 64-character line, the typewriter's highlight and line
   marker, the line you're typing kept in the middle. Under the text sits a mirror of it,
   which lets the blue pencil ring the words that break the rules and note them in the margin. */
(function () {
  'use strict';
  const K = window.KUL, R = window.KUL_RULES;
  const $ = K.$;
  const opt = Object.assign({ hl: 'para', marker: false, fixed: true, live: false, noBack: false }, K.store.get('typewriter2', {}));
  let ta, mirror, inner, surf, marks, notes, marker, changed = () => {}, raf = 0, seen = new Set(), typing = false, warned = false, rules = {};

  function esc(s) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function range(text, caret) {
    if (opt.hl === 'para' || opt.hl === 'line') {
      const s = text.lastIndexOf('\n', caret - 1) + 1; let e = text.indexOf('\n', caret); if (e < 0) e = text.length; return [s, e];
    }
    if (opt.hl === 'sentence') {
      let s = caret; while (s > 0 && !/[.!?\n]/.test(text[s - 1])) s--; while (s < caret && /\s/.test(text[s])) s++;
      let e = caret; while (e < text.length && !/[.!?\n]/.test(text[e])) e++; if (e < text.length && text[e] !== '\n') e++;
      return [s, e];
    }
    return [0, text.length];
  }
  function piece(str, cls) { return cls ? '<span class="' + cls + '">' + esc(str) + '</span>' : esc(str); }

  function render(fromTyping) {
    const text = ta.value, caret = ta.selectionStart;
    const [rs, re] = range(text, caret);
    const dimOn = (opt.hl === 'para' || opt.hl === 'sentence') && /\S/.test(text.slice(rs, re));
    const toks = R.tokens(text);
    let html = '', idx = 0;
    const put = (str, at, flag) => {
      // split a run where the caret or the bright range starts or ends
      const cuts = Array.from(new Set([rs, re, caret])).filter((c) => c > at && c < at + str.length).sort((a, b) => a - b);
      let pos = at, out = caret === at ? '<span id="cm"></span>' : '';
      const emit = (s, p) => {
        if (!s) return;
        const dim = dimOn && (p + s.length <= rs || p >= re) ? 'dim' : '';
        out += flag ? '<span class="fl ' + dim + '" data-k="' + flag + '" data-i="' + idx + '">' + esc(s) + '</span>' : piece(s, dim);
      };
      for (const c of cuts) { emit(str.slice(pos - at, c - at), pos); if (c === caret) out += '<span id="cm"></span>'; pos = c; }
      emit(str.slice(pos - at), pos);
      return out;
    };
    for (const t of toks) {
      if (t.w) { html += put(t.t, t.at, opt.live && ((t.k === 'adj' && rules.adj) || (t.k === 'adv' && rules.adv)) ? t.k : null); idx++; }
      else {
        // quote marks break the no-dialogue rule
        const parts = t.t.split(/([.,;:!?()"“”—–])/);
        let at = t.at;
        for (const p of parts) {
          if (!p) continue;
          const flag = !opt.live ? null : rules.dialogue && /^["“”]$/.test(p) ? 'dlg' : rules.punct && /^[.,;:!?()"“”—–]$/.test(p) ? 'pun' : null;
          html += put(p, at, flag); at += p.length;
        }
      }
    }
    if (caret === text.length) html += '<span id="cm"></span>';
    mirror.innerHTML = html + '​';
    ta.scrollTop = 0;
    place(fromTyping);
    changed(text);
  }

  function place(fromTyping) {
    const cm = $('#cm', mirror);
    const lh = parseFloat(getComputedStyle(mirror).lineHeight) || 36;
    const ir = inner.getBoundingClientRect();
    let top = 0;
    if (cm) { const r = cm.getBoundingClientRect(); top = r.top - ir.top + (r.height ? (r.height - lh) / 2 : -lh * 0.15); }
    marker.style.display = opt.marker ? 'block' : 'none';
    marker.style.top = top + 'px'; marker.style.height = lh + 'px';
    mirror.classList.toggle('hl-line', opt.hl === 'line');
    mirror.style.setProperty('--ly', top + 'px'); mirror.style.setProperty('--lh', lh + 'px');
    if (opt.fixed && fromTyping) {
      const want = top - surf.clientHeight * 0.45;
      if (Math.abs(surf.scrollTop - want) > 2) surf.scrollTop = Math.max(0, want);
    }
    pencil(ir, lh);
  }

  // the blue pencil: a ring round the word, a note in the margin
  function ring(cx, cy, rx, ry, seed) {
    const rnd = K.mulberry(seed), a0 = -2.5 + rnd() * 0.4, turn = 6.283 + 0.45 + rnd() * 0.3, n = 26;
    let d = '';
    for (let i = 0; i <= n; i++) {
      const t = a0 + turn * i / n, wob = 1 + (rnd() - 0.5) * 0.07 + (i / n) * 0.05;
      const x = cx + Math.cos(t) * rx * wob, y = cy + Math.sin(t) * ry * wob * (1 - i / n * 0.08);
      d += (i ? ' L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1);
    }
    return d;
  }
  function pencil(ir, lh) {
    marks.innerHTML = ''; notes.innerHTML = '';
    if (!opt.live) return;
    const flags = K.$$('.fl', mirror);
    const lines = new Map(); const now = new Set();
    flags.forEach((f) => {
      const r = f.getClientRects()[0]; if (!r) return;
      const k = f.getAttribute('data-k'), word = f.textContent, key = k + ':' + f.getAttribute('data-i') + ':' + word;
      now.add(key);
      const line = Math.round((r.top - ir.top) / lh);
      const L = lines.get(line) || { top: r.top - ir.top, kinds: [] }; L.kinds.push(k); lines.set(line, L);
    });
    lines.forEach((L, line) => {
      const counts = {}; L.kinds.forEach((k) => { counts[k] = (counts[k] || 0) + 1; });
      const label = Object.keys(counts).map((k) => (counts[k] > 1 ? counts[k] + ' ' : '') + ({ adj: 'adj.', adv: 'adv.', dlg: 'quote' + (counts[k] > 1 ? 's' : ''), pun: 'punct.' })[k]).join(' ');
      const n = document.createElement('span'); n.className = 'mnote'; n.textContent = label; n.style.top = (L.top + 4) + 'px';
      const nk = 'line' + line + label; if (!seen.has(nk)) n.classList.add('new'); now.add(nk);
      notes.appendChild(n);
    });
    seen = now;
  }

  function schedule(fromTyping) { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => render(fromTyping)); }

  function bindPanel() {
    K.$$('#aaPanel [data-hl]').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-hl') === opt.hl));
      b.addEventListener('click', () => { opt.hl = b.getAttribute('data-hl'); save(); K.$$('#aaPanel [data-hl]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); schedule(); });
    });
    [['aaMarker', 'marker'], ['aaFixed', 'fixed'], ['aaPencil', 'live'], ['aaNoBack', 'noBack']].forEach(([id, k]) => {
      const el = $('#' + id); el.checked = !!opt[k];
      el.addEventListener('change', () => { opt[k] = el.checked; save(); schedule(); changed(ta.value); });
    });
  }
  function save() { K.store.set('typewriter2', opt); }

  function init() {
    ta = $('#typeArea'); mirror = $('#mirror'); inner = $('#typeInner'); surf = $('#typeSurface'); marks = $('#marks'); notes = $('#marginNotes');
    marker = document.createElement('div'); marker.className = 'line-marker'; inner.insertBefore(marker, mirror);
    ta.addEventListener('input', () => { typing = true; K.Focus.quiet(); schedule(true); });
    ta.addEventListener('beforeinput', (e) => {
      if (!opt.noBack) return;
      if (/^delete/.test(e.inputType) || (ta.selectionStart !== ta.selectionEnd && /^insert/.test(e.inputType))) {
        e.preventDefault();
        if (!warned) { K.toast('Backspace is off'); warned = true; }
      }
    });
    ta.addEventListener('keydown', (e) => {
      if (opt.noBack && (e.key === 'Backspace' || e.key === 'Delete')) { e.preventDefault(); if (!warned) { K.toast('Backspace is off'); warned = true; } }
    });
    ['keyup', 'click', 'focus'].forEach((ev) => ta.addEventListener(ev, () => schedule(false)));
    document.addEventListener('selectionchange', () => { if (document.activeElement === ta) schedule(false); });
    new ResizeObserver(() => schedule(false)).observe(inner);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => schedule(false));
    bindPanel();
  }

  window.KUL_TYPE = {
    init,
    setRules(r) { rules = r || {}; seen = new Set(); },
    live() { return !!opt.live; },
    activate(text) { ta.value = text || ''; schedule(false); setTimeout(() => { ta.focus({ preventScroll: true }); try { ta.setSelectionRange(ta.value.length, ta.value.length); } catch (e) { /* fine */ } schedule(true); }, 60); },
    onChange(f) { changed = f; },
    text() { return ta.value; },
    set(text) { ta.value = text; schedule(false); }
  };
})();
