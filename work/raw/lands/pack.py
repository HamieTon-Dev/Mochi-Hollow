"""py pack.py <upload url> <group>...  four drawings of a group as 2x2 in 256 px, uploaded; refs go to uploads.json"""
import json,sys,io,subprocess,pathlib
from PIL import Image
J=json.load(open('jobs.json'));P=pathlib.Path('uploads.json');U=json.loads(P.read_text()) if P.exists() else {}
for g in sys.argv[2:]:
    S=Image.new('RGBA',(256,256))
    for i,n in enumerate(J[g][1].split()): S.alpha_composite(Image.open(n+'.png'),(i%2*128,i//2*128))
    S.save(f'pack_{g}.png');r=subprocess.run(['curl','-sS','-F',f'file=@pack_{g}.png',sys.argv[1]],capture_output=True,text=True).stdout;U[g]=json.loads(r)['ref'];print(g,U[g])
P.write_text(json.dumps(U,indent=0))
