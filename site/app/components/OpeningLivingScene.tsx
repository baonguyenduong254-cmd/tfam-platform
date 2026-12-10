'use client';

import {useCallback,useEffect,useRef,useState} from 'react';
import {media} from '../../lib/media/asset-url';

const HERO_POSTER=media.video('backgrounds/tfam-hero-poster-4k.webp');
const HERO_4K_WEBM=media.video('backgrounds/tfam-hero-4k.webm');
const HERO_4K_MP4=media.video('backgrounds/tfam-hero-4k.mp4');
const HERO_1080P_WEBM=media.video('backgrounds/tfam-hero-1080p.webm');
const HERO_1080P_MP4=media.video('backgrounds/tfam-hero-1080p.mp4');

/** Opening hero renders the pre-rendered 2.5D living 4K/1080p video loop over an instant 4K WebP poster; court remains lightweight 2D. */
export default function OpeningLivingScene({scene='opening'}:{scene?:'opening'|'court'}){
 const [videoFailed,setVideoFailed]=useState(false);
 const [videoReady,setVideoReady]=useState(false);
 const videoRef=useRef<HTMLVideoElement>(null);

 const handleReady=useCallback(()=>{
  setVideoReady(true);
 },[]);

 const handleFallback=useCallback(()=>{
  setVideoFailed(true);
  setVideoReady(false);
 },[]);

 const showVideo=scene==='opening'&&!videoFailed;

 useEffect(()=>{
  if(!showVideo)return;
  const el=videoRef.current;
  if(!el)return;
  el.muted=true;
  el.defaultMuted=true;
  const applyRate=()=>{
   const reduced=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
   el.playbackRate=reduced?0.5:1;
  };
  if(el.readyState>=2){
   setVideoReady(true);
  }
  const syncPlayback=()=>{
   if(document.hidden){
    el.pause();
   }else{
    applyRate();
    el.play().catch(()=>{});
   }
  };
  syncPlayback();
  document.addEventListener('visibilitychange',syncPlayback);
  return()=>{
   document.removeEventListener('visibilitychange',syncPlayback);
   el.pause();
  };
 },[showVideo]);

 return <div
  className={
   'opening-living-scene '+
   (scene==='court'?'court-living-scene ':'')+
   (showVideo&&videoReady?'is-3d-active':'')
  }
  aria-hidden="true"
 >
  <picture key={scene}>
   <img src={scene==='court'?'/overview223/imperial-court.webp':HERO_POSTER} alt="" fetchPriority="high" decoding="async"/>
  </picture>
  {showVideo&&<video
   ref={videoRef}
   className={'opening-hero-video '+(videoReady?'is-ready':'')}
   autoPlay
   loop
   muted
   playsInline
   preload="auto"
   poster={HERO_POSTER}
   disablePictureInPicture
   onLoadedData={handleReady}
   onPlaying={handleReady}
   onError={handleFallback}
  >
   <source src={HERO_4K_WEBM} type="video/webm" media="(min-width: 1280px)"/>
   <source src={HERO_4K_MP4} type="video/mp4" media="(min-width: 1280px)"/>
   <source src={HERO_1080P_WEBM} type="video/webm"/>
   <source src={HERO_1080P_MP4} type="video/mp4" onError={handleFallback}/>
  </video>}
 </div>;
}
