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
  subtitle:'Frozen Fjord & Shattered Moon',
  yaw:0.18,
  pitch:0.14,
  radius:18.5,
  target:[2.2,2.4,-10.0],
  mobileTarget:[1.8,1.4,-10.0],
  mobileRadius:21.0,
  fov:48,
 },
 citadel:{
  id:'citadel',
  label:'Glacial Fjord',
  subtitle:'Icy Reflections & Ridge Beacons',
  yaw:-0.12,
  pitch:0.03,
  radius:14.0,
  target:[3.6,1.5,-14.0],
  mobileTarget:[3.0,1.2,-14.0],
  mobileRadius:16.5,
  fov:50,
 },
 celestial:{
  id:'celestial',
  label:'Celestial Rift',
  subtitle:'Volumetric Clouds & Lunar Aurora',
  yaw:-0.16,
  pitch:-0.10,
  radius:16.0,
  target:[4.0,6.2,-14.0],
  mobileTarget:[3.4,5.6,-14.0],
  mobileRadius:19.0,
  fov:46,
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
 motionScale:number;
};

function clampFinite(value:number,min:number,max:number,fallback:number){
 if(!Number.isFinite(value))return fallback;
 return Math.max(min,Math.min(max,value));
}

export function resolveHeroQuality(opts:HeroQualityOptions):ResolvedHeroQuality{
 const override=opts.override??'auto';
 const reduced=opts.reducedMotion===true;
 const width=clampFinite(opts.viewportWidth,320,7680,1440);
 const cores=clampFinite(opts.hardwareConcurrency??8,1,128,8);
 const rawDpr=clampFinite(opts.devicePixelRatio,1,4,1);

 let tier:Quality;
 if(override!=='auto'){
  tier=override;
 }else if(width<=420&&cores<=4){
  tier='low';
 }else if(width<=760||cores<=4||reduced){
  tier='medium';
 }else{
  tier='high';
 }

 const spec=qualitySettings[tier];
 const shadowMapSize=tier==='high'?2048:tier==='medium'?1024:512;
 const motionScale=reduced&&override!=='high'?0:1;
 return{
  enabled:true,
  tier,
  dpr:Math.min(rawDpr,spec.dpr),
  particles:spec.particles,
  shadowMapSize,
  allowPostFog:tier!=='low',
  motionScale,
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
