# more layers: friends, flowers, branches (y counted from 560 unless noted)
import sys,re,numpy as np
S=sys.argv[1]; t=open(S+'/cut.py').read(); i=t.index('P={'); j=t.index('\n}\n',i)+3
t=t[:i]+'''P={
'bunny':[(55,115),(75,100),(100,108),(135,160),(160,135),(195,140),(200,165),(170,200),(192,235),(195,265),(250,310),(250,345),(225,372),(180,405),(0,410),(0,300),(15,290),(45,275),(40,262),(18,245),(40,240),(50,215)],
'star':[(492,118),(505,125),(512,150),(545,150),(545,165),(535,178),(552,185),(550,200),(525,200),(525,213),(508,214),(495,205),(478,214),(468,212),(470,190),(450,172),(455,160),(478,155)],
'turtle':[(575,240),(590,225),(580,205),(600,180),(625,165),(650,148),(690,143),(725,160),(742,200),(738,222),(728,245),(690,256),(655,258),(645,245),(610,250),(580,254)],
'flowersL':[(0,525),(25,540),(45,565),(75,590),(72,640),(85,680),(70,720),(0,730)],
'flowersR':[(941,520),(905,535),(870,560),(870,600),(835,630),(835,680),(870,690),(870,735),(941,735)],
}
'''+t[j:]; t=t.replace("K=3","K=3"); exec(compile(t,'cut2','exec'))
# branches: everything in the two top corners that is not sky
im=cv2.cvtColor(src,cv2.COLOR_BGR2LAB).astype(np.float32)
for n,(x0,y0,x1,y1) in {'branchL':(0,0,385,282),'branchR':(580,0,941,250)}.items():
    c=src[y0:y1,x0:x1]; b=c.astype(np.float32); hsv=cv2.cvtColor(c,cv2.COLOR_BGR2HSV)
    sky=((hsv[...,0]>=20)&(hsv[...,0]<=110)&(hsv[...,1]<70)&(hsv[...,2]>205)&(b[...,0]>205)).astype(np.uint8)
    sky|=((c.min(2)>222)&(hsv[...,1]<34)).astype(np.uint8); m=1-sky; cv2.circle(m,*((101,54),33) if n=='branchL' else ((209,14),39),1,-1); num,lab,st,_=cv2.connectedComponentsWithStats(m,connectivity=8)
    for k in range(1,num):
        if st[k,4]<500: m[lab==k]=0
    inv=1-m; num,lab,st,_=cv2.connectedComponentsWithStats(inv)
    for k in range(1,num):
        if st[k,4]<700: m[lab==k]=1
    a=cv2.GaussianBlur(m.astype(np.float32),(0,0),.9); a=np.clip((a-.55)*2.6+.2,0,1); cv2.imwrite(f'{S}/cut/{n}.png',np.dstack([c,(a*255).astype(np.uint8)]))
W=Image.new('RGB',(1500,800),(200,70,160))
for i,n in enumerate(['bunny','star','turtle','flowersL','flowersR','branchL','branchR']):
    m=Image.open(f'{S}/cut/{n}.png'); m.thumbnail((370,390)); W.paste(m,((i%4)*375,(i//4)*400),m)
W.save(S+'/cuts2.png')
