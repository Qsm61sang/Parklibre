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
assert.match(manifest.version,/^[a-f0-9]{20}$/);
assert(Number.isFinite(Date.parse(manifest.generatedAt)));
const version=crypto.createHash('sha256');
const referenced=new Set();
const validCoords=value=>Array.isArray(value) && value.length===2 &&
 value.every(Number.isFinite) && Math.abs(value[0])<=90 && Math.abs(value[1])<=180;
assert.deepEqual(Object.keys(manifest.cities),Object.keys(coverage));
for(const [city,region] of Object.entries(manifest.cities)){
 assert.deepEqual(region.box,coverage[city].box);
 const seen=new Map(), aliases=new Map(), conflictLedger=new Set(JSON.parse(fs.readFileSync(path.join(root,city+'-conflicts.json'))));
 for(const [key,hash] of Object.entries(region.tiles)){
  assert.match(key,/^(parking|street):-?\d+,-?\d+$/);
  assert.match(hash,/^[0-9a-f]{20}$/);
  version.update(city+' '+key+' '+hash+'\n');
  referenced.add(hash+'.json');
  const buffer=fs.readFileSync(path.join(root,'tiles',hash+'.json'));
  assert.equal(crypto.createHash('sha256').update(buffer).digest('hex').slice(0,20),hash);
  const local=new Set();
  for(const item of JSON.parse(buffer)){
   assert(validCoords(item.coords));
   assert(!local.has(item.id),'Identifiant répété dans une cellule');
   local.add(item.id);
   if(item.geometry) assert(item.geometry.length>=2 && item.geometry.every(validCoords));
   else assert(policy.contains(item.coords,coverage[city].extract));
   assert(key.startsWith(item.kind+':'));
   for(const alias of item.aliases || []){
    assert(!aliases.has(alias) || aliases.get(alias)===item.id,'Alias ambigu');
    aliases.set(alias,item.id);
   }
   for(const quote of item.officialQuotes || []){
    assert(item.source!=='OpenStreetMap' && Number.isFinite(quote.minutes) && quote.minutes>0 &&
      Number.isFinite(quote.price) && quote.price>=0 && typeof quote.conditions==='string' && quote.conditions.trim());
   }
   assert(item.id && ['street','parking'].includes(item.kind) && item.source);
   if(seen.has(item.id)) assert.deepEqual(seen.get(item.id),item);
   if(conflictLedger.has(item.id) || item.tariffState==='conflict'){
    assert.notEqual(policy.display(item).fee,'free');
    assert.equal(item.prices,undefined);
    assert.equal(item.officialQuotes,undefined);
   }
   for(const access of item.accesses || []){
    assert(access.id);
    if(access.coords) assert(validCoords(access.coords));
   }
   seen.set(item.id,item);
  }
 }
 for(const [alias,id] of aliases) assert(!seen.has(alias) || alias===id,'Alias actif ambigu');
 assert.equal(seen.size,region.stats.parkings+region.stats.streets);
 console.log(city,seen.size,'objets validés');
}
assert.equal(version.digest('hex').slice(0,20),manifest.version);
assert.deepEqual(new Set(fs.readdirSync(path.join(root,'tiles'))),referenced);
