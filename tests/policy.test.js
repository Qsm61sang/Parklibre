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

test('free filters separate official confirmation, OSM reports and unknown rates',()=>{
 const confirmed=visible({...official,fee:'free',confirmedFree:true});
 const reported=visible({...osm,fee:'free',prices:{60:0},maxStay:'1 h'});
 const unknown=visible({...osm,fee:'free',feeConditions:'yes @ (Mo-Fr)'});
 assert(policy.matchesFee(confirmed,'free') && policy.matchesFee(confirmed,'confirmed'));
 assert(policy.matchesFee(reported,'free') && policy.matchesFee(reported,'osm'));
 assert(!policy.matchesFee(reported,'unknown') && !policy.matchesFee(reported,'confirmed'));
 assert.equal(reported.maxStay,'1 h');
 assert.equal(reported.prices,undefined);
 assert(policy.matchesFee(unknown,'unknown') && !policy.matchesFee(unknown,'free'));
 assert(!policy.matchesFee(visible({...osm,fee:'free',restricted:true}),'free'));
});

test('same-source matching flags nearby equivalent records and preserves identity and levels',()=>{
 const pair=[{...osm,level:'-1'},{...osm,id:'osm:node:43',level:'-1'}];
 const other={...osm,id:'osm:node:44',level:'1'};
 const rows=policy.resolve([], [...pair,other],[],now).items;
 assert.deepEqual(rows.map(row=>Boolean(row.possibleDuplicate)),[true,true,false]);
 assert.equal(rows.length,3);
});

test('expiration and contradictions suppress conditional quotes',()=>{
 const quote={minutes:60,price:2,conditions:'Tarif de jour'};
 assert.deepEqual(visible({...official,officialQuotes:[quote]}).officialQuotes,[quote]);
 assert.equal(visible({...official,officialQuotes:[quote],tariffState:'conflict'}).officialQuotes,undefined);
 assert.equal(policy.display({...official,officialQuotes:[quote]},Date.parse('2027-01-02')).officialQuotes,undefined);
});

test('Lyon legacy closure remains readable without qualifying as opening hours',()=>{
 const old={id:'lyon:gid:8201',hours:'Nuit'};
 const migrated=policy.display(old,now);
 assert.equal(migrated.hours,undefined);
 assert.equal(migrated.closingInformation,old.hours);
 assert.deepEqual(policy.display(migrated,now),migrated);
 assert.equal(policy.display({id:'lpa:1',hours:'24/7'},now).hours,'24/7');
});
test('Invalid expiration cannot enter a ranking',()=>{
 const row=policy.display({...official,tariffExpiry:'invalid',prices:{60:1}},now);
 assert.equal(row.prices,undefined);
});
test('Quality counts use the same duration and expiry rules as the ranking',()=>{
 const quality=require('../scripts/quality.js');
 const rows=[{...official,prices:{60:1,120:2},maxStay:'1 h'},
  {...official,tariffExpiry:new Date(now).toISOString(),prices:{60:1}},
  {...official,officialQuotes:[{minutes:60},{minutes:60}]}];
 const stats=quality(rows,now);
 assert.equal(stats.expired,1);
 assert.deepEqual(stats.durations[60],{ranked:1,conditional:1});
 assert.equal(stats.durations[120].ranked,0);
 assert.equal(stats.within30Days,2);
});

test('Ambiguous capacities and numeric levels cannot cause a merge',()=>{
 const base={...official,capacity:310,level:0,fee:'paid'};
 for(const candidate of [{capacity:300,level:0},{capacity:310,level:1}]){
  const pair=policy.resolve([base],[{...osm,...candidate,references:base.references}],[],now).items;
  assert.equal(pair.length,2);
  assert.equal(Boolean(pair[0].possibleDuplicate),candidate.level===0);
 }
});
test('Variant names produce warnings only, even without identifiers in common',()=>{
 const rows=policy.resolve([{...official,name:'Perrache Archives'}],
  [{...osm,name:'Archives'}],[],now).items;
 assert.equal(rows.length,2);
 assert(rows.every(row=>row.possibleDuplicate));
});
test('Unverified quotes never enter a ranking',()=>{
 assert.equal(visible({...official,tariffExpiry:undefined,prices:{60:1}}).prices,undefined);
 assert.equal(visible({...osm,fee:'paid',prices:{60:1}}).prices,undefined);
});

test('Antibes records expire without inventing hourly quotes and conflicts stay hidden',()=>{
 const rows=require('../data/regions/antibes.json').rows;
 assert.equal(rows.length,13);
 for(const row of rows){
  const expiry=Date.parse(row.tariffExpiry);
  assert(policy.matchesFee(policy.display(row,expiry-1),'confirmed'));
  assert.equal(policy.display(row,expiry).tariffState,'expired');
  assert(!policy.matchesFee(policy.display(row,expiry),'free'));
  assert.equal(row.prices,undefined);
  assert.equal(policy.display({...row,tariffState:'conflict'},expiry-1).fee,'');
 }
});

test('Municipal reference amounts are never ranked and fail closed',()=>{
 const {comparablePrice}=require('../parking-model.js');
 for(const city of ['angers','rouen','rochelle']){
  const rows=require('../data/regions/'+city+'.json').rows.filter(r=>r.referenceRates);
  assert(rows.length);
  for(const row of rows){
   const start=Date.parse(row.referencePublished);
   assert.deepEqual(policy.display(row,start).referenceRates,row.referenceRates);
   for(const minutes of Object.keys(row.referenceRates)) assert.equal(comparablePrice(row,+minutes),null);
   assert(!policy.display(row,start-1).referenceRates);
   assert(!policy.display(row,Date.parse(row.tariffExpiry)).referenceRates);
   for(const change of [{referenceRates:{60:0}},{referenceRates:{90:1}},{tariffState:'conflict'},{tariffExpiry:null}]){
    assert(!policy.display({...row,...change},start).referenceRates);
   }
  }
 }
});

test('A nearby free declaration blocks municipal amounts without merging',()=>{
 const row=require('../data/regions/angers.json').rows.find(r=>r.referenceRates);
 const other={...osm,coords:row.coords,name:row.name,fee:'free'};
 const result=policy.resolve([row],[other],[],Date.parse(row.referencePublished));
 assert.equal(result.items.length,2);
 assert(result.items.every(r=>r.tariffState==='conflict' && !r.referenceRates));
});

test('La Rochelle requires explicit day conditions and exact published durations',()=>{
 const rows=require('../data/regions/rochelle.json').rows;
 assert(!rows.some(r=>r.id.endsWith('17300-P-011')));
 for(const row of rows.filter(r=>r.referenceRates)){
  const start=Date.parse(row.updated);
  assert(!policy.display({...row,referencePeriod:null},start).referenceRates);
  assert(!policy.display({...row,referenceRates:{...row.referenceRates,1440:row.referenceRates[120]}},start).referenceRates);
 }
});

test('Paris calendar groups January deadlines and counts conflicts only once',()=>{
 const quality=require('../scripts/quality.js');
 const row={...official,tariffExpiry:'2026-12-31T23:00:00Z',prices:{60:1}};
 const stats=quality([row,{...row,id:'second',tariffState:'conflict'}],now);
 assert.deepEqual(stats.deadlines,{'2027-01-01':{total:2,conflicts:1}});
 assert(!policy.display(row,Date.parse(row.tariffExpiry)).prices);
});

test('LPA day arithmetic stays outside ranking and rejects ambiguous or expired rates',()=>{
 const {daytimeEstimate,insideDayBand,comparablePrice}=require('../parking-model.js');
 const tiles=Object.values(require('../data/manifest.json').cities.lyon.tiles);
 const records=[...new Map(tiles.flatMap(hash=>require('../data/tiles/'+hash+'.json')).map(r=>[r.id,r])).values()];
 const row=records.find(r=>r.id==='lpa:LPA0774');
 const estimate=(r,time='10:00',minutes=60)=>daytimeEstimate(r,minutes,time,now);
 assert.deepEqual(estimate(row),{count:4,unit:0.6,total:2.4});
 assert.equal(comparablePrice(row,60),null);
 assert(estimate(row,'19:00'));
 for(const time of ['08:59','19:01','23:30','09:60','']) assert.equal(estimate(row,time),null);
 for(const change of [{staleAt:1},{tariffState:'conflict'},{hours:''},{rateConditions:'?'},{officialQuotes:[...row.officialQuotes,...row.officialQuotes]}]){
  assert.equal(estimate({...row,...change}),null);
 }
 assert.equal(estimate(row,'10:00',20),null);
 assert.equal(daytimeEstimate(row,60,'10:00',Date.parse(row.tariffExpiry)),null);
 assert(insideDayBand('18:00',120,8,20));
 assert(!insideDayBand('18:01',120,8,20));
 console.log('LPA · estimations de jour à 10 h pour une heure',records.filter(r=>estimate(r)).length);
});

test('Paris calendar rejects missing or repeated hours and flags holidays across midnight',()=>{
 const {plannedStay}=require('../parking-model.js');
 for(const day of ['2027-03-28','2027-10-31','2027-02-29']) assert(plannedStay(day,'02:30',60).error);
 assert.equal(plannedStay('2027-03-28','01:30',60).finish,'2027-03-28 03:30');
 assert(plannedStay('2027-03-28','01:30',60).clockChange);
 assert(plannedStay('2026-12-31','23:30',60).holiday);
 assert(!plannedStay('2026-12-15','23:30',60).holiday);
});

test('Night estimate needs a matching cap and one unambiguous band',()=>{
 const {plannedStay,nightEstimate}=require('../parking-model.js');
 const row=Object.values(require('../data/manifest.json').cities.lyon.tiles)
  .flatMap(h=>require('../data/tiles/'+h+'.json')).find(r=>r.id==='lpa:LPA0774');
 const quote=(time,day='2026-12-15',item=row)=>nightEstimate(item,60,time,plannedStay(day,time,60),now);
 assert.equal(quote('23:30').total,2.4);
 assert.equal(quote('23:30').cap,5.4);
 assert.equal(quote('23:30','2026-12-24'),null);
 for(const t of ['19:30','08:30','10:00']) assert.equal(quote(t),null);
 assert.equal(quote('23:30',undefined,{...row,officialQuotes:row.officialQuotes.slice(0,1)}),null);
});

test('LPA exige sept jours distincts sans restriction de validité',()=>{
 const {continuous}=require('../scripts/schedules');
 const dayOfWeek='Monday Tuesday Wednesday Thursday Friday Saturday Sunday'.split(' ').map(d=>'http://schema.org/'+d);
 const row={opens:'00:00',closes:'23:59',dayOfWeek};
 assert.equal(continuous([row]),true);
 assert.equal(continuous([{...row,validThrough:'2026-12-31'}]),false);
 assert.equal(continuous([{...row,dayOfWeek:dayOfWeek.slice(1).concat(dayOfWeek[1])}]),false);
 assert.equal(continuous([{...row,dayOfWeek:dayOfWeek.slice(1).concat('Holiday')}]),false);
});

test('détection de modification, ajout et retrait des horaires officiels',()=>{
 const {scheduleChange}=require('../scripts/schedules');
 const open={hours:'24/7'};
 assert.equal(scheduleChange(open,open),null);
 assert.deepEqual(scheduleChange(open,{}),{hours:{before:'24/7',after:''}});
 assert.deepEqual(scheduleChange({},open),{hours:{before:'',after:'24/7'}});
 assert.deepEqual(scheduleChange(open,{hours:'lun.'}),{hours:{before:'24/7',after:'lun.'}});
 const legacy={id:'lyon:gid:1',hours:'Nuit'};
 assert.equal(scheduleChange(legacy,{closingInformation:'Nuit'}),null);
 assert.deepEqual(scheduleChange(legacy,{closingInformation:'Marché'}),
  {closingInformation:{before:'Nuit',after:'Marché'}});
 assert.equal(scheduleChange(open,null),null);
});

test('Lyon distingue les jours non précisés des fermetures',()=>{
 const legacy={id:'lyon:gid:42',hours:'Ouvert 24h/24h'};
 const current={id:legacy.id,closingInformation:legacy.hours};
 const result=policy.schedule(legacy);
 assert.equal(result.hours,'24 h/24 · jours non précisés');
 assert.equal(result.closingInformation,undefined);
 assert.deepEqual(policy.schedule(current),result);
 assert.deepEqual(policy.schedule(result),result);
 assert.equal(policy.schedule({...legacy,hours:'Fermé pour travaux'}).hours,undefined);
});

test('Naolib ne déduit ni ouverture générale ni gratuité des accès contrôlés',()=>{
 const {nantesHours}=require('../scripts/schedules');
 const freeAccess={presentation:"Parc-relais accessible 24h/24 et 7j/7 sans contrôle d'accès.",conditions_d_acces:'Libre'};
 assert.equal(nantesHours(freeAccess,true),'24/7');
 assert.equal(nantesHours({...freeAccess,conditions_d_acces:'Carte Libertan'},true),undefined);
 assert.equal(nantesHours({...freeAccess,presentation:freeAccess.presentation+' Sauf dimanche.'},true),undefined);
 assert.equal(nantesHours({presentation:'Parking Accessible 24h/24 et 7j/7 pour les abonnés'},false),undefined);
});

test('LPA Arlès-Dufour conserve le premier palier et applique le plafond uniquement de nuit',()=>{
 const {daytimeEstimate,nightEstimate,plannedStay,comparablePrice}=require('../parking-model');
 const row=Object.values(require('../data/manifest').cities.lyon.tiles)
  .flatMap(h=>require('../data/tiles/'+h)).find(r=>r.id==='lpa:LPA0776');
 const estimate=(r,n)=>daytimeEstimate(r,n,'10:00',now);
 assert.equal(estimate(row,60).total,1.8);
 assert.equal(estimate(row,240).total,7.2);
 assert.equal(estimate(row,255),null);
 assert.equal(comparablePrice(row,60),null);
 assert.equal(estimate({...row,officialQuotes:row.officialQuotes.filter(q=>!q.conditions.includes('minimum 4 h'))},60),null);
 const reversed={...row,officialQuotes:[...row.officialQuotes].reverse()};
 assert.equal(nightEstimate(reversed,240,'23:30',plannedStay('2026-12-15','23:30',240),now).total,4.1);
 assert.equal(daytimeEstimate(row,240,'16:01',now),null);
});

test('Saemes ne valide jamais un parking sur son seul identifiant',()=>{
 const compare=require('../scripts/saemes');
 const park={id:'paris:A',name:'Test',coords:[48.85,2.34],fee:'paid',prices:{60:2,120:4}};
 const other={id:'A',nom:'TEST',ylat:48.85,xlong:2.34,type_usagers:'tous',gratuit:0,tarif_1h:'2,00',tarif_2h:'4'};
 assert.equal(compare(park,other).status,'consistent');
 assert.deepEqual(compare(park,{...other,tarif_1h:'2.10'}).differences,[1]);
 assert.equal(compare(park,{...other,nom:'Autre'}).status,'identity');
 assert.equal(compare(park,{...other,ylat:48.88}).status,'identity');
 assert.equal(compare(park,{...other,type_usagers:'abonnés'}).status,'access');
 assert.equal(compare(park,{...other,tarif_1h:null,tarif_2h:null}).status,'unknown');
});

test('Lagrange-Maubert ne réaffiche pas un ancien prix sauvegardé',()=>{
 const row={...official,id:'paris:75105-P-077',fee:'paid',rates:'ancien',prices:{60:4.9}};
 const view=visible(row);
 assert.equal(view.tariffState,'disputed');
 assert(!view.rates && !view.prices && !view.fee);
 assert.equal(policy.display(row,Date.parse(row.tariffExpiry)).tariffState,'expired');
});

test('Naolib de nuit exige le bon site et une durée publiée entièrement dans la plage',()=>{
 const {naolibNight,plannedStay}=require('../parking-model');
 const rows=Object.values(require('../data/manifest').cities.nantes.tiles).flatMap(h=>require('../data/tiles/'+h));
 const quote=(r,t='23:30',date='2026-12-15',n=60)=>naolibNight(r,n,t,plannedStay(date,t,n),now);
 const item=rows.find(r=>r.id==='naolib:677');
 assert.equal(rows.filter(r=>quote(r)).length,10);
 assert.equal(quote(item,'19:00').price,1.6);
 assert(quote(item,'07:00'));
 for(const time of ['07:01','18:59','08:00']) assert.equal(quote(item,time),null);
 for(const date of ['2026-12-24','2026-12-31','2027-01-02']) assert.equal(quote(item,'23:30',date),null);
 for(const patch of [{name:'Autre'},{tariffState:'conflict'},{staleAt:1},{tariffExpiry:'2028-01-01'}, {officialQuotes:item.officialQuotes.concat(item.officialQuotes)}])
  assert.equal(quote({...item,...patch}),null);
 assert.equal(quote(item,'20:00','2026-12-15',180),null);
});

test('Prévision à 90 jours sans double comptage des offres conditionnelles',()=>{
 const quality=require('../scripts/quality');
 const sample=days=>({...official,fee:'paid',prices:{60:1},tariffExpiry:new Date(now+days*86400000).toISOString()});
 const stats=quality([sample(0),sample(31),sample(91),{...sample(90),id:'b',tariffState:'conflict'},
  {...sample(31),id:'c',prices:{},officialQuotes:[{minutes:60},{minutes:60}]}],now);
 assert.equal(stats.within90Days,3);
 assert.equal(stats.within30Days,0);
 assert.deepEqual(Object.values(stats.forecast),[
  {total:2,rankedHour:1,conditionalHour:1,conflicts:0},
  {total:1,rankedHour:0,conditionalHour:0,conflicts:1}]);
});

test('Bordeaux conserve les exemples hors classement et les retire au changement d’année',()=>{
 const {comparablePrice}=require('../parking-model');
 const rows=require('../data/regions/bordeaux.json').rows.filter(r=>r.referenceRates);
 assert.equal(rows.length,5);
 for(const row of rows){
  const cutoff=Date.parse('2026-12-31T23:00:00Z');
  assert(policy.display(row,cutoff-1).referenceRates);
  assert.equal(comparablePrice(policy.display(row,cutoff-1),60),null);
  assert(!policy.display(row,cutoff).referenceRates);
  assert(!visible({...row,id:'bordeaux:inconnu'}).referenceRates);
  assert(!visible({...row,tariffExpiry:'2027-02-28T00:00:00Z'}).referenceRates);
 }
});
