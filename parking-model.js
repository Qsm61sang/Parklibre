function sourceValue(record,...keys){
 for(const key of keys){
  const value = record[key];
  if(typeof value === 'string' && value.trim()) return value.trim();
  if(typeof value === 'number' && Number.isFinite(value)) return String(value);
 }
 return '';
}

function feeCategory(value){
 const normalized = value.toLowerCase();
 if(['yes','oui','payant','payante'].includes(normalized)) return 'paid';
 if(['no','non','gratuit','gratuite'].includes(normalized)) return 'free';
 return '';
}

function parkingType(value){
 const normalized = value.toLowerCase();
 if(['underground','souterrain','souterraine'].includes(normalized)) return 'Souterrain';
 if(['surface','extérieur','exterieur','plein air'].includes(normalized)) return 'Extérieur';
 if(['covered','roofed','covered_surface','couvert','couverte','garage_boxes'].includes(normalized)) return 'Couvert';
 return '';
}

function osmParking(element){
 const tags = element.tags || {};
 const parking = sourceValue(tags,'parking');
 return {
  ...osmProvenance(element),kind:'parking',
  id:'osm:'+element.type+':'+(element.id ?? [element.lat ?? element.center?.lat,element.lon ?? element.center?.lon].join(',')),
  coords:[element.lat ?? element.center?.lat,element.lon ?? element.center?.lon],
  name:sourceValue(tags,'name'),
  access:sourceValue(tags,'access'),
  entrance:sourceValue(tags,'entrance'),level:sourceValue(tags,'level'),
  reference:sourceValue(tags,'ref'),layer:sourceValue(tags,'layer'),
  fee:osmFee(tags),prices:documentedFreePrices(tags),maxStay:sourceValue(tags,'maxstay'),
  rates:sourceValue(tags,'charge'),
  feeConditions:sourceValue(tags,'fee:conditional'),
  rateConditions:sourceValue(tags,'charge:conditional'),
  hours:sourceValue(tags,'opening_hours'),
  capacity:sourceValue(tags,'capacity'),
  accessibleSpaces:sourceValue(tags,'capacity:disabled'),pmr:accessibility(tags),
  type:parking === 'underground' ? 'Souterrain' : tags.covered === 'yes' ? 'Couvert' : parkingType(parking),
  maxHeight:sourceValue(tags,'maxheight')
 };
}

const feeLabels = {free:'Gratuité confirmée par une source officielle',paid:'Payant'};
const euros = new Intl.NumberFormat('fr-FR',{style:'currency',currency:'EUR'});

const parisRateFields = [
 ['tf_15mn_e','15 min'],['tf_30mn_e','30 min'],['tarif_1h','1 h'],
 ['tf_1h30_e','1 h 30'],['tarif_2h','2 h'],['tarif_3h','3 h'],['tarif_4h','4 h'],
 ['tf_7h_e','7 h'],['tf_8h_e','8 h'],['tf_9h_e','9 h'],['tf_10h_e','10 h'],
 ['tf_11h_e','11 h'],['tf_12h_e','12 h'],['tarif_24h','24 h'],
 ['abo_resident','Abonnement résident'],['abo_non_resident','Abonnement non-résident']
];

function parisParking(feature){
 const fields = feature.properties || {};
 const rates = parisRateFields
  .filter(([key])=>Number.isFinite(fields[key]))
  .map(([key,label])=>label+' · '+euros.format(fields[key]));
 const freeFlag = sourceValue(fields,'gratuit');
 const prices = Object.fromEntries(comparisonFields.flatMap(([minutes,,key])=>
  Number.isFinite(fields[key]) && fields[key] >= 0 ? [[minutes,fields[key]]] : []));
 const fee = freeFlag === '1' ? 'free' : freeFlag === '0' ? 'paid' : feeCategory(freeFlag);
 const height = sourceValue(fields,'hauteur_max');
 const users = normalized(fields.type_usagers);
 return {
  kind:'parking',source:'Paris Data',sourceUrl:'https://opendata.paris.fr/explore/dataset/stationnement-en-ouvrage/',
  updated:sourceValue(fields,'mis_a_jour','date_maj','date_actualisation','date_mise_a_jour'),prices,
  excluded:Boolean(users && users !== 'tous'),
  id:'paris:'+(sourceValue(fields,'id','id_parc') || feature.geometry.coordinates?.join(',')),
  coords:[feature.geometry.coordinates?.[1],feature.geometry.coordinates?.[0]],
  name:sourceValue(fields,'nom','nom_parc','nom_du_parc'),
  fee:fee || (Object.values(prices).some(price=>price>0) ? 'paid' : ''),
  rates:rates.join('\n'),
  hours:sourceValue(fields,'horaire_na'),
  capacity:sourceValue(fields,'nb_places'),
  accessibleSpaces:sourceValue(fields,'nb_pmr'),pmr:Number(fields.nb_pmr)>0,
  type:parkingType(sourceValue(fields,'type_ouvrage')),
  maxHeight:/^\d+(?:[.,]\d+)?$/.test(height) ? height+' cm' : height
 };
}

const comparisonFields = [
 [10,'10 min'],[15,'15 min','tf_15mn_e'],[20,'20 min'],[30,'30 min','tf_30mn_e'],
 [40,'40 min'],[50,'50 min'],[60,'1 h','tarif_1h'],[90,'1 h 30','tf_1h30_e'],
 [120,'2 h','tarif_2h'],[150,'2 h 30'],[180,'3 h','tarif_3h'],[240,'4 h','tarif_4h'],
 [420,'7 h','tf_7h_e'],[480,'8 h','tf_8h_e'],[540,'9 h','tf_9h_e'],
 [600,'10 h','tf_10h_e'],[660,'11 h','tf_11h_e'],[720,'12 h','tf_12h_e'],[1440,'24 h','tarif_24h']
];

function normalized(value){
 return String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
}

function heightInMeters(value){
 const match = /^(\d+(?:[.,]\d+)?)\s*(cm|m)?$/i.exec(String(value ?? '').trim());
 if(!match) return null;
 const height = Number(match[1].replace(',','.')) / (match[2]?.toLowerCase() === 'cm' ? 100 : 1);
 return height > 0 ? height : null;
}

function publicAccess(scope){
 for(const key of ['access','vehicle','motor_vehicle','motorcar','restriction','condition','parking']){
  const value = normalized(scope[key]);
  if(/(?:^|[; ])(?:no|none|private|customers(?:_only)?|permit(?:_only)?|residents(?:_only)?|employees(?:_only)?|delivery|destination|members(?:_only)?|designated|discouraged|permissive|restricted|reserved|disabled|loading|loading_only|bus|taxi|emergency|separate|no[_ ](?:parking|stopping|standing))(?=$|[; ])/.test(value)) return false;
  if(/^(?:access|vehicle|motor_vehicle|motorcar|restriction|condition)$/.test(key) && scope[key+':conditional']) return false;
 }
 return true;
}

function osmFee(tags){
 if(tags['fee:conditional'] || tags['charge:conditional'] || tags['fee:interval']) return '';
 const explicit = feeCategory(sourceValue(tags,'fee'));
 if(explicit === 'free' && tags.charge && !/^0(?:[.,]0+)?\s*(?:EUR)?$/i.test(tags.charge)) return '';
 return explicit || (/^\d+(?:[.,]\d+)?\s+EUR(?:\s*\/.*)?$/i.test(tags.charge || '') && Number.parseFloat(tags.charge) > 0 ? 'paid' : '');
}

function documentedFreePrices(tags){
 if(osmFee(tags)!=='free' || tags.charge || tags['maxstay:conditional']) return undefined;
 const value = normalized(tags.maxstay);
 const parsed = /^(\d+(?:[.,]\d+)?)\s*(min(?:ute)?s?|h|hrs?|hours?|d(?:ays?)?)$/.exec(value);
 const factor = {m:1,h:60,d:1440};
 const maximum = ['no','unlimited'].includes(value) ? Infinity :
  parsed ? Number(parsed[1].replace(',','.'))*factor[parsed[2][0]] : 0;
 return Object.fromEntries(comparisonFields.filter(([minutes])=>minutes<=maximum).map(([minutes])=>[minutes,0]));
}

function osmProvenance(element){
 return {
  source:'OpenStreetMap',
  sourceUrl:'https://www.openstreetmap.org/'+element.type+'/'+element.id,
  updated:element.timestamp
 };
}

function streetScope(tags,side){
 const scope = {};
 for(const field of ['access','vehicle','motor_vehicle','motorcar','restriction','fee','charge','fee:interval','fee:conditional','charge:conditional',
  'access:conditional','vehicle:conditional','motor_vehicle:conditional','motorcar:conditional','restriction:conditional',
  'condition','condition:conditional','condition:time_interval','wheelchair','capacity:disabled','maxheight','maxstay','maxstay:conditional']){
  const legacyField = field === 'condition' ? '' : field.startsWith('condition:') ? field.slice('condition'.length) : ':'+field;
  scope[field] = sourceValue(tags,
   'parking:'+side+':'+field,'parking:condition:'+side+legacyField,'parking:lane:'+side+':'+field,
   'parking:both:'+field,'parking:condition:both'+legacyField,'parking:lane:both:'+field,
   'parking:'+field,field);
 }
 // Les conditions historiques peuvent aussi être numérotées.
 for(const prefix of ['parking:condition:'+side+':','parking:condition:both:']){
  for(const key of Object.keys(tags)){
   if(key.startsWith(prefix) && /^\d+(?::|$)/.test(key.slice(prefix.length)) &&
    (!publicAccess({condition:tags[key]}) || /:conditional$/.test(key))) return null;
  }
 }
 if(!publicAccess(scope)) return null;
 const layout = normalized(sourceValue(tags,'parking:'+side,'parking:lane:'+side,'parking:both','parking:lane:both',
  'parking:'+side+':orientation','parking:both:orientation'));
 if(!['yes','lane','street_side','on_kerb','half_on_kerb','shoulder','parallel','diagonal','perpendicular','marked'].includes(layout)) return null;
 const condition = normalized(scope.condition);
 if(condition === 'ticket' && !scope.fee) scope.fee = 'yes';
 if(condition === 'free' && !scope.fee) scope.fee = 'no';
 if(scope['condition:conditional'] || scope['condition:time_interval'] || (condition && !['free','ticket','disc','time_limit','maxstay'].includes(condition))) scope['fee:conditional'] = 'yes';
 return scope;
}

function accessibility(tags){
 const count = sourceValue(tags,'capacity:disabled');
 return /^(yes|designated)$/i.test(sourceValue(tags,'wheelchair')) || /^yes$/i.test(count) ||
  (/^\d+$/.test(count) && Number(count) > 0);
}

function osmStreets(element,center){
 const tags = element.tags || {};
 if(!tags.highway || !publicAccess(tags)) return [];
 const geometry = (element.geometry || []).filter(p=>Number.isFinite(p?.lat) && Number.isFinite(p?.lon)).map(p=>[p.lat,p.lon]);
 if(geometry.length < 2) return [];
 const coords = nearestOnLine(center,geometry);
 const items = ['left','right'].flatMap(side=>{
  const scope = streetScope(tags,side);
  if(!scope) return [];
  return [{
   ...osmProvenance(element),
   id:'osm:street:'+element.id+':'+side,
   kind:'street',coords,geometry,side,
   name:'Stationnement en rue'+(tags.name ? ' — '+tags.name : ''),
   fee:osmFee(scope),prices:documentedFreePrices(scope),maxStay:scope.maxstay,hours:sourceValue(tags,'parking:'+side+':opening_hours','parking:both:opening_hours'),rates:scope.charge,feeConditions:scope['fee:conditional'],rateConditions:scope['charge:conditional'],
   accessibleSpaces:scope['capacity:disabled'],pmr:accessibility(scope),maxHeight:scope.maxheight
  }];
 });
 return items;
}

function nearestOnLine(point,line){
 let best = line[0], min = Infinity;
 const scale = Math.cos(point[0]*Math.PI/180);
 for(let i=1;i<line.length;i++){
  const a = line[i-1], b = line[i];
  const dy = b[0]-a[0], dx = (b[1]-a[1])*scale;
  const fraction = Math.max(0,Math.min(1,((point[0]-a[0])*dy+(point[1]-a[1])*scale*dx)/(dy*dy+dx*dx || 1)));
  const candidate = [a[0]+dy*fraction,a[1]+(b[1]-a[1])*fraction];
  const squared = (point[0]-candidate[0])**2 + ((point[1]-candidate[1])*scale)**2;
  if(squared < min){ min = squared; best = candidate; }
 }
 return best;
}

// France métropolitaine, calendrier national Etalab, export du 13 décembre 2026.
const nationalHolidays={
 "2026-01-01": "1er janvier",
 "2026-04-06": "Lundi de Pâques",
 "2026-05-01": "1er mai",
 "2026-05-08": "8 mai",
 "2026-05-14": "Ascension",
 "2026-05-25": "Lundi de Pentecôte",
 "2026-07-14": "14 juillet",
 "2026-08-15": "Assomption",
 "2026-11-01": "Toussaint",
 "2026-11-11": "11 novembre",
 "2026-12-25": "Jour de Noël",
 "2027-01-01": "1er janvier",
 "2027-03-29": "Lundi de Pâques",
 "2027-05-01": "1er mai",
 "2027-05-06": "Ascension",
 "2027-05-08": "8 mai",
 "2027-05-17": "Lundi de Pentecôte",
 "2027-07-14": "14 juillet",
 "2027-08-15": "Assomption",
 "2027-11-01": "Toussaint",
 "2027-11-11": "11 novembre",
 "2027-12-25": "Jour de Noël"
};
const parisClock=new Intl.DateTimeFormat('sv-SE',{
 timeZone:'Europe/Paris',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'
});
function parisWallTime(t){
 const parts=Object.fromEntries(parisClock.formatToParts(t).map(p=>[p.type,p.value]));
 return parts.year+'-'+parts.month+'-'+parts.day+' '+parts.hour+':'+parts.minute;
}
function plannedStay(date,time,minutes){
 if(!date) return null;
 if(!/^202[67]-\d\d-\d\d$/.test(date) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time) ||
    !Number.isInteger(minutes) || minutes<=0 || minutes>1440) return {error:'Choisis une date de 2026 ou 2027 et une heure d’arrivée.'};
 const local=date+' '+time;
 const utc=Date.parse(date+'T'+time+':00Z');
 const candidates=[utc-3600000,utc-7200000].filter(t=>Number.isFinite(t) && parisWallTime(t)===local);
 if(candidates.length!==1) return {error:'Heure inexistante ou ambiguë en France métropolitaine. Choisis une autre heure.'};
 const start=candidates[0],end=start+minutes*60000;
 const finish=parisWallTime(end);
 const day=finish.slice(0,10);
 if(day>'2027-12-31') return {error:'Fin du séjour hors calendrier 2026–2027.'};
 const holiday=nationalHolidays[date] || nationalHolidays[day];
 const clockChange=finish!==new Date(utc+minutes*60000).toISOString().slice(0,16).replace('T',' ');
 return {start,end,finish,holiday,clockChange};
}

// Local wall clock, same day. No night, weekend package or partial unit inference.
function insideDayBand(arrival,minutes,start,end){
 if(!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(arrival) || !Number.isInteger(minutes) || minutes<=0) return false;
 const [h,m]=arrival.split(':').map(Number);
 return h*60+m>=start*60 && h*60+m+minutes<=end*60;
}

function daytimeEstimate(item,minutes,arrival,now=Date.now()){
 if(!item.id?.startsWith('lpa:') || item.source!=='Lyon Parc Auto / Métropole de Lyon' ||
    item.hours!=='24/7' || item.fee!=='paid' || item.staleAt || item.favoriteStatus ||
    item.tariffState || item.feeConditions || item.maxStay ||
    item.rateConditions!=='Se référer à la grille publiée pour la durée et les horaires.' ||
    !(Date.parse(item.tariffExpiry)>now) || ![30,60,90,120,150,180,240].includes(minutes)) return null;
 const units=(item.officialQuotes || []).filter(q=>q.minutes===15);
 const first='Tarif incrémental avec plafond nocturne de 20h à 9h';
 const tier=units.find(q=>q.conditions===first+' · Par 15 minutes de 0 à 4 heures · Éligibilité · maximum 4 h');
 if(tier){
  if(units.length!==2 || !units.some(q=>q.conditions===first+' · Par 15 minutes de 4 heures 01 à 24 heures · Éligibilité · minimum 4 h, maximum 24 h')) return null;
 }else if(units.length!==1) return null;
 const {price,conditions}=tier || units[0];
 const match=tier ? [null,'20'] : /^Tarif horaire avec plafond nocturne de (19|20)h à 9h · 15 minutes$/.exec(conditions);
 if(!match || !insideDayBand(arrival,minutes,9,Number(match[1])) ||
    !Number.isFinite(price) || price<=0 || Math.round(price*100)/100!==price) return null;
 const count=minutes/15;
 return {count,unit:price,total:Math.round(price*100)*count/100};
}

// A night cap is not a flat fee. Require matching start, end and unit.
function nightEstimate(item,minutes,arrival,stay,now=Date.now()){
 if(!stay || stay.error || stay.holiday || stay.clockChange || stay.start<now ||
    parisWallTime(stay.start).slice(11)!==arrival || stay.end-stay.start!==minutes*60000 ||
    !(Date.parse(item.tariffExpiry)>stay.end)) return null;
 const base=daytimeEstimate(item,minutes,'10:00',now);
 if(!base) return null;
 const caps=item.officialQuotes.filter(q=>q.conditions.includes('Plafond nocturne'));
 if(caps.length!==1) return null;
 const cap=caps[0];
 const unit=item.officialQuotes.find(q=>q.minutes===15 && !q.conditions.includes('minimum 4 h'));
 const prefix=unit.conditions.split(' · ')[0];
 const start=prefix.includes('20h') ? 20 : 19;
 if(cap.conditions!==prefix+' · Plafond nocturne · Horaires '+start+':00:00 – 08:59:59' ||
    cap.minutes!==(33-start)*60 || !Number.isFinite(cap.price) || cap.price<=0) return null;
 if(!insideDayBand(arrival,minutes,0,9) && !insideDayBand(arrival,minutes,start,33)) return null;
 return {...base,cap:cap.price,total:Math.min(base.total,cap.price)};
}

// Reviewed against https://naolib.fr/fr/tarifs/stationnement for the 2026 grid only.
const naolibNightSites=new Map([
 ['1043','Aristide Briand'],['3652','Cathédrale'],['1044','Cité des Congrès'],
 ['677','Commerce'],['284','Decré-Bouffay'],['4320','Feydeau'],['288','Graslin'],
 ['134','Médiathèque'],['1046','Talensac'],['299','Tour Bretagne']
].map(([id,name])=>['naolib:'+id,'Parking '+name]));

function naolibNight(item,minutes,arrival,stay,now=Date.now()){
 if(!stay || stay.error || stay.holiday || stay.clockChange || stay.start<now ||
    item.source!=='Nantes Métropole / Naolib' || !naolibNightSites.has(item.id) ||
    naolibNightSites.get(item.id)!==item.name || item.staleAt || item.favoriteStatus ||
    item.tariffState || item.feeConditions || item.fee!=='paid' ||
    item.tariffExpiry!=='2027-01-01T00:00:00+01:00' || !(stay.end<Date.parse(item.tariffExpiry)) ||
    stay.end-stay.start!==minutes*60000 || parisWallTime(stay.start).slice(11)!==arrival || !parisWallTime(stay.start).startsWith('2026-') ||
    !(insideDayBand(arrival,minutes,19,32) || insideDayBand(arrival,minutes,0,8))) return null;
 const matches=(item.officialQuotes || []).filter(q=>q.minutes===minutes && q.conditions==='Tarif de nuit');
 return matches.length===1 && Number.isFinite(matches[0].price) && matches[0].price>0 && matches[0].price<=3.80 ?
  matches[0] : null;
}

function comparablePrice(item,minutes){

 if(item.feeConditions || item.rateConditions) return null;
 if(item.maxStay){
  const v=normalized(item.maxStay);
  const m=/^(\d+(?:[.,]\d+)?)\s*(min(?:ute)?s?|h|hrs?|hours?|d(?:ays?)?)$/.exec(v);
  if(!['no','unlimited'].includes(v) && (!m || Number(m[1].replace(',','.'))*({m:1,h:60,d:1440}[m[2][0]])<minutes)) return null;
 }
 const price=comparisonPrice(item,minutes);
 return price===0 && item.fee!=='free' ? null : price;
}

function comparisonPrice(item,minutes){
 const quoted = item.prices?.[minutes];
 return Number.isFinite(quoted) && quoted >= 0 ? quoted : null;
}

const streetTagPattern = '^parking:(lane:)?(left|right|both)(:orientation)?$';
const streetAmenityPattern = '^(street_side|lane|on_street)$';

function osmItems(elements,center){
 return elements.flatMap(element=>{
  const tags = element.tags || {};
  if(tags.amenity !== 'parking') return tags.amenity === 'parking_entrance' ? [] : osmStreets(element,center);
  if(!publicAccess(tags)) return [];
  const item = osmParking(element);
  if(new RegExp(streetAmenityPattern).test(tags.parking || '')){
   item.kind = 'street';
   item.name ||= 'Stationnement en rue';
  }else item.name ||= 'Parking';
  return item.coords.every(Number.isFinite) ? [item] : [];
 });
}

const parisParkingDataset = 'stationnement-en-ouvrage';
const parisStreetDataset = 'stationnement-voie-publique-emplacements';
const parisPublicRules = new Map([
 ['payant mixte','paid'],['payant rotatif','paid'],['gratuit','free']
]);

function parisStreet(record,updated){
 const secondary = normalized(record.regpar);
 if(/livraison|reserve|interdit|taxi|handicap|pmr|moto|deux roues|velo|autocar|autopartage|recharge|transport|ambulance|police|marche/.test(secondary)) return null;
 const fee = parisPublicRules.get(normalized(record.regpri));
 const coords = [record.geo_point_2d?.lat,record.geo_point_2d?.lon];
 if(!fee || !coords.every(Number.isFinite)) return null;
 const officialName = sourceValue(record,'nomvoie');
 const streetName = officialName ? [sourceValue(record,'typevoie'),officialName].filter(Boolean).join(' ') : '';
 const displayStreet = streetName.toLocaleLowerCase('fr-FR').replace(/(['’])\s+/g,'$1').replace(/(^|[\s’-])([\p{L}]+)/gu,(word,separator,part)=>
  separator && ['du','de','des','la','le','les','d','l'].includes(part) ? word : separator+part[0].toLocaleUpperCase('fr-FR')+part.slice(1));
 const recordId = sourceValue(record,'id','id_emplacement','identifiant');
 const legacyId = sourceValue(record,'id_old');
 return {
  id:'paris-street:'+(recordId || (legacyId ? 'ancien:'+legacyId : coords.join(','))),recordId,legacyId,kind:'street',coords,fee,
  name:'Stationnement en rue — '+(displayStreet || sourceValue(record,'nom_voie','libelle_voie','voie','regpri') || 'Paris'),
  source:'Paris Data',sourceUrl:'https://opendata.paris.fr/explore/dataset/'+parisStreetDataset+'/',
  updated:sourceValue(record,'mtlast_edit_date_field','date_maj','date_actualisation','date_mise_a_jour','datereleve') || updated
 };
}


if (typeof module !== 'undefined') module.exports = {
 naolibNight, nightEstimate, plannedStay, comparisonFields, comparablePrice, insideDayBand, daytimeEstimate, osmItems, parisParking, parisStreet, normalized, nearestOnLine, publicAccess
};
