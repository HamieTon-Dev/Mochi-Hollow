import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
const U='http://t5.localhost:5188/';
const t=await(await fetch('http://127.0.0.1:9333/json')).json();const ws=new WebSocket(t.find(x=>x.type==='page'&&!x.url.startsWith('edge:')).webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);let id=0;const M=new Map();ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id)M.get(m.id)?.(m);if(m.method==='Runtime.exceptionThrown')console.log('ERR',m.params.exceptionDetails.exception?.description?.slice(0,400))};
const send=(m,p={})=>new Promise(r=>{const i=++id;M.set(i,r);ws.send(JSON.stringify({id:i,method:m,params:p}))}),zz=t=>new Promise(r=>setTimeout(r,t)),js=async e=>{const x=(await send('Runtime.evaluate',{expression:e,awaitPromise:true,returnByValue:true})).result;return x.exceptionDetails?'EX '+x.exceptionDetails.exception?.description?.slice(0,400):x.result?.value};
const dir=new URL('./mapshots/',import.meta.url);mkdirSync(dir,{recursive:true});
const shot=async n=>{const r=await send('Page.captureScreenshot',{format:'png'});writeFileSync(new URL(`${n}.png`,dir),Buffer.from(r.result.data,'base64'))};
const until=async e=>{for(let i=0;i<80;i++){if(await js(`(()=>{try{return !!(${e})}catch{return false}})()`)===true)return;await zz(200)}console.log('never',e)};
await send('Runtime.enable');
const size=(w,h)=>send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:false});
const SAVE=JSON.stringify(readFileSync(process.argv[2],'utf8'));
async function play(biome,hour,n){
  await size(390,844);
  await send('Page.navigate',{url:U+'assets/mochi_hollow/world/kitchen/pot.png'});await zz(300);
  await js(`localStorage.clear();localStorage.setItem('mh_save_main',${SAVE});localStorage.setItem('mh_settings_v1',JSON.stringify({sound:0,music:0,gather:0,reduceMotion:false,saver:false,worldSize:'expanded',biome:'${biome}',ui:1,text:1,turn:'auto'}));1`);
  await send('Page.navigate',{url:U+'?guide'});await until(`game.scene.getScene('Title')?.sys.isActive()&&mh.state`);await zz(400);
  console.log(await js(`(()=>{const s=mh.state;s.clock.simNow+=140*86400;devHour(${hour});s.pendingOffline=null;const b=s.biomes['${biome}'];b.unlocked=true;s.ledger.wallet.crystals=300;${n===undefined?'':`b.territories=b.territories.slice(0,1);`}game.scene.getScene('Title').scene.start('World');return [s.version,Object.keys(s.mochi).length,'machine' in s].join()})()`));
  await until(`game.scene.getScene('Hud').side?.shown>2`);await zz(3500);
}
const look=(u,v,z)=>js(`(()=>{const V=game.scene.getScene('World'),c=V.cameras.main;c.setZoom(${z});c.centerOn(330+1500*${u},500+3040*${v});return 1})()`);




const ART=readFileSync(new URL('./advart.json',import.meta.url),'utf8');
await play('sprout_meadow',12);await size(1440,2560);await js(`game.scene.getScene('Hud').cameras.main.setVisible(false),1`);await zz(500);
console.log(await js(`(async()=>{const V=game.scene.getScene('World');window.V=V;const A=${ART};
 await Promise.all(Object.entries(A).map(([k,u])=>new Promise(r=>{V.textures.once('addtexture-adv_'+k,r);V.textures.addBase64('adv_'+k,u)})));
 const curve=window.curve=(r,gap=50)=>{const o=[],P=i=>r[Math.max(0,Math.min(r.length-1,i))],q=(a,b,c,d,t)=>.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t*t*t);for(let i=0;i<r.length-1;i++){const [a,b,c,d]=[P(i-1),P(i),P(i+1),P(i+2)],n=Math.ceil(Math.hypot(c[0]-b[0],c[1]-b[1])/gap);for(let k=0;k<n;k++)o.push({x:q(a[0],b[0],c[0],d[0],k/n),y:q(a[1],b[1],c[1],d[1],k/n)})}return o};
 const R=[[[1080,1560],[1190,1150],[1290,800],[1300,400],[1290,-40]],[[760,1130],[560,1080],[300,1110],[-40,1090]],[[1300,2330],[1600,2320],[1850,2240],[2200,2230]],[[700,2830],[480,2930],[250,2960],[-40,2990]],[[1010,2700],[1000,3050],[985,3400],[985,3880]]];
 const pts=[];for(const r of R){pts.push(...curve(r));}
 let sd=7;const rnd=()=>(sd=(sd*16807)%2147483647)/2147483647;
 const pk=V.textures.getTextureKeys().filter(k=>/^mh_blob_.*_path_/.test(k));
 for(const p of pts)V.add.image(p.x,p.y,pk[Math.floor(rnd()*pk.length)]).setScale(.56+rnd()*.1).setDepth(-8e5).setAlpha(.95).setAngle(rnd()*360);
 let cut=0;for(const q of [...V.culler.all]){const o=q.obj;if(o.depth<=0||!/tree|willow|sage|blossom|wisteria|ginkgo|maple/i.test(o.texture.key)&&!q.detail)continue;if(pts.some(p=>Math.abs(p.x-q.x)<(q.detail?100:145)&&p.y-o.y<(q.detail?40:60)&&o.y-p.y<(q.detail?70:215))){V.culler.remove(o);o.destroy();cut++}}
 const put=(k,x,y,s)=>V.add.image(x,y,'adv_'+k).setOrigin(.5,.9).setScale(s).setDepth(y);window.put=put;
 put('gate',1290,440,1.5);put('gate',985,3735,1.2);
 for(const [x,y,f] of [[330,1255,0],[1830,2400,1],[330,3135,0]]){put('sign',x,y,.8).setFlipX(!!f);put('lamp',x+(f?125:-125),y+6,.62);}
 const v=put('visitor',1290,620,1.35);V.add.image(1290,455,'adv_bang').setScale(1.5).setDepth(9e5);
 window.ask=()=>{const g=V.add.graphics().setDepth(1e6),t=(x,y,s,z,c,f)=>V.add.text(x,y,s,{fontFamily:f||'Nunito, sans-serif',fontSize:z+'px',color:c,fontStyle:'700'}).setDepth(1e6+1).setResolution(2),b=(x,y,w,h,c)=>{g.fillStyle(c,1);g.fillRoundedRect(x,y,w,h,24);g.lineStyle(4,0x4b3850);g.strokeRoundedRect(x,y,w,h,24)};b(990,760,600,250,0xfff6e4);t(1025,778,'A visitor needs help',32,'#b9743f','Fraunces, serif');t(1025,826,'Our bridge broke in the storm!\\nWill you come with me?',26,'#4b3850');b(1025,915,250,70,0xb9e2ae);t(1112,931,'Let’s go',26,'#4b3850');b(1300,915,250,70,0xfff6e4);t(1388,931,'Later',26,'#4b3850')};V.time.paused=false;return 'trees moved '+cut+' keys '+pk.length})()`));
for(const [n,x,y,z] of [['roads_all',1080,1920,.3334],['roads_north',1290,640,.9],['roads_west',420,1180,.8],['roads_south',935,3420,.8]]){await js(`(()=>{const c=V.cameras.main;c.stopFollow();c.removeBounds();c.setZoom(${z});c.centerOn(${x},${y})})(),1`);await zz(900);await js(`(()=>{const c=V.cameras.main;c.setZoom(${z});c.centerOn(${x},${y})})(),1`);await zz(150);await shot(n);if(n==='roads_all')await js('ask(),1')}

console.log(await js(`(async()=>{const X=10000,T=V.textures;let sd=11;const rnd=()=>(sd=(sd*16807)%2147483647)/2147483647;
 const keys=T.getTextureKeys(),pk=keys.filter(k=>/^mh_blob_.*_path_/.test(k)),lk=keys.filter(k=>/^mh_blob_.*_light_/.test(k)),base=keys.find(k=>/^mh_tile_.*_base/.test(k));
 const cv=document.createElement('canvas');cv.width=cv.height=256;const g=cv.getContext('2d');g.fillStyle=g.createPattern(T.get('adv_water').getSourceImage(),'repeat');g.fillRect(0,0,256,256);const q=g.createRadialGradient(128,128,70,128,128,122);q.addColorStop(0,'#000');q.addColorStop(1,'transparent');g.globalCompositeOperation='destination-in';g.fillStyle=q;g.fillRect(0,0,256,256);T.addCanvas('adv_wblob',cv);
 V.add.tileSprite(X-400,-400,2240,3360,base).setOrigin(0).setDepth(-1e6);
 for(let i=0;i<14;i++)V.add.image(X+rnd()*1440,rnd()*2560,lk[i%lk.length]).setScale(1.4+rnd()).setAlpha(.75).setDepth(-9e5);
 const river=curve([[900,-150],[820,350],[640,800],[720,1300],[800,1750],[640,2200],[700,2750]],36),road=[...curve([[250,2700],[300,2300],[260,1850],[330,1480],[560,1330],[900,1330],[1090,1180],[1080,800],[1080,520]]),...curve([[330,1480],[290,1100],[300,800]]),...curve([[1090,1180],[1180,1600],[1150,1850]])];
 for(const p of river)V.add.image(X+p.x,p.y,pk[0]).setScale(1.02).setTint(0xf2e4c0).setDepth(-8.6e5).setAngle(rnd()*360);
 for(const p of road)V.add.image(X+p.x,p.y,pk[Math.floor(rnd()*pk.length)]).setScale(.6+rnd()*.1).setAlpha(.95).setAngle(rnd()*360).setDepth(-8.5e5);
 for(const p of river)V.add.image(X+p.x,p.y,'adv_wblob').setScale(.86).setDepth(-8.4e5);
 const put=(k,x,y,s,o)=>V.add.image(X+x,y,o?k:'adv_'+k).setOrigin(.5,.905).setScale(s).setDepth(y);
 const trees=[...new Set(V.culler.all.filter(o=>o.r>95&&o.obj.depth>0&&/tree|willow/i.test(o.obj.texture.key)).map(o=>o.obj.texture.key))].filter(k=>!/orange/.test(k)),plants=[...new Set(V.culler.all.filter(o=>o.detail&&o.obj.depth>0).map(o=>o.obj.texture.key))];
 const near=(x,y,d)=>[...river,...road].some(p=>Math.hypot(p.x-x,p.y-y)<d);
 for(let y=60;y<2700;y+=165)for(const x of [30,1410]){const xx=x+rnd()*50-25;if(!near(xx,y,150))put(trees[Math.floor(rnd()*trees.length)],xx,y,.85+rnd()*.12,1)}
 for(let x=100;x<1400;x+=160){if(!near(x,150,190))put(trees[Math.floor(rnd()*trees.length)],x,170+rnd()*40,.85,1)}
 const spots=[[1080,560,'leaf',1.35],[300,840,'mush',1.35],[1190,1960,'leaf',1.2],[1225,1290,'kitchen',1.05],[490,1010,'well',.95]];for(const [x,y,k,s] of spots)put(k,x,y,s);
 put('bridge_broken',722,1435,1.55);put('gate',290,2330,1.45);put('lamp',190,1540,.8);put('lamp',960,1230,.8);put('lamp',1000,1900,.8);
 for(const [x,y,k,s] of [[850,700,'reeds',.6],[560,1950,'reeds',.6],[690,1720,'lily',.6],[760,520,'lily',.6]])put(k,x,y,s);
 let n=0;for(let i=0;i<220&&n<26;i++){const x=130+rnd()*1180,y=330+rnd()*2150;if(near(x,y,170)||spots.some(s=>Math.hypot(s[0]-x,(s[1]-90)-y)<240))continue;put(plants[Math.floor(rnd()*plants.length)],x,y,.42,1);n++}
 for(const [x,y] of [[480,1700],[470,1190],[520,2220]]){V.add.image(X+x,y-26,'mh_soft_glow').setDisplaySize(170,170).setTint(0xaef0ff).setBlendMode(1).setDepth(y-1);put('gem',x,y,1.15)}
 const mo=(k,x,y,s,f)=>{V.add.image(X+x,y-4,'adv_shade').setScale(s*1.15).setDepth(y-1).setAlpha(.6);V.add.image(X+x,y,'adv_'+k).setOrigin(.5,.89).setScale(s).setDepth(y).setFlipX(!!f)};
 mo('honey',280,1690,1.35);for(const [x,y] of [[200,1790],[330,1810],[225,1890],[345,1905],[280,1975]])mo('honey',x,y,.95,x>280);
 mo('visitor',440,1560,1.3);V.add.image(X+440,1400,'adv_bang').setScale(1.4).setDepth(9e5);
 const card=(x,y,w,h)=>{const g=V.add.graphics().setDepth(1e6);g.fillStyle(0xfff6e4,.97);g.fillRoundedRect(X+x,y,w,h,34);g.lineStyle(6,0x4b3850);g.strokeRoundedRect(X+x,y,w,h,34);return g},tx=(x,y,t,z,c,f)=>V.add.text(X+x,y,t,{fontFamily:f||'Nunito, sans-serif',fontSize:z+'px',color:c||'#4b3850',fontStyle:'700'}).setDepth(1e6+1).setResolution(2);
 card(60,60,700,250);tx(100,82,'Help the river village',46,'#b9743f','Fraunces, serif');tx(100,152,'○  Fix the bridge',36);tx(100,200,'○  Find lost gems  0 / 3',36);tx(100,248,'○  Cook a warm soup',36);
 card(1180,60,200,96);tx(1222,82,'Pause',36);
 const j=V.add.graphics().setDepth(1e6);j.fillStyle(0xfff6e4,.55);j.fillCircle(X+1130,2280,150);j.lineStyle(7,0x4b3850,.8);j.strokeCircle(X+1130,2280,150);j.fillStyle(0xf6a7bd,1);j.fillCircle(X+1105,2225,68);j.lineStyle(7,0x4b3850,1);j.strokeCircle(X+1105,2225,68);
 return trees.length+' trees '+plants.length+' plants'})()`));
await size(1080,1920);await js(`(()=>{const c=V.cameras.main;c.removeBounds();c.setZoom(.5);c.centerOn(10720,1280)})(),1`);await zz(1200);await js(`(()=>{const c=V.cameras.main;c.setZoom(.5);c.centerOn(10720,1280)})(),1`);await zz(200);await shot('village');
ws.close();