'use client';
import type {MouseEventHandler} from 'react';
import '../site-sections.css';
import TfamBrandLogo from './TfamBrandLogo';
import {ChroniclesFolioIcon,CompassAtlasIcon,CrownTierIcon,RealmsStandardIcon,VestigiumGemIcon} from './TfamIcons';
import {preloadChronicles,preloadVestigium} from '../../lib/motion/load-surfaces';

type Props={
 section?: 'faction'|'vestigium'|'reader'|'subscribe'|'timeline';
 lang?: string;
 onClickCapture?: MouseEventHandler<HTMLElement>;
};

export default function SiteSectionNav({section,lang='en',onClickCapture}:Props){
 const t=(vi:string,en:string)=>lang==='vi'?vi:en;
 const preload=(task:()=>Promise<unknown>)=>void task().catch(()=>{});
 return (
  <nav onClickCapture={onClickCapture} className="site-section-nav" aria-label={t('Các không gian TFAM','TFAM destinations')}>
   <TfamBrandLogo variant="compact" href="/" className="tfam-brand--section-nav" />
   <div style={{ flexWrap: 'wrap', minWidth: 0 }}>
    <a href="/chronicles" onPointerEnter={()=>preload(preloadChronicles)} onFocus={()=>preload(preloadChronicles)} aria-current={section==='reader'?'page':undefined}><ChroniclesFolioIcon size={22}/>{t('Đọc truyện','Read')}</a>
    <a href="/#atlas/castilian_empire/1715" aria-current={section==='faction'?'page':undefined}><CompassAtlasIcon size={22}/>{t('Thế giới','Atlas')}</a>
    <a href="/#archive/castilian_empire/characters">Characters</a>
    <a href="/vestigium" onPointerEnter={()=>preload(preloadVestigium)} onFocus={()=>preload(preloadVestigium)} aria-current={section==='vestigium'?'page':undefined}><VestigiumGemIcon size={22}/>Vestigium</a>

    <a href="/subscribe" aria-current={section==='subscribe'?'page':undefined}><CrownTierIcon size={22}/>Imperial Tier</a>
    <a href="/timeline" aria-current={section==='timeline'?'page':undefined}><RealmsStandardIcon size={22}/>{t('Dòng thời gian','Timeline')}</a>
   </div>
  </nav>
 );
}
