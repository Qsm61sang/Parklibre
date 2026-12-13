// Source: Nantes Métropole, ODbL. Standalone adapter, not yet integrated.
export function normalize(r, now = Date.now()) {
 if (!r || typeof r !== 'object' || !((typeof r.grp_identifiant === 'string' && r.grp_identifiant.trim() !== '') || Number.isFinite(r.grp_identifiant))) throw new TypeError('Invalid parking identifier');
 const age = now - Date.parse(r.grp_horodatage);
 const fresh = Number.isFinite(age) && age >= 0 && age <= 900000;
 const n = r.grp_disponible, capacity = r.grp_exploitation;
 const valid = Number.isInteger(n) && Number.isInteger(capacity) && n >= 0 && capacity > 0 && n <= capacity;
 let status = 'unknown';
 if (fresh) {
  if (r.grp_statut === 0 && r.places_disponibles === 'Pas de comptage') status = 'uncounted';
  else if (r.grp_statut === 1) status = 'closed';
  else if (r.grp_statut === 2) status = 'restricted';
  else if (r.grp_statut === 5 && valid) status = n <= Math.max(0, r.grp_complet || 0) ? 'full' : 'available';
 }
 return {id:String(r.grp_identifiant),name:r.grp_nom, status, free:['available','full'].includes(status)?n:null, capacity, updatedAt:r.grp_horodatage, location:r.location, source:'Nantes Métropole',license:'ODbL'};
}
export async function loadNantes(fetcher = fetch) {
 const datasets=['244400404_parkings-publics-nantes-disponibilites','244400404_parcs-relais-nantes-metropole-disponibilites'];
 return Promise.allSettled(datasets.map(async dataset=>{
 const response=await fetcher(`https://data.nantesmetropole.fr/api/explore/v2.1/catalog/datasets/${dataset}/records?limit=100`,{signal:AbortSignal.timeout(10000)});
 if(!response.ok) throw Error(`HTTP ${response.status}`);
 const data=await response.json();
 if(!Array.isArray(data.results)) throw Error('Invalid response');
 return data.results.filter(r => r && typeof r === 'object' && !Array.isArray(r) && ((typeof r.grp_identifiant === 'string' && r.grp_identifiant.trim() !== '') || Number.isFinite(r.grp_identifiant))).map(r=>({...normalize(r),id:`${dataset}:${r.grp_identifiant}`}));
 }));
}
