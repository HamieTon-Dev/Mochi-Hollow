# The coin of the sign turning once round its upright axis: 8 frames, made from the approved coin only.
import math
import numpy as np
from PIL import Image
def spin(coin, rim=(232,132,44,255), dark=(66,24,40,255)):
    n,h=coin.size; out=[]
    for k in range(8):
        c,s=abs(math.cos(math.pi*k/8)),math.sin(math.pi*k/8); w=max(1,round(n*c)); t=round(n*.17*s); o=Image.new('RGBA',(n+8,h))
        x=(n+8-w-t)//2; face=coin.resize((w,h),Image.NEAREST); m=np.array(face)[...,3]>127; edge=np.zeros((h,n+8),bool)
        for i in range(t+1): edge[:,x+i:x+i+w]|=m
        if w<3: edge[0]=edge[-1]=False; L=np.where(edge.any(0))[0]; edge[1,[L[0],L[-1]]]=edge[-2,[L[0],L[-1]]]=False   # seen from the side, with round corners
        a=np.array(o); a[edge]=rim; inner=edge&np.roll(edge,1,1)&np.roll(edge,-1,1)&np.roll(edge,1,0)&np.roll(edge,-1,0); a[edge&~inner]=dark
        o=Image.fromarray(a)
        if w>4: o.alpha_composite(face,(x if k<4 else x+t,0))
        out.append(o)
    return out
