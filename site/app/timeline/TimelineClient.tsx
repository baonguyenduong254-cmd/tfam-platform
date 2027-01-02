'use client';

import { useState } from 'react';
import { characterHref } from '../../lib/character-slug';
import { filterTimelineMilestones, timelineMilestones, type TimelineEra } from '../../lib/timeline-data';
import { useDiscovery } from '../components/DiscoveryProgress';
import SiteFooter from '../components/SiteFooter';
import SiteSectionNav from '../components/SiteSectionNav';
import './timeline.css';

const eras = [
  { id: 'all', label: 'All' },
  { id: 'prelude', label: 'Prelude' },
  { id: '1715', label: '1715' },
  { id: '1716', label: '1716' },
] as const;

export default function TimelineClient() {
  const [era, setEra] = useState<TimelineEra>('all');
  const [showSpoilers, setShowSpoilers] = useState(false);
  const { earned, ready } = useDiscovery();
  let unlockedArc = 0;
  if (ready) {
    for (const id of earned) {
      const match = /^arc-(\d+)$/.exec(id);
      if (match) unlockedArc = Math.max(unlockedArc, Number(match[1]));
    }
  }

  const visible = filterTimelineMilestones(timelineMilestones, era, unlockedArc, showSpoilers);
  const hidden = filterTimelineMilestones(timelineMilestones, era, unlockedArc, true).length - visible.length;

  return (
    <div className="imperial-timeline">
      <SiteSectionNav section="timeline" />
      <main className="imperial-timeline__main">
        <header className="imperial-timeline__heading">
          <h1>Imperial Timeline</h1>
          <p>Follow the wars, treaties, and shifting allegiances that shape 1715 and 1716.</p>
        </header>

        <div className="imperial-timeline__controls">
          <div className="imperial-timeline__filters" role="group" aria-label="Filter by era">
            {eras.map(({ id, label }) => (
              <button key={id} type="button" aria-pressed={era === id} onClick={() => setEra(id)}>{label}</button>
            ))}
          </div>
          <label className="imperial-timeline__reveal">
            <input type="checkbox" checked={showSpoilers} onChange={event => setShowSpoilers(event.target.checked)} />
            Reveal locked milestones
          </label>
        </div>

        <p className="imperial-timeline__status" role="status">
          {visible.length} {visible.length === 1 ? 'milestone' : 'milestones'} shown
          {hidden > 0 ? ` · ${hidden} hidden for spoilers` : ''}
        </p>

        {visible.length ? (
          <ol className="imperial-timeline__list" aria-label="Timeline milestones">
            {visible.map(milestone => (
              <li key={milestone.id} id={milestone.id}>
                <article className="imperial-timeline__card">
                  <img src={milestone.imageUrl} alt="" loading="lazy" decoding="async" />
                  <div className="imperial-timeline__entry">
                    <p className="imperial-timeline__year">{milestone.yearLabel}</p>
                    <h2>{milestone.titleEn}</h2>
                    <p>{milestone.summaryEn}</p>
                    <div className="imperial-timeline__links">
                      {milestone.chapterId && <a href={`/read/${encodeURIComponent(milestone.chapterId)}`}>Read chapter</a>}
                      {milestone.characterSlug && <a href={characterHref(milestone.characterSlug)}>Character dossier</a>}
                      {milestone.factionId && <a href={`/#atlas/${encodeURIComponent(milestone.factionId)}/${milestone.eraId === '1716' ? '1716' : '1715'}`}>Open atlas</a>}
                    </div>
                  </div>
                </article>
              </li>
            ))}
          </ol>
        ) : (
          <div className="imperial-timeline__empty">
            <p>Read more of the Chronicles or reveal locked milestones to explore this era.</p>
            {hidden > 0 && (
              <button type="button" className="imperial-timeline__reveal-btn" onClick={() => setShowSpoilers(true)}>
                Reveal locked milestones ({hidden})
              </button>
            )}
          </div>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
