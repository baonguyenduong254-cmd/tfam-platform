'use client';

import {useCallback,useState} from 'react';
import ImperialHero3D from './ImperialHero3D';
import type {HeroCameraPresetId} from '../../lib/engine/hero3d-config';
import type {Quality} from '../../lib/engine/quality';

type OpeningLivingSceneProps={
 scene?:'opening'|'court';
 inspectMode?:boolean;
 cameraPreset?:HeroCameraPresetId;
 qualityOverride?:Quality|'auto';
 onThreeReady?:(ready:boolean)=>void;
};

/** Opening hero renders real-time 3D WebGL PBR above an instant painted poster fallback; court remains lightweight 2D. */
export default function OpeningLivingScene({
 scene='opening',
 inspectMode=false,
 cameraPreset='overlook',
 qualityOverride='auto',
 onThreeReady,
}:OpeningLivingSceneProps){
 const [threeFailed,setThreeFailed]=useState(false);
 const [threeReady,setThreeReady]=useState(false);

 const handleReady=useCallback(()=>{
  setThreeReady(true);
  onThreeReady?.(true);
 },[onThreeReady]);

 const handleFallback=useCallback(()=>{
  setThreeFailed(true);
  setThreeReady(false);
  onThreeReady?.(false);
 },[onThreeReady]);

 const show3D=scene==='opening'&&!threeFailed;

 return <div
  className={
   'opening-living-scene '+
   (scene==='court'?'court-living-scene ':'')+
   (show3D&&threeReady?'is-3d-active ':'')+
   (show3D&&inspectMode?'is-3d-interactive':'')
  }
  aria-hidden={!inspectMode}
 >
  <picture key={scene}>
   <img src={scene==='court'?'/overview223/imperial-court.webp':'/art/moonfall-duel-209-6688.jpg'} alt="" fetchPriority="high" decoding="async"/>
  </picture>
  {show3D&&<div className={'opening-3d-stage '+(threeReady?'is-ready':'')}>
   <ImperialHero3D
    inspectMode={inspectMode}
    preset={cameraPreset}
    qualityOverride={qualityOverride}
    onReady={handleReady}
    onFallback={handleFallback}
   />
  </div>}
 </div>;
}
