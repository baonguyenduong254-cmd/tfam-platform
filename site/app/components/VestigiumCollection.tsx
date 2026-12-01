'use client';
import {presentationPunctuation} from '../../lib/presentation-punctuation';
import {useDiscovery} from './DiscoveryProgress';
import {canInspectExhibit,canRevealExhibit} from '../../lib/revelation';
import {carryArtwork} from '../../lib/motion/artwork-transition';
import {exhibitDescription,exhibitCount,exhibitEpigraph} from '../../lib/exhibit-presentation';
import MediaImage from './MediaImage';
import ArtifactStage from './ArtifactStage';
import SceneStage from './SceneStage';
import {closeDialog} from '../../lib/animation/dialog-close';
import {playArchiveSeal} from '../../lib/audio/archive-sound';
import '../cinematic-upgrade.css';


import {useEffect,useLayoutEffect,useMemo,useRef,useState,type CSSProperties} from 'react';
import {Gem,ShoppingBag,Check,X,ChevronDown,ChevronLeft,ChevronRight,BookOpen,Shield,Flame,Heart,ScrollText,RefreshCw,Leaf,PawPrint,Layers,Compass,Swords,Sparkles,Eye,Network,Crown,Search} from 'lucide-react';
import ImperialSectionHeader from './ImperialSectionHeader';
import ImperialAmbientShader from './ImperialAmbientShader';
import ImperialMaterialIcon from './ImperialMaterialIcon';
import ImperialPhysicalCard from './ImperialPhysicalCard';
import {vestigiumCategories as baseCategories,vestigiumRarities as ranks,type VestigiumCategory,type VestigiumRecord as Item} from '../../lib/vestigium';
import {matchesExhibit,exhibitionOrder,exhibitArtwork} from '../../lib/vestigium-browser';
import '../stages-211.css';
import '../collections-refinement.css';
import '../vestigium.css';
import '../vestigium-salon.css';
import '../vestigium-boutique.css';
const categories=[...baseCategories,{id:'royal-guard',vi:'Cận vệ Hoàng gia',en:'Royal Guard'}] as const;
type View=VestigiumCategory|'royal-guard';
// Stable editorial selection: group identity never follows search or shelf filters.
const collectionPortraits:Record<View,readonly string[]>={
 mineral:['mineral-soi-go-suong','mineral-thach-hut-muoi','mineral-mica-bam-mep'],
 botanical:['botanical-dewkeeping-moss','botanical-knocking-pea','botanical-silverturn-leaf'],
 creature:['creature-ember-beetle','creature-dewkeeping-snail','creature-warmthread-silkworm'],
 material:['material-bot-chan-dong','material-ho-bam-lanh','material-dau-dem-vong'],
 device:['device-007','device-008','device-012'],
 armament:['device-036','device-037','device-039'],
 phenomenon:['phenomenon-the-standing-ashline','phenomenon-the-slow-light-pool','phenomenon-the-timber-scent-corner'],
 entity:['entity-the-dew-guest','entity-the-stitch-counter','entity-the-page-holder'],
 complex:['device-042','device-guard-084-seminarium','device-guard-091-navicula'],
 'royal-guard':['device-035','device-043','material-guard-098-aurea'],
};
const quantityLabels={'mass-produced':['Đại trà','Mass-produced'],limited:['Hạn chế','Limited'],finite:['Hữu hạn','Finite'],singleton:['Đơn chiếc','Singleton'],unknown:['Chưa rõ số lượng','Quantity unknown']} as const;
const cache=new Map<string,Item[]>(),decode=(s:string)=>{try{return decodeURIComponent(s);}catch{return '';}};
export default function VestigiumCollection({lang}:{lang:string}){
 const discovery=useDiscovery();
 const vi=false,t=(a:string,b:string)=>b,loc=(r:object,k:string)=>presentationPunctuation(k==='form'?exhibitDescription(String((r as Record<string,unknown>)[k+'_'+(vi?'vi':'en')]||'')):String((r as Record<string,unknown>)[k+'_'+(vi?'vi':'en')]||''));
 const [category,setCategory]=useState<View>('mineral'),[items,setItems]=useState<Item[]>([]),[loading,setLoading]=useState(true),[error,setError]=useState(false),[retry,setRetry]=useState(0),[opened,setOpened]=useState<string|null>(null),[currentRank,setCurrentRank]=useState(0),[artErrors,setArtErrors]=useState<Set<string>>(new Set());
 const [assetVersion,setAssetVersion]=useState('');
 const [unsealed,setUnsealed]=useState(true);const sealOpened=useRef(new Set<string>());
 const [view,setView]=useState<'exhibition'|'catalogue'>('exhibition'),[guardRange,setGuardRange]=useState(0);
 const [query,setQuery]=useState(''),[abundance,setAbundance]=useState('all'),[guardNumber,setGuardNumber]=useState('all');
 const [vaultOpen,setVaultOpen]=useState(false);
 const [vault,setVault]=useState<{id:string;name:string;category:string;rank:string}[]>(()=>{try{return JSON.parse(localStorage.getItem('tfam-vestigium-vault-v1')||'[]');}catch{return [];}});
 function toggleVault(item:Item,e?:React.MouseEvent){
  if(e)e.stopPropagation();
  setVault(prev=>{
   const exists=prev.some(v=>v.id===item.id);
   const next=exists?prev.filter(v=>v.id!==item.id):[...prev,{id:item.id,name:loc(item,'name'),category:item.category,rank:ranks[item.rarity]?.en||'Artifact'}];
   try{localStorage.setItem('tfam-vestigium-vault-v1',JSON.stringify(next));}catch{}
   return next;
  });
 }
 const isGuard=category==='royal-guard';
 const dialog=useRef<HTMLDialogElement>(null),trigger=useRef<HTMLButtonElement|null>(null),rankToRestore=useRef<number|null>(null),shelves=useRef<HTMLDivElement>(null);
 useEffect(()=>{const sync=()=>{const saved=history.state?.vestView;if(saved){setView(saved.view||'exhibition');setQuery(saved.query||'');setAbundance(saved.abundance||'all');setGuardNumber(saved.guardNumber||'all');setGuardRange(saved.guardRange||0);}const p=location.hash.slice(1).split('/').map(decode);if(p[0]!=='vestigium'){setOpened(null);return;}if(categories.some(c=>c.id===p[1])){setCategory(p[1] as View);setCurrentRank(p[1]==='royal-guard'?4:0);}if(!saved){setQuery('');setAbundance('all');setGuardNumber('all');}setOpened(p[2]==='device-065'?'device-003':p[2]||null);};sync();window.addEventListener('popstate',sync);window.addEventListener('hashchange',sync);return()=>{window.removeEventListener('popstate',sync);window.removeEventListener('hashchange',sync);};},[]);
 useEffect(()=>{const abort=new AbortController();let alive=true;(async()=>{await Promise.resolve();if(!alive)return;setLoading(true);setError(false);setItems([]);const r=await fetch('/vestigium/manifest.json',{signal:abort.signal,cache:'no-cache'});if(!r.ok)throw Error();const manifest=await r.json() as {version:string;categories:{id:string;url:string}[]};setAssetVersion(manifest.version);const group=manifest.categories.find(c=>c.id===category);if(!group)throw Error();const key=manifest.version+category;let records=cache.get(key);if(!records){const q=await fetch(group.url+'?v='+manifest.version,{signal:abort.signal});if(!q.ok)throw Error();records=await q.json() as Item[];cache.set(key,records);}if(!alive)return;setItems(records);setLoading(false);})().catch(e=>{if(alive&&e.name!=='AbortError'){setError(true);setLoading(false);}});return()=>{alive=false;abort.abort();};},[category,retry]);
 useEffect(()=>{if(loading||!items.length)return;if(rankToRestore.current!==null){const target=rankToRestore.current;rankToRestore.current=null;requestAnimationFrame(()=>(target===-1?document.querySelector('.vest-guard-origin'):document.getElementById('vest-rank-'+target))?.scrollIntoView({block:'start',behavior:'instant'}));}const observer=new IntersectionObserver(entries=>{for(const e of entries)if(e.isIntersecting)setCurrentRank(Number((e.target as HTMLElement).dataset.rarity));},{rootMargin:'-15% 0px -60% 0px'});shelves.current?.querySelectorAll('[data-rarity]').forEach(el=>observer.observe(el));return()=>observer.disconnect();},[loading,items]);
 const visibleItems=items.filter(m=>canInspectExhibit(m,discovery.covered));
 const representative=visibleItems.find(m=>m.royal_guard?.relation==='representative');
 const filters=useMemo(()=>({query,abundance,guardNumber}),[query,abundance,guardNumber]);
 const shelfItems=useMemo(()=>visibleItems.filter(m=>(!isGuard||m.royal_guard?.relation==='deployment')&&matchesExhibit(m,filters)),[items,isGuard,filters,discovery.covered]);
 const availableRanks=ranks.map((rank,index)=>({rank,index})).filter(r=>(!isGuard||r.index>=4)&&(loading||error||shelfItems.some(m=>m.rarity===r.index)));
 const navigationRank=availableRanks.some(r=>r.index===currentRank)?currentRank:availableRanks[0]?.index??0;
 useEffect(()=>{setArtErrors(new Set());},[assetVersion]);
 const academyItems=useMemo(()=>isGuard?visibleItems.filter(m=>m.royal_guard?.relation==='academy'&&matchesExhibit(m,filters)):[],[items,isGuard,filters,discovery.covered]);
 const selected=visibleItems.find(m=>m.id===opened),ordered=useMemo(()=>exhibitionOrder(shelfItems,academyItems),[shelfItems,academyItems]),index=ordered.findIndex(m=>m.id===opened);
 const collectionArt=collectionPortraits[category].flatMap(id=>{const item=visibleItems.find(m=>m.id===id);return item?[item]:[];});
 const categoryName=categories.find(c=>c.id===category)?.en||'Vestigium';
 const concealedCount=items.length-visibleItems.length;
 const availableGuardNumbers=new Set(visibleItems.flatMap(m=>m.royal_guard?.number?[m.royal_guard.number]:[])),guardNumbers=Array.from({length:100},(_,i)=>i+1);
 const filtering=!!query.trim()||abundance!=='all'||guardNumber!=='all',resultCount=shelfItems.length+academyItems.length;
 const lockedSelection=!!opened&&items.some(m=>m.id===opened)&&!selected;
 function clearFilters(){setQuery('');setAbundance('all');setGuardNumber('all');}
 const signature=(text:string)=>text.normalize('NFC').replace(/\s+/g,' ').trim().toLocaleLowerCase();
 const reserved=new Set(selected?['use','limits','behavior'].map(k=>signature(loc(selected,k))):[]);
 const distinct=(properties:Item['skills'],seen:Set<string>)=>properties.filter(p=>{const key=signature(loc(p,'description'));if(!key||seen.has(key))return false;seen.add(key);return true;});
 const seen=new Set(reserved),extraSkills=distinct(selected?.skills||[],seen),extraTraits=distinct(selected?.traits||[],seen);
 const skillGroups=extraSkills.reduce<{key:string;vi:string;en:string;skills:Item['skills']}[]>((groups,skill,i)=>{const key=skill.group_vi||String(Math.floor(i/8));let group=groups.find(g=>g.key===key);if(!group){group={key,vi:skill.group_vi||'Nhánh '+(groups.length+1),en:skill.group_en||'Branch '+(groups.length+1),skills:[]};groups.push(group);}group.skills.push(skill);return groups;},[]);
 const useIncludesAbility=!!selected?.skills.some(p=>signature(loc(p,'description'))===signature(loc(selected,'use')));
 const hasSelection=!!selected;
 useEffect(()=>{if(!vaultOpen)return;const onKey=(e:KeyboardEvent)=>{if(e.key==='Escape')setVaultOpen(false);};window.addEventListener('keydown',onKey);return()=>window.removeEventListener('keydown',onKey);},[vaultOpen]);
 useEffect(()=>{const el=dialog.current;if(!hasSelection||!el)return;const old=document.body.style.overflow;el.showModal();document.body.style.overflow='hidden';return()=>{el.close();document.body.style.overflow=old;trigger.current?.focus({preventScroll:true});};},[hasSelection]);
 useLayoutEffect(()=>{let discovered=false;try{discovered=!!selected&&sessionStorage.getItem('tfam-unsealed:'+selected.id)==='1';}catch{}setUnsealed(!selected||selected.rarity<6||discovered||sealOpened.current.has(selected.id));dialog.current?.scrollTo({top:0,behavior:'instant'});dialog.current?.querySelector('.vest-detail-copy')?.scrollTo({top:0,behavior:'instant'});},[selected?.id]);
 function choose(id:View){if(id===category)return;trigger.current=null;rankToRestore.current=id==='royal-guard'?-1:currentRank;if(id==='royal-guard')setCurrentRank(4);setQuery('');setAbundance('all');setGuardNumber('all');setOpened(null);setCategory(id);history.pushState({...history.state,tfamScroll:scrollY},'','#vestigium/'+id);requestAnimationFrame(()=>document.getElementById('vest-tab-'+id)?.scrollIntoView({block:'nearest',inline:'center'}));}
 function open(m:Item,button?:HTMLButtonElement){if(!m)return;if(button)trigger.current=button;const state={...history.state,tfamScroll:scrollY,vestView:{category,view,query,abundance,guardNumber,guardRange}};history.replaceState(state,'');carryArtwork(button||null,()=>{setCurrentRank(m.rarity);setOpened(m.id);history.pushState(state,'','#vestigium/'+category+'/'+m.id);});}
 function followRelated(link:NonNullable<Item['relationships']>[number]){trigger.current=null;clearFilters();setCategory(link.target_category);setOpened(link.target_id);history.pushState({...history.state,tfamScroll:scrollY},'','#vestigium/'+link.target_category+'/'+link.target_id);}
 function close(){closeDialog(dialog.current,()=>{setOpened(null);history.replaceState({...history.state,tfamScroll:scrollY},'','#vestigium/'+category);});}
 function jump(rank:number){setCurrentRank(rank);document.getElementById('vest-rank-'+rank)?.scrollIntoView({behavior:'smooth',block:'start'});}
 function art(m:Item,large=false){
  const Symbol={mineral:Gem,botanical:Leaf,creature:PawPrint,material:Layers,device:Compass,armament:Swords,phenomenon:Sparkles,entity:Eye,complex:Network}[m.category];
  const source=exhibitArtwork(m,large||view==='exhibition',artErrors);
  return source?<MediaImage key={source} src={source+(assetVersion?'?v='+assetVersion:'')} alt={loc(m,'name')} width={640} height={640} loading={large?'eager':'lazy'} decoding="async" onError={()=>setArtErrors(v=>new Set([...v,source]))}/>:<span className="vest-art-pending"><span className="vest-pending-orbit" aria-hidden="true"><Symbol strokeWidth={1}/></span><span className="vest-pending-id" aria-hidden="true">{m.id.replace(/-/g,' · ')}</span><small>{m.artwork?t('Ảnh chưa tải được','Image could not be loaded'):t('Ảnh đang hoàn thiện','Illustration forthcoming')}</small><span className="vest-pending-invite">{t('Mở hồ sơ để khám phá','Open the dossier to explore')}</span></span>;
 }

 function amount(m:Item){const q=m.quantity;return (quantityLabels[q?.kind||'unknown'][vi?0:1])+(q?.count?' · '+q.count:'');}
 function properties(ps:Item['skills']){return ps.map((p,i)=><div className="vest-property" key={p.name_vi+i}><h4>{loc(p,'name')}</h4><p>{loc(p,'description')}</p></div>);}
 const applications=selected?.applications||[],applicationGroups=applications.reduce<{key:string;title:string;list:Item['skills']}[]>((a,p,i)=>{const key=p.group_vi||String(Math.floor(i/8));let g=a.find(x=>x.key===key);if(!g){g={key,title:loc(p,'group')||t('Vận dụng ','Applications ')+(a.length+1),list:[]};a.push(g);}g.list.push(p);return a;},[]);
 return <section data-view={view} className="vest-collection vest211 vest-boutique-v250 vest-v265 tfam-section-ambient" aria-labelledby="vest-title">
  <ImperialAmbientShader variant="vestigium" />
  <ImperialSectionHeader
   kicker="Maison Vestigium · Cosmic Artifact Archive"
   title={isGuard?'Royal Guard Pendants':categoryName}
   subtitle={isGuard?'One hundred numbers revealed through the chronicles.':'Traces of impossible worlds — collected, classified, and sealed.'}
   titleId="vest-title"
   countValue={loading?'—':resultCount}
   countLabel={resultCount===1?'exhibit':'exhibits'}
   rightControls={
    <div className="vest265-header-actions">
     <div className="imp-hero-seg vest265-view-seg" role="group" aria-label="Collection presentation">
      {(['exhibition','catalogue'] as const).map(mode=><button key={mode} type="button" aria-pressed={view===mode} className={view===mode?'is-active':''} onClick={()=>setView(mode)}>{mode==='exhibition'?<><Sparkles size={13} aria-hidden="true"/> Exhibition</>:<><Layers size={13} aria-hidden="true"/> Catalogue</>}</button>)}
     </div>
     <button type="button" className="vest-vault-trigger" onClick={()=>setVaultOpen(true)}>
      <ShoppingBag size={14} aria-hidden="true"/>
      <span>Imperial Vault ({vault.length})</span>
     </button>
    </div>
   }
   bottomBar={
    <div className="vest265-header-bar">
     <div id="vest-collection-browse" className="vest-categories vest265-cat-tabs" role="tablist" aria-label={t('Nhóm Vestigium','Vestigium categories')}>
      {categories.map(c=>{
       const active=category===c.id;
       return <button key={c.id} id={'vest-tab-'+c.id} type="button" role="tab" aria-selected={active} aria-controls="vest-shelves" tabIndex={active?0:-1} className={'imp-tab-btn vest265-cat-tab'+(active?' is-active':'')} onClick={()=>choose(c.id)} onKeyDown={e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft'||e.key==='Home'||e.key==='End'){e.preventDefault();const i=categories.findIndex(v=>v.id===category),next=e.key==='Home'?0:e.key==='End'?categories.length-1:(i+(e.key==='ArrowRight'?1:-1)+categories.length)%categories.length;choose(categories[next].id);document.getElementById('vest-tab-'+categories[next].id)?.focus();}}}>
        <span>{vi?c.vi:c.en}</span>
        {active&&<span className="imp-tab-rail vest265-cat-rail" aria-hidden="true"/>}
       </button>;
      })}
     </div>
     <div className="vest265-tools-inline">
      <label className="imp-hero-search vest265-search">
       <Search size={15} aria-hidden="true"/>
       <input type="text" value={query} onChange={e=>setQuery(e.target.value)} placeholder={t('Tìm tên hoặc hình thái…','Find a name or form…')} aria-label={t('Tìm hiện vật','Find an exhibit')}/>
       {query&&<button type="button" className="vest265-clear-search" aria-label="Clear search" onClick={()=>setQuery('')}><X size={14}/></button>}
      </label>
      <div className="vest265-abundance-field">
       <label htmlFor="vest-abundance-select" className="vest265-select-label">{t('Số lượng','Abundance')}</label>
       <select id="vest-abundance-select" className="vest265-abundance-select" value={abundance} onChange={e=>setAbundance(e.target.value)} aria-label={t('Số lượng','Abundance')}>
        <option value="all">{t('Tất cả','All')}</option>
        {Object.entries(quantityLabels).map(([k,v])=><option key={k} value={k}>{v[vi?0:1]}</option>)}
       </select>
      </div>
     </div>
    </div>
   }
  />

  {view==='exhibition'&&<section className="vest-collection-intro vest265-specimen-stage" aria-label="Featured specimens">
   <div className="vest265-stage-head">
    <div className="vest265-stage-copy">
     <span className="vest265-stage-kicker">Curated Obsidian Showcase · {isGuard?'Numbered Series':categoryName}</span>
     <p>{isGuard?'Three sealed emblems from the Royal Guard register.':'Three signature specimens held under observatory light.'}</p>
    </div>
    <button type="button" className="vest-collection-action vest265-stage-jump" onClick={()=>document.getElementById('vest-shelves')?.scrollIntoView({behavior:'smooth',block:'start'})}>
     <span>Browse {isGuard?'the numbered shelves':categoryName.toLowerCase()+' shelves'}</span>
     <ChevronDown size={16} aria-hidden="true"/>
    </button>
   </div>
   <SceneStage identity={category+':'+collectionArt.map(m=>m.id).join(':')} kind="collection" className={'collection-scene collection-'+category}>
    <div className="collection-scene-light" data-scene-plane="environment" aria-hidden="true"/>
    <div className="collection-ensemble" data-scene-plane="subject">
     {collectionArt.map(m=><ImperialPhysicalCard as="button" maxTilt={5.5} type="button" className="collection-specimen" key={m.id} style={{'--vest-color':ranks[m.rarity]?.color||'#e6c78f'} as CSSProperties} onClick={e=>open(m,e.currentTarget)} aria-label={'Inspect '+loc(m,'name')}>
      <span className="collection-specimen-art">{art(m,true)}</span>
      <span className="collection-specimen-rank">{ranks[m.rarity]?.en||'Artifact'}</span>
      <span className="collection-specimen-name">{loc(m,'name')}</span>
      <span className="collection-specimen-inspect">Inspect Dossier <ChevronRight size={14} aria-hidden="true"/></span>
     </ImperialPhysicalCard>)}
     {!collectionArt.length&&<div className="collection-sealed"><Crown size={56} strokeWidth={1}/><p>{loading?'Opening the collection…':error?'The collection could not be loaded. Retry below.':'The collection awaits your reading discoveries.'}</p></div>}
    </div>
   </SceneStage>
  </section>}
  {isGuard&&guardNumbers.length>0&&<section className="guard211-numbers" aria-label="Royal Guard numbers"><header><h2>The numbered collection</h2><button type="button" onClick={()=>setGuardNumber('all')} aria-pressed={guardNumber==='all'}>All numbers</button><label>Find a number<input type="text" inputMode="numeric" value={guardNumber==='all'?'':guardNumber} onChange={e=>setGuardNumber(e.target.value.replace(/\D/g,'').slice(0,3)||'all')} placeholder="1-100" aria-label="Find Guard number"/></label></header><nav aria-label="Guard number ranges">{[0,20,40,60,80].filter(start=>guardNumbers.some(n=>n>start&&n<=start+20)).map(start=><button key={start} type="button" aria-pressed={guardRange===start} onClick={()=>setGuardRange(start)}>{start+1}-{start+20}</button>)}</nav><div>{guardNumbers.filter(n=>n>guardRange&&n<=guardRange+20).map(number=><button key={number} type="button" aria-pressed={guardNumber===String(number)} data-discovered={availableGuardNumbers.has(number)} aria-label={'Guard '+number+(availableGuardNumbers.has(number)?' · Discovered':' · No revealed records yet')} onClick={()=>setGuardNumber(guardNumber===String(number)?'all':String(number))}>{String(number).padStart(2,'0')}</button>)}</div></section>}
  {!loading&&!error&&<div className="vest-result-status"><p role="status" aria-live="polite">{exhibitCount(resultCount)}{filtering?' matching your filters':' in this group'}{concealedCount>0&&' · More records await story discoveries'}</p>{filtering&&<button type="button" onClick={clearFilters}><X size={15}/>{t('Xóa bộ lọc','Clear filters')}</button>}</div>}
  {!loading&&!error&&filtering&&resultCount===0&&<p className="vest-no-exhibit" role="status">{t('Chưa tìm thấy hiện vật phù hợp. Hãy đổi từ khóa hoặc xóa bộ lọc.',isGuard&&guardNumber!=='all'?'No revealed records for this Guard number yet. Continue the chronicles or choose another number.':'No exhibits match. Try another search or clear the filters.')}</p>}
  {opened&&!loading&&!error&&!selected&&!lockedSelection&&<div className="vest-link-error" role="status"><p>{t('Không tìm thấy hồ sơ trong nhóm này. Chọn một hiện vật trên kệ để tiếp tục.','This dossier was not found in this group. Choose an exhibit from the shelves to continue.')}</p><button type="button" onClick={close}>{t('Về bộ sưu tập','Back to collection')}</button></div>}
  {isGuard&&!representative&&<div className="vest-guard-origin"><ImperialMaterialIcon kind="guard" size={56} active interactive /><div><h3>Royal Guard Pendants</h3><p>One hundred numbers. A collection revealed through the chronicles.</p><a href="/chronicles">Continue reading to discover the sealed records</a></div></div>}
  {isGuard&&representative&&<div className="vest-guard-origin"><div className="vest-guard-emblem vest-origin-art" aria-hidden="true">{art(representative)}</div><div><p className="eyebrow">{t('MỘT HỆ ẤN HIỆU. NHIỀU SẢN PHẨM.','ONE SERIES. MANY CREATIONS.')}</p><h3>{loc(representative,'name')}</h3><p>{t('Một trăm mặt sư tử, cùng bậc Kỳ tích. Trang bị triển khai có bậc và số lượng riêng.','One hundred lion faces, all Wondrous. Deployed equipment has its own rank and abundance.')}</p><button type="button" onClick={e=>open(representative,e.currentTarget)}>{t('Mở hồ sơ đại diện 1 đến 100','Open the representative dossier, 1 to 100')}<BookOpen size={16}/></button></div></div>}
  {category==='complex'&&<p className="vest-group-note">{t('Nhiều bản chất cùng vận hành trong một hiện hữu: cơ thể, khoáng thể, khí cụ hoặc miền hiện tượng. Mỗi hồ sơ ghi rõ các phần cấu thành và điều xảy ra khi chúng kết hợp.','Multiple natures working within one existence: body, mineral, device or phenomenal domain. Each dossier records its constituents and what their union makes possible.')}</p>}
  {view==='catalogue'?<section id="vest-shelves" className="vest211-catalogue" aria-label="Exhibit catalogue">{loading?<p role="status">Opening the catalogue…</p>:error?<div role="alert"><p>The catalogue could not load.</p><button type="button" onClick={()=>setRetry(n=>n+1)}>Retry</button></div>:ordered.map(m=><button key={m.id} type="button" className="vest211-catalogue-row" style={{'--vest-color':ranks[m.rarity].color} as CSSProperties} onClick={e=>open(m,e.currentTarget)}><span className="vest211-catalogue-art">{art(m)}</span><span><strong>{loc(m,'name')}</strong><small>{loc(m,'form')}</small></span><span className="vest265-cat-rank">{ranks[m.rarity].en}</span><small>{amount(m)}</small><ChevronRight size={18}/></button>)}</section>:<div className="vest-gallery"><aside hidden={!availableRanks.length} className="vest-depth-nav" aria-label={t('Các tầng trưng bày','Exhibition tiers')}><span>{t('TẦNG','TIER')}</span>{availableRanks.map(({rank:r,index:i})=><button key={i} type="button" className={'vest-rank-option vest-tier-'+i} aria-current={navigationRank===i?'step':undefined} style={{'--vest-color':r.color} as CSSProperties} onClick={()=>jump(i)}><i/>{vi?r.vi:r.en}</button>)}</aside><div id="vest-shelves" ref={shelves} role="tabpanel" aria-labelledby={'vest-tab-'+category} aria-busy={loading} className="vest-shelves"><label hidden={!availableRanks.length} className="vest-mobile-depth">{t('Đi tới tầng','Go to tier')}<select value={navigationRank} onChange={e=>jump(Number(e.target.value))}>{availableRanks.map(({rank:r,index:i})=><option value={i} key={i}>{vi?r.vi:r.en}</option>)}</select></label>
  {loading?<div className="vest-loading" role="status"><Gem size={30}/><p>{t('Đang mở các tầng lưu trữ…','Opening the archive shelves…')}</p></div>:error?<div className="vest-loading" role="alert"><p>{t('Chưa tải được bộ sưu tập.','The collection could not be loaded.')}</p><button type="button" onClick={()=>setRetry(v=>v+1)}><RefreshCw size={16}/>{t('Thử lại','Retry')}</button></div>:availableRanks.map(({rank,index:r})=>{const row=shelfItems.filter(m=>m.rarity===r);return <section id={'vest-rank-'+r} data-rarity={r} key={r} className={'vest-tier vest-tier-'+r} style={{'--vest-color':rank.color} as CSSProperties}><header><span className="vest-roman">{['I','II','III','IV','V','VI','VII','VIII'][r]}</span><div><small>{vi?categories.find(c=>c.id===category)?.vi:categories.find(c=>c.id===category)?.en}</small><h3>{vi?rank.vi:rank.en}</h3></div><span className="vest-tier-count">{exhibitCount(row.length)}</span></header><div className="vest-tier-objects">{row.map(m=><ImperialPhysicalCard as="button" maxTilt={5.5} key={m.id} type="button" onClick={e=>open(m,e.currentTarget)} className={'vest-object '+(['creature','entity','phenomenon'].includes(m.category)?'vest-living':'')}><span className="vest-object-art"><span className="vest-spotlight" aria-hidden="true"/>{art(m)}<span className="vest-plinth" aria-hidden="true"/></span><span className="vest-name">{loc(m,'name')}</span><span className="vest-form">{loc(m,'form')}</span><span className="vest-abundance">{amount(m)}</span><span className="vest-object-line" aria-hidden="true"/></ImperialPhysicalCard>)}</div>{!row.length&&<p className="vest-no-exhibit">{t(query||abundance!=='all'||guardNumber!=='all'?'Bộ lọc chưa tìm thấy hiện vật ở tầng này.':'Chưa có hiện vật được ghi nhận ở tầng này.',query||abundance!=='all'||guardNumber!=='all'?'No exhibits match the filters on this tier.':'No exhibits recorded on this tier.')}</p>}</section>;})}
  {isGuard&&!loading&&!error&&academyItems.length>0&&<section className="vest-academy"><h3>{t('Bốn sabre Học viện','The Four Academy Sabres')}</h3><p>{t('Bốn hiện vật riêng bậc Kỳ tích. Mỗi thanh là đơn chiếc trong bộ bốn; đây là các sabre gốc được lưu cạnh hệ Cận vệ để đối chiếu.','Four individual Wondrous objects. Each blade is a singleton within the set; these original sabres are held beside the Guard collection for comparison.')}</p><div className="vest-tier-objects">{academyItems.map(m=><button type="button" className="vest-object vest-tier-4" key={m.id} style={{'--vest-color':ranks[m.rarity].color} as CSSProperties} onClick={e=>open(m,e.currentTarget)}><span className="vest-object-art"><span className="vest-spotlight" aria-hidden="true"/>{art(m)}<span className="vest-plinth" aria-hidden="true"/></span><span className="vest-name">{loc(m,'name')}</span><span className="vest-abundance">{amount(m)}</span><span className="vest-object-line" aria-hidden="true"/></button>)}</div></section>}
  </div></div>}
  {lockedSelection&&!loading&&<section className="vest211-locked" role="status"><h2>A discovery still sealed</h2><p>This record contains story revelations. Continue the chronicles to inspect it.</p><a href="/chronicles">Continue reading</a><button type="button" onClick={close}>Return to collection</button></section>}
  {selected&&<dialog ref={dialog} className={'vest-dialog '+(!unsealed?'vest-contained ':'')+'vest-tier-'+selected.rarity+(selected.profile_status==='visual'?' vest-visual-dialog':'')} style={{'--vest-color':ranks[selected.rarity].color} as CSSProperties} aria-labelledby="vest-item-title" onCancel={e=>{e.preventDefault();close();}} onClick={e=>{if(e.target===e.currentTarget)close();}}><button type="button" className="vest-close" onClick={close} aria-label={t('Đóng hồ sơ','Close dossier')}><X/></button><article><div className="vest-detail-display">{!unsealed&&<button type="button" className="vest-unseal" onClick={()=>{if(selected){sealOpened.current.add(selected.id);try{sessionStorage.setItem('tfam-unsealed:'+selected.id,'1');}catch{}}playArchiveSeal();setUnsealed(true);}}><Shield size={35} strokeWidth={1}/><span>{t('MỞ NIÊM PHONG','UNSEAL THE RECORD')}</span><small>{t('Chạm để mở hồ sơ lưu trữ','Touch to open the archive record')}</small></button>}<ArtifactStage category={selected.category} identity={selected.id} inspect><div className="vest-detail-art" style={{viewTransitionName:'tfam-carried-art'}}>{art(selected,true)}</div></ArtifactStage><span className="vest-detail-rarity">{vi?ranks[selected.rarity].vi:ranks[selected.rarity].en}</span>{artErrors.has(selected.artwork||'')&&<button type="button" className="vest-art-retry" onClick={()=>setArtErrors(v=>{const next=new Set(v);next.delete(selected.artwork||'');next.delete(selected.thumbnail||'');return next;})}><RefreshCw size={16}/>{t('Tải lại ảnh','Retry image')}</button>}</div><div className="vest-detail-copy" aria-hidden={!unsealed} inert={!unsealed}><h2 id="vest-item-title" className="vest-name">{loc(selected,'name')}</h2><p className="vest-detail-category">{vi?categories.find(c=>c.id===category)?.vi:categories.find(c=>c.id===category)?.en}</p><p className="vest-detail-form">{loc(selected,'form')}</p><div className="vest-record-tags"><span>{amount(selected)}</span><span>{selected.canon_register?'TFAM - POWER':selected.origin==='canon'?t('Có trong bản thảo','Recorded in the story'):t('Sáng tác mở rộng','Original expansion')}</span>{selected.classification_status==='editorial'&&selected.origin==='canon'&&<span>{t('Bậc trưng bày đề xuất','Provisional display rank')}</span>}{selected.royal_guard?.number&&<span>{selected.royal_guard.number}. {presentationPunctuation(selected.royal_guard.label||'')}</span>}</div>{selected.profile_status==='visual'?<p className="vest-visual-note">{t('Hồ sơ nội dung sẽ được bổ sung sau.','The written dossier will follow.')}</p>:<>{(selected.ownerDisplayName||loc(selected,'owner'))&&<p className="vest-owner">{t('Người lưu giữ','Custodian')}: {selected.boundCharacterId?<a href={'/#archive/castilian_empire/characters/'+encodeURIComponent(selected.boundCharacterId)}>{selected.ownerDisplayName||loc(selected,'owner')}</a>:loc(selected,'owner')}</p>}{loc(selected,'epigraph')&&<p className="vest-epigraph"><em>{exhibitEpigraph(loc(selected,'epigraph'))}</em></p>}<section><h3><BookOpen size={18}/>{t('Nguồn gốc Vestigium','Vestigium lore')}</h3>{loc(selected,'lore').split(/\n\s*\n/).map((p,i)=><p key={i}>{p}</p>)}</section>{extraTraits.length>0&&<section><h3><Shield size={18}/>{t('Đặc tính','Traits')}</h3>{extraTraits.map((s,i)=><div className="vest-property" key={i}><h4>{loc(s,'name')}</h4><p>{loc(s,'description')}</p></div>)}</section>}{extraSkills.length>0&&<section className="vest-abilities"><h3><Gem size={18}/>{t('Kỹ năng','Skills')}<small className="vest-skill-count">{extraSkills.length}</small></h3>{extraSkills.length<=8?extraSkills.map(s=><div className="vest-property" key={s.name_vi}><h4>{loc(s,'name')}</h4><p>{loc(s,'description')}</p></div>):<div className="vest-skill-groups">{skillGroups.map(g=><details className="vest-skill-group" key={g.key}><summary><span>{vi?g.vi:g.en}</span><small>{g.skills.length} {t('năng lực','abilities')}</small></summary><div>{g.skills.map(s=><div className="vest-property" key={s.name_vi}><h4>{loc(s,'name')}</h4><p>{loc(s,'description')}</p></div>)}</div></details>)}</div>}</section>}<section className="vest-cost"><h3>{t('Giới hạn','Limits')}</h3><p>{loc(selected,'limits')}</p></section>{!!selected.components?.length&&<section className="vest-components"><h3><Network size={18}/>{t('Cấu thành phức hợp','Complex Constituents')}</h3>{properties(selected.components||[])}</section>}<section><h3><Flame size={18}/>{useIncludesAbility?t('Công dụng và năng lực chủ đạo','Uses and Core Working'):t('Công dụng','Uses')}</h3><p>{loc(selected,'use')}</p></section>{!!selected.relationships?.length&&<section className="vest-relations"><h3><Network size={18}/>{t('Khai thác và ứng dụng liên quan','Related Materials and Uses')}</h3>{selected.relationships.filter(link=>canRevealExhibit(link.target_id,discovery.covered)).map(link=><button key={link.target_id+link.relation} type="button" onClick={()=>followRelated(link)}><span>{loc(link,'label')}</span><ChevronRight size={16}/></button>)}</section>}<details className="vest-source"><summary><ScrollText size={15}/>{t('Ghi chú lưu trữ','Archive notes')}</summary>{applications.length>0&&<section><h3><Layers size={18}/>{t('Phương thức vận dụng','Applications')}</h3><p className="vest-section-note">{t('Các cách khai thác cơ chế của hiện vật trong những hoàn cảnh khác nhau.','Ways of employing the exhibit’s workings in different circumstances.')}</p>{applicationGroups.map(g=><details className="vest-skill-group" key={g.key}><summary><span>{g.title}</span><small>{g.list.length}</small></summary><div>{properties(g.list)}</div></details>)}</section>}{loc(selected,'behavior')&&<section><h3><Heart size={18}/>{t('Tính cách & Phản ứng','Disposition & Responses')}</h3><p>{loc(selected,'behavior')}</p></section>}<p>{loc(selected,'rarity_note')}</p>{selected.quantity&&<p>{loc(selected.quantity,'note')}</p>}{selected.royal_guard?.relation==='deployment'&&<button type="button" className="vest-related" onClick={()=>{setCategory('royal-guard');setOpened('device-003');history.pushState({...history.state},'','#vestigium/royal-guard/device-003');}}><Crown size={16}/>{t('Xem hệ dây chuyền Cận vệ','View the Royal Guard pendant series')}</button>}<p>{selected.origin==='canon'?t('Hiện vật đã được ghi nhận trong bản thảo TFAM.','Recorded in the TFAM manuscript.'):t('Hồ sơ mở rộng được sáng tác cho Vestigium Collection.','An original expansion authored for the Vestigium Collection.')}</p>{selected.sources.map((s,i)=><p key={i}><span>{t('Tập','Volume')} {s.volume} · {typeof s.chapter==='number'?t('Chương','Chapter')+' ':''}{s.chapter}</span></p>)}</details></>}<div className="vest-card-acquire-row"><span>{amount(selected)} · {ranks[selected.rarity].en}</span><button type="button" className={"vest-reserve-btn"+(vault.some(v=>v.id===selected.id)?" is-reserved":"")} onClick={e=>toggleVault(selected,e)}>{vault.some(v=>v.id===selected.id)?<><Check size={13}/> Reserved in Vault</>:<><ShoppingBag size={13}/> Reserve in Vault</>}</button></div><nav className="vest-adjacent"><button type="button" disabled={index<=0} onClick={()=>open(ordered[index-1])}><ChevronLeft size={16}/>{t('Trước','Previous')}</button><button type="button" onClick={close}>{t('Về kệ','Back to shelf')}</button><button type="button" disabled={index<0||index>=ordered.length-1} onClick={()=>open(ordered[index+1])}>{t('Tiếp','Next')}<ChevronRight size={16}/></button></nav></div></article></dialog>}
  {vaultOpen&&<><div className="vest-vault-backdrop" onClick={()=>setVaultOpen(false)}/><aside className="vest-vault-drawer" role="dialog" aria-modal="true" aria-label="Imperial Vault">
   <div className="vest-vault-head">
    <div className="vest-vault-title-group">
     <span className="vest-vault-kicker">Private Curation</span>
     <h2>Imperial Vault <small>{vault.length}</small></h2>
    </div>
    <button type="button" className="vest-vault-close" aria-label="Close vault" onClick={()=>setVaultOpen(false)}><X size={20}/></button>
   </div>
   {vault.length===0?(
    <div className="vest-vault-empty-card">
     <span className="vest-vault-empty-medallion" aria-hidden="true"><ImperialMaterialIcon kind="vestigium" size={52} active interactive /></span>
     <h3>Your Imperial Vault Awaits</h3>
     <p className="vest-vault-empty">Inspect any Vestigium artifact and select <strong>Reserve in Vault</strong> to seal it into your personal collection.</p>
     <button type="button" className="vest-vault-return-btn" onClick={()=>setVaultOpen(false)}>Return to Collection</button>
    </div>
   ):(
    <div className="vest-vault-list">
     {vault.map(v=>{
      const dotColor=ranks.find(r=>r.en===v.rank)?.color||'#e6c78f';
      return <div key={v.id} className="vest-vault-item" style={{'--dot-color':dotColor} as CSSProperties}>
       <span className="vest-vault-dot" aria-hidden="true"/>
       <div className="vest-vault-item-copy">
        <strong>{v.name}</strong>
        <small>{v.rank} · {v.category}</small>
       </div>
       <button type="button" className="vest-vault-remove" onClick={()=>setVault(prev=>{const next=prev.filter(x=>x.id!==v.id);try{localStorage.setItem('tfam-vestigium-vault-v1',JSON.stringify(next));}catch{}return next;})}>Remove</button>
      </div>;
     })}
    </div>
   )}
  </aside></>}
 </section>;
}
