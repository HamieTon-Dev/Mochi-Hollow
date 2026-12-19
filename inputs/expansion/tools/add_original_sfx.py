"""Generate small original synthesised UI/care cues (no external samples)."""
from pathlib import Path
import tempfile, subprocess, json, wave
import numpy as np
root=Path(__file__).resolve().parent.parent
A=root/'public/assets/mochi_expansion'
assets=json.loads((A/'data/assets.json').read_text())
rate=44100
rng=np.random.default_rng(671)
def tone(f,duration,amp=.15,decay=7,kind='soft'):
    t=np.arange(round(duration*rate))/rate
    env=np.minimum(1,t/.013)*np.exp(-decay*t)*np.minimum(1,(duration-t)/.04)
    signal=np.sin(2*np.pi*f*t)+.19*np.sin(2*np.pi*f*2*t)
    return amp*env*signal
def slide(f0,f1,duration,amp=.12):
    t=np.arange(round(duration*rate))/rate
    phase=2*np.pi*(f0*t+(f1-f0)*t*t/(2*duration))
    env=np.sin(np.pi*np.clip(t/duration,0,1))**1.6
    return amp*np.sin(phase)*env
def stack(events,dur):
    out=np.zeros(round(dur*rate))
    for at,s in events:
        i=round(at*rate);n=min(len(s),len(out)-i)
        if n>0:out[i:i+n]+=s[:n]
    return out
def noise(d,amp=.04):
    t=np.arange(round(d*rate))/rate
    a=rng.normal(0,1,len(t));a=np.convolve(a,np.ones(30)/30,mode='same');return a*amp*5*np.sin(np.pi*t/d)**2
cues={
'ui_tap':stack([(0,tone(660,.12,.09,18)),(.025,tone(990,.10,.035,18))],.19),
'ui_close':slide(670,420,.17,.11),
'place_decor':stack([(0,slide(280,175,.15,.12)),(.06,tone(520,.24,.07,10))],.34),
'collect_nectar':stack([(0,tone(720,.23)),(.08,tone(960,.24)),(.16,tone(1200,.30,.11))],.54),
'pet_affection':stack([(0,slide(480,650,.20)),(.12,tone(780,.26,.11)),(.22,tone(980,.28,.06))],.52),
'feed':stack([(0,noise(.12,.035)),(.13,noise(.13,.035)),(.29,tone(650,.26,.09))],.60),
'rest':stack([(0,tone(392,.38,.09,4)),(.17,tone(330,.44,.07,4))],.69),
'nest_place':stack([(0,slide(350,245,.17,.12)),(.12,tone(580,.25,.09))],.43),
'nest_ready':stack([(0,tone(523,.34)),(.12,tone(659,.38)),(.24,tone(784,.44))],.76),
'upgrade':stack([(0,tone(523,.3)),(.10,tone(659,.3)),(.20,tone(784,.35)),(.30,tone(1047,.4,.12))],.8),
'water_splash':stack([(0,noise(.29,.05)),(.05,slide(380,700,.24,.08)),(.18,slide(490,840,.16,.04))],.42),
'leaf_rustle':noise(.37,.048),
'footstep_soft':stack([(0,noise(.13,.025)),(0,slide(110,75,.09,.08))],.17),
'decor_remove':slide(540,300,.22,.07),
'discover':stack([(0,tone(587,.32)),(.09,tone(740,.34)),(.18,tone(880,.37)),(.30,tone(1175,.4,.11))],.75)
}
for name,x in cues.items():
    file=A/'audio'/('new_'+name+'.ogg')
    with tempfile.TemporaryDirectory() as tmp:
        wav=Path(tmp)/'cue.wav'
        with wave.open(str(wav),'wb') as w: w.setnchannels(1);w.setsampwidth(2);w.setframerate(rate);w.writeframes((np.clip(x,-.95,.95)*32767).astype('<i2').tobytes())
        subprocess.run(['ffmpeg','-v','error','-y','-i',str(wav),'-c:a','libvorbis','-q:a','5',str(file)],check=True)
    assets.append({'key':'mh_sfx_'+name,'path':'audio/'+file.name,'type':'audio','group':'ui_audio','source':'original_synthesized_audio'})
(A/'data/assets.json').write_text(json.dumps(assets,indent=2)+'\n')
pack=json.loads((A/'data/phaser_asset_pack.json').read_text());pack['ui_audio']={'files':[{'type':'audio','key':'mh_sfx_'+n,'url':['assets/mochi_expansion/audio/new_'+n+'.ogg']} for n in cues]}
(A/'data/phaser_asset_pack.json').write_text(json.dumps(pack,indent=2)+'\n')
print('Added',len(cues),'sound effects')
