import { authReply, sameOrigin } from '../../../lib/admin-auth';
import { boundedReaderBody, ensureEngagementExtensions, readerLimit } from '../../../lib/engagement-server';
import { storyDatabase } from '../../../lib/story-server';

const emailPattern = /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/;
const allowedSources = new Set(['chronicles', 'reader', 'timeline', 'footer']);

export async function POST(req: Request) {
  if (!sameOrigin(req)) return authReply({ code: 'ORIGIN' }, 403);

  let email: string;
  let source = 'reader';
  try {
    const body = JSON.parse(await boundedReaderBody(req, 2048));
    email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    if (typeof body?.source === 'string' && allowedSources.has(body.source)) {
      source = body.source;
    }
  } catch (error) {
    const tooLarge = error instanceof Error && error.message === 'TOO_LARGE';
    return authReply({ code: tooLarge ? 'TOO_LARGE' : 'INVALID' }, tooLarge ? 413 : 400);
  }
  if (email.length > 254 || !emailPattern.test(email)) {
    return authReply({ code: 'INVALID' }, 400);
  }

  try {
    const limited = await readerLimit(req, 'newsletter', 5, 3600);
    if (limited) return limited;

    const db = storyDatabase();
    await ensureEngagementExtensions(db);
    await db.prepare(`
      INSERT INTO newsletter_subscribers (email, source, created_at) VALUES (?, ?, ?)
      ON CONFLICT(email) DO NOTHING
    `).bind(email, source, Math.floor(Date.now() / 1000)).run();

    return authReply({ ok: true });
  } catch {
    return authReply({ code: 'UNAVAILABLE' }, 503);
  }
}
