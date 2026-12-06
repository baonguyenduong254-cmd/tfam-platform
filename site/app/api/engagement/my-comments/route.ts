import { authReply } from '../../../../lib/admin-auth';
import { engagementIdentity } from '../../../../lib/engagement-server';
import { storyIndex } from '../../../../lib/story';
import { storyDatabase } from '../../../../lib/story-server';

const chapterTitles = new Map(storyIndex.map(chapter => [
  chapter.id,
  (chapter.id.startsWith('en_book') ? chapter.title_en : chapter.title_vi)
    || chapter.title_vi || chapter.title_en,
]));

export async function GET(req: Request) {
  try {
    const who = await engagementIdentity(req);
    if (!who.account) return authReply({ code: 'SESSION' }, 401);

    const { results } = await storyDatabase().prepare(`
      SELECT id, chapter_id, body, created_at FROM chapter_comments
      WHERE visitor_hash = ? OR account_id = ?
      ORDER BY created_at DESC, id DESC LIMIT 50
    `).bind(who.hash, who.account.id).all<{
      id: number;
      chapter_id: string;
      body: string;
      created_at: number;
    }>();

    return authReply({
      items: results.map(comment => ({
        ...comment,
        chapterTitle: chapterTitles.get(comment.chapter_id) || comment.chapter_id,
      })),
    });
  } catch (error) {
    console.error('Reader comments lookup failed', error);
    return authReply({ code: 'UNAVAILABLE' }, 503);
  }
}
