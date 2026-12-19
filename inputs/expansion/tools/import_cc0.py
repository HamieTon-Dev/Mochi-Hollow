from pathlib import Path
import json, zipfile, re, hashlib, sys
from PIL import Image
ROOT=Path(__file__).resolve().parent.parent
A=ROOT/'public/assets/mochi_expansion'
src=Path(sys.argv[1])
assets=json.loads((A/'data/assets.json').read_text())
packs=json.loads((A/'data/phaser_asset_pack.json').read_text())
sources=[]
specs=[
('kenney_interface','kenney_interface.zip','Kenney Interface Sounds','https://github.com/Calinou/kenney-interface-sounds/archive/master.zip',lambda n:n.lower().endswith('.wav')),
('kenney_particles','kenney_particles.zip','Kenney Particle Pack','https://github.com/Calinou/kenney-particle-pack/archive/master.zip',lambda n:n.lower().endswith('.png')),
('kenney_ui','ui-pack.zip','Kenney UI Pack','https://raw.githubusercontent.com/bill2432/kenney-2d-mirror/main/packs/ui-pack.zip',lambda n:n.startswith('PNG/') and '/Default/' in n and n.lower().endswith('.png')),
('kenney_foliage','foliage-pack.zip','Kenney Foliage Pack','https://raw.githubusercontent.com/bill2432/kenney-2d-mirror/main/packs/foliage-pack.zip',lambda n:n.startswith('PNG/Default size/') and n.lower().endswith('.png'))
]
for ident,file,title,url,filterfn in specs:
    archive=src/file
    if not archive.is_file():continue
    dest=A/'third_party'/ident;dest.mkdir(parents=True,exist_ok=True)
    with zipfile.ZipFile(archive) as z:
        lic=[n for n in z.namelist() if n.lower().endswith('license.txt')]
        assert lic
        license_text=z.read(lic[0]);assert b'CC0' in license_text
        (dest/'LICENSE.txt').write_bytes(license_text)
        out=[]
        for n in z.namelist():
            if not filterfn(n):continue
            path=Path(n);fname=path.name
            if ident=='kenney_ui':fname=path.parts[1].lower()+'_'+fname
            safe=re.sub(r'[^a-zA-Z0-9_.-]','_',fname)
            target=dest/safe;target.write_bytes(z.read(n))
            key='mh_cc0_'+ident+'_'+target.stem
            assert not any(a['key']==key for a in assets)
            typ='audio' if target.suffix.lower()=='.wav' else 'image'
            rec={'key':key,'path':target.relative_to(A).as_posix(),'type':typ,'group':ident,'source':'third_party_CC0_1.0'}
            if typ=='image':
                with Image.open(target) as im:rec.update(width=im.width,height=im.height)
            out.append({'key':key,'type':typ,'url':('assets/mochi_expansion/'+rec['path']) if typ=='image' else ['assets/mochi_expansion/'+rec['path']]})
            assets.append(rec)
        packs[ident]={'files':out}
        sources.append({'name':title,'group':ident,'archiveSource':url,'archiveSHA256':hashlib.sha256(archive.read_bytes()).hexdigest(),'license':'CC0-1.0','licenseFile':str((dest/'LICENSE.txt').relative_to(A)),'includedFiles':len(out),'note':'Selected PNG or WAV originals, repackaged without source code.'})
        print(title,len(out))
(A/'data/assets.json').write_text(json.dumps(assets,indent=2)+'\n')
(A/'data/phaser_asset_pack.json').write_text(json.dumps(packs,indent=2)+'\n')
(A/'data/third_party_sources.json').write_text(json.dumps(sources,indent=2)+'\n')
