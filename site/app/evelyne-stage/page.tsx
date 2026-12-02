'use client';
import {useEffect,useState} from 'react';
import {characterHref,resolveCharacterId} from '../../lib/character-slug';
import {isRemovedRosterCharacter} from '../../lib/character-portraits';

/**
 * Legacy /evelyne-stage route redirects cleanly to the dedicated /characters/<id> page
 * while preserving ?look= and #skin/#wardrobe deep links.
 */
export default function CharacterLoungeRedirect(){
 const [targetHref,setTargetHref]=useState('/characters/evelyne_vesper');

 useEffect(()=>{
  const url=new URL(location.href);
  const requested=url.searchParams.get('character');
  const cleanId=requested&&!isRemovedRosterCharacter(requested)?resolveCharacterId(requested):'evelyne_vesper';
  const look=url.searchParams.get('look');
  const next=characterHref(cleanId)+(look?'?look='+encodeURIComponent(look):'')+(url.hash||'');
  setTargetHref(next);
  window.location.replace(next);
 },[]);

 return <main style={{minHeight:'100dvh',display:'grid',placeItems:'center',background:'#0d0914',color:'#f6ebd8',fontFamily:'Spectral,Georgia,serif',padding:'24px',textAlign:'center'}}>
  <div style={{display:'grid',gap:'12px',justifyItems:'center'}}>
   <p>Opening dedicated character dossier…</p>
   <a href={targetHref} style={{color:'#dfc28f',textDecoration:'underline'}}>Continue to Character Dossier</a>
  </div>
 </main>;
}
