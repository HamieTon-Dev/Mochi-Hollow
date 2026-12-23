// Takes the pictures for the game guide from a running DEVELOPMENT build of the game.
//   1. vite build --mode development --outDir <dir>   2. serve it (and public/) on URL   3. a Chromium browser with --remote-debugging-port=PORT
//   node tools/game_guide/pictures.mjs [url] [port] [only,these,names]
// Every picture has a name; make.py puts it in the guide where features.json or the chapters ask for it.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const [, , URL_ = 'http://t5.localhost:5188/', PORT = '9333', ONLY = ''] = process.argv, only = new Set(ONLY.split(',').filter(Boolean));
const OUT = new URL('../../docs/guide_pictures/', import.meta.url); mkdirSync(OUT, { recursive: true });
const SAVE = readFileSync(new URL('./sample_save.json', import.meta.url), 'utf8');
const page = (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()).find(x => x.type === 'page' && !x.url.startsWith('edge:'));
const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
let id = 0; const waiting = new Map(), zz = ms => new Promise(r => setTimeout(r, ms));
ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id) { waiting.get(m.id)?.(m); waiting.delete(m.id); } };
const send = (method, params = {}) => new Promise(r => { const i = ++id; waiting.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const js = async e => { const r = (await send('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true })).result; if (r.exceptionDetails) console.log('JS error', r.exceptionDetails.exception?.description?.slice(0, 300)); return r.result?.value; };
const until = async (e, ms = 40000) => { for (const t = Date.now(); Date.now() - t < ms; await zz(250)) if (await js(`(()=>{try{return !!(${e})}catch{return false}})()`)) return true; console.log('never came:', e); return false; };
const size = (w, h, k = 2) => send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: k, mobile: false });
const want = n => !only.size || only.has(n);
const shot = async n => { if (!want(n)) return; const r = await send('Page.captureScreenshot', { format: 'jpeg', quality: 88 }); writeFileSync(new URL(`${n}.jpg`, OUT), Buffer.from(r.result.data, 'base64')); console.log(n); };
/** Finger at a spot given in the window's own units (offset from the middle of the window). */
const mouse = (type, x, y) => send('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' ? 'left' : 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1 });
const tapText = async (t, n = 0) => {
  const q = await js(`(()=>{const out=[];const w=o=>{if(o.visible===false)return;if(o.text&&o.text.startsWith(${JSON.stringify(t)})){const m=o.getWorldTransformMatrix();out.push([m.tx,m.ty])}(o.list||[]).forEach(w)};game.scene.getScene('Hud').children.list.forEach(w);const c=game.canvas.getBoundingClientRect(),k=c.width/game.scale.width;return out.map(p=>[c.left+p[0]*k,c.top+p[1]*k])[${n}]})()`);
  if (!q) { console.log('no text', t); return; }
  await mouse('mousePressed', ...q); await zz(60); await mouse('mouseReleased', ...q);
};
const BAKE_WAIT = Math.round(0.69 * Number(/BAKE_MS = ([\d_]+)/.exec(readFileSync(new URL('../../src/ui/cookWindow.ts', import.meta.url), 'utf8'))[1].replace(/_/g, '')));
const BIOMES = ['sprout_meadow', 'petal_creek', 'honey_orchard', 'tide_lagoon', 'starlight_grotto'];
/** Opens the game in one biome with a tidy sample game: everything built, some decorations, sensible amounts. */
async function play(biome, { winter = false, hour = 12, locked = false, w = 390, h = 844, k = 2 } = {}) {
  await size(w, h, k);
  await send('Page.navigate', { url: URL_ + 'assets/mochi_hollow/world/kitchen/pot.png' }); await zz(500);
  const settings = { sound: 0, music: 0, gather: 0, reduceMotion: false, saver: false, worldSize: 'expanded', biome, ui: 1, text: 1, turn: 'auto' };
  await js(`localStorage.setItem('mh_save_main',${JSON.stringify(SAVE)});localStorage.setItem('mh_settings_v1',${JSON.stringify(JSON.stringify(settings))})`);
  await send('Page.navigate', { url: URL_ + '?guide' }); await until(`game.scene.getScene('Title')?.sys.isActive()&&mh.state`); await zz(400);
  await js(`(()=>{const s=mh.state,i=${BIOMES.indexOf(biome)};devHour(${hour});s.pendingOffline=null;if(!s.goals.tutorial.seen.includes('tip_off'))s.goals.tutorial.seen.push('tip_off');s.ledger.wallet.coins=48250*1000**i;s.ledger.wallet.crystals=1250;for(const [k,m] of Object.entries(s.mochi))if(m.biome!==${JSON.stringify(biome)}||m.tier>6)delete s.mochi[k];
    for(const k of Object.keys(s.kitchen.pantry))s.kitchen.pantry[k]=640;if(${locked}){const t=s.biomes[${JSON.stringify(biome)}];t.territories=t.territories.slice(0,2)}
    const d={};${JSON.stringify(BIOMES)}.forEach((b,n)=>{const lands=s.biomes[b].territories,ids=['lantern','planter','gazebo','picnic','arch','mailbox','cat_fountain','fireflies'];d[b]={owned:ids.slice(),placed:{}};lands.forEach((l,j)=>{d[b].placed[l+':1']=ids[j*2%8];d[b].placed[l+':2']=ids[(j*2+1)%8]})});s.goals.decor=d;
    const kinds=t=>eco.kindsOf(${JSON.stringify(biome)},t);let t=0;for(const m of Object.values(s.mochi).filter(m=>m.biome===${JSON.stringify(biome)})){m.seed=m.seed*7919+t*104729;t++}
    Object.values(s.biomes[${JSON.stringify(biome)}].stations).forEach((x,n)=>{x.timer=null;x.level=[3,8,12,22,9,6][n%6]});
    s.eggs=s.eggs.filter(e=>e.biome===${JSON.stringify(biome)}).slice(0,9);return 1})()`);
  await js(`(game.scene.getScene('Title').scene.start('World'),1)`);
  await until(`game.scene.getScene('Hud').side?.shown>2&&game.scene.getScene('World').agents.size>3`); await zz(800);
  await js(`(()=>{window.H=game.scene.getScene('Hud');window.V=game.scene.getScene('World');H.closeModal();H.openSheet({kind:'dev'});return 1})()`); await zz(500);
  await tapText(winter ? 'Winter on' : 'Winter off'); await zz(2500);
  await until(`game.scene.getScene('World').agents.size>3`); await js(`(()=>{H=game.scene.getScene('Hud');V=game.scene.getScene('World');H.closeModal();H.closeSheet();H.devText?.setAlpha(0);return 1})()`); await zz(6500);
}
const look = (u, v, zoom) => js(`(()=>{const c=V.cameras.main,W=V.size?.w??2160,HH=V.size?.h??3840;c.setZoom(${zoom});c.centerOn(330+1500*${u},500+3040*${v});return [W,HH,c.width,c.height,c.zoom]})()`);
const sheet = async (n, sel, ms = 1600) => { if (!want(n)) return; await js(`(H.openSheet(${JSON.stringify(sel)}),1)`); await zz(ms); await shot(n); if (await js(`!!H.book`)) { await js(`(H.closeModal(),1)`); await zz(300); } };
const some = l => l.some(want);

if (some(BIOMES.flatMap(b => [`map_${b}`, `near_${b}`]))) for (const b of BIOMES) if (some([`map_${b}`, `near_${b}`])) {
  await play(b); await js(`(H.cameras.main.setVisible(false),1)`);
  await look(0.5, 0.44, 0.9); await zz(2500); await shot(`near_${b}`);
  await size(540, 960, 2); await zz(700); await js(`(()=>{const c=V.cameras.main;c.setZoom(V.minZoom());c.centerOn(1080,1920);return 1})()`); await zz(2500); await shot(`map_${b}`);
}
const panels = ['main', 'machine_bar', 'egg_bar', 'twins', 'twin_egg', 'adventure_ask', 'adventure', 'adventure_awards', 'hatchery', 'merchant', 'builds', 'station', 'cottage', 'pedia', 'pedia_contents', 'pedia_turn', 'friend', 'goals', 'awards', 'decor', 'decor_shed', 'shop', 'coin_packs', 'egg_packs', 'bag', 'journey', 'travel', 'mochi', 'settings', 'capsules', 'vending', 'claw', 'machines_night', 'cook_menu', 'cook_pot', 'cook_stir', 'cook_bake', 'cook_done', 'land', 'arrange'];
if (some(panels)) {
  await play('sprout_meadow'); await look(0.5, 0.45, 0.9);
  // enough Mochi that the machines are open
  await js(`(()=>{const s=mh.state,m=Object.values(s.mochi)[0];for(let i=0;i<8;i++)s.mochi['zy_'+i]={...m,uid:'zy_'+i,home:null,pinned:false};H.side.refresh();return 1})()`); await zz(1500); await shot('main');
  for (const [n, k] of [['machine_bar', 'machines'], ['egg_bar', 'nest']]) if (want(n)) { await js(`(H.side.unfold('${k}'),1)`); await zz(700); await shot(n); await js(`(H.side.unfold(null),1)`); }
  await js(`(()=>{for(let i=0;i<8;i++)delete mh.state.mochi['zy_'+i];return 1})()`);
  await js(`(()=>{const s=mh.state,h=s.biomes.sprout_meadow.hatchery;h.level=13;const put=(i,tier,ready,fed)=>{const now=s.clock.simNow;h.slots[i]={id:'g'+i,tier,index:10000+tier*500+33,speciesId:eco.kindsOf('sprout_meadow',tier)[0],seed:7+i,startedAt:now-600,readyAt:now+ready,...(fed?{fed}:{})}};put(0,4,-5);put(1,1,95);put(2,7,5400,'gold');put(3,2,290);return 1})()`);
  await sheet('hatchery', { kind: 'hatchery' }); await sheet('merchant', { kind: 'eggs' }); await sheet('builds', { kind: 'builds' });
  await sheet('station', { kind: 'station', plot: await js(`(()=>{const n={};for(const m of Object.values(mh.state.mochi))if(m.home)n[m.home.split(':')[1]]=(n[m.home.split(':')[1]]||0)+1;return ['p_berry','p_flower','p_hive','p_mill'].sort((a,b)=>(n[b]||0)-(n[a]||0))[0]})()`) }, 2200); await sheet('cottage', { kind: 'station', plot: 'p_home1' }, 2200);
  await js(`(()=>{const s=mh.state;for(let t=0;t<4;t++)eco.kindsOf('sprout_meadow',t);for(const t of [0,1,2,3,4])for(let i=33;i<51;i++)s.pedia[10000+t*500+i]={first:1.79e9,count:1+i%3};return 1})()`);
  await sheet('pedia', { kind: 'pedia', biome: 'sprout_meadow', tier: 4, part: 1 }, 2600); await sheet('friend', { kind: 'friend', biome: 'sprout_meadow', art: 'sproutbun' }, 2600);
  if (want('pedia_contents')) await sheet('pedia_contents', { kind: 'pedia', biome: 'sprout_meadow' }, 2600);
  if (want('pedia_turn')) { await js(`(H.openSheet({kind:'pedia',biome:'sprout_meadow',tier:0}),1)`); await zz(2600); await js(`(()=>{const b=H.book;b.begin(b.beside(1));b.pose(0.36);return 1})()`); await zz(200); await shot('pedia_turn'); await js(`(H.book.finish(1),H.closeModal(),1)`); await zz(300); }
  await sheet('goals', { kind: 'goals' }); await sheet('awards', { kind: 'awards', page: 0 }); await sheet('decor', { kind: 'decor' }); await sheet('decor_shed', { kind: 'decorSpot', slot: 'core:1' }, 2600);
  await sheet('shop', { kind: 'shop' }); await sheet('coin_packs', { kind: 'shop', tab: 'coins' }); await sheet('egg_packs', { kind: 'shop', tab: 'eggs' }); await sheet('bag', { kind: 'items', tab: 'fruit' }); await sheet('travel', { kind: 'biomes' });
  await sheet('mochi', { kind: 'mochi', uid: 'm_z0' }, 2600); await sheet('settings', { kind: 'settings' });
  await js(`(H.closeSheet(),1)`); await zz(500);
  if (want('arrange')) { await js(`(H.rearrange(),1)`); await zz(900); await shot('arrange'); await js(`(H.arranging.host.done(),H.closeSheet(),1)`); await zz(600); }
  await js(`(()=>{const s=mh.state;s.caps.turns=s.vend.buys=s.claw.plays=s.push.plays=1;s.push.coins=64;return 1})()`);
  for (const [n, k] of [['capsules', 'capsule'], ['vending', 'mart'], ['claw', 'claw'], ['pusher', 'pusher']]) if (want(n)) { await js(`(H.openMachine('${k}'),1)`); await zz(2500); await shot(n); await js(`(H.closeModal(),1)`); await zz(500); }
  if (some(['twins', 'twin_egg'])) {
    await js(`(()=>{const s=mh.state,m=Object.values(s.mochi).filter(m=>m.biome==='sprout_meadow');for(let i=0;i<12;i++){const u='zz_'+i;s.mochi[u]={...m[i%6],uid:u,seed:m[i%6].seed+i*977,home:null,pinned:false}}H.openTwins(0,['zz_0','zz_1']);return 1})()`); await zz(1500); await shot('twins'); await js(`(H.closeModal(),1)`);
    await js(`(H.openTwins(0,[],true,3),1)`); await zz(1200); await shot('twin_egg'); await js(`(()=>{H.closeModal();for(let i=0;i<12;i++)delete mh.state.mochi['zz_'+i];return 1})()`); await zz(400);
  }
  if (some(['adventure_ask', 'adventure', 'adventure_awards'])) {
    await js(`(()=>{const s=mh.state;s.adv.trip=null;s.adv.here={};s.adv.next.sprout_meadow=s.clock.simNow;return 1})()`); await until(`V.visitor`); await zz(1500);
    await js(`(V.select({kind:'visitor'}),1)`); await zz(1800); await shot('adventure_ask'); await js(`(H.closeModal(),1)`);
    await js(`(()=>{const s=mh.state;s.adv.trip={biome:'sprout_meadow',npc:20,village:77,seed:9,lead:Object.keys(s.mochi)[3],at:s.clock.simNow,pos:null,got:[0,0,0,0,0],made:[false,false,false,false,false]};H.enterAdventure();return 1})()`);
    await until(`game.scene.getScene('AdvHud').sys.isActive()`); await zz(3500); await shot('adventure');
    await js(`(game.scene.getScene('AdvHud').awards({coins:482500,fruit:1,egg:2}),1)`); await zz(1500); await shot('adventure_awards');
    await js(`(game.scene.getScene('AdvHud').home(),mh.state.adv.trip=null,1)`); await until(`!H.travelling&&V.sys.isActive()`); await zz(800);
  }
  if (some(['cook_menu', 'cook_pot', 'cook_stir', 'cook_bake', 'cook_done'])) { await js(`(H.openCart(),1)`); await zz(2500); await shot('cook_menu');
    const at = (x, y) => js(`(()=>{const m=H.modal.list[1].getWorldTransformMatrix(),c=game.canvas.getBoundingClientRect(),k=c.width/game.scale.width;return [c.left+(m.tx+${x}*m.scaleX)*k,c.top+(m.ty+${y}*m.scaleY)*k]})()`);
    const tap = async (x, y) => { const q = await at(x, y); await mouse('mousePressed', ...q); await zz(60); await mouse('mouseReleased', ...q); };
    await tap(-232, 519); await zz(500); await tap(-232, 519); await zz(500); await tap(206, 338); await zz(1400); await shot('cook_pot');   // Berry Pancakes
    for (const x of [-160, 0, 160]) { await tap(x, 300); await zz(700); }
    await zz(700); const ring = async k => at(90 * Math.cos(k), 336 + 60 * Math.sin(k));
    await mouse('mousePressed', ...await ring(0)); for (let k = 0; k < 60; k++) { await mouse('mouseMoved', ...await ring(k * 0.4)); if (k === 16) await shot('cook_stir'); await zz(25); } await mouse('mouseReleased', ...await ring(0));
    for (let k = 0; k < 400 && !await js(`H.modal.list.length&&(()=>{let y=0;const w=o=>{if(o.text==='Take it out when the mark is in the gold')y=1;(o.list||[]).forEach(w)};w(H.modal);return y})()`); k++) await zz(50);
    await zz(BAKE_WAIT); await shot('cook_bake'); await tap(0, 400); await zz(5200); await shot('cook_done'); }
  if (want('journey')) { await js(`(H.closeModal(),1)`); await zz(600); await sheet('journey', { kind: 'journey' }, 2600); }
}
// 1.9.7, the new interface: the bottom bar with its words and squished down to its symbols, the Menu, "Mochi on map"
if (some(['look_words', 'look_symbols', 'menu', 'roster'])) {
  await play('sprout_meadow'); await look(0.5, 0.45, 0.9);
  await js(`(()=>{const s=mh.state,m=Object.values(s.mochi)[0],b=H.bottom;for(let i=0;i<8;i++)s.mochi['zy_'+i]={...m,uid:'zy_'+i,home:null,pinned:false};H.side.refresh();b.wordy=true;b.shown=0;b.made='';H.layout();return 1})()`); await zz(900); await shot('look_words');
  await until(`!H.bottom.words`, 12000); await zz(1500); await shot('look_symbols');
  await js(`(()=>{for(let i=0;i<8;i++)delete mh.state.mochi['zy_'+i];return 1})()`);
  if (want('menu')) { await js(`(H.openSheet({kind:'menu'}),1)`); await zz(1600);
    await js(`(()=>{let dev=null,back=null;const w=o=>o.list?.forEach(c=>{if(c.setLabel){const t=c.list.filter(t=>t.text).map(t=>t.text).join('');if(t==='Dev tools')dev=c;if(t==='Back to title')back=c}w(c)});w(H.sheet.root);if(dev&&back){back.y=dev.y;dev.setVisible(false)}return !!dev})()`); await zz(300); await shot('menu'); }
  await sheet('roster', { kind: 'roster' }, 2200); await js(`(H.closeSheet(),1)`);
}
// 1.9.7, the Decoration shop: the hut with the Decorator in the larger town, his stand with one place sold out, and the bought one marked New
if (some(['decor_shop_hut', 'decor_shop', 'decor_new'])) {
  await play('sprout_meadow');
  await js(`(()=>{const s=mh.state,d=s.goals.decor.sprout_meadow;s.ledger.wallet.coins=2.5e8;s.biomes.sprout_meadow.wide=true;d.shop={built:s.clock.simNow-3600,slots:[]};mh.visit('sprout_meadow');V.scene.restart();return 1})()`);
  await until(`game.scene.getScene('World').decorator?.where==='shop'&&game.scene.getScene('World').agents.size>3`, 30000); await zz(2500);
  await js(`(()=>{H=game.scene.getScene('Hud');V=game.scene.getScene('World');H.closeModal();H.closeSheet();H.devText?.setAlpha(0);H.cameras.main.setVisible(false);const c=V.cameras.main;c.stopFollow();c.setZoom(1.15);c.centerOn(V.hut.x,V.hut.y-70);return 1})()`); await zz(2500); await shot('decor_shop_hut');
  // one place is bought, as game/decorShop.ts does it: owned, new, and sold out for 12 hours
  await js(`(()=>{const s=mh.state,d=s.goals.decor.sprout_meadow,at=d.shop.slots[0];if(at&&at.id){d.owned.push(at.id);(d.fresh??=[]).push(at.id);d.shop.slots[0]={until:s.clock.simNow+12*3600}}H.cameras.main.setVisible(true);V.select({kind:'decorShop'});return 1})()`); await zz(3000); await shot('decor_shop');
  await js(`(H.closeModal(),H.closeSheet(),1)`); await zz(500); await sheet('decor_new', { kind: 'decorSpot', slot: 'core:3' }, 2600); await js(`(H.closeSheet(),1)`);
}
if (want('land')) { await play('petal_creek', { locked: true }); await look(0.5, 0.66, 0.62); await zz(1500); await js(`(H.openSheet({kind:'land',id:'land2'}),1)`); await zz(1600); await shot('land'); }
if (want('pc')) { await play('sprout_meadow', { w: 960, h: 540 }); await look(0.5, 0.45, 0.9); await zz(1500); await shot('pc'); }
if (want('night')) { await play('tide_lagoon', { hour: 23 }); await look(0.5, 0.46, 0.8); await zz(1500); await shot('night'); }
if (some(['winter', 'fest', 'winter_mochi'])) { await play('sprout_meadow', { winter: true }); await look(0.5, 0.45, 0.8); await zz(1500); await shot('winter'); await sheet('fest', { kind: 'fest' }, 2600); await sheet('winter_mochi', { kind: 'pedia', biome: 'sprout_meadow', winter: true }, 3000); }
if (want('title')) { await size(390, 844); await send('Page.navigate', { url: URL_ + '?t' }); await until(`game.scene.getScene('Title')?.sys.isActive()`); await zz(6500); await shot('title'); }

if (some(['adventure_map', 'island', 'island_talk', 'island_harbor', 'fishing'])) {
  await play('sprout_meadow'); await js(`(()=>{const s=mh.state;s.adv.done=1;s.adv.trip=null;H.openAdvMap();return 1})()`); await until(`game.scene.getScene('AdvMap').ready`); await zz(3000); await shot('adventure_map');
  const go = async step => { await js(`(()=>{const s=mh.state;s.isle.step=${step};s.isle.hearts=${step > 4 ? 10 : 0};s.isle.lead=Object.keys(s.mochi)[3];s.isle.pos=null;const M=game.scene.getScene('AdvMap'),I=game.scene.getScene('Isle');if(M.sys.isActive()){M.scene.launch('Isle');M.scene.stop()}else{I.ready=false;I.scene.restart()}return 1})()`); await until(`game.scene.getScene('Isle').ready`); await zz(3200); };
  const stand = (x, y) => js(`(game.scene.getScene('Isle').lead.setPosition(${x},${y}),1)`);
  await go(1); await stand(1330, 1180); await zz(1800); await shot('island');
  await go(0); await stand(1390, 1190); await zz(1500); await js(`(game.scene.getScene('IsleHud').talk(),1)`); await zz(1300); await shot('island_talk');
  await go(11); await stand(1300, 1180); await zz(2000); await shot('island_harbor');
  await js(`(game.scene.getScene('IsleHud').fish(),1)`); await zz(1500); await shot('fishing');
}
if (want('machines_night')) { await play('sprout_meadow', { hour: 22 }); await js(`(H.cameras.main.setVisible(false),1)`); await look(0.36, 0.55, 1.05); await zz(2500); await shot('machines_night'); }
const AREAS = ['village', 'lagoon', 'jungle', 'volcano', 'forest', 'frost', 'candy', 'sky', 'deep'];
if (some(['land_eggs', 'land_sign', 'lands_book', 'family_book', ...AREAS.flatMap(a => [`area_${a}`, `game_${a}`])])) {
  await play('sprout_meadow'); await js(`(()=>{const s=mh.state;s.adv.done=1;s.adv.trip=null;s.isle.hearts=120;s.isle.lead=Object.keys(s.mochi)[3];return 1})()`);
  if (some(['land_eggs', 'lands_book', 'family_book'])) {
    await js(`(()=>{const s=mh.state,b=s.biomes.sprout_meadow,now=s.clock.simNow;b.hatchery.level=13;b.hatchery.slots=[null,null,null,null];[['isle',0,300000,4],['forest',1,300101,5],['sky',2,300402,6],['candy',3,300303,7]].forEach(([l,k,index,tier],i)=>{s.eggs.unshift({id:'le'+i,biome:'sprout_meadow',source:'land',land:l,at:now,prize:{tier,index}});eco.incubate(s,'sprout_meadow',i,'le'+i)});for(let i=0;i<14;i++)s.pedia[300000+Math.floor(i/4)*100+i%4]={first:1.79e9,count:1};for(let i=33;i<150;i++)s.pedia[10000+9*500+i]={first:1.79e9,count:1+i%3};return 1})()`);
    await sheet('land_eggs', { kind: 'hatchery' }); await sheet('lands_book', { kind: 'pedia', biome: 'lands' }, 3000); await sheet('family_book', { kind: 'pedia', biome: 'sprout_meadow', tier: 9, part: 3 }, 3500); await js(`(H.closeSheet(),1)`);
  }
  for (const a of AREAS) if (some([`area_${a}`, `game_${a}`]) || (a === 'forest' && want('land_sign'))) {
    await js(`(()=>{for(const k of ['World','Hud','AdvMap','Isle','IsleHud','Land','LandHud','Snow'])if(game.scene.isActive(k))game.scene.stop(k);game.scene.start('Land',{area:'${a}'});return 1})()`); await until(`game.scene.getScene('Land').ready&&game.scene.getScene('Land').area.id==='${a}'`); await zz(2600);
    await js(`(()=>{const L=game.scene.getScene('Land'),p=L.area.people[0].at;L.lead.setPosition(p.x+(p.x>900?-150:150),p.y+70);return 1})()`); await zz(2200); await shot(`area_${a}`);
    if (a === 'forest' && want('land_sign')) { await js(`(game.scene.getScene('LandHud').sign(),1)`); await zz(1200); await shot('land_sign'); await js(`(game.scene.getScene('LandHud').close(),1)`); await zz(300); }
    await js(`(game.scene.getScene('LandHud').playGame(),1)`); await zz(a === 'jungle' ? 2300 : 3200); await shot(`game_${a}`); await js(`(game.scene.getScene('LandHud').close(),1)`);
  }
}
ws.close();
