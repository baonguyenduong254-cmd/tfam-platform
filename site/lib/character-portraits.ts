import retiredPortraits from './retired-portraits.json';
import profiles from './castilian-profiles-20261028.json';
import expansion from './castilian-expansion-20261029.json';
import lokoh from './castilian-lokoh-20261029.json';
import {withCastilianPresentation} from './castilian-presentation';
import {withHorizonPresentation} from './horizon-presentation';
import {castilianPortraitPath} from './castilian-dossier-art';
import {restoreMissingGuardEntries} from './castilian-guard-register';
const retired=new Set<string>(retiredPortraits);
const anime=new Map<string,Record<string,any>>([...profiles,...expansion,lokoh].map(p=>[p.id,p]));
function isRetired(value:unknown){if(typeof value!=='string')return false;let path=value.split(/[?#]/)[0];try{if(/^https?:/.test(path)){const u=new URL(path);if(u.hostname==='pub-a2e7030237c14362985465386fcae671.r2.dev')path=u.pathname.replace(/^\/images\/portraits\//,'/portraits/');else path=u.pathname;}}catch{}return retired.has(path.startsWith('/')?path:'/'+path);}
const removedRosterCharacters = new Set(['franco','dante_stones','remi_spencer','jose','dame_elizabeth']);
export function isRemovedRosterCharacter(id:string){return removedRosterCharacters.has(id);}

/** Retire only the exact 72 oil portraits; keep custom images and authored anime. */
export function withCharacterPortraits<T extends {characters?:Array<Record<string,any>>;factions?:Array<Record<string,any>>}>(data:T):T{
 const prepared=withHorizonPresentation(withCastilianPresentation(data));
 return {...prepared,characters:prepared.characters&&restoreMissingGuardEntries(prepared.characters).filter(character=>!isRemovedRosterCharacter(character.id)&&(character.faction_id==='castilian_empire'||character.affiliations?.includes('castilian_empire'))).map(character=>{
  const next={...character};if(isRetired(next.portrait_asset))next.portrait_asset=null;
  if(isRetired(next.portrait_thumbnail))next.portrait_thumbnail=null;
  const bundled=anime.get(character.id);
  if(!next.portrait_asset&&bundled?.portrait_asset){next.portrait_asset=bundled.portrait_asset;next.portrait_thumbnail=bundled.portrait_thumbnail;}
  if(character.id==='martinez'){
   const legacy='/portraits/castilian-dossiers-v1/martinez-portrait.webp';
   const approved=castilianPortraitPath(character.id);
   if(next.portrait_asset===legacy)next.portrait_asset=approved;
   if(next.portrait_thumbnail===legacy)next.portrait_thumbnail=approved;
  }
  return next;
 })};
}
