import { env } from 'cloudflare:workers';
import type { MetadataRoute } from 'next';
import { canonicalCharacters } from '../lib/canonical-characters';
import { withCharacterPortraits } from '../lib/character-portraits';
import { characterHref } from '../lib/character-slug';
import seed from '../lib/seed.json';
import { editionIndex } from '../lib/story';

const origin = 'https://through-frost-and-myth.tfamatlas.workers.dev';
const publicPaths = [
  '/', '/chronicles', '/timeline', '/vestigium',
  '/achievements', '/subscribe', '/legal',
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
  const characterPaths = await dossierPaths();
  const chapterPaths = editionIndex('en').map(({ id }) => '/read/' + encodeURIComponent(id));

  return [...new Set([...publicPaths, ...chapterPaths, ...characterPaths])]
    .map(path => ({ url: new URL(path, origin).href }));
}
