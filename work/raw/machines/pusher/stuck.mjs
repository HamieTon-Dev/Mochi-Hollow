// Drops coins everywhere, most of all at the walls, and looks for anything that hangs in the air or stands still too long.
import { Pusher } from './sim.mjs';
let worst=0, hang=0, tall=0;
for (const seed of [1,2]) for (const aim of [1,-1,.9,-.92,c=>Math.sin(c)]) { const p=new Pusher(seed); p.fill(); const high=new Map();
  for(let i=0;i<150;i++){ p.drop('coin',typeof aim==='function'?aim(i):aim); for(let k=0;k<60;k++){p.step(); for(const b of p.bodies) if(b.y>95){const n=(high.get(b.id)||0)+1;high.set(b.id,n);if(n>120)hang++;worst=Math.max(worst,n);} } } tall=Math.max(tall,...p.bodies.map(b=>b.y)); }
console.log('longest time above the shelf',(worst/60).toFixed(1),'s; steps hanging over 2 s:',hang,'; tallest pile',tall.toFixed(0));
