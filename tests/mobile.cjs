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
  page.setDefaultTimeout(12000);
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  // Check before Playwright has a chance to scroll the button into view.
  async function reachable(selector){
   const hidden=await page.locator(selector).evaluateAll(nodes=>{
    if(!nodes.length) return ['missing'];
    return nodes.filter(el=>{
     const r=el.getBoundingClientRect();
     const hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
     return !r.width || !r.height || r.top<-.5 || r.bottom>innerHeight+.5 ||
      r.left<-.5 || r.right>innerWidth+.5 || !el.contains(hit);
    }).map(el=>el.id || el.textContent);
   });
   assert.deepEqual(hidden,[],selector+' at '+JSON.stringify(page.viewportSize())+' '+hidden);
  }
  async function scrollPanel(selector){
   const panel=page.locator(selector);
   const usable=await panel.evaluate(el=>{
    el.scrollTop=el.scrollHeight;
    return el.scrollWidth<=el.clientWidth+1 && el.clientHeight>45 &&
      el.scrollTop+el.clientHeight>=el.scrollHeight-1;
   });
   assert(usable,selector+' '+JSON.stringify(page.viewportSize()));
  }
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
   const compact=width<=1100 || height<=520;
   await page.waitForFunction(expected=>compact.matches===expected &&
    byId('choices').parentNode.id===(expected?'filter-body':'filter-home'),compact);
   await reachable('#compare-button,.toolbar button,.bottom-nav button');
   if(compact){
    await reachable('#open-filters');
    await page.click('#open-filters');
   }
   await settle();
   await page.locator('#fee-all').waitFor({state:'visible'});
   if(width===320 || width===390) await shot('filtres-'+width);
   const clipped=await page.evaluate(()=>[document.documentElement,document.querySelector('header'),...document.querySelectorAll('#filter-sheet,.filter-group,.filter-group button,.criteria')].filter(el=>el.clientWidth && el.scrollWidth>el.clientWidth+1).map(el=>el.id || el.className || el.tagName));
   assert.deepEqual(clipped,[],String(width)+' '+clipped);
   assert.equal(await page.locator('[id^=fee-]:visible').count(),6);
   if(compact){
    await reachable('#close-filters,#apply-filters');
    await scrollPanel('#filter-body');
    await reachable('#close-filters,#apply-filters');
    await page.click('#apply-filters');
   }
   await page.click('#compare-button');
   await settle();
   await reachable('#compare-panel [data-map],#compare-duration');
   assert.equal(await page.locator('#compare-duration option').count(),19);
   await scrollPanel('#compare-panel');
   await reachable('#compare-panel [data-map],.bottom-nav [data-view="map"]');
   await page.locator('#compare-panel [data-map]').click();
   await page.evaluate(()=>parkingDetails(parkings[0]));
   await settle();
   await reachable('#parking-sheet .icon-button,#parking-sheet .route');
   await scrollPanel('.sheet-content');
   await reachable('#parking-sheet .icon-button,#parking-sheet .route');
   await page.click('#parking-sheet .icon-button');
  }
  await page.setViewportSize({width:390,height:844});
  await settle();
  if(!before){
   await page.click('#open-filters');
   await page.click('#fee-paid');
   await page.check('#pmr-filter');
   for(const [width,height] of [[844,390],[390,844]]){
    await page.setViewportSize({width,height});
    await settle();
    await reachable('#close-filters,#apply-filters');
    assert(await page.isChecked('#pmr-filter'));
    assert.equal(await page.evaluate(()=>feeMode),'paid');
   }
   await page.uncheck('#pmr-filter');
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
  if(!before){
   await page.setViewportSize({width:844,height:390});
   await settle();
   await reachable('#parking-sheet .icon-button,#parking-sheet .route');
   await page.click('#parking-sheet .icon-button');
   await page.click('#compare-button');
   await page.selectOption('#compare-duration','120');
   await page.selectOption('#compare-sort','distance');
   await page.fill('#compare-arrival','10:00');
   await page.fill('#compare-date','2027-01-01');
   await page.setViewportSize({width:390,height:844});
   await settle();
   assert.equal(await page.inputValue('#compare-duration'),'120');
   assert.equal(await page.inputValue('#compare-sort'),'distance');
   assert.equal(await page.inputValue('#compare-arrival'),'10:00');
   assert.equal(await page.inputValue('#compare-date'),'2027-01-01');
   await reachable('#compare-panel [data-map],#compare-duration');
   assert.deepEqual(errors,[]);
  }
 }finally{await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
