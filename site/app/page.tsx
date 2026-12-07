'use client';
import {AnimatePresence,motion,useReducedMotion} from 'motion/react';
import {IMPERIAL_EASE} from './components/ImperialMotion';
import {presentationPunctuation} from '../lib/presentation-punctuation';
import {presentCharacter} from '../lib/revelation';
import FactionOverview from './components/FactionOverview';
import FactionAtlas from './components/FactionAtlas';
import {useDiscovery} from './components/DiscoveryProgress';
import {preloadImages} from '../lib/media/preload';
import SiteFooter from './components/SiteFooter';
import TfamBrandLogo from './components/TfamBrandLogo';
import {ChroniclesFolioIcon,RealmsStandardIcon,TrophyLaurelIcon,VestigiumGemIcon} from './components/TfamIcons';

import './premium-hud.css';
import './national-standards.css';
import './archives-211.css';
import dynamic from 'next/dynamic';
import {useRouter} from 'next/navigation';
import SiteSectionNav from './components/SiteSectionNav';
import {factionGroups} from '../lib/discovery';
import CinematicEntry from './components/CinematicEntry';
import FactionArrival from './components/FactionArrival';
import './world-experience.css';
import './cartography-desk.css';
import './scroll-stability.css';
const VestigiumCollection=dynamic(()=>import('./components/VestigiumCollection'),{ssr:false,loading:()=><div className="vest-loading" role="status"><span className="tfam-route-loading__pulse" aria-hidden="true"/><p>Opening Maison Vestigium…</p></div>});
import {flushSync} from 'react-dom';
import CharacterShowcase from './components/CharacterShowcase';
import {belongsToFaction} from '../lib/castilian-presentation';
import {characterHref} from '../lib/character-slug';
import {useEffect,useState,useRef,useMemo} from 'react';
import {Users,Settings,X,Save,ScrollText,Sun,Swords,Crown,Eye} from 'lucide-react';
import rawSeed from '../lib/seed.json';
import {withCharacterPortraits} from '../lib/character-portraits';
import {upgradeAtlas} from '../lib/atlas-upgrade';
import {upgradeCastilianDossiers} from '../lib/castilian-dossier-upgrade';
const seed=withCharacterPortraits(upgradeCastilianDossiers(upgradeAtlas(rawSeed)));
import {factionArt,factionThumbnail} from '../lib/campaign-art';
import AdminLogin from './components/AdminLogin';
import ChroniclesHub from './components/ChroniclesHub';
const StoryLibrary=dynamic(()=>import('./components/StoryLibrary'),{ssr:false});
import {AccountMenu} from './components/ReaderAccount';
const MilitaryRoster=dynamic(()=>import('./components/MilitaryRoster'),{ssr:false});
import './military.css';
import './archives.css';
import './monuments.css';
import './command-bar.css';
import './site-sections.css';
const MonumentShowcase=dynamic(()=>import('./components/MonumentShowcase'),{ssr:false});
// TFAM_MILITARY_ROSTER_V1
import {unitIllustration} from '../lib/unit-art';
import {sceneArt} from '../lib/faction-scene';
import FactionGallery from './components/FactionGallery';

import {architectureNames} from '../lib/campaign-cities';
import type {CampaignCity} from '../lib/campaign-cities';
type RecordData=Record<string,any>;
function Lore({text}:{text:string}){return <div className="lore">{presentationPunctuation(text||'').split(/\n\s*\n/).map((p,i)=><p key={i}>{p}</p>)}</div>;}
const traitIcons=[Sun,Swords,Crown,Eye];
export default function Home({section:initialSection='faction'}:{section?:'faction'|'vestigium'|'reader'}){
const router=useRouter();
const reducedMotion=useReducedMotion();
const discovery=useDiscovery();
const [section,setSection]=useState(initialSection);
const [factionThemeReady,setFactionThemeReady]=useState(false);
const [data,setData]=useState<RecordData>(seed),[revision,setRevision]=useState(0),[ready,setReady]=useState(false),[error,setError]=useState(''),[tab,setTab]=useState(section==='faction'?'map':section),[year,setYear]=useState('1715'),[selected,setSelected]=useState(0),[char,setChar]=useState(0),[geo,setGeo]=useState<RecordData[]>([]),[provinces,setProvinces]=useState<RecordData[]>([]),[cities,setCities]=useState<CampaignCity[]>([]),[editor,setEditor]=useState(false),[category,setCategory]=useState('factions'),[editIndex,setEditIndex]=useState(0),[draft,setDraft]=useState<RecordData|null>(null),[saving,setSaving]=useState(false),[saved,setSaved]=useState(false),[dirty,setDirty]=useState(false),[province,setProvince]=useState<RecordData|null>(null),[font,setFont]=useState(19),[toolsOpen,setToolsOpen]=useState(false);
const [focusToken,setFocusToken]=useState(0),[unit,setUnit]=useState<RecordData|null>(null),[atmosphere,setAtmosphere]=useState(true),[musicOn,setMusicOn]=useState(true),[prefsReady,setPrefsReady]=useState(false);const quality='high',reading=tab==='reader';
const [galleryOpen,setGalleryOpen]=useState(false);
const [contentSettled,setContentSettled]=useState(false);
const [entryOpen,setEntryOpen]=useState(section==='faction'),[replayEntry,setReplayEntry]=useState(false),[worldPrepared,setWorldPrepared]=useState(false);
const contentRef=useRef<HTMLDivElement>(null),curtainRef=useRef<HTMLDivElement>(null),transitionId=useRef(0),activeAnimation=useRef<Animation|null>(null),activeView=useRef<{skipTransition:()=>void}|null>(null);
function transition(update:()=>void){
 const id=++transitionId.current;contentRef.current?.removeAttribute('data-motion-sample');activeAnimation.current?.cancel();activeView.current?.skipTransition();
 const curtain=curtainRef.current;
 if(typeof curtain?.animate==='function'){curtain.style.top=(atlasRef.current?.offsetHeight||76)+'px';curtain.hidden=false;}
 // Commit navigation synchronously; a cancelled snapshot transition must never swallow input.
 flushSync(update);
 const reduceMotion=typeof matchMedia!=='function'||matchMedia('(prefers-reduced-motion: reduce)').matches;if(contentRef.current?.animate){contentRef.current.animate(reduceMotion?[{opacity:0},{opacity:1}]:[{opacity:0,transform:'perspective(1600px) translate3d(0,34px,-110px) rotateX(4.2deg) scale(.965)',filter:'blur(3px)'},{opacity:1,transform:'perspective(1600px) translate3d(0,0,0) rotateX(0deg) scale(1)',filter:'blur(0px)'}],{duration:reduceMotion?180:560,easing:'cubic-bezier(.16,1,.3,1)'});}
 return new Promise<boolean>(resolve=>requestAnimationFrame(()=>{
  resolve(id===transitionId.current);
  // Paint the new module before fading a viewport-sized compositor layer.
  requestAnimationFrame(()=>{
   if(!curtain||id!==transitionId.current)return;
   if(typeof curtain.animate!=='function'){curtain.hidden=true;return;}
   const animation=curtain.animate(reduceMotion?[{opacity:.75},{opacity:0}]:[{opacity:.95,transform:'scaleY(1) translateZ(0)',clipPath:'inset(0 0 0 0)'},{opacity:0,transform:'scaleY(1.03) translateZ(0)',clipPath:'inset(0 0 100% 0)'}],{duration:reduceMotion?180:520,easing:'cubic-bezier(.16,1,.3,1)'});activeAnimation.current=animation;
   const frames:number[]=[];let previous=performance.now();
   const sample=(now:number)=>{if(id!==transitionId.current)return;frames.push(now-previous);previous=now;if(animation.playState==='running')requestAnimationFrame(sample);};requestAnimationFrame(sample);
   animation.finished.then(()=>{if(id===transitionId.current){curtain.hidden=true;activeAnimation.current=null;const measured=frames;contentRef.current?.setAttribute('data-motion-sample',JSON.stringify({frames:measured.length,averageMs:Math.round(measured.reduce((a,b)=>a+b,0)/Math.max(1,measured.length)*100)/100,maxMs:Math.round(Math.max(0,...measured)*100)/100}));}},()=>{});
  });
 }));
}
function navigate(hash:string,update:()=>void){history.replaceState({...history.state,tfamScroll:window.scrollY,tfamRoute:location.hash,tfamView:{tab,year,selected,char,archiveSection}},'');if(location.hash!==hash)history.pushState({tfamScroll:null},'',hash||location.pathname+location.search);return transition(update);}
function reopenVoyage(){setReplayEntry(true);setEntryOpen(true);setToolsOpen(false);window.dispatchEvent(new CustomEvent('tfam-world-entry',{detail:{active:true}}));window.scrollTo({top:0,behavior:'instant'});}
function openRoom(href:string){
 const target=new URL(href,location.origin),next=target.pathname==='/vestigium'?'vestigium':target.pathname==='/chronicles'?'reader':'faction';
 const intent=++transitionId.current;
 history.replaceState({...history.state,tfamScroll:window.scrollY,tfamRoute:location.hash,tfamView:{tab,year,selected,char,archiveSection}},'');
 activeAnimation.current?.cancel();activeView.current?.skipTransition();if(curtainRef.current)curtainRef.current.hidden=true;
 if(next==='faction'){
  const hash=target.hash||'';
  if(!hash){
   setEntryOpen(true);setReplayEntry(false);setGalleryOpen(false);setLoginOpen(false);setToolsOpen(false);setProvince(null);setSection('faction');setTab('map');
   history.pushState({tfamScroll:0},'',target.pathname+target.search);
   window.dispatchEvent(new CustomEvent('tfam-world-entry',{detail:{active:true}}));
   requestAnimationFrame(()=>{if(intent===transitionId.current)window.scrollTo({top:0,behavior:'instant'});});
   return;
  }
  if(hash==='#voyage'||hash==='#horizons'){
   setSection('faction');setTab('map');
   history.pushState({tfamScroll:0},'',target.pathname+target.search+hash);
   reopenVoyage();
   return;
  }
  const parts=hash.slice(1).split('/');
  if(['military','archive','map','atlas'].includes(parts[0])){
   let id='';
   try{id=decodeURIComponent(parts[1]||'')||localStorage.getItem('tfam-royal-faction')||localStorage.getItem('tfam-last-faction')||'';}catch{}
   const index=id?data.factions.findIndex((x:RecordData)=>x.id===id):-1;
   if(index>=0)setSelected(index);
   setTab(parts[0]==='map'?'map':parts[0]==='atlas'?'atlas':'archive');
   if(['map','atlas'].includes(parts[0])&&['1715','1716'].includes(parts[2]))setYear(parts[2]);
   else if(parts[0]==='military'||parts[0]==='archive'){
    setArchiveSection(parts[0]==='military'||parts[2]==='military'?'military':parts[2]==='monuments'?'monuments':'characters');
    setRequestedCharacter(parts[2]==='characters'?parts[3]||'':'');
   }
  }else{
   setTab('map');
  }
  setEntryOpen(false);setGalleryOpen(false);setLoginOpen(false);setToolsOpen(false);setProvince(null);setWorldPrepared(true);setSection('faction');
  history.pushState({tfamScroll:0},'',target.pathname+target.search+hash);window.dispatchEvent(new CustomEvent('tfam-world-entry',{detail:{active:false}}));
  requestAnimationFrame(()=>{if(intent===transitionId.current)window.scrollTo({top:0,behavior:'instant'});});
  return;
 }
 setEntryOpen(false);setGalleryOpen(false);setLoginOpen(false);setToolsOpen(false);setProvince(null);setWorldPrepared(true);setSection(next);setTab(next);
 history.pushState({tfamScroll:0},'',target.pathname+target.search+target.hash);window.dispatchEvent(new CustomEvent('tfam-world-entry',{detail:{active:false}}));
 requestAnimationFrame(()=>{if(intent===transitionId.current)window.scrollTo({top:0,behavior:'instant'});});
}
function roomNavigation(e:React.MouseEvent<HTMLElement>){if(e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;const anchor=(e.target as Element).closest<HTMLAnchorElement>('a[href]');if(!anchor)return;const url=new URL(anchor.href);if(url.pathname===location.pathname&&url.hash&&!/^#(map|archive|military|voyage|reader|vestigium)(\/|$)/.test(url.hash))return;if(url.origin!==location.origin||!['/','/vestigium','/chronicles'].includes(url.pathname))return;e.preventDefault();openRoom(url.pathname+url.search+url.hash);}
useEffect(()=>{const restore=()=>{++transitionId.current;const next=location.pathname==='/vestigium'?'vestigium':location.pathname==='/chronicles'?'reader':'faction';setSection(next);setTab(next==='faction'?'map':next);setWorldPrepared(true);if(next==='faction'&&(!location.hash||location.hash==='#voyage'||location.hash==='#horizons')){setReplayEntry(!!location.hash);setEntryOpen(true);window.dispatchEvent(new CustomEvent('tfam-world-entry',{detail:{active:true}}));}else setEntryOpen(false);};window.addEventListener('popstate',restore);return()=>window.removeEventListener('popstate',restore);},[]);
function alignModule(){const nav=atlasRef.current,content=contentRef.current;if(nav&&content)window.scrollTo({top:Math.max(0,content.getBoundingClientRect().top+window.scrollY-nav.offsetHeight),behavior:'instant'});}
function goTab(next:string){if(next==='vestigium'||next==='reader'){openRoom(next==='vestigium'?'/vestigium':'/chronicles');return;}navigate(next==='atlas'?'#atlas/'+f.id+'/'+year:next==='map'?'#map/'+f.id:archiveSection==='military'?'#military/'+f.id:'#archive/'+f.id+'/'+archiveSection,()=>{setTab(next);setProvince(null);}).then(current=>{if(current){if(next==='atlas')window.scrollTo({top:0,behavior:'smooth'});else alignModule();}});}

const [storyEditor,setStoryEditor]=useState(false);
const [requestedCharacter,setRequestedCharacter]=useState('');
const [archiveSection,setArchiveSection]=useState<'characters'|'military'|'monuments'>('characters');
const [loginOpen,setLoginOpen]=useState(false),[admin,setAdmin]=useState<{username:string;csrf:string}|null>(null);const atlasRef=useRef<HTMLDivElement>(null);
const lang:string='en';
const t=(_vi:string,en:string)=>en;
const localized=(o:RecordData,k:string)=>{const value=o?.[k+'_en']||o?.[k+'_vi']||o?.[k]||'';return typeof value==='string'?presentationPunctuation(value):value;};
const visibleCharacters=useMemo(()=>data.characters.map((a:RecordData)=>presentCharacter(a,discovery.earned)),[data.characters,discovery.earned]);
const f=data.factions[selected]||data.factions[0],c=(visibleCharacters.find((a:RecordData)=>a.id===data.characters[char]?.id&&a.presentation_visible&&belongsToFaction(a,f.id))||visibleCharacters.find((a:RecordData)=>a.presentation_visible&&belongsToFaction(a,f.id)&&isWritten(a.name_vi||a.name))),cf=c&&belongsToFaction(c,f.id)?f:data.factions.find((a:RecordData)=>a.id===c?.faction_id)||f,tm=data.timeline.find((x:RecordData)=>x.id===year)||data.timeline[0];
useEffect(()=>{if(entryOpen||!worldPrepared)return;preloadImages(data.characters.filter((a:RecordData)=>belongsToFaction(a,f.id)).slice(0,3).map((a:RecordData)=>a.portrait_asset||f.flag_asset));},[entryOpen,worldPrepared,f.id,data.characters]);
useEffect(()=>{let timer:ReturnType<typeof setTimeout>|null=null;const remember=()=>{if(timer)return;timer=setTimeout(()=>{timer=null;try{history.replaceState({...history.state,tfamScroll:window.scrollY,tfamRoute:location.hash,tfamView:{tab,year,selected,char,archiveSection}},'');}catch{}},500);};window.addEventListener('scroll',remember,{passive:true});return()=>{window.removeEventListener('scroll',remember);if(timer)clearTimeout(timer);};},[tab,year,selected,char,archiveSection]);
const record=draft?.[category]?.[editIndex];
const toolsRef=useRef<HTMLDivElement|null>(null),gearRef=useRef<HTMLButtonElement|null>(null),dialogRef=useRef<HTMLDivElement|null>(null),editorRef=useRef<HTMLDivElement|null>(null);const editorTarget=useRef<{category:string;province:RecordData|null}>({category:'factions',province:null});
useEffect(()=>{document.documentElement.lang='en';},[lang]);
useEffect(()=>()=>{activeView.current?.skipTransition();},[]);
function openCharacter(a:RecordData){if(!a.presentation_visible)return;const context=belongsToFaction(a,f.id)?f.id:a.faction_id;if(!discovery.canExplore(context))return;setGalleryOpen(false);window.location.assign(characterHref(a.id));}
function openUnit(a:RecordData){if(!discovery.canExplore(a.faction_id||f.id))return;setGalleryOpen(false);setUnit(a);}
useEffect(()=>{document.body.dataset.atmosphere=atmosphere&&!reading?'on':'off';document.documentElement.dataset.worldScene=tab;},[atmosphere,reading,tab]);
useEffect(()=>{try{const p=JSON.parse(localStorage.getItem('tfam-campaign-prefs')||'{}');setAtmosphere(p.atmosphere??true);if(p.font>=16&&p.font<=28)setFont(p.font);}catch{}try{setMusicOn(localStorage.getItem('tfam-background-music-v1')!=='off');}catch{}setPrefsReady(true);},[]);
useEffect(()=>{if(prefsReady)try{localStorage.setItem('tfam-campaign-prefs',JSON.stringify({lang,atmosphere,font}));}catch{}},[prefsReady,lang,atmosphere,font]);
useEffect(()=>{if(!toolsOpen)return;const dismiss=(e:PointerEvent)=>{if(!toolsRef.current?.contains(e.target as Node))setToolsOpen(false);};const escape=(e:KeyboardEvent)=>{if(e.key==='Escape'){setToolsOpen(false);gearRef.current?.focus();}};document.addEventListener('pointerdown',dismiss);document.addEventListener('keydown',escape);return()=>{document.removeEventListener('pointerdown',dismiss);document.removeEventListener('keydown',escape);};},[toolsOpen]);
useEffect(()=>{const trap=unit?dialogRef.current:editor?editorRef.current:null;if(!trap)return;const prior=document.activeElement as HTMLElement,prev=document.body.style.overflow;document.body.style.overflow='hidden';const nodes=()=>Array.from(trap.querySelectorAll<HTMLElement>('button:not(:disabled),input,select,textarea,a[href],summary,[tabindex="0"]'));nodes()[0]?.focus({preventScroll:true});const key=(e:KeyboardEvent)=>{if(e.key==='Escape'){if(unit)setUnit(null);else if(!dirty)setEditor(false);}if(e.key==='Tab'){const n=nodes();const first=n[0],last=n[n.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}}};document.addEventListener('keydown',key);return()=>{document.body.style.overflow=prev;document.removeEventListener('keydown',key);prior?.focus({preventScroll:true});};},[unit,editor,dirty]);

useEffect(()=>{const controller=new AbortController();let alive=true;const timer=setTimeout(()=>controller.abort(),12000);fetch('/api/content',{signal:controller.signal}).then(async r=>{if(!r.ok)throw Error();const x:any=await r.json();if(!alive)return;setData(x.data);setRevision(x.revision);setReady(true);}).catch(()=>{if(alive)setError('Saved content is unavailable. Showing the archived edition; editing is disabled.');}).finally(()=>{clearTimeout(timer);if(alive)setContentSettled(true);});return()=>{alive=false;clearTimeout(timer);controller.abort();};},[]);
// Province geometry is fetched only inside the editor, never for the public map.
useEffect(()=>{if(!editor||provinces.length)return;const controller=new AbortController();fetch('/provinces.json',{signal:controller.signal}).then(r=>r.json()).then((x:any)=>setProvinces(x.features)).catch(()=>{});return()=>controller.abort();},[editor,provinces.length]);
useEffect(()=>{const fn=(e:BeforeUnloadEvent)=>{if(dirty){e.preventDefault();e.returnValue='';}};window.addEventListener('beforeunload',fn);return()=>window.removeEventListener('beforeunload',fn);},[dirty]);
function openEditor(){if(editorTarget.current.category==='story'){if(section!=='reader'){router.push('/chronicles?edit=1');return;}setTab('reader');setStoryEditor(true);return;}if(!draft||!dirty){setDraft(structuredClone(data));setCategory(editorTarget.current.category);setEditIndex(selected);setProvince(editorTarget.current.province);setSaved(false);}setEditor(true);}
async function begin(category='factions',province:RecordData|null=null){editorTarget.current={category,province};setToolsOpen(false);try{const r=await fetch('/api/admin/session',{cache:'no-store'});const x=await r.json() as any;if(r.ok&&x.authenticated){setAdmin({username:x.username,csrf:x.csrf});openEditor();return;}}catch{}setAdmin(null);setLoginOpen(true);}
async function logout(){if(!admin)return;try{const r=await fetch('/api/admin/logout',{method:'POST',headers:{'X-CSRF-Token':admin.csrf}});if(!r.ok)throw Error();setAdmin(null);setEditor(false);setToolsOpen(false);}catch{setError('Unable to sign out. Please retry.');}}
function updateCity(k:string,v:any){if(!province)return;setDraft(d=>{const n=structuredClone(d!);n.city_overrides??={};n.city_overrides[province.id]??={};n.city_overrides[province.id][k]=v;return n;});setDirty(true);setSaved(false);}
function update(k:string,v:any){setDraft(d=>{const n=structuredClone(d!);n[category][editIndex][k]=v;return n;});setDirty(true);setSaved(false);}
async function save(){if(!draft||!ready)return;setSaving(true);setError('');try{const r=await fetch('/api/content',{method:'PUT',headers:{'Content-Type':'application/json','X-CSRF-Token':admin?.csrf||''},body:JSON.stringify({data:draft,revision})});const x:any=await r.json();if(r.status===401){setEditor(false);setAdmin(null);setLoginOpen(true);}if(!r.ok)throw Error(x.error);setRevision(x.revision);setData(structuredClone(draft));setDirty(false);setSaved(true);}catch(e){setError((e as Error).message);}finally{setSaving(false);}}
function closeEditor(){if(dirty&&!confirm('Discard unsaved changes?'))return;setEditor(false);setDirty(false);setProvince(null);}
function selectFaction(index:number,focus=true){if(index<0)return;if(!discovery.canExplore(data.factions[index]?.id))return;setFactionThemeReady(true);setSelected(index);setProvince(null);if(focus)setFocusToken(n=>n+1);}
const factionOrder=factionGroups.flatMap(group=>group.ids)
 .map(id=>data.factions.findIndex((faction:RecordData)=>faction.id===id))
 .filter(index=>index>=0);
const factionPosition=factionOrder.indexOf(selected);
const previousFaction=factionPosition>0?factionOrder[factionPosition-1]:undefined;
const nextFaction=factionPosition>=0?factionOrder[factionPosition+1]:undefined;
function openAdjacentFaction(index:number){
 const target=data.factions[index];
 if(!target)return;
 void navigate('#map/'+encodeURIComponent(target.id)+'/'+year,()=>{
  if(discovery.canExplore(target.id))selectFaction(index);
  else setSelected(index);
  setTab('map');
 }).then(current=>{
  if(!current)return;
  (contentRef.current??document.getElementById("locked-faction-title"))?.focus({preventScroll:true});
  window.scrollTo({top:0,behavior:'instant'});
 });
}
function changeYear(id:string){setYear(id);setProvince(null);if(tab==='atlas'||tab==='map')history.replaceState({...history.state,tfamView:null},'','#'+tab+'/'+f.id+'/'+id);}
useEffect(()=>{if(section==='faction'&&!entryOpen&&factionThemeReady)window.dispatchEvent(new CustomEvent('tfam-faction-theme',{detail:f.id}));},[f.id,section,entryOpen,factionThemeReady]);
const regionCount=useMemo(()=>Object.values(data.territories[year]||{}).filter(id=>id===f.id).length,[data.territories,year,f.id]);
const representatives=visibleCharacters.filter((a:RecordData)=>a.presentation_visible&&belongsToFaction(a,f.id)&&isWritten(localized(a,'name'))),units=data.units.filter((a:RecordData)=>belongsToFaction(a,f.id)&&isWritten(localized(a,'name')));
useEffect(()=>{if(section!=='faction')return;let restoreFrame=0;const sync=()=>{cancelAnimationFrame(restoreFrame);if(location.pathname!=='/')return;++transitionId.current;const parts=location.hash.slice(1).split('/');if(parts[0]==='voyage'||parts[0]==='horizons'){reopenVoyage();return;}if(parts[0]==='vestigium'||parts[0]==='reader'){openRoom((parts[0]==='reader'?'/chronicles':'/vestigium')+location.hash);return;}if(parts[0]==='reader')setTab('reader');else if(parts[0]==='vestigium')setTab('vestigium');else if(['military','archive','map','atlas'].includes(parts[0])){let id;try{id=decodeURIComponent(parts[1]||'')||localStorage.getItem('tfam-royal-faction')||localStorage.getItem('tfam-last-faction')||'';}catch{return;}const index=data.factions.findIndex((x:RecordData)=>x.id===id);if(index>=0)setSelected(index);setTab(parts[0]==='map'?'map':parts[0]==='atlas'?'atlas':'archive');if(['map','atlas'].includes(parts[0])&&['1715','1716'].includes(parts[2]))setYear(parts[2]);else{setArchiveSection(parts[0]==='military'||parts[2]==='military'?'military':parts[2]==='monuments'?'monuments':'characters');const person=data.characters.findIndex((a:RecordData)=>a.id===parts[3]&&belongsToFaction(a,id));setRequestedCharacter(parts[2]==='characters'?parts[3]||'':'');if(person>=0)setChar(person);}}else setTab('map');setFactionThemeReady(true);const restoreRoute=history.state?.tfamRoute===location.hash;const view=restoreRoute?history.state?.tfamView:null;if(view){setTab(view.tab);setYear(view.year);setSelected(view.selected);setChar(view.char);setArchiveSection(view.archiveSection);}const y=restoreRoute?history.state?.tfamScroll:null;if(typeof y==='number'){const route=location.pathname+location.hash;restoreFrame=requestAnimationFrame(()=>{restoreFrame=requestAnimationFrame(()=>{if(route===location.pathname+location.hash)window.scrollTo({top:y,behavior:'instant'});});});}};const prior=history.scrollRestoration;history.scrollRestoration='manual';sync();window.addEventListener('popstate',sync);window.addEventListener('hashchange',sync);return()=>{cancelAnimationFrame(restoreFrame);history.scrollRestoration=prior;window.removeEventListener('popstate',sync);window.removeEventListener('hashchange',sync);};},[section,data.factions,data.characters]);
function openMilitary(unitId?:string){void navigate('#military/'+encodeURIComponent(f.id)+(unitId?'/'+encodeURIComponent(unitId):''),()=>{setArchiveSection('military');setTab('archive');}).then(current=>{if(current)window.scrollTo({top:0,behavior:'instant'});});}
function chooseArchiveFaction(id:string){const index=data.factions.findIndex((a:RecordData)=>a.id===id);if(index<0)return;navigate(archiveSection==='military'?'#military/'+encodeURIComponent(id):'#archive/'+encodeURIComponent(id)+'/'+archiveSection,()=>selectFaction(index,false));}
function chooseArchiveSection(section:'characters'|'military'|'monuments'){navigate(section==='military'?'#military/'+encodeURIComponent(f.id):'#archive/'+encodeURIComponent(f.id)+'/'+section,()=>setArchiveSection(section));}
useEffect(()=>{if(section!=='faction')return;if(location.hash==='#voyage'||location.hash==='#horizons'){reopenVoyage();}else if(location.hash){setEntryOpen(false);setWorldPrepared(true);window.dispatchEvent(new CustomEvent('tfam-world-entry',{detail:{active:false}}));}else{try{const id=localStorage.getItem('tfam-royal-faction')||localStorage.getItem('tfam-last-faction');const index=seed.factions.findIndex((a:RecordData)=>a.id===id);if(index>=0)setSelected(index);}catch{}}},[]);
function finishEntry(index:number,next='map'){++transitionId.current;if(next==='reader'||next==='vestigium'){setEntryOpen(false);setTab(next);window.dispatchEvent(new CustomEvent('tfam-world-entry',{detail:{active:false}}));openRoom(next==='reader'?'/chronicles':'/vestigium');return;}setEntryOpen(false);setWorldPrepared(true);selectFaction(index);setTab(next);history.replaceState({...history.state,tfamView:null},'',next==='reader'?'#reader':next==='vestigium'?'#vestigium/mineral':'#map/'+data.factions[index].id+'/'+year);requestAnimationFrame(()=>{window.dispatchEvent(new CustomEvent('tfam-world-entry',{detail:{active:false}}));window.scrollTo({top:0,behavior:'instant'});});}
function openDestination(next:string){if(['characters','military','monuments'].includes(next)){void navigate(next==='military'?'#military/'+f.id:'#archive/'+f.id+'/'+next,()=>{setArchiveSection(next as 'characters'|'military'|'monuments');setTab('archive');}).then(current=>{if(current)window.scrollTo({top:0,behavior:'instant'});});}else goTab(next);}
useEffect(()=>{if(section==='reader'&&new URLSearchParams(location.search).get('edit')==='1')void begin('story');},[]);
// Client routing may retain Home: synchronize its view and release cinematic locks.
useEffect(()=>{if(section==='faction')return;setTab(section);setEntryOpen(false);setGalleryOpen(false);setLoginOpen(false);setToolsOpen(false);setProvince(null);activeAnimation.current?.cancel();activeView.current?.skipTransition();if(curtainRef.current)curtainRef.current.hidden=true;window.dispatchEvent(new CustomEvent('tfam-world-entry',{detail:{active:false}}));},[section]);
const mapData=editor&&draft?draft:data;
const concealedCharacter=!!requestedCharacter&&data.characters.some((a:RecordData)=>a.id===requestedCharacter)&&!visibleCharacters.some((a:RecordData)=>a.id===requestedCharacter&&a.presentation_visible);
const factionContinuation=<nav className="faction-continuation" aria-label="Continue exploring">
 <div className="faction-continuation-realms">
  <button type="button" className="continuation-util" onClick={reopenVoyage}><span>All Realms</span><strong>Choose a Realm</strong></button>
  {tab==='map'&&<button type="button" className="continuation-util" onClick={()=>openDestination('atlas')}><span>Cartography</span><strong>Interactive Atlas</strong></button>}
  {previousFaction!==undefined&&<button type="button" onClick={()=>openAdjacentFaction(previousFaction)}><span>Previous faction</span><strong>{localized(data.factions[previousFaction],'name')}</strong></button>}
  {nextFaction!==undefined&&<button type="button" onClick={()=>openAdjacentFaction(nextFaction)}><span>Next faction</span><strong>{localized(data.factions[nextFaction],'name')}</strong></button>}
 </div>
 <div className="faction-continuation-destinations" onClickCapture={roomNavigation}>
  <a href="/chronicles"><ChroniclesFolioIcon size={22}/>The Chronicles</a>
  <a href="/vestigium"><VestigiumGemIcon size={22}/>Maison Vestigium</a>
 </div>
</nav>;
if(section==='faction'&&!entryOpen&&!discovery.canExplore(f.id))return <main className="update201-page faction-locked" data-tfam211="">
 <h1 id="locked-faction-title" tabIndex={-1}>{f.name_en}</h1>
 <p>{discovery.condition(f.id)}</p>
 <button type="button" onClick={reopenVoyage}>Choose a faction</button>
 <a href="/achievements">View achievements</a>
 {factionContinuation}
</main>;
return <>{entryOpen&&<CinematicEntry contentSettled={contentSettled} data={data} geo={geo} provinces={provinces} lang="en" year={year} replay={replayEntry} onLanguage={()=>{}} onPrepare={()=>setWorldPrepared(true)} onEnter={finishEntry}/>}<main hidden={entryOpen} inert={entryOpen||galleryOpen||loginOpen} data-active-tab={tab} data-archive-section={tab==='archive'?archiveSection:undefined} data-tfam211 data-section={section} className={"campaign-app premium-campaign editorial-campaign world-campaign"+(section==="faction"&&tab==="map"&&!entryOpen?" v250-headerless-stage":"")} style={{'--faction-accent':f.ui_color_secondary||'#d5c28e'} as React.CSSProperties} data-language={lang} data-motion="on" data-quality="high" data-atmosphere={atmosphere?'on':'off'}>

<a className="world211-skip" href="#world211-content">Skip to content</a>
{!entryOpen&&(tab==='map'||tab==='atlas'||tab==='archive')&&<FactionArrival faction={f} lang="en" compact={tab!=='map'} year={year} regions={regionCount} overview={tab==='map'?{characterCount:representatives.length}:undefined}/>}
<div className="command-bar command-bar-with-tools" ref={atlasRef} tabIndex={-1}>{section==='faction'?<nav className="tfam-main-nav" aria-label="Explore the faction">{[{id:'map',label:'Overview'},{id:'atlas',label:'Atlas'},{id:'characters',label:'Characters'},{id:'military',label:'Military'},{id:'monuments',label:'Landmarks'}].map(n=>{const active=tab===n.id||(tab==='archive'&&archiveSection===n.id);return <button key={n.id} aria-current={active?'page':undefined} className={active?'active':''} onClick={()=>openDestination(n.id)}>{n.label}</button>;})}</nav>:<TfamBrandLogo variant="compact" href="/#map" className="tfam-brand--command-bar"/>}<div onClickCapture={roomNavigation} className="command-utilities" role="group" aria-label={'Account and settings'}>{section==='faction'?<button className="faction-selector-button" onClick={reopenVoyage} title={'Choose a faction'} aria-label={'Return to faction selection'}><RealmsStandardIcon size={24}/></button>:<a className="faction-selector-button" href="/#voyage" title={'Choose a faction'} aria-label={'Return to faction selection'}><RealmsStandardIcon size={24}/></a>}<a className="achievements-link" href="/achievements" aria-label="Reading achievements"><TrophyLaurelIcon size={22}/><span>Achievements</span></a><AccountMenu lang="en"/><div className="site-tools" ref={toolsRef}><button ref={gearRef} className="gear-toggle" aria-label={'Website settings'} aria-expanded={toolsOpen} aria-controls="site-settings" onClick={()=>setToolsOpen(v=>!v)}><Settings size={22}/></button>{toolsOpen&&<section id="site-settings" className="site-tools-popover" aria-label={'Website settings'}><h2>{'Settings'}</h2><label className="setting-row">{'Mist and frost'}<input type="checkbox" checked={atmosphere} onChange={e=>setAtmosphere(e.target.checked)}/></label><label className="setting-row">{'Ambient soundtrack'}<input type="checkbox" checked={musicOn} onChange={e=>{const enabled=e.target.checked;setMusicOn(enabled);window.dispatchEvent(new CustomEvent('tfam-music-preference',{detail:{enabled}}));}}/></label>{section!=='reader'&&<label className="setting-font">{'Reading text size'} · {font}px<input type="range" min="16" max="28" value={font} onChange={e=>setFont(Number(e.target.value))}/></label>}<details className="map-source-notes"><summary>{'Map sources'}</summary><p>Natural Earth · {'Physical geography, fictional TFAM borders.'}</p><a href="/legal#atlas">{'Data sources and licences'}</a></details>{admin&&<><button className="tool-editor" onClick={()=>begin('story')}><ChroniclesFolioIcon size={22}/>{'Edit story'}</button><button className="tool-editor" onClick={()=>{setToolsOpen(false);begin();}}><ScrollText size={18}/>{'Content editor'}</button></>}{admin&&<><small className="admin-identity">{admin.username}</small><button className="tool-editor" onClick={logout}>{'Sign out'}</button></>}</section>}</div></div></div>
{error&&<div role="alert" className="error">{error}<button onClick={()=>setError('')} aria-label={'Close alert'}><X size={16}/></button></div>}
<div id="world211-content" ref={contentRef} className="atlas-content" tabIndex={-1}><div ref={curtainRef} hidden className="atlas-curtain" aria-hidden="true"/><AnimatePresence mode="wait"><motion.div key={`${tab}:${tab==='archive'?archiveSection:''}:${f.id}`} className="tfam-tab-stage" initial={reducedMotion?{opacity:0}:{opacity:0,y:24,scale:0.992}} animate={reducedMotion?{opacity:1}:{opacity:1,y:0,scale:1}} exit={reducedMotion?{opacity:0}:{opacity:0,y:-14,scale:0.995}} transition={{duration:reducedMotion?0.12:0.36,ease:IMPERIAL_EASE}}><div hidden={tab!=='map'} className="atlas-view">{tab==='map'&&<FactionOverview faction={f} year={year} regions={regionCount} characters={representatives} units={units} previousFaction={previousFaction!==undefined?data.factions[previousFaction]:undefined} nextFaction={nextFaction!==undefined?data.factions[nextFaction]:undefined} onSelectFaction={id=>{const index=data.factions.findIndex((x:RecordData)=>x.id===id);if(index>=0)openAdjacentFaction(index);}} onReturn={reopenVoyage} onRoomNavigation={roomNavigation} onCharacter={openCharacter} onUnit={openUnit} onDestination={openDestination} onMilitaryUnit={openMilitary} onLandmark={id=>{void navigate('#archive/'+f.id+'/monuments/'+encodeURIComponent(id),()=>{setArchiveSection('monuments');setTab('archive');}).then(current=>{if(current)window.scrollTo({top:0,behavior:'instant'});});}}/>}</div>
{tab==='atlas'&&<FactionAtlas faction={f} factions={data.factions.filter((a:RecordData)=>discovery.canExplore(a.id))} onFaction={id=>{const index=data.factions.findIndex((a:RecordData)=>a.id===id);if(index>=0)navigate('#atlas/'+encodeURIComponent(id)+'/'+year,()=>selectFaction(index,false));}} unlockCondition={id=>discovery.condition(id)} data={data} year={year} onYear={changeYear} onLandmark={id=>{void navigate('#archive/'+f.id+'/monuments/'+id,()=>{setArchiveSection('monuments');setTab('archive');}).then(current=>{if(current)alignModule();});}}/>}
{tab==='archive'&&<section className={"archive-hub is-character-archive"} aria-labelledby="archive-title">
{archiveSection==='monuments'&&<MonumentShowcase factionId={f.id} faction={f} factions={data.factions.filter((a:RecordData)=>discovery.canExplore(a.id))} onFaction={chooseArchiveFaction} lang="en" factionName={localized(f,'name')}/>}
{archiveSection==='military'&&<MilitaryRoster embedded factions={data.factions.filter((a:RecordData)=>discovery.canExplore(a.id))} factionId={f.id} lang="en" onFaction={chooseArchiveFaction}/>}
{archiveSection==='characters'&&concealedCharacter&&<section className="dossier211-locked" role="status"><h2 id="archive-title">A person yet to be discovered</h2><p>This dossier becomes visible through the chronicles.</p><a href="/chronicles">Continue reading</a><button onClick={()=>{setRequestedCharacter('');history.replaceState(null,'','#archive/'+f.id+'/characters');}}>Return to the register</button></section>}
{archiveSection==='characters'&&!concealedCharacter&&c&&<CharacterShowcase characters={representatives} faction={f} factions={data.factions.filter((a:RecordData)=>discovery.canExplore(a.id))} onFaction={chooseArchiveFaction} requestedCharacterId={requestedCharacter}/>}
{archiveSection==='characters'&&!c&&<div className="archive-empty frost-shell"><Users size={32}/><h3 id="archive-title">{'Character dossiers are being prepared'}</h3><p>{'Choose another faction to continue exploring.'}</p></div>}</section>}
{tab==='vestigium'&&<VestigiumCollection lang="en"/>}
{tab==='reader'&&(storyEditor?<StoryLibrary lang={lang} font={font} setFont={setFont} editMode onEdit={()=>begin('story')} onCloseEdit={()=>setStoryEditor(false)} admin={admin}/>:<ChroniclesHub/>)}
</motion.div></AnimatePresence></div>
{section==='faction'?factionContinuation:<SiteSectionNav section={section} onClickCapture={roomNavigation}/>}
<SiteFooter onRoomNavigation={roomNavigation} />
{unit&&<div className="modal-backdrop" ref={dialogRef} onClick={e=>{if(e.target===e.currentTarget)setUnit(null);}}><article className="unit-dossier frost-shell" role="dialog" aria-modal="true" aria-labelledby="unit-title"><button className="modal-close" aria-label={'Close unit dossier'} onClick={()=>setUnit(null)}><X/></button><div className="unit-dossier-art" style={{backgroundImage:`url(${unitIllustration(unit.faction_id,unit.image_asset)})`}}></div><div className="unit-dossier-copy"><span className="eyebrow">{'UNIT DOSSIER'}</span><h2 id="unit-title">{localized(unit,'name')||unit.name}</h2><p className="character-role">{localized(unit,'role')||unit.role}</p>{isWritten(localized(unit,'lore'))?<Lore text={localized(unit,'lore')}/>:<p className="archive-pending">{'This record is being prepared.'}</p>}<button className="text-link" onClick={()=>{selectFaction(data.factions.findIndex((a:RecordData)=>a.id===unit.faction_id));setTab('map');setUnit(null);}}>{localized(data.factions.find((a:RecordData)=>a.id===unit.faction_id)||{},'name')}</button></div></article></div>}
{editor&&draft&&<div className="modal-backdrop" ref={editorRef}><section className="editor" role="dialog" aria-modal="true" aria-label="Content editor"><div className="editor-header"><div><span className="eyebrow">AUTHOR WORKSPACE</span><h2>{'Content editor'}</h2></div><button onClick={closeEditor} aria-label="Close editor"><X/></button></div><div className="editor-body"><aside>{['factions','characters','units','timeline','chapters','territories','cities'].map((k,i)=><button key={k} className={category===k?'selected':''} onClick={()=>{if(k==='chapters'){if(dirty&&!confirm('Close this editor to edit the story?'))return;setDirty(false);setEditor(false);begin('story');return;}setCategory(k);setEditIndex(0);}}>{['Factions','Characters','Units','Timeline','Chronicles','Territories','Cities'][i]}</button>)}</aside><div className="editor-fields">{category==='cities'?<><h3>{'Map settlements'}</h3><label>{'Province'}<select value={province?.id||''} onChange={e=>setProvince(provinces.find(p=>p.id===e.target.value)||null)}><option value="">{'Choose province'}</option>{provinces.map(p=><option value={p.id} key={p.id}>{p.name}</option>)}</select></label>{province&&(()=>{const base=cities.find(c=>c.id===province.id),o=draft.city_overrides?.[province.id]||{};return <>{['name_en','lore_en'].map(k=><label key={k}>{({name_en:'City name',lore_en:'City lore'} as RecordData)[k]}{(k.startsWith('lore')||k.startsWith('historical_')||k.startsWith('story_hook'))?<textarea rows={4} value={o[k]??'Placeholder'} onChange={e=>updateCity(k,e.target.value)}/>:<input value={o[k]??base?.name??'Placeholder'} onChange={e=>updateCity(k,e.target.value)}/>}</label>)}<label>{'Settlement tier'}<select value={o.rank??base?.rank??1} onChange={e=>updateCity('rank',Number(e.target.value))}><option value={1}>{'Provincial'}</option><option value={2}>{'City'}</option><option value={3}>{'Major city'}</option></select></label><label>{'Architecture'}<select value={o.architecture||''} onChange={e=>updateCity('architecture',e.target.value)}><option value="">{'Follow faction'}</option>{Object.entries(architectureNames).map(([k,v])=><option key={k} value={k}>{v[1]}</option>)}</select></label><label className="checkbox"><input type="checkbox" checked={o.port??base?.port??false} onChange={e=>updateCity('port',e.target.checked)}/>{'Harbour'}</label><small>{'Geographic reference positions and illustrative architecture. Unwritten lore stays Placeholder.'}</small></>;})()}</>:category==='territories'?<><h3>{'Assign factions by province'} · {year}</h3><p>{'Choose a province. Changes apply only to the selected time.'}</p><label>{'Province'}<select value={province?.id||''} onChange={e=>setProvince(provinces.find(p=>p.id===e.target.value)||null)}><option value="">{'Choose province'}</option>{provinces.map(p=><option value={p.id} key={p.id}>{p.name}</option>)}</select></label>{province&&<label>{'Controlling faction'}<select value={draft.territories[year]?.[province.id]||''} onChange={e=>{const n=structuredClone(draft);n.territories[year]??={};n.territories[year][province.id]=e.target.value;setDraft(n);setDirty(true);setSaved(false);}}><option value="">{'Unknown'}</option>{draft.factions.map((a:RecordData)=><option key={a.id} value={a.id}>{a.name_en||a.id}</option>)}</select></label>}<small>{'Modern province geometry does not establish historical borders.'}</small></>:<><label>{'Select record'}<select value={editIndex} onChange={e=>setEditIndex(Number(e.target.value))}>{draft[category].map((a:RecordData,i:number)=><option key={a.id} value={i}>{a.name_en||a.name||a.label_en||a.title_en||a.id}</option>)}</select></label>{record&&Object.entries(record).map(([k,v])=>{if(k==='id'||k==='color_status'||k==='short_name'||k==='legacy_status'||k.endsWith('_vi')||k.includes('_vi_'))return null;if(category==='characters'&&!['name','name_en','faction_id','portrait_asset','lore_en','skills_en','traits_en','office_en','role_en'].includes(k))return null;if(['skills','traits','status','role','name'].includes(k)&&record[k+'_en']!==undefined)return null;if(k==='capital_demo')return null;const labels:RecordData={name_en:'Name',lore_en:category==='characters'?'Biography':'Lore',lore_en_1715:'Lore · 1715',lore_en_1716:'Lore · 1716',portrait_asset:'Portrait URL',backdrop_asset:'Backdrop URL',flag_asset:'Flag URL',image_asset:'Unit artwork URL',capital_en_1715:'Capital · 1715',capital_en_1716:'Capital · 1716',skills_en:'Abilities',traits_en:'Traits',status_en:'Status',office_en:'Office',ui_color_primary:'Primary color',ui_color_secondary:'Secondary color',text_en:'Chapter prose',title_en:'Chapter title',skills:'Abilities',traits:'Traits',status:'Status by year',role_en:'Role',summary_en:'Summary',details_en:'Chronicle details',enabled:'Timeline enabled',complete:'Published',name:'Name',role:'Role',faction_id:'Faction',status_1715:'Status 1715',status_1716:'Status 1716',label_en:'Label'};if(typeof v==='boolean')return <label className="checkbox" key={k}><input type="checkbox" checked={v} onChange={e=>update(k,e.target.checked)}/>{labels[k]||k}</label>;if(k==='faction_id')return <label key={k}>{labels[k]}<select value={v as string} onChange={e=>update(k,e.target.value)}>{draft.factions.map((a:RecordData)=><option key={a.id} value={a.id}>{a.name_en||a.id}</option>)}</select></label>;if(k==='traits'&&category==='factions')return <fieldset key={k}><legend>Faction traits</legend>{(v as RecordData[]).map((a,j)=><div className="trait-edit" key={j}>{['label_en',...(a.effect_en!==undefined?['effect_en']:['effect_ui'])].map(key=><label key={key}>{key==='label_en'?'Title':'Description'}<input value={a[key]||''} onChange={e=>{const arr=structuredClone(v as RecordData[]);arr[j][key]=e.target.value;update(k,arr);}}/></label>)}</div>)}</fieldset>;if(k==='status'||k==='status_en')return <fieldset key={k}><legend>{labels[k]||'Status by year'}</legend>{Object.entries(v as RecordData).map(([yr,val])=><label key={yr}>{yr}<textarea value={val} onChange={e=>update(k,{...(v as RecordData),[yr]:e.target.value})}/></label>)}</fieldset>;if(Array.isArray(v))return <label key={k}>{labels[k]||k}<textarea value={v.join('\n')} onChange={e=>update(k,e.target.value.split('\n').filter(Boolean))}/></label>;return <label key={k}>{labels[k]||k}{k.includes('color')?<input type="color" value={v as string} onChange={e=>update(k,e.target.value)}/>:k.includes('lore')||k.includes('text')||k.includes('details')||k.includes('summary')||k.startsWith('historical_')||k.startsWith('story_hook')?<textarea rows={k.includes('text')?12:4} value={(v as string)||''} onChange={e=>update(k,e.target.value)}/>:<input value={(v as string)||''} onChange={e=>update(k,e.target.value)} placeholder={k.includes('asset')?'https://…':''}/>}</label>})}</>}</div></div><div className="editor-footer"><span role="status">{saved?'Saved. Changes survive reloads.':dirty?'Unsaved changes':'Edit content, then save'}{error&&<b className="save-error">{error}</b>}</span><button className="save" disabled={saving||!ready||!dirty} onClick={save}><Save size={17}/>{saving?'Saving…':'Save changes'}</button></div></section></div>}
</main>{loginOpen&&<AdminLogin lang="en" onClose={()=>setLoginOpen(false)} onSuccess={session=>{setAdmin(session);setLoginOpen(false);openEditor();}}/>}{galleryOpen&&<FactionGallery faction={f} characters={representatives} units={units} lang="en" year={year} regions={regionCount} motion onClose={()=>setGalleryOpen(false)} onCharacter={openCharacter} onUnit={openUnit}/>}</>;
}
function PlusMark(){return <span className="trait-plus" aria-hidden="true">+</span>;}

function isWritten(value:unknown){return typeof value==='string'&&value.trim().length>0&&!/^(placeholder|place holder|tbd|chưa (có|bổ sung|điền))([ .:…]|$)/i.test(value.trim());}
