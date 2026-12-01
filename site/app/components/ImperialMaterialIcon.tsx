'use client';

import {useState} from 'react';
import {Crown, Shield, Sparkles} from 'lucide-react';

export type MaterialEmblemKind = 'seal' | 'crown' | 'guard' | 'vestigium';

const EMBLEM_ASSETS: Record<MaterialEmblemKind, string> = {
  seal: '/art/emblems/imperial-seal.webp',
  crown: '/art/emblems/crown-medallion.webp',
  guard: '/art/emblems/guard-crest.webp',
  vestigium: '/art/emblems/vestigium-seal.webp',
};

/**
 * Animated metallic-glass PBR medallion replacing flat vector SVGs on hero crests,
 * navigation seals, sovereign kickers, and archive origin plates.
 */
export default function ImperialMaterialIcon({
  kind = 'seal',
  size = 36,
  active = false,
  interactive = false,
  className = '',
}: {
  kind?: MaterialEmblemKind;
  size?: number;
  active?: boolean;
  interactive?: boolean;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const src = EMBLEM_ASSETS[kind];
  const Fallback = kind === 'crown' ? Crown : kind === 'guard' ? Shield : Sparkles;

  return (
    <span
      className={
        'tfam-material-icon kind-' +
        kind +
        (active ? ' is-active' : '') +
        (interactive ? ' is-interactive' : '') +
        (className ? ' ' + className : '')
      }
      style={{width: size, height: size}}
      aria-hidden="true"
    >
      <span className="tfam-material-icon-aura" />
      <span className="tfam-material-icon-disc">
        {!failed ? (
          <img
            src={src}
            alt=""
            width={size}
            height={size}
            loading="eager"
            decoding="async"
            onError={() => setFailed(true)}
          />
        ) : (
          <Fallback size={Math.round(size * 0.56)} strokeWidth={1.6} />
        )}
        <span className="tfam-material-icon-sheen" />
      </span>
    </span>
  );
}
