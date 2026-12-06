'use client';

import { useEffect, useState } from 'react';
import SiteSectionNav from '../components/SiteSectionNav';
import SiteFooter from '../components/SiteFooter';
import { assetUrl } from '../../lib/media/asset-url';
import { parseReadingPosition, READING_POSITION_KEY } from '../../lib/reading-position';
import { editionIndex } from '../../lib/story';
import './start.css';

const chapterIds = editionIndex('en').map(({ id }) => id);
const posterSrcSet = [320, 480, 680]
  .map((width) => `${assetUrl(`/brand/tfam-poster-celestial-${width}.webp`)} ${width}w`)
  .join(', ');
const formatNumber = new Intl.NumberFormat('en');

export default function StartClient({
  chapterCount,
  wordEstimate,
}: {
  chapterCount: number;
  wordEstimate: number;
}) {
  const [continueHref, setContinueHref] = useState<string>();
  const [views, setViews] = useState<number>();

  useEffect(() => {
    try {
      const checkpoint = parseReadingPosition(localStorage.getItem(READING_POSITION_KEY), chapterIds);
      if (checkpoint?.lang === 'en') setContinueHref(`/read/${checkpoint.chapterId}`);
    } catch {
      // Storage may be disabled.
    }

    const controller = new AbortController();
    void fetch('/api/engagement', { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) return;
        const { total } = (await response.json()) as { total: number };
        if (!controller.signal.aborted && Number.isSafeInteger(total) && total >= 0) setViews(total);
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);

  return (
    <div className="start-page">
      <SiteSectionNav section="reader" />
      <main className="start-hero">
        <div className="start-copy">
          <p className="start-genre">Imperial Dark Fantasy · Alternate 1715 Naval &amp; Celestial War</p>
          <h1>Through Frost and Myth</h1>
          <p className="start-hook">
            In an alternate 1715, an imperial war at sea spills into the heavens.
          </p>
          <ul className="start-stats" aria-label="Reading statistics">
            <li><strong>{formatNumber.format(chapterCount)}</strong> published chapters</li>
            <li><strong>{formatNumber.format(wordEstimate)}</strong> estimated words</li>
            {views !== undefined && <li><strong>{formatNumber.format(views)}</strong> views</li>}
          </ul>
          <div className="start-actions">
            <a className="start-primary" href="/read/en_book1_final_001">Read Chapter 1 Free</a>
            {continueHref && <a className="start-continue" href={continueHref}>Continue Reading</a>}
          </div>
          <nav className="start-links" aria-label="Explore the story">
            <a href="/chronicles">Browse the Chronicles</a>
            <a href="/#map">Explore the map</a>
          </nav>
        </div>
        <img
          className="start-poster"
          src={assetUrl('/brand/tfam-poster-celestial-480.webp')}
          srcSet={posterSrcSet}
          sizes="(max-width: 700px) min(320px, calc(100vw - 40px)), (max-width: 1100px) 35vw, 380px"
          alt="Through Frost and Myth celestial war poster"
          width={480}
          height={720}
        />
      </main>
      <SiteFooter />
    </div>
  );
}
