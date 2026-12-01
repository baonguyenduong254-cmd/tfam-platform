'use client';

import {useEffect,useRef} from 'react';
import type * as THREE_NS from 'three';
import {
 HERO_CAMERA_PRESETS,
 ORBIT_BOUNDS,
 computeOrbitPosition,
 resolveHeroQuality,
 type HeroCameraPresetId,
} from '../../lib/engine/hero3d-config';
import {seeded,type Quality} from '../../lib/engine/quality';

export type ImperialHero3DProps={
 inspectMode:boolean;
 preset:HeroCameraPresetId;
 qualityOverride?:Quality|'auto';
 onReady?:()=>void;
 onFallback?:()=>void;
};

const WORLD_VERTEX_SHADER=`
varying vec2 vUv;
void main(){
 vUv=uv;
 gl_Position=vec4(position.xy,0.0,1.0);
}
`;

const WORLD_FRAGMENT_SHADER=`
varying vec2 vUv;
uniform float uTime;
uniform vec2 uResolution;
uniform vec3 uCamPos;
uniform vec3 uCamTarget;
uniform float uFov;
uniform float uQuality;
uniform float uInspect;

const vec3 MOON_DIR=normalize(vec3(0.22,0.16,-0.962));
const vec3 MOON_SUN_DIR=normalize(vec3(-0.62,0.38,0.685));

float hash21(vec2 p){
 vec3 p3=fract(vec3(p.xyx)*0.1031);
 p3+=dot(p3,p3.yzx+33.33);
 return fract((p3.x+p3.y)*p3.z);
}

float hash31(vec3 p){
 p=fract(p*0.3183099+0.1);
 p*=17.0;
 return fract(p.x*p.y*p.z*(p.x+p.y+p.z));
}

float noise3(vec3 x){
 vec3 i=floor(x);
 vec3 f=fract(x);
 vec3 u=f*f*(3.0-2.0*f);
 return mix(
  mix(mix(hash31(i+vec3(0.0,0.0,0.0)),hash31(i+vec3(1.0,0.0,0.0)),u.x),
      mix(hash31(i+vec3(0.0,1.0,0.0)),hash31(i+vec3(1.0,1.0,0.0)),u.x),u.y),
  mix(mix(hash31(i+vec3(0.0,0.0,1.0)),hash31(i+vec3(1.0,0.0,1.0)),u.x),
      mix(hash31(i+vec3(0.0,1.0,1.0)),hash31(i+vec3(1.0,1.0,1.0)),u.x),u.y),
  u.z
 );
}

// Inigo Quilez analytical-derivative 2D value noise (value, df/dx, df/dz)
vec3 noised(vec2 x){
 vec2 i=floor(x);
 vec2 f=fract(x);
 vec2 u=f*f*(3.0-2.0*f);
 vec2 du=6.0*f*(1.0-f);

 float a=hash21(i+vec2(0.0,0.0));
 float b=hash21(i+vec2(1.0,0.0));
 float c=hash21(i+vec2(0.0,1.0));
 float d=hash21(i+vec2(1.0,1.0));

 float k0=a;
 float k1=b-a;
 float k2=c-a;
 float k3=a-b-c+d;

 return vec3(
  -1.0+2.0*(k0+k1*u.x+k2*u.y+k3*u.x*u.y),
  2.0*du*(vec2(k1,k2)+k3*u.yx)
 );
}

vec2 rotM(vec2 p){
 return vec2(0.80*p.x-0.60*p.y,0.60*p.x+0.80*p.y);
}

// Eroded IQ alpine terrain (5 octaves for raymarching, 9 octaves at surface hit)
float fbmTerrain(vec2 x,int octaves){
 float a=0.0;
 float b=1.0;
 vec2 d=vec2(0.0);
 vec2 p=x;
 for(int i=0;i<9;i++){
  if(i>=octaves)break;
  vec3 n=noised(p);
  d+=n.yz;
  a+=b*n.x/(1.0+dot(d,d));
  b*=0.5;
  p=rotM(p)*2.03;
 }
 return a;
}

float fjordProfile(vec2 p){
 // Meandering glacial fjord channel opening across center-left while dramatic massifs tower on flanks
 float bend=sin(p.y*0.045+0.4)*3.8+cos(p.y*0.022)*2.6;
 float distCenter=abs(p.x-bend-1.5);
 float channel=smoothstep(2.8,14.5,distCenter);
 // Right-side dramatic cathedral massif + left misty sentinel wall
 float rightMassif=smoothstep(-2.0,18.0,p.x)*smoothstep(-2.0,-26.0,p.y)*1.25;
 float leftKeep=smoothstep(-4.0,-20.0,p.x)*smoothstep(-8.0,-38.0,p.y)*0.82;
 // Clear calm water foreground basin in front of camera
 float camClear=smoothstep(-4.0,-16.0,p.y);
 return (0.42+0.58*channel+rightMassif+leftKeep)*camClear;
}

float terrainM(vec2 p){
 float shape=fjordProfile(p);
 float base=fbmTerrain(p*0.055+vec2(4.2,1.8),5);
 float ridged=1.0-abs(base);
 float h=mix(-2.4,9.8,shape)*(0.45+0.68*ridged)+base*2.8*shape;
 return h-0.65;
}

float terrainH(vec2 p){
 float shape=fjordProfile(p);
 float base=fbmTerrain(p*0.055+vec2(4.2,1.8),9);
 float ridged=1.0-abs(base);
 float h=mix(-2.4,9.8,shape)*(0.45+0.68*ridged)+base*2.8*shape;
 return h-0.65;
}

vec3 calcTerrainNormal(vec3 p,float t){
 float eps=max(0.004,0.0022*t);
 return normalize(vec3(
  terrainH(p.xz-vec2(eps,0.0))-terrainH(p.xz+vec2(eps,0.0)),
  2.0*eps,
  terrainH(p.xz-vec2(0.0,eps))-terrainH(p.xz+vec2(0.0,eps))
 ));
}

float calcSoftShadow(vec3 ro,vec3 rd,float mint,float maxt){
 float res=1.0;
 float t=mint;
 int steps=uQuality>1.5?22:(uQuality>0.5?15:8);
 for(int i=0;i<22;i++){
  if(i>=steps)break;
  vec3 p=ro+rd*t;
  float h=p.y-terrainM(p.xz);
  res=min(res,8.0*h/max(0.001,t));
  if(res<0.01||t>maxt)break;
  t+=clamp(h*0.7,0.35,3.2);
 }
 return clamp(res,0.0,1.0);
}

// Animated multi-octave glacial water wave normal
vec3 waterNormal(vec2 p,float t){
 float eps=0.06;
 float h0=noise3(vec3(p*0.65+vec2(t*0.18,-t*0.24),t*0.12))*0.065
         +noise3(vec3(p*2.1-vec2(t*0.32,t*0.15),t*0.28))*0.022
         +noise3(vec3(p*5.4+vec2(t*0.44,-t*0.38),t*0.42))*0.008;
 float hx=noise3(vec3((p+vec2(eps,0.0))*0.65+vec2(t*0.18,-t*0.24),t*0.12))*0.065
         +noise3(vec3((p+vec2(eps,0.0))*2.1-vec2(t*0.32,t*0.15),t*0.28))*0.022
         +noise3(vec3((p+vec2(eps,0.0))*5.4+vec2(t*0.44,-t*0.38),t*0.42))*0.008;
 float hz=noise3(vec3((p+vec2(0.0,eps))*0.65+vec2(t*0.18,-t*0.24),t*0.12))*0.065
         +noise3(vec3((p+vec2(0.0,eps))*2.1-vec2(t*0.32,t*0.15),t*0.28))*0.022
         +noise3(vec3((p+vec2(0.0,eps))*5.4+vec2(t*0.44,-t*0.38),t*0.42))*0.008;
 return normalize(vec3(h0-hx,eps,h0-hz));
}

// Analytical sky + Rayleigh horizon haze + Aurora Borealis + Ray-Sphere Cratered Moon
vec3 renderSkyAndMoon(vec3 rd,out float moonMask){
 moonMask=0.0;
 float horizon=clamp(rd.y,0.0,1.0);
 float mDot=max(dot(rd,MOON_DIR),0.0);

 // Rayleigh/Mie midnight atmosphere gradient
 vec3 zenithCol=vec3(0.012,0.019,0.046);
 vec3 horizonCol=vec3(0.048,0.082,0.155);
 vec3 sky=mix(horizonCol,zenithCol,pow(horizon,0.52));

 // Lunar atmospheric corona & Mie forward scattering
 sky+=vec3(0.16,0.26,0.44)*pow(mDot,6.0)*0.75;
 sky+=vec3(0.45,0.62,0.88)*pow(mDot,42.0)*0.85;

 // Delicate crimson-frost celestial rift arc framing the moon
 float riftArc=exp(-abs(mDot-0.968)*95.0)*smoothstep(-0.35,0.55,rd.x-0.12);
 sky+=mix(vec3(0.18,0.48,0.82),vec3(0.85,0.14,0.28),smoothstep(0.05,0.35,rd.x-MOON_DIR.x))*riftArc*0.65;

 // Twinkling starfield across upper sky
 if(rd.y>0.01){
  vec3 sGrid=floor(rd*260.0);
  float sHash=hash31(sGrid);
  if(sHash>0.9925){
   vec3 cell=fract(rd*260.0)-0.5;
   float twinkle=0.65+0.35*sin(uTime*1.9+sHash*52.0);
   float star=smoothstep(0.28,0.0,length(cell))*smoothstep(0.01,0.26,rd.y)*twinkle;
   vec3 sCol=mix(vec3(0.75,0.88,1.0),vec3(1.0,0.88,0.72),fract(sHash*43.0));
   sky+=sCol*star*1.45;
  }
 }

 // Vertical Aurora Borealis curtains (teal-silver to imperial violet-crimson)
 if(rd.y>0.02){
  float aU=rd.x*4.2+rd.z*1.6;
  float wave=sin(aU*2.4+uTime*0.22+noise3(vec3(rd.x*2.2,rd.z*2.2,uTime*0.05))*2.6);
  float curtain=smoothstep(0.25,0.96,wave)*exp(-abs(rd.y-0.28)*4.8)*smoothstep(0.02,0.16,rd.y);
  float rays=0.55+0.45*noise3(vec3(rd.x*18.0,rd.y*3.0-uTime*0.18,rd.z*18.0));
  vec3 auroraCol=mix(vec3(0.14,0.68,0.72),vec3(0.62,0.22,0.58),smoothstep(-0.1,0.55,rd.x));
  sky+=auroraCol*curtain*rays*0.42;
 }

 // Exact analytic Ray-Sphere Moon intersection (angular radius ~9.2 deg)
 float sphereR=0.162;
 float b=dot(rd,MOON_DIR);
 if(b>0.0){
  vec3 perp=rd-MOON_DIR*b;
  float dist2=dot(perp,perp);
  if(dist2<sphereR*sphereR){
   moonMask=1.0;
   float zOff=sqrt(max(0.0,sphereR*sphereR-dist2));
   vec3 mNormal=normalize(perp-MOON_DIR*zOff);

   // 3D lunar geological craters, maria basins & micro ridge bump
   float mare=noise3(mNormal*2.8+vec3(1.4,0.7,-2.1));
   float crater1=abs(noise3(mNormal*9.5)-0.5);
   float crater2=noise3(mNormal*22.0);
   float relief=(mare-0.5)*0.28+(crater1-0.25)*0.22+(crater2-0.5)*0.12;
   vec3 perturb=normalize(mNormal+vec3(crater2-0.5,crater1-0.25,mare-0.5)*0.26);

   // True directional sunlight -> glowing ivory moon + dark cratered terminator + soft earthshine
   float nDotL=max(dot(perturb,MOON_SUN_DIR),0.0);
   float limb=smoothstep(0.0,0.35,zOff/sphereR);
   vec3 albedo=mix(vec3(0.46,0.52,0.64),vec3(0.92,0.94,0.99),clamp(0.68-mare*0.48+relief,0.0,1.0));
   vec3 moonCol=albedo*(nDotL*1.38+0.085);
   // Subtle golden-silver celestial fissure glow on right meridian
   float fissure=exp(-abs(mNormal.x-0.08+crater1*0.12)*24.0)*smoothstep(-0.6,0.7,mNormal.y);
   moonCol+=vec3(1.15,0.92,0.55)*fissure*0.32*(0.3+0.7*nDotL);
   // Faint atmospheric rim scatter around moon limb
   float rim=pow(max(0.0,1.0-zOff/sphereR),2.4);
   moonCol+=vec3(0.55,0.76,1.0)*rim*0.35;
   sky=mix(sky,moonCol,smoothstep(0.0,0.04,limb));
  }
 }

 return sky;
}

// Volumetric clouds with Beer-Lambert attenuation & moon silver-lining scattering
vec4 renderVolumetricClouds(vec3 ro,vec3 rd,float dither,float maxDist){
 if(rd.y<0.015)return vec4(0.0);
 float tMin=max(0.0,(6.2-ro.y)/rd.y);
 float tMax=min(maxDist,(14.5-ro.y)/rd.y);
 if(tMax<=tMin)return vec4(0.0);

 int steps=uQuality>1.5?14:(uQuality>0.5?9:5);
 float dt=(tMax-tMin)/float(steps);
 float t=tMin+dt*dither;

 vec3 sumCol=vec3(0.0);
 float trans=1.0;

 for(int i=0;i<14;i++){
  if(i>=steps||trans<0.03)break;
  vec3 p=ro+rd*t;
  float hNorm=clamp((p.y-6.2)/8.3,0.0,1.0);
  float heightEnv=smoothstep(0.0,0.22,hNorm)*smoothstep(1.0,0.35,hNorm);
  vec3 q=p*0.095+vec3(uTime*0.035,0.0,-uTime*0.02);
  float f=0.55*noise3(q)+0.30*noise3(q*2.15)+0.15*noise3(q*4.4);
  float dens=max(0.0,f*heightEnv-0.31)*0.72;

  if(dens>0.005){
   // Light-march single tap toward Moon for glowing silver cloud rims
   float lSample=noise3((p+MOON_DIR*1.8)*0.095+vec3(uTime*0.035,0.0,-uTime*0.02));
   float lightTrans=exp(-max(0.0,lSample-0.28)*2.4);
   float hg=0.35+0.65*pow(max(dot(rd,MOON_DIR),0.0),5.0);
   vec3 cloudLit=mix(vec3(0.06,0.09,0.16),vec3(0.78,0.88,1.08)*hg,lightTrans);
   float stepAlpha=1.0-exp(-dens*dt*0.32);
   sumCol+=trans*cloudLit*stepAlpha;
   trans*=1.0-stepAlpha;
  }
  t+=dt;
 }

 return vec4(sumCol,clamp(1.0-trans,0.0,1.0));
}

vec3 shadeMountain(vec3 p,vec3 rd,float t){
 vec3 N=calcTerrainNormal(p,t);
 float nDotM=max(dot(N,MOON_DIR),0.0);
 float nDotSky=0.5+0.5*N.y;
 float shadow=calcSoftShadow(p+N*0.08,MOON_DIR,0.35,28.0);

 // Multi-scale geological strata & snow noise
 float detail=noise3(p*1.15);
 float micro=noise3(p*4.8);
 float strata=0.5+0.5*sin(p.y*3.2+detail*2.8);

 vec3 obsidian=mix(vec3(0.038,0.044,0.062),vec3(0.095,0.11,0.145),strata*0.65+micro*0.35);
 float snowThreshold=N.y+detail*0.18-smoothstep(1.2,0.0,p.y)*0.22;
 float snowMask=smoothstep(0.46,0.68,snowThreshold)*smoothstep(0.15,0.95,p.y);
 vec3 snowCol=mix(vec3(0.58,0.72,0.88),vec3(0.92,0.96,1.04),micro*0.4+0.6);

 vec3 albedo=mix(obsidian,snowCol,snowMask);

 // Moonlight key + cool sky bounce + subtle Fresnel snow sparkle
 vec3 direct=vec3(0.95,1.04,1.24)*nDotM*shadow*1.45;
 vec3 ambient=vec3(0.10,0.16,0.28)*nDotSky*mix(0.65,1.0,nDotM*0.4+0.6);
 vec3 H=normalize(MOON_DIR-rd);
 float spec=pow(max(dot(N,H),0.0),mix(18.0,64.0,snowMask))*shadow*(0.15+0.65*snowMask);
 vec3 lit=albedo*(direct+ambient)+vec3(0.85,0.94,1.12)*spec;

 // Warm imperial alpine watch-fire beacons perched on the right mountain pass (HDR for UnrealBloom!)
 float flicker=0.88+0.12*sin(uTime*4.6+p.x);
 vec2 b1xz=vec2(6.4,-16.5);
 vec2 b2xz=vec2(9.8,-21.2);
 if(dot(p.xz-b1xz,p.xz-b1xz)<36.0){
  vec3 beaconPos1=vec3(b1xz.x,terrainM(b1xz)+0.16,b1xz.y);
  float dB1=length(p-beaconPos1);
  lit+=vec3(3.2,1.45,0.42)*exp(-dB1*1.45)*flicker;
  lit+=vec3(1.25,0.55,0.16)*albedo*exp(-dB1*0.48)*1.4;
 }
 if(dot(p.xz-b2xz,p.xz-b2xz)<36.0){
  vec3 beaconPos2=vec3(b2xz.x,terrainM(b2xz)+0.16,b2xz.y);
  float dB2=length(p-beaconPos2);
  lit+=vec3(2.8,1.25,0.38)*exp(-dB2*1.35)*(1.05-0.1*sin(uTime*3.9));
  lit+=vec3(1.15,0.50,0.14)*albedo*exp(-dB2*0.45)*1.4;
 }

 // Valley mist + aerial distance fog
 float valleyMist=exp(-max(0.0,p.y)*0.34)*(1.0-exp(-t*0.028));
 float distFog=1.0-exp(-t*0.0155);
 float fogAmt=clamp(max(distFog,valleyMist*0.72),0.0,0.96);
 vec3 fogCol=mix(vec3(0.052,0.082,0.145),vec3(0.16,0.24,0.38),pow(max(dot(rd,MOON_DIR),0.0),4.0));
 return mix(lit,fogCol,fogAmt);
}

void main(){
 vec2 ndc=(gl_FragCoord.xy*2.0-uResolution.xy)/uResolution.y;

 vec3 forward=normalize(uCamTarget-uCamPos);
 vec3 right=normalize(cross(forward,vec3(0.0,1.0,0.0)));
 vec3 up=cross(right,forward);
 float focal=1.0/tan(radians(uFov)*0.5);
 vec3 rd=normalize(forward*focal+right*ndc.x+up*ndc.y);

 float dither=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715))));

 // Analytic water plane intersection at y = 0.0
 float tWater=(uCamPos.y>0.01&&rd.y<-0.001)?(-uCamPos.y/rd.y):-1.0;

 // Terrain raymarching
 float tMax=105.0;
 float t=0.45;
 int maxSteps=uQuality>1.5?88:(uQuality>0.5?64:42);
 bool hitTerrain=false;
 for(int i=0;i<88;i++){
  if(i>=maxSteps||t>tMax)break;
  vec3 p=uCamPos+rd*t;
  float h=terrainM(p.xz);
  float diff=p.y-h;
  if(diff<0.0045*t){
   hitTerrain=true;
   break;
  }
  t+=max(0.08,diff*0.44);
 }

 vec3 col=vec3(0.0);
 float sceneDepth=tMax;

 if(hitTerrain&&(tWater<0.0||t<tWater)){
  sceneDepth=t;
  vec3 hitPos=uCamPos+rd*t;
  col=shadeMountain(hitPos,rd,t);
 }else if(tWater>0.0&&tWater<tMax){
  sceneDepth=tWater;
  vec3 wp=uCamPos+rd*tWater;
  vec3 wN=waterNormal(wp.xz,uTime);
  vec3 refDir=normalize(reflect(rd,wN));
  if(refDir.y<0.01)refDir.y=abs(refDir.y)+0.01;

  // Reflected mountains in mirror fjord water!
  float rt=0.5;
  bool refHit=false;
  int refSteps=uQuality>1.5?24:(uQuality>0.5?16:8);
  for(int j=0;j<24;j++){
   if(j>=refSteps||rt>68.0)break;
   vec3 rp=wp+refDir*rt;
   float rh=terrainM(rp.xz);
   float rdif=rp.y-rh;
   if(rdif<0.012*rt){
    refHit=true;
    break;
   }
   rt+=max(0.25,rdif*0.62);
  }

  float refMoon=0.0;
  vec3 refl=renderSkyAndMoon(refDir,refMoon);
  if(refHit){
   refl=shadeMountain(wp+refDir*rt,refDir,tWater+rt);
  }else{
   vec4 refClouds=renderVolumetricClouds(wp,refDir,dither,75.0);
   refl=mix(refl,refClouds.rgb,refClouds.a*0.85);
  }

  float fresnel=0.04+0.96*pow(clamp(1.0-max(dot(-rd,wN),0.0),0.0,1.0),4.5);
  vec3 deepWater=vec3(0.014,0.028,0.056);
  // Crisp HDR lunar shimmer path across water ripples (triggers UnrealBloom!)
  float glitter=pow(max(dot(refDir,MOON_DIR),0.0),220.0)*2.8+pow(max(dot(refDir,MOON_DIR),0.0),28.0)*0.22;
  vec3 waterCol=mix(deepWater,refl,clamp(fresnel*1.12,0.0,0.98))+vec3(0.95,1.08,1.32)*glitter;

  // Frosted glacial shoreline foam where water meets submerged cliff rock
  float shoreDepth=max(0.0,-terrainM(wp.xz));
  float iceShore=smoothstep(0.55,0.04,shoreDepth)*0.42;
  waterCol=mix(waterCol,vec3(0.45,0.58,0.75),iceShore);

  float waterFog=1.0-exp(-tWater*0.016);
  vec3 fogCol=mix(vec3(0.052,0.082,0.145),vec3(0.16,0.24,0.38),pow(max(dot(rd,MOON_DIR),0.0),4.0));
  col=mix(waterCol,fogCol,clamp(waterFog,0.0,0.95));
 }else{
  float moonMask=0.0;
  col=renderSkyAndMoon(rd,moonMask);
  vec4 clouds=renderVolumetricClouds(uCamPos,rd,dither,95.0);
  // Clouds gracefully weave in front of atmospheric edge & moon limb
  float cloudMix=clouds.a*(1.0-moonMask*0.42);
  col=mix(col,clouds.rgb,cloudMix);
 }

 // Atmospheric height haze for sky-horizon integration + subtle editorial scrim vignette
 float edgeX=vUv.x;
 float leftReadability=mix(mix(0.62,1.0,smoothstep(0.0,0.5,edgeX)),1.0,uInspect);
 float vignette=1.0-0.24*dot(vUv-0.5,vUv-0.5);
 float grain=(hash21(gl_FragCoord.xy+fract(uTime)*100.0)-0.5)*0.018;
 col=col*leftReadability*vignette+grain;

 gl_FragColor=vec4(max(col,vec3(0.0)),1.0);
}
`;

export default function ImperialHero3D({
 inspectMode,
 preset,
 qualityOverride='auto',
 onReady,
 onFallback,
}:ImperialHero3DProps){
 const canvasRef=useRef<HTMLCanvasElement|null>(null);
 const inspectRef=useRef(inspectMode);
 const presetRef=useRef<HeroCameraPresetId>(preset);
 const onReadyRef=useRef(onReady);
 const onFallbackRef=useRef(onFallback);

 inspectRef.current=inspectMode;
 presetRef.current=preset;
 onReadyRef.current=onReady;
 onFallbackRef.current=onFallback;

 const userOrbitRef=useRef({yawOffset:0,pitchOffset:0,radiusOffset:0});

 useEffect(()=>{
  userOrbitRef.current={yawOffset:0,pitchOffset:0,radiusOffset:0};
 },[preset,inspectMode]);

 useEffect(()=>{
  const canvasEl=canvasRef.current;
  if(!canvasEl)return;
  const canvas:HTMLCanvasElement=canvasEl;

  let cancelled=false;
  let rafId=0;
  let resizeObserver:ResizeObserver|null=null;
  let cleanupListeners:(()=>void)|null=null;
  let renderer:THREE_NS.WebGLRenderer|null=null;
  let composer:{render:()=>void;setSize:(w:number,h:number)=>void;setPixelRatio:(dpr:number)=>void;dispose:()=>void}|null=null;
  let renderTarget:THREE_NS.WebGLRenderTarget|null=null;
  let scene:THREE_NS.Scene|null=null;

  async function init(){
   const width=canvas.clientWidth||window.innerWidth||1440;
   const height=canvas.clientHeight||window.innerHeight||900;
   const reducedMotion=
    typeof window.matchMedia==='function'&&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
   const resolved=resolveHeroQuality({
    viewportWidth:width,
    devicePixelRatio:window.devicePixelRatio||1,
    hardwareConcurrency:navigator.hardwareConcurrency,
    reducedMotion,
    override:qualityOverride,
   });

   const [
    THREE,
    {EffectComposer},
    {RenderPass},
    {UnrealBloomPass},
    {OutputPass},
   ]=await Promise.all([
    import('three'),
    import('three/examples/jsm/postprocessing/EffectComposer.js'),
    import('three/examples/jsm/postprocessing/RenderPass.js'),
    import('three/examples/jsm/postprocessing/UnrealBloomPass.js'),
    import('three/examples/jsm/postprocessing/OutputPass.js'),
   ]);
   if(cancelled)return;

   try{
    renderer=new THREE.WebGLRenderer({
     canvas,
     antialias:false,
     alpha:false,
     powerPreference:'high-performance',
    });
   }catch{
    try{
     renderer=new THREE.WebGLRenderer({canvas,antialias:false,alpha:false});
    }catch{
     onFallbackRef.current?.();
     return;
    }
   }

   // Calibrate internal render DPR for real-time raymarch performance + postprocessing
   const renderDpr=
    resolved.tier==='high'
     ?Math.min(resolved.dpr,1.25)
     :resolved.tier==='medium'
      ?Math.min(resolved.dpr,1.0)
      :0.78;

   renderer.setPixelRatio(renderDpr);
   renderer.setSize(width,height,false);
   renderer.outputColorSpace=THREE.SRGBColorSpace;
   renderer.toneMapping=THREE.ACESFilmicToneMapping;
   renderer.toneMappingExposure=1.08;

   scene=new THREE.Scene();
   const startPreset=HERO_CAMERA_PRESETS[presetRef.current];
   const camera=new THREE.PerspectiveCamera(startPreset.fov,width/Math.max(1,height),0.2,260);

   // Full-screen Raymarched Fjord + Volumetric Clouds + Cratered Moon + Mirror Water
   const qualityVal=resolved.tier==='high'?2.0:resolved.tier==='medium'?1.0:0.0;
   const worldMat=new THREE.ShaderMaterial({
    depthWrite:false,
    depthTest:false,
    uniforms:{
     uTime:{value:2.4},
     uResolution:{value:new THREE.Vector2(width*renderDpr,height*renderDpr)},
     uCamPos:{value:new THREE.Vector3()},
     uCamTarget:{value:new THREE.Vector3()},
     uFov:{value:startPreset.fov},
     uQuality:{value:qualityVal},
     uInspect:{value:inspectRef.current?1.0:0.0},
    },
    vertexShader:WORLD_VERTEX_SHADER,
    fragmentShader:WORLD_FRAGMENT_SHADER,
   });
   const worldQuad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),worldMat);
   worldQuad.frustumCulled=false;
   worldQuad.renderOrder=-1;
   scene.add(worldQuad);

   // Depth-synced 3D GPU Blizzard Snow & Golden Ember Overlay
   const pCount=resolved.particles;
   const pPositions=new Float32Array(pCount*3);
   const pPhase=new Float32Array(pCount);
   const pSize=new Float32Array(pCount);
   const pKind=new Float32Array(pCount);
   for(let i=0;i<pCount;i++){
    pPositions[i*3]=(seeded(3000+i*5)-0.45)*34;
    pPositions[i*3+1]=seeded(3000+i*5+1)*18-1;
    pPositions[i*3+2]=(seeded(3000+i*5+2)-0.65)*32-4;
    pPhase[i]=seeded(3000+i*5+3)*Math.PI*2;
    pSize[i]=1.8+seeded(3000+i*5+4)*3.2;
    pKind[i]=seeded(3500+i)<0.86?0:1;
   }

   const particleGeom=new THREE.BufferGeometry();
   particleGeom.setAttribute('position',new THREE.BufferAttribute(pPositions,3));
   particleGeom.setAttribute('aPhase',new THREE.BufferAttribute(pPhase,1));
   particleGeom.setAttribute('aSize',new THREE.BufferAttribute(pSize,1));
   particleGeom.setAttribute('aKind',new THREE.BufferAttribute(pKind,1));

   const particleMat=new THREE.ShaderMaterial({
    transparent:true,
    depthWrite:false,
    depthTest:false,
    blending:THREE.AdditiveBlending,
    uniforms:{
     uTime:{value:2.4},
     uDpr:{value:renderDpr},
    },
    vertexShader:`
     attribute float aPhase;
     attribute float aSize;
     attribute float aKind;
     uniform float uTime;
     uniform float uDpr;
     varying float vKind;
     varying float vAlpha;
     void main(){
      vKind=aKind;
      vec3 pos=position;
      if(aKind<0.5){
       pos.y=mod(pos.y-uTime*(0.72+0.25*sin(aPhase))+10.0,18.0);
       pos.x=mod(pos.x+uTime*0.48+sin(uTime*0.6+aPhase)*1.1+17.0,34.0)-15.0;
       vAlpha=0.42;
      }else{
       pos.y=mod(pos.y+uTime*(0.55+0.2*cos(aPhase))+4.0,16.0);
       pos.x+=sin(uTime*1.3+aPhase)*1.1;
       vAlpha=0.75+0.25*sin(uTime*3.2+aPhase);
      }
      vec4 mv=modelViewMatrix*vec4(pos,1.0);
      gl_PointSize=clamp(aSize*uDpr*(18.0/max(3.5,-mv.z)),1.2,10.0);
      gl_Position=projectionMatrix*mv;
     }
    `,
    fragmentShader:`
     varying float vKind;
     varying float vAlpha;
     void main(){
      float d=length(gl_PointCoord-vec2(0.5))*2.0;
      float disc=pow(smoothstep(1.0,0.0,d),2.0);
      vec3 snowCol=vec3(0.84,0.92,1.0);
      vec3 goldCol=vec3(1.4,0.85,0.42);
      gl_FragColor=vec4(vKind<0.5?snowCol:goldCol,disc*vAlpha);
     }
    `,
   });
   const particles=new THREE.Points(particleGeom,particleMat);
   particles.frustumCulled=false;
   particles.renderOrder=2;
   scene.add(particles);

   // Studio Post-Processing Pipeline (HalfFloat HDR RenderTarget + UnrealBloomPass + OutputPass)
   const rtW=Math.max(1,Math.floor(width*renderDpr));
   const rtH=Math.max(1,Math.floor(height*renderDpr));
   const supportsHalfFloat=renderer.capabilities.isWebGL2;
   renderTarget=new THREE.WebGLRenderTarget(rtW,rtH,{
    type:supportsHalfFloat?THREE.HalfFloatType:THREE.UnsignedByteType,
    format:THREE.RGBAFormat,
   });
   const ec=new EffectComposer(renderer,renderTarget);
   ec.setPixelRatio(renderDpr);
   ec.setSize(width,height);
   ec.addPass(new RenderPass(scene,camera));
   const bloomStrength=resolved.tier==='low'?0.28:0.42;
   const bloomPass=new UnrealBloomPass(new THREE.Vector2(width,height),bloomStrength,0.52,0.78);
   ec.addPass(bloomPass);
   ec.addPass(new OutputPass());
   composer=ec;

   // Interactive Camera Controller
   let pointerNX=0;
   let pointerNY=0;
   let dragging=false;
   let lastPointerX=0;
   let lastPointerY=0;
   let pinchDist=0;
   const activePointers=new Map<number,{x:number;y:number}>();

   const smoothCam={
    yaw:startPreset.yaw,
    pitch:startPreset.pitch,
    radius:width/Math.max(1,height)<0.85?startPreset.mobileRadius:startPreset.radius,
    fov:startPreset.fov,
    tx:(width/Math.max(1,height)<0.85?startPreset.mobileTarget:startPreset.target)[0],
    ty:(width/Math.max(1,height)<0.85?startPreset.mobileTarget:startPreset.target)[1],
    tz:(width/Math.max(1,height)<0.85?startPreset.mobileTarget:startPreset.target)[2],
   };

   const onWindowPointerMove=(e:PointerEvent)=>{
    if(inspectRef.current)return;
    const vw=window.innerWidth||1;
    const vh=window.innerHeight||1;
    pointerNX=(e.clientX/vw)*2-1;
    pointerNY=(e.clientY/vh)*2-1;
   };

   const onCanvasPointerDown=(e:PointerEvent)=>{
    if(!inspectRef.current)return;
    activePointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    try{canvas.setPointerCapture(e.pointerId);}catch{}
    if(activePointers.size===1){
     dragging=true;
     lastPointerX=e.clientX;
     lastPointerY=e.clientY;
    }else if(activePointers.size===2){
     const pts=[...activePointers.values()];
     pinchDist=Math.hypot(pts[0].x-pts[1].x,pts[0].y-pts[1].y);
    }
   };

   const onCanvasPointerMove=(e:PointerEvent)=>{
    if(!inspectRef.current||!activePointers.has(e.pointerId))return;
    activePointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(activePointers.size===2){
     const pts=[...activePointers.values()];
     const nextDist=Math.hypot(pts[0].x-pts[1].x,pts[0].y-pts[1].y);
     if(pinchDist>0){
      const delta=(pinchDist-nextDist)*0.04;
      userOrbitRef.current.radiusOffset=Math.max(
       -8,
       Math.min(18,userOrbitRef.current.radiusOffset+delta),
      );
     }
     pinchDist=nextDist;
     return;
    }
    if(!dragging)return;
    const dx=e.clientX-lastPointerX;
    const dy=e.clientY-lastPointerY;
    lastPointerX=e.clientX;
    lastPointerY=e.clientY;
    userOrbitRef.current.yawOffset=Math.max(
     -1.25,
     Math.min(1.25,userOrbitRef.current.yawOffset-dx*0.0045),
    );
    userOrbitRef.current.pitchOffset=Math.max(
     -0.28,
     Math.min(0.42,userOrbitRef.current.pitchOffset+dy*0.0036),
    );
   };

   const onCanvasPointerUp=(e:PointerEvent)=>{
    activePointers.delete(e.pointerId);
    if(activePointers.size<2)pinchDist=0;
    if(activePointers.size===0)dragging=false;
   };

   const onCanvasWheel=(e:WheelEvent)=>{
    if(!inspectRef.current)return;
    e.preventDefault();
    userOrbitRef.current.radiusOffset=Math.max(
     -8,
     Math.min(18,userOrbitRef.current.radiusOffset+e.deltaY*0.012),
    );
   };

   const onCanvasDblClick=()=>{
    if(!inspectRef.current)return;
    userOrbitRef.current={yawOffset:0,pitchOffset:0,radiusOffset:0};
   };

   const onContextLost=(e:Event)=>{
    e.preventDefault();
    cancelAnimationFrame(rafId);
    onFallbackRef.current?.();
   };

   window.addEventListener('pointermove',onWindowPointerMove,{passive:true});
   canvas.addEventListener('pointerdown',onCanvasPointerDown);
   canvas.addEventListener('pointermove',onCanvasPointerMove);
   canvas.addEventListener('pointerup',onCanvasPointerUp);
   canvas.addEventListener('pointercancel',onCanvasPointerUp);
   canvas.addEventListener('wheel',onCanvasWheel,{passive:false});
   canvas.addEventListener('dblclick',onCanvasDblClick);
   canvas.addEventListener('webglcontextlost',onContextLost);

   const syncSize=()=>{
    if(!renderer||!composer)return;
    const w=canvas.clientWidth||window.innerWidth||1440;
    const h=canvas.clientHeight||window.innerHeight||900;
    renderer.setSize(w,h,false);
    composer.setSize(w,h);
    worldMat.uniforms.uResolution.value.set(w*renderDpr,h*renderDpr);
    camera.aspect=w/Math.max(1,h);
    camera.updateProjectionMatrix();
   };
   if(typeof ResizeObserver==='function'){
    resizeObserver=new ResizeObserver(syncSize);
    resizeObserver.observe(canvas);
   }
   window.addEventListener('resize',syncSize,{passive:true});

   let elapsed=2.4;
   let lastTime=performance.now();
   let signalledReady=false;
   let hidden=document.hidden;

   const onVisibilityChange=()=>{
    hidden=document.hidden;
    if(!hidden&&!cancelled){
     lastTime=performance.now();
     cancelAnimationFrame(rafId);
     rafId=requestAnimationFrame(tick);
    }
   };
   document.addEventListener('visibilitychange',onVisibilityChange);

   cleanupListeners=()=>{
    window.removeEventListener('pointermove',onWindowPointerMove);
    canvas.removeEventListener('pointerdown',onCanvasPointerDown);
    canvas.removeEventListener('pointermove',onCanvasPointerMove);
    canvas.removeEventListener('pointerup',onCanvasPointerUp);
    canvas.removeEventListener('pointercancel',onCanvasPointerUp);
    canvas.removeEventListener('wheel',onCanvasWheel);
    canvas.removeEventListener('dblclick',onCanvasDblClick);
    canvas.removeEventListener('webglcontextlost',onContextLost);
    window.removeEventListener('resize',syncSize);
    document.removeEventListener('visibilitychange',onVisibilityChange);
   };

   const tick=(now:number)=>{
    if(cancelled||hidden||!renderer||!composer||!scene)return;
    const dt=Math.min(0.05,Math.max(0.001,(now-lastTime)/1000));
    lastTime=now;
    const motionFactor=inspectRef.current?1:resolved.motionScale;
    elapsed+=dt*motionFactor;

    const damp=1-Math.exp(-5.4*dt);
    const activePreset=HERO_CAMERA_PRESETS[presetRef.current];
    const isPortrait=camera.aspect<0.85;
    const goalTarget=isPortrait?activePreset.mobileTarget:activePreset.target;
    const goalRadiusBase=isPortrait?activePreset.mobileRadius:activePreset.radius;

    const parallaxYaw=inspectRef.current
     ?userOrbitRef.current.yawOffset
     :(-pointerNX*0.095+Math.sin(elapsed*0.2)*0.02)*motionFactor;
    const parallaxPitch=inspectRef.current
     ?userOrbitRef.current.pitchOffset
     :(pointerNY*0.042+Math.cos(elapsed*0.16)*0.01)*motionFactor;
    const radiusDelta=inspectRef.current?userOrbitRef.current.radiusOffset:0;

    const goalYaw=activePreset.yaw+parallaxYaw;
    const goalPitch=Math.max(
     ORBIT_BOUNDS.minPitch,
     Math.min(ORBIT_BOUNDS.maxPitch,activePreset.pitch+parallaxPitch),
    );
    const goalRadius=Math.max(
     ORBIT_BOUNDS.minRadius,
     Math.min(ORBIT_BOUNDS.maxRadius,goalRadiusBase+radiusDelta),
    );

    smoothCam.yaw+=(goalYaw-smoothCam.yaw)*damp;
    smoothCam.pitch+=(goalPitch-smoothCam.pitch)*damp;
    smoothCam.radius+=(goalRadius-smoothCam.radius)*damp;
    smoothCam.tx+=(goalTarget[0]-smoothCam.tx)*damp;
    smoothCam.ty+=(goalTarget[1]-smoothCam.ty)*damp;
    smoothCam.tz+=(goalTarget[2]-smoothCam.tz)*damp;

    if(Math.abs(camera.fov-activePreset.fov)>0.05){
     camera.fov+=(activePreset.fov-camera.fov)*damp;
     camera.updateProjectionMatrix();
    }

    const [cx,cy,cz]=computeOrbitPosition(
     [smoothCam.tx,smoothCam.ty,smoothCam.tz],
     smoothCam.yaw,
     smoothCam.pitch,
     smoothCam.radius,
    );
    const safeCy=Math.max(0.85,cy);
    camera.position.set(cx,safeCy,cz);
    camera.lookAt(smoothCam.tx,smoothCam.ty,smoothCam.tz);

    worldMat.uniforms.uTime.value=elapsed;
    worldMat.uniforms.uCamPos.value.set(cx,safeCy,cz);
    worldMat.uniforms.uCamTarget.value.set(smoothCam.tx,smoothCam.ty,smoothCam.tz);
    worldMat.uniforms.uFov.value=camera.fov;
    worldMat.uniforms.uInspect.value+=((inspectRef.current?1.0:0.0)-worldMat.uniforms.uInspect.value)*damp;
    particleMat.uniforms.uTime.value=elapsed;

    composer.render();

    if(!signalledReady){
     signalledReady=true;
     onReadyRef.current?.();
    }

    rafId=requestAnimationFrame(tick);
   };

   if(!hidden){
    rafId=requestAnimationFrame(tick);
   }else{
    onReadyRef.current?.();
   }
  }

  init();

  return()=>{
   cancelled=true;
   cancelAnimationFrame(rafId);
   resizeObserver?.disconnect();
   cleanupListeners?.();
   if(scene){
    scene.traverse(obj=>{
     const mesh=obj as THREE_NS.Mesh;
     mesh.geometry?.dispose?.();
     const mats=Array.isArray(mesh.material)?mesh.material:[mesh.material];
     for(const m of mats)m?.dispose?.();
    });
    scene.clear();
   }
   composer?.dispose?.();
   renderTarget?.dispose?.();
   renderer?.dispose();
  };
 },[qualityOverride]);

 return <canvas ref={canvasRef} className="opening-3d-canvas" aria-hidden="true"/>;
}
