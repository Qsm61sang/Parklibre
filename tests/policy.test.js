'use strict';
// Synthetic fixtures for the decision rules. They are never packaged as live data.
const test=require('node:test');
const assert=require('node:assert/strict');
const policy=require('../data-policy.js');
const now=Date.parse('2026-12-10T00:00:00Z');
const official={id:'official:A',name:'Parking Test',kind:'parking',coords:[48.85,2.35],source:'Collectivité',
 tariffExpiry:'2027-01-01T00:00:00Z',references:['REF-123']};
const osm={id:'osm:way:42',name:'Parking Test',kind:'parking',coords:[48.8501,2.3501],source:'OpenStreetMap'};
const visible=item=>policy.display(item,now);

test('published pay status keeps its authority, ambiguous OSM free marker is blocked',()=>{
 const answer=policy.resolve([{...official,fee:'paid',prices:{60:3}}],[{...osm,fee:'free',prices:{60:0}}],[],now);
 assert.equal(visible(answer.items[0]).fee,'paid');
 assert.equal(visible(answer.items[1]).tariffState,'conflict');
 assert.equal(visible(answer.items[1]).prices,undefined);
});

test('a shared reference lets current official evidence confirm free and preserve both accesses',()=>{
 const entry={id:'car-entrance',mode:'vehicle',coords:official.coords};
 const foot={id:'foot-entrance',mode:'foot',coords:osm.coords};
 const answer=policy.resolve([{...official,fee:'free',confirmedFree:true,accesses:[entry]}],
  [{...osm,fee:'paid',references:['REF-123'],accesses:[foot]}],[],now);
 assert.equal(answer.items.length,1);
 assert.equal(visible(answer.items[0]).fee,'free');
 assert.deepEqual(answer.items[0].aliases,[osm.id]);
 assert.deepEqual(answer.items[0].accesses.map(item=>item.id),[entry.id,foot.id]);
});

test('ambiguous free official is hidden, including when a source disappears',()=>{
 const evidence={...official,fee:'free',confirmedFree:true};
 const answer=policy.resolve([evidence],[{...osm,fee:'paid'}],[],now);
 assert.equal(visible(answer.items[0]).tariffState,'conflict');
 assert.equal(visible(policy.resolve([evidence],[],answer.conflicts,now).items[0]).fee,'');
});

test('expired, OSM-only and unconfirmed free records cannot pass the free criterion',()=>{
 const free={...official,fee:'free',confirmedFree:true,prices:{60:0}};
 assert.equal(policy.display(free,Date.parse('2027-01-01')).tariffState,'expired');
 assert.equal(visible({...osm,fee:'free',prices:{60:0}}).tariffState,'osmFree');
 assert.equal(visible({...free,confirmedFree:false}).tariffState,'unchecked');
});

test('two official prices for the same duration disagree',()=>{
 const answer=policy.resolve([{...official,fee:'paid',prices:{60:3}},
  {...official,id:'official:B',fee:'paid',prices:{60:4}}],[],[],now);
 assert(answer.items.every(item=>visible(item).tariffState==='conflict' && !visible(item).prices));
});

test('distinct sides and distant objects stay independent and line distance works at cell boundaries',()=>{
 const rows=policy.resolve([{...official,kind:'street',fee:'free',side:'left'}],
  [{...osm,kind:'street',fee:'paid',side:'right'}],[],now);
 assert.equal(rows.disagreements,0);
 const line=[[48.849,2.349],[48.851,2.351]];
 assert(policy.distance(official.coords,policy.nearest(official.coords,line))<1);
 assert(policy.cells([47.12,-1.76,47.13,-1.75]).some(key=>key.endsWith(',-88')));
});
