import sys,cv2,numpy as np
S=sys.argv[1]; src=cv2.imread('public/assets/startup/mochi_hollow_intro.png')
K=6; X0,Y0=290,790; im=cv2.resize(src[Y0:1160,X0:610],None,fx=K,fy=K,interpolation=cv2.INTER_LANCZOS4)
im=cv2.bilateralFilter(im,11,22,9); b=cv2.GaussianBlur(im,(0,0),5); im=cv2.addWeighted(im,1.5,b,-.5,0)
# traced on a 3x view whose corner is (300,780)
T={'tail':[(200,868),(170,872),(155,905),(163,948),(192,973),(228,980),(234,962),(224,930),(230,900)],
'foot':[(545,1000),(560,1025),(590,1038),(622,1026),(645,1000),(652,975),(600,960)],
'lleaf':[(396,440),(394,385),(376,325),(341,266),(292,218),(236,189),(180,177),(125,177),(78,187),(54,212),(48,260),(57,312),(82,370),(122,416),(176,448),(232,466),(312,478),(360,470)],
'rleaf':[(487,428),(472,372),(475,312),(491,256),(521,202),(562,158),(611,126),(660,112),(696,120),(719,150),(735,200),(737,250),(722,305),(695,350),(660,385),(618,418),(578,442),(530,450)],
'body':[(398,434),(440,422),(490,424),(545,428),(590,438),(640,458),(685,488),(725,524),(752,566),(770,616),(785,613),(820,608),(853,625),(867,665),(858,715),(830,762),(788,792),(780,832),(757,885),(715,933),(660,973),(600,994),(520,1004),(446,1003),(424,1028),(393,1054),(350,1068),(310,1064),(281,1045),(268,1010),(276,974),(298,950),(240,918),(195,878),(167,822),(155,760),(161,700),(182,640),(213,578),(255,525),(312,478),(355,452)]}
def crv(p,closed=True):
    p=np.array(p,float); n=len(p); o=[]
    for i in range(n):
        a,b,c,d=p[i-1],p[i],p[(i+1)%n],p[(i+2)%n]
        for t in np.linspace(0,1,14,endpoint=False): o.append(.5*((2*b)+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
    q=np.array(o)/3+[300-X0,780-Y0]; return np.round(q*K*16).astype(np.int32)
h,w=im.shape[:2]; A=np.zeros((h,w),np.uint8); L=np.zeros((h,w),np.uint8); INK=(48,50,66)
def draw(n,cut=None):
    c=crv(T[n]); f=np.zeros((h,w),np.uint8); cv2.fillPoly(f,[c],255,cv2.LINE_AA,4); l=np.zeros((h,w),np.uint8); cv2.polylines(l,[c],True,255,30,cv2.LINE_AA,4); return f,l
B,BL=draw('body')
for n in T:
    f,l=(B,BL) if n=='body' else draw(n)
    if n!='body': l=np.where(cv2.dilate(B,np.ones((9,9)))>0,0,l).astype(np.uint8)
    else:  # no line across the leaf bases: the painting has its own there
        m=np.zeros((h,w),np.uint8)
        for k in('lleaf','rleaf'): m|=draw(k)[0]
        l=np.where(cv2.erode(m,np.ones((25,25)))>0,0,l).astype(np.uint8)
    A=np.maximum(A,np.maximum(f,l)); L=np.maximum(L,l)
a=L[...,None]/255.; out=im*(1-a)+np.array(INK)*a
cv2.imwrite(S+'/cut/hero.png',np.dstack([np.clip(out,0,255).astype(np.uint8),A]))
from PIL import Image
m=Image.open(S+'/cut/hero.png'); W=Image.new('RGB',(1000,1150),(225,120,150)); m=m.resize((m.width//2,m.height//2),3); W.paste(m,(20,20),m); W.save(S+'/hero_prev.png'); print(m.size)
