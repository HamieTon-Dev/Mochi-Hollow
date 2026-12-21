# Small pictures for the buttons at the right edge, made from our own map art. Run from game/.
from PIL import Image
A='public/assets/mochi_hollow/'; K=A+'world/kitchen/'
def fit(im,w,h,box=None):
    im=im.convert('RGBA'); im=im.crop(box) if box else im; im=im.crop(im.getbbox()); s=min(w/im.width,h/im.height)
    p=im.convert('RGBa').resize((max(1,round(im.width*s)),max(1,round(im.height*s))),Image.LANCZOS).convert('RGBA')
    p.putalpha(p.getchannel('A').point(lambda v:255 if v>110 else 0))
    o=Image.new('RGBA',(72,60)); o.paste(p,((72-p.width)//2,(60-p.height)//2)); return o
for b in ['','_petal_creek','_honey_orchard','_tide_lagoon','_starlight_grotto']: fit(Image.open(K+f'cart{b}.png'),70,60).save(K+f'side_cart{b}.png')
bear=Image.open(A+'pets/sprout_meadow/gnomebear/front_128px.png').convert('RGBA'); x0,y0,x1,y1=bear.getbbox()
fit(bear,70,60,(x0,y0,x1,y0+round((y1-y0)*0.8))).save(K+'side_eggs.png')
fit(Image.open(A+'world/sprout_meadow/props/egg_incubator.png'),60,60).save(K+'side_hatchery.png')
# the machines: first frame of the map drawing, whole
for k,n in (('capsule',0),('mart',4),('claw',4),('pusher',0)): fit(Image.open(A+f'world/machines/{k}.png').crop((256*n,0,256*n+256,256)),70,60).save(K+f'side_{k}.png')
tree=Image.open(A+'winter/tree.png'); fit(tree,70,60).save(A+'winter/side_fest.png')
