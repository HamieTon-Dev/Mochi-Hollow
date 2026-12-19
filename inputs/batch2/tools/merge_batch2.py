"""Add Batch 2 to the existing Mochi Hollow expansion, without replacing old asset keys.

Usage: python merge_batch2.py /path/to/current/public/assets/mochi_expansion
Run from an extracted complete Batch 2 archive. Review or commit project files first.
"""
import argparse, json, shutil
from pathlib import Path
src=Path(__file__).resolve().parents[1]/'public/assets/mochi_expansion'
p=argparse.ArgumentParser(description=__doc__);p.add_argument('target',type=Path);p.add_argument('--dry-run',action='store_true');a=p.parse_args()
dst=a.target.resolve()
def read(path):return json.loads(path.read_text())
def check(name):
    path=dst/'data'/f'{name}.json'
    if not path.exists():p.error(f'Missing original manifest {path}; this add-on requires the previous pack.')
    return read(path)
def incoming(name):return read(src/'data'/f'batch2_{name}.json')
def merge(old,new,field):
    result=list(old); seen={x[field]:x for x in old}
    for x in new:
        k=x[field]
        if k in seen:
            if x!=seen[k]:raise ValueError('Conflicting key: '+k)
        else:result.append(x);seen[k]=x
    return result
changes={}
for name,field in [('assets','key'),('animations','key'),('props','key'),('maps','id')]:
    changes[name]=merge(check(name),incoming(name),field)
pets=check('pets')
for name,values in incoming('pets').items():pets[name]=merge(pets.get(name,[]),values,'key')
changes['pets']=pets
loader=check('phaser_asset_pack')
for k,v in incoming('phaser_asset_pack').items():
    if k in loader and loader[k]!=v:raise ValueError('Conflicting group '+k)
    loader[k]=v
changes['phaser_asset_pack']=loader
media=incoming('assets')
for rec in media:
    q=src/rec['path'];t=dst/rec['path']
    if not q.is_file():raise FileNotFoundError(q)
    if t.exists() and q.read_bytes()!=t.read_bytes():raise ValueError('Conflicting file '+str(t))
print('Verified',len(media),'add-on media paths; merged sizes:',{k:len(v) for k,v in changes.items()})
if a.dry_run:raise SystemExit(0)
for rec in media:
    q=src/rec['path'];t=dst/rec['path'];t.parent.mkdir(parents=True,exist_ok=True)
    if not t.exists():shutil.copy2(q,t)
for name,v in changes.items():
    target=dst/'data'/f'{name}.json';tmp=target.with_suffix('.batch2.tmp')
    tmp.write_text(json.dumps(v,indent=2,ensure_ascii=False)+'\n');tmp.replace(target)
print('Batch 2 merged. Existing asset keys were not overwritten.')
