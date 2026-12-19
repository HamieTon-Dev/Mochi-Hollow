"""Stage runtime assets only, preserving namespaces and filtering manifests."""
import argparse, json, shutil
from pathlib import Path

src = Path(__file__).resolve().parents[1] / 'public/assets/mochi_expansion'
data = src / 'data'
def read(name): return json.loads((data / (name + '.json')).read_text())
assets = read('assets')
by_key = {a['key']: a for a in assets}
groups = sorted({a['group'] for a in assets})
p = argparse.ArgumentParser(description=__doc__)
p.add_argument('--list', action='store_true')
p.add_argument('--preset', choices=['vertical_slice','launch'])
p.add_argument('--group', action='append', default=[])
p.add_argument('--key', action='append', default=[])
p.add_argument('--out', type=Path)
args = p.parse_args()
if args.list:
    for g in groups: print(g, sum(a['group']==g for a in assets))
    raise SystemExit(0)
if not args.out or args.out.exists(): p.error('--out must designate a new directory')
unknown = set(args.group)-set(groups) | set(args.key)-set(by_key)
if unknown: p.error('Unknown group/key: '+', '.join(sorted(unknown)))
chosen_groups = set(args.group)
if args.preset == 'launch':
    chosen_groups.update(g for g in groups if not g.startswith(('kenney_', 'concept_')))
if args.preset == 'vertical_slice':
    chosen_groups.update(['biome_sprout_meadow','biome_nest_nook','props_illustrated','ui','ui_audio','audio','effects','species_01','species_02','portrait_01','portrait_02','directions_01','directions_02','pilot_01','eggs','hatch_sprout','intro'])
if not chosen_groups and not args.key: p.error('Select a preset, group, or key')
selected = [a for a in assets if a['group'] in chosen_groups or a['key'] in args.key]
keys = {a['key'] for a in selected}
dst = args.out / 'public/assets/mochi_expansion'
dst.mkdir(parents=True)
for a in selected:
    path = Path(a['path']); dest = dst / path
    dest.parent.mkdir(parents=True, exist_ok=True); shutil.copy2(src/path,dest)
shutil.copytree(src/'fonts',dst/'fonts')
third = [t for t in read('third_party_sources') if any(a['group']==t['group'] for a in selected)]
for t in third:
    dest = dst/t['licenseFile']; dest.parent.mkdir(parents=True,exist_ok=True)
    shutil.copy2(src/t['licenseFile'],dest)
def write(name,obj):
    (dst/'data').mkdir(exist_ok=True); (dst/'data'/(name+'.json')).write_text(json.dumps(obj,indent=2)+'\n')
write('assets',selected)
anims=[a for a in read('animations') if a['texture'] in keys]
write('animations',anims)
pets=read('pets')
for k in ('growthForms','juvenileDirections','pilotDirections','conceptCandidates'):
    pets[k]=[dict((field,val) for field,val in a.items() if field not in ('base','portrait') or val in keys) for a in pets[k] if a['texture'] in keys]
write('pets',pets)
write('props',[a for a in read('props') if a['key'] in keys])
maps=[]
for m in read('maps'):
    if m['background'] not in keys: continue
    m['decorations']=[x for x in m['decorations'] if x['key'] in keys]
    if 'slots' in m: m['slots']=[x for x in m['slots'] if x['nestKey'] in keys]
    maps.append(m)
write('maps',maps)
species={a['speciesId'] for a in pets['growthForms']}
eggs=[]
for e in read('eggs'):
    e['outcomes']=[v for v in e['outcomes'] if v in species]
    if e['key'] in keys and e['outcomes']: eggs.append(e)
write('eggs',eggs)
write('hatch_animations',[a for a in read('hatch_animations') if all(f['key'] in keys for f in a['frames'])])
pack={}
for name, section in read('phaser_asset_pack').items():
    files=[f for f in section['files'] if f.get('key') in keys]
    if files: pack[name]={**section,'files':files}
write('phaser_asset_pack',pack)
write('third_party_sources',third)
print(f'Staged {len(selected)} media files, {len(anims)} clips and {len(maps)} maps in {args.out}')
