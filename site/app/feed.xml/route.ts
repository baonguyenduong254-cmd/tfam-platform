import { editionIndex } from '../../lib/story';

const origin = 'https://through-frost-and-myth.tfamatlas.workers.dev';

function escapeXml(value: string): string {
  return value.replace(/[^\u0009\u000A\u000D\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export async function GET() {
  const items = editionIndex('en').map(chapter => {
    const url = escapeXml(origin + '/read/' + encodeURIComponent(chapter.id));
    const title = escapeXml((chapter.title_en || chapter.title_vi).trim());
    return `    <item>
      <title>${title}</title>
      <link>${url}</link>
      <guid>${url}</guid>
    </item>`;
  }).join('\n');

  return new Response(`<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>Through Frost and Myth</title>
    <link>${origin}/</link>
    <description>Published English chapters of Through Frost and Myth.</description>
    <language>en</language>
${items}
  </channel>
</rss>`, {
    headers: {
      'Content-Type': 'application/rss+xml; charset=utf-8',
      'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400',
    },
  });
}
