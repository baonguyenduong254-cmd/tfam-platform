'use client';

import {useEffect,useRef,useState,type CSSProperties,type PointerEvent} from 'react';
import {assetUrl} from '../../lib/media/asset-url';

type Props={
  src:string;
  className?:string;
  alt?:string;
  width?:number;
  height?:number;
  style?:CSSProperties;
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
uniform sampler2D u_tex;
uniform float u_time;
uniform float u_hover;
uniform vec2 u_pointer;

void main(){
  float pin=smoothstep(0.02,0.92,v_uv.x);
  float waveA=sin(v_uv.x*10.5-u_time*2.6+v_uv.y*2.4);
  float waveB=sin(v_uv.x*19.0-u_time*4.1-v_uv.y*3.6)*0.45;
  float ripple=(waveA+waveB)*pin;
  vec2 uv=vec2(
    clamp(v_uv.x+ripple*0.0085,0.002,0.998),
    clamp(v_uv.y+ripple*0.022,0.002,0.998)
  );
  vec4 tex=texture2D(u_tex,uv);
  float shade=1.0+ripple*0.14;
  float goldSpot=smoothstep(0.42,0.95,max(tex.r,tex.g*0.92))*(1.0-tex.b*0.6);
  float sheenBand=exp(-pow((v_uv.x-fract(u_time*0.26)*1.4+0.2)*5.0,2.0));
  float glint=(0.22+0.78*u_hover)*goldSpot*(sheenBand+exp(-length(v_uv-u_pointer)*4.5)*0.65);
  vec3 lit=tex.rgb*shade+vec3(1.0,0.88,0.56)*glint*0.42;
  gl_FragColor=vec4(clamp(lit,0.0,1.0),tex.a);
}
`;

export default function FactionFlagCloth({src,className='',alt='',width=320,height=220,style}:Props){
  const wrapRef=useRef<HTMLSpanElement>(null);
  const canvasRef=useRef<HTMLCanvasElement>(null);
  const hoverState=useRef({target:0,current:0,px:0.5,py:0.5});
  const [webglReady,setWebglReady]=useState(false);

  useEffect(()=>{
    const wrap=wrapRef.current,canvas=canvasRef.current;
    if(!wrap||!canvas)return;
    const gl=canvas.getContext('webgl',{alpha:true,premultipliedAlpha:true});
    if(!gl)return;

    const program=gl.createProgram();
    if(!program)return;
    for(const [type,code] of [[gl.VERTEX_SHADER,VERTEX_SHADER],[gl.FRAGMENT_SHADER,FRAGMENT_SHADER]] as const){
      const sh=gl.createShader(type);
      if(!sh){gl.deleteProgram(program);return;}
      gl.shaderSource(sh,code);
      gl.compileShader(sh);
      if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS)){
        gl.deleteShader(sh);
        gl.deleteProgram(program);
        return;
      }
      gl.attachShader(program,sh);
      gl.deleteShader(sh);
    }
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS)){
      gl.deleteProgram(program);
      return;
    }

    const buffer=gl.createBuffer();
    const texture=gl.createTexture();
    if(!buffer||!texture){
      if(buffer)gl.deleteBuffer(buffer);
      if(texture)gl.deleteTexture(texture);
      gl.deleteProgram(program);
      return;
    }

    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
    const aPos=gl.getAttribLocation(program,'a_pos');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos,2,gl.FLOAT,false,0,0);

    const uTex=gl.getUniformLocation(program,'u_tex');
    const uTime=gl.getUniformLocation(program,'u_time');
    const uHover=gl.getUniformLocation(program,'u_hover');
    const uPointer=gl.getUniformLocation(program,'u_pointer');

    let cancelled=false,uploaded=false,visible=true,raf=0,elapsed=0,last:number|undefined;
    const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');

    const resize=()=>{
      const rect=wrap.getBoundingClientRect();
      const dpr=Math.min(window.devicePixelRatio||1,1.5);
      const pw=Math.max(2,Math.round(rect.width*dpr));
      const ph=Math.max(2,Math.round(rect.height*dpr));
      if(canvas.width!==pw)canvas.width=pw;
      if(canvas.height!==ph)canvas.height=ph;
    };
    resize();
    const ro=new ResizeObserver(resize);
    ro.observe(wrap);

    const io=new IntersectionObserver(entries=>{
      visible=entries[0]?.isIntersecting??true;
      if(visible&&uploaded&&!document.hidden&&!raf)raf=requestAnimationFrame(draw);
    });
    io.observe(wrap);

    const draw=(now:number)=>{
      raf=0;
      if(cancelled||!uploaded||!visible||document.hidden)return;
      const dt=last===undefined?16:Math.min(now-last,48);
      last=now;
      elapsed+=(dt/1000)*(reduced.matches?0.35:1);
      const hs=hoverState.current;
      hs.current+=(hs.target-hs.current)*Math.min(1,dt/120);
      gl.viewport(0,0,canvas.width,canvas.height);
      gl.clearColor(0,0,0,0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D,texture);
      gl.uniform1i(uTex,0);
      gl.uniform1f(uTime,elapsed%1024);
      gl.uniform1f(uHover,hs.current);
      gl.uniform2f(uPointer,hs.px,hs.py);
      gl.drawArrays(gl.TRIANGLES,0,3);
      raf=requestAnimationFrame(draw);
    };

    const img=new Image();
    img.crossOrigin='anonymous';
    img.onload=()=>{
      if(cancelled)return;
      try{
        gl.bindTexture(gl.TEXTURE_2D,texture);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
        uploaded=true;
        setWebglReady(true);
        if(!document.hidden&&visible&&!raf)raf=requestAnimationFrame(draw);
      }catch{
        setWebglReady(false);
      }
    };
    img.onerror=()=>setWebglReady(false);
    img.src=assetUrl(src);

    const onVis=()=>{
      if(document.hidden){cancelAnimationFrame(raf);raf=0;last=undefined;}
      else if(uploaded&&visible&&!raf)raf=requestAnimationFrame(draw);
    };
    document.addEventListener('visibilitychange',onVis);

    return()=>{
      cancelled=true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener('visibilitychange',onVis);
      gl.deleteTexture(texture);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
    };
  },[src]);

  function onPointerMove(e:PointerEvent<HTMLSpanElement>){
    if(e.pointerType==='touch')return;
    const rect=e.currentTarget.getBoundingClientRect();
    hoverState.current.target=1;
    if(rect.width&&rect.height){
      hoverState.current.px=Math.max(0,Math.min(1,(e.clientX-rect.left)/rect.width));
      hoverState.current.py=Math.max(0,Math.min(1,(e.clientY-rect.top)/rect.height));
    }
  }

  return <span ref={wrapRef} className={['flag-cloth-wrap',className].filter(Boolean).join(' ')} style={style} data-webgl={webglReady?'on':'off'} onPointerEnter={onPointerMove} onPointerMove={onPointerMove} onPointerLeave={()=>{hoverState.current.target=0;}}>
   <img className={'flag-cloth-base'+(webglReady?' is-under-webgl':'')} src={assetUrl(src)} alt={alt} width={width} height={height} decoding="async"/>
   <canvas ref={canvasRef} className={'flag-cloth-canvas'+(webglReady?' is-ready':'')} aria-hidden="true"/>
  </span>;
}
