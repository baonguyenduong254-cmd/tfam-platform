import type {RatingAxisKey,RatingBreakdown,RatingGrade} from './character-rating';

export type ArchetypeEmblemKind='crown'|'guard'|'vestigium'|'seal';
export type ArchetypeCourtGroup='crown'|'guard'|'official';

export type GradeMaterialTheme={
 from:string;
 mid:string;
 to:string;
 ring:string;
 glow:string;
 coreTint:string;
 filterHue:string;
 tierClass:string;
};

export type PillarAccentTheme={
 from:string;
 to:string;
 glow:string;
 tint:string;
 rgb:[number,number,number];
};

export type ArchetypePlateTheme={
 grade:GradeMaterialTheme;
 primaryAxis:RatingAxisKey;
 secondaryAxis:RatingAxisKey;
 primary:PillarAccentTheme;
 secondary:PillarAccentTheme;
 emblemKind:ArchetypeEmblemKind;
 emblemAsset:string;
 medallionFrameAsset:string;
 backdropPath:string;
};

const EMBLEM_ASSET_BY_KIND:Record<ArchetypeEmblemKind,string>={
 crown:'/art/emblems/crown-medallion.webp',
 guard:'/art/emblems/guard-crest.webp',
 vestigium:'/art/emblems/vestigium-seal.webp',
 seal:'/art/emblems/imperial-seal.webp',
};

export const ARCHETYPE_PILLAR_PALETTE:Record<RatingAxisKey,PillarAccentTheme>={
 martial:{
  from:'#ff828e',
  to:'#cf274d',
  glow:'rgba(255, 92, 118, 0.56)',
  tint:'rgba(220, 48, 84, 0.22)',
  rgb:[255,112,134],
 },
 vestigium:{
  from:'#e3a8ff',
  to:'#8947ff',
  glow:'rgba(186, 116, 255, 0.58)',
  tint:'rgba(156, 76, 255, 0.22)',
  rgb:[198,136,255],
 },
 tactics:{
  from:'#8be8ff',
  to:'#2c87e6',
  glow:'rgba(98, 210, 255, 0.54)',
  tint:'rgba(56, 168, 240, 0.20)',
  rgb:[126,220,255],
 },
 statecraft:{
  from:'#ffe8a3',
  to:'#ce8e32',
  glow:'rgba(246, 200, 108, 0.54)',
  tint:'rgba(226, 168, 68, 0.20)',
  rgb:[246,204,116],
 },
 presence:{
  from:'#ffa8d0',
  to:'#c83372',
  glow:'rgba(255, 132, 186, 0.54)',
  tint:'rgba(218, 64, 128, 0.22)',
  rgb:[255,152,196],
 },
 resolve:{
  from:'#8bf7d2',
  to:'#249a79',
  glow:'rgba(104, 232, 184, 0.50)',
  tint:'rgba(52, 184, 144, 0.20)',
  rgb:[120,236,194],
 },
};

/**
 * Maps each overall character grade onto a distinct metallic + crystalline palette
 * for the forged octagonal crest and embossed typography.
 */
export function resolveGradeMaterial(grade:RatingGrade):GradeMaterialTheme{
 switch(grade){
  case 'EX':
   return {
    from:'#fff8dd',
    mid:'#f4cb7a',
    to:'#d99aff',
    ring:'#f5d8ff',
    glow:'rgba(226, 168, 255, 0.68)',
    coreTint:'rgba(168, 92, 255, 0.34)',
    filterHue:'brightness(1.12) saturate(1.18) drop-shadow(0 0 12px rgba(226,168,255,0.48))',
    tierClass:'is-tier-ex',
   };
  case 'S+':
   return {
    from:'#fff4cb',
    mid:'#f4b66c',
    to:'#ff7a92',
    ring:'#ffd9a6',
    glow:'rgba(255, 132, 124, 0.60)',
    coreTint:'rgba(235, 92, 118, 0.32)',
    filterHue:'brightness(1.08) saturate(1.14) drop-shadow(0 0 10px rgba(255,148,132,0.42))',
    tierClass:'is-tier-s-plus',
   };
  case 'S':
   return {
    from:'#fff2c4',
    mid:'#ebbf68',
    to:'#c5892a',
    ring:'#f4d28e',
    glow:'rgba(240, 194, 104, 0.56)',
    coreTint:'rgba(212, 158, 62, 0.28)',
    filterHue:'brightness(1.05) saturate(1.08) drop-shadow(0 0 10px rgba(240,194,104,0.38))',
    tierClass:'is-tier-s',
   };
  case 'A+':
   return {
    from:'#eefbff',
    mid:'#94dcfb',
    to:'#4a9de0',
    ring:'#b4e7ff',
    glow:'rgba(124, 208, 255, 0.50)',
    coreTint:'rgba(82, 176, 232, 0.26)',
    filterHue:'hue-rotate(12deg) saturate(0.88) brightness(1.04) drop-shadow(0 0 8px rgba(124,208,255,0.34))',
    tierClass:'is-tier-a-plus',
   };
  case 'A':
   return {
    from:'#e6fff6',
    mid:'#8ee0c5',
    to:'#3a9f84',
    ring:'#a6ebd3',
    glow:'rgba(104, 224, 184, 0.44)',
    coreTint:'rgba(60, 176, 146, 0.24)',
    filterHue:'saturate(0.92) brightness(1.0) drop-shadow(0 0 8px rgba(104,224,184,0.28))',
    tierClass:'is-tier-a',
   };
  default:
   return {
    from:'#f6ebd8',
    mid:'#c8b4cf',
    to:'#8a769c',
    ring:'#cfc0db',
    glow:'rgba(196, 174, 214, 0.36)',
    coreTint:'rgba(148, 126, 172, 0.20)',
    filterHue:'saturate(0.82) brightness(0.96)',
    tierClass:'is-tier-court',
   };
 }
}

/**
 * Resolves bespoke PBR plate textures, dual-axis particle accents, and heraldic seal
 * routing for any character's 6-pillar rating and court office group.
 */
export function resolveArchetypeTheme(
 rating:RatingBreakdown,
 group:ArchetypeCourtGroup='official',
):ArchetypePlateTheme{
 const primaryAxis=rating.topAxes[0];
 const secondaryAxis=rating.topAxes[1];

 let emblemKind:ArchetypeEmblemKind='seal';
 if(group==='crown'){
  emblemKind='crown';
 }else if(primaryAxis==='vestigium'){
  emblemKind='vestigium';
 }else if(group==='guard'||primaryAxis==='martial'||primaryAxis==='resolve'){
  emblemKind='guard';
 }

 return {
  grade:resolveGradeMaterial(rating.overallGrade),
  primaryAxis,
  secondaryAxis,
  primary:ARCHETYPE_PILLAR_PALETTE[primaryAxis],
  secondary:ARCHETYPE_PILLAR_PALETTE[secondaryAxis],
  emblemKind,
  emblemAsset:EMBLEM_ASSET_BY_KIND[emblemKind],
  medallionFrameAsset:'/art/emblems/grade-crest-frame.webp',
  backdropPath:`/art/archetypes/plate-${primaryAxis}.webp`,
 };
}
