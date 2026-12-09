/* Binah's Write — the rules a page is checked against.
   This mockup guesses parts of speech from word lists; the app would use a real tagger. */
(function () {
  'use strict';
  const set = (s) => new Set(s.split(' '));
  const ADJ = set('able afraid alive angry anxious ashamed asleep awake aware bad bare beautiful best better big bigger bitter black blank blind blue bold bony bored brave brief bright brighter brilliant broad brown busy calm careful certain cheap cheerful chubby clean clear clever cloudy cold colder comfortable common complete cool crazy crowded cruel curious damp dangerous dark darker dead deaf dear deep different difficult dim dirty distant dizzy dry dull dusty eager early easy elderly empty entire equal evil exact faint fair false familiar famous far fast fat fierce filthy fine firm flat foggy foolish foreign free fresh friendly full funny gentle glad golden good gorgeous grand gray great greasy green grey grim gross guilty hairy handsome happy hard harsh heavier heavy helpful high hollow holy honest hot huge humble hungry ill important innocent large late lazy lighter little lively lonely long longer loose loud lovely low lucky mad merry mild modern moist muddy narrow nasty neat nervous new nice noisy normal numb odd old older pale perfect pink plain pleasant polite poor precious pretty proud pure purple quick quiet rainy rapid rare raw ready real recent red rich right rigid ripe rough rude sad safe scared serious shabby shallow sharp shiny short shorter shy sick silent silly simple single skinny sleepy slim slow small smaller smart smooth snowy soft solid sore sorry sour special steep sticky stiff stormy strange strict strong stupid sudden sunny sure sweet swift tall tame tender tense terrible thick thin thirsty tight tiny tired tough true ugly unusual useful vast warm warmer weak wealthy weary wet white whole wicked wide wild windy wise wooden worse worst wrong yellow young younger ancient grey-faced red-faced');
  const ADV = set('very quite rather almost somewhat too really just maybe perhaps always never often seldom sometimes soon already still again away anyway forward even also ever nearly barely hardly together instead indeed only');
  const TIME = set('then next later afterward afterwards now');
  const NOT_LY = set('family reply apply supply belly ally rely july italy lily bully jelly rally tally folly assembly butterfly anomaly monopoly sally billy molly emily kelly polly');
  const NOT_SUFFIX = set('handful mouthful spoonful cupful armful basketful unless');
  // words a tagger likes to call adjectives or adverbs that Le Guin's rule doesn't mean
  const NEVER = set('behind past down up out over under inside outside near off on in back ahead around across along through home ago abroad above below beside beyond into onto upon toward towards between among within without much many more most few several other such own same each every any some no not');

  function norm(raw) { return raw.toLowerCase().replace(/[’']s$/, '').replace(/[’']/g, ''); }
  function kind(w) {
    if (TIME.has(w)) return 'time';
    if (ADV.has(w)) return 'adv';
    if (ADJ.has(w)) return 'adj';
    if (w.length > 3 && w.slice(-2) === 'ly' && !NOT_LY.has(w)) return 'adv';
    if (w.length > 5 && /(ful|ous|less)$/.test(w) && !NOT_SUFFIX.has(w)) return 'adj';
    return null;
  }
  const WORD = /[A-Za-zÀ-ɏ’'-]+/g;

  // a real part-of-speech tagger when the page could load one (compromise), word lists when not
  let memo = { text: null, map: null };
  function tagged(text) {
    if (memo.text === text) return memo.map;
    let map = null;
    if (window.nlp) {
      try {
        map = new Map();
        window.nlp(text).json({ offset: true }).forEach((s) => (s.terms || []).forEach((w) => {
          const tags = w.tags || [], m = /[A-Za-z\u00C0-\u024F’'-]+/.exec(w.text || '');
          if (!m || !w.offset) return;
          const word = norm(m[0]);
          let k = null;
          if (TIME.has(word)) k = 'time';
          else if (NEVER.has(word)) k = null;
          else if (tags.indexOf('Adjective') >= 0 && tags.indexOf('Determiner') < 0 && tags.indexOf('Possessive') < 0 && tags.indexOf('Value') < 0) k = 'adj';
          else if (tags.indexOf('Adverb') >= 0 && tags.indexOf('Negative') < 0) k = 'adv';
          map.set(w.offset.start + m.index, k);
        }));
      } catch (e) { map = null; }
    }
    memo = { text, map };
    return map;
  }
  function kindAt(text, at, raw) {
    const map = tagged(text);
    if (map && map.has(at)) return map.get(at);
    return kind(norm(raw));
  }

  function check(text, rules) {
    rules = rules || {};
    const words = text.match(WORD) || [];
    const adj = [], adv = [], time = [];
    let m; WORD.lastIndex = 0;
    while ((m = WORD.exec(text))) { const w = norm(m[0]), k = kindAt(text, m.index, m[0]); if (k === 'adj') adj.push(w); else if (k === 'adv') adv.push(w); else if (k === 'time') time.push(w); }
    const dialogue = /["“”]/.test(text);
    const punct = (text.match(/[.,;:!?()"“”—–]/g) || []).length;
    const sent = text.split(/[.!?]+(?:\s|$)/).map((s) => (s.match(WORD) || []).length).filter((n) => n > 0);
    const n = words.length;
    return {
      words: n, adj, adv, time, dialogue, punct,
      sentences: sent.length, longest: sent.length ? Math.max.apply(null, sent) : 0,
      inRange: rules.min == null || (n >= rules.min && n <= rules.max),
      over: rules.max != null && n > rules.max
    };
  }

  // tokens for drawing: words with their kind, everything else as it is
  function tokens(text) {
    const out = []; let last = 0; let m; WORD.lastIndex = 0;
    while ((m = WORD.exec(text))) {
      if (m.index > last) out.push({ t: text.slice(last, m.index), w: false, at: last });
      const k = kindAt(text, m.index, m[0]);
      out.push({ t: m[0], w: true, k: (k === 'adj' || k === 'adv') ? k : null, at: m.index });
      last = m.index + m[0].length;
    }
    if (last < text.length) out.push({ t: text.slice(last), w: false, at: last });
    WORD.lastIndex = 0;
    return out;
  }

  function syllables(word) {
    const w = word.toLowerCase().replace(/[^a-z]/g, '');
    if (!w) return 0;
    if (w === 'genius') return 3;
    if (w === 'believe') return 2;
    let n = (w.match(/[aeiouy]+/g) || []).length;
    if (w.length > 2 && w.slice(-1) === 'e' && w.slice(-2) !== 'le' && n > 1) n -= 1;
    return Math.max(1, n);
  }

  window.KUL_RULES = { check, tokens, kind, norm, syllables, WORD, tagger: () => !!window.nlp };
})();
