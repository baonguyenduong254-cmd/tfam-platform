import {qualitySettings,type Quality} from './quality';

export type HeroCameraPresetId='overlook'|'citadel'|'celestial';

export type HeroCameraPreset={
 id:HeroCameraPresetId;
 label:string;
 subtitle:string;
 yaw:number;
 pitch:number;
 radius:number;
 target:[number,number,number];
 mobileTarget:[number,number,number];
 mobileRadius:number;
 fov:number;
};

export const HERO_CAMERA_PRESETS:Record<HeroCameraPresetId,HeroCameraPreset>={
 overlook:{
  id:'overlook',
  label:'Moonfall Overlook',
  subtitle:'Imperial Citadel & Pierced Moon',
  yaw:0.24,
  pitch:0.09,
  radius:29,
  target:[2.6,3.4,-2.5],
  mobileTarget:[4.2,0.9,-2.5],
  mobileRadius:34,
  fov:46,
 },
 citadel:{
  id:'citadel',
  label:'Citadel Spire',
  subtitle:'Bell-Towers & Canyon Waterfalls',
  yaw:-0.42,
  pitch:-0.06,
  radius:18.5,
  target:[4.4,2.1,1.6],
  mobileTarget:[4.4,1.2,1.6],
  mobileRadius:22,
  fov:48,
 },
 celestial:{
  id:'celestial',
  label:'Celestial Rift',
  subtitle:'Astrolabe Rings & Twin Ribbons',
  yaw:0.54,
  pitch:0.28,
  radius:24.5,
  target:[6.2,9.8,-7.5],
  mobileTarget:[6.2,8.4,-7.5],
  mobileRadius:29,
  fov:44,
 },
};

export const HERO_CAMERA_PRESET_ORDER:HeroCameraPresetId[]=['overlook','citadel','celestial'];

export const ORBIT_BOUNDS={
 minPitch:-0.22,
 maxPitch:0.72,
 minRadius:12,
 maxRadius:46,
} as const;

export type HeroQualityOptions={
 viewportWidth:number;
 devicePixelRatio:number;
 hardwareConcurrency?:number;
 reducedMotion?:boolean;
 override?:Quality|'auto';
};

export type ResolvedHeroQuality={
 enabled:boolean;
 tier:Quality;
 dpr:number;
 particles:number;
 shadowMapSize:number;
 allowPostFog:boolean;
};

function clampFinite(value:number,min:number,max:number,fallback:number){
 if(!Number.isFinite(value))return fallback;
 return Math.max(min,Math.min(max,value));
}

export function resolveHeroQuality(opts:HeroQualityOptions):ResolvedHeroQuality{
 const override=opts.override??'auto';
 const reduced=opts.reducedMotion===true;
 if(reduced&&override!=='high'){
  const low=qualitySettings.low;
  return{
   enabled:false,
   tier:'low',
   dpr:low.dpr,
   particles:low.particles,
   shadowMapSize:512,
   allowPostFog:false,
  };
 }

 const width=clampFinite(opts.viewportWidth,320,7680,1440);
 const cores=clampFinite(opts.hardwareConcurrency??8,1,128,8);
 const rawDpr=clampFinite(opts.devicePixelRatio,1,4,1);

 let tier:Quality;
 if(override!=='auto'){
  tier=override;
 }else if(width<=420&&cores<=4){
  tier='low';
 }else if(width<=760||cores<=4){
  tier='medium';
 }else{
  tier='high';
 }

 const spec=qualitySettings[tier];
 const shadowMapSize=tier==='high'?2048:tier==='medium'?1024:512;
 return{
  enabled:true,
  tier,
  dpr:Math.min(rawDpr,spec.dpr),
  particles:spec.particles,
  shadowMapSize,
  allowPostFog:tier!=='low',
 };
}

export function computeOrbitPosition(
 target:readonly [number,number,number],
 yaw:number,
 pitch:number,
 radius:number,
):[number,number,number]{
 const tx=Number.isFinite(target[0])?target[0]:0;
 const ty=Number.isFinite(target[1])?target[1]:0;
 const tz=Number.isFinite(target[2])?target[2]:0;
 const safeYaw=Number.isFinite(yaw)?yaw:0;
 const safePitch=clampFinite(pitch,ORBIT_BOUNDS.minPitch,ORBIT_BOUNDS.maxPitch,0);
 const safeRadius=clampFinite(radius,ORBIT_BOUNDS.minRadius,ORBIT_BOUNDS.maxRadius,28);

 const cosPitch=Math.cos(safePitch);
 const x=tx+safeRadius*cosPitch*Math.sin(safeYaw);
 const y=ty+safeRadius*Math.sin(safePitch);
 const z=tz+safeRadius*cosPitch*Math.cos(safeYaw);
 return [x,y,z];
}
