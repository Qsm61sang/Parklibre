'use strict';
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const crypto=require('node:crypto');
const policy=require('../data-policy.js');
const coverage=require('./cities.json');
const root=process.argv[2] || 'data';
const manifest=JSON.parse(fs.readFileSync(path.join(root,'manifest.json')));
assert.equal(manifest.schema,1);
assert.deepEqual(Object.keys(manifest.cities),Object.keys(coverage));
for(const [city,region] of Object.entries(manifest.cities)){
 assert.deepEqual(region.box,coverage[city].box);
 const seen=new Map(), conflictLedger=new Set(JSON.parse(fs.readFileSync(path.join(root,city+'-conflicts.json'))));
 for(const [key,hash] of Object.entries(region.tiles)){
  assert.match(key,/^(parking|street):-?\d+,-?\d+$/);
  assert.match(hash,/^[0-9a-f]{20}$/);
  const buffer=fs.readFileSync(path.join(root,'tiles',hash+'.json'));
  assert.equal(crypto.createHash('sha256').update(buffer).digest('hex').slice(0,20),hash);
  for(const item of JSON.parse(buffer)){
   assert.equal(item.coords.length,2);
   assert(item.coords.every(Number.isFinite));
   assert(item.id && ['street','parking'].includes(item.kind) && item.source);
   if(seen.has(item.id)) assert.deepEqual(seen.get(item.id),item);
   if(conflictLedger.has(item.id) || item.tariffState==='conflict'){
    assert.notEqual(policy.display(item).fee,'free');
    assert.equal(item.prices,undefined);
   }
   for(const access of item.accesses || []) assert(access.id);
   seen.set(item.id,item);
  }
 }
 assert.equal(seen.size,region.stats.parkings+region.stats.streets);
 console.log(city,seen.size,'objets validés');
}
