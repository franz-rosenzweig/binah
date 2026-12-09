#!/usr/bin/env python3
"""Write's exercise library: every exercise in the writing books, each with the book's text
before it and after it, into one JSON file kept in private state.

    python3 -I engine/write_extract.py <dir of book .txt files> <out.json>

The .txt files are <book id>.txt, made by tools/write_corpus.py with write_epub.py. Book text
is copyrighted: the output stays in STATE/write and never goes into a repo or a shared link.
Each book has its own function, because each book sets out its exercises its own way.
"""
import json, re, sys, glob, os

SRC, OUT = sys.argv[1], sys.argv[2]


def read(book):
    return open(os.path.join(SRC, book + '.txt'), encoding='utf-8').read().split('\n')


def paras(lines):
    """Lines to paragraphs: blank lines split, headings and rules dropped."""
    out, cur = [], []
    for ln in lines:
        s = ln.strip()
        if not s or s.startswith('#') or set(s) <= set('~'):
            if cur:
                out.append(' '.join(cur)); cur = []
            continue
        cur.append(s)
    if cur:
        out.append(' '.join(cur))
    junk = re.compile(r'^(Writing Tools|Skip Notes|Unknown)$|A Swim in a Pond in the Rain$')
    return [p for p in out if len(p) > 1 and not junk.search(p)]


def words(ps):
    return sum(len(p.split()) for p in ps)


EX = []


def add(book, n, title, chapter, prompt, before, after, pos, kind='exercise', drill=None, parts=None, material=None):
    EX.append({
        'id': f'{book}-{n}', 'book': book, 'n': n, 'title': title, 'chapter': chapter,
        'prompt': prompt, 'parts': parts or [], 'before': before, 'after': after,
        'material': material or [], 'pos': round(pos, 4), 'kind': kind, 'drill': drill,
        'words_before': words(before),
    })


# ---------- Le Guin, Steering the Craft: ten exercises, the chapter before each ----------
def leguin():
    L = read('leguin')
    total = len(L)
    heads = [i for i, l in enumerate(L) if l.startswith('# ') or l == '#']
    exs = [i for i, l in enumerate(L) if l.startswith('EXERCISE ') and i > 200]
    chap_title = {}
    for h in heads:
        j = h + 1
        while j < total and not L[j].strip():
            j += 1
        chap_title[h] = L[j].strip()
    bounds = sorted(set([h for h in heads if h > 100] + exs))
    names = ['One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten']
    for k, i in enumerate(exs):
        head = L[i].strip()
        title = head.split(':', 1)[1].strip() if ':' in head else ''
        start = i + 1
        if not title:
            while not L[start].strip():
                start += 1
            title = L[start].strip(); start += 1
        prev = max(b for b in bounds if b < i)
        nxt = min([b for b in bounds if b > i] + [total])
        chapter_head = max(h for h in heads if h < i)
        chapter = chap_title.get(chapter_head, '')
        chapter = re.sub(r'^\d+\.\s*', '', chapter).strip()
        chapter = chapter[:1].upper() + chapter[1:]
        # the before text runs from the chapter (or the exercise before) to this heading
        b0 = prev + 1
        if prev == chapter_head:
            b0 = chapter_head + 1
            while not L[b0].strip():
                b0 += 1
            b0 += 1  # skip the chapter's own title line
        before = paras(L[b0:i])
        body = L[start:nxt]
        # her instruction ends at the first rule of tildes; her notes follow
        cut = next((j for j, l in enumerate(body) if l.strip() and set(l.strip()) <= set('~')), len(body))
        prompt = paras(body[:cut])
        after = paras(body[cut:])
        m = re.match(r'EXERCISE (\w+)', head)
        num = names.index(m.group(1).title()) + 1 if m and m.group(1).title() in names else k + 1
        sub = re.search(r'PART (\d)', head)
        n = f'{num}' + (f'.{sub.group(1)}' if sub else '')
        add('leguin', n, title, chapter, prompt, before, after, i / total)


# ---------- Clark, Writing Tools: 55 tools, each with its workshop ----------
def clark():
    L = read('clark')
    total = len(L)
    tools = [i for i, l in enumerate(L) if re.match(r'^# TOOL \d+', l)]
    parts = [(i, L[i + 4].strip().lstrip('#').strip() if i + 4 < total else '') for i, l in enumerate(L) if re.match(r'^# PART ', l)]
    for k, i in enumerate(tools):
        num = int(re.search(r'\d+', L[i]).group())
        t = i + 1
        while not L[t].startswith('# '):
            t += 1
        title = L[t][2:].strip()
        end = tools[k + 1] if k + 1 < len(tools) else next((j for j in range(i, total) if L[j].startswith('# ') and 'Tool' not in L[j] and j > i + 40 and re.match(r'^# (PART|AFTERWORD|ACKNOW|BIBLIO|INDEX|Afterword|Acknow|A Writer)', L[j])), total)
        w = next((j for j in range(t, end) if L[j].startswith('#### WORKSHOP')), end)
        nextpart = [p for p in parts if i < p[0] < end]
        if nextpart:
            end = min(end, nextpart[0][0])
        before = paras(L[t + 1:w])
        items = paras(L[w + 1:end])
        chapter = max([p for p in parts if p[0] < i], default=(0, ''))[1]
        add('clark', str(num), title, chapter, items, before, [], i / total, kind='workshop')


# ---------- Saunders, A Swim in a Pond in the Rain: the appendices and an exercise in the text ----------
def saunders():
    L = read('saunders')
    total = len(L)
    def find(pat, start=0):
        return next(i for i in range(start, total) if re.search(pat, L[i]))
    a = find(r'^## A CUTTING EXERCISE')
    e1 = find(r'^# EXERCISE, PART 1', a); tx = find(r'^# TEXT', e1); ds = find(r'^# DISCUSSION', tx)
    e2 = find(r'^# EXERCISE, PART 2', ds); b = find(r'^## AN ESCALATION EXERCISE', e2)
    lead = find(r'that it’s all about touch')
    add('saunders', 'A', 'A Cutting Exercise', 'Appendix A', paras(L[e1 + 1:tx]), paras(L[a + 1:e1]) or paras(L[lead - 36:lead + 1]), paras(L[ds + 1:e2]) + paras(L[e2 + 1:b - 3]), a / total, drill='cut', material=paras(L[tx + 1:ds]))
    eb = find(r'^# EXERCISE', b); db = find(r'^# DISCUSSION', eb); c = find(r'^## A TRANSLATION EXERCISE', db)
    note = find(r'In Appendix B, I offer')
    add('saunders', 'B', 'An Escalation Exercise', 'Appendix B', paras(L[eb + 1:db]), paras(L[b + 1:eb]) or paras(L[note - 40:note + 1]), paras(L[db + 1:c - 3]), b / total, drill='case')
    ps = paras(L[c + 1:min(total, c + 120)])
    k = next(i for i, p in enumerate(ps) if p.startswith('A good voice-finding'))
    e = next((i for i, p in enumerate(ps) if p.startswith('Now ask yourself: As I')), k + 6)
    end = next((i for i, p in enumerate(ps) if i > e and (p.startswith('Acknowledgments') or p.startswith('ACKNOWLEDGMENTS') or 'Penguin Random House' in p)), len(ps))
    add('saunders', 'C', 'A Translation Exercise', 'Appendix C', ps[k:e + 1], ps[:k], ps[e + 1:end], c / total, drill='cards')
    x = find(r'an exercise: rewrite Section X')
    sec = max(i for i in range(0, x) if L[i].startswith('# '))
    add('saunders', 'X', 'Rewrite Section X', 'Master and Man', [L[x].strip()], paras(L[max(sec + 1, x - 60):x]), [], x / total)


# ---------- King, On Writing: the one exercise he offers ----------
def king():
    L = read('king')
    total = len(L)
    x = next(i for i, l in enumerate(L) if l.startswith('This isn’t a textbook'))
    end = next(i for i in range(x, total) if L[i].startswith('When you finish your exercise'))
    sec = max(i for i in range(0, x) if L[i].startswith('#'))
    add('king', '1', 'Situation, Not Plot', 'Toolbox', paras(L[x:end + 1]), paras(L[max(sec + 1, x - 70):x]), [], x / total)


# ---------- Kinder, 1,000 Awesome Writing Prompts ----------
def kinder():
    L = read('kinder')
    total = len(L)
    sec_title, intro = '', []
    in_intro = False
    for i, l in enumerate(L):
        s = l.strip()
        if l.startswith('# Section'):
            sec_title = re.sub(r'^# Section \d+:\s*', '', l).strip(); intro = []; in_intro = True
            if 'Thanks' in sec_title or 'Copyright' in sec_title:
                break
            continue
        m = re.match(r'^(\d+)\.\s+(.*)', s)
        if m and sec_title and 'Rambling' not in sec_title:
            in_intro = False
            add('kinder', m.group(1), '', sec_title, [m.group(2)], list(intro), [], i / total, kind='prompt')
        elif in_intro and s and not s.startswith('#') and s != 'Unknown':
            intro.append(s)


# ---------- The Pillow Book: her lists, as models ----------
def pillow():
    L = read('pillow')
    total = len(L)
    heads = [i for i, l in enumerate(L) if re.match(r'^\d+\.\s', l.strip())]
    for k, i in enumerate(heads):
        m = re.match(r'^(\d+)\.\s+(Things .*)', L[i].strip())
        if not m:
            continue
        end = heads[k + 1] if k + 1 < len(heads) else min(total, i + 40)
        add('pillow', m.group(1), m.group(2).strip(), 'Lists', [m.group(2).strip()], [], [], i / total, kind='list', material=paras(L[i + 1:end]))


for f in (leguin, clark, saunders, king, kinder, pillow):
    try:
        f()
    except Exception as e:  # one book's layout should not stop the rest
        print('skipped', f.__name__, repr(e), file=sys.stderr)

seen = {}
for e in EX:
    k = e['id']; seen[k] = seen.get(k, 0) + 1
    if seen[k] > 1:
        e['id'] = f"{k}-{seen[k]}"
by = {}
for e in EX:
    by[e['book']] = by.get(e['book'], 0) + 1
json.dump({'version': 1, 'exercises': EX}, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False)
print(json.dumps(by), len(EX), 'exercises', os.path.getsize(OUT) // 1024, 'KB')
