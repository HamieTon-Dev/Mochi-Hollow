"""Small Word writer for the game guide: paragraphs, tables, pictures, a filled-in contents list, header and footer. No packages besides Pillow."""
import io, re, zipfile
from datetime import date
from pathlib import Path
from xml.sax.saxutils import escape
from PIL import Image

PUBLIC = Path(__file__).resolve().parents[2] / 'public'
W = 9936                      # text width in twentieths of a point (6.9 in)
INK, BROWN, GREEN, SOFT, LINE, TINT = '3B2F3F', '8A4B2A', '3F7A3A', '75687A', 'DCCDB8', 'F6ECDC'
media, rels, cache, heads = [], [], {}, []

def run(t, b=False, i=False, color=None, size=None):
    p = ('<w:b/>' if b else '') + ('<w:i/>' if i else '') + (f'<w:color w:val="{color}"/>' if color else '') + (f'<w:sz w:val="{round(size * 2)}"/><w:szCs w:val="{round(size * 2)}"/>' if size else '')
    return f'<w:r>{f"<w:rPr>{p}</w:rPr>" if p else ""}<w:t xml:space="preserve">{escape(t)}</w:t></w:r>'

def para(body, style=None, align=None, keep=False, first='', late=''):
    """first / late: extra paragraph settings that Word wants before / after the spacing."""
    body = body if body.startswith('<') else run(body) if body else ''
    p = (f'<w:pStyle w:val="{style}"/>' if style else '') + ('<w:keepNext/>' if keep else '') + first + late + (f'<w:jc w:val="{align}"/>' if align else '')
    return f'<w:p>{f"<w:pPr>{p}</w:pPr>" if p else ""}{body}</w:p>'

def head(text, level=1, color=None, new_page=False):
    n = len(heads) + 1; heads.append((level, text))
    edge = f'<w:pBdr><w:left w:val="single" w:sz="36" w:space="6" w:color="{color}"/></w:pBdr>' if color else ''
    return para(f'<w:bookmarkStart w:id="{n}" w:name="_Toc{n:06d}"/>{run(text)}<w:bookmarkEnd w:id="{n}"/>', f'Heading{level}', first=('<w:pageBreakBefore/>' if new_page else '') + edge)

def bullet(t): return para(t, 'Bullet')

def picture(im, wide, alt, fmt='JPEG', key=None):
    """im: path or Pillow image. wide: inches."""
    key = key or (str(im) if isinstance(im, (str, Path)) else None)
    if key and (key, fmt) in cache: rid, w, h = cache[(key, fmt)]
    else:
        if isinstance(im, (str, Path)): im = Image.open(im)
        buf = io.BytesIO()
        if fmt == 'JPEG':
            most = round(wide * 230); im = im.convert('RGB')
            if im.width > most: im = im.resize((most, round(im.height * most / im.width)), Image.LANCZOS)
            im.save(buf, 'JPEG', quality=86, optimize=True)
        else: im.save(buf, 'PNG', optimize=True)
        n = len(media) + 1; rid, (w, h) = f'rIdImg{n}', im.size
        media.append((f'image{n}.{"jpg" if fmt == "JPEG" else "png"}', buf.getvalue())); rels.append((rid, media[-1][0]))
        if key: cache[(key, fmt)] = (rid, w, h)
    cx, cy = round(wide * 914400), round(wide * 914400 * h / w); picture.n += 1; alt = escape(alt, {'"': '&quot;'})
    pic = 'http://schemas.openxmlformats.org/drawingml/2006/picture'
    return (f'<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="{cx}" cy="{cy}"/><wp:docPr id="{picture.n}" name="Picture {picture.n}" descr="{alt}"/>'
            f'<a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="{pic}"><pic:pic xmlns:pic="{pic}"><pic:nvPicPr><pic:cNvPr id="{picture.n}" name="Picture {picture.n}"/><pic:cNvPicPr/></pic:nvPicPr>'
            f'<pic:blipFill><a:blip r:embed="{rid}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="{cx}" cy="{cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>')
picture.n = 0

def cell(body, w, shade='', mid=True, span=1):
    fill = f'<w:shd w:val="clear" w:color="auto" w:fill="{shade}"/>' if shade else ''
    return f'<w:tc><w:tcPr><w:tcW w:w="{w}" w:type="dxa"/>{f"<w:gridSpan w:val=\"{span}\"/>" if span > 1 else ""}{fill}<w:vAlign w:val="{"center" if mid else "top"}"/></w:tcPr>{body}</w:tc>'

def frame(widths, rows, lines, pad):
    edge = ''.join(f'<w:{s} w:val="{"single" if lines else "nil"}" w:sz="4" w:space="0" w:color="{LINE}"/>' for s in ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'])
    tall, side = pad
    return (f'<w:tbl><w:tblPr><w:tblW w:w="{W}" w:type="dxa"/><w:tblBorders>{edge}</w:tblBorders><w:tblLayout w:type="fixed"/><w:tblCellMar><w:top w:w="{tall}" w:type="dxa"/><w:left w:w="{side}" w:type="dxa"/><w:bottom w:w="{tall}" w:type="dxa"/><w:right w:w="{side}" w:type="dxa"/></w:tblCellMar></w:tblPr>'
            f'<w:tblGrid>{"".join(f"<w:gridCol w:w=\"{w}\"/>" for w in widths)}</w:tblGrid>{rows}</w:tbl>') + para('', 'Gap')

def table(widths, rows, header=True, lines=True, keep=False):
    """A cell is text, one run, a list of lines, or ready paragraphs."""
    k = W / sum(widths); widths = [round(w * k) for w in widths]; widths[-1] += W - sum(widths); x = ''
    for n, row in enumerate(rows):
        top = header and n == 0; x += f'<w:tr><w:trPr><w:cantSplit/>{"<w:tblHeader/>" if top else ""}</w:trPr>'
        for c, w in zip(row, widths, strict=True):
            if isinstance(c, list): c = ''.join(para(q, 'Cell', keep=keep) for q in c)
            elif not c.startswith('<w:p>'): c = para(run(c, b=True, color=BROWN) if top else c, 'Cell', keep=keep or top)
            x += cell(c, w, TINT if top else '', lines)
        x += '</w:tr>'
    return frame(widths, x, lines, (50 if lines else 0, 90))

def art(a, box):
    """A game picture on white: first frame of a strip, trimmed, pixel art kept sharp."""
    im = Image.open(PUBLIC / (a if isinstance(a, str) else a['path'])).convert('RGBA')
    if not isinstance(a, str) and a['frames'] > 1 and a['size']: im = im.crop((0, 0, *a['size']))
    im = im.crop(im.getchannel('A').getbbox()); z = min(box / im.width, box / im.height)
    im = im.resize((max(1, round(im.width * z)), max(1, round(im.height * z))), Image.NEAREST if z >= 1 else Image.LANCZOS)
    out = Image.new('RGB', (box, box), 'white'); out.paste(im, ((box - im.width) // 2, box - im.height), im); return out

def icon(a, wide, alt):
    return para(picture(art(a, round(wide * 200)), wide, alt, 'PNG', f'{a if isinstance(a, str) else a["path"]}@{wide}'), 'Cell', 'center')

def grid(items, cols=6):
    """items: (picture, name, italic, small text). One wide picture per row keeps the file light."""
    out, size, step = '', 192, 240 if cols < 7 else 206; k = W // cols; widths = [k] * (cols - 1) + [W - k * (cols - 1)]
    for n in range(0, len(items), cols):
        part = items[n:n + cols]; strip = Image.new('RGB', (cols * step, size + 8), 'white')
        for i, x in enumerate(part): strip.paste(art(x[0], size), (i * step + (step - size) // 2, 8))
        pic = para(picture(strip.quantize(160, dither=Image.Dither.NONE), W / 1440, ', '.join(x[1] for x in part), 'PNG'), 'Strip')
        names = ''
        for i, w in enumerate(widths):
            x = part[i] if i < len(part) else None
            names += cell((para(run(x[1], i=x[2], size=8 if len(x[1]) > 13 else None), 'Name', 'center') + (para(run(x[3], color=SOFT, size=8.5), 'Name', 'center') if x[3] else '')) if x else para('', 'Name'), w, mid=False)
        out += f'<w:tr><w:trPr><w:cantSplit/></w:trPr>{cell(pic, W, span=cols)}</w:tr><w:tr><w:trPr><w:cantSplit/></w:trPr>{names}</w:tr>'
    return frame(widths, out, False, (0, 0))

# ------------------------------------------------------------------ the file around it
def contents(pages):
    """A real Word contents list that is already filled in."""
    rows = [(n + 1, l, t) for n, (l, t) in enumerate(heads) if l <= 2]; out = ''
    mark = lambda kind: f'<w:r><w:fldChar w:fldCharType="{kind}"/></w:r>'
    for k, (n, l, t) in enumerate(rows):
        start = mark('begin') + '<w:r><w:instrText xml:space="preserve"> TOC \\o "1-2" \\h \\z \\u </w:instrText></w:r>' + mark('separate') if k == 0 else ''
        num = '<w:r><w:tab/></w:r>' + mark('begin') + f'<w:r><w:instrText xml:space="preserve"> PAGEREF _Toc{n:06d} \\h </w:instrText></w:r>' + mark('separate') + run(str(pages.get(n, 0))) + mark('end')
        out += para(f'{start}<w:hyperlink w:anchor="_Toc{n:06d}" w:history="1">{run(t)}{num}</w:hyperlink>{mark("end") if k == len(rows) - 1 else ""}', f'TOC{l}')
    return para('Contents', 'ContentsTitle') + out

NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"'
XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'

def style(i, name, size, color=INK, font='Calibri', bold=False, ital=False, before=0, after=0, line=0, keep=False, page=False, level=None, first='', tabs='', ind='', default=False):
    q = f'<w:keepNext/>' if keep else ''; q += '<w:pageBreakBefore/>' if page else ''; q += first + (f'<w:tabs>{tabs}</w:tabs>' if tabs else '')
    q += f'<w:spacing w:before="{before}" w:after="{after}"{f" w:line=\"{line}\" w:lineRule=\"auto\"" if line else ""}/>' + ind + (f'<w:outlineLvl w:val="{level}"/>' if level is not None else '')
    return (f'<w:style w:type="paragraph"{" w:default=\"1\"" if default else ""} w:styleId="{i}"><w:name w:val="{name}"/>{"" if default else "<w:basedOn w:val=\"Normal\"/>"}{"<w:next w:val=\"Normal\"/>" if level is not None else ""}<w:qFormat/><w:pPr>{q}</w:pPr>'
            f'<w:rPr><w:rFonts w:ascii="{font}" w:eastAsia="{font}" w:hAnsi="{font}" w:cs="{font}"/>{"<w:b/>" if bold else ""}{"<w:i/>" if ital else ""}<w:color w:val="{color}"/><w:sz w:val="{round(size * 2)}"/><w:szCs w:val="{round(size * 2)}"/></w:rPr></w:style>')

RIGHT = f'<w:tab w:val="right" w:pos="{W}"/>'; DOTS = f'<w:tab w:val="right" w:leader="dot" w:pos="{W}"/>'; G = 'Georgia'
STYLES = XML + f'<w:styles {NS}><w:docDefaults><w:rPrDefault><w:rPr><w:lang w:val="en-US"/></w:rPr></w:rPrDefault></w:docDefaults>' + ''.join([
    style('Normal', 'Normal', 11, after=120, line=264, default=True), style('Title', 'Title', 40, BROWN, G, True, before=240, after=60), style('Subtitle', 'Subtitle', 15, SOFT, after=240),
    style('Heading1', 'heading 1', 24, BROWN, G, True, after=160, keep=True, page=True, level=0), style('Heading2', 'heading 2', 16, BROWN, G, True, before=240, after=100, keep=True, level=1), style('Heading3', 'heading 3', 12.5, GREEN, bold=True, before=180, after=80, keep=True, level=2),
    style('Cell', 'Table text', 10, line=240), style('Name', 'Picture name', 9, after=20, line=228, ind='<w:ind w:left="50" w:right="50"/>'), style('Strip', 'Picture row', 9, keep=True, before=40, line=240), style('Gap', 'Gap', 5, after=60, line=240),
    style('Caption', 'caption', 9.5, SOFT, ital=True, before=40, after=40, line=240), style('ContentsTitle', 'Contents title', 24, BROWN, G, True, after=160, page=True),
    style('Bullet', 'List Bullet', 11, after=60, line=259, first='<w:keepLines/><w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr>'),
    style('TOC1', 'toc 1', 11.5, bold=True, before=90, after=20, line=240, tabs=DOTS), style('TOC2', 'toc 2', 11, line=240, tabs=DOTS, ind='<w:ind w:left="280"/>'),
    style('Header', 'header', 9.5, SOFT, first=f'<w:pBdr><w:bottom w:val="single" w:sz="4" w:space="4" w:color="{LINE}"/></w:pBdr>', tabs=RIGHT), style('Footer', 'footer', 9.5, SOFT)]) + '</w:styles>'
NUMBERS = XML + (f'<w:numbering {NS}><w:abstractNum w:abstractNumId="0"><w:multiLevelType w:val="hybridMultilevel"/><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="bullet"/><w:lvlText w:val="•"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="340" w:hanging="240"/></w:pPr>'
    f'<w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/><w:color w:val="{BROWN}"/></w:rPr></w:lvl></w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num></w:numbering>')

def field(c): return f'<w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> {c} </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r>{run("1")}<w:r><w:fldChar w:fldCharType="end"/></w:r>'

def save(path, main, pages, version, cover, sub='Game guide: everything in the game right now', top='Mochi Hollow™ game guide'):
    today = date.today()
    front = (para(picture(cover, 3.1, 'The main menu of Mochi Hollow'), align='center', late='<w:spacing w:before="360" w:after="240"/>') + para('Mochi Hollow™', 'Title', 'center') + para(sub, 'Subtitle', 'center')
             + para(run(f'Version {version}', b=True, color=GREEN, size=14), align='center') + para(run(f'Updated {today:%B} {today.day}, {today.year} · Melissa Hamilton', color=SOFT), align='center'))
    sect = '<w:sectPr><w:headerReference w:type="default" r:id="rIdHead"/><w:footerReference w:type="default" r:id="rIdFoot"/><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="1250" w:right="1152" w:bottom="1100" w:left="1152" w:header="560" w:footer="500" w:gutter="0"/></w:sectPr>'
    rel, pack = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'http://schemas.openxmlformats.org/package/2006'
    kinds = [('word/document.xml', 'officedocument.wordprocessingml.document.main'), *[(f'word/{f}.xml', f'officedocument.wordprocessingml.{t}') for f, t in [('styles', 'styles'), ('numbering', 'numbering'), ('header1', 'header'), ('footer1', 'footer')]], ('docProps/core.xml', 'package.core-properties')]
    parts = {
        '[Content_Types].xml': f'<Types xmlns="{pack}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="jpg" ContentType="image/jpeg"/>'
            + ''.join(f'<Override PartName="/{p}" ContentType="application/vnd.openxmlformats-{t}+xml"/>' for p, t in kinds) + '</Types>',
        '_rels/.rels': f'<Relationships xmlns="{pack}/relationships"><Relationship Id="rId1" Type="{rel}/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="{pack}/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>',
        'docProps/core.xml': f'<cp:coreProperties xmlns:cp="{pack}/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>Mochi Hollow game guide, version {version}</dc:title><dc:creator>Melissa Hamilton</dc:creator></cp:coreProperties>',
        'word/document.xml': f'<w:document {NS}><w:body>{front}{contents(pages)}{main}{sect}</w:body></w:document>',
        'word/styles.xml': STYLES, 'word/numbering.xml': NUMBERS,
        'word/header1.xml': f'<w:hdr {NS}>{para(run(top) + "<w:r><w:tab/></w:r>" + run(f"Game version {version}", b=True), "Header")}</w:hdr>',
        'word/footer1.xml': f'<w:ftr {NS}>{para(run("Page ") + field("PAGE") + run(" of ") + field("NUMPAGES"), "Footer", "center")}</w:ftr>',
        'word/_rels/document.xml.rels': f'<Relationships xmlns="{pack}/relationships">' + ''.join(f'<Relationship Id="{i}" Type="{rel}/{t}" Target="{f}"/>' for i, t, f in
            [('rIdSty', 'styles', 'styles.xml'), ('rIdNum', 'numbering', 'numbering.xml'), ('rIdHead', 'header', 'header1.xml'), ('rIdFoot', 'footer', 'footer1.xml'), *[(r, 'image', f'media/{m}') for r, m in rels]]) + '</Relationships>'}
    with zipfile.ZipFile(path, 'w', zipfile.ZIP_DEFLATED) as z:
        for k, v in parts.items(): z.writestr(k, v if v.startswith('<?xml') else XML + v)
        for k, v in media: z.writestr(f'word/media/{k}', v, zipfile.ZIP_STORED)
