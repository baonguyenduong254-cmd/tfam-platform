import {isArchivedEnglishChapter,storyIndex} from '../../../lib/story';
import {baseChapter,storyDatabase} from '../../../lib/story-server';
import {editionBodyComplete} from '../../../lib/story-completeness';
import {authReply} from '../../../lib/admin-auth';
export async function GET(){try{
 const rows=await storyDatabase().prepare("SELECT id, json_extract(body,'$.title_vi') AS title_vi, json_extract(body,'$.title_en') AS title_en, json_extract(body,'$.complete') AS complete, length(trim(COALESCE(json_extract(body,'$.text_vi'),''), char(9,10,13,32))) AS vi_length, length(trim(COALESCE(json_extract(body,'$.text_en'),''), char(9,10,13,32))) AS en_length FROM content WHERE id LIKE 'story:%'").all<{id:string;title_vi:string;title_en:string;complete:number;vi_length:number;en_length:number}>();
 const edited=new Map(rows.results.map(r=>[r.id.slice(6),r]));
 return authReply({chapters:storyIndex.filter(m=>!isArchivedEnglishChapter(m.id)).map(m=>{const r=edited.get(m.id),base=baseChapter(m.id);return {...m,title_vi:r?.title_vi??m.title_vi,title_en:r?.title_en??m.title_en,complete:r?editionBodyComplete(m.id,!!r.complete,r.vi_length,r.en_length):editionBodyComplete(m.id,!!base?.complete,base?.text_vi.trim().length||0,base?.text_en.trim().length||0)};})});
 }catch(e){console.error(e);return authReply({error:'Không thể tải thư viện truyện. Vui lòng thử lại.'},503);}}
