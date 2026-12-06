'use client';

import { Fragment, useId, useMemo } from 'react';
import { loreGlossary, segmentParagraphWithGlossary } from '../../lib/lore-glossary';
import { useDiscovery } from './DiscoveryProgress';
import './lore-tooltip.css';

const categoriesVi = { Faction: 'Thế lực', Figure: 'Nhân vật', Relic: 'Di vật', Place: 'Địa danh' };

export default function LoreTooltipText({ text, language = 'en' }: {
  text: string;
  language?: 'en' | 'vi';
}) {
  const { canExplore, ready, earned } = useDiscovery();
  const id = useId();
  const vi = language === 'vi';
  const segments = useMemo(() => segmentParagraphWithGlossary(text, loreGlossary.filter(entry =>
    (!entry.factionId || canExplore(entry.factionId)) &&
    (entry.minArc === undefined || (ready && earned.has('arc-' + entry.minArc))),
  )), [text, canExplore, ready, earned]);

  return <>{segments.map((segment, index) => {
    if (segment.type === 'text') return <Fragment key={index}>{segment.value}</Fragment>;
    const { entry } = segment;
    const popoverId = id + '-' + entry.id;

    return <Fragment key={entry.id}>
      <button
        type="button"
        className="lore-term-trigger"
        popoverTarget={popoverId}
        onClick={event => {
          const card = document.getElementById(popoverId);
          if (!card || card.matches(':popover-open')) return;
          const rect = event.currentTarget.getBoundingClientRect();
          const width = Math.min(304, window.innerWidth - 24);
          const left = Math.max(12, Math.min(rect.left, window.innerWidth - width - 12));
          const below = window.innerHeight - rect.bottom;
          const above = rect.top;
          const opensAbove = below < 220 && above > below;
          card.style.left = left + 'px';
          card.style.top = opensAbove ? 'auto' : rect.bottom + 8 + 'px';
          card.style.bottom = opensAbove ? window.innerHeight - rect.top + 8 + 'px' : 'auto';
          card.style.maxHeight = Math.max(0, (opensAbove ? above : below) - 20) + 'px';
        }}
      >{segment.value}</button>
      <span className="lore-term-card" id={popoverId} popover="auto" role="group" aria-labelledby={popoverId + '-title'}>
        <span className="lore-term-category">{vi ? categoriesVi[entry.category] : entry.category}</span>
        <strong className="lore-term-title" id={popoverId + '-title'}>{entry.term}</strong>
        <span className="lore-term-summary">{vi ? entry.summaryVi : entry.summaryEn}</span>
        <a href={entry.href}>{vi ? 'Khám phá →' : 'Explore →'}</a>
      </span>
    </Fragment>;
  })}</>;
}
