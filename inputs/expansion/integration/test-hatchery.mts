import assert from 'node:assert/strict';
import {placeEgg,claimHatch,slotProgress,increaseCapacity} from './hatcheryModel.ts';
import type {Hatchery} from './hatcheryModel.ts';
const seed:Hatchery={capacity:2,slots:{},pets:{},inventory:[
{id:'e1',family:'sprout',shellKey:'mh_egg_sprout',resultSpeciesId:'sp_01',durationMs:1000},
{id:'e2',family:'tide',shellKey:'mh_egg_tide',resultSpeciesId:'sp_05',durationMs:2000},
{id:'e3',family:'honey',shellKey:'mh_egg_honey',resultSpeciesId:'sp_09',durationMs:3000}
]};
assert.equal(slotProgress(seed,'nest_03',0).status,'locked');
assert.throws(()=>placeEgg(seed,'nest_03','e1',0));
let state=placeEgg(seed,'nest_01','e1',100);
state=placeEgg(state,'nest_02','e2',100);
assert.equal(state.inventory.length,1);
assert.equal(slotProgress(state,'nest_01',600).progress,.5);
assert.throws(()=>placeEgg(state,'nest_01','e3',100));
assert.throws(()=>claimHatch(state,'nest_01',900));
state=JSON.parse(JSON.stringify(state)); // restart / offline interval
assert.equal(slotProgress(state,'nest_01',1100).status,'ready');
const result=claimHatch(state,'nest_01',1100);
assert.equal(result.pet.speciesId,'sp_01');
assert.equal(result.pet.id,'pet_from_e1');
assert.equal(Object.keys(result.state.pets).length,1);
assert.throws(()=>claimHatch(result.state,'nest_01',1101));
state=increaseCapacity(result.state,6);
state=placeEgg(state,'nest_03','e3',1200);
assert.equal(state.inventory.length,0);
assert.equal(slotProgress(state,'nest_02',2100).status,'ready');
assert.equal(slotProgress(state,'nest_03',4200).status,'ready');
assert.equal(slotProgress(state,'nest_12',4200).status,'locked');
assert.throws(()=>increaseCapacity(state,2));
console.log('PASS: slot locking, inventory consumption, concurrent timers, save reload, early-claim rejection, stable reward, double-claim rejection, capacity expansion.');
