import {mediaExists,mediaHash} from './media-assets.mjs';
import fs from 'node:fs';import crypto from 'node:crypto';
const groups=['mineral','botanical','creature','material','device','armament','phenomenon','entity','complex'];
const artMap=fs.existsSync('content/vestigium/art-map.json')?JSON.parse(fs.readFileSync('content/vestigium/art-map.json','utf8')):{};
const sync=JSON.parse(fs.readFileSync('content/vestigium/castilian-sync.json','utf8'));
const ngulinh=JSON.parse(fs.readFileSync('lib/ngulinh-exhibits.json','utf8'));
const murad=JSON.parse(fs.readFileSync('lib/murad-exhibit.json','utf8'));
const remaining=new Map(Object.entries(sync));
function mergeCanon(item,patch){
 const {renameOnly,artFile,publicDossier,relationshipOnly,primaryId,...data}=patch;
 if(renameOnly){
  return {...Object.fromEntries(Object.entries(item).map(([key,value])=>[key,typeof value==='string'?value.replaceAll('Exilium','Proscriptio'):value])),...data};
 }
 const merged={...item,...data};
 if(!relationshipOnly){
  delete merged.profile_status;
  if(patch.content_revision){
   for(const key of ['epigraph_vi','epigraph_en','relationships','editorial_note_vi','editorial_note_en'])delete merged[key];
  }
 }
 if(relationshipOnly){
  merged.relationships=[...(merged.relationships||[]).filter(link=>link.target_id!==primaryId),{target_id:primaryId,target_category:'armament',relation:'paired',label_vi:'Bộ Song Thệ Lôi Đình',label_en:'The Oathbreaker and Oathbearer set'}];
 }
 if(artFile){
  const asset='/vestigium/art/'+artFile;
  delete merged.thumbnail_asset;
  if(mediaExists(asset)){
   merged.art_asset=asset;
   merged.sync_art_file=asset;
  }else if(item.origin!=='canon'||patch.content_revision){
   delete merged.art_asset;
   merged.sync_art_file=asset;
  }
 }
 return merged;
}
const all=[],ids=new Set(),manifest={version:'',count:0,illustrated:0,canon:0,categories:[]};
fs.mkdirSync('public/vestigium',{recursive:true});
for(const category of groups){const items=JSON.parse(fs.readFileSync('content/vestigium/'+category+'.json','utf8'));const counts=Array(8).fill(0);
 items.push(...[...ngulinh,murad].filter(record=>record.category===category));
 for(let i=0;i<items.length;i++){
  const patch=remaining.get(items[i].id);
  if(!patch)continue;
  if(patch.category!==category)throw Error('Castilian exhibit changed category: '+items[i].id);
  remaining.delete(items[i].id);
  items[i]=mergeCanon(items[i],patch);
 }
 for(const [id,patch] of remaining)if(patch.category===category&&id.startsWith('arm_')){
  items.push(mergeCanon({id,category},patch));remaining.delete(id);
 }
 for(const m of items){if(!/^[a-z0-9_-]+$/.test(m.id)||ids.has(m.id)||m.category!==category||!Number.isInteger(m.rarity)||m.rarity<0||m.rarity>7)throw Error('Invalid/duplicate Vestigium '+m.id);ids.add(m.id);counts[m.rarity]++;
 for(const f of (m.profile_status==='visual'?['name','form','rarity_note']:['name','form','rarity_note','lore','use','limits']))for(const lang of ['vi','en'])if(typeof m[f+'_'+lang]!=='string'||!m[f+'_'+lang].trim()||/placeholder|\bTBD\b/i.test(m[f+'_'+lang]))throw Error('Missing '+m.id+' '+f+'_'+lang);
 if(!['canon','collection'].includes(m.origin)||!Array.isArray(m.sources)||m.origin==='canon'&&!m.sources.length&&!m.canon_register||m.origin==='collection'&&m.sources.length)throw Error('Invalid provenance '+m.id);
 for(const s of m.sources)if(!Number.isInteger(s.volume)||s.volume<1||s.volume>4||!s.chapter||!s.tab_id||!s.anchor)throw Error('Invalid source '+m.id);
 for(const f of ['skills','traits','applications',...(m.category==='complex'?['components']:[])]){if(!Array.isArray(m[f]))throw Error('Invalid properties '+m.id);for(const p of m[f])for(const k of ['name_vi','name_en','description_vi','description_en'])if(!p[k]?.trim())throw Error('Missing '+m.id+' '+k);}
 if(m.skills.length>m.rarity+1)throw Error('Core ability cap '+m.id);
 if(!m.quantity||!['mass-produced','limited','finite','singleton','unknown'].includes(m.quantity.kind))throw Error('Missing abundance '+m.id);
 if(m.quantity.count!==undefined&&(!Number.isInteger(m.quantity.count)||m.quantity.count<1))throw Error('Invalid quantity '+m.id);
 if(m.category==='complex'&&m.components.length<2)throw Error('Complex requires constituent natures '+m.id);
 delete m.artwork;delete m.thumbnail;const artwork=m.sync_art_file?m.art_asset:artMap[m.id]||m.art_asset||'/vestigium/art/'+m.id+'.webp';if(artwork&&mediaExists(artwork)){m.artwork=artwork;const thumb=m.sync_art_file?artwork:m.thumbnail_asset||'/vestigium/thumbs/'+m.id+'.webp';const sharedThumb=artwork.replace('/art/','/thumbs/');m.thumbnail=mediaExists(thumb)?thumb:mediaExists(sharedThumb)?sharedThumb:artwork;manifest.illustrated++;}if(m.origin==='canon')manifest.canon++;
 }
 // Rank follows the individual dossier. Reclassification must not require artificial filler per tier.
 if(!items.length)throw Error('Empty category '+category);
 const out=items.map(({art,editorial_review_kind,sync_art_file,...m})=>({...m,sources:m.sources.map(({volume,chapter})=>({volume,chapter}))}));
 fs.writeFileSync('public/vestigium/'+category+'.json',JSON.stringify(out));all.push(...out);manifest.categories.push({id:category,url:'/vestigium/'+category+'.json',count:items.length,tiers:counts});
}
if(remaining.size)throw Error('Unmatched Castilian exhibits: '+[...remaining.keys()].join(', '));
const guard=all.filter(m=>m.royal_guard);fs.writeFileSync('public/vestigium/royal-guard.json',JSON.stringify(guard));manifest.categories.push({id:'royal-guard',url:'/vestigium/royal-guard.json',count:guard.length,tiers:Array.from({length:8},(_,r)=>guard.filter(m=>m.rarity===r).length)});
for(const m of all)for(const link of m.relationships||[]){const target=all.find(r=>r.id===link.target_id);if(!target||target.category!==link.target_category||!link.label_vi?.trim()||!link.label_en?.trim())throw Error('Invalid relationship '+m.id+' '+link.target_id);}
manifest.count=all.length;const artworkHashes=[...new Set(all.flatMap(m=>[m.artwork,m.thumbnail]).filter(Boolean))].sort().map(p=>mediaHash(p));manifest.version=crypto.createHash('sha256').update(JSON.stringify(all)+artworkHashes.join('')).digest('hex').slice(0,16);fs.writeFileSync('public/vestigium/manifest.json',JSON.stringify(manifest,null,2)+'\n');console.log(JSON.stringify(manifest));
