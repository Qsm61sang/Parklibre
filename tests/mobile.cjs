'use strict';
// Run with a local static server. BASE may point to a separate baseline checkout.
const {chromium,webkit}=require('playwright');
const assert=require('node:assert/strict');
const base=process.env.BASE || 'http://127.0.0.1:8000/';
const before=!!process.env.BEFORE;
const sizes=[[320,568],[360,740],[375,667],[390,844],[414,896],[430,932],[540,720],[768,1024],[1100,800],[1101,800],[1366,768],[1920,1080]];
async function main(){
 const browser=process.env.WEBKIT ? await webkit.launch() : await chromium.launch({executablePath:process.env.CHROMIUM || '/usr/bin/chromium'});
 try{
  const page=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:390,height:844},reducedMotion:'reduce'});
  page.setDefaultTimeout(8000);
  if(!process.env.TILES) await page.route(/tile\.openstreetmap\.org/,route=>route.abort());
  await page.goto(base);
  await page.waitForFunction(()=>parkingsLoaded && parkings.length>0);
  const shot=async name=>{
   if(process.env.SHOTS) await page.screenshot({path:process.env.SHOTS+'/'+name+'.png'});
  };
  const settle=()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true)))));
  for(const [width,height] of sizes.flatMap(([w,h])=>[[w,h],[h,w]])){
   await page.setViewportSize({width,height});
   await settle();
   const mapHeight=await page.locator('#map').evaluate(el=>el.clientHeight);
   console.log(width,height,mapHeight);
   if([320,390,844,1366].includes(width)) await shot('carte-'+width);
   if(before) continue;
   assert(mapHeight>100);
   const compact=await page.isVisible('#open-filters');
   if(compact) await page.click('#open-filters');
   await settle();
   if(width===320 || width===390) await shot('filtres-'+width);
   const clipped=await page.evaluate(()=>[document.documentElement,document.querySelector('header'),...document.querySelectorAll('#filter-sheet,.filter-group,.filter-group button,.criteria')].filter(el=>el.clientWidth && el.scrollWidth>el.clientWidth+1).map(el=>el.id || el.className || el.tagName));
   assert.deepEqual(clipped,[],String(width)+' '+clipped);
   assert.equal(await page.locator('[id^=fee-]:visible').count(),6);
   if(compact) await page.click('#close-filters');
  }
  await page.setViewportSize({width:390,height:844});
  await settle();
  if(!before){
   await page.click('#open-filters');
   for(const fee of ['free','confirmed','osm','paid','unknown','all']){
    await page.click('#fee-'+fee);
    assert.equal(await page.evaluate(()=>feeMode),fee);
   }
   await page.click('#apply-filters');
  }
  await page.click('#compare-button');
  await settle();
  await shot('comparateur');
  await page.evaluate(()=>{showView('map');parkingDetails(parkings.find(p=>p.name && p.rates) || parkings[0]);});
  await settle();
  await shot('fiche');
 }finally{await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
