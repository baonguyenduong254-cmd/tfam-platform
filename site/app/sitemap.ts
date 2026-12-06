import { env } from 'cloudflare:workers';
import type { MetadataRoute } from 'next';
import { canonicalCharacters } from '../lib/canonical-characters';
import { withCharacterPortraits } from '../lib/character-portraits';
import { characterHref } from '../lib/character-slug';
import seed from '../lib/seed.json';
import { editionIndex } from '../lib/story';
import { readChapter } from '../lib/story-server';

const origin = 'https://through-frost-and-myth.tfamatlas.workers.dev';
const publicPaths = [
  '/', '/start', '/chronicles', '/timeline', '/vestigium',
  '/achievements', '/subscribe', '/showcase', '/legal',
];

export const dynamic = 'force-dynamic';

async function dossierPaths(): Promise<string[]> {
  let atlas: Pick<typeof seed, 'characters'> = seed;
  try {
    const row = await env.DB?.prepare('SELECT body FROM content WHERE id = ?')
      .bind('atlas').first<{ body: string }>();
    if (row) {
      const saved = JSON.parse(row.body);
      if (Array.isArray(saved?.characters)) atlas = saved;
    }
  } catch {
    // The dossier page also starts from the bundled roster.
  }

  return canonicalCharacters(withCharacterPortraits(atlas).characters)
    .map(({ id }) => characterHref(id));
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [chapters, characterPaths] = await Promise.all([
    Promise.all(editionIndex('en').map(({ id }) => readChapter(id))),
    dossierPaths(),
  ]);
  const chapterPaths = chapters.flatMap(chapter =>
    chapter?.complete && chapter.text_en.trim() ? ['/read/' + encodeURIComponent(chapter.id)] : [],
  );

  return [...new Set([...publicPaths, ...chapterPaths, ...characterPaths])]
    .map(path => ({ url: new URL(path, origin).href }));
}
