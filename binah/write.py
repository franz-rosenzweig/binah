"""Write: the writing exercises from your own writing books, and a page to write each one on.

The exercise library is built from your own books (tools/write_corpus.py) into STATE/write,
which never goes into git, like the passages. What you write goes into a folder of Markdown
files (the `write_pages_dir` setting, e.g. a folder in an Obsidian vault) as Moshe sheets:
typed pages as text, handwritten pages with their ink as an Excalidraw drawing and an SVG.

    STATE/write/corpus.json   the exercises, with the books' own text before and after each
    STATE/write/books/        the books as plain text (only the corpus build reads them)
    STATE/write/drafts.json   a typed page in progress, per exercise
    STATE/write/ink/<ex>.json a handwritten page in progress, per exercise

Every route here needs the login; app.py includes the router behind it.
"""
import gzip
import json
import os
import re
import subprocess
import threading
import time
import urllib.parse
import urllib.request
from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo

from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import JSONResponse, Response

from . import config

router = APIRouter(prefix='/api/write')
DIR = config.STATE / 'write'
EX_ID = re.compile(r'^[a-z]+-[A-Za-z0-9.\-]+$')
LOCK = threading.Lock()


def _now():
    """The time where you live (the home_tz setting), as Binah's day goes: a page's date, Today's page."""
    return datetime.now(ZoneInfo(config.settings().get('home_tz') or 'UTC')).replace(tzinfo=None)


def pages_dir():
    d = config.settings().get('write_pages_dir') or ''
    return os.path.realpath(d) if d else ''


def _read_json(path, default):
    try:
        with open(path, encoding='utf-8') as f:
            return json.load(f)
    except (FileNotFoundError, ValueError):
        return default


def _write_json(path, data):
    os.makedirs(os.path.dirname(path), mode=0o700, exist_ok=True)
    tmp = str(path) + '.tmp'
    with open(tmp, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False)
    os.replace(tmp, path)


def _ex(ex):
    if not EX_ID.match(ex or ''):
        raise HTTPException(400, 'bad exercise')
    return ex


# ── the library ──

_corpus = {'mtime': 0, 'raw': b'', 'gz': b'', 'data': None}


def corpus():
    path = DIR / 'corpus.json'
    try:
        m = os.path.getmtime(path)
    except OSError:
        raise HTTPException(404, 'No exercise library yet. Build it with tools/write_corpus.py.')
    if m != _corpus['mtime']:
        raw = path.read_bytes()
        _corpus.update(mtime=m, raw=raw, gz=gzip.compress(raw, 6), data=json.loads(raw))
    return _corpus


@router.get('/corpus')
def get_corpus(request: Request):
    c = corpus()
    if 'gzip' in (request.headers.get('accept-encoding') or ''):
        return Response(c['gz'], media_type='application/json', headers={'Content-Encoding': 'gzip'})
    return Response(c['raw'], media_type='application/json')


# ── pages, as Moshe sheets ──

def safe_name(s):
    s = re.sub(r'[\\/:*?"<>|#^\[\]]+', ' ', s or '').strip()
    return re.sub(r'\s+', ' ', s)[:90].rstrip(' .') or 'Untitled'


def inside_pages(rel):
    root = pages_dir()
    if not root:
        raise HTTPException(409, 'No folder for pages yet: set write_pages_dir in the settings.')
    full = os.path.realpath(os.path.join(root, rel or ''))
    if not full.startswith(root + os.sep):
        raise HTTPException(400, 'outside the pages folder')
    return full


def front_matter(text):
    if not text.startswith('---\n'):
        return {}, text
    end = text.find('\n---\n', 4)
    if end < 0:
        return {}, text
    fm = {}
    for line in text[4:end].split('\n'):
        m = re.match(r'^([A-Za-z][\w-]*):\s*(.*)$', line)
        if m:
            fm[m.group(1)] = m.group(2).strip()
    return fm, text[end + 5:]


def fm_text(fm):
    return '---\n' + ''.join(f'{k}: {v}\n' for k, v in fm.items() if v not in (None, '')) + '---\n'


def page_info(rel):
    with open(inside_pages(rel), encoding='utf-8') as f:
        fm, body = front_matter(f.read())
    if not fm.get('kulmus'):       # the exercise's id; the key is the app's old name, kept so old pages still count
        return None
    m = re.search(r'!\[[^\]]*\]\(([^)]+\.svg)\)', body)
    svg = os.path.join(os.path.dirname(rel), urllib.parse.unquote(m.group(1))) if m else None
    return {
        'path': rel, 'ex': fm.get('kulmus'), 'book': fm.get('book', ''), 'title': fm.get('exercise', ''),
        'date': (fm.get('created') or '')[:10], 'words': int(fm.get('words') or 0), 'mins': int(fm.get('minutes') or 0),
        'mode': 'pen' if fm.get('ink') else 'keys', 'revisit': fm.get('revisit') or None, 'svg': svg,
    }


def list_pages():
    root = pages_dir()
    out = []
    if not root or not os.path.isdir(root):
        return out
    for dirpath, dirs, files in os.walk(root):
        dirs[:] = [d for d in dirs if not d.startswith(('_', '.'))]
        for f in files:
            if f.endswith('.md') and not f.startswith('.'):
                rel = os.path.relpath(os.path.join(dirpath, f), root)
                try:
                    info = page_info(rel)
                except (OSError, ValueError, HTTPException):
                    info = None
                if info:
                    info['t'] = os.path.getmtime(os.path.join(dirpath, f))
                    out.append(info)
    out.sort(key=lambda p: (p['date'], p['t']), reverse=True)
    return out


def page_body(rel):
    with open(inside_pages(rel), encoding='utf-8') as f:
        fm, body = front_matter(f.read())
    return re.sub(r'^\s*# [^\n]*\n', '', body, count=1).strip()


def save_page(p):
    ex, book, title = _ex(p.get('ex', '')), safe_name(p.get('bookTitle')), safe_name(p.get('title'))
    now = _now()
    folder = inside_pages(book)
    os.makedirs(folder, exist_ok=True)
    base = f'{now:%Y-%m-%d} {title}'
    name, n = base, 2
    while os.path.exists(os.path.join(folder, name + '.md')):
        name = f'{base} {n}'; n += 1
    stamp = now.strftime('%Y-%m-%dT%H:%M')
    fm = {'created': stamp, 'updated': stamp, 'kulmus': ex, 'book': p.get('bookTitle', ''), 'exercise': p.get('title', ''),
          'minutes': int(p.get('mins') or 0)}
    if p.get('revisit', True):
        fm['revisit'] = (_now().date() + timedelta(days=7)).isoformat()
    if p.get('mode') == 'pen':
        media = os.path.join(folder, '_media')
        os.makedirs(media, exist_ok=True)
        with open(os.path.join(media, name + '.excalidraw.md'), 'w', encoding='utf-8') as f:
            f.write(p.get('ink') or '')
        with open(os.path.join(media, name + '.svg'), 'w', encoding='utf-8') as f:
            f.write(p.get('svg') or '')
        fm = {'ink': f'_media/{name}.excalidraw.md', **fm}
        body = f'# {p.get("title", "")}\n![Handwriting](_media/{urllib.parse.quote(name)}.svg)\n'
    else:
        text = (p.get('text') or '').strip()
        fm['words'] = len(re.findall(r"[A-Za-zÀ-ɏ֐-׿’'-]+", text))
        body = f'# {p.get("title", "")}\n\n{text}\n'
    with open(os.path.join(folder, name + '.md'), 'w', encoding='utf-8') as f:
        f.write(fm_text(fm) + body)
    return page_info(os.path.relpath(os.path.join(folder, name + '.md'), pages_dir()))


def set_revisit(rel, when):
    path = inside_pages(rel)
    with open(path, encoding='utf-8') as f:
        fm, body = front_matter(f.read())
    if when:
        fm['revisit'] = when
    else:
        fm.pop('revisit', None)
    fm['updated'] = _now().strftime('%Y-%m-%dT%H:%M')
    with open(path, 'w', encoding='utf-8') as f:
        f.write(fm_text(fm) + body)
    return page_info(rel)


async def _body(request):
    try:
        return await request.json()
    except ValueError:
        return {}


@router.get('/pages')
def get_pages():
    return list_pages()


@router.post('/pages')
async def new_page(request: Request):
    data = await _body(request)
    with LOCK:
        return save_page(data)


@router.get('/page')
def get_page(path: str):
    try:
        info = page_info(path)
    except OSError:
        info = None
    if not info:
        raise HTTPException(404, 'not a practice page')
    info['text'] = page_body(path) if info['mode'] == 'keys' else ''
    return info


@router.patch('/page')
async def patch_page(request: Request):
    data = await _body(request)
    when = data.get('revisit')
    if when is not None and not re.match(r'^\d{4}-\d{2}-\d{2}$', str(when)):
        raise HTTPException(400, 'bad date')
    with LOCK:
        info = set_revisit(data.get('path', ''), when)
    if not info:
        raise HTTPException(404, 'not a practice page')
    return info


@router.get('/media')
def media(path: str):
    full = inside_pages(path)
    if not full.endswith('.svg') or not os.path.isfile(full):
        raise HTTPException(404)
    with open(full, 'rb') as f:
        return Response(f.read(), media_type='image/svg+xml')


# ── a page in progress: the typed draft and the ink, per exercise ──

@router.get('/draft')
def get_draft(ex: str):
    return _read_json(DIR / 'drafts.json', {}).get(_ex(ex), {'text': '', 't': 0})


@router.put('/draft')
async def put_draft(ex: str, request: Request):
    _ex(ex)
    data = await _body(request)
    with LOCK:
        d = _read_json(DIR / 'drafts.json', {})
        d[ex] = {'text': str(data.get('text', ''))[:200000], 't': time.time()}
        _write_json(DIR / 'drafts.json', d)
    return {'ok': True}


@router.get('/ink')
def get_ink(ex: str):
    return _read_json(DIR / 'ink' / (_ex(ex) + '.json'), {'strokes': [], 't': 0})


@router.put('/ink')
async def put_ink(ex: str, request: Request):
    _ex(ex)
    data = await _body(request)
    with LOCK:
        _write_json(DIR / 'ink' / (ex + '.json'), {'strokes': data.get('strokes', []),
                                                   'pages': max(1, min(200, int(data.get('pages') or 1))), 't': time.time()})
    return {'ok': True}


# ── reading a page aloud, with Kokoro ──

_kokoro = {'url': '', 't': 0}


def kokoro_url():
    url = config.settings().get('kokoro_url') or ''
    if url:
        return url.rstrip('/')
    if _kokoro['url'] and time.time() - _kokoro['t'] < 600:
        return _kokoro['url']
    try:   # a kokoro-tts container on this machine, found by name
        ip = subprocess.run(['docker', 'inspect', '-f', '{{range .NetworkSettings.Networks}}{{.IPAddress}} {{end}}', 'kokoro-tts'],
                            capture_output=True, text=True, timeout=10).stdout.split()
    except (OSError, subprocess.SubprocessError):
        ip = []
    _kokoro.update(url=f'http://{ip[0]}:8880' if ip else '', t=time.time())
    return _kokoro['url']


@router.post('/speak')
async def speak(request: Request):
    data = await _body(request)
    base = kokoro_url()
    if not base:
        raise HTTPException(503, 'no voice here')
    body = json.dumps({'model': 'kokoro', 'input': str(data.get('text', ''))[:4000],
                       'voice': config.settings().get('kokoro_voice') or 'af_heart', 'response_format': 'mp3', 'speed': 1.0}).encode()
    req = urllib.request.Request(base + '/v1/audio/speech', data=body, headers={'Content-Type': 'application/json'})
    try:
        with urllib.request.urlopen(req, timeout=120) as r:
            return Response(r.read(), media_type='audio/mpeg')
    except OSError:
        raise HTTPException(503, 'the voice is not answering')


# ── today's page, for the daily edition ──

BOOK_TITLES = {'leguin': 'Steering the Craft', 'clark': 'Writing Tools', 'saunders': 'A Swim in a Pond in the Rain',
               'king': 'On Writing', 'kinder': '1,000 Awesome Writing Prompts', 'pillow': 'The Pillow Book'}
WARM_UPS = ('kinder', 'pillow')


def _card(e, done):
    return {'ex': e['id'], 'title': e.get('title') or '', 'book': BOOK_TITLES.get(e['book'], e['book']),
            'chapter': e.get('chapter') or '', 'minutes': 10 if e['book'] in WARM_UPS else 20, 'done': done}


def today_page(day=None):
    """Today's page: from a different book each day, the first exercise in it not written yet.
    Once a page has been written today, that's today's page, done. None without a library."""
    try:
        data = corpus()['data']
    except HTTPException:
        return None
    exs = data.get('exercises', [])
    by_id = {e['id']: e for e in exs}
    d = day or _now().date()
    pages = list_pages()
    today = next((p for p in pages if p['date'] == d.isoformat() and p['ex'] in by_id
                  and by_id[p['ex']]['book'] not in WARM_UPS), None)
    if today:
        return _card(by_id[today['ex']], True)
    done = {p['ex'] for p in pages}
    books = []
    for e in exs:
        if e['book'] not in books and e['book'] not in WARM_UPS:
            books.append(e['book'])
    n = (d - date(1970, 1, 1)).days       # as the Desk counts its days (web/write/js/views.js)
    for i in range(len(books)):
        b = books[(n + i) % len(books)]
        e = next((x for x in exs if x['book'] == b and x['id'] not in done), None)
        if e:
            return _card(e, False)
    return None
