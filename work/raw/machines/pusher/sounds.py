# Softens the coin pusher sounds and writes four short music box tunes (own melodies). Run from this folder.
import numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt, resample_poly
SR=22050
def load(p):
    x,r=sf.read(p,always_2d=True); x=x.mean(1); return resample_poly(x,1,2) if r==44100 else resample_poly(x,SR,r)
soft=lambda x,hz:sosfilt(butter(2,hz,'low',fs=SR,output='sos'),x)
loud=lambda x:np.sqrt(np.max(np.convolve(x**2,np.ones(2205)/2205,'valid'))) if len(x)>2205 else np.sqrt((x**2).mean())
def save(n,x,level,trim=True):
    if trim:
        on=np.where(np.abs(x)>np.abs(x).max()*.03)[0]; x=x[max(0,on[0]-60):min(len(x),on[-1]+1200)]; x[-600:]*=np.linspace(1,0,600)
    x=x*min(level/loud(x),.9/np.abs(x).max()); sf.write(f'sfx/{n}',x,SR); print(n,round(len(x)/SR,2),'s loudness',round(float(loud(x)),3),'peak',round(float(np.abs(x).max()),2))
for n in ('vending_dispense','vending_coin'): print('for comparison',n,round(float(loud(load(f'../sfx/{n}.wav'))),3))
save('land_a.wav',soft(load('sfx/raw_coin-land-a.wav'),6500),.05); save('land_b.wav',soft(load('sfx/raw_coin-land-b.wav'),6500),.05)
save('tray.wav',soft(load('sfx/raw_tray-few.wav'),6500),.07); save('cascade.wav',soft(load('sfx/raw_tray-cascade.wav'),6000),.085)
save('shuffle.wav',soft(load('sfx/raw_coins-shuffle.wav'),5000),.022); save('prize.wav',soft(load('sfx/raw_prize-land.wav'),5500),.07); save('button.wav',soft(load('sfx/raw_button.wav'),5000),.05)
h=soft(load('sfx/raw_motor-hum.wav'),900); c=SR; h=h[SR//2:-SR//2]; e=np.linspace(0,1,c); body=h[:-c].copy(); body[:c]=body[:c]*np.sqrt(e)+h[-c:]*np.sqrt(1-e); save('hum.wav',body,.012,False)
# music box: a plucked tine is a few fading overtones, with a small room behind it
def tine(f,v,dur=2.2):
    t=np.arange(int(dur*SR))/SR; return v*sum(a*np.sin(2*np.pi*f*k*t)*np.exp(-t*d) for k,a,d in ((1,1,2.6),(2,.28,4.5),(3.01,.1,8),(5.4,.05,16)))*np.minimum(1,t*400)
N=dict(zip('CDEFGAB',(0,2,4,5,7,9,11))); hz=lambda n:440*2**((N[n[0]]+12*(int(n[1])+1)-69)/12)
TUNES={'tune1':(.3,'C5 E5 G5 C6 - A5 G5 - E5 G5 A5 G5 E5 - D5 - C5 - - -','C4 - - - F4 - - - C4 - - - G3 - - - C4'),
 'tune2':(.26,'G5 - E5 G5 A5 - G5 - E5 - C5 E5 D5 - - - E5 - D5 C5 D5 - G4 - C5 - -','C4 - - - F4 - - - A3 - - - G3 - - - F4 - - - G3 - - - C4'),
 'tune3':(.34,'A5 G5 E5 - C5 D5 E5 - G5 E5 D5 - C5 - - -','F4 - - - A3 - - - G3 - - - C4'),
 'tune4':(.24,'C5 D5 E5 G5 - E5 G5 - A5 - G5 E5 D5 E5 C5 - - G5 - C6 - -','C4 - - - - E4 - - F4 - - - G3 - - - - C4')}
for n,(beat,mel,bass) in TUNES.items():
    ln=len(mel.split()); out=np.zeros(int((ln*beat+3)*SR))
    for line,v in ((mel,.5),(bass,.3)):
        for i,k in enumerate(line.split()):
            if k!='-': s=tine(hz(k),v*(.92+.08*(i%4==0))); a=int(i*beat*SR); out[a:a+len(s)]+=s[:len(out)-a]
    for d,g in ((.11,.18),(.19,.12),(.31,.08)): k=int(d*SR); out[k:]+=out[:-k]*g
    save(n+'.wav',soft(out,4500),.035)
