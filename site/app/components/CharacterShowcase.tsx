'use client';
import {MotionConfig,motion} from 'motion/react';
import {useCallback,useEffect,useMemo,useRef,useState,type CSSProperties,type PointerEvent} from 'react';
import {ArrowUpRight,ChevronDown,Crown,Search,Shield,Users,X} from 'lucide-react';
import {characterArtwork,hasFullBleedRosterPortrait} from '../../lib/character-artwork';
import {canonicalCharacterArtwork,canonicalCharacterRole,canonicalCharacters} from '../../lib/canonical-characters';
import {characterHref,resolveCharacterId} from '../../lib/character-slug';
import {courtGroup} from '../../lib/character-attributes';
import {characterRating,RATING_AXES} from '../../lib/character-rating';
import {characterNameGradientStyle,resolveCharacterVfx,type CharacterVfxProfile} from '../../lib/character-vfx';
import {assetUrl} from '../../lib/media/asset-url';
import {playBrassClick} from '../../lib/tactile-sfx';
import {AXIS_PALETTE} from './CharacterRadar';
import CharacterRosterIcon, {rosterIconPath} from './CharacterRosterIcon';
import CharacterCardVfxOverlay,{type CharacterVfxTarget} from './CharacterCardVfxOverlay';
import './character-gamelike.css';

type Row=Record<string,any>;
type FactionOption={id:string;name_en?:string;flag_asset?:string;tagline_en?:string};

const GROUPS=[
 {id:'all',label:'All',Icon:Users},
 {id:'crown',label:'The Crown',Icon:Crown},
 {id:'guard',label:'Royal Guard',Icon:Shield},
 {id:'official',label:'Officials',Icon:Users},
] as const;

const normalize=(s:string)=>s.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase();

function matchesQuery(c:Row,rawQuery:string){
 const q=normalize(rawQuery.trim());
 if(!q)return true;
 const guardRaw=c.guard_number?String(c.guard_number):'';
 const guardPadded=guardRaw?guardRaw.padStart(2,'0'):'';
 const hay=normalize([c.name_en,c.name,c.role_en,guardRaw,guardPadded].filter(Boolean).join(' '));
 return hay.includes(q);
}

function RosterCardArt({character,full=false,eager=false}:{character:Row;full?:boolean;eager?:boolean}){
 const [failed,setFailed]=useState(false);
 const icon=full?undefined:rosterIconPath(character.id);
 const canonical=canonicalCharacterArtwork(character);
 const src=full
  ?(canonical||characterArtwork(character,false))
  :(icon||canonical||characterArtwork(character,true));
 if(!src||failed)return <div className="roster-card-fallback"><CharacterRosterIcon character={character} lang="en"/></div>;
 const bustCrop=icon==='/portraits/castilian-dossiers-v1/martinez-portrait.webp';
 const cls=icon?'is-roster-icon'+(bustCrop?' is-hd-bust-crop':''):undefined;
 return <img src={assetUrl(src)} className={cls} alt="" loading={eager?'eager':'lazy'} decoding="async" onError={()=>setFailed(true)}/>;
}

type VfxCard={element:HTMLAnchorElement;vfx:CharacterVfxProfile};
type HoveredVfxCard=VfxCard&{x:number;y:number};
const clampUnit=(value:number)=>Math.max(0,Math.min(1,value));

function useRosterVfx(){
 const hallRef=useRef<HTMLElement>(null);
 const hovered=useRef<HoveredVfxCard|null>(null);
 const focused=useRef<VfxCard|null>(null);
 const frame=useRef(0);
 const measureUntil=useRef(0);
 const [target,setTarget]=useState<CharacterVfxTarget|null>(null);

 const schedule=useCallback(function scheduleMeasurement(){
  if(frame.current||document.hidden)return;
  frame.current=requestAnimationFrame(now=>{
   frame.current=0;
   const hall=hallRef.current;
   if(!hall?.contains(hovered.current?.element??null))hovered.current=null;
   if(!hall?.contains(focused.current?.element??null))focused.current=null;
   const pointer=hovered.current;
   const card=pointer??focused.current;
   if(!hall||!card){
    setTarget(null);
    return;
   }
   const rect=card.element.getBoundingClientRect();
   if(!rect.width||!rect.height){
    setTarget(null);
    return;
   }
   const bounds=hall.getBoundingClientRect();
   const next={
    left:rect.left-bounds.left-hall.clientLeft+hall.scrollLeft,
    top:rect.top-bounds.top-hall.clientTop+hall.scrollTop,
    width:rect.width,
    height:rect.height,
    radius:Number.parseFloat(getComputedStyle(card.element).borderTopLeftRadius)||0,
    vfx:card.vfx,
    pointerX:pointer?clampUnit((pointer.x-rect.left)/rect.width):0.5,
    pointerY:pointer?clampUnit((pointer.y-rect.top)/rect.height):0.5,
   };
   setTarget(previous=>previous&&previous.vfx===next.vfx&&previous.left===next.left&&
     previous.top===next.top&&previous.width===next.width&&previous.height===next.height&&
     previous.radius===next.radius&&previous.pointerX===next.pointerX&&previous.pointerY===next.pointerY
     ?previous:next);
   if(now<measureUntil.current)scheduleMeasurement();
  });
 },[]);

 useEffect(()=>{
  const hall=hallRef.current;
  if(!hall)return;
  const resize=new ResizeObserver(schedule);
  resize.observe(hall);
  const cards=new MutationObserver(schedule);
  cards.observe(hall,{childList:true,subtree:true});
  window.addEventListener('scroll',schedule,{capture:true,passive:true});
  document.addEventListener('visibilitychange',schedule);
  return ()=>{
   cancelAnimationFrame(frame.current);
   frame.current=0;
   resize.disconnect();
   cards.disconnect();
   window.removeEventListener('scroll',schedule,true);
   document.removeEventListener('visibilitychange',schedule);
  };
 },[schedule]);

 function bind(vfx:CharacterVfxProfile){
  function trackPointer(event:PointerEvent<HTMLAnchorElement>){
   if(event.pointerType==='touch')return;
   if(hovered.current?.element!==event.currentTarget){
    // Follow the card while its CSS hover translation settles.
    measureUntil.current=performance.now()+300;
   }
   hovered.current={element:event.currentTarget,vfx,x:event.clientX,y:event.clientY};
   schedule();
  }
  return {
   onPointerEnter:trackPointer,
   onPointerMove:trackPointer,
   onPointerLeave:(event:PointerEvent<HTMLAnchorElement>)=>{
    if(hovered.current?.element!==event.currentTarget)return;
    hovered.current=null;
    measureUntil.current=focused.current?.element===event.currentTarget?performance.now()+300:0;
    schedule();
   },
   onFocus:(event:React.FocusEvent<HTMLAnchorElement>)=>{
    if(!event.currentTarget.matches(':focus-visible'))return;
    focused.current={element:event.currentTarget,vfx};
    schedule();
   },
   onBlur:(event:React.FocusEvent<HTMLAnchorElement>)=>{
    if(focused.current?.element!==event.currentTarget)return;
    focused.current=null;
    schedule();
   },
  };
 }

 return {hallRef,target,bind};
}

/**
 * TFAM v275 Castilian Character Register:
 * Every card links directly to the dedicated full-page dossier at /characters/<id>.
 */
export default function CharacterShowcase({
 characters,
 faction,
 factions,
 onFaction,
 requestedCharacterId,
}:{
 characters:Row[];
 faction?:FactionOption;
 factions?:FactionOption[];
 onFaction?:(id:string)=>void;
 requestedCharacterId?:string;
}){
 const deduped=useMemo(()=>canonicalCharacters(characters),[characters]);
 const [query,setQuery]=useState('');
 const [group,setGroup]=useState<string>('all');
 const {hallRef,target:vfxTarget,bind:bindVfx}=useRosterVfx();
 const vfxProfiles=useMemo(()=>new Map(deduped.map(c=>[c,resolveCharacterVfx(c)] as const)),[deduped]);

 const visible=useMemo(()=>deduped.filter(c=>(group==='all'||courtGroup(c)===group)&&matchesQuery(c,query)),[deduped,group,query]);
 const showSpotlight=group==='all'&&!query.trim();
 const featuredCrown=useMemo(()=>showSpotlight?visible.find(c=>courtGroup(c)==='crown')||null:null,[showSpotlight,visible]);
 const gridCharacters=useMemo(()=>featuredCrown?visible.filter(c=>c.id!==featuredCrown.id):visible,[visible,featuredCrown]);

 // Redirect legacy deep-link hashes (#archive/<faction>/characters/<id>) straight to /characters/<id>
 useEffect(()=>{
  const parts=location.hash.slice(1).split('/');
  const requested=resolveCharacterId(requestedCharacterId||(parts[0]==='archive'&&parts[2]==='characters'&&parts[3]?decodeURIComponent(parts[3]):''));
  if(requested&&deduped.some(c=>c.id===requested)){
   window.location.replace(characterHref(requested));
  }
 },[requestedCharacterId,deduped]);

 function handleCardClick(){
  playBrassClick();
 }

 const factionName=faction?.name_en||'Imperial Roster';
 const featuredRating=useMemo(()=>featuredCrown?characterRating(featuredCrown):null,[featuredCrown]);
 const featuredTopAxis=featuredRating?featuredRating.topAxes[0]:'presence';
 const featuredPal=AXIS_PALETTE[featuredTopAxis];
 const featuredVfx=featuredCrown&&vfxProfiles.get(featuredCrown);

 return <MotionConfig reducedMotion="never"><section ref={hallRef} className="roster-hall" aria-labelledby="archive-title">
  {/* UNIFIED IMPERIAL ROSTER HERO HEADER */}
  <header className="roster-hero">
   <div className="roster-hero-aura" aria-hidden="true"/>
   <div className="roster-hero-top">
    <div className="roster-hero-identity">
     {faction?.flag_asset&&<img className="roster-hero-flag" src={assetUrl(faction.flag_asset)} alt="" aria-hidden="true"/>}
     <div className="roster-hero-titles">
      <span className="roster-hero-kicker">Imperial Character Register</span>
      <h2 id="archive-title">{factionName}</h2>
     </div>
    </div>

    <div className="roster-hero-controls">
     {factions&&factions.length>1&&onFaction&&faction&&<label className="roster-faction-select">
      <span className="sr-only">Choose faction</span>
      <select value={faction.id} onChange={e=>onFaction(e.target.value)}>
       {factions.map(a=><option key={a.id} value={a.id}>{a.name_en||a.id}</option>)}
      </select>
      <ChevronDown size={14} aria-hidden="true"/>
     </label>}
     <span className="roster-hall-count"><strong>{visible.length}</strong> dossiers</span>
    </div>
   </div>

   <div className="roster-hero-bar">
    <nav className="roster-hall-filters" role="tablist" aria-label="Character groups">
     {GROUPS.map(({id,label,Icon})=>{
      const active=group===id;
      return <button key={id} type="button" role="tab" aria-selected={active} className={'roster-filter-tab'+(active?' is-active':'')} onClick={()=>{playBrassClick();setGroup(id);}}>
       <Icon size={14} aria-hidden="true"/>
       <span>{label}</span>
       {active&&<motion.span layoutId="tfam-roster-filter-rail" className="roster-filter-rail" transition={{type:'spring',duration:.32,bounce:0}}/>}
      </button>;
     })}
    </nav>

    <label className="roster-hall-search">
     <Search size={15} aria-hidden="true"/>
     <input
      type="text"
      aria-label="Search characters by name or guard number"
      placeholder="Search name or Guard 01–100"
      value={query}
      onChange={e=>setQuery(e.target.value)}
     />
     {query&&<button type="button" className="roster-search-clear" aria-label="Clear search" onClick={()=>setQuery('')}><X size={14}/></button>}
    </label>
   </div>
  </header>

  {/* FEATURED SOVEREIGN SPOTLIGHT + 4-COLUMN COLLECTOR HALL */}
  {visible.length>0?<>
   {featuredCrown&&featuredVfx&&<a
    href={characterHref(featuredCrown.id)}
    className="roster-spotlight"
    style={{
     '--card-from':featuredPal.from,
     '--card-to':featuredPal.to,
     '--card-glow':featuredPal.glow,
     '--card-tint':featuredPal.tint,
     ...characterNameGradientStyle(featuredVfx),
     '--char-border':featuredVfx.primaryHex,
    } as CSSProperties}
    {...bindVfx(featuredVfx)}
    onClick={handleCardClick}
    aria-label={'Inspect sovereign '+(featuredCrown.name_en||featuredCrown.name||'')}
   >
    <span className="roster-spotlight-bg" aria-hidden="true"/>
    <span className="roster-spotlight-art" aria-hidden="true">
     <RosterCardArt character={featuredCrown} full eager/>
    </span>
    <span className="roster-spotlight-body">
     <span className="roster-spotlight-kicker"><Crown size={14} aria-hidden="true"/>{canonicalCharacterRole(featuredCrown)||'Sovereign'}</span>
     <strong className="char-name-gradient">{featuredCrown.name_en||featuredCrown.name||''}</strong>
     {featuredRating&&<span className="roster-spotlight-stats">
      <span className="roster-spotlight-grade"><em>{featuredRating.overallGrade}</em><small>{featuredRating.overallScore}</small></span>
      <span className="roster-spotlight-arch">
       <b>{featuredRating.archetype}</b>
       <small>{RATING_AXES.find(a=>a.key===featuredRating.topAxes[0])?.label} · {RATING_AXES.find(a=>a.key===featuredRating.topAxes[1])?.label}</small>
      </span>
     </span>}
     <span className="roster-spotlight-cta">Inspect Dossier <ArrowUpRight size={15} aria-hidden="true"/></span>
    </span>
   </a>}

   {gridCharacters.length>0&&<div className="roster-hall-grid">
    {gridCharacters.map((c,idx)=>{
     const vfx=vfxProfiles.get(c)??resolveCharacterVfx(c);
     const guardNum=c.guard_number?String(c.guard_number).padStart(2,'0'):'';
     const isCrown=courtGroup(c)==='crown';
     const role=canonicalCharacterRole(c);
     const subtitle=role||(guardNum?'Royal Guard · '+guardNum:'Imperial Official');
     const rating=characterRating(c);
     const pal=AXIS_PALETTE[rating?rating.topAxes[0]:'statecraft'];
     const fullBleed=hasFullBleedRosterPortrait(c,rosterIconPath(c.id)||canonicalCharacterArtwork(c));
     return <a
      key={c.id}
      href={characterHref(c.id)}
      className={'roster-card'+(isCrown?' is-crown':'')}
      style={{
       '--card-from':pal.from,
       '--card-to':pal.to,
       '--card-glow':pal.glow,
       '--card-tint':pal.tint,
       ...characterNameGradientStyle(vfx),
       '--char-border':vfx.primaryHex,
      } as CSSProperties}
      {...bindVfx(vfx)}
      onClick={handleCardClick}
      aria-label={'Inspect '+(c.name_en||c.name||'')+(guardNum?', Guard '+guardNum:'')}
     >
      <span className="roster-card-bg" aria-hidden="true"/>
      {rating&&<span className="roster-card-grade" aria-hidden="true" title={`${rating.overallGrade} (${rating.overallScore}) · ${rating.archetype}`}>{rating.overallGrade}</span>}
      <span className="roster-card-mark" aria-hidden="true">
       {isCrown?<Crown size={17}/>:guardNum?guardNum:''}
      </span>
      <span className={'roster-card-media'+(fullBleed?' is-portrait-full-bleed':'')} aria-hidden="true">
       <RosterCardArt character={c} eager={idx<8}/>
      </span>
      <span className="roster-card-scrim" aria-hidden="true"/>
      <span className="roster-card-copy">
       <small>{subtitle}</small>
       <strong className="char-name-gradient">{c.name_en||c.name||''}</strong>
      </span>
      <span className="roster-card-beam" aria-hidden="true"/>
     </a>;
    })}
   </div>}
  </>:<div className="roster-hall-empty">
   <p>No matching characters found.</p>
   <button type="button" onClick={()=>{playBrassClick();setQuery('');setGroup('all');}}>Reset filters</button>
  </div>}
  <CharacterCardVfxOverlay target={vfxTarget}/>
 </section></MotionConfig>;
}
