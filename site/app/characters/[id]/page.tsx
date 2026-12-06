import type {Metadata} from 'next';
import {characterHref,resolveCharacterId} from '../../../lib/character-slug';
import {assetUrl} from '../../../lib/media/asset-url';
import CharacterProfilePage from '../../components/CharacterProfilePage';

export async function generateMetadata({params}:{params:Promise<{id:string}>}):Promise<Metadata>{
 const {id}=await params;
 const canonical=characterHref(resolveCharacterId(decodeURIComponent(id)));
 const title='Character Dossier | Through Frost and Myth';
 const description='Explore a Through Frost and Myth character dossier with a biography, attire gallery, and personal bonds.';
 return {
  title,
  description,
  alternates:{canonical},
  openGraph:{title,description,url:canonical,images:[assetUrl('/brand/og-tfam-posters.jpg')]},
 };
}

export default async function CharacterPage({params}:{params:Promise<{id:string}>}){
 const {id}=await params;
 return <CharacterProfilePage initialId={decodeURIComponent(id)}/>;
}
