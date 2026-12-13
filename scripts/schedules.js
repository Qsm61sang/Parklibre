'use strict';

const {schedule}=require('../data-policy');
const week=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
function continuous(schedules){
 if(schedules.length!==1) return false;
 const {opens,closes,dayOfWeek,validFrom,validThrough}=schedules[0];
 if(opens!=='00:00' || closes!=='23:59' || validFrom || validThrough ||
    !Array.isArray(dayOfWeek) || dayOfWeek.length!==7) return false;
 const days=new Set(dayOfWeek.map(day=>String(day).replace(/^https?:\/\/schema\.org\//,'')));
 return week.every(day=>days.has(day));
}

function scheduleChange(old,current){
 if(!current || old.source==='OpenStreetMap') return null;
 const previous=schedule(old),next=schedule(current);
 const changes={};
 for(const key of ['hours','closingInformation']){
  const before=(previous[key]||'').trim(),after=(next[key]||'').trim();
  if(before!==after) changes[key]={before,after};
 }
 return Object.keys(changes).length ? changes : null;
}
module.exports={continuous,scheduleChange};
