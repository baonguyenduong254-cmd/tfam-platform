'use client';

import './imperial-archetype-plate.css';

import {ChevronRight,Compass,Crown,ScrollText,Shield,Sparkles,Swords} from 'lucide-react';
import {useEffect,useRef,type CSSProperties} from 'react';
import {
 resolveArchetypeTheme,
 type ArchetypeCourtGroup,
} from '../../lib/character-archetype-theme';
import {RATING_AXES,type RatingAxisKey,type RatingBreakdown} from '../../lib/character-rating';
import {assetUrl} from '../../lib/media/asset-url';
import ImperialPhysicalCard from './ImperialPhysicalCard';

const AXIS_ICONS:Record<RatingAxisKey,typeof Swords>={
 martial:Swords,
 vestigium:Sparkles,
 tactics:Compass,
 statecraft:ScrollText,
 presence:Crown,
 resolve:Shield,
};

type Spark={
 x:number;
 y:number;
 vx:number;
 vy:number;
 radius:number;
 alpha:number;
 phase:number;
 rgb:[number,number,number];
};

const GOLD_RGB:[number,number,number]=[248,222,162];

function createSparks(
 width:number,
 height:number,
 primaryRgb:[number,number,number],
 secondaryRgb:[number,number,number],
):Spark[]{
 const count=20;
 const sparks:Spark[]=[];
 for(let i=0;i<count;i++){
  const paletteRoll=i%5;
  const rgb=paletteRoll<2?primaryRgb:paletteRoll<4?secondaryRgb:GOLD_RGB;
  sparks.push({
   x:((i*73+19)%100)/100*width,
   y:((i*41+11)%100)/100*height,
   vx:((i%7)-3)*0.035,
   vy:-0.14-((i*17)%10)*0.025,
   radius:0.85+((i*13)%10)*0.12,
   alpha:0.28+((i*23)%10)*0.055,
   phase:i*0.65,
   rgb,
  });
 }
 return sparks;
}

/**
 * Interactive 3D physical Imperial Archetype plate replacing the flat dossier grade box.
 * Combines baked PBR medallions, axis-matched dark-fantasy plate textures, 3D spring tilt,
 * dual-pillar gem badges, and throttled 2D Canvas atmospheric sparks.
 */
export default function ImperialArchetypePlate({
 rating,
 group='official',
 variant='hero',
 onClick,
}:{
 rating:RatingBreakdown;
 group?:ArchetypeCourtGroup;
 variant?:'hero'|'radar';
 onClick?:()=>void;
}){
 const theme=resolveArchetypeTheme(rating,group);
 const canvasRef=useRef<HTMLCanvasElement|null>(null);

 const p1Def=RATING_AXES.find(a=>a.key===theme.primaryAxis)||RATING_AXES[0];
 const p2Def=RATING_AXES.find(a=>a.key===theme.secondaryAxis)||RATING_AXES[1];
 const P1Icon=AXIS_ICONS[p1Def.key];
 const P2Icon=AXIS_ICONS[p2Def.key];

 const r1=theme.primary.rgb[0],g1=theme.primary.rgb[1],b1=theme.primary.rgb[2];
 const r2=theme.secondary.rgb[0],g2=theme.secondary.rgb[1],b2=theme.secondary.rgb[2];

 useEffect(()=>{
  const canvas=canvasRef.current;
  if(!canvas)return;
  const ctx=canvas.getContext('2d');
  if(!ctx)return;

  const reduceMotion=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const dpr=Math.min(window.devicePixelRatio||1,1.5);
  let width=0;
  let height=0;
  let sparks:Spark[]=[];
  let rafId=0;
  let isVisible=true;
  let tick=0;

  const syncSize=()=>{
   const rect=canvas.getBoundingClientRect();
   const nextW=Math.max(120,Math.round(rect.width));
   const nextH=Math.max(64,Math.round(rect.height));
   if(nextW===width&&nextH===height)return;
   width=nextW;
   height=nextH;
   canvas.width=Math.round(width*dpr);
   canvas.height=Math.round(height*dpr);
   ctx.setTransform(dpr,0,0,dpr,0,0);
   sparks=createSparks(width,height,[r1,g1,b1],[r2,g2,b2]);
  };

  const drawFrame=(animate:boolean)=>{
   if(!width||!height)return;
   ctx.clearRect(0,0,width,height);
   tick+=0.032;

   for(const s of sparks){
    if(animate){
     s.x+=s.vx+Math.sin(tick+s.phase)*0.12;
     s.y+=s.vy;
     if(s.y<-6){
      s.y=height+6;
      s.x=(s.x+width*0.37)%width;
     }
     if(s.x<-6)s.x=width+6;
     if(s.x>width+6)s.x=-6;
    }

    const pulse=animate?0.65+0.35*Math.sin(tick*1.5+s.phase):0.85;
    const a=Math.min(0.88,s.alpha*pulse);
    const [cr,cg,cb]=s.rgb;

    const grad=ctx.createRadialGradient(s.x,s.y,0,s.x,s.y,s.radius*3.4);
    grad.addColorStop(0,`rgba(255,248,225,${(a*0.95).toFixed(3)})`);
    grad.addColorStop(0.4,`rgba(${cr},${cg},${cb},${(a*0.62).toFixed(3)})`);
    grad.addColorStop(1,`rgba(${cr},${cg},${cb},0)`);

    ctx.fillStyle=grad;
    ctx.beginPath();
    ctx.arc(s.x,s.y,s.radius*3.4,0,Math.PI*2);
    ctx.fill();
   }
  };

  syncSize();
  drawFrame(false);

  const loop=()=>{
   if(!isVisible||document.hidden||reduceMotion){
    rafId=0;
    return;
   }
   drawFrame(true);
   rafId=requestAnimationFrame(loop);
  };

  const startLoop=()=>{
   if(!reduceMotion&&isVisible&&!document.hidden&&!rafId){
    rafId=requestAnimationFrame(loop);
   }
  };

  const ro=new ResizeObserver(()=>{
   syncSize();
   if(reduceMotion)drawFrame(false);
  });
  ro.observe(canvas);

  const io=new IntersectionObserver(entries=>{
   isVisible=entries.some(entry=>entry.isIntersecting);
   if(isVisible){
    startLoop();
   }else if(rafId){
    cancelAnimationFrame(rafId);
    rafId=0;
   }
  },{threshold:0.05});
  io.observe(canvas);

  const onVis=()=>{
   if(document.hidden&&rafId){
    cancelAnimationFrame(rafId);
    rafId=0;
   }else if(!document.hidden&&isVisible){
    startLoop();
   }
  };
  document.addEventListener('visibilitychange',onVis);

  startLoop();

  return()=>{
   if(rafId)cancelAnimationFrame(rafId);
   ro.disconnect();
   io.disconnect();
   document.removeEventListener('visibilitychange',onVis);
  };
 },[r1,g1,b1,r2,g2,b2]);

 const cardStyle={
  '--arch-grade-from':theme.grade.from,
  '--arch-grade-mid':theme.grade.mid,
  '--arch-grade-to':theme.grade.to,
  '--arch-grade-ring':theme.grade.ring,
  '--arch-grade-glow':theme.grade.glow,
  '--arch-grade-core':theme.grade.coreTint,
  '--arch-medallion-filter':theme.grade.filterHue,
  '--arch-p1-from':theme.primary.from,
  '--arch-p1-to':theme.primary.to,
  '--arch-p1-glow':theme.primary.glow,
  '--arch-p1-tint':theme.primary.tint,
  '--arch-p2-from':theme.secondary.from,
  '--arch-p2-to':theme.secondary.to,
  '--arch-p2-glow':theme.secondary.glow,
  '--arch-p2-tint':theme.secondary.tint,
  '--card-glow':theme.grade.glow,
 } as CSSProperties;

 const content=<>
  <span className="arch-plate-bg" aria-hidden="true">
   <img
    className="arch-plate-backdrop"
    src={assetUrl(theme.backdropPath)}
    alt=""
    loading="eager"
    decoding="async"
   />
   <span className="arch-plate-wash"/>
   <span className="arch-plate-sheen"/>
  </span>

  <canvas ref={canvasRef} className="arch-plate-sparks" aria-hidden="true"/>

  <span className="arch-plate-corners" aria-hidden="true">
   <i/><i/><i/><i/>
  </span>

  <span className="arch-medallion" aria-label={`Overall grade ${rating.overallGrade}, score ${rating.overallScore}`}>
   <span className="arch-medallion-halo" aria-hidden="true"/>
   <span className="arch-medallion-core" aria-hidden="true">
    <img src={assetUrl(theme.emblemAsset)} alt="" loading="eager" decoding="async"/>
   </span>
   <img
    className="arch-medallion-frame"
    src={assetUrl(theme.medallionFrameAsset)}
    alt=""
    loading="eager"
    decoding="async"
    aria-hidden="true"
   />
   <span className="arch-medallion-label">
    <strong>{rating.overallGrade}</strong>
   </span>
   <span className="arch-medallion-score">{rating.overallScore}</span>
  </span>

  <span className="arch-plate-copy">
   <span className="arch-plate-eyebrow">
    <i aria-hidden="true"/>
    <span>{variant==='hero'?'Imperial Archetype':'Imperial Evaluation'}</span>
   </span>
   <b>{rating.archetype}</b>
   <span className="arch-plate-pillars">
    <span className="arch-pillar-gem is-primary">
     <P1Icon size={11} strokeWidth={2} aria-hidden="true"/>
     <span>{p1Def.label}</span>
     <em>{rating.scores[p1Def.key]}</em>
    </span>
    <span className="arch-pillar-gem is-secondary">
     <P2Icon size={11} strokeWidth={2} aria-hidden="true"/>
     <span>{p2Def.label}</span>
     <em>{rating.scores[p2Def.key]}</em>
    </span>
   </span>
  </span>

  {onClick&&<span className="arch-plate-arrow" aria-hidden="true">
   <ChevronRight size={17} strokeWidth={1.8}/>
  </span>}
 </>;

 if(onClick){
  return <ImperialPhysicalCard
   as="button"
   type="button"
   maxTilt={6.2}
   className={`tfam-arch-plate is-${variant} ${theme.grade.tierClass} is-clickable`}
   style={cardStyle}
   onClick={onClick}
   aria-label={`${rating.archetype} · Grade ${rating.overallGrade} (${rating.overallScore}). Jump to Six-Pillar Assessment.`}
  >
   {content}
  </ImperialPhysicalCard>;
 }

 return <ImperialPhysicalCard
  as="div"
  maxTilt={5.2}
  className={`tfam-arch-plate is-${variant} ${theme.grade.tierClass}`}
  style={cardStyle}
 >
  {content}
 </ImperialPhysicalCard>;
}
