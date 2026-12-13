'use strict';
const {display}=require('../data-policy.js');
const {comparisonFields,comparablePrice}=require('../parking-model.js');

const parisDay=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Paris',dateStyle:'short'});

// Each count uses distinct identifiers, never the number of occurrences in tiles.
module.exports=function quality(rows,now){
 const result={total:0,parkings:0,hours:0,daysUnknown:0,closures:0,expired:0,disputed:0,conflicts:0,
  reportedFree:0,confirmedFree:0,possibleDuplicates:0,within7Days:0,within30Days:0,deadlines:{},
  durations:Object.fromEntries(comparisonFields.map(([minutes])=>[minutes,{ranked:0,conditional:0}]))};
 for(const row of rows){
  const item=display(row,now);
  result.total++;
  if(item.kind==='parking') result.parkings++;
  if(item.hours) result.hours++;
  if(item.hours==='24 h/24 · jours non précisés') result.daysUnknown++;
  if(item.closingInformation) result.closures++;
  if(item.possibleDuplicate) result.possibleDuplicates++;
  if(item.tariffState==='conflict') result.conflicts++;
  if(item.tariffState==='disputed') result.disputed++;
  if(item.tariffState==='expired') result.expired++;
  if(item.tariffState==='osmFree') result.reportedFree++;
  if(item.confirmedFree && item.fee==='free') result.confirmedFree++;
  const days=(Date.parse(item.tariffExpiry)-now)/86400000;
  if(days>0 && days<=30){
   const date=parisDay.format(Date.parse(item.tariffExpiry));
   const bucket=result.deadlines[date] ??= {total:0,conflicts:0};
   bucket.total++;
   if(item.tariffState==='conflict') bucket.conflicts++;
   result.within30Days++;
   if(days<=7) result.within7Days++;
  }
  if(!item.referenceRates && !item.prices && !item.officialQuotes?.length) continue;
  for(const [minutes] of comparisonFields){
   const counts=result.durations[minutes];
   if(item.referenceRates?.[minutes]) counts.reference=(counts.reference || 0)+1;
   if(comparablePrice(item,minutes)!==null) counts.ranked++;
   if(item.officialQuotes?.some(q=>q.minutes===minutes)) counts.conditional++;
  }
 }
 return result;
};
