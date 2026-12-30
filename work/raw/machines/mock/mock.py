import sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter
M='work/raw/machines/'; FD='game/public/assets/startup/fonts/'
T=lambda s:ImageFont.truetype(FD+'Fraunces-Bold.ttf',s); N=lambda s:ImageFont.truetype(FD+'Nunito-Bold.ttf',s)
PLUM=(83,68,86); CREAM=(255,248,236); ROSE=(196,104,138); MINT=(183,226,170); HONEY=(246,200,95); SKY=(159,216,255)
def machine(n,k):
    m=Image.open(M+n+'.png').convert('RGBA'); m=m.crop(m.getbbox()); return m.resize((m.width*k,m.height*k),0)
def btn(d,box,text,fill=MINT,size=34,col=PLUM):
    d.rounded_rectangle(box,radius=(box[3]-box[1])//2,fill=fill,outline=PLUM,width=5); d.text(((box[0]+box[2])//2,(box[1]+box[3])//2),text,font=N(size),fill=col,anchor='mm')
def screen(title,sub):
    s=Image.new('RGBA',(780,1688),(206,231,214,255)); d=ImageDraw.Draw(s)
    for y in range(1688): d.line((0,y,780,y),fill=(206-y//40,231-y//60,222-y//90))
    d.rounded_rectangle((24,40,756,1648),radius=48,fill=CREAM,outline=PLUM,width=6)
    d.text((60,112),title,font=T(52),fill=ROSE,anchor='lm'); d.ellipse((664,72,736,144),fill=CREAM,outline=PLUM,width=5); d.text((700,108),'×',font=N(50),fill=PLUM,anchor='mm')
    d.text((60,180),sub,font=N(28),fill=PLUM,anchor='lm')
    d.rounded_rectangle((56,220,724,1290),radius=36,fill=(232,244,226),outline=(200,215,195),width=4)
    return s,d
def note(d,xy,text,to=None):
    w=d.textlength(text,font=N(24)); x,y=xy; d.rounded_rectangle((x-12,y-20,x+w+12,y+20),radius=14,fill=(255,255,255),outline=ROSE,width=3); d.text((x,y),text,font=N(24),fill=ROSE,anchor='lm')
    if to: d.line((x+w/2,y+20 if to[1]>y else y-20,to[0],to[1]),fill=ROSE,width=3)
# 1 capsule
a,d=screen('Mochi Capsules','Turn the handle to drop a capsule.')
m=machine('v5_capsule',4); a.alpha_composite(m,(390-m.width//2,250))
note(d,(430,300),'bounces as it turns',(330,330)); note(d,(70,880),'drag or tap to turn',(360,960)); note(d,(440,1215),'capsule rolls out here',(400,1175))
btn(d,(60,1320,720,1420),'Free turn ready!',HONEY,38); btn(d,(60,1440,720,1530),'Turn again  ·  Crystals',SKY,32); d.text((390,1590),'Next free turn in 23:59:59',font=N(26),fill=PLUM,anchor='mm')
# 2 vending
b,d=screen('Mochi Vending','Tap an item, then choose how to pay.')
bb=Image.open(M+'v2_vending.png').getbbox()
P0=lambda x,y:(390-(bb[2]-bb[0])*3//2+(x-bb[0])*3,236+(y-bb[1])*3)
m=machine('v2_vending',3); b.alpha_composite(m,(390-m.width//2,236)); d.text(P0(128,45.5),'Mochi Vending',font=T(30),fill=ROSE,anchor='mm',stroke_width=3,stroke_fill=CREAM)
ox,oy=390-m.width//2,236
bb=Image.open(M+'v2_vending.png').getbbox()
def P(x,y): return (ox+(x-bb[0])*3, oy+(y-bb[1])*3)
x0,y0=P(111,145); x1,y1=P(134,171); d.rounded_rectangle((x0,y0,x1,y1),radius=10,outline=HONEY,width=6)
sx0,sy0=P(66,203); sx1,sy1=P(90,225); d.rounded_rectangle((sx0,sy0,sx1,sy1),radius=6,fill=(255,255,255,235),outline=PLUM,width=3); d.text(((sx0+sx1)//2,(sy0+sy1)//2-9),'Sold out',font=N(15),fill=ROSE,anchor='mm'); d.text(((sx0+sx1)//2,(sy0+sy1)//2+10),'2:14:05',font=N(15),fill=PLUM,anchor='mm')
fx0,fy0=P(66,76); d.rounded_rectangle((fx0-4,fy0-4,fx0+52,fy0+22),radius=10,fill=HONEY,outline=PLUM,width=3); d.text((fx0+24,fy0+9),'FREE',font=N(18),fill=PLUM,anchor='mm')
note(d,(70,1010),'picked item glows',(x0+10,y1)); 
d.rounded_rectangle((60,1060,720,1270),radius=28,fill=(255,255,255),outline=PLUM,width=5)
d.text((90,1104),'Honey pouch',font=T(36),fill=PLUM,anchor='lm'); d.text((90,1154),'Gives: a bundle of one ingredient',font=N(26),fill=PLUM,anchor='lm'); d.text((90,1194),'You have:  1.2M coins  ·  14 Crystals',font=N(26),fill=PLUM,anchor='lm'); d.text((90,1236),'Restocks 2 hours after you buy it',font=N(22),fill=(140,125,140),anchor='lm')
btn(d,(60,1320,380,1420),'Pay with coins',HONEY,30); btn(d,(400,1320,720,1420),'Pay with Crystals',SKY,30)
d.text((390,1480),'Free item: tap the slot marked FREE',font=N(26),fill=PLUM,anchor='mm'); d.text((390,1530),'Next free item in 23:59:59',font=N(26),fill=PLUM,anchor='mm')
# 3 claw
c,d=screen('Bunny Claw','Line up the claw, then drop it.')
m=machine('v2_claw',4); c.alpha_composite(m,(390-m.width//2,250))
note(d,(410,330),'talks when you win',(390,330)); note(d,(430,560),'claw follows your finger',(330,560)); note(d,(70,860),'always grabs one egg',(300,950))
btn(d,(60,1320,200,1420),'<',CREAM,48); btn(d,(220,1320,560,1420),'Drop!',HONEY,42); btn(d,(580,1320,720,1420),'>',CREAM,48)
btn(d,(60,1440,720,1530),'Free play ready!  ·  then Crystals',SKY,30); d.text((390,1590),'Next free play in 23:59:59',font=N(26),fill=PLUM,anchor='mm')
o=Image.new('RGB',(3*800+20,1708),(120,135,125))
for i,s in enumerate((a,b,c)): o.paste(s.convert('RGB'),(20+i*800,10))
o.thumbnail((1810,1300)); o.save('../machine-minigames-mock.png'); o.save(sys.argv[1]+'/b.png')
