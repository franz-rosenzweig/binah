"""An EPUB as plain text for Write's exercise library: the spine in order, headings marked with #.

The exercise extractor (write_extract.py) reads this layout, so it is its own small converter
rather than the passage engine's epub.py.
"""
import html
import posixpath
import re
import sys
import zipfile
from xml.etree import ElementTree as ET
def text_of(epub):
    z=zipfile.ZipFile(epub)
    cont=ET.fromstring(z.read('META-INF/container.xml'))
    opf=[e.get('full-path') for e in cont.iter() if e.tag.endswith('rootfile')][0]
    o=ET.fromstring(z.read(opf)); base=posixpath.dirname(opf)
    man={i.get('id'):i.get('href') for i in o.iter() if i.tag.endswith('item')}
    spine=[i.get('idref') for i in o.iter() if i.tag.endswith('itemref')]
    out=[]
    for s in spine:
        h=man.get(s)
        if not h: continue
        p=posixpath.normpath(posixpath.join(base,h.split('#')[0]))
        try: raw=z.read(p).decode('utf-8','ignore')
        except KeyError: continue
        raw=re.sub(r'(?is)<(script|style).*?</\1>','',raw)
        raw=re.sub(r'(?i)<(br|/p|/div|/h\d|/li|/blockquote)[^>]*>','\n',raw)
        raw=re.sub(r'(?i)<h(\d)[^>]*>',lambda m:'\n'+'#'*int(m.group(1))+' ',raw)
        t=html.unescape(re.sub(r'<[^>]+>','',raw))
        t=re.sub(r'[ \t\xa0]+',' ',t); t=re.sub(r'\n\s*\n+','\n\n',t)
        out.append(t.strip())
    return '\n\n'.join(out)


if __name__ == '__main__':
    src, dst = sys.argv[1], sys.argv[2]
    open(dst, 'w', encoding='utf-8').write(text_of(src))
