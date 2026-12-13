import {loadNantes} from './parklibre-live.mjs';
export function attachLive(map,L){
 const layer=L.layerGroup();
 let timer, generation=0, active=false;
 const control=L.control({position:'bottomleft'});
 let status;
 control.onAdd=()=>{
  const el=L.DomUtil.create('div','leaflet-bar');
  const toggle=document.createElement('button');
  toggle.textContent='Live Nantes (bêta)';
  toggle.setAttribute('aria-pressed','false');
  status=document.createElement('div');status.setAttribute('role','status');
  el.append(toggle,status);L.DomEvent.disableClickPropagation(el);
  toggle.addEventListener('click',()=>{
   active=!active;toggle.setAttribute('aria-pressed',String(active));
   if(!active){generation++;clearInterval(timer);layer.clearLayers();layer.remove();status.textContent='';return;}
   layer.addTo(map);map.setView([47.2184,-1.5536],12);refresh();timer=setInterval(refresh,60000);
  });
  return el;
 };
 async function refresh(){
  const run=++generation;layer.clearLayers();
  if(!navigator.onLine){status.textContent='Hors ligne';return;}
  status.textContent='Actualisation…';
  try{
   const results=await loadNantes();
   if(run!==generation||!active)return;
   let count=0;
   for(const result of results){
    if(result.status!=='fulfilled')continue;
    for(const p of result.value){
     const lat=p.location?.lat,lon=p.location?.lon;
     if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)continue;
     const label=p.status==='available'?p.free+' places libres':({full:'Saturé',closed:'Fermé',restricted:'Accès restreint',uncounted:'Pas de comptage disponible',unknown:'Disponibilité inconnue'})[p.status];
     const popup=document.createElement('div');
     const name=document.createElement('strong');name.textContent=p.name||'Parking';
     const detail=document.createElement('p');detail.textContent=label;
     const source=document.createElement('small');source.textContent='Nantes Métropole · ODbL · '+(p.updatedAt||'Horodatage inconnu');
     popup.append(name,detail,source);
     L.circleMarker([lat,lon],{radius:10,color:({available:'#16803c',full:'#dc2626',closed:'#374151',restricted:'#b45309',uncounted:'#777',unknown:'#777'})[p.status],fillOpacity:0.8}).bindPopup(popup).addTo(layer);
     count++;
    }
   }
   status.textContent=count+' relevés · '+(results.some(r=>r.status==='rejected')?'source indisponible':'flux reçu');
  }catch(e){if(run===generation)status.textContent='Disponibilité inconnue';}
 }
 control.addTo(map);
 window.addEventListener('offline',()=>{generation++;layer.clearLayers();if(active)status.textContent='Hors ligne';});
 window.addEventListener('online',()=>{if(active)refresh();});
}
