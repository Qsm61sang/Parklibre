'use strict';
// Run separately with Playwright and a Chromium executable installed.
const { chromium }=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const http=require('node:http');
const path=require('node:path');
const zlib=require('node:zlib');
const manifest=require('../data/manifest.json');

async function main(){
 const transfers=new Map();
 const server=http.createServer(async(req,res)=>{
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
   if(city!=='paris') assert(await page.evaluate(city=>{
    const clock=Date.now;
    try{
     Date.now=()=>Date.parse('2026-12-13T10:00:00Z');
     const arrival=byId('compare-arrival');
     arrival.value='10:00';
     arrival.dispatchEvent(new Event('input'));
     const results=byId('comparison-results');
     if(city==='nantes'){
      const both=Array.from(results.querySelectorAll('button')).some(row=>
       row.textContent.includes('Tarif de jour') && row.textContent.includes('Tarif de nuit'));
      const grouped=both && results.textContent.includes('Naolib') && !results.querySelector('.quote');
      arrival.value='23:30';
      byId('compare-date').value='2026-12-15';
      renderComparison();
      const night=results.textContent.includes('plage Naolib') && !results.querySelector('.quote');
      byId('compare-date').value='2027-01-01';
      renderComparison();
      return grouped && night && !results.textContent.includes('Naolib') && byId('stay-status').textContent.includes('Jour férié');
     }
     const estimate=results.textContent.includes('4 ×') && !results.querySelector('.quote');
     arrival.value='19:30';
     renderComparison();
     const noDay=!results.textContent.includes('Estimations de jour');
     arrival.value='23:30';
     byId('compare-date').value='2026-12-15';
     renderComparison();
     return estimate && noDay && results.textContent.includes('Estimations de nuit') && !results.querySelector('.quote');
    }finally{
     Date.now=clock;
     byId('compare-arrival').value='';
     byId('compare-date').value='';
     renderComparison();
    }
   },city),city);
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
  assert(await page.locator('#comparison-summary').isVisible());
  assert(await page.evaluate(()=>{
   const original=[parkings,streets,mode,feeMode];
   try{
    mode=feeMode='all';
    const center=map.getCenter();
    const fixture={kind:'parking',source:'Test',tariffExpiry:new Date(Date.now()+3600000).toISOString()};
    parkings=[{...fixture,id:'test:a',name:'A',coords:[center.lat+0.01,center.lng],prices:{60:1}},
     {...fixture,id:'test:b',name:'B',coords:[center.lat,center.lng],prices:{60:2}}];
    streets=[];
    const sort=byId('compare-sort');
    const first=value=>{
     sort.value=value;
     sort.dispatchEvent(new Event('change'));
     return byId('comparison-results').querySelector('.quote')?.textContent[0];
    };
    return first('price')==='A' && first('distance')==='B';
   }finally{
    [parkings,streets,mode,feeMode]=original;
    byId('compare-sort').value='price';
    renderComparison();
   }
  }));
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
  await page.waitForFunction(()=>parkings.some(p=>p.id==='toulouse:31555-P-0024'));
  assert(legacy.length>0);
  await page.evaluate(()=>map.setView([48.111,-1.68],15,{animate:false}));
  await page.waitForFunction(()=>parkings.some(p=>p.id.startsWith('rennes:')));
  assert(await page.evaluate(()=>parkings.filter(p=>p.id.startsWith('rennes:')).every(p=>!p.fee && comparablePrice(p,60)===null)));
  assert.deepEqual(failures,[]);
  assert.equal(Object.keys(manifest.cities).length,3);
  for(const city of Object.keys(require('../scripts/regions.json'))){
   const ok=await page.evaluate(async city=>{
    const region=supplements.find(r=>r.city===city);
    const rows=await supplementRows(region,new AbortController().signal);
    return rows.length>0 && rows.every(item=>comparablePrice(item,60)===null);
   },city);
   assert(ok,city);
  }
  for(const city of ['bordeaux','angers','rouen','rochelle']){
   const row=require('../data/regions/'+city+'.json').rows.find(r=>r.referenceRates?.[120]);
   assert(await page.evaluate(item=>{
    const original=[parkings,streets,Date.now,byId('compare-duration').value];
    try{
     parkings=[item];
     streets=[];
     Date.now=()=>Date.parse(item.referencePublished)+1000;
     const check=minutes=>{
      byId('compare-duration').value=String(minutes);
      renderComparison();
      return byId('comparison-results').textContent.includes(item.name+' · '+euros.format(item.referenceRates[120])+' à vérifier');
     };
     return check(120) &&
      (!item.id.startsWith('rochelle:') || byId('comparison-results').textContent.includes('Séjour entièrement entre 8 h et 20 h')) &&
      !document.querySelector('#comparison-results .quote') &&
      !check(90) && !visibleTariff({...item,staleAt:1}).referenceRates;
    }finally{
     [parkings,streets,Date.now,byId('compare-duration').value]=original;
     renderComparison();
    }
   },row),city);
  }
  for(const detailed of [false,true]){
   const ids=await page.evaluate(detail=>localInventories([43.55,7.04],detail).map(r=>r.city).sort(),detailed);
   assert.deepEqual(ids,detailed ? ['antibes','cannes'] : ['antibes']);
  }
  for(const [city,center] of [['nice',[43.696645,7.272111]],['armor',[48.5489776165426,-3.149353026444766]],['herault',[43.476713,3.435468]],['garonne',[43.337,1.48002]],['aude',[43.236707,2.103279]],['loircher',[47.52409,1.25032]],['loiret',[47.93382,1.92907]],['tours',[47.393,0.73027]],
   ['bayonne',[43.49245,-1.46401]],['cannes',[43.54987,6.97922]],['annecy',[45.90226,6.12998]],
   ['soissons',[49.38,3.32472]],['orleans',[47.902,1.906]],['antibes',[43.5893,7.1227]],['mont',[48.6115,-1.5077]],['brieuc',[48.5146,-2.7475]]]){
   await page.evaluate(center=>map.setView(center,16,{animate:false}),center);
   await page.waitForFunction(city=>[...parkings,...streets].some(item=>item.id.startsWith(city+':')),city);
   assert(await page.evaluate(city=>{
    const rows=[...parkings,...streets].filter(item=>item.id.startsWith(city+':'));
    if(['nice','armor','annecy','orleans','soissons','aude','loircher','herault','garonne'].includes(city)) return rows.every(item=>
     !item.fee && !item.referenceRates && comparablePrice(item,120)===null);
    if(['loiret','tours','bayonne','cannes','brieuc'].includes(city)){
     const filter=byId('pmr-filter');
     const hidden=rows.every(item=>item.pmrOnly && item.restricted && !matchesFilters(item));
     filter.checked=true;
     const shown=rows.every(item=>matchesFilters(item) && comparablePrice(item,60)===null);
     filter.checked=false;
     return hidden && shown;
    }
    if(city==='mont') return rows.every(item=>item.hours==='24/7') && rows.some(item=>item.pmrOnly);
    return rows.every(item=>item.tariffState==='expired' || item.confirmedFree && item.fee==='free');
   },city));
  }
  await page.evaluate(()=>map.setView([49.18,-0.36],16,{animate:false}));
  await page.waitForFunction(()=>streets.some(item=>item.pmrOnly));
  assert(await page.evaluate(()=>{
   const row=streets.find(item=>item.pmrOnly);
   const filter=byId('pmr-filter');
   filter.checked=false;
   const hidden=!matchesFilters(row);
   filter.checked=true;
   const shown=matchesFilters(row);
   filter.checked=false;
   return hidden && shown;
  }));

  // The earlier synthetic 503 deliberately pauses manifest requests for 15 s.
  // Wait for that specific cooldown before testing a healthy GPS journey.
  await page.waitForFunction(()=>Date.now()>=(sourceRetryAt.get(location.hostname+
   new URL('manifest.json',datasetRoot).pathname) || 0));
  await page.locator('#gps').click();
  await page.waitForFunction(()=>gpsCoords?.[0]===45.764);
  await page.evaluate(()=>map.setView([45.79,4.87],16,{animate:false}));
  await page.locator('#nearby-button').click();
  await page.waitForFunction(()=>Math.abs(map.getCenter().lat-45.764)<0.001 && document.querySelector('#nearest button'));
  assert.deepEqual(failures,[]);

  assert(await page.evaluate(async()=>{
   const signal=new AbortController().signal;
   const now=Date.now();
   cache.clear();
   for(let i=0;i<36;i++) cache.set('test:'+i,{time:now,data:i});
   const load=async()=>42;
   await cached('test:0',load,signal);
   await cached('test:36',load,signal);
   const retained=cache.size===36 && cache.get('test:0')?.time===now && !cache.has('test:1');
   cache.set('test:0',{time:now+60000,data:0});
   return retained && await cached('test:0',load,signal)===42;
  }));
  assert(await page.evaluate(()=>{
   const calls=[];
   navigator.geolocation.getCurrentPosition=(accept,reject,options)=>{
    calls.push(options);
    accept({coords:{latitude:45.764,longitude:4.836,accuracy:calls.length===1 ? 250 : 12}});
   };
   locate();
   const prompted=byId('gpsStatus').textContent.includes('affiner');
   locate();
   const precise=gpsAccuracy===12 && originLabel().includes('12 m');
   byId('forget-gps').click();
   return prompted && precise && !calls[0].enableHighAccuracy && calls[1].enableHighAccuracy &&
    calls[1].maximumAge===0 && !gpsCoords && !gpsAccuracy;
  }));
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

  // The staged site keeps raw JSON as a fallback if a compressed tile is corrupt.
  const hash=Object.values(manifest.cities.nantes.tiles)[0];
  const rawURL=base+'data/tiles/'+hash+'.json';
  let compressedHits=0;
  await edge.route(rawURL+'.gz',route=>{
   compressedHits++;
   return route.fulfill({body:zlib.gzipSync('[]')});
  });
  const restored=await edge.evaluate(hash=>recoverableTile(hash,new AbortController().signal,true,async()=>({[hash]:[]})),hash);
  assert.equal(compressedHits,1);
  assert.deepEqual(restored,JSON.parse(await fs.readFile('data/tiles/'+hash+'.json','utf8')));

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
  // A structurally valid but altered cell must be downloaded again.
  const altered=await warm.evaluate(async excluded=>{
   const storage=await caches.open(tileRecoveryCache);
   const request=(await storage.keys()).find(key=>!excluded.includes(key.url));
   await storage.put(request,new Response('[]'));
   return request.url;
  },[...broken]);
  const recovered=await recovery.newPage();
  const tileRequests=[];
  recovered.on('request',req=>{if(req.url().includes('/data/tiles/')) tileRequests.push(req.url());});
  await recovered.route('**/data/tiles/*.json',route=>broken.has(route.request().url()) ? route.fulfill({status:503}) : route.continue());
  await recovered.goto(base);
  await recovered.waitForFunction(()=>parkingsLoaded && parkings.length===162 && !document.querySelector('#parkingStatus').textContent.includes('Recherche'));
  assert(!(await recovered.locator('#parkingStatus').textContent()).includes('Couverture partielle'));
  assert(!tileRequests.some(url=>broken.has(url)),'Une cellule intacte et déjà vérifiée doit rester locale');
  assert(tileRequests.includes(altered),'La copie modifiée doit être remplacée');
  console.log('Requêtes de cellules au retour à Paris avec une copie modifiée',tileRequests.length);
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

  assert(await api.evaluate(()=>{
   if(rememberHistory.checked) return false;
   rememberHistory.click();
   if(localStorage.getItem(preferenceKey)!=='true') return false;
   rememberHistory.click();
   selectAddress({label:'Caen',coords:[49.1829,-0.3707]});
   return localStorage.getItem(preferenceKey)==='false' && !historyItems.length && !localStorage.getItem(storageKeys.history);
  }));
  await api.reload();
  assert.equal(await api.isChecked('#remember-history'),false);
  await api.evaluate(()=>rememberHistory.click());
  await api.reload();
  assert.equal(await api.isChecked('#remember-history'),true);
  console.log('Navigation, GPS, tarifs, favoris, cellules partielles, cache hors connexion et reconnexion validés.');
 }finally{
  await browser?.close();
  server.close();
 }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
