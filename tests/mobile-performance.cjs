'use strict';
// Local fixture only. Measure cold loading of the default parking sector.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
async function run(){
 const base=new URL(process.env.BASE || 'http://127.0.0.1:8000/');
 assert.equal(base.hostname,'127.0.0.1');
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM || '/usr/bin/chromium'});
 try{
  const times=[];
  for(let i=0;i<3;i++){
   const ctx=await browser.newContext({isMobile:true,hasTouch:true,viewport:{width:390,height:844},serviceWorkers:'block'});
   const page=await ctx.newPage();
   const cdp=await ctx.newCDPSession(page);
   await cdp.send('Network.enable');
   await cdp.send('Network.setBlockedURLs',{urls:['https://*']});
   await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:100,downloadThroughput:500000,uploadThroughput:125000});
   await cdp.send('Emulation.setCPUThrottlingRate',{rate:3});
   await page.goto(base.href,{waitUntil:'domcontentloaded'});
   await page.waitForFunction(()=>parkingsLoaded && streetsLoaded && parkings.length && streets.length &&
    !byId('parkingStatus').textContent.includes('Recherche'));
   times.push(await page.evaluate(()=>Math.round(performance.now())));
   await ctx.close();
  }
  const medianMs=[...times].sort((a,b)=>a-b)[1];
  console.log({times,medianMs});
  if(process.env.BUDGET_MS) assert(medianMs<Number(process.env.BUDGET_MS),'Budget de chargement dépassé');
 }finally{await browser.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
