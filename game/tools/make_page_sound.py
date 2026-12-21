# Makes the page-turn sound of the Mochipedia (own work, no samples). Run from game/: py tools/make_page_sound.py
import numpy as np, soundfile as sf
sr=22050; r=np.random.default_rng(7); n=int(.52*sr); t=np.arange(n)/sr
x=r.normal(size=n)
def band(x,lo,hi):
    F=np.fft.rfft(x); f=np.fft.rfftfreq(len(x),1/sr); F*=np.exp(-((np.log(f+1)-np.log((lo*hi)**.5))/(np.log(hi/lo)/2))**2); return np.fft.irfft(F,len(x))
# a soft sweep of the sheet through the air and small crackles of paper
sweep=band(x,900,4200)*np.exp(-((t-.2)/.11)**2)+.6*band(x,350,1200)*np.exp(-((t-.26)/.1)**2)
crack=np.zeros(n)
for p in r.uniform(.05,.36,26):
    i=int(p*sr); m=int(r.uniform(.002,.007)*sr); crack[i:i+m]+=r.normal(size=m)*np.linspace(1,0,m)*r.uniform(.3,1)
crack=band(crack,1500,6000)
def u(v): return v/np.abs(v).max()
y=u(sweep)*.7+u(crack)*.25; y*=np.minimum(1,t/.02)*np.minimum(1,(t[-1]-t)/.03); y=y/np.abs(y).max()*.3
sf.write('public/assets/mochi_hollow/world/kitchen/page.wav',y,sr,subtype='PCM_16')
