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

type ThreeLib=typeof THREE_NS;

export type ImperialHero3DProps={
 inspectMode:boolean;
 preset:HeroCameraPresetId;
 qualityOverride?:Quality|'auto';
 onReady?:()=>void;
 onFallback?:()=>void;
};

function gaussianZone(u:number,v:number,cu:number,cv:number,ru:number,rv:number){
 const du=(u-cu)/ru;
 const dv=(v-cv)/rv;
 return Math.exp(-(du*du+dv*dv));
}

/** Synthesize a pixel-aligned, multi-zone smooth anatomical & atmospheric 3D depth map directly from the key art. */
function buildDepthAndMistMaps(THREE:ThreeLib,img:HTMLImageElement){
 const w=512;
 const h=288;
 const srcCanvas=document.createElement('canvas');
 srcCanvas.width=w;
 srcCanvas.height=h;
 const sctx=srcCanvas.getContext('2d');

 const rawDepth=new Float32Array(w*h);
 if(sctx){
  sctx.drawImage(img,0,0,w,h);
  const px=sctx.getImageData(0,0,w,h).data;

  for(let y=0;y<h;y++){
   const v=y/(h-1); // top=0, bottom=1
   for(let x=0;x<w;x++){
    const u=x/(w-1); // left=0, right=1
    const idx=y*w+x;
    const p=idx*4;
    const r=px[p]/255;
    const g=px[p+1]/255;
    const b=px[p+2]/255;
    const luma=0.299*r+0.587*g+0.114*b;

    // 1. Base macro anatomical depth planes matching moonfall-duel-209-6688.jpg
    let z=0.14; // far night storm & starry sky

    // Pierced Giant Moon & Crescent Companion locked in deep celestial background
    const moonMask=gaussianZone(u,v,0.77,0.20,0.16,0.24);
    const crescentMask=gaussianZone(u,v,0.94,0.10,0.06,0.09);
    const celestialBg=Math.min(1,moonMask+crescentMask);

    // Upper-Center Silver-Frost Character + flowing cloak/hair
    const frostZone=gaussianZone(u,v,0.52,0.22,0.22,0.26);
    // Boost character silhouette pixels over dark midnight sky gaps
    const frostPresence=Math.min(1,Math.max(0,(luma-0.12)*1.6+0.25));
    const frostDepth=0.76*frostZone*(1-celestialBg*0.55)*frostPresence;

    // Cliffside Imperial Citadel + Bell-Towers + Aqueducts + Waterfalls (Midground)
    const citadelZone=gaussianZone(u,v,0.48,0.68,0.26,0.20);
    const bridgeRightZone=gaussianZone(u,v,0.72,0.76,0.22,0.16);
    const citadelDepth=Math.max(citadelZone,bridgeRightZone*0.92)*0.56;

    // Foreground cliff rock ledge along bottom margin
    const ledgeFactor=Math.max(0,Math.min(1,(v-0.68)/0.32))*Math.max(0.25,Math.min(1,(u-0.18)/0.5));
    const ledgeDepth=ledgeFactor*0.86;

    // Lower-Right Crimson-Eyed Character + crimson ribbons (Foreground Sovereign)
    const crimsonZone=gaussianZone(u,v,0.84,0.52,0.19,0.26);
    const crimsonAura=Math.max(0,r-g*1.35)*1.4;
    const crimsonDepth=0.96*Math.min(1,crimsonZone+crimsonAura*0.45);

    // Silver-Frost diagonal lightning veil connecting left cloak to clash core
    const slashDist=Math.abs((v-0.08)-(u-0.18)*0.95);
    const frostSlash=Math.exp(-slashDist*slashDist*280)*gaussianZone(u,v,0.48,0.36,0.28,0.24);

    z=Math.max(z,citadelDepth,frostDepth,ledgeDepth,crimsonDepth,frostSlash*0.84);

    // Subtle micro-relief from local luminance contrast (never inside Moon disk)
    z+=(luma-0.35)*0.07*(1-celestialBg);
    z=Math.max(0.05,Math.min(0.98,z*(1-celestialBg*0.72)+0.06*celestialBg));
    rawDepth[idx]=z;
   }
  }
 }else{
  rawDepth.fill(0.5);
 }

 // 2-Pass Separable Box Blur (radius 6) -> silky smooth silhouette transitions & zero face shearing
 const blurTmp=new Float32Array(w*h);
 const blurOut=new Float32Array(w*h);
 const rad=6;
 for(let pass=0;pass<2;pass++){
  const src=pass===0?rawDepth:blurOut;
  for(let y=0;y<h;y++){
   let sum=0;
   const rowOff=y*w;
   for(let k=-rad;k<=rad;k++){
    sum+=src[rowOff+Math.max(0,Math.min(w-1,k))];
   }
   for(let x=0;x<w;x++){
    blurTmp[rowOff+x]=sum/(rad*2+1);
    const removeIdx=Math.max(0,x-rad);
    const addIdx=Math.min(w-1,x+rad+1);
    sum+=src[rowOff+addIdx]-src[rowOff+removeIdx];
   }
  }
  for(let x=0;x<w;x++){
   let sum=0;
   for(let k=-rad;k<=rad;k++){
    sum+=blurTmp[Math.max(0,Math.min(h-1,k))*w+x];
   }
   for(let y=0;y<h;y++){
    blurOut[y*w+x]=sum/(rad*2+1);
    const removeIdx=Math.max(0,y-rad);
    const addIdx=Math.min(h-1,y+rad+1);
    sum+=blurTmp[addIdx*w+x]-blurTmp[removeIdx*w+x];
   }
  }
 }

 const depthCanvas=document.createElement('canvas');
 depthCanvas.width=w;
 depthCanvas.height=h;
 const dctx=depthCanvas.getContext('2d');
 if(dctx){
  const outImg=dctx.createImageData(w,h);
  for(let i=0;i<w*h;i++){
   const byte=Math.max(0,Math.min(255,Math.round(blurOut[i]*255)));
   const p=i*4;
   outImg.data[p]=byte;
   outImg.data[p+1]=byte;
   outImg.data[p+2]=byte;
   outImg.data[p+3]=255;
  }
  dctx.putImageData(outImg,0,0);
 }

 const depthTex=new THREE.CanvasTexture(depthCanvas);
 depthTex.minFilter=THREE.LinearFilter;
 depthTex.magFilter=THREE.LinearFilter;
 depthTex.wrapS=THREE.ClampToEdgeWrapping;
 depthTex.wrapT=THREE.ClampToEdgeWrapping;
 depthTex.colorSpace=THREE.NoColorSpace;
 depthTex.needsUpdate=true;

 // Procedural Canyon Mist Texture (256x256 fBm alpha puff)
 const mistCanvas=document.createElement('canvas');
 mistCanvas.width=256;
 mistCanvas.height=256;
 const mctx=mistCanvas.getContext('2d');
 if(mctx){
  const mImg=mctx.createImageData(256,256);
  for(let y=0;y<256;y++){
   for(let x=0;x<256;x++){
    const nx=(x/255)*2-1;
    const ny=(y/255)*2-1;
    const radial=Math.max(0,1-Math.hypot(nx,ny));
    const n=0.55+0.45*Math.sin(x*0.045)*Math.cos(y*0.045+seeded(x+y*257)*0.4);
    const a=Math.pow(radial,1.75)*n;
    const p=(y*256+x)*4;
    mImg.data[p]=224;
    mImg.data[p+1]=236;
    mImg.data[p+2]=255;
    mImg.data[p+3]=Math.max(0,Math.min(255,Math.round(a*255)));
   }
  }
  mctx.putImageData(mImg,0,0);
 }
 const mistTex=new THREE.CanvasTexture(mistCanvas);
 mistTex.colorSpace=THREE.SRGBColorSpace;
 mistTex.needsUpdate=true;

 return {depthTex,mistTex};
}

const RELIEF_VERTEX_SHADER=`
uniform sampler2D uDepthMap;
uniform float uReliefScale;
varying vec2 vUv;
varying float vDepth;
varying vec3 vViewLocal;

void main(){
 vUv=uv;
 float d=texture2D(uDepthMap,uv).r;
 vDepth=d;

 vec3 pos=position;
 // Curve outer horizon slightly concave + extrude anatomical depth relief toward camera
 float edgeCurve=pow(abs(uv.x-0.5)*2.0,2.0)*0.45;
 pos.z+=(d-0.36)*uReliefScale-edgeCurve;

 vec4 mvPos=modelViewMatrix*vec4(pos,1.0);
 vViewLocal=normalize(cameraPosition-pos);
 gl_Position=projectionMatrix*mvPos;
}
`;

const RELIEF_FRAGMENT_SHADER=`
uniform sampler2D uArtMap;
uniform sampler2D uDepthMap;
uniform float uTime;
uniform float uPomScale;
uniform vec2 uPointer;
uniform float uInspect;

varying vec2 vUv;
varying float vDepth;
varying vec3 vViewLocal;

float faceProtect(vec2 uv,vec2 center,vec2 radius){
 vec2 d=(uv-center)/radius;
 return 1.0-smoothstep(0.55,1.25,length(d));
}

void main(){
 // 1. Face-Protection Masks (GL UV: y=1.0 is top of artwork)
 //    Upper-center Frost sovereign face: ~(0.57, 0.81)
 //    Lower-right Crimson sovereign face: ~(0.82, 0.54)
 float protect1=faceProtect(vUv,vec2(0.57,0.81),vec2(0.11,0.16));
 float protect2=faceProtect(vUv,vec2(0.82,0.54),vec2(0.11,0.16));
 float faceSafe=clamp(max(protect1,protect2),0.0,1.0);

 // 2. Steep Parallax Occlusion Mapping (12-step linear + 3-step binary search)
 vec3 V=normalize(vViewLocal);
 vec2 pDir=V.xy/max(0.45,abs(V.z));
 // Reduce POM shift gently on delicate eyes/glasses so faces remain 100% tack-sharp
 vec2 deltaUv=pDir*(uPomScale*(1.0-faceSafe*0.62))/12.0;

 vec2 curUv=vUv;
 float curLayer=1.0;
 float layerStep=1.0/12.0;
 float curDepth=texture2D(uDepthMap,clamp(curUv,0.002,0.998)).r;

 for(int i=0;i<12;i++){
  if(curDepth>=curLayer)break;
  curUv-=deltaUv;
  curDepth=texture2D(uDepthMap,clamp(curUv,0.002,0.998)).r;
  curLayer-=layerStep;
 }

 // Binary refinement
 vec2 stepUv=deltaUv*0.5;
 float stepL=layerStep*0.5;
 for(int j=0;j<3;j++){
  curDepth=texture2D(uDepthMap,clamp(curUv,0.002,0.998)).r;
  if(curDepth<curLayer){
   curUv-=stepUv;
   curLayer-=stepL;
  }else{
   curUv+=stepUv;
   curLayer+=stepL;
  }
  stepUv*=0.5;
  stepL*=0.5;
 }

 // 3. Subtle Hair & Crimson Ribbon Wind Micro-Motion (strictly zeroed over both faces!)
 float hairZone=smoothstep(0.42,0.88,vDepth)*(1.0-faceSafe);
 float windWave=sin(curUv.x*16.0-uTime*2.1+curUv.y*11.0)*0.0018
               +cos(curUv.y*19.0+uTime*1.6)*0.0012;
 vec2 sampleUv=clamp(curUv+vec2(windWave,windWave*0.5)*hairZone,0.0015,0.9985);

 vec3 art=texture2D(uArtMap,sampleUv).rgb;
 float dCenter=texture2D(uDepthMap,sampleUv).r;

 // 4. Dynamic 3D Depth-Normal Rim Lighting & Specular Sheen
 float eps=0.004;
 float dR=texture2D(uDepthMap,clamp(sampleUv+vec2(eps,0.0),0.002,0.998)).r;
 float dU=texture2D(uDepthMap,clamp(sampleUv+vec2(0.0,eps),0.002,0.998)).r;
 vec3 N=normalize(vec3((dCenter-dR)*4.5,(dCenter-dU)*4.5,1.0));

 vec3 lightDir=normalize(vec3(0.32+uPointer.x*0.25,0.55-uPointer.y*0.2,0.75));
 float fresnel=pow(clamp(1.0-max(dot(N,V),0.0),0.0,1.0),3.2);
 float rimMoon=fresnel*max(0.0,dot(N,lightDir))*smoothstep(0.35,0.92,dCenter)*(1.0-faceSafe*0.65);

 // Apply living 3D lighting softly without washing out rich ink blacks
 vec3 col=art+vec3(0.28,0.42,0.68)*rimMoon*0.28;

 // 5. Living HDR FX Triggers (feed selectively into UnrealBloomPass > 0.82!)
 // a) Crimson Clash Ribbons (lower-right scarlet energy trails)
 float crimsonEnergy=smoothstep(0.18,0.45,art.r-max(art.g,art.b)*1.15)*smoothstep(0.25,0.75,art.r);
 float crimsonFlow=0.82+0.32*sin(sampleUv.x*22.0+uTime*3.4-sampleUv.y*14.0);
 col+=art*crimsonEnergy*crimsonFlow*0.42;

 // b) Central Silver-Frost & Crimson Starburst Collision (~GL UV 0.70, 0.44)
 float clashDist=length((sampleUv-vec2(0.70,0.44))*vec2(1.0,0.68));
 float clashPulse=0.85+0.28*sin(uTime*3.1);
 col+=vec3(1.1,0.72,0.78)*exp(-clashDist*15.0)*clashPulse*0.36;

 // c) Pierced Moon Celestial Spire Core (~GL UV 0.77, 0.82)
 float spireDist=length((sampleUv-vec2(0.77,0.82))*vec2(1.2,0.7));
 float spirePulse=0.90+0.18*sin(uTime*1.8);
 col+=vec3(0.95,0.90,0.72)*exp(-spireDist*14.0)*spirePulse*0.26;

 // d) Golden Bell-Tower Lanterns & Viaduct Torchlight
 float warmGold=smoothstep(0.25,0.62,art.r-art.b)*smoothstep(0.45,0.9,art.g)*step(sampleUv.y,0.52);
 float torchFlicker=0.85+0.25*sin(uTime*5.2+sampleUv.x*40.0);
 col+=vec3(0.85,0.52,0.18)*warmGold*torchFlicker*0.32;

 // e) Cascading Waterfall Mist Shimmer (midground waterfalls: GL x ~0.58..0.85, y ~0.04..0.38)
 float wfBox=smoothstep(0.45,0.58,sampleUv.x)*smoothstep(0.88,0.78,sampleUv.x)
            *smoothstep(0.02,0.10,sampleUv.y)*smoothstep(0.42,0.28,sampleUv.y);
 float coolFoam=smoothstep(0.55,0.92,(art.r+art.g+art.b)/3.0)*smoothstep(0.08,0.35,art.b-art.r*0.7);
 float waterFlow=0.5+0.5*sin(sampleUv.y*58.0+uTime*5.5+sampleUv.x*18.0);
 col+=vec3(0.42,0.62,0.82)*wfBox*coolFoam*waterFlow*0.22;

 // Gentle editorial left dark breathing room when overlay title is visible
 float leftScrim=mix(mix(0.76,1.0,smoothstep(0.0,0.42,vUv.x)),1.0,uInspect);
 col*=leftScrim;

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
  let artTexture:THREE_NS.Texture|null=null;
  let depthTex:THREE_NS.Texture|null=null;
  let mistTex:THREE_NS.Texture|null=null;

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

   // Load Three.js + Postprocessing + Iconic Moonfall Key Art in parallel
   const [
    THREE,
    {EffectComposer},
    {RenderPass},
    {UnrealBloomPass},
    {OutputPass},
    heroImg,
   ]=await Promise.all([
    import('three'),
    import('three/examples/jsm/postprocessing/EffectComposer.js'),
    import('three/examples/jsm/postprocessing/RenderPass.js'),
    import('three/examples/jsm/postprocessing/UnrealBloomPass.js'),
    import('three/examples/jsm/postprocessing/OutputPass.js'),
    new Promise<HTMLImageElement>((resolve,reject)=>{
     const im=new Image();
     im.crossOrigin='anonymous';
     im.onload=()=>resolve(im);
     im.onerror=()=>reject(new Error('Failed to load Moonfall hero key art'));
     im.src='/art/moonfall-duel-209-6688.jpg';
    }).catch(()=>null),
   ]);
   if(cancelled)return;
   if(!heroImg){
    onFallbackRef.current?.();
    return;
   }

   try{
    renderer=new THREE.WebGLRenderer({
     canvas,
     antialias:resolved.tier!=='low',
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

   renderer.setPixelRatio(resolved.dpr);
   renderer.setSize(width,height,false);
   renderer.outputColorSpace=THREE.SRGBColorSpace;
   renderer.toneMapping=THREE.ACESFilmicToneMapping;
   renderer.toneMappingExposure=1.04;

   scene=new THREE.Scene();
   scene.background=new THREE.Color(0x060913);

   const startPreset=HERO_CAMERA_PRESETS[presetRef.current];
   const camera=new THREE.PerspectiveCamera(startPreset.fov,width/Math.max(1,height),0.2,120);

   artTexture=new THREE.Texture(heroImg);
   artTexture.colorSpace=THREE.SRGBColorSpace;
   artTexture.minFilter=THREE.LinearFilter;
   artTexture.magFilter=THREE.LinearFilter;
   artTexture.wrapS=THREE.ClampToEdgeWrapping;
   artTexture.wrapT=THREE.ClampToEdgeWrapping;
   artTexture.needsUpdate=true;

   const builtMaps=buildDepthAndMistMaps(THREE,heroImg);
   depthTex=builtMaps.depthTex;
   mistTex=builtMaps.mistTex;

   // 1. Sculpted 3D Key-Art Relief Stage (19.2 x 10.8 = exact 16:9 Moonfall proportions)
   const planeW=19.2;
   const planeH=10.8;
   const reliefGeom=new THREE.PlaneGeometry(
    planeW,
    planeH,
    resolved.tier==='high'?128:resolved.tier==='medium'?88:56,
    resolved.tier==='high'?72:resolved.tier==='medium'?50:32,
   );
   const reliefMat=new THREE.ShaderMaterial({
    uniforms:{
     uArtMap:{value:artTexture},
     uDepthMap:{value:depthTex},
     uReliefScale:{value:2.05},
     uPomScale:{value:0.036},
     uTime:{value:2.2},
     uPointer:{value:new THREE.Vector2(0,0)},
     uInspect:{value:inspectRef.current?1.0:0.0},
    },
    vertexShader:RELIEF_VERTEX_SHADER,
    fragmentShader:RELIEF_FRAGMENT_SHADER,
   });
   const reliefMesh=new THREE.Mesh(reliefGeom,reliefMat);
   scene.add(reliefMesh);

   // 2. Foreground 3D Volumetric Moonlight God-Ray Shafts (real 3D space z=+1.6..+3.2)
   const rayMat=new THREE.ShaderMaterial({
    transparent:true,
    depthWrite:false,
    blending:THREE.AdditiveBlending,
    side:THREE.DoubleSide,
    uniforms:{uTime:{value:2.2}},
    vertexShader:`
     varying vec2 vUv;
     void main(){
      vUv=uv;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
     }
    `,
    fragmentShader:`
     varying vec2 vUv;
     uniform float uTime;
     void main(){
      float across=pow(max(0.0,sin(vUv.x*3.14159265)),2.4);
      float along=smoothstep(0.0,0.28,vUv.y)*smoothstep(1.0,0.20,vUv.y);
      float shimmer=0.80+0.20*sin(vUv.x*12.0+uTime*0.55+vUv.y*4.0);
      gl_FragColor=vec4(0.76,0.88,1.0,across*along*shimmer*0.095);
     }
    `,
   });
   const rayConfigs=[
    {x:4.4,y:1.5,z:2.1,rz:-0.32,w:3.8,h:10.8},
    {x:6.2,y:1.2,z:2.5,rz:-0.18,w:3.2,h:10.2},
    {x:2.3,y:1.9,z:1.8,rz:-0.42,w:2.8,h:9.8},
   ];
   for(const rc of rayConfigs){
    const m=new THREE.Mesh(new THREE.PlaneGeometry(rc.w,rc.h),rayMat);
    m.position.set(rc.x,rc.y,rc.z);
    m.rotation.z=rc.rz;
    scene.add(m);
   }

   // 3. Drifting 3D Canyon Mist Sea floating across the waterfalls & lower cliff basin
   const mistSprites:Array<{mesh:THREE_NS.Mesh;baseX:number;speed:number;phase:number}>=[];
   const mistCount=resolved.tier==='high'?12:resolved.tier==='medium'?8:5;
   for(let i=0;i<mistCount;i++){
    const mMat=new THREE.MeshBasicMaterial({
     map:mistTex,
     color:i%3===0?0xb8cfe8:0x95adc9,
     transparent:true,
     opacity:0.16+seeded(4100+i)*0.14,
     depthWrite:false,
    });
    const w=4.2+seeded(4150+i)*4.5;
    const mesh=new THREE.Mesh(new THREE.PlaneGeometry(w,w*0.42),mMat);
    const bx=-2.5+seeded(4200+i)*9.8;
    const by=-4.3+seeded(4250+i)*2.1;
    const bz=1.35+seeded(4300+i)*1.4;
    mesh.position.set(bx,by,bz);
    scene.add(mesh);
    mistSprites.push({mesh,baseX:bx,speed:0.14+seeded(4350+i)*0.16,phase:seeded(4400+i)*Math.PI*2});
   }

   // 4. Depth-Synced 3D GPU Snow, Clash Sparks & Crimson Embers floating in front of Key Art
   const pCount=resolved.particles;
   const pPos=new Float32Array(pCount*3);
   const pPhase=new Float32Array(pCount);
   const pSize=new Float32Array(pCount);
   const pKind=new Float32Array(pCount);
   for(let i=0;i<pCount;i++){
    const roll=seeded(3500+i);
    const isCrimson=roll>=0.76&&roll<0.91;
    const isGold=roll>=0.91;
    pPos[i*3]=isCrimson?(1.5+seeded(3000+i*5)*7.5):(seeded(3000+i*5)-0.48)*18.0;
    pPos[i*3+1]=(seeded(3000+i*5+1)-0.5)*10.5;
    pPos[i*3+2]=1.2+seeded(3000+i*5+2)*3.8;
    pPhase[i]=seeded(3000+i*5+3)*Math.PI*2;
    pSize[i]=1.6+seeded(3000+i*5+4)*3.2;
    pKind[i]=isCrimson?1.0:isGold?2.0:0.0;
   }
   const particleGeom=new THREE.BufferGeometry();
   particleGeom.setAttribute('position',new THREE.BufferAttribute(pPos,3));
   particleGeom.setAttribute('aPhase',new THREE.BufferAttribute(pPhase,1));
   particleGeom.setAttribute('aSize',new THREE.BufferAttribute(pSize,1));
   particleGeom.setAttribute('aKind',new THREE.BufferAttribute(pKind,1));

   const particleMat=new THREE.ShaderMaterial({
    transparent:true,
    depthWrite:false,
    blending:THREE.AdditiveBlending,
    uniforms:{
     uTime:{value:2.2},
     uDpr:{value:resolved.dpr},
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
       // Swirling blizzard snow
       pos.y=mod(pos.y-uTime*(0.42+0.18*sin(aPhase))+5.25,10.5)-5.25;
       pos.x=mod(pos.x+uTime*0.32+sin(uTime*0.7+aPhase)*0.6+9.0,18.0)-9.0;
       vAlpha=0.45;
      }else if(aKind<1.5){
       // Rising scarlet rift embers near crimson sovereign & clash core
       pos.y=mod(pos.y+uTime*(0.48+0.16*cos(aPhase))+4.5,9.0)-4.5;
       pos.x+=sin(uTime*1.6+aPhase)*0.55;
       vAlpha=0.72+0.25*sin(uTime*3.4+aPhase);
      }else{
       // Golden sparks drifting around clash core
       pos.x+=cos(uTime*1.8+aPhase)*0.65;
       pos.y+=sin(uTime*1.5+aPhase)*0.5;
       vAlpha=0.80+0.20*sin(uTime*4.0+aPhase);
      }
      vec4 mv=modelViewMatrix*vec4(pos,1.0);
      gl_PointSize=clamp(aSize*uDpr*(11.0/max(2.5,-mv.z)),1.2,9.5);
      gl_Position=projectionMatrix*mv;
     }
    `,
    fragmentShader:`
     varying float vKind;
     varying float vAlpha;
     void main(){
      float d=length(gl_PointCoord-vec2(0.5))*2.0;
      float disc=pow(smoothstep(1.0,0.0,d),1.9);
      vec3 snow=vec3(0.84,0.92,1.0);
      vec3 crimson=vec3(1.35,0.28,0.44);
      vec3 gold=vec3(1.35,0.95,0.52);
      vec3 col=vKind<0.5?snow:(vKind<1.5?crimson:gold);
      gl_FragColor=vec4(col,disc*vAlpha);
     }
    `,
   });
   const particles=new THREE.Points(particleGeom,particleMat);
   scene.add(particles);

   // 5. Studio Post-Processing Pipeline (HalfFloat HDR RenderTarget + UnrealBloomPass + OutputPass)
   const rtW=Math.max(1,Math.floor(width*resolved.dpr));
   const rtH=Math.max(1,Math.floor(height*resolved.dpr));
   renderTarget=new THREE.WebGLRenderTarget(rtW,rtH,{
    type:renderer.capabilities.isWebGL2?THREE.HalfFloatType:THREE.UnsignedByteType,
    format:THREE.RGBAFormat,
   });
   const ec=new EffectComposer(renderer,renderTarget);
   ec.setPixelRatio(resolved.dpr);
   ec.setSize(width,height);
   ec.addPass(new RenderPass(scene,camera));
   const bloomPass=new UnrealBloomPass(
    new THREE.Vector2(width,height),
    resolved.tier==='low'?0.24:0.38,
    0.50,
    0.84,
   );
   ec.addPass(bloomPass);
   ec.addPass(new OutputPass());
   composer=ec;

   // Interactive Camera Controller (with cover-fit overscan clamping so edges never show!)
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
      const delta=(pinchDist-nextDist)*0.025;
      userOrbitRef.current.radiusOffset=Math.max(
       -3.0,
       Math.min(1.6,userOrbitRef.current.radiusOffset+delta),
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
    // Bounded smooth orbit keeps characters centered and plane edge-covered
    userOrbitRef.current.yawOffset=Math.max(
     -0.22,
     Math.min(0.22,userOrbitRef.current.yawOffset-dx*0.0028),
    );
    userOrbitRef.current.pitchOffset=Math.max(
     -0.14,
     Math.min(0.14,userOrbitRef.current.pitchOffset+dy*0.0024),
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
     -3.0,
     Math.min(1.6,userOrbitRef.current.radiusOffset+e.deltaY*0.008),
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
    camera.aspect=w/Math.max(1,h);
    camera.updateProjectionMatrix();
   };
   if(typeof ResizeObserver==='function'){
    resizeObserver=new ResizeObserver(syncSize);
    resizeObserver.observe(canvas);
   }
   window.addEventListener('resize',syncSize,{passive:true});

   let elapsed=2.2;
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

    // Cover-fit radius cap so even ultra-wide screens stay 100% inside the 19.2 x 10.8 canvas
    const tanHalf=Math.tan((activePreset.fov*Math.PI)/360);
    const maxCoverByW=(planeW*0.44)/(tanHalf*Math.max(0.45,camera.aspect));
    const maxCoverByH=(planeH*0.45)/tanHalf;
    const maxSafeRadius=Math.max(ORBIT_BOUNDS.minRadius,Math.min(12.6,maxCoverByW,maxCoverByH));

    const goalRadiusBase=Math.min(
     maxSafeRadius,
     isPortrait?activePreset.mobileRadius:activePreset.radius,
    );

    const parallaxYaw=inspectRef.current
     ?userOrbitRef.current.yawOffset
     :(-pointerNX*0.075+Math.sin(elapsed*0.24)*0.015)*motionFactor;
    const parallaxPitch=inspectRef.current
     ?userOrbitRef.current.pitchOffset
     :(pointerNY*0.042+Math.cos(elapsed*0.19)*0.008)*motionFactor;
    const radiusDelta=inspectRef.current?userOrbitRef.current.radiusOffset:0;

    const goalYaw=Math.max(-0.24,Math.min(0.24,activePreset.yaw+parallaxYaw));
    const goalPitch=Math.max(
     Math.max(ORBIT_BOUNDS.minPitch,-0.15),
     Math.min(Math.min(ORBIT_BOUNDS.maxPitch,0.15),activePreset.pitch+parallaxPitch),
    );
    const goalRadius=Math.max(
     ORBIT_BOUNDS.minRadius,
     Math.min(maxSafeRadius,goalRadiusBase+radiusDelta),
    );

    // Clamp target within safe edge margins so orbiting/ultra-wide screens never expose plane borders
    const visHalfH=goalRadius*tanHalf;
    const visHalfW=visHalfH*camera.aspect;
    const maxTx=Math.max(0,planeW*0.47-visHalfW);
    const maxTy=Math.max(0,planeH*0.46-visHalfH);
    const clampedTx=Math.max(-maxTx,Math.min(maxTx,goalTarget[0]));
    const clampedTy=Math.max(-maxTy,Math.min(maxTy,goalTarget[1]));

    smoothCam.yaw+=(goalYaw-smoothCam.yaw)*damp;
    smoothCam.pitch+=(goalPitch-smoothCam.pitch)*damp;
    smoothCam.radius+=(goalRadius-smoothCam.radius)*damp;
    smoothCam.tx+=(clampedTx-smoothCam.tx)*damp;
    smoothCam.ty+=(clampedTy-smoothCam.ty)*damp;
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
    camera.position.set(cx,cy,cz);
    camera.lookAt(smoothCam.tx,smoothCam.ty,smoothCam.tz);

    reliefMat.uniforms.uTime.value=elapsed;
    reliefMat.uniforms.uPointer.value.set(pointerNX,pointerNY);
    reliefMat.uniforms.uInspect.value+=((inspectRef.current?1.0:0.0)-reliefMat.uniforms.uInspect.value)*damp;
    rayMat.uniforms.uTime.value=elapsed;
    particleMat.uniforms.uTime.value=elapsed;

    for(const m of mistSprites){
     m.mesh.position.x=m.baseX+Math.sin(elapsed*m.speed+m.phase)*0.85;
    }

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
   artTexture?.dispose();
   depthTex?.dispose();
   mistTex?.dispose();
   composer?.dispose?.();
   renderTarget?.dispose?.();
   renderer?.dispose();
  };
 },[qualityOverride]);

 return <canvas ref={canvasRef} className="opening-3d-canvas" aria-hidden="true"/>;
}
