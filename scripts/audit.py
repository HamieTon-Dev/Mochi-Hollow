import csv,sys,collections,os,hashlib,json
from PIL import Image
root=sys.argv[1]
rows=list(csv.DictReader(open(os.path.join(root,'egg_manifest.csv'),encoding='utf-8')))
print('rows',len(rows),'unique idx',len({r['index'] for r in rows}))
idx=sorted(int(r['index']) for r in rows); print('idx range',idx[0],idx[-1],'contiguous',idx==list(range(len(idx))))
print('rarity',collections.Counter(r['rarity'] for r in rows).most_common())
print('motifs',collections.Counter(r['motif'] for r in rows).most_common())
names=collections.Counter(r['name'] for r in rows); d=[(n,c) for n,c in names.items() if c>1]
print('dup source names',len(d),'entries',sum(c for _,c in d),'eg',d[:5])
pages=collections.Counter(r['page'] for r in rows); print('pages',len(pages))
bad=0;hs=collections.Counter()
for r in rows:
  for k,sz in (('master_png',128),('legacy_png',48)):
    p=os.path.join(root,r[k]); im=Image.open(p)
    if im.size!=(sz,sz) or im.mode!='RGBA': bad+=1
    if k=='master_png': hs[hashlib.md5(open(p,'rb').read()).hexdigest()]+=1
print('bad png',bad,'dup hashes',sum(1 for c in hs.values() if c>1))
