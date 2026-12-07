import preludeRecords from './prelude-records.json';
import fingerprints from './prelude-field-fingerprints.json';
import exhibitRequirements from './exhibit-revelations.json';
import exhibitLinks from './castilian-exhibit-links.json';
import {publicCastilianDossier} from './castilian-dossiers-sync';
import {castilianGuardRegister} from './castilian-guard-register';
import ngulinhDossiers from './ngulinh-dossiers.json';
import ngulinhExhibits from './ngulinh-exhibits.json';
import murad from './murad-dossier.json';
import muradExhibit from './murad-exhibit.json';
import type {VestigiumRecord} from './vestigium';
type Row=Record<string,any>;
const preludes=new Map(Object.entries(preludeRecords) as [string,Row][]);
const ngulinh=new Map<string,Row>(Object.entries(ngulinhDossiers));
const roman=['I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII','XIII','XIV','XV'];
const publicExhibits=new Set([...Object.values(exhibitLinks).flat(),...ngulinhExhibits,muradExhibit].map(item=>item.id));
const signatures=fingerprints as Record<string,Record<string,string>>;
function hash(s:string){let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return (h>>>0).toString(16);}
/** Fingerprints attest only the exact pre-opening fields audited in dossier v24. */
function isPrelude(row:Row,key:string){return row[key]!==undefined&&signatures[row.id]?.[key]===hash(JSON.stringify(row[key]));}
export function presentCharacter(row:Row,earned:ReadonlySet<string>){
 const arcs=(String(row.canon_arcs||'').match(/\b(?:XV|XIV|XIII|XII|XI|X|IX|VIII|VII|VI|V|IV|III|II|I)\b/g)||[]).map(r=>roman.indexOf(r)+1);
 const last=arcs.length?Math.max(...arcs):null,first=arcs.length?Math.min(...arcs):null;
 const revealed=last!==null&&earned.has('arc-'+last),prelude=preludes.get(row.id);
 const next:Row={...row,presentation_limited:!revealed,presentation_visible:!!prelude||first===1||(first!==null&&earned.has('arc-'+first))};
 const guard=castilianGuardRegister.get(row.id);
 const identityOnly=guard&&!next.presentation_visible;
 if(guard){
  next.presentation_visible=true;
  next.guard_number=guard.number;
  next.castilian_branch='guard';
  if(guard.name){next.name=guard.name;next.name_en=guard.name;}
 }
 // The author supplied Murad's overview, traits and abilities as a public dossier.
 if(row.id===murad.id)return next;
 if(revealed)return next;
 const wraith=ngulinh.get(row.id);
 const publicDossier:Row|undefined=wraith?{
  lore_en:wraith.public_lore_en,lore:wraith.public_lore_vi,
  traits_en:wraith.traits_en,traits:wraith.traits_vi,
  skills_en:[wraith.skills_en[0].split('. ')[0]],skills:[wraith.skills_vi[0].split('. ')[0]],
 }:publicCastilianDossier(row.id);
 if(wraith)next.specialBonds=(Array.isArray(row.specialBonds)?row.specialBonds:[]).filter(bond=>!bond.revealArc).map(({arc7,...bond})=>bond);
 if(publicDossier)next.presentation_visible=true;
 for(const key of ['lore','lore_en','traits','traits_en','skills','skills_en'])if(!isPrelude(row,key))next[key]=prelude?.[key]??publicDossier?.[key]??(key.startsWith('lore')?'This part of the dossier awaits your reading discoveries.':[]);
 if(prelude)next.presentation_prelude=true;
 // These two offices are explicitly dated to the Arc III investiture by migration v31.
 if(row.id==='juliet_spencer'&&!earned.has('arc-3')){next.office_en='';next.guard_number=null;next.role_en='';}
 if(identityOnly||(row.id==='england_ruins_representative'&&!earned.has('arc-3'))){
  next.office_en='';next.role_en='Royal Guard';
 }
 return next;
}
export function canRevealExhibit(id:string,covered:ReadonlySet<string>){
 if(publicExhibits.has(id))return true;
 const required=(exhibitRequirements as Record<string,(string|null)[]>)[id];
 return !!required&&required.every(chapter=>chapter!==null&&covered.has(chapter));
}
export function canInspectExhibit(item:VestigiumRecord,covered:ReadonlySet<string>){return canRevealExhibit(item.id,covered);}
/** Explicit scene-backed relationship requirements; unknown timing remains sealed. */
export function canRevealBond(a:string,b:string,covered:ReadonlySet<string>){
 const pair=[a,b].sort().join(':');
 const chapter=pair==='edward_spencer:juliet_spencer'?'chapter_001':pair==='marco_stones:millennia_stones'?'extra_1_12':null;
 return !!chapter&&covered.has(chapter);
}
