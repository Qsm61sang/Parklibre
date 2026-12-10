/* Coverage is independent of manifest availability so an outage never triggers Overpass in the pilot. */
const staticCoverage = {
 paris:[48.79,2.20,48.94,2.48],
 lyon:[45.56,4.68,45.94,5.08],
 nantes:[47.12,-1.76,47.36,-1.34]
};
const pilotAt = point => Object.keys(staticCoverage).find(city=>PARKLIBRE_DATA.contains(point,staticCoverage[city]));
const datasetRoot = new URL('./data/',document.baseURI);
const staticAreaKey = 'parklibre:manifest';

function loadStaticManifest(signal){
 return cached(staticAreaKey,async()=>{
  const manifest = await fetchJSON(new URL('manifest.json',datasetRoot),signal);
  if(manifest?.schema!==1 || !/^[a-f0-9]{20}$/.test(manifest.version || '') || !manifest.cities){
   throw new Error('Manifeste ParkLibre invalide');
  }
  return manifest;
 },signal);
}

function staticCoordinates(item,center){
 return item.geometry ? {...item,coords:PARKLIBRE_DATA.nearest(center,item.geometry)} : item;
}

async function loadStaticArea(city,center,includeStreets,signal){
 const manifest = await loadStaticManifest(signal);
 const region = manifest.cities[city];
 if(!region?.tiles) throw new Error('Secteur ParkLibre indisponible');
 const [lat,lon] = center;
 const keys=PARKLIBRE_DATA.cells([lat-.035,lon-.054,lat+.035,lon+.054]).map(key=>'parking:'+key);
 if(includeStreets) keys.push(...PARKLIBRE_DATA.cells([lat-.012,lon-.018,lat+.012,lon+.018],.01).map(key=>'street:'+key));
 const hashes = [...new Set(keys.map(key=>region.tiles[key]).filter(value=>value!==undefined))];
 const tiles = await Promise.all(hashes.map(hash=>{
  if(!/^[a-f0-9]{20}$/.test(hash)) throw new Error('Référence de lot ParkLibre invalide');
  return cached('tile:'+hash,async()=>{
   const data=await fetchJSON(new URL('tiles/'+hash+'.json',datasetRoot),signal);
   if(!validAreaData('static:tile',data)) throw new Error('Lot ParkLibre invalide');
   return data;
  },signal,3600000);
 }));
 const unique = new Map(tiles.flat().map(item=>[item.id,item]));
 return [...unique.values()].flatMap(row=>{
  if(row.kind==='street' && !includeStreets) return [];
  const item=staticCoordinates(row,center);
  return PARKLIBRE_DATA.distance(center,item.coords) <= (item.kind==='street' ? 1250 : 3750) ? [item] : [];
 });
}
