#!/usr/bin/env python3
"""Build Write's exercise library from your own writing books in Calibre.

    python3 -I tools/write_corpus.py

Reads two settings from STATE/settings.json: `calibre_dir` (the Calibre library) and
`write_books`, which says which Calibre book is which, as {book id: Calibre id}, for the books
engine/write_extract.py knows (leguin, clark, saunders, king, kinder, pillow). Each EPUB becomes
STATE/write/books/<book id>.txt, and the exercises go into STATE/write/corpus.json. All of it
stays in STATE: the books' text never goes into the repo.
"""
import os
import sqlite3
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
from binah import config  # noqa: E402


def main():
    s = config.settings()
    calibre, books = s.get('calibre_dir'), s.get('write_books') or {}
    if not calibre or not books:
        sys.exit('Set calibre_dir and write_books in the settings first.')
    out = config.STATE / 'write' / 'books'
    out.mkdir(parents=True, exist_ok=True, mode=0o700)
    db = sqlite3.connect(f'file:{calibre}/metadata.db?mode=ro', uri=True)
    for book, cid in books.items():
        row = db.execute("select b.path, d.name from books b join data d on d.book = b.id where b.id = ? and d.format = 'EPUB'",
                         (int(cid),)).fetchone()
        if not row:
            print('no EPUB for', book, cid, file=sys.stderr)
            continue
        dst = out / f'{book}.txt'
        subprocess.run([sys.executable, '-I', str(ROOT / 'engine' / 'write_epub.py'),
                        os.path.join(calibre, row[0], row[1] + '.epub'), str(dst)], check=True)
        os.chmod(dst, 0o600)
    corpus = config.STATE / 'write' / 'corpus.json'
    subprocess.run([sys.executable, '-I', str(ROOT / 'engine' / 'write_extract.py'), str(out), str(corpus)], check=True)
    os.chmod(corpus, 0o600)


if __name__ == '__main__':
    main()
