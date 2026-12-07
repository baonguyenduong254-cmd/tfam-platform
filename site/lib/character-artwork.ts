import cutouts from './character-cutouts.json';
type PortraitRecord=Readonly<Record<string,any>>;
const derivatives=cutouts as Record<string,{source:string;full:string;thumbnail:string;stageOnly?:boolean;rosterFullBleed?:boolean}>;
function sourcePath(value:string){try{return /^https?:/.test(value)?new URL(value).pathname:value.split(/[?#]/)[0];}catch{return value;}}
/** Preserve a later author's custom portrait instead of forcing an obsolete derivative. */
export function characterCutout(character:PortraitRecord,thumbnail=false,stage=false){
 const record=derivatives[character.id];
 return record&&(!record.stageOnly||stage)&&typeof character.portrait_asset==='string'&&sourcePath(character.portrait_asset)===record.source?(thumbnail?record.thumbnail:record.full):undefined;
}
export function characterArtwork(character:PortraitRecord,thumbnail=false){return characterCutout(character,thumbnail)||(thumbnail?character.portrait_thumbnail||character.portrait_asset:character.portrait_asset);}
/** Full-bleed framing belongs to the approved portrait, not any future replacement artwork. */
export function hasFullBleedRosterPortrait(character:PortraitRecord, artwork?:string){
 const record=derivatives[character.id];
 const source=artwork||character.portrait_asset;
 return !!record?.rosterFullBleed&&typeof source==='string'&&sourcePath(source)===record.source;
}
