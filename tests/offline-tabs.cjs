'use strict';
// Run from the repository root with Playwright, Chromium and WebKit installed.
const {chromium,webkit}=require('playwright');
const assert=require('node:assert/strict');
const http=require('node:http');
const fs=require('node:fs/promises');
const path=require('node:path');
const types={'.html':'text/html; charset=utf-8','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json','.png':'image/png'};
let unavailable=false;
const resetSockets=['1','fin'].includes(process.env.RESET_SOCKETS);
function listen(port){
 return new Promise(resolve=>server.listen(port,'127.0.0.1',resolve));
}
async function setUnavailable(value,base){
 unavailable=value;
 if(resetSockets) return;
 if(value){
  await new Promise(resolve=>{
   server.close(resolve);
   server.closeAllConnections();
  });
 }else if(!server.listening) await listen(Number(new URL(base).port));
}
const server=http.createServer(async(req,res)=>{
 if(unavailable) return process.env.RESET_SOCKETS==='fin' ? req.socket.destroy() : req.socket.resetAndDestroy();
 const url=new URL(req.url,'http://localhost');
 if(!url.pathname.startsWith('/Parklibre/')) return res.writeHead(404).end();
 const file=url.pathname.slice('/Parklibre/'.length) || 'index.html';
 if(url.search==='?fault=503') return res.writeHead(503).end();
 try{
  const body=await fs.readFile(file);
  res.writeHead(200,{'Content-Type':types[path.extname(file)] || 'application/octet-stream'}).end(body);
 }catch{res.writeHead(404).end();}
});

async function run(engine,base,i){
 const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM || '/usr/bin/chromium'}:{});
 try{
  const context=await browser.newContext({isMobile:true,hasTouch:true,viewport:{width:390,height:844}});
  context.setDefaultTimeout(12000);
  await context.route(/tile[.]openstreetmap[.]org|server[.]arcgisonline[.]com/,route=>route.abort());
  const errors=[];
  context.on('weberror',e=>errors.push(e.error().message));
  const page=await context.newPage();
  await page.goto(base);
  await page.waitForFunction(()=>navigator.serviceWorker.controller && parkingsLoaded);
  await page.evaluate(()=>map.setView([45.764,4.8357],15,{animate:false}));
  await page.waitForFunction(()=>currentSector().endsWith(':lyon') && parkingsLoaded && !activeLoad && !tileWrites.size &&
   JSON.parse(localStorage.getItem(sectorPrefix+currentSector()))?.entries?.length>0);
  const sector=await page.evaluate(()=>currentSector());
  await setUnavailable(true,base);
  const restored=async tab=>{
   await tab.waitForFunction(()=>offline && loadedFromOfflineShell && parkingsLoaded && parkings.length>0 &&
    document.querySelector('#parkingStatus').textContent.includes('Hors connexion'));
   assert(await tab.evaluate(expected=>currentSector()===expected && map.getZoom()===15 && !gpsCoords && !!window.L &&
    document.documentElement.hasAttribute('data-offline') && !document.querySelector('script[src],link[rel=stylesheet]'),sector));
  };
  await page.reload();
  await restored(page);
  const tab=await context.newPage();
  const url=base+['?source=test','index.html?source=test&lang=fr',''][i%3];
  await tab.goto(url);
  assert.equal(tab.url(),url);
  await restored(tab);
  await setUnavailable(false,base);
  for(const view of [page,tab]){
   await view.waitForFunction(()=>!offline && parkingsLoaded && !activeLoad && !tileWrites.size && parkings.length>0 && !parkings[0].staleAt);
  }
  if(i===0){
   await tab.goto(base+'index.html?online=yes');
   await tab.waitForFunction(()=>!loadedFromOfflineShell && !offline && parkingsLoaded && !activeLoad && !tileWrites.size);
   await tab.goto(base+'?fault=503');
   await tab.waitForFunction(()=>loadedFromOfflineShell && !offline && parkingsLoaded);
  }
  assert.deepEqual(errors,[]);
 }finally{
  await setUnavailable(false,base);
  await browser.close();
 }
}

async function main(){
 const count=Number(process.env.WEBKIT_OUTAGES || 3);
 assert(Number.isSafeInteger(count) && count>0);
 await listen(0);
 const base='http://127.0.0.1:'+server.address().port+'/Parklibre/';
 let failures=0;
 try{
  for(const engine of [chromium,webkit]){
   for(let i=0;i<(engine===webkit?count:1);i++){
    try{await run(engine,base,i);console.log(engine.name(),i+1,'OK');}
    catch(e){failures++;console.error(engine.name(),i+1,e);}
   }
  }
  assert.equal(failures,0);
 }finally{server.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
