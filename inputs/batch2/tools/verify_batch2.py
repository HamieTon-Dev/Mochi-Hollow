from pathlib import Path
import json,collections
from PIL import Image
root=Path(__file__).resolve().parents[1]/'public/assets/mochi_expansion'
load=lambda n:json.loads((root/'data'/f'batch2_{n}.json').read_text())
assets=load('assets');keys={a['key']:a for a in assets};assert len(keys)==len(assets)
assert len({a['path'] for a in assets})==len(assets)
for a in assets:
    f=root/a['path']
    with Image.open(f) as im:
        assert (im.width,im.height)==(a['width'],a['height']),f
        if 'frameConfig' in a:
            w=a['frameConfig']['frameWidth'];h=a['frameConfig']['frameHeight']
            assert im.width%w==0 and im.height%h==0 and im.width//w*im.height//h==a['frameCount']
        elif a['group']=='b2_props' or a['group'].startswith(('b2_direction','b2_walk')):
            assert im.mode=='RGBA' and im.getchannel('A').getextrema()[0]==0 and im.getchannel('A').getbbox()
    with Image.open(f) as check: check.verify()
anims=load('animations');assert len({x['key'] for x in anims})==len(anims)
for anim in anims:
    a=keys[anim['texture']]
    assert 0<=anim['start']<=anim['end']<a['frameCount']
    with Image.open(root/a['path']) as im:
        w=a['frameConfig']['frameWidth'];h=a['frameConfig']['frameHeight'];cols=im.width//w
        for i in range(anim['start'],anim['end']+1):
            x=(i%cols)*w;y=(i//cols)*h
            assert im.crop((x,y,x+w,y+h)).getchannel('A').getbbox(),anim['key']
        if 'illustrated_keyposes' in anim['method']:
            assert anim['end']-anim['start']+1==6
            assert len({im.crop((i*w,h,(i+1)*w,h*2)).tobytes() for i in range(6)})==6
maps=load('maps');assert len({m['id'] for m in maps})==len(maps)
for m in maps:
    assert m['background'] in keys
    assert all(p['key'] in keys for p in m['decorations'])
for array in load('pets').values():
    for p in array:
        assert p['texture'] in keys and p['base'] in keys
        assert set(p['clips'].values()).issubset({a['key'] for a in anims})
print('Verified',len(assets),'PNG media,',len(anims),'animation clips,',len(maps),'maps; all references and frame bounds valid.')
print('Animation methods:',collections.Counter(a['method'] for a in anims))
