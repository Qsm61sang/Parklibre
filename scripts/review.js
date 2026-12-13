'use strict';
// Review published identities without promoting a new rate or clearing a conflict.
const fs=require('node:fs');
const policy=require('../data-policy.js');
const manifest=require('../data/manifest.json');
const read=path=>JSON.parse(fs.readFileSync(path));
const profile=row=>JSON.stringify([row.fee||'',row.prices||{},row.officialQuotes||[],row.rates||'',row.feeConditions||'']);
// Conflicts in public tiles have intentionally been stripped of all prices.
const baseline=new Map();
for(const [hash,ids] of Object.entries(require('../audit/conflict-profiles.json'))){
 for(const id of ids){
  if(baseline.has(id)) throw Error('Référence en double '+id);
  baseline.set(id,hash);
 }
}
const fingerprint=row=>require('node:crypto').createHash('sha256').update(profile(row)).digest('hex');
const opposite=(a,b)=>a.fee && b.fee && a.fee!==b.fee;
module.exports=function review(fresh,dir,reference,now){
 const asOf=reference ? Date.parse(reference) : now;
 if(!Number.isFinite(asOf)) throw Error('Date invalide');
 const osm=new Map(),saemes=new Map();
 for(const kind of ['nodes','ways']){
  if(!fs.existsSync(dir+'/'+kind)) continue;
  for(const row of read(dir+'/'+kind).elements) osm.set(row.type+':'+row.id,row);
 }
 if(fs.existsSync(dir+'/saemes')) for(const row of read(dir+'/saemes')){
  const id='paris:'+row.id;
  if(saemes.has(id)) throw Error('Identifiant Saemes ambigu '+id);
  saemes.set(id,row);
 }
 const comparisons=[];
 const report=[];
 for(const [city,region] of Object.entries(manifest.cities)){
  const rows=new Map(Object.values(region.tiles).flatMap(hash=>read('data/tiles/'+hash+'.json')).map(row=>[row.id,row]));
  const official=new Map(),grid=new Map();
  for(const obj of fresh[city]){
   if(official.has(obj.id)) throw Error('Doublon officiel '+obj.id);
   official.set(obj.id,obj);
   if(obj.excluded || !obj.coords.every(Number.isFinite)) continue;
   const cell=policy.cells([...obj.coords,...obj.coords])[0];
   if(!grid.has(cell)) grid.set(cell,[]);
   grid.get(cell).push(obj);
  }
  const touched=[];
  for(const old of rows.values()){
   const state=policy.display(old,asOf).tariffState;
   const expiry=Date.parse(old.tariffExpiry);
   const soon=expiry>asOf && expiry<=asOf+30*86400000;
   const conflict=state==='conflict';
   let current=official.get(old.id);
   if(old.source==='OpenStreetMap' && conflict){
    const [,type,id,side]=old.id.split(':');
    const element=osm.get((type==='street'?'way':type)+':'+id);
    if(element){
     const t=element.tags||{};
     const raw=side ? t['parking:'+side+':fee'] || t['parking:condition:'+side] : t.fee;
     current={...old,fee:({yes:'paid',no:'free',free:'free',ticket:'paid'})[raw]||'',updated:element.timestamp};
     touched.push(current);
    }
   }
   const extra=saemes.get(old.id);
   const comparison=extra && current ? require('./saemes')(current,extra) : null;
   if(comparison) comparisons.push(comparison);
   const change=!!current && !conflict && (profile(old)!==profile(current) ||
    (old.tariffExpiry||'')!==(current.tariffExpiry||'') || current.excluded===true);
   const hoursChange=require('./schedules').scheduleChange(old,current);
   if(!policy.disputed(old) && comparison?.status!=='divergent' && !hoursChange && !conflict && state!=='expired' && !soon && !change && (current || old.source==='OpenStreetMap')) continue;
   const [y,x]=current?.coords || old.coords;
   const near=policy.cells([y-.004,x-.007,y+.004,x+.007]).flatMap(key=>grid.get(key)||[]);
   const peers=current && conflict ? near.filter(b=>b.id!==old.id && opposite(current,b) &&
    policy.candidates(current,b)) : [];
   const digest=conflict && current && official.has(old.id) ? fingerprint(current) : null;
   const drift=digest && baseline.has(old.id) ? (
    baseline.get(old.id)!==digest || (old.tariffExpiry||'')!==(current.tariffExpiry||'')
   ) : null;
   const item={city,id:old.id,name:old.name,source:old.sourceUrl,
    status:conflict?'conflict':state==='expired'?'expired':soon?'soon':change?'changed':current?'hours':'missing',
    expiry:old.tariffExpiry||'',soon,checked:!!current,sourceDate:current?.updated||'',
    statusPublished:current?.fee||'',pairs:peers.map(p=>p.id),change:conflict?drift:change,
    ...(digest && {fingerprint:digest}),
    newExpiry:current?.tariffExpiry||'',saemes:comparison?.status || '',
    decision:conflict?(drift?'grille ou échéance différente, maintenir le conflit':'maintenir le conflit'):!current?'source manquante':change?'grille à contrôler':
     state==='expired'?'ne pas réactiver':'surveiller sans prolonger'};
   if(!conflict && (policy.disputed(old) || comparison?.status==='divergent')){
    if(state!=='expired') item.status='disputed';
    item.decision='écart tarifaire à instruire, ne pas réactiver';
   }
   if(hoursChange){
    item.hoursChange=hoursChange;
    item.decision=(item.status==='hours'?'':item.decision+' · ')+'horaires à contrôler';
   }
   report.push(item);
  }
  const checkedOSM=new Map(touched.map(r=>[r.id,r]));
  for(const item of report.filter(r=>r.city===city && r.status==='conflict')){
   const obj=official.get(item.id);
   if(obj) for(const other of touched){
    if(opposite(other,obj) && policy.candidates(other,obj)) item.pairs.push(other.id);
   }
   item.pairs=[...new Set(item.pairs)].sort();
   const origin=obj || checkedOSM.get(item.id);
   const get=id=>official.get(id) || checkedOSM.get(id);
   const candidates=item.pairs.map(get);
   const separation=other=>{
    const a=origin.geometry ? policy.nearest(other.coords,origin.geometry) : origin.coords;
    const b=other.geometry ? policy.nearest(origin.coords,other.geometry) : other.coords;
    return policy.distance(a,b);
   };
   candidates.sort((a,b)=>separation(a)-separation(b));
   const first=candidates[0];
   item.nearestPeer=first?.id || '';
   item.distanceMetres=first ? Math.round(separation(first)*10)/10 : null;
   item.outsideLedger=item.pairs.filter(id=>!rows.has(id) || rows.get(id).tariffState!=='conflict');
   item.reviewAction=!origin ? 'retrouver la source' :
    item.change ? 'contrôler le changement de régime ou de date' :
    !first ? 'reconstituer la contradiction initiale' :
    item.outsideLedger.length ? 'vérifier le voisin hors registre' :
    candidates.length>1 ? 'distinguer les emplacements voisins' :
    origin.kind==='street' ? 'vérifier tronçon et côté de rue' : 'vérifier accès et identité du parking';

  }
 }
 fs.writeFileSync(dir+'/saemes-review.json',JSON.stringify(comparisons.sort((a,b)=>a.id.localeCompare(b.id)),null,1)+'\n');
 console.log(JSON.stringify(report.sort((a,b)=>a.id.localeCompare(b.id,'en')),null,1));
};
