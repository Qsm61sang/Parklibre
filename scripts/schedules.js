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

// Accept only complete statements from the two Naolib inventory exports.
function nantesHours(p,relay){
 const text=(p.presentation||'').replace(/^<p>|<\/p>$/g,'').trim();
 if(relay){
  // Pin the entire controlled-access description. A change requires a new review.
  if(/^Carte Libertan(?:\/Mobilités)?, ticket P\+R combiné, ticket horaire$/.test(p.conditions_d_acces)){
   const digest=require('node:crypto').createHash('sha256').update(text).digest('hex');
   if(digest==='a390451bf796a87c5040e464f3bae58048c5d9fb00fad495b465d65bcd6fe27e')
    return '24 h/24 et 7 j/7 sous conditions · carte ou ticket P+R requis, vérifier les modalités Naolib';
   if(digest==='8f0767da2ba1053780c8df63fcf200125811354bcdb98a7cbe7fa6646694935b')
    return '24 h/24 et 7 j/7 avec carte Naolib, abonnement parking ou ticket P+R · au tarif horaire ou avec carte multimodale, vérifier les heures des grilles auprès de Naolib';
  }
  if(!/^(?:Accès libre|Libre)$/.test(p.conditions_d_acces)) return;
  if(/^Parc-relais accessible 24h\/24 et 7j\/7 sans contrôle d['?]accès\.$/.test(text) ||
     text==='Parc-Relais en accès libre (24h/24 et 7j/7).') return '24/7';
  return;
 }
 if(p.conditions_d_acces) return;
 const intro='Les parcs en enclos du centre-ville de Nantes proposent une offre de stationnement privilégiant le stationnement inférieur à 2 heures.';
 const all=intro+' Ils sont accessibles 24h/24 et 7j/7.';
 if(text===all || text===all+" Possibilité d'abonnements pour les commerçants du marché de la Petite Hollande.") return '24/7';
 if(p.nom_complet==='Parking Bellamy' &&
    text===intro+"Le parc Bellamy est accessible du lundi au jeudi 24h/24 et du vendredi au dimanche à partir de 14h30.Possibilité d'abonnements pour les commerçants du marché de Talensac.")
  return 'Du lundi au jeudi 24 h/24, du vendredi au dimanche à partir de 14 h 30 (fin non précisée)';
}
module.exports.nantesHours=nantesHours;
