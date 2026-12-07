'use client';
import {AnimatePresence,MotionConfig,motion,useReducedMotion,type Variants} from 'motion/react';
import ImperialPhysicalCard from './ImperialPhysicalCard';
import {useEffect,useId,useMemo,useRef,useState,type CSSProperties,type MouseEvent,type ReactNode,type TouchEvent,type WheelEvent} from 'react';
import {ArrowLeft,ArrowRight,ArrowUpRight,ChevronRight} from 'lucide-react';
import {canonicalCharacterArtwork,canonicalCharacterRole,canonicalCharacters} from '../../lib/canonical-characters';
import {courtGroup} from '../../lib/character-attributes';
import {characterNameGradientStyle,resolveCharacterVfx} from '../../lib/character-vfx';
import {landmarkArtwork} from '../../lib/artwork-presentation';
import {presentationPunctuation} from '../../lib/presentation-punctuation';
import {factionTaglines} from '../../lib/faction-taglines';
import {sceneArt} from '../../lib/faction-scene';
import {playBrassClick} from '../../lib/tactile-sfx';
import featuredMilitary from '../../lib/featured-military.json';
import {traitArtwork} from '../../lib/trait-art';
import {unitIllustration} from '../../lib/unit-art';
import {militaryCutout} from '../../lib/military-cutouts';
import {rosterIconPath} from './CharacterRosterIcon';
import MediaImage from './MediaImage';
import '../national-standards.css';
import '../overview-empire.css';

type R=Record<string,any>;
type Props={
 faction:R;
 year?:string;
 regions?:number;
 characters:R[];
 units:R[];
 previousFaction?:R;
 nextFaction?:R;
 onSelectFaction:(id:string)=>void;
 onReturn:()=>void;
 onRoomNavigation:(event:MouseEvent<HTMLElement>)=>void;
 onCharacter:(c:R)=>void;
 onUnit:(u:R)=>void;
 onDestination:(s:string)=>void;
 onMilitaryUnit:(s:string)=>void;
 onLandmark?:(s:string)=>void;
};

const local=(record:R,key:string)=>presentationPunctuation(record[key+'_en']||record[key]||(key==='name'?record.name_native:'')||'');
const monumentCache=new Map<string,R[]>();
export const SCREEN_LABELS=['Empire','Doctrine','Court','Landmarks','Forces','Realms'] as const;

export function clampScreen(index:number){
 return Math.max(0,Math.min(SCREEN_LABELS.length-1,index));
}

type WheelGesture={delta:number;last:number;lockedUntil:number;latched:number};
const initialWheel:WheelGesture={delta:0,last:-Infinity,lockedUntil:0,latched:0};

export function overviewWheelStep(gesture:WheelGesture,delta:number,now:number){
 const sign=Math.sign(delta);
 const quiet=now-gesture.last>180;
 const latched=quiet||sign!==gesture.latched?0:gesture.latched;
 const next={...gesture,delta:0,last:now,latched};
 if(!sign||now<gesture.lockedUntil||latched)return {gesture:next,step:0};
 next.delta=(quiet||Math.sign(gesture.delta)!==sign?0:gesture.delta)+delta;
 if(Math.abs(next.delta)<45)return {gesture:next,step:0};
 return {gesture:{delta:0,last:now,lockedUntil:now+640,latched:sign},step:sign};
}

function canScroll(target:EventTarget|null,deck:HTMLElement,direction:number){
 for(let element=target instanceof Element?target:null;element&&element!==deck;element=element.parentElement){
  if(!/^(auto|scroll|overlay)$/.test(getComputedStyle(element).overflowY))continue;
  const remaining=element.scrollHeight-element.clientHeight-element.scrollTop;
  if(direction>0?remaining>1:element.scrollTop>1)return true;
 }
 return false;
}

const slideVariants:Variants={
 enter:(dir:number)=>({y:dir*48,scale:.975,opacity:0}),
 center:{y:0,scale:1,opacity:1},
 exit:(dir:number)=>({y:-dir*32,scale:1.018,opacity:0}),
};
const calmSlideVariants:Variants={
 enter:(dir:number)=>({y:dir>0?'4%':'-4%',opacity:0}),
 center:{y:0,opacity:1},
 exit:(dir:number)=>({y:dir>0?'-3%':'3%',opacity:0}),
};
const zones=[['map','Overview'],['atlas','Atlas'],['characters','Characters'],['military','Military'],['monuments','Landmarks']];
const rooms=[['/chronicles','Chronicles','The Chronicles'],['/vestigium','Vestigium','Maison Vestigium'],['/timeline','Timeline','Timeline'],['/achievements','Achievements','Achievements'],['/legal','Legal','Legal']];

function ScreenBackdrop({name,children}:{name:string;children:ReactNode}){
 return <div className="screen-bg" aria-hidden="true">
  {children}
  <div className="screen-filter-grade"/>
  <div className="screen-film-grain"/>
  <div className={'screen-scrim scrim-'+name}/>
 </div>;
}

export default function FactionOverview({faction:f,characters,units,previousFaction,nextFaction,onSelectFaction,onReturn,onRoomNavigation,onCharacter,onUnit,onDestination,onMilitaryUnit,onLandmark}:Props){
 const [places,setPlaces]=useState<R[]>([]),[placeState,setPlaceState]=useState<'loading'|'ready'|'error'>('loading'),[retry,setRetry]=useState(0);
 const [forceIndex,setForceIndex]=useState(0),[placeIndex,setPlaceIndex]=useState(0),[courtIndex,setCourtIndex]=useState(0);
 const [{index:activeScreen,direction},setScreen]=useState({index:0,direction:1});
 const currentScreen=useRef(0),deck=useRef<HTMLDivElement>(null),wheel=useRef(initialWheel);
 const touch=useRef<{x:number;y:number;target:EventTarget|null;up:boolean;down:boolean}|null>(null);
 const forceTabs=useRef<(HTMLButtonElement|null)[]>([]),sectionId=useId();
 const reduced=useReducedMotion();

 const featured=(featuredMilitary as Record<string,R[]>)[f.id];
 const forces=(featured?.length?featured:units).slice(0,3);
 const activeForceIndex=Math.min(forceIndex,Math.max(0,forces.length-1));
 const activeForce=forces[activeForceIndex];

 const people=useMemo(()=>canonicalCharacters(characters),[characters]);
 const sovereign=people.find(c=>courtGroup(c)==='crown')||people[0];
 const courtRoster=useMemo(()=>{
  return sovereign?[sovereign,...people.filter(c=>c!==sovereign).slice(0,3)]:people.slice(0,4);
 },[people,sovereign]);
 const activeCourtIndex=Math.min(courtIndex,Math.max(0,courtRoster.length-1));
 const activePerson=courtRoster[activeCourtIndex];
 const activePersonVfx=useMemo(()=>activePerson?resolveCharacterVfx(activePerson):null,[activePerson]);
 const activeIsSovereign=!!sovereign&&activePerson===sovereign;

 const activePlaceIndex=Math.min(placeIndex,Math.max(0,places.length-1));
 const activePlace=places[activePlaceIndex];

 const lore=presentationPunctuation(f.lore_en_1715||f.lore_en||'');
 const written=lore&&!/^placeholder/i.test(lore);
 const paragraphs=written?lore.split(/\n\s*\n/):[];
 const quoteLine=f.id==='castilian_empire'?'An empire forged in war. A crown tested by winter.':f.id==='sultanate_of_morocco'?'Between the Atlas and the sea, a caliphate endures the frost.':factionTaglines[f.id]?.en||'';
 const factionName=presentationPunctuation(f.name_en||f.name_native||'');

 const arrivalBackdrop=f.id==='castilian_empire'?'/overview223/castilian-arrival.webp':sceneArt(f);
 const doctrineBackdrop=f.id==='castilian_empire'?'/imperial/castilian.webp':(places[1]?landmarkArtwork(places[1],true):sceneArt(f));
 const courtBackdrop='/overview223/imperial-court.webp';
 const landmarkBackdrop=activePlace?landmarkArtwork(activePlace,true):(f.id==='castilian_empire'?'/overview223/castilian-madrid.webp':sceneArt(f));
 const forcesBackdrop='/overview223/imperial-forces.webp';


 useEffect(()=>{
  setForceIndex(0);
  setPlaceIndex(0);
  setCourtIndex(0);
  currentScreen.current=0;
  setScreen({index:0,direction:1});
 },[f.id]);

 useEffect(()=>{
  const controller=new AbortController();let alive=true;setPlaces([]);setPlaceState('loading');
  (async()=>{
   const response=await fetch('/monuments/manifest.json',{signal:controller.signal,cache:'no-cache'});if(!response.ok)throw Error('manifest');
   const manifest=await response.json() as R,entry=manifest.factions.find((row:R)=>row.id===f.id);
   if(!entry){if(alive)setPlaceState('ready');return;}
   const key=manifest.version+f.id;let records=monumentCache.get(key);
   if(!records){const r=await fetch(entry.url+'?v='+manifest.version,{signal:controller.signal});if(!r.ok)throw Error('places');records=await r.json() as R[];monumentCache.set(key,records);}
   if(alive){setPlaces(records.slice(0,3));setPlaceState('ready');}
  })().catch(error=>{if(alive&&error.name!=='AbortError')setPlaceState('error');});
  return()=>{alive=false;controller.abort();};
 },[f.id,retry]);

 function showScreen(index:number){
  const target=clampScreen(index),previous=currentScreen.current;
  if(target===previous)return;
  const focused=document.activeElement;
  if(focused?.closest('.overview-deck-scroll')&&deck.current?.contains(focused)){
   deck.current.focus({preventScroll:true});
  }
  currentScreen.current=target;
  setScreen({index:target,direction:Math.sign(target-previous)});
  playBrassClick();
 }

 function onWheel(event:WheelEvent<HTMLDivElement>){
  if(event.ctrlKey||Math.abs(event.deltaX)>Math.abs(event.deltaY)||!event.deltaY)return;
  const now=performance.now();
  if(canScroll(event.target,event.currentTarget,Math.sign(event.deltaY))){
   wheel.current={...initialWheel,lockedUntil:wheel.current.lockedUntil};
   return;
  }
  const multiplier=event.deltaMode===1?16:event.deltaMode===2?event.currentTarget.clientHeight:1;
  const result=overviewWheelStep(wheel.current,event.deltaY*multiplier,now);
  wheel.current=result.gesture;
  if(result.step)showScreen(currentScreen.current+result.step);
 }

 function onTouchStart(event:TouchEvent<HTMLDivElement>){
  const point=event.touches.length===1?event.touches[0]:null;
  touch.current=point?{
   x:point.clientX,y:point.clientY,target:event.target,
   up:canScroll(event.target,event.currentTarget,-1),down:canScroll(event.target,event.currentTarget,1),
  }:null;
 }

 function onTouchEnd(event:TouchEvent<HTMLDivElement>){
  const start=touch.current,point=event.changedTouches[0];
  touch.current=null;
  if(!start||!point||event.touches.length)return;
  const delta=start.y-point.clientY,step=Math.sign(delta);
  if(Math.abs(delta)<48||Math.abs(delta)<=Math.abs(start.x-point.clientX))return;
  if((step>0?start.down:start.up)||canScroll(start.target,event.currentTarget,step))return;
  showScreen(currentScreen.current+step);
 }

 useEffect(()=>{
  function onKeyDown(event:KeyboardEvent){
   if(event.defaultPrevented||event.altKey||event.ctrlKey||event.metaKey||deck.current?.closest('[inert],[hidden]'))return;
   const target=event.target instanceof Element?event.target:null;
   if(target?.closest('input,textarea,select,[contenteditable],dialog[open],[role="dialog"],details.screen-chronicle[open]')||document.querySelector('dialog[open]'))return;
   const index=currentScreen.current;
   const next={ArrowDown:index+1,PageDown:index+1,ArrowUp:index-1,PageUp:index-1,Home:0,End:SCREEN_LABELS.length-1}[event.key];
   if(next===undefined)return;
   if(event.key!=='Home'&&event.key!=='End'&&deck.current&&canScroll(target,deck.current,Math.sign(next-index)))return;
   event.preventDefault();
   if(!event.repeat)showScreen(next);
  }
  document.addEventListener('keydown',onKeyDown);
  return()=>document.removeEventListener('keydown',onKeyDown);
 },[]);

 function openPlace(id:string){playBrassClick();if(onLandmark)onLandmark(id);else onDestination('monuments');}
 function changeForce(index:number,focus=false){if(index!==forceIndex)playBrassClick();setForceIndex(index);if(focus)forceTabs.current[index]?.focus();}
 function trackSpotlight(event:MouseEvent<HTMLElement>){
  if(typeof matchMedia==='function'&&!matchMedia('(hover: hover) and (pointer: fine)').matches)return;
  const rect=event.currentTarget.getBoundingClientRect();
  event.currentTarget.style.setProperty('--mx',((event.clientX-rect.left)/Math.max(1,rect.width)*100).toFixed(1)+'%');
  event.currentTarget.style.setProperty('--my',((event.clientY-rect.top)/Math.max(1,rect.height)*100).toFixed(1)+'%');
 }

 const slides=[
  <header data-screen-index={0} className="story-screen screen-arrival" aria-labelledby={sectionId+'-arrival-title'}>
   <ScreenBackdrop name="arrival">
    <MediaImage className="screen-bg-img is-hero" src={arrivalBackdrop} alt="" width={1920} height={1080} fetchPriority="high"/>
   </ScreenBackdrop>
   <div className="screen-inner screen-arrival-inner">
    <div className="screen-arrival-lockup">
     {f.flag_asset&&<MediaImage className="screen-flag" src={f.flag_asset} width={320} height={220} alt="" style={{viewTransitionName:'tfam-faction-banner'}}/>}
     <div className="screen-arrival-copy">
      <h1 id={sectionId+'-arrival-title'}>{factionName}</h1>
      {quoteLine&&<p className="screen-arrival-quote">{presentationPunctuation(quoteLine)}</p>}
     </div>
    </div>
    <div className="screen-link-row screen-arrival-links">
     <button type="button" className="screen-link is-primary" onClick={()=>showScreen(1)}>Explore Lore <ArrowRight size={15} aria-hidden="true"/></button>
     <button type="button" className="screen-link" onClick={()=>onDestination('atlas')}>Interactive Atlas <ArrowUpRight size={15} aria-hidden="true"/></button>
     <button type="button" className="screen-link" onClick={()=>onDestination('characters')}>Characters <ArrowUpRight size={15} aria-hidden="true"/></button>
    </div>
   </div>
  </header>,

  <section data-screen-index={1} id={sectionId+'-doctrine'} className="story-screen screen-doctrine" aria-labelledby={sectionId+'-identity-title'}>
   <ScreenBackdrop name="doctrine">
    <MediaImage className="screen-bg-img is-doctrine" src={doctrineBackdrop} alt="" width={1920} height={1080} loading="lazy"/>
   </ScreenBackdrop>
   <div className="screen-inner screen-doctrine-inner">
    <div className="screen-doctrine-intro">
     <h2 id={sectionId+'-identity-title'}>Lore &amp; Imperial<br/>Doctrine</h2>
     {written&&<p className="screen-lead">{paragraphs[0]}</p>}
     {written&&paragraphs.length>1&&<details className="screen-chronicle">
      <summary><span>Read full chronicle</span><ChevronRight size={15} aria-hidden="true"/></summary>
      <div className="screen-chronicle-body">{paragraphs.slice(1).map((p,idx)=><p key={idx}>{p}</p>)}</div>
     </details>}
    </div>
    <div className="screen-traits">
     {(f.traits||[]).map((trait:R,index:number)=><ImperialPhysicalCard key={trait.id||index} as="article" maxTilt={4.5} className="screen-trait-card" onMouseMove={trackSpotlight}>
      <div className="screen-trait-icon"><MediaImage src={traitArtwork(trait,index)} alt="" width={100} height={120} loading="lazy"/></div>
      <div className="screen-trait-copy">
       <h3>{local(trait,'label')}</h3>
       <p>{local(trait,'effect')||presentationPunctuation(trait.effect_ui||'Record pending.')}</p>
      </div>
     </ImperialPhysicalCard>)}
     {!f.traits?.length&&<p className="screen-empty">Faction traits are being prepared.</p>}
    </div>
   </div>
  </section>,

  <section data-screen-index={2} id={sectionId+'-court'} className="story-screen screen-court" aria-labelledby={sectionId+'-court-title'}>
   <ScreenBackdrop name="court">
    <MediaImage className="screen-bg-img is-throne" src={courtBackdrop} alt="" width={1920} height={1080} loading="lazy"/>
   </ScreenBackdrop>

   <div className="screen-inner screen-court-inner">
    <div className="screen-court-copy">
     {activePerson?<div className="screen-court-spotlight">
      <h2 id={sectionId+'-court-title'} className="char-name-gradient" style={activePersonVfx?characterNameGradientStyle(activePersonVfx) as CSSProperties:undefined}>{local(activePerson,'name')}</h2>
      <p className="screen-person-role">{canonicalCharacterRole(activePerson)}</p>
      <div className="screen-link-row">
       <button type="button" className="screen-link is-primary" onClick={()=>{playBrassClick();onCharacter(activePerson);}}>
        <span>{activeIsSovereign?'Enter private salon':'Open dossier'}</span>
        <ArrowUpRight size={15} aria-hidden="true"/>
       </button>
       <button type="button" className="screen-link" onClick={()=>{playBrassClick();onDestination('characters');}}>
        <span>All characters</span>
        <ArrowUpRight size={15} aria-hidden="true"/>
       </button>
      </div>
     </div>:<h2 id={sectionId+'-court-title'}>Figures of the Realm</h2>}

     {courtRoster.length>1&&<div className="screen-court-roster" role="tablist" aria-label="Featured figures of the court">
      {courtRoster.map((person,idx)=>{
       const art=rosterIconPath(person.id)||canonicalCharacterArtwork(person);
       const active=idx===activeCourtIndex;
       return <button type="button" key={person.id} role="tab" aria-selected={active} className={'screen-roster-chip '+(active?'is-active':'')} onClick={()=>{if(idx!==courtIndex)playBrassClick();setCourtIndex(idx);}}>
        <span className="screen-roster-thumb">{art&&<MediaImage src={art} alt="" width={160} height={160} loading="lazy"/>}</span>
        <strong>{local(person,'name')}</strong>
       </button>;
      })}
     </div>}
    </div>

    {courtRoster.length>0&&<div className="screen-court-figure">
     <div className="screen-court-aura" aria-hidden="true"/>
     {courtRoster.map((person,idx)=>{
      const art=canonicalCharacterArtwork(person);
      const active=idx===activeCourtIndex;
      return <div key={person.id} className={'screen-court-portrait '+(active?'is-active':'')} aria-hidden="true">
       {art?<MediaImage src={art} alt="" width={900} height={1200} loading={idx===0?'eager':'lazy'}/>:<div className="screen-portrait-empty">Portrait forthcoming</div>}
      </div>;
     })}
    </div>}
   </div>
  </section>,

  <section data-screen-index={3} id={sectionId+'-realm'} className="story-screen screen-landmarks" aria-labelledby={sectionId+'-places-title'}>
   <ScreenBackdrop name="landmarks">
    <AnimatePresence mode="sync" initial={false}>
     <motion.div key={landmarkBackdrop} className="screen-bg-crossfade" initial={{opacity:0,scale:1.03}} animate={{opacity:1,scale:1}} exit={{opacity:0}} transition={{duration:.55,ease:[0.2,0,0,1]}}>
      <MediaImage className="screen-bg-img is-landmark" src={landmarkBackdrop} alt="" width={1920} height={1080} loading="eager"/>
     </motion.div>
    </AnimatePresence>
   </ScreenBackdrop>

   <div className="screen-inner screen-landmarks-inner">
    {placeState==='loading'?<div className="screen-place-state" role="status">Opening the gazetteer…</div>:placeState==='error'?<div className="screen-place-state" role="alert"><p>The landmark collection could not be loaded.</p><button type="button" className="screen-link is-primary" onClick={()=>setRetry(n=>n+1)}><span>Try again</span><ChevronRight size={15}/></button></div>:activePlace?<div className="screen-landmarks-stage">
     <div className="screen-landmark-copy">
      <h2 id={sectionId+'-places-title'}>{local(activePlace,'name')}</h2>
      {local(activePlace,'epithet')&&<p className="screen-landmark-epithet">{local(activePlace,'epithet')}</p>}
      <div className="screen-link-row">
       <button type="button" className="screen-link is-primary" onClick={()=>openPlace(activePlace.id)}>
        <span>Inspect landmark</span><ArrowUpRight size={15} aria-hidden="true"/>
       </button>
       <button type="button" className="screen-link" onClick={()=>{playBrassClick();onDestination('monuments');}}>
        <span>All landmarks</span><ArrowUpRight size={15} aria-hidden="true"/>
       </button>
      </div>
     </div>

     <div className="screen-landmark-switcher">
      <div role="tablist" aria-label="Select featured landmark" style={{display:'contents'}}>
      {places.map((place,idx)=>{
       const active=idx===activePlaceIndex;
       return <button type="button" key={place.id} role="tab" aria-selected={active} className={'screen-landmark-pill '+(active?'is-active':'')} onClick={()=>{if(idx!==placeIndex)playBrassClick();setPlaceIndex(idx);}}>
        <span className="screen-landmark-thumb"><MediaImage src={landmarkArtwork(place,true)} alt="" width={320} height={200} loading="lazy"/></span>
        <strong>{local(place,'name')}</strong>
       </button>;
      })}
      </div>
     </div>
    </div>:<p className="screen-empty">Landmark records are being prepared.</p>}
   </div>
  </section>,

  <section data-screen-index={4} id={sectionId+'-forces'} className="story-screen screen-forces" aria-labelledby={sectionId+'-military-title'}>
   <ScreenBackdrop name="forces">
    <MediaImage className="screen-bg-img is-forces" src={forcesBackdrop} alt="" width={1920} height={1080}/>
   </ScreenBackdrop>
   <div className="screen-inner screen-forces-inner screen-forces-v264">
    <div className="screen-forces-left">
     {activeForce?<div className="screen-force-copy" role="tabpanel" id={sectionId+'-unit-panel'} aria-labelledby={sectionId+'-unit-tab-'+activeForceIndex}>
      <span className="screen-force-kicker">
       Order of Battle{activeForce.branch?' · '+String(activeForce.branch):''}{activeForce.number?' · No. '+String(activeForce.number).padStart(2,'0'):''}
      </span>
      <h2 id={sectionId+'-military-title'}>{local(activeForce,'name')}</h2>
      {local(activeForce,'class')&&<p className="screen-force-class">{local(activeForce,'class')}</p>}
      <p className="screen-force-role">{local(activeForce,'role')}</p>
      {local(activeForce,'quote')&&<blockquote className="screen-force-quote">{local(activeForce,'quote')}</blockquote>}
      <div className="screen-link-row">
       <button type="button" className="screen-link is-primary" onClick={()=>{playBrassClick();if(featured?.length)onMilitaryUnit(activeForce.id);else onUnit(activeForce);}}>
        <span>Inspect unit</span><ArrowUpRight size={15} aria-hidden="true"/>
       </button>
       <button type="button" className="screen-link" onClick={()=>{playBrassClick();onDestination('military');}}>
        <span>Full roster</span><ArrowUpRight size={15} aria-hidden="true"/>
       </button>
      </div>
     </div>:<h2 id={sectionId+'-military-title'}>Under the Banner</h2>}

     {forces.length>0&&<div className="screen-landmark-switcher screen-force-switcher" role="tablist" aria-label="Featured military units">
      {forces.map((force,index)=>{
       const active=index===activeForceIndex;
       const thumb=force.thumbnail||force.artwork||unitIllustration(f.id,force.image_asset);
       return <button type="button" ref={element=>{forceTabs.current[index]=element;}} key={force.id} id={sectionId+'-unit-tab-'+index} role="tab" aria-selected={active} aria-controls={sectionId+'-unit-panel'} tabIndex={active?0:-1} className={'screen-landmark-pill screen-force-pill '+(active?'is-active':'')} data-branch={force.branch||'infantry'} onClick={()=>changeForce(index)} onKeyDown={event=>{let target:number|undefined;if(event.key==='ArrowRight'||event.key==='ArrowDown')target=(index+1)%forces.length;if(event.key==='ArrowLeft'||event.key==='ArrowUp')target=(index-1+forces.length)%forces.length;if(event.key==='Home')target=0;if(event.key==='End')target=forces.length-1;if(target!==undefined){event.preventDefault();changeForce(target,true);}}}>
        <span className="screen-landmark-thumb screen-force-thumb"><MediaImage src={thumb} alt="" width={240} height={180} loading="lazy"/></span>
        <span className="screen-force-pill-copy">
         <small>{force.branch?String(force.branch):'Regiment'}</small>
         <strong>{local(force,'name')}</strong>
        </span>
       </button>;
      })}
     </div>}
    </div>

    {activeForce&&(()=>{
     const cutoutSrc=militaryCutout(activeForce.id);
     if(cutoutSrc){
      return <div className="screen-forces-right">
       <div className="screen-force-cutout-stage" data-branch={activeForce.branch||'infantry'}>
        <div className="screen-force-cutout-aura" aria-hidden="true"/>
        <AnimatePresence mode="wait" initial={false}>
         <motion.div key={activeForce.id} className="screen-force-cutout-figure" initial={{opacity:0,scale:.95,y:14}} animate={{opacity:1,scale:1,y:0}} exit={{opacity:0,scale:1.02}} transition={{duration:.38,ease:[0.22,1,0.36,1]}}>
          <img src={cutoutSrc} alt={local(activeForce,'name')} width={1024} height={1536} loading="eager"/>
         </motion.div>
        </AnimatePresence>
       </div>
      </div>;
     }
     return <div className="screen-forces-right">
      <div className="screen-force-arch-shrine" data-branch={activeForce.branch||'infantry'}>
       <div className="screen-force-arch-halo" aria-hidden="true"/>
       <div className="screen-force-arch-frame">
        <div className="screen-force-arch-canvas">
         <AnimatePresence mode="wait" initial={false}>
          <motion.div key={activeForce.id} className="screen-force-art-arch" initial={{opacity:0,scale:.97,y:8}} animate={{opacity:1,scale:1,y:0}} exit={{opacity:0,scale:1.01}} transition={{duration:.36,ease:[0.22,1,0.36,1]}}>
           <MediaImage src={activeForce.artwork||activeForce.thumbnail||unitIllustration(f.id,activeForce.image_asset)} alt={local(activeForce,'name')} width={1200} height={1500} loading="eager"/>
          </motion.div>
         </AnimatePresence>
         <div className="screen-force-arch-vignette" aria-hidden="true"/>
        </div>
        <div className="screen-force-arch-plaque" aria-hidden="true">
         <span>{activeForce.number?'Plate '+String(activeForce.number).padStart(2,'0'):'Imperial Plate'}</span>
         <b>{activeForce.branch?String(activeForce.branch):'Regiment'}</b>
        </div>
       </div>
      </div>
     </div>;
    })()}
   </div>
  </section>,
  <section data-screen-index={5} className="story-screen screen-realms" aria-labelledby={sectionId+'-realms-title'}>
   <ScreenBackdrop name="realms">
    <MediaImage className="screen-bg-img" src={arrivalBackdrop} alt="" width={1920} height={1080}/>
   </ScreenBackdrop>
   <div className="screen-inner screen-realms-inner">
    <h2 id={sectionId+'-realms-title'}>Realms &amp; Destinations</h2>
    <div className="screen-realm-cards">
     {([[previousFaction,'Previous Realm'],[nextFaction,'Next Realm']] as const).map(([realm,label])=>realm&&
      <button type="button" key={realm.id} onClick={()=>onSelectFaction(realm.id)}>
       <span>{label}</span><strong>{local(realm,'name')}</strong>
      </button>
     )}
     <button type="button" onClick={onReturn}><span>All Realms</span><strong>Choose a Realm</strong></button>
    </div>
    <nav className="screen-room-links" aria-label="Destinations" onClickCapture={onRoomNavigation}>
     <button type="button" className="screen-link is-primary" onClick={()=>onDestination('atlas')}>Interactive Atlas <ArrowUpRight size={15} aria-hidden="true"/></button>
     {rooms.map(([href,,label])=><a className="screen-link" key={href} href={href}>{label}</a>)}
    </nav>
   </div>
  </section>,
 ];

 return <MotionConfig reducedMotion="never"><div ref={deck} tabIndex={-1} className="faction-overview empire-overview empire-v255-screens" role="region" aria-label={factionName+' overview'} data-faction={f.id}
  onWheel={onWheel} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd} onTouchCancel={()=>{touch.current=null;}}>
  <nav className="overview-deck-topbar" aria-label="Explore the faction" onClickCapture={onRoomNavigation}>
   <button type="button" className="overview-realm-picker" onClick={()=>{playBrassClick();onReturn();}}>
    <strong>{factionName}</strong><span>Choose Realm</span>
   </button>
   <div className="overview-deck-zones">
    {zones.map(([id,label])=><button type="button" key={id} aria-current={id==='map'?'page':undefined} onClick={()=>{if(id==='map')showScreen(0);else{playBrassClick();onDestination(id);}}}>{label}</button>)}
   </div>
   <div className="overview-deck-rooms">
    {rooms.slice(0,3).map(([href,label])=><a key={href} href={href}>{label}</a>)}
   </div>
  </nav>
  <div className="overview-deck-viewport">
   <AnimatePresence mode="wait" custom={direction} initial={false}>
    <motion.div key={activeScreen} className="overview-deck-scroll" custom={direction}
     variants={reduced?calmSlideVariants:slideVariants} initial="enter" animate="center" exit="exit"
     transition={{duration:reduced?.42:.56,ease:[0.22,1,0.36,1]}}>
     {slides[activeScreen]}
    </motion.div>
   </AnimatePresence>
  </div>
  <nav className="overview-deck-hud" aria-label="Slide controls">
   <button type="button" disabled={activeScreen===0} onClick={()=>showScreen(activeScreen-1)}><ArrowLeft size={16} aria-hidden="true"/> Prev</button>
   <span aria-live="polite" aria-atomic="true">{String(activeScreen+1).padStart(2,'0')}{' / 06 · '}{SCREEN_LABELS[activeScreen]}</span>
   <button type="button" className="overview-deck-next" disabled={activeScreen===5} onClick={()=>showScreen(activeScreen+1)}>{activeScreen===4?'Explore Realms':'Next'} <ArrowRight size={16} aria-hidden="true"/></button>
  </nav>
  <nav className="screen-chapter-rail" aria-label="Overview chapters">
   {SCREEN_LABELS.map((label,index)=><button type="button" key={label} className={'screen-rail-dot '+(activeScreen===index?'is-active':'')} aria-current={activeScreen===index?'step':undefined} aria-label={label} title={label} onClick={()=>showScreen(index)}>
    <span className="screen-rail-pip" aria-hidden="true"/>
   </button>)}
  </nav>
 </div></MotionConfig>;
}
