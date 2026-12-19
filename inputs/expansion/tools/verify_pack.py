from pathlib import Path
import json, collections
from PIL import Image
root=Path(__file__).resolve().parents[1]/'public/assets/mochi_expansion'
def load(n): return json.loads((root/'data'/f'{n}.json').read_text())
assets=load('assets'); keys={a['key']:a for a in assets}
assert len(keys)==len(assets)
assert len({a['path'] for a in assets})==len(assets)
for a in assets:
    p=root/a['path']; assert p.is_file() and p.stat().st_size>0,p
    if a['type'] in ('image','spritesheet'):
        with Image.open(p) as im:
            assert im.size==(a['width'],a['height']),p
            im.verify()
    if a['type']=='spritesheet':
        f=a['frameConfig']; w,h=f['frameWidth'],f['frameHeight']
        assert a['width']%w==0 and a['height']%h==0,p
        assert a['frameCount']<=a['width']//w*(a['height']//h),p
anims=load('animations')
assert len({a['key'] for a in anims})==len(anims)
for a in anims:
    k=keys[a['texture']]
    assert 0<=a['start']<=a['end']<k['frameCount']
    if k['group'].startswith(('species_','directions_','concept_','pilot_')):
        with Image.open(root/k['path']).convert('RGBA') as im:
            w,h=k['frameConfig']['frameWidth'],k['frameConfig']['frameHeight']
            cols=im.width//w
            for i in range(a['start'],a['end']+1):
                x,y=(i%cols)*w,(i//cols)*h
                assert im.crop((x,y,x+w,y+h)).getchannel('A').getbbox(),(k['key'],i)
pets=load('pets')
for k in ('growthForms','juvenileDirections','conceptCandidates','pilotDirections'):
    for p in pets[k]:
        for field in ('texture','base','portrait'):
            if field in p: assert p[field] in keys,(p,field)
        assert all(c in {a['key'] for a in anims} for c in p['clips'].values())
for m in load('maps'):
    assert m['background'] in keys
    assert all(d['key'] in keys for d in m['decorations'])
    assert all(d['nestKey'] in keys for d in m.get('slots',[]))
    if 'slots' in m:
        assert len(m['slots'])==12
        assert [sum(s['unlockCapacity']<=i for s in m['slots']) for i in (2,6,12)]==[2,6,12]
for h in load('hatch_animations'):
    assert len(h['frames'])==96
    assert all(0<=f['frame']<keys[f['key']]['frameCount'] for f in h['frames'])
for a in load('third_party_sources'):
    assert (root/a['licenseFile']).exists()
    assert sum(x['group']==a['group'] for x in assets)==a['includedFiles']
print('Verified media:',len(assets),collections.Counter(a['type'] for a in assets))
print('Verified clips:',len(anims),'including',sum(a.get('method')=='phase_a_authored' for a in anims),'marked phase_a_authored')
print('Verified maps:',len(load('maps')),'hatches:',len(load('hatch_animations')))
