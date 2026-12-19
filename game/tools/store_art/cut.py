# cut the characters out of the painting at 3x size
import sys,cv2,numpy as np
from concurrent.futures import ThreadPoolExecutor
S=sys.argv[1]; src=cv2.imread('public/assets/startup/mochi_hollow_intro.png'); K=3
P={ # rough outlines, painting pixels with y counted from 560
'sprout':[(308,290),(345,270),(400,295),(435,340),(455,345),(460,300),(500,258),(545,252),(553,300),(540,350),(520,372),(555,420),(590,422),(598,450),(570,500),(550,540),(525,560),(520,580),(480,582),(440,575),(405,585),(380,565),(382,548),(355,545),(348,510),(345,460),(370,400),(395,378),(350,368),(318,335)],
'bubble':[(165,400),(200,388),(242,400),(245,440),(290,470),(325,462),(336,500),(318,550),(290,600),(245,625),(235,655),(180,655),(165,632),(120,642),(108,615),(125,595),(75,588),(48,545),(52,505),(95,495),(130,455),(170,445)],
'honey':[(640,420),(690,392),(728,415),(735,432),(775,440),(805,422),(842,450),(838,490),(822,505),(826,545),(828,585),(808,612),(778,640),(768,675),(725,672),(722,645),(680,645),(635,648),(622,600),(605,545),(588,515),(600,485),(650,455)],
'nest':[(265,650),(300,615),(350,618),(390,640),(405,600),(455,580),(505,600),(525,630),(580,610),(630,640),(645,680),(690,660),(710,690),(760,715),(775,760),(815,810),(822,850),(770,862),(700,872),(600,868),(500,880),(400,878),(300,880),(200,872),(115,860),(112,820),(135,760),(190,710),(222,690),(240,645)],
'mushroom':[(228,185),(255,140),(290,108),(335,120),(345,145),(385,180),(378,212),(365,215),(378,250),(320,256),(258,252),(268,222),(235,222)],
'fox':[(700,285),(740,245),(762,195),(795,235),(845,220),(865,222),(860,265),(890,260),(926,300),(922,340),(890,375),(860,385),(760,382),(715,372),(715,345),(730,325),(705,310)],
}
def one(n):
    p=np.array(P[n],np.float32); x0,y0=(p.min(0)-14).astype(int); x1,y1=(p.max(0)+14).astype(int); x0=max(x0,0); x1=min(x1,941)
    im=src[y0+560:y1+560,x0:x1]; im=cv2.resize(im,None,fx=K,fy=K,interpolation=cv2.INTER_CUBIC); im=cv2.bilateralFilter(im,7,18,5)
    q=((p-[x0,y0])*K).astype(np.int32); m=np.zeros(im.shape[:2],np.uint8); cv2.fillPoly(m,[q],1)
    k=lambda r: cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(2*r+1,2*r+1))
    out=cv2.dilate(m,k(5*K)); inn=cv2.erode(m,k((22 if n!='nest' else 12)*K)); g=np.where(out==0,0,np.where(inn==1,1,np.where(m==1,3,2))).astype(np.uint8)
    h=cv2.resize(im,None,fx=.5,fy=.5,interpolation=cv2.INTER_AREA); gh=g[::2,::2][:h.shape[0],:h.shape[1]].copy()
    cv2.setRNGSeed(1); cv2.grabCut(h,gh,None,np.zeros((1,65)),np.zeros((1,65)),6,cv2.GC_INIT_WITH_MASK)
    a=((gh==1)|(gh==3)).astype(np.uint8); a=cv2.morphologyEx(a,cv2.MORPH_CLOSE,k(6)); a=cv2.morphologyEx(a,cv2.MORPH_OPEN,k(3))
    c,_=cv2.findContours(a,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE); a[:]=0; cv2.drawContours(a,[max(c,key=cv2.contourArea)],-1,1,-1)
    a=cv2.resize(a.astype(np.float32),(im.shape[1],im.shape[0]),interpolation=cv2.INTER_LINEAR); a=cv2.GaussianBlur(a,(0,0),3.2); a=np.clip((a-.5)*5+.25,0,1)
    cv2.imwrite(f'{S}/cut/{n}.png',np.dstack([im,(a*255).astype(np.uint8)])); return n,im.shape
print(list(ThreadPoolExecutor(6).map(one,P)))
bg=np.zeros((900,1500,3),np.uint8); bg[:]=(150,60,200); from PIL import Image
W=Image.new('RGB',(1500,950),(200,70,160))
for i,n in enumerate(P):
    m=Image.open(f'{S}/cut/{n}.png'); m.thumbnail((490,460)); W.paste(m,((i%3)*500,(i//3)*475),m)
W.save(S+'/cuts.png')
