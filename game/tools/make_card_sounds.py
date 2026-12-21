# Sounds of the card packs (own work, no samples): foil crackling under the finger, the strip coming off, a card turning. Soft, no thud. Run from game/: py tools/make_card_sounds.py
import numpy as np, soundfile as sf
sr=22050; r=np.random.default_rng(5); D='public/assets/mochi_hollow/world/cards/'
def band(x,lo,hi):
    F=np.fft.rfft(x); f=np.fft.rfftfreq(len(x),1/sr); F*=np.exp(-((np.log(f+1)-np.log((lo*hi)**.5))/(np.log(hi/lo)/2))**2); return np.fft.irfft(F,len(x))
def out(name,y,peak):
    n=len(y); y=y*np.minimum(1,np.arange(n)[::-1]/(.02*sr)); sf.write(f'{D}{name}.wav',y/np.abs(y).max()*peak,sr,subtype='PCM_16')
def foil(sec,ticks,hiss):
    n=int(sec*sr); y=np.zeros(n)
    for p in np.sort(r.random(ticks))*(sec-.02):
        i=int(p*sr); m=int(r.uniform(.002,.008)*sr); y[i:i+m]+=r.normal(size=m)*np.exp(-np.linspace(0,5,m))*r.uniform(.2,1)
    return band(y+r.normal(size=n)*hiss,1400,7000)
out('crinkle',foil(.11,9,.05),.2)
n=int(.42*sr); t=np.arange(n)/sr; y=foil(.42,60,.32)*np.minimum(1,t/.03)*np.exp(-t/.16); out('rip',y,.3)
n=int(.2*sr); t=np.arange(n)/sr; y=band(r.normal(size=n),500,4200)*np.sin(np.pi*np.minimum(1,t/.17))**2; out('flip',y,.2)
