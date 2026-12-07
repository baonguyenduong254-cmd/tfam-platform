'use client';

import {useEffect,useRef,useState} from 'react';
import {assetUrl} from '../../lib/media/asset-url';
import MediaImage from './MediaImage';

type Props={
  factionId:string;
  posterSrc:string;
  imgClassName?:string;
  active?:boolean;
  variant?:'overview'|'stage';
};

const VERTEX_SHADER=`
attribute vec2 a_pos;
varying vec2 v_uv;
void main(){
  v_uv=vec2(a_pos.x*0.5+0.5,1.0-(a_pos.y*0.5+0.5));
  gl_Position=vec4(a_pos,0.0,1.0);
}
`;

const FRAGMENT_SHADER=`
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 v_uv;
uniform sampler2D u_scene;
uniform vec2 u_res;
uniform vec2 u_imgSize;
uniform vec2 u_objPos;
uniform vec2 u_pointer;
uniform float u_time;

float hash(vec2 p){
  vec3 q=fract(vec3(p.xyx)*0.1031);
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}

float noise(vec2 p){
  vec2 i=floor(p),f=fract(p);
  f=f*f*(3.0-2.0*f);
  return mix(mix(hash(i),hash(i+vec2(1.0,0.0)),f.x),
             mix(hash(i+vec2(0.0,1.0)),hash(i+vec2(1.0,1.0)),f.x),f.y);
}

float fbm(vec2 p){
  return 0.62*noise(p)+0.38*noise(p*2.13+vec2(5.2,1.7));
}

float snowLayer(vec2 uv,float scale,float speed,float time,vec2 tilt){
  vec2 p=uv*scale+vec2(-time*speed*0.44+tilt.x,-time*speed+tilt.y);
  p.x+=sin(uv.y*6.5+time*0.75)*0.24;
  vec2 id=floor(p),gv=fract(p)-0.5;
  float h=hash(id);
  float size=mix(0.08,0.22,fract(h*17.3));
  vec2 offset=vec2(fract(h*41.7)-0.5,fract(h*83.1)-0.5)*0.48;
  float d=length(gv-offset);
  return smoothstep(size,0.0,d)*step(0.66,h);
}

float emberLayer(vec2 uv,float time){
  vec2 p=vec2(uv.x*18.0+sin(time*0.5+uv.y*5.0)*0.28,uv.y*12.0+time*0.75);
  vec2 id=floor(p),gv=fract(p)-0.5;
  float h=hash(id+19.4);
  vec2 offset=vec2(fract(h*29.1)-0.5,fract(h*61.9)-0.5)*0.55;
  float d=length(gv-offset);
  float pulse=0.45+0.55*sin(time*2.9+h*24.0);
  float zone=smoothstep(0.32,0.58,uv.y)*(1.0-smoothstep(0.68,0.92,uv.y))*smoothstep(0.35,0.82,uv.x);
  return smoothstep(0.14,0.0,d)*step(0.84,h)*pulse*zone;
}

void main(){
  float viewAspect=u_res.x/max(u_res.y,1.0);
  float imgAspect=u_imgSize.x/max(u_imgSize.y,1.0);
  vec2 span=viewAspect>imgAspect
    ?vec2(1.0,imgAspect/viewAspect)
    :vec2(viewAspect/imgAspect,1.0);
  vec2 uv=u_objPos*(1.0-span)+v_uv*span;

  vec3 base=texture2D(u_scene,clamp(uv,0.002,0.998)).rgb;

  // 1. Tattered crimson Castilian flag (upper-right bastion, hoist pinned at x=0.855)
  float flagZone=smoothstep(0.852,0.875,uv.x)*(1.0-smoothstep(0.972,0.995,uv.x))
                *smoothstep(0.11,0.14,uv.y)*(1.0-smoothstep(0.32,0.36,uv.y));
  float chromaMask=smoothstep(0.04,0.20,base.r-base.b);
  float flagPin=smoothstep(0.855,0.965,uv.x);
  float flagMask=flagZone*chromaMask;
  float flagWaveA=sin((uv.x-0.855)*68.0-u_time*3.3+uv.y*14.0);
  float flagWaveB=sin((uv.x-0.855)*122.0-u_time*5.1-uv.y*22.0)*0.42;
  float flagWave=(flagWaveA+flagWaveB)*flagPin*flagMask;

  // 2. Dark harbor water reflection & lantern shimmer (below quay waterline, skipping foreground stone)
  float quayCut=smoothstep(0.74+uv.x*0.44,0.775+uv.x*0.44,uv.y);
  float waterMask=smoothstep(0.625,0.655,uv.y)*(1.0-quayCut);
  float depthFactor=smoothstep(0.63,0.98,uv.y);
  float rippleA=sin(uv.y*135.0-u_time*2.2+uv.x*16.0);
  float rippleB=sin(uv.y*240.0+u_time*1.7-uv.x*29.0)*0.45;
  float ripple=(rippleA+rippleB)*waterMask*(0.35+0.65*depthFactor);

  // Subtle galleon rigging sway (moored ships on left quay)
  float shipZone=smoothstep(0.15,0.19,uv.x)*(1.0-smoothstep(0.31,0.345,uv.x))
                *smoothstep(0.38,0.42,uv.y)*(1.0-smoothstep(0.615,0.64,uv.y));
  float shipRock=sin(u_time*0.95+uv.x*8.0)*0.0014*shipZone*(1.0-smoothstep(0.42,0.63,uv.y));

  vec2 sampleUv=uv;
  sampleUv.y+=flagWave*0.0055;
  sampleUv.x+=flagWave*0.0024+ripple*0.0026+shipRock;
  sampleUv.y+=ripple*0.0012;

  vec3 color=texture2D(u_scene,clamp(sampleUv,0.002,0.998)).rgb;

  // Flag cloth fold lighting
  color*=(1.0+flagWave*0.14);

  // Water golden reflection glint & cool moonlight wave crease
  float warmMask=smoothstep(0.08,0.34,color.r-color.b)*smoothstep(0.22,0.62,color.r);
  float glintWave=smoothstep(0.45,1.0,rippleA*0.5+0.5)*waterMask;
  color+=vec3(0.95,0.64,0.24)*glintWave*warmMask*0.24;
  color*=1.0+ripple*0.045;

  // 3. Fortress rampart windows & central sea-gate lantern subtle flicker
  float rampartZone=smoothstep(0.31,0.36,uv.x)*(1.0-smoothstep(0.80,0.84,uv.x))
                   *smoothstep(0.32,0.36,uv.y)*(1.0-smoothstep(0.63,0.66,uv.y));
  float lanternGlow=warmMask*rampartZone;
  float flicker=sin(u_time*4.7+uv.x*42.0)*0.055+sin(u_time*8.3+uv.y*61.0)*0.035;
  color+=color*lanternGlow*flicker*1.5;

  // 4. Slow rolling cold mist across left mountain peak & bay
  vec2 aspectUv=vec2(uv.x*imgAspect,uv.y);
  vec2 par=(u_pointer-0.5)*0.08;
  float mistField=fbm(vec2(aspectUv.x*2.4-u_time*0.052,aspectUv.y*3.1+u_time*0.012));
  float mistRegion=(1.0-smoothstep(0.18,0.68,uv.x))*smoothstep(0.10,0.26,uv.y)*(1.0-smoothstep(0.48,0.64,uv.y));
  float mist=smoothstep(0.38,0.82,mistField)*mistRegion*0.19;

  // 5. Two-layer diagonal snow flurries + delicate warm harbor embers
  float snowA=snowLayer(aspectUv,14.5,0.92,u_time,par);
  float snowB=snowLayer(aspectUv+vec2(3.7,1.4),22.5,1.42,u_time,par*1.6)*0.72;
  float embers=emberLayer(aspectUv,u_time);

  color+=vec3(0.66,0.77,0.88)*mist;
  color+=vec3(0.84,0.92,0.99)*(snowA+snowB)*0.52;
  color+=vec3(1.0,0.70,0.32)*embers*0.85;

  gl_FragColor=vec4(clamp(color,0.0,1.0),1.0);
}
`;

function createSceneRenderer(canvas:HTMLCanvasElement){
  const gl=canvas.getContext('webgl',{alpha:false,antialias:false});
  if(!gl)return null;
  const program=gl.createProgram();
  if(!program)return null;
  for(const [type,src] of [[gl.VERTEX_SHADER,VERTEX_SHADER],[gl.FRAGMENT_SHADER,FRAGMENT_SHADER]] as const){
    const sh=gl.createShader(type);
    if(!sh){gl.deleteProgram(program);return null;}
    gl.shaderSource(sh,src);
    gl.compileShader(sh);
    if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS)){
      gl.deleteShader(sh);
      gl.deleteProgram(program);
      return null;
    }
    gl.attachShader(program,sh);
    gl.deleteShader(shaderSafe(sh));
  }
  function shaderSafe(s:WebGLShader){return s;}
  gl.linkProgram(program);
  const buffer=gl.getProgramParameter(program,gl.LINK_STATUS)?gl.createBuffer():null;
  const texture=buffer?gl.createTexture():null;
  if(!buffer||!texture){
    if(buffer)gl.deleteBuffer(buffer);
    if(texture)gl.deleteTexture(texture);
    gl.deleteProgram(program);
    return null;
  }

  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  const aPos=gl.getAttribLocation(program,'a_pos');
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos,2,gl.FLOAT,false,0,0);

  const uScene=gl.getUniformLocation(program,'u_scene');
  const uRes=gl.getUniformLocation(program,'u_res');
  const uImgSize=gl.getUniformLocation(program,'u_imgSize');
  const uObjPos=gl.getUniformLocation(program,'u_objPos');
  const uPointer=gl.getUniformLocation(program,'u_pointer');
  const uTime=gl.getUniformLocation(program,'u_time');

  return {
    upload(img:HTMLImageElement){
      gl.bindTexture(gl.TEXTURE_2D,texture);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
    },
    draw(imgW:number,imgH:number,ox:number,oy:number,px:number,py:number,time:number){
      gl.viewport(0,0,canvas.width,canvas.height);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D,texture);
      gl.uniform1i(uScene,0);
      gl.uniform2f(uRes,canvas.width,canvas.height);
      gl.uniform2f(uImgSize,imgW,imgH);
      gl.uniform2f(uObjPos,ox,oy);
      gl.uniform2f(uPointer,px,py);
      gl.uniform1f(uTime,time);
      gl.drawArrays(gl.TRIANGLES,0,3);
    },
    dispose(){
      gl.deleteTexture(texture);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
    },
  };
}

function create2dOverlay(canvas:HTMLCanvasElement){
  const ctx=canvas.getContext('2d');
  if(!ctx)return null;
  const flakes=Array.from({length:38},(_,i)=>({
    x:((i*73)%100)/100,
    y:((i*37)%100)/100,
    r:0.9+(i%3)*0.55,
    sp:0.06+(i%5)*0.025,
    warm:i%9===0,
  }));
  return {
    draw(px:number,py:number,time:number){
      const w=canvas.width,h=canvas.height;
      ctx.clearRect(0,0,w,h);
      for(const f of flakes){
        const sx=((f.x+time*f.sp*(f.warm?-0.08:0.32)+(px-0.5)*0.03)%1+1)%1;
        const sy=((f.y+time*f.sp*(f.warm?-0.55:1)+(py-0.5)*0.02)%1+1)%1;
        ctx.fillStyle=f.warm?'rgba(255,184,96,0.5)':'rgba(218,234,250,0.44)';
        ctx.beginPath();
        ctx.arc(sx*w,sy*h,f.r*(w/1200+0.6),0,Math.PI*2);
        ctx.fill();
      }
    },
    dispose(){},
  };
}

export default function FactionLivingBackdrop({
  factionId,
  posterSrc,
  imgClassName='',
  active=true,
  variant='overview',
}:Props){
  const wrapRef=useRef<HTMLDivElement>(null);
  const parallaxRef=useRef<HTMLDivElement>(null);
  const canvasRef=useRef<HTMLCanvasElement>(null);
  const pointer=useRef({tx:0.5,ty:0.5,cx:0.5,cy:0.5});
  const [webglReady,setWebglReady]=useState(false);

  useEffect(()=>{
    setWebglReady(false);
    const canvas=canvasRef.current,wrap=wrapRef.current;
    if(!canvas||!wrap)return;
    const glRenderer=createSceneRenderer(canvas);
    const overlayRenderer=glRenderer?null:create2dOverlay(canvas);
    if(!glRenderer&&!overlayRenderer)return;

    const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
    const objPos=variant==='stage'?[0.62,0.36]:[0.56,0.36];
    let cancelled=false,uploaded=false,imgW=1024,imgH=576,raf=0,elapsed=0,last:number|undefined;

    const sizeCanvas=()=>{
      const rect=wrap.getBoundingClientRect();
      const dpr=Math.min(window.devicePixelRatio||1,1.5);
      const pw=Math.max(1,Math.floor(rect.width*dpr));
      const ph=Math.max(1,Math.floor(rect.height*dpr));
      if(canvas.width!==pw)canvas.width=pw;
      if(canvas.height!==ph)canvas.height=ph;
    };
    sizeCanvas();
    const ro=new ResizeObserver(sizeCanvas);
    ro.observe(wrap);

    const tick=(now:number)=>{
      raf=0;
      if(cancelled||document.hidden||!active)return;
      if(glRenderer&&!uploaded)return;
      const dt=last===undefined?16:Math.min(now-last,48);
      last=now;
      elapsed+=(dt/1000)*(reduced.matches?0.42:1);
      const p=pointer.current;
      p.cx+=(p.tx-p.cx)*Math.min(1,dt/140);
      p.cy+=(p.ty-p.cy)*Math.min(1,dt/140);
      if(parallaxRef.current){
        const ox=reduced.matches?0:(0.5-p.cx)*16;
        const oy=reduced.matches?0:(0.5-p.cy)*10;
        parallaxRef.current.style.transform=`translate3d(${ox.toFixed(2)}px,${oy.toFixed(2)}px,0) scale(1.035)`;
      }
      if(glRenderer){
        glRenderer.draw(imgW,imgH,objPos[0],objPos[1],p.cx,p.cy,elapsed%1024);
      }else{
        overlayRenderer?.draw(p.cx,p.cy,elapsed%1024);
      }
      raf=requestAnimationFrame(tick);
    };

    const schedule=()=>{
      if(!raf&&!document.hidden&&active&&(!glRenderer||uploaded)){
        raf=requestAnimationFrame(tick);
      }
    };

    if(glRenderer){
      const img=new Image();
      img.crossOrigin='anonymous';
      img.onload=()=>{
        if(cancelled)return;
        try{
          imgW=img.naturalWidth||1024;
          imgH=img.naturalHeight||576;
          glRenderer.upload(img);
          uploaded=true;
          setWebglReady(true);
          schedule();
        }catch{
          setWebglReady(false);
        }
      };
      img.onerror=()=>setWebglReady(false);
      img.src=assetUrl(posterSrc);
    }else{
      schedule();
    }

    const onVis=()=>{if(document.hidden||!active){cancelAnimationFrame(raf);raf=0;last=undefined;}else schedule();};
    const onMove=(e:globalThis.PointerEvent)=>{
      if(e.pointerType==='touch')return;
      const rect=wrap.getBoundingClientRect();
      if(!rect.width||!rect.height)return;
      pointer.current.tx=Math.max(0,Math.min(1,(e.clientX-rect.left)/rect.width));
      pointer.current.ty=Math.max(0,Math.min(1,(e.clientY-rect.top)/rect.height));
    };
    const resetPointer=()=>{pointer.current.tx=0.5;pointer.current.ty=0.5;};

    document.addEventListener('visibilitychange',onVis);
    window.addEventListener('pointermove',onMove,{passive:true});
    window.addEventListener('blur',resetPointer);

    return()=>{
      cancelled=true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      document.removeEventListener('visibilitychange',onVis);
      window.removeEventListener('pointermove',onMove);
      window.removeEventListener('blur',resetPointer);
      glRenderer?.dispose();
      overlayRenderer?.dispose();
    };
  },[active,posterSrc,variant,factionId]);

  return <div ref={wrapRef} className={'living-backdrop-wrap is-'+variant} data-faction={factionId} data-webgl={webglReady?'on':'off'}>
   <div ref={parallaxRef} className="living-backdrop-parallax">
    <MediaImage className={['living-backdrop-poster',imgClassName].filter(Boolean).join(' ')} src={posterSrc} alt="" width={1920} height={1080} fetchPriority="high"/>
    <canvas ref={canvasRef} className={(webglReady?'living-scene-canvas is-ready ':'living-atmosphere-canvas ')+(imgClassName||'').trim()} aria-hidden="true"/>
   </div>
  </div>;
}
