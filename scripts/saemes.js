'use strict';
const {distance,compact}=require('../data-policy');

// Only cross-check. The operator export lacks a tariff effective date.
function compareSaemes(park,source){
 const point=[source.ylat,source.xlong];
 const metres=point.every(Number.isFinite) ? Math.round(distance(park.coords,point)) : null;
 const result={id:park.id,metres,checked:[],differences:[]};
 if(park.id!=='paris:'+source.id || !compact(park.name) || compact(park.name)!==compact(source.nom) ||
    metres===null || metres>100) return {...result,status:'identity'};
 if(source.type_usagers!=='tous' || park.excluded || source.gratuit!==0 || park.fee!=='paid')
  return {...result,status:'access'};
 for(const h of [1,2,3,4,24]){
  const raw=source['tarif_'+h+'h'],price=park.prices?.[60*h];
  if(!Number.isFinite(price) || !/^\d+([.,]\d{1,2})?$/.test(String(raw))) continue;
  const amount=Number(String(raw).replace(',','.'));
  if(amount<=0) continue;
  result.checked.push(h);
  if(Math.round(amount*100)!==Math.round(price*100)) result.differences.push(h);
 }
 return {...result,status:result.differences.length?'divergent':result.checked.length?'consistent':'unknown'};
}
module.exports=compareSaemes;
