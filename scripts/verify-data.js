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
const quality=require('./quality.js');
const asOf=process.argv[3] && process.argv[3]!=='--json' ? Date.parse(process.argv[3]) : Date.now();
const report={version:manifest.version,asOf:new Date(asOf).toISOString(),cities:{}};
function checkCutoff(item){
 const cutoff=Date.parse(item.tariffExpiry);
 if(!Number.isFinite(cutoff) && item.tariffState!=='conflict') return;
 const hidden=policy.display(item,Number.isFinite(cutoff) ? cutoff : asOf);
 assert(!hidden.fee && !hidden.rates && !hidden.prices && !hidden.officialQuotes && !hidden.referenceRates,
  'Montant encore visible après échéance ou conflit '+item.id);
}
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
   if(item.tariffExpiry!=null) assert(Number.isFinite(Date.parse(item.tariffExpiry)),item.id);
   for(const [duration,price] of Object.entries(item.prices || {})){
    assert(/^[1-9]\d*$/.test(duration) && Number.isFinite(price) && price>=0,item.id);
   }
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
   if(policy.disputed(item)) assert(!item.rates && !item.prices && !item.officialQuotes && !item.fee);
   if(conflictLedger.has(item.id) || item.tariffState==='conflict'){
    assert.notEqual(policy.display(item).fee,'free');
    assert.equal(item.prices,undefined);
    assert.equal(item.officialQuotes,undefined);
   }
   for(const access of item.accesses || []){
    assert(access.id);
    if(access.coords) assert(validCoords(access.coords));
   }
   if(!seen.has(item.id)) checkCutoff(item);
   seen.set(item.id,item);
  }
 }
 for(const [alias,id] of aliases) assert(!seen.has(alias) || alias===id,'Alias actif ambigu');
 assert.equal(seen.size,region.stats.parkings+region.stats.streets);
 const stats=report.cities[city]=quality(seen.values(),asOf);
 console.error(city,seen.size,'objets validés · échéances à 7 j / 30 j',stats.within7Days,stats.within30Days);

}
assert.equal(version.digest('hex').slice(0,20),manifest.version);
assert.deepEqual(new Set(fs.readdirSync(path.join(root,'tiles'))),referenced);

const municipal=require('../data/municipal.json');
const config=require('./regions.json');
for(const [city,cfg] of Object.entries(config)){
 const region=municipal[city] || require('../data/regions/'+city+'.json');
 assert.equal(region.license,cfg.license);
 assert.equal(region.url,cfg.url);
 if(cfg.examples){
  assert.equal(region.gridUrl,cfg.examples.url);
  assert.match(region.gridSha256,/^[a-f0-9]{64}$/);
  assert.equal(region.rows.filter(item=>item.referenceRates).length,5);
 }
 if(cfg.grid){
  assert.equal(region.gridUrl,cfg.grid.url);
  assert.match(region.gridSha256,/^[a-f0-9]{64}$/);
  assert.equal(region.rows.filter(item=>item.referenceRates).length,7);
 }
 assert(Number.isFinite(Date.parse(region.modified)));

 assert.match(region.sha256,/^[a-f0-9]{64}$/);
 assert(region.rows.length && new Set(region.rows.map(item=>item.id)).size===region.rows.length);
 for(const item of region.rows){
  assert(validCoords(item.coords) && item.id.startsWith(city+':') && item.name && item.sourceUrl);
  assert(policy.contains(item.coords,cfg.box) && item.source===cfg.label && item.sourceUrl===cfg.link);
  assert(['caen','brieuc','loiret','tours','cannes','bayonne'].includes(city) ? item.pmrOnly && item.pmr && item.kind==='street' : item.kind==='parking');
  assert(!item.prices && !item.officialQuotes && !item.rates);
  checkCutoff(item);
  if(item.referenceRates!==undefined) assert(policy.validReference(item));
  if(city==='antibes'){
   assert.equal(item.fee,'free');
   assert.equal(item.confirmedFree,true);
   assert.equal(Date.parse(item.tariffExpiry)-Date.parse(item.updated),180*86400000);
  }else assert(!item.fee);
 }
 report.cities[city]=quality(region.rows,asOf);
}
for(const [city,stats] of Object.entries(report.cities)){
 for(const [date,group] of Object.entries(stats.deadlines).sort()){
  console.error('::warning::'+city+' · '+date+' (Paris) · '+group.total+' échéances dont '+group.conflicts+' en conflit');
 }
}
if(process.argv.includes('--json')) console.log(JSON.stringify(report,null,2));

// Local snapshot only. No network request or publication during CI.
if(process.env.GITHUB_STEP_SUMMARY){
 const lines=['## Échéances ParkLibre à 90 jours',
  'Projection sans renouvellement au '+report.asOf+'. Les prix à 1 h sont comptés par fiche.',
  '', '| Date à Paris | Territoire | Échéances | Conflits inclus | Prix classables à 1 h | Sous conditions à 1 h |',
  '|---|---|---:|---:|---:|---:|'];
 const entries=Object.entries(report.cities).flatMap(([city,stats])=>
  Object.entries(stats.forecast).map(([day,g])=>[day,city,g.total,g.conflicts,g.rankedHour,g.conditionalHour]));
 for(const fields of entries.sort()) lines.push('| '+fields.join(' | ')+' |');
 fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,lines.join('\n')+'\n');
}
