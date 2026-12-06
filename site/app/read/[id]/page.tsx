import type {Metadata} from 'next';
import {notFound,redirect} from 'next/navigation';
import {assetUrl} from '../../../lib/media/asset-url';
import {isArchivedEnglishChapter,storyIndex} from '../../../lib/story';
import ReadingRoom from '../../components/ReadingRoom';

export async function generateMetadata({params}:{params:Promise<{id:string}>}):Promise<Metadata>{
 const {id}=await params;
 if(isArchivedEnglishChapter(id)||!id.startsWith('en_book'))return {};

 const chapter=storyIndex.find(entry=>entry.id===id);
 if(!chapter)return {};

 const title=`${chapter.title_en} | Through Frost and Myth`;
 const description=`Read this Arc ${chapter.arc} chapter of Through Frost and Myth in the English reading room.`;
 const canonical='/read/'+encodeURIComponent(id);
 return {
  title,
  description,
  alternates:{canonical},
  openGraph:{title,description,url:canonical,images:[assetUrl('/brand/og-tfam-posters.jpg')]},
 };
}

export default async function ChapterPage({params}:{params:Promise<{id:string}>}){const {id}=await params;if(isArchivedEnglishChapter(id)){const num=id.replace(/^en_book1_/,'').padStart(3,'0');const nextId='en_book1_final_'+num;if(storyIndex.some(c=>c.id===nextId))redirect('/read/'+nextId);notFound();}if(!id.startsWith('en_book')||!storyIndex.some(c=>c.id===id))notFound();return <ReadingRoom initialChapter={id}/>;}
