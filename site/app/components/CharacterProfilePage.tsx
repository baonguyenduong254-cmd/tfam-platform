'use client';
import {MotionConfig,motion} from 'motion/react';
import {useCallback,useEffect,useMemo,useState,type CSSProperties} from 'react';
import {
 ArrowLeft,
 ArrowUpRight,
 BookOpen,
 ChevronLeft,
 ChevronRight,
 Compass,
 Crown,
 Shield,
 Shirt,
 Users,
} from 'lucide-react';
import seed from '../../lib/seed.json';
import {belongsToFaction} from '../../lib/castilian-presentation';
import {canonicalCharacterArtwork,canonicalCharacterRole,canonicalCharacters} from '../../lib/canonical-characters';
import {dossierBonds,dossierExhibits,isPublicDossierBond} from '../../lib/castilian-dossiers-sync';
import {characterArtwork,characterCutout} from '../../lib/character-artwork';
import {isRemovedRosterCharacter,withCharacterPortraits} from '../../lib/character-portraits';
import {characterRating,type RatingAxisKey} from '../../lib/character-rating';
import {orderCharacters} from '../../lib/character-order';
import {assetUrl} from '../../lib/media/asset-url';
import {presentationPunctuation} from '../../lib/presentation-punctuation';
import {canRevealBond,canRevealExhibit,presentCharacter} from '../../lib/revelation';
import {playBrassClick,playVelvetChime} from '../../lib/tactile-sfx';
import {getLooks,hasWardrobe} from '../../lib/wardrobe-looks';
import CharacterRadar from './CharacterRadar';
import {rosterIconPath} from './CharacterRosterIcon';
import {useDiscovery} from './DiscoveryProgress';
import './character-gamelike.css';
import './character-profile.css';

type Row=Record<string,any>;

const STAGE_SKINS=[
 {id:'uniform',name:'Ceremonial Uniform',scene:'The Imperial Observatory',note:'Official regalia and courtly bearing',adult:false},
 {id:'office',name:'Private Study',scene:'The Candlelit Chancellery',note:'Tailored attire for state correspondence',adult:false},
 {id:'naughty_office',name:'After Hours',scene:'The Locked Study · Candlelit Boudoir',note:'Intimate velvet study edition',adult:true},
 {id:'afterwork',name:'Evening Salon',scene:'The Velvet Drawing Room · Past Dusk',note:'Unbound evening couture',adult:true},
 {id:'beach',name:'Coastal Terrace',scene:'The Mediterranean Pavilion · Golden Dusk',note:'Warm coastal twilight edition',adult:true},
] as const;

const AXIS_AURA:Record<RatingAxisKey,string>={
 martial:'rgba(226, 62, 92, 0.34)',
 vestigium:'rgba(168, 92, 255, 0.34)',
 tactics:'rgba(74, 186, 245, 0.30)',
 statecraft:'rgba(236, 186, 92, 0.32)',
 presence:'rgba(232, 96, 152, 0.34)',
 resolve:'rgba(68, 206, 162, 0.28)',
};

const INITIAL_DATA=withCharacterPortraits(seed);

export default function CharacterProfilePage({initialId}:{initialId:string}){
 const discovery=useDiscovery();
 const [records,setRecords]=useState<Row[]>(INITIAL_DATA.characters);
 const [factionMeta,setFactionMeta]=useState<Row|undefined>(()=>(INITIAL_DATA.factions||[]).find((f:Row)=>f.id==='castilian_empire'));
 const [characterId,setCharacterId]=useState<string>(initialId);
 const [selectedSkin,setSelectedSkin]=useState<string>('uniform');
 const [variant,setVariant]=useState<string>('');
 const [failedSrc,setFailedSrc]=useState('');
 const [scrollToSection,setScrollToSection]=useState<string>('');

 useEffect(()=>{
  const controller=new AbortController();
  fetch('/api/content',{signal:controller.signal})
   .then(r=>r.ok?(r.json() as Promise<{data?:Row}>):null)
   .then(res=>{
    if(!res?.data?.characters)return;
    const prepared=withCharacterPortraits(res.data);
    setRecords(prepared.characters);
    const castile=(prepared.factions||[]).find((f:Row)=>f.id==='castilian_empire');
    if(castile)setFactionMeta(castile);
   })
   .catch(()=>{});
  return()=>controller.abort();
 },[]);

 useEffect(()=>{
  const syncUrl=()=>{
   const match=location.pathname.match(/^\/characters\/([^/?#]+)/);
   if(match?.[1])setCharacterId(decodeURIComponent(match[1]));
   const url=new URL(location.href);
   const look=url.searchParams.get('look')||'';
   const hash=url.hash.slice(1);
   setVariant(look);
   if(STAGE_SKINS.some(s=>s.id===hash)){
    setSelectedSkin(hash);
   }else if(hash==='wardrobe'){
    setScrollToSection('wardrobe');
   }else{
    setSelectedSkin('uniform');
   }
  };
  syncUrl();
  window.addEventListener('popstate',syncUrl);
  window.addEventListener('hashchange',syncUrl);
  return()=>{
   window.removeEventListener('popstate',syncUrl);
   window.removeEventListener('hashchange',syncUrl);
  };
 },[]);

 const roster=useMemo(()=>{
  const castilian=orderCharacters(records).filter(c=>!isRemovedRosterCharacter(c.id)&&(belongsToFaction(c,'castilian_empire')||hasWardrobe(c.id)));
  const canonical=canonicalCharacters(castilian);
  const list=canonical.length?canonical:castilian;
  return list.filter(c=>presentCharacter(c,discovery.earned).presentation_visible);
 },[records,discovery.earned]);

 const rawCharacter=useMemo(()=>roster.find(c=>c.id===characterId)||records.find(c=>c.id===characterId&&!isRemovedRosterCharacter(c.id)),[roster,records,characterId]);
 const safeCharacter=useMemo(()=>(rawCharacter?presentCharacter(rawCharacter,discovery.earned):null),[rawCharacter,discovery.earned]);
 const safeRoster=useMemo(()=>roster.map(c=>presentCharacter(c,discovery.earned)),[roster,discovery.earned]);

 const foundIndex=roster.findIndex(c=>c.id===characterId);
 const index=Math.max(0,foundIndex);
 const total=roster.length;
 const prevCharacter=total>1?roster[(index-1+total)%total]:null;
 const nextCharacter=total>1?roster[(index+1)%total]:null;
 const prevLabel=prevCharacter?`Previous: ${presentationPunctuation(prevCharacter.name_en||prevCharacter.name||'')}`:'Previous character';
 const nextLabel=nextCharacter?`Next: ${presentationPunctuation(nextCharacter.name_en||nextCharacter.name||'')}`:'Next character';

 const availableSkins=useMemo(()=>{
  if(!safeCharacter)return [];
  return STAGE_SKINS.filter(s=>getLooks(safeCharacter.id,s.id).length>0||(s.id==='uniform'&&!!canonicalCharacterArtwork(safeCharacter)));
 },[safeCharacter]);

 const activeSkin=availableSkins.find(s=>s.id===selectedSkin)||availableSkins[0]||STAGE_SKINS[0];
 const isMature=!!activeSkin?.adult;
 const looks=useMemo(()=>(safeCharacter?getLooks(safeCharacter.id,activeSkin.id):[]),[safeCharacter,activeSkin.id]);
 const activeLook=looks.find(l=>l.id===variant)||looks[0];

 useEffect(()=>{
  setFailedSrc('');
  if(!availableSkins.length)return;
  if(!availableSkins.some(s=>s.id===selectedSkin)){
   setSelectedSkin(availableSkins[0].id);
   setVariant('');
  }
 },[characterId,availableSkins,selectedSkin]);

 useEffect(()=>{
  if(!scrollToSection)return;
  const el=document.getElementById(scrollToSection);
  if(el){
   el.scrollIntoView({behavior:'smooth',block:'start'});
   setScrollToSection('');
  }
 },[scrollToSection,safeCharacter?.id]);

 useEffect(()=>{
  if(!safeCharacter)return;
  const titleName=presentationPunctuation(safeCharacter.name_en||safeCharacter.name||'Character');
  document.title=`${titleName} | Through Frost and Myth`;
 },[safeCharacter]);

 const switchCharacter=useCallback((nextId:string)=>{
  if(!nextId||nextId===characterId)return;
  playBrassClick();
  setCharacterId(nextId);
  setSelectedSkin('uniform');
  setVariant('');
  setFailedSrc('');
  const nextPath='/characters/'+encodeURIComponent(nextId);
  if(location.pathname!==nextPath){
   history.pushState({...history.state,tfamCharacter:nextId},'',nextPath);
  }
  try{sessionStorage.setItem('tfam-champion-selection',nextId);}catch{}
  window.scrollTo({top:0,behavior:'instant'});
 },[characterId]);

 if(!safeCharacter){
  return <div className="char-page-shell char-page-missing">
   <header className="char-page-nav">
    <div className="char-page-nav-inner">
     <a className="char-page-back" href="/#archive/castilian_empire/characters">
      <ArrowLeft size={16} aria-hidden="true"/><span>Character Register</span>
     </a>
     <a className="char-page-home" href="/" aria-label="Imperial Atlas">
      <Compass size={15} aria-hidden="true"/><span>Atlas</span>
     </a>
    </div>
   </header>
   <main className="char-page-empty">
    <Users size={38} aria-hidden="true"/>
    <h1>Character Dossier Not Found</h1>
    <p>This dossier is unavailable or retired from the Castilian register.</p>
    <a className="char-page-cta is-primary" href="/#archive/castilian_empire/characters">
     <ArrowLeft size={15} aria-hidden="true"/><span>Return to Character Register</span>
    </a>
   </main>
  </div>;
 }

 const localText=(key:string)=>{const val=safeCharacter[key+'_en']??safeCharacter[key];return typeof val==='string'?presentationPunctuation(val):val;};

 const name=presentationPunctuation(safeCharacter.name_en||safeCharacter.name||'Character');
 const role=canonicalCharacterRole(safeCharacter);
 const guardNum=safeCharacter.guard_number?String(safeCharacter.guard_number).padStart(2,'0'):'';
 const displayRole=role||(guardNum?'Royal Guard · '+guardNum:'The Court');
 const office=String(localText('office')||'');
 const rating=characterRating(safeCharacter);
 const primaryAura=rating?AXIS_AURA[rating.topAxes[0]]:'rgba(226, 178, 108, 0.28)';

 const stageCutout=activeSkin.id==='uniform'&&!activeLook?characterCutout(safeCharacter,false,true):undefined;
 const portrait=activeLook?.src||(activeSkin.id==='uniform'?(stageCutout||canonicalCharacterArtwork(safeCharacter)):undefined);
 const environment=activeLook?.background||'/evelyne-stage/background-'+(activeSkin.id==='naughty_office'?'office':activeSkin.id)+'.webp';
 const hasError=!!portrait&&failedSrc===portrait;

 const lore=String(localText('lore')||'');
 const loreParagraphs=lore.split(/\n\s*\n/).map(p=>p.trim()).filter(Boolean);
 const traits:string[]=(Array.isArray(localText('traits'))?localText('traits'):[]).filter((v:unknown)=>typeof v==='string'&&v.trim());
 const skills:string[]=(Array.isArray(localText('skills'))?localText('skills'):[]).filter((v:unknown)=>typeof v==='string'&&v.trim());
 const bonds=dossierBonds(safeCharacter).flatMap(link=>{
  const person=safeRoster.find(c=>c.id===link.id);
  return person&&(isPublicDossierBond(safeCharacter.id,link,discovery.covered)||canRevealBond(safeCharacter.id,link.id,discovery.covered))?[{...link,person}]:[];
 });
 const items=dossierExhibits(safeCharacter).filter(item=>canRevealExhibit(item.id,discovery.covered));
 const showWardrobeSection=availableSkins.length>1||looks.length>1;

 const adjacentNeighbors=[
  total>1?roster[(index-1+total)%total]:null,
  total>1?roster[(index+1)%total]:null,
  total>2?roster[(index+2)%total]:null,
  total>3?roster[(index+3)%total]:null,
 ].filter((item,pos,arr):item is Row=>!!item&&item.id!==safeCharacter.id&&arr.findIndex(x=>x?.id===item.id)===pos);

 function chooseSkin(skinId:string){
  const meta=STAGE_SKINS.find(s=>s.id===skinId);
  if(meta?.adult)playVelvetChime(); else playBrassClick();
  setSelectedSkin(skinId);
  setVariant('');
  setFailedSrc('');
  const url=new URL(location.href);
  url.searchParams.delete('look');
  url.hash=skinId==='uniform'?'':skinId;
  history.replaceState(history.state,'',url.pathname+url.search+url.hash);
 }

 function chooseVariant(lookId:string){
  playBrassClick();
  setVariant(lookId);
  setFailedSrc('');
  const url=new URL(location.href);
  if(lookId)url.searchParams.set('look',lookId);
  else url.searchParams.delete('look');
  url.hash=activeSkin.id==='uniform'?'':activeSkin.id;
  history.replaceState(history.state,'',url.pathname+url.search+url.hash);
 }

 function stepCharacter(delta:number){
  if(total<2)return;
  const nextIdx=(index+delta+total)%total;
  switchCharacter(roster[nextIdx].id);
 }

 function scrollToBlock(id:string){
  playBrassClick();
  document.getElementById(id)?.scrollIntoView({behavior:'smooth',block:'start'});
 }

 return <MotionConfig reducedMotion="user"><div
  className={'char-page-shell'+(isMature?' is-mature':'')}
  style={{'--stage-aura':primaryAura} as CSSProperties}
 >
  {/* TOP STICKY IMPERIAL HEADER */}
  <header className="char-page-nav">
   <div className="char-page-nav-inner">
    <div className="char-page-nav-left">
     <a className="char-page-back" href="/#archive/castilian_empire/characters">
      <ArrowLeft size={16} aria-hidden="true"/>
      <span>Character Register</span>
     </a>
     <span className="char-page-divider" aria-hidden="true"/>
     <span className="char-page-faction">
      {factionMeta?.flag_asset&&<img src={assetUrl(factionMeta.flag_asset)} alt="" aria-hidden="true"/>}
      <span>{factionMeta?.name_en||'Castilian Empire'}</span>
     </span>
    </div>

    <nav className="char-page-anchors" aria-label="Dossier sections">
     <button type="button" onClick={()=>scrollToBlock('overview')}>Overview</button>
     {rating&&<button type="button" onClick={()=>scrollToBlock('evaluation')}>Evaluation</button>}
     {showWardrobeSection&&<button type="button" onClick={()=>scrollToBlock('wardrobe')}>Wardrobe <em>{availableSkins.length}</em></button>}
     <button type="button" onClick={()=>scrollToBlock('biography')}>Biography</button>
     <button type="button" onClick={()=>scrollToBlock('bonds')}>Bonds</button>
    </nav>

    <div className="char-page-nav-right">
     {total>1&&<div className="char-page-stepper" aria-label="Browse Castilian roster">
      <button type="button" aria-label={prevLabel} title={prevLabel} onClick={()=>stepCharacter(-1)}><ChevronLeft size={16}/></button>
      <span className="char-page-stepper-count">
       <strong>{String(index+1).padStart(2,'0')}</strong>
       <i aria-hidden="true">/</i>
       <em>{String(total).padStart(2,'0')}</em>
      </span>
      <button type="button" aria-label={nextLabel} title={nextLabel} onClick={()=>stepCharacter(1)}><ChevronRight size={16}/></button>
     </div>}
     <a className="char-page-home" href="/" aria-label="Imperial Atlas">
      <Compass size={15} aria-hidden="true"/><span>Atlas</span>
     </a>
    </div>
   </div>
  </header>

  {/* ACT I — FULL-BLEED DEDICATED HERO STAGE */}
  <section id="overview" className="char-page-hero" aria-label={name+' character showcase'}>
   <div className="char-page-env" aria-hidden="true">
    <img key={environment} src={assetUrl(environment)} alt="" onError={e=>{const fb='/evelyne-stage/background-uniform.webp';if(e.currentTarget.getAttribute('src')!==fb)e.currentTarget.src=fb;}}/>
    <div className="char-page-scrim"/>
   </div>

   <div className="char-page-hero-inner">
    {/* LEFT: MONUMENTAL PORTRAIT STAGE + QUICK ATTIRE SWITCH */}
    <div className="char-page-stage-col">
     <div className="char-page-aura" aria-hidden="true"/>
     <motion.div
      key={safeCharacter.id+':'+(portrait||'empty')}
      className="char-page-figure-wrap"
      initial={{opacity:0,y:12,scale:.985}}
      animate={{opacity:1,y:0,scale:1}}
      transition={{duration:.36,ease:[0.22,1,0.36,1]}}
     >
      {portrait&&!hasError?(
       <img
        className="char-page-figure"
        src={assetUrl(portrait)}
        alt={name+' · '+activeSkin.name}
        fetchPriority="high"
        onError={()=>setFailedSrc(portrait)}
       />
      ):<div className="char-page-artwork-missing">
       <Shirt size={36} aria-hidden="true"/>
       <p>{hasError?'Artwork could not load':'Artwork forthcoming'}</p>
       {hasError&&<button type="button" onClick={()=>setFailedSrc('')}>Retry</button>}
      </div>}
     </motion.div>

     {availableSkins.length>1&&<div className="char-page-stage-bar" role="group" aria-label="Switch active stage attire">
      {availableSkins.map(skin=><button
       key={skin.id}
       type="button"
       className={(skin.adult?'is-adult ':'')+(activeSkin.id===skin.id?'is-active':'')}
       aria-pressed={activeSkin.id===skin.id}
       onClick={()=>chooseSkin(skin.id)}
      >
       {skin.name}
      </button>)}
     </div>}
    </div>

    {/* RIGHT: DEDICATED IDENTITY BRIEF & ACTIONS */}
    <div className="char-page-intro-col">
     <div className="char-page-kicker-row">
      <span className="char-page-kicker">{safeCharacter.id==='isabella_testarossa_de_aragon'&&<Crown size={14} aria-hidden="true"/>}{displayRole}</span>
     </div>

     <h1>{name}</h1>

     {office&&<p className="char-page-office"><Shield size={15} aria-hidden="true"/><span>{office}</span></p>}

     {rating&&<div className="char-page-hero-rating">
      <div className="char-page-grade-badge">
       <strong>{rating.overallGrade}</strong>
       <small>{rating.overallScore}</small>
      </div>
      <div className="char-page-archetype-meta">
       <span>Imperial Archetype</span>
       <b>{rating.archetype}</b>
      </div>
     </div>}

     {loreParagraphs[0]&&<p className="char-page-lead">{loreParagraphs[0]}</p>}

     <div className="char-page-actions">
      <button type="button" className="char-page-cta is-primary" onClick={()=>scrollToBlock('biography')}>
       <BookOpen size={16} aria-hidden="true"/><span>Read Full Dossier</span>
      </button>
      {showWardrobeSection&&<button type="button" className="char-page-cta" onClick={()=>scrollToBlock('wardrobe')}>
       <Shirt size={16} aria-hidden="true"/><span>Wardrobe ({availableSkins.length})</span>
      </button>}
      {rating&&<button type="button" className="char-page-cta is-ghost" onClick={()=>scrollToBlock('evaluation')}>
       <span>Six-Pillar Radar</span><ChevronRight size={15} aria-hidden="true"/>
      </button>}
     </div>
    </div>
   </div>
  </section>

  {/* ACT II — SPACIOUS 2-COLUMN EVALUATION DECK */}
  {rating&&<section id="evaluation" className="char-page-section char-page-eval" aria-labelledby="eval-heading">
   <div className="char-page-section-head">
    <span className="char-page-eyebrow">Imperial Evaluation</span>
    <h2 id="eval-heading">Six-Pillar Assessment</h2>
    <p>{activeSkin.scene} · Click any pillar to inspect editorial rationale.</p>
   </div>
   <div className="char-page-eval-deck">
    <CharacterRadar key={safeCharacter.id} rating={rating}/>
   </div>
  </section>}

  {/* ACT III — PRIVATE WARDROBE & ATELIER GALLERY */}
  {showWardrobeSection&&<section id="wardrobe" className="char-page-section char-page-wardrobe" aria-labelledby="wardrobe-heading">
   <div className="char-page-section-head char-page-section-head-split">
    <div>
     <span className="char-page-eyebrow">Private Atelier</span>
     <h2 id="wardrobe-heading">Wardrobe &amp; Stage Editions</h2>
     <p>{activeLook?.scene||activeSkin.scene} — {activeSkin.note}</p>
    </div>
    <button type="button" className="char-page-jump-top" onClick={()=>scrollToBlock('overview')}>
     <span>Preview on Stage</span><ArrowUpRight size={14} aria-hidden="true"/>
    </button>
   </div>

   {looks.length>1&&<div className="char-page-variants" role="group" aria-label="Artwork variations">
    {looks.map((look,idx)=><button
     key={look.id}
     type="button"
     className={activeLook?.id===look.id?'is-active':''}
     aria-pressed={activeLook?.id===look.id}
     onClick={()=>chooseVariant(look.id)}
    >
     <span>{String(idx+1).padStart(2,'0')}</span>
     <small>{look.label}</small>
    </button>)}
   </div>}

   <div className="char-page-wardrobe-grid">
    {STAGE_SKINS.filter(skin=>!skin.adult||availableSkins.includes(skin)).map(skin=>{
     const skinLooks=getLooks(safeCharacter.id,skin.id);
     const first=skinLooks[0];
     const fallback=skin.id==='uniform'&&!first?canonicalCharacterArtwork(safeCharacter):undefined;
     const preview=first?.thumbnail||first?.src||fallback;
     const count=skinLooks.length||(fallback?1:0);
     const selected=activeSkin.id===skin.id;
     return <button
      key={skin.id}
      type="button"
      disabled={count===0}
      className={'char-wardrobe-tile'+(skin.adult?' is-adult':'')+(selected?' is-active':'')+(count===0?' is-pending':'')}
      aria-pressed={selected}
      onClick={()=>{
       if(count===0)return;
       chooseSkin(skin.id);
       scrollToBlock('overview');
      }}
     >
      <span className="char-wardrobe-tile-media">
       {preview?<img src={assetUrl(preview)} alt="" loading="lazy"/>:<Shirt size={28} aria-hidden="true"/>}
       {selected&&<span className="char-wardrobe-active-badge">Active Stage</span>}
      </span>
      <span className="char-wardrobe-tile-body">
       <strong>{skin.name}</strong>
       <small>{count===0?'Forthcoming':count===1?'1 edition':count+' variations'}</small>
      </span>
     </button>;
    })}
   </div>
  </section>}

  {/* ACT IV — BIOGRAPHY, TRAITS & COMBAT ABILITIES MONOGRAPH */}
  <section id="biography" className="char-page-section char-page-monograph" aria-labelledby="bio-heading">
   <div className="char-page-monograph-grid">
    <article className="char-page-bio-col">
     <span className="char-page-eyebrow">Chronicle Dossier</span>
     <h2 id="bio-heading">Biography &amp; Service Record</h2>
     {safeCharacter.presentation_prelude&&<p className="char-prelude-tag">Before the chronicles · Prelude record</p>}
     {loreParagraphs.length?(
      <div className="char-page-prose">
       {loreParagraphs.map((paragraph,idx)=><p key={idx}>{paragraph}</p>)}
      </div>
     ):<p className="char-empty-note">Biography is being prepared for this dossier.</p>}
    </article>

    <div className="char-page-abilities-col">
     {traits.length>0&&<div className="char-skill-group">
      <h3>Distinctive Traits</h3>
      <ul>{traits.map((text,idx)=>{
       const d=presentationPunctuation(text),sp=d.indexOf(': ');
       return <li key={text}><span>{String(idx+1).padStart(2,'0')}</span><div><strong>{sp<0?d:d.slice(0,sp)}</strong>{sp>=0&&<p>{d.slice(sp+2)}</p>}</div></li>;
      })}</ul>
     </div>}

     {skills.length>0&&<div className="char-skill-group">
      <h3>Combat &amp; Tactical Abilities</h3>
      <ul>{skills.map((text,idx)=>{
       const d=presentationPunctuation(text),sp=d.indexOf(': ');
       return <li key={text}><span>{String(idx+1).padStart(2,'0')}</span><div><strong>{sp<0?d:d.slice(0,sp)}</strong>{sp>=0&&<p>{d.slice(sp+2)}</p>}</div></li>;
      })}</ul>
     </div>}

     {!traits.length&&!skills.length&&<p className="char-empty-note">Traits and combat abilities are awaiting further chronicle disclosures.</p>}
    </div>
   </div>
  </section>

  {/* ACT V — SPECIAL BONDS, VESTIGIUM & CONTINUE EXPLORING */}
  <section id="bonds" className="char-page-section char-page-connections" aria-labelledby="bonds-heading">
   <div className="char-page-conn-grid">
    <div className="char-skill-group">
     <h3 id="bonds-heading">Special Bonds</h3>
     {bonds.length?<div className="char-bond-list">
      {bonds.map(link=><a
       key={link.id}
       className="char-bond-item"
       href={'/characters/'+encodeURIComponent(link.person.id)}
       onClick={e=>{if(e.button===0&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey&&!e.altKey){e.preventDefault();switchCharacter(link.person.id);}}}
      >
       {(rosterIconPath(link.person.id)||link.person.portrait_asset)&&<img src={assetUrl(rosterIconPath(link.person.id)||characterArtwork(link.person,true))} alt=""/>}
       <span><strong>{presentationPunctuation(link.person.name_en||link.person.name||'')}</strong><small>{link.kind==='spouse'?'Spouse':link.kind==='companion'?'Companion':'Special bond'}</small></span>
       <ChevronRight size={16}/>
      </a>)}
     </div>:<p className="char-empty-note">{safeCharacter.presentation_limited?'Continue the chronicles to reveal verified connections.':'No verified bonds recorded yet.'}</p>}
    </div>

    <div className="char-skill-group">
     <h3>Arms &amp; Vestigium</h3>
     {items.length?<div className="char-bond-list">
      {items.map(item=><a key={item.id} className="char-bond-item" href={item.href}>
       {item.image&&<img src={assetUrl(item.image)} alt=""/>}
       <span><strong>{presentationPunctuation(item.name_en)}</strong><small>Vestigium Exhibit</small></span>
       <ChevronRight size={16}/>
      </a>)}
     </div>:<p className="char-empty-note">No linked Vestigium exhibits recorded for this dossier.</p>}
    </div>
   </div>

   {adjacentNeighbors.length>0&&<div className="char-page-related">
    <div className="char-page-related-head">
     <div>
      <span className="char-page-eyebrow">Castilian Character Register</span>
      <h3>Continue Exploring Dossiers</h3>
     </div>
     <a className="char-page-cta" href="/#archive/castilian_empire/characters">
      <Users size={15} aria-hidden="true"/><span>Full Register ({total})</span>
     </a>
    </div>
    <div className="char-page-related-grid">
     {adjacentNeighbors.map(peer=>{
      const thumb=rosterIconPath(peer.id)||canonicalCharacterArtwork(peer)||characterArtwork(peer,true);
      const peerRole=canonicalCharacterRole(peer);
      return <a
       key={peer.id}
       className="char-related-card"
       href={'/characters/'+encodeURIComponent(peer.id)}
       onClick={e=>{if(e.button===0&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey&&!e.altKey){e.preventDefault();switchCharacter(peer.id);}}}
      >
       <span className="char-related-thumb">
        {thumb&&<img src={assetUrl(thumb)} alt=""/>}
       </span>
       <span className="char-related-copy">
        <small>{peerRole}</small>
        <strong>{presentationPunctuation(peer.name_en||peer.name||'')}</strong>
       </span>
      </a>;
     })}
    </div>
   </div>}
  </section>
 </div></MotionConfig>;
}
