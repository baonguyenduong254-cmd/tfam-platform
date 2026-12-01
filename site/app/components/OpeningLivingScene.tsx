'use client';

import {useCallback,useState} from 'react';
import ImperialHero3D from './ImperialHero3D';

/** Opening hero renders smooth 3D key-art depth relief + volumetric effects above an instant painted poster fallback; court remains lightweight 2D. */
export default function OpeningLivingScene({scene='opening'}:{scene?:'opening'|'court'}){
 const [threeFailed,setThreeFailed]=useState(false);
 const [threeReady,setThreeReady]=useState(false);

 const handleReady=useCallback(()=>{
  setThreeReady(true);
 },[]);

 const handleFallback=useCallback(()=>{
  setThreeFailed(true);
  setThreeReady(false);
 },[]);

 const show3D=scene==='opening'&&!threeFailed;

 return <div
  className={
   'opening-living-scene '+
   (scene==='court'?'court-living-scene ':'')+
   (show3D&&threeReady?'is-3d-active':'')
  }
  aria-hidden="true"
 >
  <picture key={scene}>
   <img src={scene==='court'?'/overview223/imperial-court.webp':'/art/moonfall-duel-209-6688.jpg'} alt="" fetchPriority="high" decoding="async"/>
  </picture>
  {show3D&&<div className={'opening-3d-stage '+(threeReady?'is-ready':'')}>
   <ImperialHero3D onReady={handleReady} onFallback={handleFallback}/>
  </div>}
 </div>;
}
