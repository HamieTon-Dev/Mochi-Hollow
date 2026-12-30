"""Sprout Meadow's 60 extra drawings: download the fronts (4 per PixelLab sheet) and build review sheets."""
import io, json, pathlib, sys, urllib.request, urllib.error
from concurrent.futures import ThreadPoolExecutor
from PIL import Image, ImageDraw
BASE = 'https://backblaze.pixellab.ai/file/pixellab-characters/objects/a6978ee3-1083-4343-ade4-3bd117bc6223/'
# object id -> four (tier, id, Name)
SHEETS = [
 ('5ec718bc-b5bf-4b71-b1cd-56f709189041', [(0,'daisypeep','Daisypeep'),(0,'avobun','Avobun'),(0,'cabbaa','Cabbaa'),(0,'bluesqueak','Bluesqueak')]),
 ('5a03d65e-d68f-4a1d-98cd-eb056f90df3d', [(0,'spudpup','Spudpup'),(1,'artichog','Artichog'),(1,'cornpip','Cornpip'),(1,'melonoink','Melonoink')]),
 ('61040414-ad34-4a9f-9d7d-6aa89ae49184', [(1,'kiwipeck','Kiwipeck'),(1,'aubercat','Aubercat'),(2,'lilyquack','Lilyquack'),(2,'drizzlehop','Drizzlehop')]),
 ('7b00edc5-3e7f-427a-898f-634f8b7ee6f2', [(2,'swandrop','Swandrop'),(2,'twigchew','Twigchew'),(2,'newtle','Newtle'),(2,'eucalulla','Eucalulla')]),
 ('ac4381c7-c87b-438f-8ace-82c3aa71b855', [(3,'rosedrake','Rosedrake'),(3,'plumepea','Plumepea'),(3,'flutterkit','Flutterkit'),(3,'hibiscoo','Hibiscoo')]),
 ('dce811bb-8f0f-446a-b5f7-832ffb512d52', [(3,'marimole','Marimole'),(4,'gildegoose','Gildegoose'),(4,'shagsun','Shagsun'),(4,'cheddarly','Cheddarly')]),
 ('3d72618f-fd3a-48e0-ade7-1267f08e803a', [(4,'loafhog','Loafhog'),(4,'waffleduck','Waffleduck'),(5,'gnomebear','Gnomebear'),(5,'taleowl','Taleowl')]),
 ('70d0f47d-142a-4044-8663-e26eb808f5c3', [(5,'wishcat','Wishcat'),(5,'jellycub','Jellycub'),(5,'glimmertail','Glimmertail'),(6,'anvilpup','Anvilpup')]),
 ('0cb1e318-40fa-4832-a8ee-b328378c5a02', [(6,'bronzadillo','Bronzadillo'),(6,'potortle','Potortle'),(6,'tinkerbun','Tinkerbun'),(6,'lanternbug','Lanternbug')]),
 ('c755d240-3a8c-4f2c-b7a3-cf26ae6c26e3', [(7,'stormram','Stormram'),(7,'zapgecko','Zapgecko'),(7,'bulbchick','Bulbchick'),(7,'ampillar','Ampillar')]),
 ('5f7cc269-f9ad-4c88-b624-0013f2f3fa6b', [(7,'boltrooster','Boltrooster'),(8,'crescat','Crescat'),(8,'cometfoal','Cometfoal'),(8,'starshell','Starshell')]),
 ('f279f06f-20c8-4886-8e08-a91fafade9ec', [(8,'solpeep','Solpeep'),(8,'duskpanda','Duskpanda'),(9,'ravenrose','Ravenrose'),(9,'gloomwolf','Gloomwolf')]),
 ('49c26a2b-3a16-4e55-b861-9bf321cf9fd3', [(9,'velvetspin','Velvetspin'),(9,'nightcoil','Nightcoil'),(9,'gargokit','Gargokit'),(10,'cubebun','Cubebun')]),
 ('b791b806-5213-4738-abf5-ec3c6e7f3301', [(10,'foldcrane','Foldcrane'),(10,'chestpup','Chestpup'),(10,'tickhoot','Tickhoot'),(10,'keyfox','Keyfox')]),
 ('cb6f511a-d43c-4c08-84bb-78e3b5d33255', [(11,'prismchick','Prismchick'),(11,'crystalstag','Crystalstag'),(11,'auroradrake','Auroradrake'),(11,'cosmolion','Cosmolion')]),
]
if __name__ == '__main__':
    pathlib.Path('front').mkdir(exist_ok=True)
    def get(a):
        oid, i, sid = a; p = pathlib.Path(f'front/{sid}.png')
        if p.exists(): return
        try: v = urllib.request.urlopen(urllib.request.Request(f'{BASE}{oid}/rotations/frame_{i}.png', headers={'User-Agent': 'asset-fetch'}), timeout=60).read()
        except urllib.error.HTTPError as e: return f'{sid} {e.code}'
        assert Image.open(io.BytesIO(v)).size == (128, 128), sid; p.write_bytes(v)
    with ThreadPoolExecutor(8) as ex: miss = [m for m in ex.map(get, [(o, i, s[1]) for o, l in SHEETS for i, s in enumerate(l)]) if m]
    print('missing', miss)
    L = sorted((s for _, l in SHEETS for s in l), key=lambda s: s[0])
    W = Image.new('RGB', (10 * 136, 6 * 150), (180, 208, 140)); d = ImageDraw.Draw(W)
    for n, (t, sid, name) in enumerate(L):
        p = pathlib.Path(f'front/{sid}.png'); x, y = n % 10 * 136, n // 10 * 150
        if p.exists():
            im = Image.open(p).convert('RGBA'); W.paste(im, (x + 4, y), im); b = im.getbbox()
            if min(b[0], b[1]) == 0 or max(b[2], b[3]) == 128: print('touches edge', sid, b)
        d.text((x + 6, y + 132), f'T{t} {name}', fill=(40, 30, 50))
    W.save('review.png')
