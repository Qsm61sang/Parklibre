/* Shared by the static dataset builder and the browser. */
const PARKLIBRE_DATA = (() => {
 const cellSize = 0.02;
 const contains = ([lat,lon],[south,west,north,east]) =>
  lat>=south && lat<=north && lon>=west && lon<=east;
 const distance = (a,b) => {
  const rad = Math.PI/180;
  const h = Math.sin((b[0]-a[0])*rad/2)**2 +
   Math.cos(a[0]*rad)*Math.cos(b[0]*rad)*Math.sin((b[1]-a[1])*rad/2)**2;
  return 12742000*Math.asin(Math.min(1,Math.sqrt(h)));
 };
 function cells([south,west,north,east],size=cellSize){
  const result = [];
  for(let y=Math.floor(south/size);y<=Math.floor(north/size);y++){
   for(let x=Math.floor(west/size);x<=Math.floor(east/size);x++) result.push(y+','+x);
  }
  return result;
 }
 const compact = value => String(value ?? '').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase()
  .replace(/\b(parkings?|parc relais|saemes|indigo|effia|naolib|lpa|q[ -]?park|p\+r)\b/g,'')
  .replace(/[^a-z0-9]/g,'');
 const unquote = (item,state) => ({...item,fee:'',referenceRates:undefined,prices:undefined,officialQuotes:undefined,rates:undefined,tariffState:state});
 // Operator and municipal grids disagree. Lift only after a documented review.
 const disputed=item=>item.id==='paris:75105-P-077' || item.tariffState==='disputed';
 const indications = {
  disputed:'Grilles Ville et exploitant divergentes · prix suspendu',
  conflict:'Tarif à vérifier · sources contradictoires',
  expired:'Tarif à vérifier · information expirée',
  osmFree:'Gratuité indiquée par OSM, à vérifier',
  conditional:'Tarif sous conditions',
  unchecked:'Tarif à vérifier',
  officialFreeUnverified:'Gratuité publiée · date à vérifier'
 };
 // Older Lyon tiles and saved favorites stored the closure field as opening hours.
 function schedule(item){
  if(!item.id?.startsWith('lyon:gid:')) return item;
  const partial='24 h/24 · jours non précisés';
  if(item.hours===partial) return item;
  if((item.closingInformation ?? item.hours)==='Ouvert 24h/24h'){
   const {closingInformation,...rest}=item;
   return {...rest,hours:partial};
  }
  if(!item.hours || item.closingInformation!=null) return item;
  const {hours,...rest}=item;
  return {...rest,closingInformation:hours};
 }
 function validReference(item){
  const day=item.referencePublished;
  const rates=item.referenceRates;
  const local=/^rochelle:17300-P-(002|003|004|010|012|013|014)$/.test(item.id);
  if(local && (item.referencePeriod!=='Tous les jours de 8h à 20h' ||
    Object.keys(rates || {}).sort().join(',')!=='120,180,240')) return false;
  const bordeaux=/^bordeaux:(224|245|246|331|743)$/.test(item.id);
  if(bordeaux && (day!=='2026-02-28' || item.source!=='Bordeaux Métropole' ||
     Object.keys(rates || {}).sort().join(',')!=='120,1440,180,240,60')) return false;
  return (local || bordeaux || /^(angers|rouen):/.test(item.id)) && item.source!=='OpenStreetMap' &&
   !item.fee && !item.prices && !item.officialQuotes && !item.rates &&
   /^\d{4}-\d{2}-\d{2}$/.test(day) && Number.isFinite(Date.parse(day)) &&
   new Date(day).toISOString().slice(0,10)===day &&
   Date.parse(item.tariffExpiry)===(bordeaux ? Date.parse('2026-12-31T23:00:00Z') : Date.parse(day)+365*86400000) &&
   rates && typeof rates==='object' && !Array.isArray(rates) && Object.keys(rates).length>0 &&
   Object.entries(rates).every(([key,v])=>['60','120','180','240','1440'].includes(key) && Number.isFinite(v) && v>0);
 }
 function display(item,now=Date.now()){
  item=schedule(item);
  if(item.tariffState === 'conflict') return unquote(item,'conflict');
  if(item.referenceRates && (!validReference(item) || Date.parse(item.referencePublished)>now)) return unquote(item,'unchecked');
  // A raw OSM charge is a declaration, never an official quote.
  if(item.source==='OpenStreetMap' && (item.rates || item.officialQuotes || Object.keys(item.prices || {}).length)){
   item={...item,officialQuotes:undefined,prices:undefined,
    rates:item.rates ? 'Déclaration OSM à vérifier · '+item.rates.replace(/^Déclaration OSM à vérifier · /,'') : undefined};
  }
  if(item.source!=='OpenStreetMap' && !item.tariffExpiry &&
     (item.rates || item.officialQuotes?.length || Object.keys(item.prices || {}).length)){
   return unquote(item,'unchecked');
  }
  if(item.tariffExpiry!=null && !Number.isFinite(Date.parse(item.tariffExpiry))) return unquote(item,'unchecked');
  if(item.tariffExpiry && Date.parse(item.tariffExpiry)<=now) return unquote(item,'expired');
  if(disputed(item)) return unquote(item,'disputed');
  if(item.source === 'OpenStreetMap' && item.fee==='free'){
   if(item.excluded || item.restricted || item.feeConditions || item.rateConditions) return unquote(item,'conditional');
   return unquote(item,'osmFree');
  }
  if(item.fee==='free' && (item.feeConditions || item.rateConditions || item.maxStay)) return unquote(item,'conditional');
  if(item.fee==='free' && !item.confirmedFree) return unquote(item,item.tariffState || 'unchecked');
  return item;
 }
 function candidates(item,other){
  if(item.kind!==other.kind) return false;
  const sameName = compact(item.name) && compact(item.name) === compact(other.name) && compact(item.name)!=='stationnementenrue';
  if(item.kind === 'street'){
   if(item.side && other.side && item.side!==other.side) return false;
   const line = item.geometry || other.geometry;
   const point = item.geometry ? other.coords : item.coords;
   const [s,w,n,e]=(item.geometry ? item.bounds : other.bounds) || [...other.coords,...other.coords];
   if(!contains(point,[s-.00024,w-.00038,n+.00024,e+.00038])) return false;
   return distance(line ? nearest(point,line) : item.coords,line ? point : other.coords)<25;
  }
  return (sameName && distance(item.coords,other.coords)<150) ||
   (other.bounds && contains(item.coords,other.bounds)) ||
   (item.bounds && contains(other.coords,item.bounds)) || distance(item.coords,other.coords)<28;
 }
 function nearest(point,line){
  let nearestPoint=line[0], min=Infinity;
  for(let i=1;i<line.length;i++){
   const a=line[i-1], b=line[i];
   const dy=b[0]-a[0], dx=(b[1]-a[1])*Math.cos(point[0]*Math.PI/180);
   const ratio=Math.max(0,Math.min(1,((point[0]-a[0])*dy+(point[1]-a[1])*dx*Math.cos(point[0]*Math.PI/180))/(dy*dy+dx*dx || 1)));
   const p=[a[0]+dy*ratio,a[1]+(b[1]-a[1])*ratio];
   const d=distance(point,p);
   if(d<min){min=d;nearestPoint=p;}
  }
  return nearestPoint;
 }
 function separate(a,b){
  return ['layer','level','side'].some(key=>[a[key],b[key]].every(v=>v!=null && v!=='') &&
   String(a[key])!==String(b[key]));
 }
 function duplicate(a,b){
  if(separate(a,b)) return false;
  const first=compact(a.name),second=compact(b.name);
  const meters=distance(a.coords,b.coords);
  if(first && first===second) return true;
  if(!first || !second) return meters<8;
  // A matching distinctive name with an extra descriptor is only a warning.
  return meters<35 && Math.min(first.length,second.length)>=6 &&
   (first.endsWith(second) || second.endsWith(first));
 }
 function strong(a,b){
  const first = a.references || [];
  const second = b.references || [];
  return !separate(a,b) && first.some(ref=>String(ref).trim() && second.includes(ref)) &&
   (!a.capacity || !b.capacity || Number(a.capacity)===Number(b.capacity)) &&
   (distance(a.coords,b.coords)<60 || (a.bounds && contains(b.coords,a.bounds))) &&
   ((compact(a.name) && compact(a.name)===compact(b.name)) || (a.bounds && contains(b.coords,a.bounds)));
 }
 function disagrees(a,b){
  if((a.fee==='free' && (b.fee==='paid'||b.paidEvidence)) ||
     (b.fee==='free' && (a.fee==='paid'||a.paidEvidence))) return true;
  return a.prices && b.prices && Object.entries(a.prices).some(([duration,price])=>
   Number.isFinite(b.prices?.[duration]) && b.prices[duration]!==price);
 }
 function resolve(official,osm,previous=[],now=Date.now()){
  const byCell = new Map(), conflicts = new Set(previous), confirmed=new Map(), disagreements=[], duplicates=new Set();
  const ownConflicts=new Set(official.filter(item=>item.tariffState==='conflict').map(item=>item.id));
  const officialById = new Map(official.map(item=>[item.id,item]));
  const osmById = new Map(osm.map(item=>[item.id,item]));
  for(const item of official){
   const bounds=item.bounds || [...item.coords,...item.coords];
   for(const cell of cells(bounds)){
    if(!byCell.has(cell)) byCell.set(cell,[]);
    byCell.get(cell).push(item);
   }
  }
  function nearby(item){
   const [s,w,n,e]=item.bounds || [...item.coords,...item.coords];
   const latPad=item.kind==='street' ? .00024 : .004;
   const lonPad=item.kind==='street' ? .00038 : .007;
   return [...new Set(cells([s-latPad,w-lonPad,n+latPad,e+lonPad]).flatMap(cell=>byCell.get(cell)||[]))];
  }
  for(const item of [...osm,...official]){
   for(const other of nearby(item)){
    if(item.kind!==other.kind || item.id===other.id || (officialById.has(item.id) && item.id>=other.id)) continue;
    const conflict=disagrees(item,other) ||
     (item.fee==='free' && other.referenceRates && display(other,now).referenceRates) ||
     (other.fee==='free' && item.referenceRates && display(item,now).referenceRates);
    if(item.kind==='street' && !conflict) continue;
    const verified = osmById.has(item.id) && !item.excluded && !other.excluded &&
     other.fee && display(other,now).fee===other.fee && strong(item,other);
    if(!verified && !candidates(item,other) && !(item.kind==='parking' && duplicate(item,other) && distance(item.coords,other.coords)<35)) continue;
    if(!verified && item.kind==='parking' && !item.excluded && !other.excluded &&
     duplicate(item,other)){
     duplicates.add(item.id);
     duplicates.add(other.id);
    }
    if(verified){
     if(!confirmed.has(item.id)) confirmed.set(item.id,[]);
     confirmed.get(item.id).push(other);
    }
    if(conflict) disagreements.push([item.id,other.id]);
   }
  }
  const matches = new Map([...confirmed].filter(([,items])=>items.length===1).map(([id,[item]])=>[id,item.id]));
  const unresolved=new Set(disagreements.filter(([a,b])=>matches.get(a)!==b).flat());
  for(const [a,b] of matches){
   const authoritative=officialById.get(b);
   if(!ownConflicts.has(b) && !unresolved.has(a) && !unresolved.has(b) && (authoritative.fee==='paid' || authoritative.confirmedFree)){
    conflicts.delete(a);
    conflicts.delete(b);
   }
  }
  for(const [a,b] of disagreements){
   if(matches.get(a)===b) continue;
   conflicts.add(a);
   // Une gratuité établie sur un autre accès/parking ambigu reste en suspens.
   if(!osmById.has(a) || officialById.get(b).fee!=='paid') conflicts.add(b);
  }
  for(const id of ownConflicts) conflicts.add(id);
  const aliases = new Map();
  const officialRows = official.filter(item=>!item.excluded);
  const osmRows = osm.filter(item=>{
   const linked = matches.get(item.id);
   if(!linked || conflicts.has(linked) || conflicts.has(item.id)) return !item.excluded;
   if(!aliases.has(linked)) aliases.set(linked,[]);
   aliases.get(linked).push(item.id);
   return false;
  });
  // Detect same-source candidates separately. Shared coordinates or names alone never merge records.
  const osmCells=new Map();
  for(const item of osmRows.filter(row=>row.kind==='parking')){
   const [lat,lon]=item.coords;
   const neighbors=cells([lat-.0014,lon-.0022,lat+.0014,lon+.0022]);
   for(const other of neighbors.flatMap(key=>osmCells.get(key)||[])){
    if(duplicate(item,other) && distance(item.coords,other.coords)<150){
     duplicates.add(item.id);
     duplicates.add(other.id);
    }
   }
   const key=cells([lat,lon,lat,lon])[0];
   if(!osmCells.has(key)) osmCells.set(key,[]);
   osmCells.get(key).push(item);
  }
  const result = [...officialRows,...osmRows].map(item=>{
   const refs = [...new Set([...(item.aliases || []),...(aliases.get(item.id) || [])])];
   const accesses = [...new Map([...(item.accesses || []),...refs.flatMap(id=>osmById.get(id)?.accesses || [])].map(access=>[access.id,access])).values()];
   const row = {...item,...(refs.length && {aliases:refs}),...(accesses.length && {accesses}),
    ...(duplicates.has(item.id) && {possibleDuplicate:true})};
   return conflicts.has(item.id) ? unquote(row,'conflict') : row;
  });
  return {items:result,conflicts:[...conflicts].sort(),disagreements:disagreements.length};
 }
 function matchesFee(item,mode){
  const confirmed=item.fee==='free' && item.confirmedFree===true;
  const reported=item.tariffState==='osmFree';
  if(mode==='free') return confirmed || reported;
  if(mode==='confirmed') return confirmed;
  if(mode==='osm') return reported;
  return mode==='all' || (item.fee || (reported ? 'osm' : 'unknown'))===mode;
 }
 return {disputed,validReference,candidates,disagrees,schedule,cells,contains,distance,nearest,display,resolve,compact,indications,matchesFee};
})();
if(typeof module!=='undefined') module.exports=PARKLIBRE_DATA;
