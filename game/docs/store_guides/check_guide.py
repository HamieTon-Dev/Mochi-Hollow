# Checks a store guide: the text lengths Apple limits (30 for a display name, 45 for a description), and that the PDF carries every link of the page.
# Usage: py -3 -I check_guide.py apple_purchases.html "<the PDF>"
import sys, re, html
src = open(sys.argv[1], encoding='utf-8').read()
bad = 0
for row in re.findall(r'<tr>(.*?)</tr>', src, re.S):
    cells = [html.unescape(re.sub(r'<[^>]+>', '', c)).strip() for c in re.findall(r'<td[^>]*>(.*?)</td>', row, re.S)]
    if len(cells) == 5 and re.fullmatch(r'[a-z0-9_]+', cells[0]):
        ok = len(cells[3]) <= 30 and len(cells[4]) <= 45 and len(cells[1]) <= 64
        bad += not ok
        print(f"{'ok ' if ok else 'BAD'} {cells[0]:24} name {len(cells[3]):2}  description {len(cells[4]):2}  {cells[4]}")
hrefs = [html.unescape(h) for h in re.findall(r'<a [^>]*href="([^"]+)"', src)]
ext = [h for h in hrefs if h.startswith('http')]
print('links in the page:', len(hrefs), 'outside:', len(ext), 'different:', len(set(ext)), 'inside the document:', len(hrefs) - len(ext))
if len(sys.argv) > 2:
    pdf = open(sys.argv[2], 'rb').read()
    uris = [u.decode('latin-1') for u in re.findall(rb'/URI \(((?:[^()\\]|\\.)*)\)', pdf)]
    uris = [re.sub(r'\\(.)', r'\1', u) for u in uris]
    print('links in the PDF:', len(uris), 'different:', len(set(uris)), 'pages:', len(re.findall(rb'/Type /Page\b', pdf)))
    miss = sorted(set(ext) - set(uris)); extra = sorted(set(uris) - set(ext))
    print('missing from the PDF:', miss); print('only in the PDF:', extra)
    print('internal jumps:', len(re.findall(rb'/Dest ', pdf)) + len(re.findall(rb'/S /GoTo', pdf)))
    if len(sys.argv) > 3: open(sys.argv[3], 'w', encoding='utf-8').write('\n'.join(sorted(set(uris))))
sys.exit(1 if bad else 0)
