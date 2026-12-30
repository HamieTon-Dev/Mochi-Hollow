# Makes the sound of an egg shell cracking (own work, no samples): dry little ticks, no thud. Run from game/: py tools/make_crack_sound.py
import numpy as np, soundfile as sf
sr=22050; r=np.random.default_rng(11); n=int(.34*sr); t=np.arange(n)/sr
def band(x,lo,hi):
    F=np.fft.rfft(x); f=np.fft.rfftfreq(len(x),1/sr); F*=np.exp(-((np.log(f+1)-np.log((lo*hi)**.5))/(np.log(hi/lo)/2))**2); return np.fft.irfft(F,len(x))
y=np.zeros(n)
for p,v in [(.012,1),(.03,.7),(.055,.5),*[(q,.12+.3*r.random()) for q in np.sort(.07+.2*r.random(9)**1.5)]]:
    i=int(p*sr); m=int(r.uniform(.004,.012)*sr); y[i:i+m]+=r.normal(size=m)*np.exp(-np.linspace(0,5,m))*v
    f=r.uniform(1700,3300); m=int(.02*sr); y[i:i+m]+=np.sin(2*np.pi*f*t[:m])*np.exp(-t[:m]/.004)*v*.8   # the shell rings a little
y=band(y,1100,6500); y*=np.minimum(1,(t[-1]-t)/.03); y=y/np.abs(y).max()*.32
sf.write('public/assets/mochi_hollow/world/kitchen/crack.wav',y,sr,subtype='PCM_16')
