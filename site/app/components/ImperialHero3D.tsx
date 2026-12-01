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

type ProceduralMaps={
 moonAlbedo:THREE_NS.CanvasTexture;
 moonBump:THREE_NS.CanvasTexture;
 basaltAlbedo:THREE_NS.CanvasTexture;
 basaltBump:THREE_NS.CanvasTexture;
 brassAlbedo:THREE_NS.CanvasTexture;
 brassBump:THREE_NS.CanvasTexture;
 mistAlpha:THREE_NS.CanvasTexture;
};

function makeCanvas(width:number,height:number){
 const canvas=document.createElement('canvas');
 canvas.width=width;
 canvas.height=height;
 const ctx=canvas.getContext('2d');
 return {canvas,ctx};
}

function hash2D(ix:number,iy:number){
 return seeded(ix*73856093^iy*19349663);
}

function valueNoise2D(x:number,y:number){
 const ix=Math.floor(x);
 const iy=Math.floor(y);
 const fx=x-ix;
 const fy=y-iy;
 const ux=fx*fx*(3-2*fx);
 const uy=fy*fy*(3-2*fy);
 const a=hash2D(ix,iy);
 const b=hash2D(ix+1,iy);
 const c=hash2D(ix,iy+1);
 const d=hash2D(ix+1,iy+1);
 return a+(b-a)*ux+(c-a)*uy+(a-b-c+d)*ux*uy;
}

function fbm2D(x:number,y:number,octaves=4){
 let sum=0;
 let amp=0.5;
 let freq=1;
 for(let i=0;i<octaves;i++){
  sum+=amp*valueNoise2D(x*freq,y*freq);
  freq*=2.04;
  amp*=0.5;
 }
 return sum;
}

function ridgedHeight(x:number,z:number){
 const h1=1-Math.abs(fbm2D(x*0.18+11.3,z*0.18-7.1,4)*2-1);
 const h2=1-Math.abs(fbm2D(x*0.42-4.7,z*0.42+19.4,3)*2-1);
 return h1*h1*0.72+h2*h2*0.28;
}

function configureTexture(
 THREE:ThreeLib,
 canvas:HTMLCanvasElement,
 options:{srgb?:boolean;repeatX?:number;repeatY?:number},
){
 const tex=new THREE.CanvasTexture(canvas);
 tex.wrapS=THREE.RepeatWrapping;
 tex.wrapT=THREE.RepeatWrapping;
 if(options.repeatX||options.repeatY){
  tex.repeat.set(options.repeatX??1,options.repeatY??1);
 }
 tex.colorSpace=options.srgb?THREE.SRGBColorSpace:THREE.NoColorSpace;
 tex.needsUpdate=true;
 return tex;
}

function createProceduralMaps(THREE:ThreeLib):ProceduralMaps{
 // 1. Lunar cratered albedo & bump maps (1024x512)
 const moonA=makeCanvas(1024,512);
 const moonB=makeCanvas(1024,512);
 if(moonA.ctx&&moonB.ctx){
  const a=moonA.ctx;
  const b=moonB.ctx;
  a.fillStyle='#cfd9ea';
  a.fillRect(0,0,1024,512);
  b.fillStyle='#808080';
  b.fillRect(0,0,1024,512);

  // Subtle lunar maria blotches
  for(let i=0;i<48;i++){
   const cx=seeded(i*7+1)*1024;
   const cy=seeded(i*7+2)*512;
   const rx=36+seeded(i*7+3)*110;
   const ry=24+seeded(i*7+4)*72;
   const grad=a.createRadialGradient(cx,cy,rx*0.1,cx,cy,rx);
   grad.addColorStop(0,'rgba(122, 134, 158, 0.34)');
   grad.addColorStop(0.7,'rgba(148, 158, 180, 0.16)');
   grad.addColorStop(1,'rgba(207, 217, 234, 0)');
   a.fillStyle=grad;
   a.beginPath();
   a.ellipse(cx,cy,rx,ry,seeded(i*7+5)*Math.PI,0,Math.PI*2);
   a.fill();
  }

  // Impact craters with bright ejecta rims and depressed bowls
  for(let i=0;i<185;i++){
   const cx=seeded(300+i*5)*1024;
   const cy=40+seeded(300+i*5+1)*432;
   const r=4+Math.pow(seeded(300+i*5+2),2.1)*44;

   const gA=a.createRadialGradient(cx,cy,r*0.08,cx,cy,r*1.25);
   gA.addColorStop(0,'rgba(116, 126, 148, 0.42)');
   gA.addColorStop(0.68,'rgba(162, 174, 196, 0.24)');
   gA.addColorStop(0.84,'rgba(248, 250, 255, 0.48)');
   gA.addColorStop(1,'rgba(207, 217, 234, 0)');
   a.fillStyle=gA;
   a.beginPath();
   a.arc(cx,cy,r*1.25,0,Math.PI*2);
   a.fill();

   const gB=b.createRadialGradient(cx,cy,r*0.05,cx,cy,r*1.2);
   gB.addColorStop(0,'rgba(44, 44, 44, 0.65)');
   gB.addColorStop(0.7,'rgba(88, 88, 88, 0.32)');
   gB.addColorStop(0.86,'rgba(225, 225, 225, 0.62)');
   gB.addColorStop(1,'rgba(128, 128, 128, 0)');
   b.fillStyle=gB;
   b.beginPath();
   b.arc(cx,cy,r*1.2,0,Math.PI*2);
   b.fill();
  }

  // Silver-frost fracture veins near the pierced spire meridian
  a.strokeStyle='rgba(235, 244, 255, 0.32)';
  b.strokeStyle='rgba(235, 235, 235, 0.45)';
  for(let f=0;f<22;f++){
   let fx=495+(seeded(900+f*4)-0.5)*160;
   let fy=seeded(900+f*4+1)*512;
   a.lineWidth=0.8+seeded(900+f*4+2)*1.4;
   b.lineWidth=a.lineWidth;
   a.beginPath();
   b.beginPath();
   a.moveTo(fx,fy);
   b.moveTo(fx,fy);
   for(let s=0;s<6;s++){
    fx+=(seeded(950+f*10+s*2)-0.5)*36;
    fy+=(seeded(950+f*10+s*2+1)-0.5)*48;
    a.lineTo(fx,fy);
    b.lineTo(fx,fy);
   }
   a.stroke();
   b.stroke();
  }
 }

 // 2. Gothic basalt masonry albedo & bump maps (512x512)
 const basA=makeCanvas(512,512);
 const basB=makeCanvas(512,512);
 if(basA.ctx&&basB.ctx){
  const a=basA.ctx;
  const b=basB.ctx;
  a.fillStyle='#1f2536';
  a.fillRect(0,0,512,512);
  b.fillStyle='#969696';
  b.fillRect(0,0,512,512);

  const rows=16;
  const rowH=512/rows;
  for(let r=0;r<rows;r++){
   const y=r*rowH;
   const cols=8;
   const colW=512/cols;
   const offset=(r%2)*(colW*0.5);
   for(let c=-1;c<=cols;c++){
    const x=c*colW+offset;
    const shade=Math.floor(24+seeded(r*31+c*17)*22);
    a.fillStyle=`rgb(${shade}, ${shade+6}, ${shade+18})`;
    a.fillRect(x+2,y+2,colW-4,rowH-4);
    const bumpVal=Math.floor(135+seeded(r*41+c*19)*85);
    b.fillStyle=`rgb(${bumpVal}, ${bumpVal}, ${bumpVal})`;
    b.fillRect(x+2,y+2,colW-4,rowH-4);
   }
  }
  // Frost dusting along horizontal stone ledges
  for(let i=0;i<90;i++){
   const x=seeded(1200+i*3)*512;
   const y=Math.floor(seeded(1200+i*3+1)*rows)*rowH;
   a.fillStyle='rgba(195, 218, 244, 0.16)';
   a.fillRect(x,y,14+seeded(1200+i*3+2)*34,3);
  }
 }

 // 3. Antique engraved brass maps (512x512)
 const brA=makeCanvas(512,512);
 const brB=makeCanvas(512,512);
 if(brA.ctx&&brB.ctx){
  const a=brA.ctx;
  const b=brB.ctx;
  const grad=a.createLinearGradient(0,0,512,512);
  grad.addColorStop(0,'#9d7a46');
  grad.addColorStop(0.5,'#e5c589');
  grad.addColorStop(1,'#8f6c3c');
  a.fillStyle=grad;
  a.fillRect(0,0,512,512);

  b.fillStyle='#8c8c8c';
  b.fillRect(0,0,512,512);

  for(let y=0;y<512;y+=4){
   const alpha=0.04+seeded(1600+y)*0.07;
   a.fillStyle=`rgba(255, 240, 200, ${alpha.toFixed(3)})`;
   a.fillRect(0,y,512,1);
   b.fillStyle=`rgba(220, 220, 220, ${(alpha*1.4).toFixed(3)})`;
   b.fillRect(0,y,512,1);
  }
  // Astrolabe degree tick engravings
  for(let x=0;x<512;x+=16){
   const tall=x%64===0?42:22;
   a.fillStyle='rgba(44, 30, 14, 0.52)';
   a.fillRect(x,256-tall/2,2,tall);
   b.fillStyle='rgba(28, 28, 28, 0.8)';
   b.fillRect(x,256-tall/2,2,tall);
  }
 }

 // 4. Soft fBm cloud / mist puff alpha (256x256)
 const mistC=makeCanvas(256,256);
 if(mistC.ctx){
  const ctx=mistC.ctx;
  const img=ctx.createImageData(256,256);
  const data=img.data;
  for(let y=0;y<256;y++){
   for(let x=0;x<256;x++){
    const nx=(x/255)*2-1;
    const ny=(y/255)*2-1;
    const radial=Math.max(0,1-Math.hypot(nx,ny));
    const n=fbm2D(x*0.032+5.1,y*0.032+9.4,4);
    const alpha=Math.pow(radial,1.55)*Math.min(1,n*1.35);
    const idx=(y*256+x)*4;
    data[idx]=236;
    data[idx+1]=244;
    data[idx+2]=255;
    data[idx+3]=Math.floor(Math.max(0,Math.min(1,alpha))*255);
   }
  }
  ctx.putImageData(img,0,0);
 }

 return{
  moonAlbedo:configureTexture(THREE,moonA.canvas,{srgb:true}),
  moonBump:configureTexture(THREE,moonB.canvas,{srgb:false}),
  basaltAlbedo:configureTexture(THREE,basA.canvas,{srgb:true,repeatX:3,repeatY:3}),
  basaltBump:configureTexture(THREE,basB.canvas,{srgb:false,repeatX:3,repeatY:3}),
  brassAlbedo:configureTexture(THREE,brA.canvas,{srgb:true,repeatX:4,repeatY:1}),
  brassBump:configureTexture(THREE,brB.canvas,{srgb:false,repeatX:4,repeatY:1}),
  mistAlpha:configureTexture(THREE,mistC.canvas,{srgb:true}),
 };
}

function createEnvironmentTexture(THREE:ThreeLib,renderer:THREE_NS.WebGLRenderer){
 const pmrem=new THREE.PMREMGenerator(renderer);
 pmrem.compileEquirectangularShader();
 const envScene=new THREE.Scene();
 envScene.background=new THREE.Color(0x0b1224);

 const disposables:Array<{dispose:()=>void}>=[];
 const addLightCard=(
  color:number,
  intensity:number,
  pos:[number,number,number],
  scale:[number,number,number],
 )=>{
  const geom=new THREE.PlaneGeometry(scale[0],scale[1]);
  const mat=new THREE.MeshBasicMaterial({color,side:THREE.DoubleSide});
  mat.color.multiplyScalar(intensity);
  const mesh=new THREE.Mesh(geom,mat);
  mesh.position.set(pos[0],pos[1],pos[2]);
  mesh.lookAt(0,0,0);
  envScene.add(mesh);
  disposables.push(geom,mat);
 };

 // Cool lunar overhead studio fill + azure horizon + warm amber palace bounce + crimson rift accent
 addLightCard(0xdbeaff,5.8,[4,18,-10],[18,18,1]);
 addLightCard(0x5278b6,2.8,[-16,7,6],[20,12,1]);
 addLightCard(0xffaa4d,4.2,[9,-4,10],[14,8,1]);
 addLightCard(0xe02e54,2.4,[12,2,-6],[10,8,1]);

 const envRT=pmrem.fromScene(envScene,0.04);
 for(const item of disposables)item.dispose();
 pmrem.dispose();
 return envRT;
}

function buildRibbonGeometry(
 THREE:ThreeLib,
 points:THREE_NS.Vector3[],
 halfWidthStart:number,
 halfWidthEnd:number,
 segments=120,
){
 const curve=new THREE.CatmullRomCurve3(points);
 const positions=new Float32Array((segments+1)*2*3);
 const uvs=new Float32Array((segments+1)*2*2);
 const indices:number[]=[];
 const upHint=new THREE.Vector3(0,0.4,1).normalize();
 const tangent=new THREE.Vector3();
 const binormal=new THREE.Vector3();

 for(let i=0;i<=segments;i++){
  const t=i/segments;
  const p=curve.getPoint(t);
  curve.getTangent(t,tangent).normalize();
  binormal.crossVectors(tangent,upHint);
  if(binormal.lengthSq()<0.001)binormal.set(1,0,0);
  binormal.normalize();

  // Gentle organic spiral wave along ribbon width
  const envelope=Math.sin(Math.PI*Math.min(1,t*1.12));
  const halfW=(halfWidthStart+(halfWidthEnd-halfWidthStart)*t)*(0.38+0.62*envelope);
  const twist=Math.sin(t*7.2)*0.34;
  const offsetX=binormal.x*halfW;
  const offsetY=binormal.y*halfW+twist*halfW*0.35;
  const offsetZ=binormal.z*halfW;

  const baseIdx=i*2;
  positions[baseIdx*3]=p.x-offsetX;
  positions[baseIdx*3+1]=p.y-offsetY;
  positions[baseIdx*3+2]=p.z-offsetZ;
  uvs[baseIdx*2]=t;
  uvs[baseIdx*2+1]=0;

  positions[(baseIdx+1)*3]=p.x+offsetX;
  positions[(baseIdx+1)*3+1]=p.y+offsetY;
  positions[(baseIdx+1)*3+2]=p.z+offsetZ;
  uvs[(baseIdx+1)*2]=t;
  uvs[(baseIdx+1)*2+1]=1;

  if(i<segments){
   const a=baseIdx;
   const b=baseIdx+1;
   const c=baseIdx+2;
   const d=baseIdx+3;
   indices.push(a,b,c,b,d,c);
  }
 }

 const geom=new THREE.BufferGeometry();
 geom.setAttribute('position',new THREE.BufferAttribute(positions,3));
 geom.setAttribute('uv',new THREE.BufferAttribute(uvs,2));
 geom.setIndex(indices);
 geom.computeVertexNormals();
 return geom;
}

function createTerrainMesh(
 THREE:ThreeLib,
 basaltAlbedo:THREE_NS.Texture,
 basaltBump:THREE_NS.Texture,
 options:{
  width:number;
  depth:number;
  segX:number;
  segZ:number;
  seedOffset:number;
  heightFn:(x:number,z:number)=>number;
  snowLine:number;
  receiveShadow?:boolean;
 },
){
 const geom=new THREE.PlaneGeometry(options.width,options.depth,options.segX,options.segZ);
 geom.rotateX(-Math.PI/2);

 const pos=geom.attributes.position as THREE_NS.BufferAttribute;
 for(let i=0;i<pos.count;i++){
  const x=pos.getX(i);
  const z=pos.getZ(i);
  pos.setY(i,options.heightFn(x,z)+ridgedHeight(x+options.seedOffset,z-options.seedOffset)*1.15);
 }
 geom.computeVertexNormals();

 // Vertex colors: dark obsidian cliff faces + luminous frosted snow ledges
 const norm=geom.attributes.normal as THREE_NS.BufferAttribute;
 const colors=new Float32Array(pos.count*3);
 const rockColor=new THREE.Color(0x161b2a);
 const slateColor=new THREE.Color(0x28324a);
 const snowColor=new THREE.Color(0xd2e1f4);
 const tmpColor=new THREE.Color();

 for(let i=0;i<pos.count;i++){
  const y=pos.getY(i);
  const ny=Math.max(0,norm.getY(i));
  const snowFactor=Math.max(
   0,
   Math.min(1,(ny-0.52)*2.6)*Math.min(1,Math.max(0,(y-options.snowLine)*0.32+0.35)),
  );
  const rockMix=fbm2D(pos.getX(i)*0.25+options.seedOffset,pos.getZ(i)*0.25,2);
  tmpColor.copy(rockColor).lerp(slateColor,rockMix*0.85).lerp(snowColor,snowFactor*0.9);
  colors[i*3]=tmpColor.r;
  colors[i*3+1]=tmpColor.g;
  colors[i*3+2]=tmpColor.b;
 }
 geom.setAttribute('color',new THREE.BufferAttribute(colors,3));

 const mat=new THREE.MeshStandardMaterial({
  map:basaltAlbedo,
  bumpMap:basaltBump,
  bumpScale:0.22,
  vertexColors:true,
  roughness:0.78,
  metalness:0.08,
 });

 const mesh=new THREE.Mesh(geom,mat);
 mesh.castShadow=true;
 mesh.receiveShadow=options.receiveShadow!==false;
 return mesh;
}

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

 // User orbit deltas stored separately so switching presets or toggling inspect resets cleanly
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
  let envRT:THREE_NS.WebGLRenderTarget|null=null;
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

   const THREE=await import('three');
   if(cancelled)return;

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
   renderer.toneMappingExposure=1.22;
   renderer.shadowMap.enabled=true;
   renderer.shadowMap.type=THREE.PCFSoftShadowMap;

   scene=new THREE.Scene();
   scene.background=new THREE.Color(0x060913);
   scene.fog=new THREE.FogExp2(0x090f1f,0.0128);

   envRT=createEnvironmentTexture(THREE,renderer);
   scene.environment=envRT.texture;
   scene.environmentIntensity=0.88;

   const maps=createProceduralMaps(THREE);
   const startPreset=HERO_CAMERA_PRESETS[presetRef.current];
   const camera=new THREE.PerspectiveCamera(startPreset.fov,width/Math.max(1,height),0.2,260);

   // =========================================================================
   // LIGHTING RIG (Cold Lunar Key vs Warm Imperial Gold Hearth vs Crimson Rift)
   // =========================================================================
   const hemiLight=new THREE.HemisphereLight(0x5275ab,0x14101d,0.92);
   scene.add(hemiLight);

   const moonKey=new THREE.DirectionalLight(0xcfe2ff,3.25);
   moonKey.position.set(11,22,-14);
   moonKey.target.position.set(4.5,0,0);
   moonKey.castShadow=true;
   moonKey.shadow.mapSize.set(resolved.shadowMapSize,resolved.shadowMapSize);
   moonKey.shadow.camera.near=4;
   moonKey.shadow.camera.far=58;
   moonKey.shadow.camera.left=-18;
   moonKey.shadow.camera.right=18;
   moonKey.shadow.camera.top=18;
   moonKey.shadow.camera.bottom=-14;
   moonKey.shadow.bias=-0.0005;
   moonKey.shadow.normalBias=0.03;
   scene.add(moonKey,moonKey.target);

   const rimFill=new THREE.DirectionalLight(0x5b7fc2,1.15);
   rimFill.position.set(-18,12,16);
   scene.add(rimFill);

   const amberLights:Array<{light:THREE_NS.PointLight;base:number;phase:number}>=[];
   const addAmberLantern=(x:number,y:number,z:number,intensity:number,distance:number,phase:number)=>{
    const light=new THREE.PointLight(0xffa94a,intensity,distance,1.6);
    light.position.set(x,y,z);
    scene!.add(light);
    amberLights.push({light,base:intensity,phase});
    return light;
   };

   const crimsonRiftLight=new THREE.PointLight(0xec3459,6.5,24,1.5);
   crimsonRiftLight.position.set(6.4,5.4,-1.8);
   scene.add(crimsonRiftLight);

   // =========================================================================
   // 1. CUSTOM GLSL SKY DOME (Midnight Stars + Winter Aurora Borealis Ribbons)
   // =========================================================================
   const skyMat=new THREE.ShaderMaterial({
    side:THREE.BackSide,
    depthWrite:false,
    uniforms:{uTime:{value:0}},
    vertexShader:`
     varying vec3 vWorldDir;
     void main(){
      vWorldDir=normalize(position);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
     }
    `,
    fragmentShader:`
     varying vec3 vWorldDir;
     uniform float uTime;
     float hash(vec3 p){
      p=fract(p*0.3183099+0.1);
      p*=17.0;
      return fract(p.x*p.y*p.z*(p.x+p.y+p.z));
     }
     float noise(vec3 x){
      vec3 i=floor(x);
      vec3 f=fract(x);
      f=f*f*(3.0-2.0*f);
      return mix(
       mix(mix(hash(i+vec3(0.0,0.0,0.0)),hash(i+vec3(1.0,0.0,0.0)),f.x),
           mix(hash(i+vec3(0.0,1.0,0.0)),hash(i+vec3(1.0,1.0,0.0)),f.x),f.y),
       mix(mix(hash(i+vec3(0.0,0.0,1.0)),hash(i+vec3(1.0,0.0,1.0)),f.x),
           mix(hash(i+vec3(0.0,1.0,1.0)),hash(i+vec3(1.0,1.0,1.0)),f.x),f.y),f.z);
     }
     void main(){
      vec3 d=normalize(vWorldDir);
      float elev=clamp(d.y*0.5+0.5,0.0,1.0);
      vec3 abyss=vec3(0.022,0.032,0.068);
      vec3 horizon=vec3(0.055,0.088,0.165);
      vec3 zenith=vec3(0.016,0.024,0.052);
      vec3 col=mix(abyss,horizon,smoothstep(0.28,0.52,elev));
      col=mix(col,zenith,smoothstep(0.52,0.92,elev));

      // Subtle aurora band on right-upper sky
      float auroraMask=smoothstep(0.02,0.48,d.y)*smoothstep(-0.4,0.6,d.x);
      float w1=sin(d.x*7.5+uTime*0.18+noise(d*4.5)*2.8);
      float aurora=smoothstep(0.35,0.98,w1)*auroraMask*0.24;
      col+=mix(vec3(0.22,0.54,0.72),vec3(0.46,0.24,0.62),clamp(d.x,0.0,1.0))*aurora;

      // Crisp procedural stars (upper hemisphere only)
      float skyUpper=smoothstep(0.04,0.32,d.y);
      vec3 starGrid=floor(d*240.0);
      float sRand=hash(starGrid);
      if(sRand>0.992){
       vec3 cellFract=fract(d*240.0)-0.5;
       float dist=length(cellFract);
       float twinkle=0.65+0.35*sin(uTime*1.8+sRand*60.0);
       float bright=smoothstep(0.32,0.0,dist)*skyUpper*twinkle*1.35;
       col+=mix(vec3(0.82,0.9,1.0),vec3(1.0,0.9,0.75),fract(sRand*37.0))*bright;
      }

      // Soft silver cloud bank right horizon
      float neb=noise(vec3(d.x*5.0+uTime*0.015,d.y*6.0,d.z*5.0));
      col+=vec3(0.11,0.16,0.28)*pow(neb,2.2)*smoothstep(0.48,0.05,abs(d.y-0.12))*0.55;

      gl_FragColor=vec4(col,1.0);
     }
    `,
   });
   const skyDome=new THREE.Mesh(new THREE.SphereGeometry(140,40,28),skyMat);
   scene.add(skyDome);

   // =========================================================================
   // 2. PIERCED SHATTERED MOON + CELESTIAL SPIRE + BRASS ASTROLABE RINGS
   // =========================================================================
   const moonGroup=new THREE.Group();
   moonGroup.position.set(7.4,11.6,-16.5);
   scene.add(moonGroup);

   const moonMat=new THREE.MeshStandardMaterial({
    map:maps.moonAlbedo,
    bumpMap:maps.moonBump,
    bumpScale:0.32,
    roughness:0.86,
    metalness:0.05,
    emissive:new THREE.Color(0x88a4d4),
    emissiveMap:maps.moonAlbedo,
    emissiveIntensity:0.34,
   });
   const moonMesh=new THREE.Mesh(new THREE.SphereGeometry(9.6,56,42),moonMat);
   moonGroup.add(moonMesh);

   // Atmospheric Fresnel lunar halo
   const haloMat=new THREE.ShaderMaterial({
    transparent:true,
    depthWrite:false,
    blending:THREE.AdditiveBlending,
    side:THREE.BackSide,
    uniforms:{uTime:{value:0}},
    vertexShader:`
     varying vec3 vNormal;
     varying vec3 vViewPos;
     void main(){
      vec4 mv=modelViewMatrix*vec4(position,1.0);
      vViewPos=-mv.xyz;
      vNormal=normalize(normalMatrix*normal);
      gl_Position=projectionMatrix*mv;
     }
    `,
    fragmentShader:`
     varying vec3 vNormal;
     varying vec3 vViewPos;
     uniform float uTime;
     void main(){
      float fresnel=pow(clamp(1.0+dot(normalize(vViewPos),normalize(vNormal)),0.0,1.0),2.8);
      float pulse=0.92+0.08*sin(uTime*0.8);
      gl_FragColor=vec4(0.68,0.82,1.0,fresnel*0.62*pulse);
     }
    `,
   });
   const moonHalo=new THREE.Mesh(new THREE.SphereGeometry(10.55,44,32),haloMat);
   moonGroup.add(moonHalo);

   // Celestial Spire piercing through the Moon's face
   const spireMat=new THREE.MeshStandardMaterial({
    map:maps.basaltAlbedo,
    bumpMap:maps.basaltBump,
    bumpScale:0.16,
    color:0x3c435a,
    roughness:0.42,
    metalness:0.55,
   });
   const brassMat=new THREE.MeshStandardMaterial({
    map:maps.brassAlbedo,
    bumpMap:maps.brassBump,
    bumpScale:0.12,
    metalness:0.9,
    roughness:0.24,
    emissive:new THREE.Color(0x523714),
    emissiveIntensity:0.28,
   });
   const radiantCoreMat=new THREE.MeshBasicMaterial({color:0xfff2d2});

   const celestialSpire=new THREE.Group();
   celestialSpire.position.set(0,-0.4,8.6);
   moonGroup.add(celestialSpire);

   const upperObelisk=new THREE.Mesh(new THREE.CylinderGeometry(0.12,0.58,15.5,8),spireMat);
   upperObelisk.position.y=3.2;
   const lowerObelisk=new THREE.Mesh(new THREE.CylinderGeometry(0.52,0.08,11.0,8),spireMat);
   lowerObelisk.position.y=-7.6;
   const radiantShaft=new THREE.Mesh(new THREE.CylinderGeometry(0.14,0.14,19.5,10),radiantCoreMat);
   radiantShaft.position.set(0,-0.6,0.22);
   const crossBeam=new THREE.Mesh(new THREE.BoxGeometry(5.6,0.22,0.22),brassMat);
   crossBeam.position.set(0,-1.4,0.15);
   const spireHaloRing=new THREE.Mesh(new THREE.TorusGeometry(2.8,0.09,12,64),brassMat);
   spireHaloRing.position.set(0,-1.4,0.1);
   celestialSpire.add(upperObelisk,lowerObelisk,radiantShaft,crossBeam,spireHaloRing);

   // Counter-rotating engraved Imperial Brass Astrolabe Rings orbiting the Celestial Spire
   const astrolabeRingA=new THREE.Mesh(new THREE.TorusGeometry(4.4,0.085,14,80),brassMat);
   astrolabeRingA.position.set(0,-1.2,0.3);
   astrolabeRingA.rotation.set(0.35,0.25,0);
   const astrolabeRingB=new THREE.Mesh(new THREE.TorusGeometry(5.7,0.07,12,92),brassMat);
   astrolabeRingB.position.set(0,-1.2,0.3);
   astrolabeRingB.rotation.set(-0.42,-0.18,0.2);
   celestialSpire.add(astrolabeRingA,astrolabeRingB);

   // Cruciform golden starflare at the Spire heart
   const spireFlareMat=new THREE.ShaderMaterial({
    transparent:true,
    depthWrite:false,
    blending:THREE.AdditiveBlending,
    uniforms:{uTime:{value:0},uColor:{value:new THREE.Color(0xffe6b3)}},
    vertexShader:`
     varying vec2 vUv;
     void main(){
      vUv=uv*2.0-1.0;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
     }
    `,
    fragmentShader:`
     varying vec2 vUv;
     uniform float uTime;
     uniform vec3 uColor;
     void main(){
      float d=length(vUv);
      float core=exp(-d*5.2);
      float crossH=exp(-abs(vUv.y)*24.0)*exp(-abs(vUv.x)*2.4);
      float crossV=exp(-abs(vUv.x)*24.0)*exp(-abs(vUv.y)*1.7);
      float pulse=0.88+0.12*sin(uTime*2.1);
      float alpha=clamp((core+crossH*0.85+crossV*0.95)*pulse,0.0,1.0);
      gl_FragColor=vec4(uColor,alpha*0.92);
     }
    `,
   });
   const spireFlare=new THREE.Mesh(new THREE.PlaneGeometry(7.2,7.2),spireFlareMat);
   spireFlare.position.set(0,-1.4,0.55);
   celestialSpire.add(spireFlare);

   // Companion Crescent Moon upper-far-right
   const companionMoon=new THREE.Mesh(
    new THREE.SphereGeometry(1.75,32,24),
    new THREE.MeshStandardMaterial({
     map:maps.moonAlbedo,
     roughness:0.9,
     color:0xe2ecff,
     emissive:new THREE.Color(0x52698e),
     emissiveIntensity:0.22,
    }),
   );
   companionMoon.position.set(22.5,19.2,-24);
   scene.add(companionMoon);

   // Volumetric Moonlight God-Ray Shafts piercing toward Citadel
   const godRayMat=new THREE.ShaderMaterial({
    transparent:true,
    depthWrite:false,
    side:THREE.DoubleSide,
    blending:THREE.AdditiveBlending,
    uniforms:{uTime:{value:0}},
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
      float radial=sin(vUv.x*3.14159265);
      radial=pow(max(0.0,radial),2.4);
      float lengthFade=smoothstep(0.0,0.22,vUv.y)*smoothstep(1.0,0.18,vUv.y);
      float shimmer=0.78+0.22*sin(vUv.x*14.0+uTime*0.45+vUv.y*4.0);
      float alpha=radial*lengthFade*shimmer*0.11;
      gl_FragColor=vec4(0.76,0.88,1.0,alpha);
     }
    `,
   });
   const rayGroup=new THREE.Group();
   scene.add(rayGroup);
   const rayConfigs=[
    {pos:[5.8,8.5,-9.5],rotZ:-0.26,rotX:0.18,w:9.5,h:28},
    {pos:[9.2,7.6,-10.2],rotZ:-0.14,rotX:0.22,w:7.5,h:26},
    {pos:[1.6,9.2,-8.6],rotZ:-0.36,rotX:0.15,w:6.2,h:25},
   ];
   for(const rc of rayConfigs){
    const ray=new THREE.Mesh(new THREE.PlaneGeometry(rc.w,rc.h),godRayMat);
    ray.position.set(rc.pos[0],rc.pos[1],rc.pos[2]);
    ray.rotation.set(rc.rotX,0.12,rc.rotZ);
    rayGroup.add(ray);
   }

   // =========================================================================
   // 3. TIERED ALPINE OBSIDIAN TERRAIN & FROSTED CLIFF MESAS
   // =========================================================================
   const mainTerrain=createTerrainMesh(THREE,maps.basaltAlbedo,maps.basaltBump,{
    width:54,
    depth:36,
    segX:88,
    segZ:64,
    seedOffset:12.4,
    snowLine:-1.5,
    heightFn:(x,z)=>{
     // Left side slopes down into dark canyon fog so Hero text reads crisply
     const rightSlope=smoothClamp(x,-6,12);
     const peakA=Math.exp(-((x-4.2)*(x-4.2)/26+(z+2.2)*(z+2.2)/18))*4.8;
     const peakB=Math.exp(-((x-11.8)*(x-11.8)/34+(z+4.5)*(z+4.5)/24))*6.2;
     const frontMesa=Math.exp(-((x-5.2)*(x-5.2)/38+(z-4.2)*(z-4.2)/14))*3.2;
     const gorgeCut=Math.exp(-((x-1.8)*(x-1.8)/4.2+(z-1.5)*(z-1.5)/28))*-2.8;
     return -5.2+rightSlope*2.1+peakA+peakB+frontMesa+gorgeCut;
    },
   });
   mainTerrain.position.set(3.5,-2.4,-2.5);
   scene.add(mainTerrain);

   const distantPeaks=createTerrainMesh(THREE,maps.basaltAlbedo,maps.basaltBump,{
    width:95,
    depth:32,
    segX:76,
    segZ:32,
    seedOffset:47.9,
    snowLine:2.8,
    receiveShadow:false,
    heightFn:(x,z)=>{
     const ridge=Math.exp(-((z)*(z)/110));
     const eastBias=smoothClamp(x,-24,26);
     const spire=(Math.sin(x*0.24)*0.5+0.5)*7.2+(Math.cos(x*0.58+1.2)*0.5+0.5)*3.4;
     return -3.2+ridge*(2.8+eastBias*4.2+spire);
    },
   });
   distantPeaks.position.set(10.5,-1.5,-24);
   scene.add(distantPeaks);

   function smoothClamp(v:number,min:number,max:number){
    const t=Math.max(0,Math.min(1,(v-min)/(max-min)));
    return t*t*(3-2*t);
   }

   // =========================================================================
   // 4. IMPERIAL WINTER CITADEL (Bell-Towers, Bridges, Waterfalls, Crimson Banners)
   // =========================================================================
   const citadelGroup=new THREE.Group();
   scene.add(citadelGroup);

   const darkRoofMat=new THREE.MeshStandardMaterial({
    color:0x131722,
    roughness:0.55,
    metalness:0.32,
   });
   const warmLanternMat=new THREE.MeshBasicMaterial({color:0xffcf7d});

   const bannerMat=new THREE.ShaderMaterial({
    side:THREE.DoubleSide,
    uniforms:{uTime:{value:0}},
    vertexShader:`
     varying vec2 vUv;
     uniform float uTime;
     void main(){
      vUv=uv;
      vec3 pos=position;
      float flex=pow(1.0-uv.y,1.35);
      pos.z+=sin(uv.y*9.0-uTime*3.6+position.x*0.8)*0.24*flex;
      pos.x+=cos(uv.y*6.5-uTime*2.8)*0.12*flex;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.0);
     }
    `,
    fragmentShader:`
     varying vec2 vUv;
     void main(){
      vec3 deepCrimson=vec3(0.46,0.05,0.11);
      vec3 scarletEdge=vec3(0.84,0.14,0.22);
      float goldTrim=smoothstep(0.06,0.0,abs(vUv.x-0.5)-0.41);
      float bottomFade=smoothstep(0.0,0.12,vUv.y);
      vec3 col=mix(deepCrimson,scarletEdge,vUv.y*0.65);
      col=mix(col,vec3(0.86,0.68,0.36),goldTrim*0.75);
      if(vUv.y<0.12&&abs(vUv.x-0.5)<(0.12-vUv.y)*2.2)discard;
      gl_FragColor=vec4(col*max(0.55,bottomFade),1.0);
     }
    `,
   });

   const buildGothicTower=(
    x:number,
    y:number,
    z:number,
    radius:number,
    height:number,
    phase:number,
   )=>{
    const g=new THREE.Group();
    g.position.set(x,y,z);

    // Stepped stone foundation plinth
    const plinth=new THREE.Mesh(
     new THREE.CylinderGeometry(radius*1.24,radius*1.38,height*0.24,8),
     spireMat,
    );
    plinth.position.y=height*0.12;
    plinth.castShadow=true;
    plinth.receiveShadow=true;
    g.add(plinth);

    // Main octagonal gothic masonry shaft
    const shaft=new THREE.Mesh(
     new THREE.CylinderGeometry(radius*0.92,radius*1.08,height*0.64,8),
     spireMat,
    );
    shaft.position.y=height*0.52;
    shaft.castShadow=true;
    shaft.receiveShadow=true;
    g.add(shaft);

    // 4 Corner stone buttress ribs + warm golden slit windows
    for(let b=0;b<4;b++){
     const ang=(b*Math.PI)/2+Math.PI/4;
     const rib=new THREE.Mesh(
      new THREE.BoxGeometry(radius*0.24,height*0.68,radius*0.24),
      spireMat,
     );
     rib.position.set(Math.cos(ang)*radius*0.92,height*0.48,Math.sin(ang)*radius*0.92);
     rib.rotation.y=-ang;
     rib.castShadow=true;
     g.add(rib);

     // Slit window glow on tower flanks
     const slit=new THREE.Mesh(
      new THREE.PlaneGeometry(radius*0.18,height*0.14),
      warmLanternMat,
     );
     slit.position.set(Math.cos(b*Math.PI/2)*(radius*0.96),height*0.5,Math.sin(b*Math.PI/2)*(radius*0.96));
     slit.lookAt(Math.cos(b*Math.PI/2)*10,height*0.5,Math.sin(b*Math.PI/2)*10);
     g.add(slit);
    }

    // Open Gothic Belfry Crown with 4 corner pillars + glowing amber lantern core
    const belfryY=height*0.94;
    const lantern=new THREE.Mesh(
     new THREE.CylinderGeometry(radius*0.46,radius*0.5,height*0.22,8),
     warmLanternMat,
    );
    lantern.position.y=belfryY;
    g.add(lantern);

    for(let p=0;p<4;p++){
     const ang=(p*Math.PI)/2+Math.PI/4;
     const col=new THREE.Mesh(
      new THREE.CylinderGeometry(radius*0.12,radius*0.14,height*0.26,6),
      spireMat,
     );
     col.position.set(Math.cos(ang)*radius*0.76,belfryY,Math.sin(ang)*radius*0.76);
     col.castShadow=true;
     g.add(col);
    }

    // Pointed spire roof + brass finial
    const roof=new THREE.Mesh(new THREE.ConeGeometry(radius*1.08,height*0.42,8),darkRoofMat);
    roof.position.y=height*1.24;
    roof.castShadow=true;
    const finial=new THREE.Mesh(new THREE.CylinderGeometry(0.03,0.08,height*0.22,6),brassMat);
    finial.position.y=height*1.52;
    g.add(roof,finial);

    // Royal crimson banner streaming from tower crown
    const banner=new THREE.Mesh(new THREE.PlaneGeometry(radius*0.58,height*0.52,4,14),bannerMat);
    banner.position.set(-radius*1.05,height*0.78,radius*0.35);
    banner.rotation.y=-0.35;
    g.add(banner);

    addAmberLantern(x,y+belfryY,z,5.6,13.5,phase);
    citadelGroup.add(g);
   };

   // 3 Staggered Imperial Citadel Towers matching reference silhouette
   buildGothicTower(4.8,0.8,-1.8,1.15,6.8,0.2);   // Main Grand Belfry
   buildGothicTower(1.2,1.6,-3.8,0.92,5.6,1.7);   // Upper Watch-Keep
   buildGothicTower(9.2,-0.8,0.6,1.02,5.9,3.1);   // Lower Aqueduct Bell-Tower

   // Multi-span Arched Stone Viaduct Bridge between the Citadel Keeps
   const buildViaductSpan=(
    x1:number,
    y1:number,
    z1:number,
    x2:number,
    y2:number,
    z2:number,
    pierCount:number,
   )=>{
    const dx=x2-x1;
    const dy=y2-y1;
    const dz=z2-z1;
    const len=Math.hypot(dx,dy,dz);
    const deck=new THREE.Mesh(new THREE.BoxGeometry(len,0.52,1.25),spireMat);
    deck.position.set((x1+x2)/2,(y1+y2)/2,(z1+z2)/2);
    deck.rotation.y=-Math.atan2(dz,dx);
    deck.rotation.z=Math.atan2(dy,Math.hypot(dx,dz));
    deck.castShadow=true;
    deck.receiveShadow=true;
    citadelGroup.add(deck);

    for(let i=1;i<=pierCount;i++){
     const t=i/(pierCount+1);
     const px=x1+dx*t;
     const py=y1+dy*t;
     const pz=z1+dz*t;
     const pier=new THREE.Mesh(new THREE.BoxGeometry(0.55,6.4,1.15),spireMat);
     pier.position.set(px,py-3.2,pz);
     pier.rotation.y=deck.rotation.y;
     pier.castShadow=true;
     pier.receiveShadow=true;
     citadelGroup.add(pier);

     // Warm bridge brazier
     const brazier=new THREE.Mesh(new THREE.SphereGeometry(0.14,8,8),warmLanternMat);
     brazier.position.set(px,py+0.42,pz+0.56);
     citadelGroup.add(brazier);
    }
    const bridgeBanner=new THREE.Mesh(new THREE.PlaneGeometry(0.68,2.6,4,12),bannerMat);
    bridgeBanner.position.set((x1+x2)/2,(y1+y2)/2-1.4,(z1+z2)/2+0.68);
    citadelGroup.add(bridgeBanner);
   };

   buildViaductSpan(1.4,3.4,-3.4,4.7,2.9,-1.7,2);
   buildViaductSpan(4.8,2.1,-1.5,9.2,1.1,0.5,3);
   buildViaductSpan(9.2,0.5,0.6,14.2,-0.6,-1.2,2);

   // Custom GLSL Animated Cascading Waterfalls
   const waterfallMat=new THREE.ShaderMaterial({
    transparent:true,
    depthWrite:false,
    side:THREE.DoubleSide,
    uniforms:{uTime:{value:0}},
    vertexShader:`
     varying vec2 vUv;
     uniform float uTime;
     void main(){
      vUv=uv;
      vec3 p=position;
      p.z+=sin(uv.y*12.0+uTime*4.0)*0.08;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0);
     }
    `,
    fragmentShader:`
     varying vec2 vUv;
     uniform float uTime;
     float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
     float noise(vec2 x){
      vec2 i=floor(x);
      vec2 f=fract(x);
      f=f*f*(3.0-2.0*f);
      return mix(mix(hash(i),hash(i+vec2(1.0,0.0)),f.x),mix(hash(i+vec2(0.0,1.0)),hash(i+vec2(1.0,1.0)),f.x),f.y);
     }
     void main(){
      float edgeFade=smoothstep(0.0,0.22,vUv.x)*smoothstep(1.0,0.78,vUv.x);
      float endFade=smoothstep(0.0,0.26,vUv.y)*smoothstep(1.0,0.88,vUv.y);
      vec2 flowUv=vec2(vUv.x*8.0,vUv.y*6.5+uTime*1.85);
      float streak1=noise(flowUv);
      float streak2=noise(vec2(vUv.x*16.0,vUv.y*12.0+uTime*2.9));
      float foam=smoothstep(0.32,0.88,streak1*0.65+streak2*0.45);
      vec3 iceBlue=vec3(0.42,0.58,0.76);
      vec3 moonlight=vec3(0.92,0.96,1.0);
      vec3 col=mix(iceBlue,moonlight,foam);
      // Warm amber bounce near crest
      col+=vec3(0.34,0.2,0.08)*smoothstep(0.62,1.0,vUv.y)*0.55;
      gl_FragColor=vec4(col,edgeFade*endFade*(0.42+foam*0.52));
     }
    `,
   });

   const waterfalls=[
    {x:5.3,y:-0.8,z:-1.1,w:1.05,h:6.2,ry:0.15},
    {x:8.5,y:-2.1,z:0.8,w:1.35,h:6.8,ry:-0.12},
    {x:12.6,y:-2.9,z:-0.5,w:0.85,h:5.6,ry:0.2},
   ];
   for(const wf of waterfalls){
    const geom=new THREE.PlaneGeometry(wf.w,wf.h,6,18);
    // Gentle forward arc near top spill lip
    const wp=geom.attributes.position as THREE_NS.BufferAttribute;
    for(let i=0;i<wp.count;i++){
     const wy=wp.getY(i);
     const t=(wy+wf.h*0.5)/wf.h;
     wp.setZ(i,Math.pow(1-t,1.6)*0.65);
    }
    geom.computeVertexNormals();
    const mesh=new THREE.Mesh(geom,waterfallMat);
    mesh.position.set(wf.x,wf.y,wf.z);
    mesh.rotation.y=wf.ry;
    citadelGroup.add(mesh);
   }

   // =========================================================================
   // 5. TWIN RIFT ENERGY RIBBONS (Silver-Frost vs Crimson-Scarlet Clash)
   // =========================================================================
   const createRiftShader=(primary:THREE_NS.Color,core:THREE_NS.Color,speed:number)=>
    new THREE.ShaderMaterial({
     transparent:true,
     depthWrite:false,
     side:THREE.DoubleSide,
     blending:THREE.AdditiveBlending,
     uniforms:{
      uTime:{value:0},
      uPrimary:{value:primary},
      uCore:{value:core},
      uSpeed:{value:speed},
     },
     vertexShader:`
      varying vec2 vUv;
      uniform float uTime;
      uniform float uSpeed;
      void main(){
       vUv=uv;
       vec3 pos=position;
       float wave=sin(uv.x*14.0-uTime*uSpeed*2.2)*0.18*sin(uv.x*3.14159);
       pos.y+=wave;
       gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.0);
      }
     `,
     fragmentShader:`
      varying vec2 vUv;
      uniform float uTime;
      uniform vec3 uPrimary;
      uniform vec3 uCore;
      uniform float uSpeed;
      void main(){
       float across=1.0-abs(vUv.y*2.0-1.0);
       float coreLine=pow(max(0.0,across),3.4);
       float haloSilk=pow(max(0.0,across),1.25);
       float streak=0.55+0.45*sin(vUv.x*28.0-uTime*uSpeed*3.6+vUv.y*5.0);
       float ends=smoothstep(0.0,0.14,vUv.x)*smoothstep(1.0,0.84,vUv.x);
       vec3 col=mix(uPrimary,uCore,coreLine*streak);
       float alpha=(haloSilk*0.42+coreLine*0.88)*streak*ends;
       gl_FragColor=vec4(col,clamp(alpha,0.0,1.0));
      }
     `,
    });

   const frostRibbonMat=createRiftShader(new THREE.Color(0x88bbe8),new THREE.Color(0xf4fbff),1.0);
   const crimsonRibbonMat=createRiftShader(new THREE.Color(0xd11f42),new THREE.Color(0xffb5c2),-1.15);

   const frostRibbonGeom=buildRibbonGeometry(
    THREE,
    [
     new THREE.Vector3(-12.5,11.8,-4.5),
     new THREE.Vector3(-3.2,8.4,-2.0),
     new THREE.Vector3(2.8,6.0,-1.4),
     new THREE.Vector3(6.8,5.1,-1.6),
     new THREE.Vector3(10.8,5.9,-3.2),
    ],
    1.55,
    0.52,
   );
   const crimsonRibbonGeom=buildRibbonGeometry(
    THREE,
    [
     new THREE.Vector3(17.5,2.2,2.6),
     new THREE.Vector3(13.2,3.4,1.1),
     new THREE.Vector3(9.4,4.3,-0.6),
     new THREE.Vector3(6.6,5.0,-1.5),
     new THREE.Vector3(2.6,6.1,-2.9),
    ],
    1.45,
    0.55,
   );

   const frostRibbon=new THREE.Mesh(frostRibbonGeom,frostRibbonMat);
   const crimsonRibbon=new THREE.Mesh(crimsonRibbonGeom,crimsonRibbonMat);
   scene.add(frostRibbon,crimsonRibbon);

   // Collision starburst core where Frost & Crimson arcs meet
   const clashFlareMat=spireFlareMat.clone();
   clashFlareMat.uniforms={
    uTime:{value:0},
    uColor:{value:new THREE.Color(0xffd2d8)},
   };
   const clashFlare=new THREE.Mesh(new THREE.PlaneGeometry(4.8,4.8),clashFlareMat);
   clashFlare.position.set(6.5,5.05,-1.55);
   scene.add(clashFlare);

   // =========================================================================
   // 6. SWIRLING CANYON MIST SEA (Layered Drifting fBm Fog Planes)
   // =========================================================================
   const mistPlanes:Array<{
    mesh:THREE_NS.Mesh;
    baseX:number;
    speed:number;
    phase:number;
   }>=[];
   const mistCount=resolved.tier==='high'?18:resolved.tier==='medium'?12:7;
   for(let i=0;i<mistCount;i++){
    const mat=new THREE.MeshBasicMaterial({
     map:maps.mistAlpha,
     color:i%4===0?0x7c8ea8:0xaec4e0,
     transparent:true,
     opacity:0.22+seeded(2100+i)*0.16,
     depthWrite:false,
    });
    const w=14+seeded(2150+i)*18;
    const mesh=new THREE.Mesh(new THREE.PlaneGeometry(w,w*0.48),mat);
    const baseX=-6+seeded(2200+i)*26;
    const py=-5.6+seeded(2250+i)*3.1;
    const pz=-6+seeded(2300+i)*13;
    mesh.position.set(baseX,py,pz);
    scene.add(mesh);
    mistPlanes.push({
     mesh,
     baseX,
     speed:0.08+seeded(2350+i)*0.14,
     phase:seeded(2400+i)*Math.PI*2,
    });
   }

   // =========================================================================
   // 7. GPU 3D SNOW + GOLDEN EMBER + CRIMSON SPARK PARTICLES
   // =========================================================================
   const pCount=resolved.particles;
   const pPositions=new Float32Array(pCount*3);
   const pPhase=new Float32Array(pCount);
   const pSize=new Float32Array(pCount);
   const pKind=new Float32Array(pCount);
   for(let i=0;i<pCount;i++){
    pPositions[i*3]=(seeded(3000+i*5)-0.4)*42;
    pPositions[i*3+1]=(seeded(3000+i*5+1)-0.25)*26;
    pPositions[i*3+2]=(seeded(3000+i*5+2)-0.5)*28;
    pPhase[i]=seeded(3000+i*5+3)*Math.PI*2;
    pSize[i]=1.8+seeded(3000+i*5+4)*3.6;
    const roll=seeded(3500+i);
    pKind[i]=roll<0.74?0:roll<0.89?1:2; // 0: silver snow, 1: golden ember, 2: crimson spark
   }

   const particleGeom=new THREE.BufferGeometry();
   particleGeom.setAttribute('position',new THREE.BufferAttribute(pPositions,3));
   particleGeom.setAttribute('aPhase',new THREE.BufferAttribute(pPhase,1));
   particleGeom.setAttribute('aSize',new THREE.BufferAttribute(pSize,1));
   particleGeom.setAttribute('aKind',new THREE.BufferAttribute(pKind,1));

   const particleMat=new THREE.ShaderMaterial({
    transparent:true,
    depthWrite:false,
    blending:THREE.AdditiveBlending,
    uniforms:{
     uTime:{value:0},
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
       // Drifting winter snow
       pos.y=mod(pos.y-uTime*(0.75+0.25*sin(aPhase))+14.0,26.0)-10.0;
       pos.x=mod(pos.x+uTime*0.55+sin(uTime*0.6+aPhase)*1.2+21.0,42.0)-19.0;
       vAlpha=0.52;
      }else{
       // Rising golden / crimson embers
       pos.y=mod(pos.y+uTime*(0.65+0.25*cos(aPhase))+10.0,22.0)-8.0;
       pos.x+=sin(uTime*1.3+aPhase)*1.15;
       vAlpha=0.72+0.25*sin(uTime*3.2+aPhase);
      }
      vec4 mv=modelViewMatrix*vec4(pos,1.0);
      gl_PointSize=clamp(aSize*uDpr*(24.0/max(4.0,-mv.z)),1.5,14.0);
      gl_Position=projectionMatrix*mv;
     }
    `,
    fragmentShader:`
     varying float vKind;
     varying float vAlpha;
     void main(){
      float d=length(gl_PointCoord-vec2(0.5))*2.0;
      float disc=smoothstep(1.0,0.0,d);
      disc=pow(disc,1.8);
      vec3 snowCol=vec3(0.84,0.91,1.0);
      vec3 goldCol=vec3(1.0,0.78,0.42);
      vec3 crimsonCol=vec3(1.0,0.34,0.48);
      vec3 col=vKind<0.5?snowCol:(vKind<1.5?goldCol:crimsonCol);
      gl_FragColor=vec4(col,disc*vAlpha);
     }
    `,
   });
   const particles=new THREE.Points(particleGeom,particleMat);
   scene.add(particles);

   // =========================================================================
   // INTERACTIVE CAMERA RIG & POINTER / ORBIT / RESIZE HANDLERS
   // =========================================================================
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
      const delta=(pinchDist-nextDist)*0.045;
      userOrbitRef.current.radiusOffset=Math.max(
       -14,
       Math.min(16,userOrbitRef.current.radiusOffset+delta),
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
     -1.35,
     Math.min(1.35,userOrbitRef.current.yawOffset-dx*0.0046),
    );
    userOrbitRef.current.pitchOffset=Math.max(
     -0.38,
     Math.min(0.46,userOrbitRef.current.pitchOffset+dy*0.0038),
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
     -14,
     Math.min(16,userOrbitRef.current.radiusOffset+e.deltaY*0.015),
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
    if(!renderer)return;
    const w=canvas.clientWidth||window.innerWidth||1440;
    const h=canvas.clientHeight||window.innerHeight||900;
    renderer.setSize(w,h,false);
    camera.aspect=w/Math.max(1,h);
    camera.updateProjectionMatrix();
   };
   if(typeof ResizeObserver==='function'){
    resizeObserver=new ResizeObserver(syncSize);
    resizeObserver.observe(canvas);
   }
   window.addEventListener('resize',syncSize,{passive:true});

   // =========================================================================
   // ANIMATION LOOP (Paused cleanly when tab hidden, zero per-frame allocs)
   // =========================================================================
   let elapsed=1.6;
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
    if(cancelled||hidden||!renderer||!scene)return;
    const dt=Math.min(0.05,Math.max(0.001,(now-lastTime)/1000));
    lastTime=now;
    const motionFactor=inspectRef.current?1:resolved.motionScale;
    elapsed+=dt*motionFactor;

    // Update shaders & mechanical astrolabe animations
    skyMat.uniforms.uTime.value=elapsed;
    haloMat.uniforms.uTime.value=elapsed;
    spireFlareMat.uniforms.uTime.value=elapsed;
    clashFlareMat.uniforms.uTime.value=elapsed;
    godRayMat.uniforms.uTime.value=elapsed;
    bannerMat.uniforms.uTime.value=elapsed;
    waterfallMat.uniforms.uTime.value=elapsed;
    frostRibbonMat.uniforms.uTime.value=elapsed;
    crimsonRibbonMat.uniforms.uTime.value=elapsed;
    particleMat.uniforms.uTime.value=elapsed;

    moonMesh.rotation.y=elapsed*0.012;
    astrolabeRingA.rotation.z=elapsed*0.14;
    astrolabeRingA.rotation.x=0.35+Math.sin(elapsed*0.25)*0.08;
    astrolabeRingB.rotation.y=-elapsed*0.11;
    astrolabeRingB.rotation.z=0.2-elapsed*0.07;

    spireFlare.lookAt(camera.position);
    clashFlare.lookAt(camera.position);

    for(const item of amberLights){
     item.light.intensity=
      item.base*(0.9+0.1*Math.sin(elapsed*3.8+item.phase)+0.06*Math.sin(elapsed*8.7+item.phase*2));
    }
    crimsonRiftLight.intensity=6.2+1.2*Math.sin(elapsed*2.6);

    for(const mist of mistPlanes){
     mist.mesh.position.x=mist.baseX+Math.sin(elapsed*mist.speed+mist.phase)*2.4;
     mist.mesh.lookAt(camera.position.x,mist.mesh.position.y+1.8,camera.position.z);
    }

    // Exponential damped camera interpolation
    const damp=1-Math.exp(-5.4*dt);
    const activePreset=HERO_CAMERA_PRESETS[presetRef.current];
    const isPortrait=camera.aspect<0.85;
    const goalTarget=isPortrait?activePreset.mobileTarget:activePreset.target;
    const goalRadiusBase=isPortrait?activePreset.mobileRadius:activePreset.radius;

    const parallaxYaw=inspectRef.current
     ?userOrbitRef.current.yawOffset
     :(-pointerNX*0.105+Math.sin(elapsed*0.22)*0.025)*motionFactor;
    const parallaxPitch=inspectRef.current
     ?userOrbitRef.current.pitchOffset
     :(pointerNY*0.048+Math.cos(elapsed*0.18)*0.012)*motionFactor;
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
    camera.position.set(cx,cy,cz);
    camera.lookAt(smoothCam.tx,smoothCam.ty,smoothCam.tz);

    renderer.render(scene,camera);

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
     for(const m of mats){
      if(!m)continue;
      const rec=m as unknown as Record<string,unknown>;
      for(const val of Object.values(rec)){
       if(val&&typeof val==='object'&&'isTexture' in val){
        (val as THREE_NS.Texture).dispose();
       }
      }
      m.dispose();
     }
    });
    scene.clear();
   }
   envRT?.dispose();
   renderer?.dispose();
  };
 },[qualityOverride]);

 return <canvas ref={canvasRef} className="opening-3d-canvas" aria-hidden="true"/>;
}
