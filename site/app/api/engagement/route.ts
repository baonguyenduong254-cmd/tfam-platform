import {authReply} from '../../../lib/admin-auth';
import {storyDatabase} from '../../../lib/story-server';
import {ensureEngagementExtensions} from '../../../lib/engagement-server';
export async function GET(){try{
 const db=storyDatabase();await ensureEngagementExtensions(db);
 const rows=await db.prepare('SELECT chapter_id,SUM(views) AS views FROM chapter_visits GROUP BY chapter_id').all<{chapter_id:string;views:number}>();
 const chapters=Object.fromEntries(rows.results.map(r=>[r.chapter_id,r.views]));
 const ratings=await db.prepare('SELECT COALESCE(ROUND(AVG(rating),1),0) AS ratingAvg,COUNT(*) AS ratingCount FROM chapter_ratings').first<{ratingAvg:number;ratingCount:number}>();
 return authReply({chapters,total:rows.results.reduce((sum,r)=>sum+r.views,0),ratingAvg:ratings?.ratingAvg??0,ratingCount:ratings?.ratingCount??0});
 }catch(e){console.error('Reading totals failed',e);return authReply({code:'UNAVAILABLE'},503);}}
