'use strict';
// Run separately with Playwright, Chromium and WebKit installed.
const { chromium, webkit }=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const http=require('node:http');
const path=require('node:path');
const zlib=require('node:zlib');
const manifest=require('../data/manifest.json');

// Playwright WebKit can reject navigations with setOffline(true) even when
// a minimal worker responds unconditionally. Cut the origin connection instead.
async function testOriginLoss(engine,base,setUnavailable){
 const browser=await engine.launch(engine===chromium ? {executablePath:process.env.CHROMIUM || '/usr/bin/chromium'} : {});
 try{
  const context=await browser.newContext({permissions:["geolocation"],geolocation:{latitude:45.764123,longitude:4.835789,accuracy:8},isMobile:true,hasTouch:true,viewport:{width:390,height:844}});
  await context.route(/tile[.]openstreetmap[.]org|server[.]arcgisonline[.]com/,route=>route.abort());
  const page=await context.newPage();
  const errors=[];
  context.on('weberror',event=>errors.push(event.error().message));
  await page.goto(base);
  await page.waitForFunction(()=>navigator.serviceWorker.controller && parkingsLoaded);
  await page.evaluate(()=>map.setView([45.764,4.8357],17,{animate:false}));
  await page.waitForFunction(()=>currentSector().endsWith(':lyon') && !activeLoad && parkingsLoaded &&
   JSON.parse(sessionStorage.getItem(viewKey))?.zoom===17);
  const snapshot=()=>page.evaluate(()=>[currentSector(),map.getZoom(),parkings.map(p=>p.id).sort()]);
  const before=await snapshot();
  assert(before[2].length>0);
  await page.click('[data-view=car]');
  await page.click('#car-gps');
  await page.waitForSelector('#car-yes');
  assert.equal(await page.evaluate(()=>localStorage.getItem(carKey)),null);
  await page.click('#car-yes');
  await page.fill('#car-note','Niveau -2 <B14>');
  await page.fill('#car-minutes','90');
  await page.click('#car-save');
  assert.equal(await page.innerText('#car-left'),'1 h 30');
  const links=await page.evaluate(()=>{
   const open=window.open,urls=[];
   try{
    window.open=url=>urls.push(url);
    byId('car-apple').click();
    byId('car-google').click();
    return urls;
   }finally{window.open=open;}
  });
  const [apple,google]=links.map(url=>new URL(url));
  assert.equal(apple.hostname,'maps.apple.com');
  assert.equal(apple.searchParams.get('dirflg'),'w');
  assert.equal(google.hostname,'www.google.com');
  assert.equal(google.searchParams.get('travelmode'),'walking');
  for(const url of [apple,google]){
   assert.equal(url.searchParams.get('daddr') || url.searchParams.get('destination'),'45.764123,4.835789');
   assert(!url.href.includes('B14'));
  }
  await page.click('#car-center');
  await page.click('#car-no');
  assert.deepEqual(await page.evaluate(()=>readCar().point),[45.764123,4.835789]);
  setUnavailable(true);
  await page.reload();
  const restored=tab=>tab.waitForFunction(()=>document.querySelector('#parkingStatus')?.textContent.includes('Hors connexion') &&
   offline && loadedFromOfflineShell && parkingsLoaded &&
   parkings.length>0 && currentSector().endsWith(':lyon'));
  await restored(page).catch(async error=>{console.error(errors,await page.title(),(await page.innerText('body')).slice(0,350));throw error;});
  assert.deepEqual(await snapshot(),before);
  const tab=await context.newPage();
  await tab.goto(base+'?source=test');
  await restored(tab);
  assert.equal(await tab.evaluate(()=>currentSector()),before[0]);
  await tab.click('[data-view=car]');
  assert.equal(await tab.innerText('#car-note-text'),'Niveau -2 <B14>');
  assert.equal(await tab.inputValue('#car-minutes'),'90');
  const expired=await tab.evaluate(()=>{
   const now=Date.now;
   try{
    Date.now=()=>displayedCar.time+91*60000;
    updateCarClock();
    return byId('car-left').textContent;
   }finally{Date.now=now;}
  });
  assert.equal(expired,'Terminé');
  await tab.fill('#car-minutes','');
  await tab.click('#car-save');
  assert.equal(await tab.innerText('#car-left'),'Désactivé');
  await tab.click('#car-find');
  assert(await tab.evaluate(()=>map.getZoom()===18 && map.distance(map.getCenter(),[45.764123,4.835789])<2));
  await tab.click('.car-pin');
  await tab.click('#car-delete');
  await tab.click('#car-yes');
  await page.waitForFunction(()=>!carPin && !localStorage.getItem(carKey));
  setUnavailable(false);
  for(const view of [page,tab]){
   await view.waitForFunction(()=>!offline && !activeLoad && parkingsLoaded && parkings.length && !parkings[0].staleAt);
  }
  assert.deepEqual(errors,[]);
  console.log(engine.name(), 'origine indisponible, rechargement, nouvel onglet et reconnexion validés');
 }finally{
  setUnavailable(false);
  await browser.close();
 }
}

async function main(){
 let originDown=false;
 const transfers=new Map();
 const server=http.createServer(async(req,res)=>{
  if(originDown) return req.socket.destroy();
  try{
   const pathname=new URL(req.url,'http://localhost').pathname;
   if(!pathname.startsWith('/parklibre/')){res.writeHead(404).end();return;}
   const filename=pathname.slice('/parklibre/'.length) || 'index.html';
   const raw=await fs.readFile(path.join(process.cwd(),filename));
   const json=filename.endsWith('.json');
   const body=json ? zlib.gzipSync(raw) : raw;
   if(json) transfers.set(filename,{raw:raw.length,gzip:body.length});
   const types={'.html':'text/html; charset=utf-8','.js':'application/javascript','.css':'text/css','.json':'application/json','.png':'image/png'};
   res.writeHead(200,{'Content-Type':types[path.extname(filename)] || 'application/octet-stream',
    ...(json && {'Content-Encoding':'gzip'})}).end(body);
  }catch{res.writeHead(404).end();}
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.CHROMIUM || '/usr/bin/chromium',headless:true,args:['--no-sandbox']});
  const base='http://127.0.0.1:'+server.address().port+'/parklibre/';
  for(const engine of [chromium,webkit]) await testOriginLoss(engine,base,value=>{originDown=value;});
  const page=await browser.newPage({viewport:{width:1366,height:900},
   geolocation:{latitude:45.764,longitude:4.836},permissions:['geolocation']});
  const failures=[],legacy=[];
  page.on('pageerror',error=>failures.push(error.message));
  page.on('console',message=>{if(/content security policy/i.test(message.text())) failures.push(message.text());});
  await page.route(/tile\.openstreetmap\.org|server\.arcgisonline\.com/,route=>route.abort());
  await page.route(/overpass|ovp\.dresel\.systems/,route=>{
   legacy.push(route.request().url());
   return route.fulfill({json:{elements:[]},headers:{'Access-Control-Allow-Origin':'*'}});
  });
  const waitCity=city=>page.waitForFunction(city=>parkingsLoaded && streetsLoaded &&
   document.getElementById('parkingStatus').textContent.toLowerCase().includes('lots parklibre data · '+city) &&
   !document.getElementById('parkingStatus').textContent.includes('Recherche'),city);
  for(const [city,center] of Object.entries({paris:[48.8566,2.3522],lyon:[45.7640,4.8357],nantes:[47.2184,-1.5536]})){
   transfers.clear();
   const start=performance.now();
   if(city==='paris') await page.goto(base);
   else await page.evaluate(center=>map.setView(center,15),center);
   await waitCity(city);
   const stats=await page.evaluate(()=>{
    const rows=[...parkings,...streets];
    const counts={parkings:parkings.length,streets:streets.length,conflicts:rows.filter(p=>p.tariffState==='conflict').length};
    const allFree=rows.filter(p=>p.fee==='free');
    return {...counts,valid:allFree.every(p=>p.confirmedFree && p.tariffState!=='conflict')};
   });
   assert(stats.parkings>0);
   assert(stats.valid);
   const total=[...transfers.values()].reduce((acc,b)=>({raw:acc.raw+b.raw,gzip:acc.gzip+b.gzip}),{raw:0,gzip:0});
   console.log(JSON.stringify({city,ms:Math.round(performance.now()-start),requests:transfers.size,...total,...stats}));
   await page.locator('#fee-confirmed').click();
   assert(await page.evaluate(()=>[...parkings,...streets].filter(matchesFilters).every(row=>row.confirmedFree && row.tariffState!=='conflict')));
   await page.locator('#fee-all').click();
  }
  assert.equal(legacy.length,0);
  // Search uses the existing Géoplateforme adapter. The one fixture is a test response only.
  await page.route(/data\.geopf\.fr/,route=>route.fulfill({json:{features:[{type:'Feature',
   geometry:{type:'Point',coordinates:[4.827,45.761]},properties:{label:'Place Bellecour, Lyon',city:'Lyon',postcode:'69002',type:'street'}}]},
   headers:{'Access-Control-Allow-Origin':'*'}}));
  await page.locator('[data-view="search"]').first().click();
  await page.locator('#address').fill('Place Bellecour');
  await page.locator('#search').evaluate(form=>form.requestSubmit());
  await page.waitForFunction(()=>Math.abs(map.getCenter().lat-45.761)<0.001 && map.getZoom()===17);
  await waitCity('lyon');
  const parked=await page.evaluate(()=>{
   const row=parkings.find(item=>item.accesses?.some(access=>access.mode==='vehicle')) || parkings[0];
   parkingDetails(row);
   return row.id;
  });
  assert(await page.locator('#parking-sheet .routes a').count()>=2);
  await page.getByRole('button',{name:'Ajouter aux favoris'}).click();
  await page.evaluate(()=>document.querySelector('#parking-sheet').close());
  await page.locator('[data-view="favorites"]').first().click();
  await page.locator('#refresh-favorites').click();
  await page.waitForFunction(()=>document.querySelector('#favoritesStatus').textContent.includes('1 sur 1'));
  assert(await page.evaluate(id=>JSON.parse(localStorage.getItem('parklibre.favorites')).some(item=>item.id===id),parked));
  assert.equal(legacy.length,0);

  await page.locator('[data-view="map"]').first().click();
  await page.locator('#nearby-button').click();
  await page.waitForFunction(()=>document.getElementById('nearest').children.length>0);
  await page.locator('#compare-button').click();
  assert.equal(await page.locator('#compare-duration option').count(),19);
  await page.setViewportSize({width:390,height:844});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),390);

  await page.evaluate(()=>map.setView([48.8566,2.3522],15));
  await waitCity('paris');
  const migration=await page.evaluate(()=>{
   const row=streets.find(item=>item.aliases?.some(id=>id.startsWith('paris-street:ancien:')));
   if(!row) return null;
   const alias=row.aliases.find(id=>id.startsWith('paris-street:ancien:'));
   const old={...favoriteSnapshot(row),id:alias};
   favorites=[old];
   writeLocal('favorites',favorites);
   return row.id;
  });
  assert(migration);
  await page.locator('[data-view="favorites"]').click();
  await page.locator('#refresh-favorites').click();
  await page.waitForFunction(id=>JSON.parse(localStorage.getItem('parklibre.favorites')).some(row=>row.id===id),migration);
  await page.locator('[data-view="map"]').click();
  const unavailable=route=>route.fulfill({status:503,body:'Fixture panne'});
  await page.route('**/data/manifest.json',unavailable);
  await page.locator('#refresh-area').click();
  await page.waitForFunction(()=>parkingsLoaded && parkings.length>0 &&
   document.querySelector('#parkingStatus').textContent.includes('Sources indisponibles'));
  assert(await page.evaluate(()=>[...parkings,...streets].every(item=>item.fee!=='free')));
  assert.equal(legacy.length,0);
  await page.unroute('**/data/manifest.json',unavailable);

  const degraded=await browser.newPage();
  const fallback=[];
  await degraded.route(/overpass|ovp\.dresel\.systems/,route=>{fallback.push(route.request().url());return route.abort();});
  await degraded.route(/tile\.openstreetmap\.org/,route=>route.abort());
  await degraded.route('**/data/manifest.json',route=>route.fulfill({status:503,body:'Fixture panne'}));
  await degraded.goto(base);
  await degraded.waitForFunction(()=>document.querySelector('#parkingStatus').textContent.includes('indisponibles') &&
   document.querySelector('#parkingStatus').textContent.includes('Lots ParkLibre DATA'));
  assert.equal(fallback.length,0);
  await page.evaluate(()=>map.setView([43.6045,1.444],15));
  await page.waitForFunction(()=>document.querySelector('#parkingStatus').textContent.includes('Sources historiques'));
  await page.waitForFunction(()=>parkingsLoaded);
  assert(legacy.length>0);
  assert.deepEqual(failures,[]);
  assert.equal(Object.keys(manifest.cities).length,3);
  await page.locator('#gps').click();
  await page.waitForFunction(()=>gpsCoords?.[0]===45.764);
  await page.evaluate(()=>map.setView([45.79,4.87],16,{animate:false}));
  await page.locator('#nearby-button').click();
  await page.waitForFunction(()=>Math.abs(map.getCenter().lat-45.764)<0.001 && document.querySelector('#nearest button'));
  assert.deepEqual(failures,[]);

  const edge=await browser.newPage();
  await edge.route(/tile\.openstreetmap\.org/,route=>route.abort());
  await edge.goto(base);
  await edge.evaluate(()=>map.setView([45.778,4.681],15,{animate:false}));
  await edge.waitForFunction(()=>parkings.some(row=>row.id==='lyon:gid:8353'));
  await edge.evaluate(()=>parkingDetails(parkings.find(row=>row.id==='lyon:gid:8353')));
  await edge.getByRole('button',{name:'Ajouter aux favoris'}).click();
  await edge.evaluate(()=>document.querySelector('#parking-sheet').close());
  await edge.locator('[data-view="favorites"]').click();
  await edge.locator('#refresh-favorites').click();
  await edge.waitForFunction(()=>document.querySelector('#favoritesStatus').textContent.includes('1 sur 1'));

  const partial=await browser.newPage();
  const broken=new Set();
  await partial.route(/tile\.openstreetmap\.org/,route=>route.abort());
  await partial.route('**/data/tiles/*.json',route=>{
   const url=route.request().url();
   if(broken.size<3) broken.add(url);
   if(broken.has(url)) return route.fulfill({status:404});
   return route.continue();
  });
  await partial.goto(base);
  await partial.waitForFunction(()=>parkingsLoaded && parkings.length>0 &&
   document.querySelector('#parkingStatus').textContent.includes('3 fichier(s)'));
  assert.equal(broken.size,3);

  const recovery=await browser.newContext();
  await recovery.route(/tile\.openstreetmap\.org/,route=>route.abort());
  const warm=await recovery.newPage();
  await warm.goto(base);
  await warm.waitForFunction(()=>parkingsLoaded && parkings.length===162);
  await warm.waitForFunction(()=>Boolean(navigator.serviceWorker.controller));
  await warm.waitForFunction(async urls=>{
   const storage=await caches.open(tileRecoveryCache);
   return (await Promise.all(urls.map(url=>storage.match(url)))).every(Boolean);
  },[...broken]);
  const recovered=await recovery.newPage();
  await recovered.route('**/data/tiles/*.json',route=>broken.has(route.request().url()) ? route.fulfill({status:503}) : route.continue());
  await recovered.goto(base);
  await recovered.waitForFunction(()=>parkingsLoaded && parkings.length===162 && !document.querySelector('#parkingStatus').textContent.includes('Recherche'));
  assert(!(await recovered.locator('#parkingStatus').textContent()).includes('Couverture partielle'));
  await recovery.setOffline(true);
  await recovered.reload();
  await recovered.waitForFunction(()=>parkingsLoaded && parkings.length>0 && currentSector().endsWith(':paris') &&
   document.querySelector('#parkingStatus').textContent.includes('Hors connexion'));
  assert(await recovered.evaluate(async()=>{
   try{await fetch('./data/manifest.json',{method:'HEAD',cache:'no-store'});return false;}
   catch{return true;}
  }), 'Le réseau doit être réellement indisponible après le rechargement');
  for(const suffix of ['?source=test','index.html?source=test&lang=fr']){
   const response=await recovered.goto(base+suffix);
   assert(response.ok() && response.fromServiceWorker());
   assert.equal(recovered.url(),base+suffix);
   await recovered.waitForFunction(()=>offline && parkingsLoaded && parkings.length>0 && currentSector().endsWith(':paris'));
  }
  const refreshedManifest=recovered.waitForResponse(response=>
   response.url()===base+'data/manifest.json' && response.request().method()==='GET' && response.ok());
  await recovery.setOffline(false);
  await refreshedManifest;
  await recovered.waitForFunction(()=>navigator.onLine && parkingsLoaded &&
   !document.querySelector('#parkingStatus').textContent.match(/Hors connexion|Recherche|Copie du/));
  // The downloaded layer is independent of the public raster services.
  const roadRequests=[];
  await recovered.route('https://data.geopf.fr/wfs/**',route=>{
   roadRequests.push(new URL(route.request().url()));
   return route.fulfill({headers:{'Access-Control-Allow-Origin':'*'},json:{
    numberMatched:2,features:[{geometry:{type:'LineString',coordinates:[[2.352,48.856],[2.353,48.857]]},
     properties:{importance:'3',nom_collaboratif_gauche:'Voie test'}}]
   }});
  });
  await recovered.click('[data-view=settings]');
  assert.equal(roadRequests.length,0);
  await recovered.click('#save-roads');
  await recovered.waitForFunction(()=>readRoads()?.partial);
  assert.equal(roadRequests.length,1);
  assert.equal(roadRequests[0].searchParams.get('BBOX'),'2.3405,48.8495,2.3645,48.8655,EPSG:4326');
  await recovery.setOffline(true);
  await recovered.reload();
  await recovered.waitForFunction(()=>offline && roads.ign && roads.getLayers().some(layer=>layer instanceof L.Polyline));
  assert(await recovered.evaluate(()=>!map.hasLayer(plan) && !map.hasLayer(sat)));
  assert.match(await recovered.innerText('#basemapStatus'),/partiel/);
  await recovered.click('[data-view=settings]');
  await recovered.click('#delete-roads');
  assert(await recovered.evaluate(()=>!readRoads() && !roads.ign));
  await recovery.setOffline(false);
  await recovered.waitForFunction(()=>!offline && map.hasLayer(plan) && parkingsLoaded && !activeLoad);
  await recovered.click('[data-view=map]');

  // Same tab and same saved dataset. Only rounded sectors and public IDs may survive.
  await recovery.grantPermissions(['geolocation']);
  await recovery.setGeolocation({latitude:45.76418912345,longitude:4.83614654321});
  await recovered.click('#gps');
  await recovered.waitForFunction(()=>gpsCoords && currentSector().endsWith(':lyon') &&
   currentSector()===displayedArea && streetsLoaded && !activeLoad);
  const snapshot=()=>recovered.evaluate(()=>({
   sector:currentSector(),zoom:map.getZoom(),ids:[...parkings,...streets].map(i=>i.id).sort()
  }));
  const lyon=await snapshot();
  assert.equal(lyon.zoom,17);
  assert(lyon.ids.length>0);
  assert(await recovered.evaluate(()=>{
   const v=JSON.parse(sessionStorage.getItem(viewKey));
   return gpsCoords[0]===45.76418912345 && gpsCoords[1]===4.83614654321 &&
    Object.keys(v).sort().join(',')==='ids,sector,time,zoom' &&
    !/45[.]76418912345|4[.]83614654321/.test(JSON.stringify([sessionStorage,localStorage]));
  }));
  // Finish a Paris write from the other tab after Lyon has been saved.
  await recovered.evaluate(()=>localStorage.removeItem(sectorPrefix+currentSector()));
  await Promise.all([warm,recovered].map(tab=>tab.evaluate(()=>persistAreas(currentSector()))));
  await warm.evaluate(()=>persistAreas(currentSector()));
  assert(await recovered.evaluate(()=>readSavedAreas().has(currentSector()) && readView()?.sector===currentSector()));
  await recovery.setOffline(true);
  await recovered.reload();
  await recovered.waitForFunction(()=>offline && parkingsLoaded && streetsLoaded);
  assert.deepEqual(await snapshot(),lyon);
  assert(await recovered.evaluate(()=>!gpsCoords && !positionMarker &&
   [...parkings,...streets].every(row=>row.staleAt && !row.prices)));
  await recovery.setOffline(false);
  await recovered.waitForFunction(()=>!offline && !activeLoad && parkingsLoaded && !parkings[0].staleAt);
  let queries=0;
  await recovered.route(/overpass|ovp\.dresel\.systems/,route=>{
   queries++;
   return route.fulfill({
   json:{elements:[{type:'node',id:9001,lat:43.605,lon:1.445,tags:{amenity:'parking',name:'Parking synthétique'}}]},
   headers:{'Access-Control-Allow-Origin':'*'}
   });
  });
  await recovered.evaluate(()=>map.setView([43.6045,1.444],15,{animate:false}));
  await recovered.waitForFunction(()=>parkings.some(row=>row.id==='osm:node:9001'));
  for(const zoom of [14,15]){
   await recovered.evaluate(z=>map.setZoom(z,{animate:false}),zoom);
   await recovered.waitForFunction(()=>displayedArea===currentSector() && !activeLoad &&
    parkings.some(row=>row.id==='osm:node:9001'));
  }
  assert.equal(queries,1,'Le changement de zoom ne doit pas relancer Overpass');
  await recovered.click('#refresh-area');
  await recovered.waitForFunction(()=>!activeLoad && !refreshPending && parkingsLoaded);
  assert.equal(queries,2,'Une actualisation manuelle doit contourner le cache');
  const lastKey=()=>recovered.evaluate(()=>[...readSavedAreas().keys()].at(-1));
  const toulouse=await lastKey();
  // Force the stale Paris tab to handle network loss last.
  await recovered.evaluate(()=>window.dispatchEvent(new Event('offline')));
  await warm.evaluate(()=>window.dispatchEvent(new Event('offline')));
  assert.equal(await lastKey(),toulouse);
  await recovery.setOffline(true);
  await recovered.reload();
  await recovered.waitForFunction(()=>document.querySelector('#parkingStatus').textContent.includes('Hors connexion') && Math.abs(map.getCenter().lat-43.605)<0.001 &&
   parkings.some(row=>row.id==='osm:node:9001'));
  assert(await recovered.evaluate(()=>{
   const time=Date.now()-areaLifetime-1000;
   const key=sectorPrefix+'48,1:true:legacy';
   const entries=[['osm',{time,expiresAt:time+areaLifetime,data:[]}]];
   localStorage.setItem(key,JSON.stringify({entries,savedAt:time}));
   localStorage.setItem(areaStorageKey,JSON.stringify([['48,1:true:legacy',entries]]));
   localStorage.setItem(roadStore,JSON.stringify({time,center:[48,1],lines:[]}));
   readSavedAreas();
   return !readRoads() && [key,areaStorageKey,roadStore].every(k=>localStorage.getItem(k)===null);
  }),'Les copies expirées doivent être supprimées à la lecture');
  await recovery.close();

  const api=await browser.newPage();
  await api.addInitScript(()=>{
   Object.defineProperty(navigator,'geolocation',{value:{
    getCurrentPosition:(_,reject)=>reject({code:1})
   }});
  });
  const attempted=[];
  await api.route(/tile\.openstreetmap\.org/,route=>route.abort());
  await api.route(/overpass|ovp\.dresel\.systems/,route=>{
   const host=new URL(route.request().url()).hostname;
   attempted.push(host);
   const payload=host==='ovp.dresel.systems' ? {status:503,body:'Fixture de panne'} :
    {json:{elements:[{type:'node',id:9002,lat:49.1825,lon:-0.37,tags:{amenity:'parking',name:'Parking de secours'}}]}};
   return route.fulfill({...payload,headers:{'Access-Control-Allow-Origin':'*'}});
  });
  await api.goto(base);
  await api.click('#gps');
  assert.match(await api.innerText('#gpsStatus'),/Position refusée/);
  assert(await api.isEnabled('#gps'));
  await api.click('[data-view=car]');
  await api.click('#car-gps');
  assert.match(await api.innerText('#car-status'),/indisponible/);
  await api.click('#car-center');
  await api.click('#car-yes');
  assert(await api.evaluate(()=>map.distance(map.getCenter(),readCar().point)<1));
  await api.click('[data-view=map]');
  await api.evaluate(()=>map.setView([49.1829,-0.3707],15,{animate:false}));
  await api.waitForFunction(()=>parkings.some(row=>row.id==='osm:node:9002'));
  assert.deepEqual(attempted,['ovp.dresel.systems','overpass.private.coffee']);

  await api.route(/data\.geopf\.fr/,route=>route.fulfill({status:503,body:'Fixture de panne',
   headers:{'Access-Control-Allow-Origin':'*'}}));
  await api.locator('[data-view="search"]').first().click();
  await api.locator('#address').fill('Place Bellecour');
  await api.locator('#search').evaluate(form=>form.requestSubmit());
  await api.waitForFunction(()=>document.querySelector('#searchStatus').textContent.includes('indisponible'));
  assert.equal(await api.locator('#suggestions button').count(),0);
  assert(await api.evaluate(()=>parkings.some(row=>row.id==='osm:node:9002')));

  console.log('Navigation, GPS, tarifs, favoris, cellules partielles, cache hors connexion et reconnexion validés.');
 }finally{
  await browser?.close();
  server.close();
 }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
