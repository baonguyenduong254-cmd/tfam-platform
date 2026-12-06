import type { Metadata } from 'next';
import { assetUrl } from '../../lib/media/asset-url';
import { editionIndex } from '../../lib/story';
import { readChapter } from '../../lib/story-server';
import StartClient from './StartClient';

const title = 'Begin Reading — Through Frost and Myth';

export const metadata: Metadata = {
  title,
  alternates: { canonical: '/start' },
  openGraph: {
    title,
    url: '/start',
    images: [assetUrl('/brand/og-tfam-posters.jpg')],
  },
};

export default async function StartPage() {
  const chapters = await Promise.all(editionIndex('en').map(({ id }) => readChapter(id)));
  let chapterCount = 0;
  let wordEstimate = 0;

  for (const chapter of chapters) {
    if (!chapter?.complete) continue;
    const text = chapter.text_en.trim();
    if (!text) continue;
    chapterCount += 1;
    wordEstimate += text.split(/\s+/u).length;
  }

  return <StartClient chapterCount={chapterCount} wordEstimate={wordEstimate} />;
}
