"""Install a biome's finished Mochi art.  install_species.py [--check] <spec.json> <raw_dir>
raw_dir holds front/<concept>.png and idle/<concept>_<1..7>.png (128x128, transparent background).
Writes pets/<biome>/<id>/{front_128px,idle_4x2_128px}.png and src/data/species_<biome>.json.
Everything is checked first: one problem anywhere and all problems are listed, nothing is written, exit code 1.
--check only reports. Entries without options reuse a pilot Mochi's existing art (PILOTS)."""
import argparse, json, math, pathlib, re, sys
from PIL import Image

# id -> (the one roster slot it belongs to, art folder). The Title screen always needs these three.
PILOTS = {'sproutbun': ('sprout_meadow', 'T00-00', 'pet_00_sproutbun'),
          'bubblefin': ('tide_lagoon', 'T02-00', 'pet_02_bubblefin'),
          'honeybop': ('honey_orchard', 'T04-01', 'pet_04_honeybop')}
ROOT = pathlib.Path(__file__).resolve().parent.parent
PETS, DATA = ROOT / 'public/assets/mochi_hollow/pets', ROOT / 'src/data'
problems, warnings = [], []


def finish_if_bad():
    for w in warnings: print('warning:', w)
    if problems:
        print(f'\nNOT READY: {len(problems)} problem(s), nothing written')
        for p in problems: print('  -', p)
        sys.exit(1)


def load_json(path):
    try: return json.loads(pathlib.Path(path).read_text(encoding='utf-8'))
    except (OSError, ValueError) as e: problems.append(f'cannot read {path}: {e}')


def load_art(path):
    """The 128x128 RGBA image, or None (missing, or bad and noted as a problem)."""
    if not path.is_file(): return None  # the caller lists missing files, one line per Mochi
    label = f'{path.parent.name}/{path.name}'
    try: im = Image.open(path).convert('RGBA')
    except Exception as e: problems.append(f'{label} is not a readable image: {e}'); return None
    if im.size != (128, 128): problems.append(f'{label} is {im.width}x{im.height}, not 128x128'); return None
    lo, hi = im.getchannel('A').getextrema()
    if hi == 0: problems.append(f'{label} is blank'); return None
    if lo == 255: problems.append(f'{label} has no transparent background'); return None
    return im


def check_options(who, o):
    is_frame = lambda n: type(n) is int and 1 <= n <= 7
    bad = []
    if set(o) - {'blink', 'skip', 'left'}: bad.append(f'unknown options {sorted(set(o) - {"blink", "skip", "left"})}')
    if 'blink' not in o: bad.append('blink (the eyes-closed frame, 1-7) is not filled in')
    elif not is_frame(o['blink']): bad.append('blink must be the eyes-closed frame, 1-7')
    skip = o.get('skip', [])
    if not isinstance(skip, list) or not all(map(is_frame, skip)): bad.append('skip must be a list of frames 1-7')
    elif len(set(skip)) > 2: bad.append('skip leaves fewer than 6 idle frames')
    if type(o.get('left', False)) is not bool: bad.append('left must be true or false')
    problems.extend(f'{who}: {b}' for b in bad)
    return not bad


def used_elsewhere(biome):
    """{id: where}, {name: where} over every other biome, installed or still only a spec."""
    ids, names = {}, {}
    def add(sid, name, where): ids.setdefault(sid, where); names.setdefault(name, where)
    for p in sorted(DATA.glob('species_*.json')):
        if p.stem != f'species_{biome}':
            for s in load_json(p) or []: add(s['id'], s['name'], p.name)
    for p in sorted((ROOT / 'tools/roster').glob('*.json')):
        if p.stem == biome: continue
        try:
            for s in json.loads(p.read_text(encoding='utf-8'))['species']: add(s[1], s[2], f'tools/roster/{p.name}')
        except Exception as e: warnings.append(f'tools/roster/{p.name} not compared for shared ids: {e!r}')
    return ids, names


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('spec', type=pathlib.Path); ap.add_argument('raw_dir', type=pathlib.Path)
    ap.add_argument('--check', action='store_true', help='report only, write nothing')
    a = ap.parse_args()
    spec, proposal = load_json(a.spec), load_json(ROOT / 'docs/roster_proposal.json')
    finish_if_bad()
    picks, biome = proposal['picks'], spec.get('biome') if isinstance(spec, dict) else None
    biomes = [b for b in picks if b != 'spare']
    if biome not in biomes: problems.append(f'spec biome is {biome!r}, expected one of {", ".join(biomes)}'); finish_if_bad()
    if a.spec.stem != biome: warnings.append(f'{a.spec.name} describes {biome}')

    # ---- roster: the approved concepts, in the approved order (the order decides which egg hatches what)
    entries = []
    for n, s in enumerate(spec.get('species') or []):
        if isinstance(s, list) and len(s) in (3, 4) and all(isinstance(x, str) and x for x in s[:3]) and (len(s) == 3 or isinstance(s[3], dict)):
            entries.append((s[0], s[1], s[2], s[3] if len(s) == 4 else None))
        else: problems.append(f'species entry {n + 1} must be ["Txx-yy", "id", "Name", {{options}}]: {json.dumps(s)}')
    want, got = [i for t in range(12) for i in picks[biome][str(t)]], [e[0] for e in entries]
    for c in want:
        if c not in got: problems.append(f'{c} has no entry in the spec')
    for c in dict.fromkeys(got):
        if c not in want: problems.append(f'{c} is not in the approved {biome} roster')
        if got.count(c) > 1: problems.append(f'{c} is listed {got.count(c)} times')
    if sorted(got) == sorted(want) and got != want:
        problems.append('order differs from the approved roster: ' + ', '.join(f'place {n + 1} is {g}, should be {w}' for n, (g, w) in enumerate(zip(got, want)) if g != w))

    # ---- ids and names
    other_ids, other_names = used_elsewhere(biome); seen_ids, seen_names = {}, {}
    for c, sid, name, _ in entries:
        if not re.fullmatch(r'[a-z][a-z0-9_]*', sid): problems.append(f'{c}: id {sid!r} must be lower-case letters, digits or _')
        if sid in seen_ids: problems.append(f'{c}: id {sid!r} already used by {seen_ids[sid]}')
        if name in seen_names: problems.append(f'{c}: name {name!r} already used by {seen_names[name]}')
        if sid in other_ids: problems.append(f'{c}: id {sid!r} already used in another biome ({other_ids[sid]})')
        if name in other_names and sid not in other_ids: warnings.append(f'{c}: name {name!r} also used in {other_names[name]}')
        seen_ids.setdefault(sid, c); seen_names.setdefault(name, c)

    # ---- art
    out, images = [], {}
    for c, sid, name, o in entries:
        if c not in want: continue
        e = {'id': sid, 'name': name, 'concept': c, 'tier': int(c[1:3])}; out.append(e); who = f'{c} {sid}'
        slot = next((p for p, (b, k, _) in PILOTS.items() if (b, k) == (biome, c)), None)
        if sid in PILOTS or slot:
            if sid != slot: problems.append(f'{who}: ' + (f'this place belongs to the pilot {slot!r}' if slot else f'{sid!r} is a pilot and belongs to {PILOTS[sid][0]} {PILOTS[sid][1]}'))
            elif o is not None: problems.append(f'{who}: reuses the pilot art, so it must have no options')
            elif not (PETS / PILOTS[sid][2] / 'south/rotation_128px.png').is_file(): problems.append(f'{who}: pilot art missing, pets/{PILOTS[sid][2]}/south/rotation_128px.png')
            continue
        files = [a.raw_dir / f'front/{c}.png'] + [a.raw_dir / f'idle/{c}_{n}.png' for n in range(1, 8)]
        if not files[0].is_file(): problems.append(f'{who}: missing front/{c}.png')
        if gone := [str(n) for n in range(1, 8) if not files[n].is_file()]: problems.append(f'{who}: missing idle/{c}_<n>.png, n = {", ".join(gone)}')
        F = [load_art(f) for f in files]
        if o is None: problems.append(f'{who}: no options (blink, skip, left); only pilots may leave them out'); continue
        if not check_options(who, o) or None in F: continue
        sh = Image.new('RGBA', (512, 256))
        for n, f in enumerate(F): sh.paste(f, (n % 4 * 128, n // 4 * 128))
        images[sid] = (F[0], sh); x0, y0, x1, y1 = F[0].getbbox()
        e['front'] = {'feet': y1 - 1, 'height': y1 - y0, 'scale': round(min(1, max(.75, math.sqrt(8225 / ((x1 - x0) * (y1 - y0))))), 2),
                      'blink': o['blink'], 'frames': [n for n in range(8) if n not in o.get('skip', [])], 'left': o.get('left', False)}
    if (PETS / biome).is_dir():
        for d in sorted((PETS / biome).iterdir()):
            if d.is_dir() and d.name not in seen_ids: warnings.append(f'pets/{biome}/{d.name} is not in this spec; left alone')
    finish_if_bad()
    print(f'{biome}: {len(out)} species, {len(images)} with new art')
    if a.check: print('READY (check only, nothing written)'); return

    # ---- write; the JSON goes last, so the game never sees a species without its art
    for sid, (front, sheet) in images.items():
        d = PETS / biome / sid; d.mkdir(parents=True, exist_ok=True)
        front.save(d / 'front_128px.png', optimize=True); sheet.save(d / 'idle_4x2_128px.png', optimize=True)
    (DATA / f'species_{biome}.json').write_text('[\n' + ',\n'.join(json.dumps(e) for e in out) + '\n]\n', encoding='utf-8')
    print('INSTALLED')
    if not re.search(rf"^import .*species_{biome}\.json", (DATA / 'species.ts').read_text(encoding='utf-8'), re.M):
        print(f'Now switch it on: uncomment the two {biome} lines in src/data/species.ts')


if __name__ == '__main__': main()
