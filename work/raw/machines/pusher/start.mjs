// Writes the full machine a new player finds: a pile that has already settled.
import { Pusher } from './sim.mjs'; import { writeFileSync } from 'node:fs';
const K=['coin','egg','fruit','gold','basket','bag'], p=new Pusher(7); p.fill(['egg','fruit','basket','fruit','bag','gold','egg','basket']);
for(let i=0;i<60;i++){p.drop('coin',Math.sin(i*.9)*.9);for(let k=0;k<60;k++)p.step();} 
const rows=p.bodies.filter(b=>b.on).map(b=>[K.indexOf(b.kind),Math.round(b.x),Math.round(b.z),Math.round(b.y),0]);
writeFileSync('../../../../game/src/data/pusherPile.ts',`// The pile a new player finds in Mochi Push: kind, x, z, height, rarity of an egg (drawn when the machine is first opened). Made by work/raw/machines/pusher/start.mjs.\nexport const START_PILE: number[][] = ${JSON.stringify(rows)};\n`);
console.log(rows.length, rows.filter(r=>r[0]).length);
