'use strict';
// One user-requested vector extract. Never read or cache the tile providers' imagery.
const roadStore='parklibre.ign.roads.v1';
const roadLife=86400000;
function readRoads(){
 try{
  const saved=JSON.parse(localStorage.getItem(roadStore));
  if(!saved) return;
  if(Array.isArray(saved.center) && saved.center.length===2 && saved.center.every(Number.isFinite) &&
    saved.time<=Date.now() && Date.now()-saved.time<roadLife &&
   Array.isArray(saved.lines) && saved.lines.length<=2400 && saved.lines.every(line=>
    Array.isArray(line.path) && line.path.length>=2 && line.path.every(p=>
     Array.isArray(p) && p.length===2 && p.every(Number.isFinite)))) return saved;
  localStorage.removeItem(roadStore);
 }catch{}
}

async function downloadRoads(){
 const action=byId('save-roads');
 if(action.disabled) return;
 const [lat,lon]=areaCenter(map.getCenter());
 const box=[lon-.012,lat-.008,lon+.012,lat+.008].map(v=>v.toFixed(4));
 const params=new URLSearchParams({
  SERVICE:'WFS',VERSION:'2.0.0',REQUEST:'GetFeature',TYPENAMES:'BDTOPO_V3:troncon_de_route',
  SRSNAME:'EPSG:4326',BBOX:box.join(',')+',EPSG:4326',OUTPUTFORMAT:'application/json',
  PROPERTYNAME:'geometrie,importance,nom_collaboratif_gauche',COUNT:'2400'
 });
 action.disabled=true;
 byId('delete-roads').disabled=true;
 announce('roads-status','Téléchargement du plan IGN…',true);
 try{
  const data=await fetchJSON('https://data.geopf.fr/wfs/ows?'+params,new AbortController().signal,15000);
  const lines=data.features.flatMap(({geometry,properties})=>{
   if(geometry?.type!=='LineString' || geometry.coordinates.length<2 ||
    !geometry.coordinates.every(([x,y])=>Number.isFinite(x) && Number.isFinite(y) &&
      Math.abs(x)<=180 && Math.abs(y)<=90)) return [];
   return [{path:geometry.coordinates.map(([x,y])=>[+y.toFixed(5),+x.toFixed(5)]),
    major:Number(properties.importance)<=4,name:String(properties.nom_collaboratif_gauche || '').slice(0,70)}];
  });
  if(!lines.length) throw new Error('aucune voie dans ce secteur');
  const partial=Number(data.numberMatched)>lines.length || data.features.length!==lines.length;
  const saved={time:Date.now(),center:[lat,lon],lines,partial};
  localStorage.setItem(roadStore,JSON.stringify(saved));
  announce('roads-status',roadDescription(saved));
  if(offline) showRoads();
 }catch(error){
  announce('roads-status','Plan non enregistré · '+failureReason(error)+'.');
 }finally{
  action.disabled=offline;
  byId('delete-roads').disabled=false;
 }
}

function roadDescription(saved){
 return saved ? 'IGN BD TOPO · '+saved.lines.length+' tronçons'+(saved.partial?' (extrait partiel)':'')+
  ' · expiration '+new Date(saved.time+roadLife).toLocaleString('fr-FR') : 'Aucun extrait IGN enregistré.';
}

const roads=L.layerGroup();
const ignCredit='© IGN BD TOPO®';
let roadTimer;
function hideRoads(){
 clearTimeout(roadTimer);
 if(roads.ign) map.attributionControl.removeAttribution(ignCredit);
 roads.ign=false;
 roads.remove().clearLayers();
 map.off('moveend',labelRoads);
 byId('map').classList.remove('local-plan');
}
function labelRoads(){
 const labels=roads.getLayers().filter(layer=>layer instanceof L.Marker);
 labels.forEach(label=>roads.removeLayer(label));
 if(map.getZoom()<15) return;
 const used=new Set(),points=[];
 for(const line of roads.lines){
  if(!line.name || used.has(line.name)) continue;
  const pos=line.path[Math.floor(line.path.length/2)];
  if(!map.getBounds().contains(pos)) continue;
  const p=map.latLngToContainerPoint(pos);
  if(p.x<72 || p.x>map.getSize().x-72 || p.y<12 || p.y>map.getSize().y-24) continue;
  if(points.some(q=>Math.abs(p.x-q.x)<155 && Math.abs(p.y-q.y)<40)) continue;
  const text=document.createElement('span');
  text.textContent=line.name;
  L.marker(pos,{interactive:false,keyboard:false,pane:'overlayPane',
   icon:L.divIcon({className:'road-name',html:text,iconSize:[142,18]})}).addTo(roads);
  points.push(p);
  used.add(line.name);
  if(points.length>=50) break;
 }
}
function showRoads(){
 hideRoads();
 const extract=readRoads();
 const center=map.getCenter();
 const saved=extract && Math.abs(extract.center[0]-center.lat)<=.008 &&
  Math.abs(extract.center[1]-center.lng)<=.012 ? extract : undefined;
 const lines=saved?.lines || streets.filter(s=>s.geometry?.length>1).map(s=>({
  path:s.geometry,name:s.name?.split(' — ')[1],major:false
 }));
 byId('map').classList.add('local-plan');
 roads.ign=Boolean(saved);
 if(saved) map.attributionControl.addAttribution(ignCredit);
 roads.lines=lines;
 roads.addTo(map);
 for(const major of [false,true]){
  const paths=lines.filter(line=>line.major===major).map(line=>line.path);
  if(paths.length) L.polyline(paths,{interactive:false,weight:major?5:3,
   color:major?'#af9866':'#91a7bb',opacity:.9}).addTo(roads);
 }
 map.on('moveend',labelRoads);
 labelRoads();
 if(extract) roadTimer=setTimeout(()=>{
  showRoads();
  announce('roads-status',roadDescription(readRoads()));
 },Math.max(1,extract.time+roadLife-Date.now()));
 announce('basemapStatus',saved ? 'Plan local limité · © IGN BD TOPO® · '+
  new Date(saved.time).toLocaleDateString('fr-FR')+(saved.partial?' · partiel':'') :
  lines.length ? 'Tracés partiels du stationnement · © contributeurs OpenStreetMap et collectivités' :
  extract ? 'Hors du secteur du plan IGN enregistré.' : 'Aucun plan local. En ligne, télécharge un secteur dans Réglages.');
}
function setupRoads(){
 byId('save-roads').onclick=downloadRoads;
 byId('delete-roads').onclick=()=>{
  try{
   localStorage.removeItem(roadStore);
   announce('roads-status',roadDescription());
   if(offline) showRoads();
  }catch{announce('roads-status','Suppression impossible.');}
 };
 announce('roads-status',roadDescription(readRoads()));
}
