type NamedRecord={id:string;recordType:string;name?:string;name_en?:string;name_vi?:string;aliases?:unknown};
/** Fold diacritics and punctuation into token boundaries, preserving multiword names. */
export function normalizeEntityName(value:string){return value.normalize('NFKD').replace(/\p{M}/gu,'').replace(/đ/gi,'d').toLocaleLowerCase('en').replace(/[^\p{L}\p{N}]+/gu,' ').trim();}
export function chapterMentions<T extends NamedRecord>(records:T[],text:string):T[]{
 const haystack=' '+normalizeEntityName(text)+' ';
 const aliases=new Map<string,Set<string>>();
 const names=records.map(row=>{
  const full=[row.name_en,row.name_vi,row.name,...(Array.isArray(row.aliases)?row.aliases:[])].filter((s):s is string=>typeof s==='string').map(normalizeEntityName).filter(s=>s.length>=3);
  const candidates=new Set(full);
  // First names are eligible only for uniquely named characters, not factions or surnames.
  if(row.recordType==='character')for(const name of full){const first=name.split(' ')[0];if(first.length>=3)candidates.add(first);}
  for(const name of candidates){const identities=aliases.get(name)||new Set<string>();identities.add(row.recordType+':'+row.id);aliases.set(name,identities);}
  return {row,candidates};
 });
 return names.map(({row,candidates})=>({row,at:Math.min(...Array.from(candidates).filter(a=>aliases.get(a)?.size===1).map(a=>{const i=haystack.indexOf(' '+a+' ');return i<0?Infinity:i;}))})).filter(x=>Number.isFinite(x.at)).sort((a,b)=>a.at-b.at).map(x=>x.row);
}
