/* Coverage is independent of manifest availability so an outage never triggers Overpass in the pilot. */
const staticCoverage = {
 paris:[48.79,2.20,48.94,2.48],
 lyon:[45.56,4.68,45.94,5.08],
 nantes:[47.12,-1.76,47.36,-1.34]
};
const pilotAt = point => Object.keys(staticCoverage).find(city=>PARKLIBRE_DATA.contains(point,staticCoverage[city]));
// The extract margin can supply favorites displayed from inside the pilot.
const staticExtractCoverage = {
 paris:[48.745,2.13,48.985,2.55],
 lyon:[45.515,4.61,45.985,5.15],
 nantes:[47.075,-1.83,47.405,-1.27]
};
const pilotForFavorite = item => Object.keys(staticExtractCoverage)
 .find(city=>PARKLIBRE_DATA.contains(item.coords,staticExtractCoverage[city]));
const datasetRoot = new URL('./data/',document.baseURI);
const staticAreaKey = 'parklibre:manifest';

function loadStaticManifest(signal){
 return cached(staticAreaKey,async()=>{
  const valid=m=>m?.schema===1 && /^[a-f0-9]{20}$/.test(m.version || '') && m.cities;
  if(document.documentElement.dataset.packed==='true' && globalThis.DecompressionStream){
   try{
    const packed=await fetchJSON(new URL('manifest.json.gz',datasetRoot),signal,9500,false,true);
    if(valid(packed)) return packed;
   }catch(error){
    if(signal.aborted || error.status===429 || error.status===503 || error.name==='TimeoutError') throw error;
   }
  }
  const manifest=await fetchJSON(new URL('manifest.json',datasetRoot),signal);
  if(!valid(manifest)) throw new Error('Manifeste ParkLibre invalide');
  return manifest;
 },signal);
}

function staticCoordinates(item,center){
 return item.geometry ? {...item,coords:PARKLIBRE_DATA.nearest(center,item.geometry)} : item;
}

const tileRecoveryCache = 'parklibre-tiles:'+datasetRoot.pathname+':v075';
const tileRecoveryLimit = 160;

let tileStorage;
const tileWrites=new Set();
const openTileRecovery=()=>globalThis.caches &&
 (tileStorage ??= caches.open(tileRecoveryCache).catch(()=>null));

async function verifiedBody(data,hash){
 if(!validAreaData('static:tile',data)) throw new Error('Lot ParkLibre invalide');
 if(!globalThis.crypto?.subtle) return null;
 const body=JSON.stringify(data)+'\n';
 const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(body));
 const actual=Array.from(new Uint8Array(digest).slice(0,10),b=>b.toString(16).padStart(2,'0')).join('');
 if(actual!==hash) throw new Error('Empreinte de cellule invalide');
 return body;
}

async function recoverableTile(hash,signal,compressed,batch){
 const url=new URL('tiles/'+hash+'.json',datasetRoot);
 // The current manifest selects immutable content. Recheck even local bytes.
 let storage;
 try{
  if(globalThis.crypto?.subtle) storage=await openTileRecovery();
  const backup=await storage?.match(url);
  if(backup){
   const data=await backup.json();
   if(await verifiedBody(data,hash)) return data;
  }
 }catch{ /* Corrupt or unavailable storage must not block a fresh download. */ }
 if(signal.aborted) throw signal.reason;
 let data,body;
 if(batch){
  try{
   data=(await batch())[hash];
   body=await verifiedBody(data,hash);
  }catch(error){
   if(signal.aborted || error.status===429 || error.status===503 || error.name==='TimeoutError') throw error;
  }
 }
 if(!body && compressed && globalThis.DecompressionStream && globalThis.crypto?.subtle){
  try{
   data=await fetchJSON(url.href+'.gz',signal,9500,false,true);
   body=await verifiedBody(data,hash);
  }catch(error){
   if(signal.aborted || error.status===429 || error.status===503 || error.name==='TimeoutError') throw error;
   // Old deployments or damaged gzip copies can still serve the original tile.
  }
 }
 if(!body){
  data=await fetchJSON(url,signal);
  body=await verifiedBody(data,hash);
 }
 if(body && storage){
  const pending=storage.put(url,new Response(body)).catch(()=>{});
  tileWrites.add(pending);
  void pending.finally(()=>tileWrites.delete(pending));
 }
 return data;
}

async function trimTileRecovery(){
 if(!globalThis.caches) return;
 try{
  const storage=await openTileRecovery();
  if(!storage) return;
  const keys=await storage.keys();
  await Promise.all(keys.slice(0,Math.max(0,keys.length-tileRecoveryLimit)).map(key=>storage.delete(key)));
 }catch{}
}

async function loadStaticArea(city,center,includeStreets,signal){
 const manifest = await loadStaticManifest(signal);
 const region = manifest.cities[city];
 if(!region?.tiles) throw new Error('Secteur ParkLibre indisponible');
 const [lat,lon] = center;
 const keys=PARKLIBRE_DATA.cells([lat-.035,lon-.054,lat+.035,lon+.054]).map(key=>'parking:'+key);
 if(includeStreets) keys.push(...PARKLIBRE_DATA.cells([lat-.012,lon-.018,lat+.012,lon+.018],.01).map(key=>'street:'+key));
 const hashes=new Map();
 for(const key of keys){
  const hash=region.tiles[key];
  if(hash!==undefined) hashes.set(hash,key.split(':')[0]);
 }
 const scheduled=[...hashes.keys()];
 // Only request the bundle on a cold start, after checking local copies.
 let pendingBatch;
 const initial=manifest.initialTiles;
 const batch=city==='paris' && globalThis.DecompressionStream && globalThis.crypto?.subtle &&
  Array.isArray(initial) && initial.length===scheduled.length && initial.every(hash=>hashes.has(hash)) &&
  !scheduled.some(hash=>cache.has('tile:'+hash)) ?
  ()=>pendingBatch ??= fetchJSON(new URL('initial-'+manifest.version+'.json.gz',datasetRoot),signal,9500,false,true) : null;
 const tiles = await Promise.allSettled(scheduled.map(async hash=>{
  if(!/^[a-f0-9]{20}$/.test(hash)) throw new Error('Référence de lot ParkLibre invalide');
  return cached('tile:'+hash,()=>recoverableTile(hash,signal,manifest.gzipTiles===true,batch),signal,3600000);
 }));
 void Promise.allSettled([...tileWrites]).then(trimTileRecovery);
 if(signal.aborted) throw signal.reason;
 const successful=tiles.filter(tile=>tile.status==='fulfilled');
 const missing=tiles.length-successful.length;
 const available=Object.fromEntries(['parking','street'].map(kind=>{
  const selected=scheduled.filter(hash=>hashes.get(hash)===kind);
  return [kind,!selected.length || tiles.some((tile,index)=>hashes.get(scheduled[index])===kind && tile.status==='fulfilled')];
 }));
 if(missing && !successful.length) throw new Error('Toutes les cellules demandées sont indisponibles');
 const unique = new Map(successful.flatMap(tile=>tile.value).map(item=>[item.id,item]));
 const rows=[...unique.values()].flatMap(row=>{
  if(row.kind==='street' && !includeStreets) return [];
  const item=staticCoordinates(row,center);
  return PARKLIBRE_DATA.distance(center,item.coords) <= (item.kind==='street' ? 1250 : 3750) ? [item] : [];
 });
 return {rows,missing,available};
}

// Official supplements coexist with Overpass. Never treat a missing export as an empty list.
const reservedStreetSources=new Set(['caen','brieuc','loiret','tours','cannes','bayonne']);
const supplements=[
 {"city":"nice","label":"BNLS · transport.data.gouv.fr","box":[43.66,7.18,43.77,7.34]},
 {"city":"armor","label":"Département des Côtes d'Armor","box":[48.0,-3.7,48.95,-1.85]},
 {"city":"garonne","label":"Conseil départemental de la Haute-Garonne","box":[42.74,0.54,43.9,1.96]},
 {"city":"herault","label":"Département de l'Hérault","box":[43.26,3.07,43.97,4.18]},
 {"city":"loircher","label":"Direction Départementale des Territoires de Loir-et-Cher","box":[47.2,0.82,48.1,2.1]},
 {"city":"aude","label":"Département de l'Aude","box":[42.8,1.7,43.45,3.2]},
 {"city":"loiret","label":"Orléans Métropole","box":[47.8,1.78,47.99,2.1]},
 {"city":"rochelle","label":"Ville de La Rochelle","box":[46.11,-1.22,46.22,-1.03]},
 {"city":"cannes","label":"Mairie de Cannes","box":[43.51,6.93,43.59,7.07]},
 {"city":"bayonne","label":"Ville de Bayonne","box":[43.44,-1.53,43.53,-1.4]},
 {"city":"tours","label":"Tours Métropole Val de Loire","box":[47.28,0.48,47.5,0.79]},
 {"city":"annecy","label":"Ville d'Annecy","box":[45.85,6.06,45.97,6.2]},
 {"city":"soissons","label":"Ville de Soissons","box":[49.33,3.27,49.43,3.39]},
 {"city":"orleans","label":"Orléans Métropole","box":[47.78,1.8,47.98,2.03]},
 {"city":"marseille","label":"Métropole Aix-Marseille-Provence","box":[43,4.8,43.85,5.85]},
 {"city":"bordeaux","label":"Bordeaux Métropole","box":[44.6,-0.9,45.1,-0.3]},
 {"city":"lille","label":"Métropole Européenne de Lille","box":[50.35,2.6,50.9,3.4]},
 {"city":"montpellier","label":"Montpellier Méditerranée Métropole","box":[43.4,3.6,43.85,4.2]},
 {"city":"angers","label":"Angers Loire Métropole","box":[47.35,-0.8,47.65,-0.3]},
 {"city":"saintlouis","label":"Saint-Louis Agglomération","box":[47.45,7.3,47.8,7.8]},
 {"city":"caen","label":"Ville de Caen","box":[49.1,-0.5,49.3,-0.25]},
 {"city":"havre","label":"Ville du Havre","box":[49.42,-0.01,49.65,0.4]},
 {"city":"strasbourg","label":"Eurométropole de Strasbourg","box":[48.4,7.45,48.8,8.0]},
 {"city":"rouen","label":"Métropole Rouen Normandie","box":[49.2,0.9,49.6,1.3]},
 {"city":"rennes","label":"Rennes Métropole","box":[47.85,-2.05,48.4,-1.3]},
 {"city":"toulouse","label":"Toulouse Métropole","box":[43.35,1.15,43.85,1.75]},
 {"city":"antibes","label":"Ville d’Antibes","box":[43.53,7.02,43.65,7.17]},
 {"city":"mont","label":"Établissement public national du Mont-Saint-Michel","box":[48.56,-1.56,48.66,-1.45]},
 {"city":"brieuc","label":"Ville de Saint-Brieuc","box":[48.45,-2.84,48.56,-2.66]}
];
function supplementRows(region,signal){
 return cached('municipal:'+region.city,async()=>{
  const legacy=['rennes','toulouse'].includes(region.city);
  const file=legacy ? 'municipal.json' : 'regions/'+region.city+'.json';
  const data=await fetchJSON(new URL(file,datasetRoot),signal);
  const rows=(legacy ? data?.[region.city] : data)?.rows;
  if(!rows?.length || !validAreaData('static:municipal',rows) ||
     !rows.every(row=>(reservedStreetSources.has(region.city) ? row.kind==='street' && row.pmrOnly && row.pmr : row.kind==='parking') && row.id.startsWith(region.city+':') &&
       PARKLIBRE_DATA.contains(row.coords,region.box) && row.source===region.label &&
       (row.referenceRates===undefined || PARKLIBRE_DATA.validReference(row)) &&
       !row.prices && !row.officialQuotes && !row.rates &&
       (region.city==='antibes' ? row.fee==='free' && row.confirmedFree===true &&
        Date.parse(row.tariffExpiry)===Date.parse(row.updated)+180*86400000 : !row.fee))){
   throw new Error('Inventaire local invalide');
  }
  return rows;
 },signal);
}

function localInventories(center,includeStreets){
 return supplements.filter(region=>(includeStreets || !reservedStreetSources.has(region.city)) && PARKLIBRE_DATA.contains(center,region.box));
}
