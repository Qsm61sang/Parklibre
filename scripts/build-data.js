'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const zlib = require('node:zlib');
const model = require('../parking-model.js');
const policy = require('../data-policy.js');
const cities = require('./cities.json');

const [input, output, previous] = process.argv.slice(2);
if(!input || !output || fs.existsSync(output)) throw Error('Usage: node scripts/build-data.js COLLECTE NOUVEAU_DOSSIER [LOT_PRÉCÉDENT]');
const read = (file,root=input)=>JSON.parse(fs.readFileSync(path.join(root,file+'.json'),'utf8'));
const write = (file,value,root)=>fs.writeFileSync(path.join(root,file+'.json'),JSON.stringify(value)+'\n');
const now = Date.now();
const newDate = new Date(now).toISOString();
const parisYear = Number(new Intl.DateTimeFormat('fr-FR',{year:'numeric',timeZone:'Europe/Paris'}).format(now));
const day = 864e5;
const metrics = read('metrics');
const old = output!=='--review' && previous && read('manifest',previous);
const total = Object.values(metrics).reduce((sum,m)=>sum+m.bytes,0);
if(total>1_800_000_000) throw Error('Budget de collecte dépassé');
if(old){
 for(const [key,metric] of Object.entries(old.sources)){
  const current = metrics[key];
  if(!current || current.records < metric.records*.8 || (metric.timestamp && current.timestamp < metric.timestamp)){
   throw Error('Régression détectée dans '+key);
  }
 }
}
const sourceUrl = {
 lyon:'https://www.data.gouv.fr/datasets/parkings-de-la-metropole-de-lyon',
 lpa:'https://www.data.gouv.fr/datasets/parkings-lyon-parc-auto-de-la-metropole-de-lyon-v2',
 nantes:'https://www.data.gouv.fr/datasets/parkings-publics-naolib-de-la-ville-de-nantes',
 relay:'https://www.data.gouv.fr/datasets/parkings-relais-naolib-de-nantes-metropole',
 nantesRates:'https://www.data.gouv.fr/datasets/tarifs-horaires-des-parkings-publics-et-parkings-relais-naolib-de-nantes-metropole'
};
const coords = row => [row.geometry?.coordinates?.[1],row.geometry?.coordinates?.[0]];
const expiry = (updated,days=180)=>{
 const time = Date.parse(updated);
 return time>0 && time<=now ? new Date(time+days*day).toISOString() : '1970-01-01T00:00:00Z';
};
const amount = value => Number.isFinite(value) && value>=0;
const text = value => String(value ?? '').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();
const memo = (key,map)=>map.get(key) || [];
const makeGroups = (items,key)=>{
 const map=new Map();
 for(const item of items){
  const value=key(item);
  if(!map.has(value)) map.set(value,[]);
  map.get(value).push(item);
 }
 return map;
};

function paris(){
 const parks=read('paris').map(row=>{
  const item=model.parisParking(row), p=row.properties;
  const updated=Date.parse(p.date_th)>0 ? p.date_th : item.updated;
  const contradictory=item.fee==='free' && Object.values(item.prices).some(price=>price>0);
  return {...item,updated,tariffExpiry:expiry(updated,365),confirmedFree:item.fee==='free' && model.normalized(p.type_usagers)==='tous',
   references:[p.id],accesses:p.parklibre_accesses?.map(entry=>({
    ...entry,...(entry.coords && policy.distance(item.coords,entry.coords)>500 && {locationUnverified:true})
   })),
   ...(contradictory && {tariffState:'conflict',paidEvidence:true})};
 });
 const streets=read('paris-street').map(row=>model.parisStreet(row)).filter(Boolean)
  .map(item=>({...item,confirmedFree:item.fee==='free',tariffExpiry:item.fee==='free' ? expiry(item.updated) : undefined,
   aliases:item.legacyId ? ['paris-street:ancien:'+item.legacyId] : undefined}));
 return [...parks,...streets];
}

function lyon(){
 const units={MIN:'min',HUR:'h',DAY:'jour(s)',Sortie:'sortie(s)'};
 const terms=rate=>{
  const window=[rate['schema:validFrom'],rate['schema:validThrough']].filter(Boolean).join(' – ');
  const eligibility=rate['schema:eligibleQuantity'];
  const unit=eligibility && (units[eligibility['schema:unitCode']] || eligibility['schema:unitCode']);
  const limits=eligibility && [
   Number.isFinite(eligibility['schema:minValue']) && 'minimum '+eligibility['schema:minValue']+' '+unit,
   Number.isFinite(eligibility['schema:maxValue']) && 'maximum '+eligibility['schema:maxValue']+' '+unit
  ].filter(Boolean).join(', ');
  return [window && 'Horaires '+window,limits && 'Éligibilité · '+limits].filter(Boolean);
 };
 const access=makeGroups(read('lyon-access'),row=>row.properties.parking_identifier);
 const inventories=read('lyon').map(row=>{
  const p=row.properties;
  const fee={Gratuit:'free',Payant:'paid'}[p.reglementation] || '';
  const excluded=p.avancement!=='Existant' || /réservé|privé/i.test(p.usage || '') ||
   (/privé/i.test(p.typeparking || '') && !/horaire|mixte/i.test(p.usage || ''));
  const conditions=p.reglementation==='Zone bleue' || /contrôle/i.test(p.usage || '') ? [p.reglementation,p.usage].filter(Boolean).join(' · ') : '';
  return {id:'lyon:gid:'+p.gid,source:'Métropole de Lyon',sourceUrl:sourceUrl.lyon,coords:coords(row),name:p.nom,
   kind:'parking',fee,confirmedFree:false,excluded,feeConditions:conditions,
   tariffState:conditions && !fee ? 'conditional' : fee==='free' ? 'officialFreeUnverified' : undefined,
   type:p.situation,capacity:p.capacite,accessibleSpaces:p.capacitepmr,pmr:p.capacitepmr>0,closingInformation:p.fermeture,maxHeight:p.gabarit,
   references:[p.idparking,p.idfournisseur].filter(Boolean),operator:p.gestionnaire};
 });
 const lpa=read('lyon-lpa').map(row=>{
  const p=row.properties;
  const offers=(p.offer || []).flatMap(o=>{
   const prices=(o['schema:priceSpecification'] || []).filter(r=>r['mv:validForVehicle']==='Voiture' &&
    r['schema:priceCurrency']==='EUR' && amount(r['schema:price']) &&
    ['MIN','HUR','DAY'].includes(r['schema:unitCode']));
   return prices.length ? [{name:o['schema:name'],updated:o.lastUpdate,prices}] : [];
  });
  const updated=offers.map(o=>o.updated).filter(Boolean).sort()[0];
  const rates=offers.flatMap(o=>o.prices.map(r=>
   [o.name,r['schema:name'],r['schema:price'].toFixed(2)+' €',...terms(r)].filter(Boolean).join(' · '))).join('\n');
  const minutesPerUnit={MIN:1,HUR:60,DAY:1440};
  const officialQuotes=offers.flatMap(offer=>offer.prices.flatMap(rate=>{
   const quantity=rate['schema:referenceQuantity']?.['schema:value'];
   if(!Number.isFinite(quantity) || quantity<=0) return [];
   const minutes=quantity*minutesPerUnit[rate['schema:unitCode']];
   if(minutes===15 && rate['schema:name']==='15 minutes' &&
      (rate['schema:unitCode']!=='MIN' || rate['schema:billingIncrement']!==15)){
    throw Error('Unité de facturation à vérifier '+p.identifier);
   }
   const conditions=[offer.name,rate['schema:name'],...terms(rate)].filter(Boolean).join(' · ');
   if(!conditions) return [];
   return [{minutes,price:rate['schema:price'],conditions}];
  }));
  const parkingAccess=memo(p.identifier,access).map(row=>({id:row.properties.identifier,
   name:row.properties.address?.['schema:streetAddress'] || row.properties.category,coords:coords(row),
   mode:row.properties.pedestrianaccess===true ? 'foot' : row.properties.pedestrianaccess===false ? 'vehicle' : undefined,
   sourceUrl:'https://www.data.gouv.fr/datasets/acces-des-parkings-lyon-parc-auto-de-la-metropole-de-lyon'}));
  const schedules=p.openinghoursspecification || [];
  const hours=require('./schedules').continuous(schedules) ? '24/7' : schedules.map(o=>
   [o.dayOfWeek?.map(d=>({Monday:'lun.',Tuesday:'mar.',Wednesday:'mer.',Thursday:'jeu.',Friday:'ven.',Saturday:'sam.',Sunday:'dim.'}[d.split('/').pop()] || d)).join(', '),
    [o.opens,o.closes].filter(Boolean).join('–')].filter(Boolean).join(' ')).join(' · ');
  const capacity=p.capacity?.find(c=>c['mv:validForVehicle']==='mv:Car' && !c['mv:userGroup'])?.['mv:maximumValue'];
  return {id:'lpa:'+p.identifier,source:'Lyon Parc Auto / Métropole de Lyon',sourceUrl:sourceUrl.lpa,
   kind:'parking',name:p.name,coords:coords(row),excluded:p.publicaccess!==true,references:[p.identifier],
   fee:offers.some(o=>o.prices.some(r=>r['schema:price']>0))?'paid':'',rates,updated,
   tariffExpiry:rates ? expiry(updated) : undefined,officialQuotes,capacity,hours,accesses:parkingAccess,
   rateConditions:rates ? 'Se référer à la grille publiée pour la durée et les horaires.' : undefined,
   maxHeight:p.vehicleheightlimitinm ? p.vehicleheightlimitinm+' m' : ''};
 });
 const byRef=makeGroups(inventories,row=>row.references[1]);
 for(const park of lpa){
  const rows=memo(park.references[0],byRef);
  if(rows.length!==1) continue;
  const inventory=rows[0];
  if(inventory.excluded || park.excluded) continue;
  park.aliases=[inventory.id];
  park.references=[...new Set([...park.references,...inventory.references])];
  park.type=inventory.type;
  park.accessibleSpaces=inventory.accessibleSpaces;
  park.pmr=inventory.pmr;
  if(inventory.fee==='free' && park.fee==='paid') park.tariffState=policy.display(park,now).fee==='paid' ? undefined : 'conflict';
  inventory.folded=true;
 }
 return [...inventories.filter(row=>!row.folded),...lpa];
}

function nantes(){
 const nameKey=value=>policy.compact(String(value || '').replace(/^P\s*\+\s*R\s*/i,''));
 const tariff=makeGroups(read('nantes'),row=>nameKey(row.nom_parking));
 const year=metrics.nantes.tariffYear;
 const tariffExpiry=year===parisYear ? (year+1)+'-01-01T00:00:00+01:00' : '1970-01-01T00:00:00Z';
 const locations=[...read('nantes-parking').map(row=>[row,false]),...read('nantes-relay').map(row=>[row,true])];
 const counts=makeGroups(locations,([row])=>nameKey(row.properties.nom_complet));
 return locations.map(([row,relay])=>{
  const p=row.properties, key=nameKey(p.nom_complet), matches=memo(key,tariff);
  const t=memo(key,counts).length===1 && matches.length===1 ? matches[0] : null;
  const labels={'10min':'10 min','20min':'20 min','30min':'30 min','40min':'40 min','50min':'50 min',
   '1h':'1 h','1h30':'1 h 30','2h':'2 h','2h30':'2 h 30','3h':'3 h','11h':'11 h'};
  const published=Object.entries(t || {}).filter(([key,value])=>key!=='nom_parking' && amount(value));
  const rates=published.map(([key,value])=>
   (key.startsWith('nuit_') ? 'Nuit · ' : 'Jour · ')+(labels[key.replace('nuit_','')] || key.replace('nuit_3h_et','3 h et plus'))+
   ' · '+value.toFixed(2)+' €').join('\n');
  const conditions=text(p.conditions_d_acces);
  const controlled=relay && !/^(?:accès )?libre$/i.test(conditions);
  const prices={};
  for(const [duration,key] of [[30,'30min'],[60,'1h'],[120,'2h']]){
   if(!controlled && t?.[key]>0 && t[key]===t['nuit_'+key]) prices[duration]=t[key];
  }
  const durations={'10min':10,'20min':20,'30min':30,'40min':40,'50min':50,
   '1h':60,'1h30':90,'2h':120,'2h30':150,'3h':180,'11h':660};
  const officialQuotes=published.flatMap(([field,price])=>{
   const night=field.startsWith('nuit_');
   const minutes=durations[field.replace(/^nuit_/,'')];
   if(!minutes || prices[minutes]===price) return [];
   return [{minutes,price,conditions:[night ? 'Tarif de nuit' : 'Tarif de jour',
    controlled && (conditions || 'Modalités d’accès à vérifier.')].filter(Boolean).join(' · ')}];
  });
  const paid=published.some(([,value])=>value>0);
  return {id:(relay?'naolib-relay:':'naolib:')+p.idobj,kind:'parking',name:p.nom_complet,coords:coords(row),
   hours:require('./schedules').nantesHours(p,relay),
   source:'Nantes Métropole / Naolib',sourceUrl:t ? sourceUrl.nantesRates : relay ? sourceUrl.relay : sourceUrl.nantes,
   fee:!controlled && paid ? 'paid' : '',paidEvidence:paid,
   tariffState:controlled ? 'conditional' : undefined,feeConditions:controlled ? conditions || 'Modalités d’accès à vérifier.' : '',
   rates,prices,officialQuotes,tariffExpiry:rates ? tariffExpiry : undefined,
   capacity:p.capacite_voiture,accessibleSpaces:p.capacite_pmr,pmr:p.capacite_pmr>0,
   type:relay ? 'Parc relais' : model.normalized(p.libtype)==='souterrain' ? 'Souterrain' : p.libcategorie,
   references:[p.idobj],operator:p.exploitant};
 });
}

function osm(city){
 const data=read('osm-'+city), entrances=[];
 const items=data.items.flatMap(element=>{
  const center=[element.center.lat,element.center.lon], tags=element.tags;
  if(tags.amenity==='parking_entrance'){
   entrances.push({id:'osm:'+element.type+':'+element.id,coords:center,
    mode:tags.foot==='yes' && !model.publicAccess({access:tags.vehicle}) ? 'foot' : undefined,
    restricted:!model.publicAccess(tags),name:tags.name || tags.ref || 'Accès OpenStreetMap',
    maxHeight:tags.maxheight,reference:tags['ref:parking']});
   return [];
  }
  // Non-public parking geometry is still useful for checking a plausible match.
  const excluded=tags.amenity==='parking' && !model.publicAccess(tags);
  const parsed=model.osmItems([excluded ? {...element,tags:{...tags,access:'yes',vehicle:'yes',motor_vehicle:'yes',
   motorcar:'yes',restriction:undefined,'access:conditional':undefined,'vehicle:conditional':undefined,
   'motor_vehicle:conditional':undefined,'motorcar:conditional':undefined,'restriction:conditional':undefined}} : element],center);
  return parsed.map(item=>({...item,excluded,bounds:element.bounds,
   references:[tags['ref:parking'],tags.ref].filter(Boolean),
   paidEvidence:tags.fee==='yes' || /(?:^|;\s*)yes\s*@/i.test(item.feeConditions || tags['fee:conditional'] || '') ||
    Boolean(item.rateConditions && /[1-9]/.test(item.rateConditions.split('@')[0]))}));
 });
 const byRef=makeGroups(entrances.filter(a=>a.reference),a=>a.reference);
 const parkings=items.filter(item=>item.kind==='parking');
 const parkingCells=new Map();
 for(const park of parkings){
  for(const key of policy.cells(park.bounds)){
   if(!parkingCells.has(key)) parkingCells.set(key,[]);
   parkingCells.get(key).push(park);
  }
  const linked=[...new Set(park.references.flatMap(ref=>memo(ref,byRef)))].filter(entry=>policy.distance(entry.coords,park.coords)<400);
  if(linked.length) park.accesses=linked;
 }
 for(const entry of entrances){
  if(entry.reference) continue;
  const key=policy.cells([...entry.coords,...entry.coords])[0];
  const matches=memo(key,parkingCells).filter(park=>policy.contains(entry.coords,park.bounds));
  if(matches.length===1) (matches[0].accesses ??= []).push(entry);
 }
 return items;
}

if(output==='--review'){
 const review=require('./review.js');
 review({paris:paris(),lyon:lyon(),nantes:nantes()},input,process.argv[5],now);
 process.exitCode=0;
 return;
}
if(metrics.nantes.tariffYear!==parisYear || !metrics.nantes.producerPeriodSource){
 throw Error('Grille Naolib non confirmée pour l’année en cours à Paris. Conserver le lot précédent.');
}
const staging=fs.mkdtempSync(path.join(path.dirname(output),'.parklibre-build-'));
try{
 const manifest={schema:1,version:'',generatedAt:newDate,cities:{},sources:metrics};
 const version=crypto.createHash('sha256');
 for(const [city,normalize] of Object.entries({paris,lyon,nantes})){
  const stats={official:0,osm:0,parkings:0,streets:0,accesses:0,vehicleAccesses:0,pedestrianAccesses:0,conflicts:0,parkingConflicts:0,free:0,paid:0,bytes:0,gzipBytes:0,largestTile:0};
  const config=cities[city];
  const valid=item=>item.id && item.coords.every(Number.isFinite) && policy.contains(item.coords,config.extract);
  const official=normalize().filter(valid);
  const osmItems=osm(city).filter(item=>item.geometry || valid(item));
  if(official.length<15 || osmItems.length<50) throw Error('Volume normalisé insuffisant : '+city);
  const oldConflicts=old ? read(city+'-conflicts',previous) : [];
  const resolved=policy.resolve(official,osmItems,oldConflicts,now);
  const tiles = new Map(), ids=new Set();
  for(const item of resolved.items){
   if(ids.has(item.id)) throw Error('Identifiant en double : '+item.id);
   ids.add(item.id);
   const {bounds,references,excluded,paidEvidence,...fields}=policy.disputed(item) ? policy.display(item,now) : item;
   const row=Object.fromEntries(Object.entries(fields).filter(([,value])=>value!=='' && value!=null));
   const box=row.geometry?.length ? bounds : [...row.coords,...row.coords];
   for(const tile of policy.cells(box,row.kind==='street' ? .01 : .02)){
    const key=row.kind+':'+tile;
    if(!tiles.has(key)) tiles.set(key,[]);
    tiles.get(key).push(row);
   }
   stats[item.source==='OpenStreetMap' ? 'osm' : 'official']++;
   stats[item.kind==='parking'?'parkings':'streets']++;
   stats.accesses+=item.accesses?.length || 0;
   stats.vehicleAccesses+=(item.accesses || []).filter(a=>a.mode==='vehicle').length;
   stats.pedestrianAccesses+=(item.accesses || []).filter(a=>a.mode==='foot').length;
   if(item.tariffState==='conflict'){
    stats.conflicts++;
    if(item.kind==='parking') stats.parkingConflicts++;
   }
   const fee=policy.display(item,now).fee;
   if(fee) stats[fee]++;
  }
  const oldStats=old?.cities[city]?.stats;
  if(oldStats && (stats.official<oldStats.official*.8 || stats.osm<oldStats.osm*.8)) throw Error('Couverture en baisse : '+city);
  write(city+'-conflicts',resolved.conflicts,staging);
  const hashes={};
  for(const [id,rows] of [...tiles.entries()].sort()){
   const binary=Buffer.from(JSON.stringify(rows)+'\n');
   if(binary.length>600_000) throw Error('Lot géographique trop lourd : '+city+' '+id);
   const hash=crypto.createHash('sha256').update(binary).digest('hex').slice(0,20);
   hashes[id]=hash;
   const file=path.join(staging,'tiles',hash+'.json');
   fs.mkdirSync(path.dirname(file),{recursive:true});
   fs.writeFileSync(file,binary);
   version.update(city+' '+id+' '+hash+'\n');
   stats.bytes+=binary.length;
   stats.gzipBytes+=zlib.gzipSync(binary).length;
   stats.largestTile=Math.max(stats.largestTile,binary.length);
  }
  if(stats.bytes>25_000_000) throw Error('Budget statique par territoire dépassé : '+city);
  manifest.cities[city]={label:config.label,box:config.box,tiles:hashes,stats};
  console.log(city,JSON.stringify({...stats,tiles:tiles.size,matchedDisagreements:resolved.disagreements}));
 }
 manifest.version=version.digest('hex').slice(0,20);
 write('manifest',manifest,staging);
 fs.renameSync(staging,output);
}catch(error){
 fs.rmSync(staging,{recursive:true,force:true});
 throw error;
}
