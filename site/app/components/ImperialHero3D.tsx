'use client';

import {useEffect,useRef} from 'react';
import type * as THREE_NS from 'three';
import {
 HERO_CAMERA_PRESETS,
 ORBIT_BOUNDS,
 computeOrbitPosition,
 resolveHeroQuality,
} from '../../lib/engine/hero3d-config';
import {seeded,type Quality} from '../../lib/engine/quality';

type ThreeLib=typeof THREE_NS;

export type ImperialHero3DProps={
 qualityOverride?:Quality|'auto';
 onReady?:()=>void;
 onFallback?:()=>void;
};

function smoothPlateau(u:number,v:number,cu:number,cv:number,ru:number,rv:number){
 const d=Math.hypot((u-cu)/ru,(v-cv)/rv);
 // Flat plateau across core (d <= 0.65) so faces never curve/pinch, then silky falloff to 0 at d >= 1.55
 const t=Math.max(0,Math.min(1,(1.55-d)/0.9));
 return t*t*(3-2*t);
}

/** Synthesize ultra-smooth macro-planar depth plateaus (ZERO luma/edge noise over faces) + procedural canyon mist texture. */
function buildDepthAndMistMaps(THREE:ThreeLib){
 const w=256;
 const h=144;
 const rawDepth=new Float32Array(w*h);

 for(let y=0;y<h;y++){
  const v=y/(h-1);
  for(let x=0;x<w;x++){
   const u=x/(w-1);
   const idx=y*w+x;

   // Base celestial night sky & pierced Moon far back
   let z=0.08;

   // Midground Imperial Citadel & Aqueduct Waterfalls
   const citadel=smoothPlateau(u,v,0.52,0.68,0.28,0.20)*0.48;
   const rightBridge=smoothPlateau(u,v,0.74,0.76,0.24,0.16)*0.46;

   // Upper-Center Frost Sovereign: completely flat depth plateau across her face/glasses/head & upper bust
   const frostSovereign=smoothPlateau(u,v,0.54,0.22,0.18,0.22)*0.72;

   // Lower-Right Crimson Sovereign: completely flat depth plateau across her face/glasses/head
   const crimsonSovereign=smoothPlateau(u,v,0.82,0.50,0.18,0.24)*0.90;

   // Foreground cliff ledge along bottom edge
   const cliffT=Math.max(0,Math.min(1,(v-0.72)/0.28))*Math.max(0,Math.min(1,(u-0.20)/0.45));
   const ledge=cliffT*cliffT*(3-2*cliffT)*0.84;

   z=Math.max(z,citadel,rightBridge,frostSovereign,crimsonSovereign,ledge);
   rawDepth[idx]=z;
  }
 }

 // 3-pass separable box blur (radius 10) -> ultra-smooth depth transitions with zero shearing
 const blurTmp=new Float32Array(w*h);
 const blurOut=new Float32Array(w*h);
 const rad=10;
 for(let pass=0;pass<3;pass++){
  const src=pass===0?rawDepth:blurOut;
  for(let y=0;y<h;y++){
   let sum=0;
   const rowOff=y*w;
   for(let k=-rad;k<=rad;k++){
    sum+=src[rowOff+Math.max(0,Math.min(w-1,k))];
   }
   for(let x=0;x<w;x++){
    blurTmp[rowOff+x]=sum/(rad*2+1);
    sum+=src[rowOff+Math.min(w-1,x+rad+1)]-src[rowOff+Math.max(0,x-rad)];
   }
  }
  for(let x=0;x<w;x++){
   let sum=0;
   for(let k=-rad;k<=rad;k++){
    sum+=blurTmp[Math.max(0,Math.min(h-1,k))*w+x];
   }
   for(let y=0;y<h;y++){
    blurOut[y*w+x]=sum/(rad*2+1);
    sum+=blurTmp[Math.min(h-1,y+rad+1)*w+x]-blurTmp[Math.max(0,y-rad)*w+x];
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
varying vec3 vViewLocal;

void main(){
 vUv=uv;
 float d=texture2D(uDepthMap,uv).r;
 vec3 pos=position;
 pos.z+=(d-0.42)*uReliefScale;
 vec4 mvPos=modelViewMatrix*vec4(pos,1.0);
 vViewLocal=normalize(cameraPosition-pos);
 gl_Position=projectionMatrix*mvPos;
}
`;

const RELIEF_FRAGMENT_SHADER=`
uniform sampler2D uArtMap;
uniform sampler2D uDepthMap;
uniform float uTime;

varying vec2 vUv;
varying vec3 vViewLocal;

float headZone(vec2 uv,vec2 center,vec2 radius){
 vec2 d=(uv-center)/radius;
 return 1.0-smoothstep(0.65,1.25,length(d));
}

void main(){
 // Full protection over both sovereigns' heads/faces/glasses -> 0.000 distortion
 float protect1=headZone(vUv,vec2(0.56,0.79),vec2(0.16,0.22));
 float protect2=headZone(vUv,vec2(0.82,0.52),vec2(0.16,0.22));
 float headProtect=clamp(max(protect1,protect2),0.0,1.0);

 // Gentle background/midground parallax offset ONLY away from faces
 vec3 V=normalize(vViewLocal);
 vec2 pShift=(V.xy/max(0.5,abs(V.z)))*texture2D(uDepthMap,vUv).r*0.0055*(1.0-headProtect);
 vec2 sampleUv=clamp(vUv-pShift,0.001,0.999);

 vec3 art=texture2D(uArtMap,sampleUv).rgb;
 vec3 col=art;

 // Strictly localized HDR emissive pulses feeding UnrealBloomPass (threshold > 1.05, faces untouched!)
 // 1. Crimson clash energy tendrils outside faces
 float crimsonEnergy=smoothstep(0.24,0.52,art.r-max(art.g,art.b)*1.18)*(1.0-headProtect);
 float crimsonFlow=0.82+0.28*sin(sampleUv.x*22.0+uTime*3.2-sampleUv.y*14.0);
 col+=art*crimsonEnergy*crimsonFlow*0.48;

 // 2. Central Frost vs Crimson collision starburst (~0.70, 0.44)
 float clashDist=length((sampleUv-vec2(0.70,0.44))*vec2(1.0,0.68));
 col+=vec3(1.15,0.78,0.84)*exp(-clashDist*15.0)*(0.86+0.24*sin(uTime*3.0))*0.34;

 // 3. Pierced Moon spire core (~0.77, 0.82)
 float spireDist=length((sampleUv-vec2(0.77,0.82))*vec2(1.2,0.7));
 col+=vec3(1.05,0.96,0.74)*exp(-spireDist*14.0)*(0.90+0.16*sin(uTime*1.8))*0.28;

 // 4. Golden Citadel belfry lanterns
 float warmGold=smoothstep(0.26,0.64,art.r-art.b)*smoothstep(0.48,0.90,art.g)*step(sampleUv.y,0.48);
 col+=vec3(0.95,0.60,0.22)*warmGold*(0.85+0.24*sin(uTime*5.0+sampleUv.x*40.0))*0.35;

 // 5. Subtle downward cascading waterfall glint
 float wfBox=smoothstep(0.46,0.58,sampleUv.x)*smoothstep(0.86,0.76,sampleUv.x)
            *smoothstep(0.02,0.10,sampleUv.y)*smoothstep(0.40,0.28,sampleUv.y);
 float coolFoam=smoothstep(0.58,0.92,(art.r+art.g+art.b)/3.0)*smoothstep(0.08,0.34,art.b-art.r*0.7);
 float waterFlow=0.5+0.5*sin(sampleUv.y*56.0+uTime*5.2+sampleUv.x*16.0);
 col+=vec3(0.38,0.58,0.80)*wfBox*coolFoam*waterFlow*0.18;

 gl_FragColor=vec4(max(col,vec3(0.0)),1.0);
}
`;

export default function ImperialHero3D({
 qualityOverride='auto',
 onReady,
 onFallback,
}:ImperialHero3DProps){
 const canvasRef=useRef<HTMLCanvasElement|null>(null);
 const onReadyRef=useRef(onReady);
 const onFallbackRef=useRef(onFallback);

 onReadyRef.current=onReady;
 onFallbackRef.current=onFallback;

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
   renderer.toneMappingExposure=1.0;

   scene=new THREE.Scene();
   scene.background=new THREE.Color(0x060913);

   const basePreset=HERO_CAMERA_PRESETS.overlook;
   const camera=new THREE.PerspectiveCamera(basePreset.fov,width/Math.max(1,height),0.2,120);

   artTexture=new THREE.Texture(heroImg);
   artTexture.colorSpace=THREE.SRGBColorSpace;
   artTexture.minFilter=THREE.LinearFilter;
   artTexture.magFilter=THREE.LinearFilter;
   artTexture.wrapS=THREE.ClampToEdgeWrapping;
   artTexture.wrapT=THREE.ClampToEdgeWrapping;
   artTexture.needsUpdate=true;

   const builtMaps=buildDepthAndMistMaps(THREE);
   depthTex=builtMaps.depthTex;
   mistTex=builtMaps.mistTex;

   // 1. Clean 3D Key-Art Relief Plane (smooth planar Z extrusion -> zero face warping)
   const planeW=19.2;
   const planeH=10.8;
   const reliefGeom=new THREE.PlaneGeometry(
    planeW,
    planeH,
    resolved.tier==='high'?96:resolved.tier==='medium'?64:44,
    resolved.tier==='high'?54:resolved.tier==='medium'?36:25,
   );
   const reliefMat=new THREE.ShaderMaterial({
    uniforms:{
     uArtMap:{value:artTexture},
     uDepthMap:{value:depthTex},
     uReliefScale:{value:1.1},
     uTime:{value:2.2},
    },
    vertexShader:RELIEF_VERTEX_SHADER,
    fragmentShader:RELIEF_FRAGMENT_SHADER,
   });
   scene.add(new THREE.Mesh(reliefGeom,reliefMat));

   // 2. Volumetric Arcane Confrontation Rift (GLSL seam between Frost & Crimson Sovereigns)
   const riftMat=new THREE.ShaderMaterial({
    transparent:true,
    depthWrite:false,
    blending:THREE.AdditiveBlending,
    side:THREE.DoubleSide,
    uniforms:{
     uTime:{value:2.2},
     uPointer:{value:new THREE.Vector2(0,0)},
    },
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
     uniform vec2 uPointer;

     float hash(vec2 p){
      return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453123);
     }
     float noise(vec2 p){
      vec2 i=floor(p),f=fract(p);
      vec2 u=f*f*(3.0-2.0*f);
      return mix(
       mix(hash(i),hash(i+vec2(1.0,0.0)),u.x),
       mix(hash(i+vec2(0.0,1.0)),hash(i+vec2(1.0,1.0)),u.x),
       u.y
      );
     }
     float fbm(vec2 p){
      return noise(p)*0.65+noise(p*2.15+vec2(3.1,-1.7))*0.35;
     }

     void main(){
      vec2 c=(vUv-0.5)*2.0;
      float t=uTime;
      vec2 shift=uPointer*0.08;
      float wisp=fbm(vec2(vUv.x*4.4-t*0.42+shift.x,vUv.y*3.2+sin(vUv.x*6.2+t*0.55)*0.22+shift.y));
      float ellipse=length(vec2(c.x*0.92,c.y*1.38));
      float mask=smoothstep(1.0,0.06,ellipse);
      float seam=exp(-abs(c.y+0.12*sin(c.x*3.4-t*0.75)+shift.y*0.6)*3.6);
      float pulse=0.78+0.22*sin(ellipse*8.5-t*2.1+wisp*3.0);

      // Upper side frost-cyan leakage vs lower crimson-ruby surge, brass resonance in core seam
      float sideMix=smoothstep(-0.32,0.32,c.y+0.16*sin(c.x*2.6-t*0.4));
      vec3 crimson=vec3(1.52,0.22,0.42);
      vec3 frost=vec3(0.42,0.96,1.48);
      vec3 brass=vec3(1.42,1.02,0.44);
      vec3 forceCol=mix(crimson,frost,sideMix);
      forceCol=mix(forceCol,brass,pow(seam,2.2)*0.48);

      float energy=(seam*0.62+wisp*0.46)*mask*pulse;
      gl_FragColor=vec4(forceCol*energy,clamp(energy*0.36,0.0,0.42));
     }
    `,
   });
   const riftMesh=new THREE.Mesh(new THREE.PlaneGeometry(8.8,3.6),riftMat);
   riftMesh.position.set(3.25,-0.35,1.55);
   riftMesh.rotation.z=-0.44;
   scene.add(riftMesh);

   // 3. Foreground 3D Volumetric Moonlight God-Ray Shafts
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
      float across=pow(max(0.0,sin(vUv.x*3.14159265)),2.5);
      float along=smoothstep(0.0,0.30,vUv.y)*smoothstep(1.0,0.22,vUv.y);
      float shimmer=0.82+0.18*sin(vUv.x*12.0+uTime*0.5+vUv.y*4.0);
      gl_FragColor=vec4(0.76,0.88,1.0,across*along*shimmer*0.075);
     }
    `,
   });
   for(const rc of [
    {x:4.4,y:1.5,z:1.8,rz:-0.32,w:3.6,h:10.6},
    {x:6.2,y:1.2,z:2.2,rz:-0.18,w:3.0,h:10.0},
    {x:2.3,y:1.9,z:1.6,rz:-0.42,w:2.6,h:9.6},
   ]){
    const m=new THREE.Mesh(new THREE.PlaneGeometry(rc.w,rc.h),rayMat);
    m.position.set(rc.x,rc.y,rc.z);
    m.rotation.z=rc.rz;
    scene.add(m);
   }

   // 4. Drifting 3D Canyon Mist floating across waterfalls & lower cliffs
   const mistSprites:Array<{mesh:THREE_NS.Mesh;baseX:number;speed:number;phase:number}>=[];
   const mistCount=resolved.tier==='high'?10:resolved.tier==='medium'?7:4;
   for(let i=0;i<mistCount;i++){
    const mMat=new THREE.MeshBasicMaterial({
     map:mistTex,
     color:i%3===0?0xb8cfe8:0x95adc9,
     transparent:true,
     opacity:0.14+seeded(4100+i)*0.12,
     depthWrite:false,
    });
    const w=4.2+seeded(4150+i)*4.2;
    const mesh=new THREE.Mesh(new THREE.PlaneGeometry(w,w*0.42),mMat);
    const bx=-2.2+seeded(4200+i)*9.5;
    const by=-4.3+seeded(4250+i)*2.0;
    const bz=1.3+seeded(4300+i)*1.3;
    mesh.position.set(bx,by,bz);
    scene.add(mesh);
    mistSprites.push({mesh,baseX:bx,speed:0.14+seeded(4350+i)*0.15,phase:seeded(4400+i)*Math.PI*2});
   }

   // 5. Confrontation Magic-Leakage GPU Particle System (4 dual-force streams in 1 draw call)
   const pCount=resolved.particles;
   const pPos=new Float32Array(pCount*3);
   const pPhase=new Float32Array(pCount);
   const pSize=new Float32Array(pCount);
   const pKind=new Float32Array(pCount);
   const pSpread=new Float32Array(pCount);
   for(let i=0;i<pCount;i++){
    const roll=seeded(3500+i);
    // 0: Frost leakage from duel seam | 1: Crimson clash sparks | 2: Gilded embers drifting left | 3: Depth frost dust
    const kind=roll<0.32?0.0:roll<0.64?1.0:roll<0.82?2.0:3.0;
    const s0=seeded(3000+i*6);
    const s1=seeded(3000+i*6+1);
    const s2=seeded(3000+i*6+2);
    if(kind===0.0||kind===1.0){
     pPos[i*3]=1.0+s0*4.6;
     pPos[i*3+1]=-1.4+s1*3.2;
     pPos[i*3+2]=1.4+s2*2.6;
    }else if(kind===2.0){
     pPos[i*3]=-7.5+s0*13.5;
     pPos[i*3+1]=-4.2+s1*8.4;
     pPos[i*3+2]=1.6+s2*2.8;
    }else{
     pPos[i*3]=(s0-0.48)*18.0;
     pPos[i*3+1]=(s1-0.5)*10.5;
     pPos[i*3+2]=1.1+s2*3.5;
    }
    pPhase[i]=seeded(3000+i*6+3)*Math.PI*2;
    pSize[i]=(kind===3.0?1.3:1.8)+seeded(3000+i*6+4)*3.2;
    pKind[i]=kind;
    pSpread[i]=0.35+seeded(3000+i*6+5)*0.95;
   }
   const particleGeom=new THREE.BufferGeometry();
   particleGeom.setAttribute('position',new THREE.BufferAttribute(pPos,3));
   particleGeom.setAttribute('aPhase',new THREE.BufferAttribute(pPhase,1));
   particleGeom.setAttribute('aSize',new THREE.BufferAttribute(pSize,1));
   particleGeom.setAttribute('aKind',new THREE.BufferAttribute(pKind,1));
   particleGeom.setAttribute('aSpread',new THREE.BufferAttribute(pSpread,1));

   const particleMat=new THREE.ShaderMaterial({
    transparent:true,
    depthWrite:false,
    blending:THREE.AdditiveBlending,
    uniforms:{
     uTime:{value:2.2},
     uDpr:{value:resolved.dpr},
     uPointer:{value:new THREE.Vector2(0,0)},
    },
    vertexShader:`
     attribute float aPhase;
     attribute float aSize;
     attribute float aKind;
     attribute float aSpread;
     uniform float uTime;
     uniform float uDpr;
     uniform vec2 uPointer;
     varying float vKind;
     varying float vAlpha;
     void main(){
      vKind=aKind;
      vec3 pos=position;
      float life=fract(uTime*(0.11+0.07*aSpread)+aPhase*0.15915);
      float lifeFade=sin(life*3.14159265);

      if(aKind<0.5){
       // Frost arcane leakage curling upward & leftward out of the duel seam
       float dirX=-life*(2.6+aSpread*2.8)+sin(uTime*1.3+aPhase)*0.45;
       float dirY=life*(1.8+aSpread*1.5)+cos(uTime*1.1+aPhase)*0.32;
       pos.x+=dirX;
       pos.y+=dirY;
       pos.z+=sin(life*3.14159+aPhase)*0.65;
       vAlpha=lifeFade*(0.52+0.34*sin(uTime*2.4+aPhase));
      }else if(aKind<1.5){
       // Crimson clash sparks bursting outward & across chasm
       float arcX=sin(aPhase)*(1.2+aSpread*3.2)*life-life*1.4;
       float arcY=cos(aPhase*1.3)*(0.9+aSpread*2.2)*life+life*0.95;
       pos.x+=arcX+sin(uTime*2.1+aPhase)*0.22;
       pos.y+=arcY;
       pos.z+=life*0.8;
       vAlpha=lifeFade*(0.74+0.26*sin(uTime*4.2+aPhase));
      }else if(aKind<2.5){
       // Gilded magic embers drifting softly from clash zone toward the title & plates
       pos.x=mod(pos.x-uTime*(0.42+0.18*aSpread)+9.0,18.0)-9.0;
       pos.y+=sin(uTime*1.3+aPhase)*0.55+uTime*0.04;
       pos.y=mod(pos.y+5.25,10.5)-5.25;
       vAlpha=0.58+0.38*sin(uTime*3.2+aPhase);
      }else{
       // Foreground ambient frost dust
       pos.y=mod(pos.y-uTime*(0.34+0.14*aSpread)+5.25,10.5)-5.25;
       pos.x=mod(pos.x+uTime*0.24+sin(uTime*0.7+aPhase)*0.45+9.0,18.0)-9.0;
       vAlpha=0.38;
      }

      // GPU pointer swirl & delicate radial parting
      vec2 worldPtr=uPointer*vec2(7.5,4.2);
      vec2 delta=pos.xy-worldPtr;
      float pDist=length(delta);
      float push=(1.0-smoothstep(0.0,2.8,pDist))*0.65;
      pos.xy+=normalize(delta+vec2(0.001))*push;

      vec4 mv=modelViewMatrix*vec4(pos,1.0);
      gl_PointSize=clamp(aSize*uDpr*(10.8/max(2.5,-mv.z)),1.2,11.0);
      gl_Position=projectionMatrix*mv;
     }
    `,
    fragmentShader:`
     varying float vKind;
     varying float vAlpha;
     void main(){
      vec2 p=gl_PointCoord-vec2(0.5);
      float d=length(p)*2.0;
      if(d>1.0)discard;
      float disc=pow(smoothstep(1.0,0.0,d),1.85);
      // Subtle 4-point arcane glint for sparks & gilded embers
      float glint=(vKind>0.5&&vKind<2.5)
       ? clamp(1.0-min(abs(p.x),abs(p.y))*10.0,0.0,1.0)*smoothstep(0.85,0.0,d)*0.65
       : 0.0;
      vec3 frost=vec3(0.72,1.24,1.55);
      vec3 crimson=vec3(1.68,0.24,0.48);
      vec3 gold=vec3(1.55,1.12,0.52);
      vec3 dust=vec3(0.84,0.92,1.0);
      vec3 col=vKind<0.5?frost:(vKind<1.5?crimson:(vKind<2.5?gold:dust));
      gl_FragColor=vec4(col,(disc+glint)*vAlpha);
     }
    `,
   });
   scene.add(new THREE.Points(particleGeom,particleMat));

   // 5. Selective HDR Bloom (threshold 1.06 leaves faces/skin 100% crisp, only HDR energy & sparks bloom!)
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
   ec.addPass(new UnrealBloomPass(new THREE.Vector2(width,height),resolved.tier==='low'?0.22:0.34,0.48,1.06));
   ec.addPass(new OutputPass());
   composer=ec;

   let pointerNX=0;
   let pointerNY=0;

   const smoothCam={
    yaw:basePreset.yaw,
    pitch:basePreset.pitch,
    radius:width/Math.max(1,height)<0.85?basePreset.mobileRadius:basePreset.radius,
    tx:(width/Math.max(1,height)<0.85?basePreset.mobileTarget:basePreset.target)[0],
    ty:(width/Math.max(1,height)<0.85?basePreset.mobileTarget:basePreset.target)[1],
    tz:(width/Math.max(1,height)<0.85?basePreset.mobileTarget:basePreset.target)[2],
   };

   const onWindowPointerMove=(e:PointerEvent)=>{
    const vw=window.innerWidth||1;
    const vh=window.innerHeight||1;
    pointerNX=(e.clientX/vw)*2-1;
    pointerNY=(e.clientY/vh)*2-1;
   };

   const onContextLost=(e:Event)=>{
    e.preventDefault();
    cancelAnimationFrame(rafId);
    onFallbackRef.current?.();
   };

   window.addEventListener('pointermove',onWindowPointerMove,{passive:true});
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
    canvas.removeEventListener('webglcontextlost',onContextLost);
    window.removeEventListener('resize',syncSize);
    document.removeEventListener('visibilitychange',onVisibilityChange);
   };

   const tick=(now:number)=>{
    if(cancelled||hidden||!renderer||!composer||!scene)return;
    const dt=Math.min(0.05,Math.max(0.001,(now-lastTime)/1000));
    lastTime=now;
    // Calm-motion flow even under Windows OS reduced-motion preference (matches PR #97 calm-motion contract)
    const animSpeed=resolved.motionScale>0?resolved.motionScale:0.45;
    const camMotion=resolved.motionScale>0?resolved.motionScale:0.28;
    elapsed+=dt*animSpeed;

    const damp=1-Math.exp(-5.0*dt);
    const isPortrait=camera.aspect<0.85;
    const goalTarget=isPortrait?basePreset.mobileTarget:basePreset.target;

    const tanHalf=Math.tan((basePreset.fov*Math.PI)/360);
    const maxCoverByW=(planeW*0.44)/(tanHalf*Math.max(0.45,camera.aspect));
    const maxCoverByH=(planeH*0.45)/tanHalf;
    const maxSafeRadius=Math.max(ORBIT_BOUNDS.minRadius,Math.min(12.6,maxCoverByW,maxCoverByH));

    const goalRadius=Math.min(
     maxSafeRadius,
     isPortrait?basePreset.mobileRadius:basePreset.radius,
    );

    const parallaxYaw=(-pointerNX*0.065+Math.sin(elapsed*0.24)*0.012)*camMotion;
    const parallaxPitch=(pointerNY*0.036+Math.cos(elapsed*0.19)*0.007)*camMotion;

    const goalYaw=Math.max(-0.18,Math.min(0.18,basePreset.yaw+parallaxYaw));
    const goalPitch=Math.max(-0.12,Math.min(0.12,basePreset.pitch+parallaxPitch));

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

    const [cx,cy,cz]=computeOrbitPosition(
     [smoothCam.tx,smoothCam.ty,smoothCam.tz],
     smoothCam.yaw,
     smoothCam.pitch,
     smoothCam.radius,
    );
    camera.position.set(cx,cy,cz);
    camera.lookAt(smoothCam.tx,smoothCam.ty,smoothCam.tz);

    reliefMat.uniforms.uTime.value=elapsed;
    riftMat.uniforms.uTime.value=elapsed;
    riftMat.uniforms.uPointer.value.set(pointerNX,-pointerNY);
    rayMat.uniforms.uTime.value=elapsed;
    particleMat.uniforms.uTime.value=elapsed;
    particleMat.uniforms.uPointer.value.set(pointerNX,-pointerNY);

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
