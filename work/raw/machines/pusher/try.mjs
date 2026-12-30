import { Pusher } from './sim.mjs';
const mix=['egg','fruit','basket','fruit','bag','fruit','basket','gold','fruit','egg'];
for (const [name,aim] of [['sweep',c=>Math.sin(c*.21)*.8],['middle',()=>0],['side',()=>.9]]) for (const seed of [1,2]) {
  const p=new Pusher(seed), t0=Date.now(); p.fill(); let steps=0; const n0=p.bodies.length, log=[], pr=[]; let c=0,q=0,most=0;
  for (let m=0;m<8;m++){ for(let i=0;i<100;i++){ p.drop('coin',aim(c++)); if(c%12===0) p.add(mix[q++%mix.length],(p.rand()*2-1)*200,60,150); for(let k=0;k<60;k++){p.step();steps++;} } log.push(p.out.filter(b=>b.kind==='coin').length); pr.push(p.out.filter(b=>b.kind!=='coin').length); most=Math.max(most,p.bodies.length); p.out=[]; }
  console.log(name,seed,'start',n0,'coins out per 100:',log.join(' '),'| prizes:',pr.join(' '),'| most',most,'top',Math.max(...p.bodies.map(b=>b.y)).toFixed(0),'ms/step',((Date.now()-t0)/steps).toFixed(3));
}
