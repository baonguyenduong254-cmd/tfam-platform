'use client';

import type { MouseEventHandler } from 'react';
import { assetUrl } from '../../lib/media/asset-url';
import '../site-footer.css';

type SiteFooterProps = {
  variant?: 'default' | 'compact';
  onRoomNavigation?: MouseEventHandler<HTMLElement>;
};

const footerLinks = [
  { href: '/chronicles', label: 'The Chronicles' },
  { href: '/timeline', label: 'Timeline' },
  { href: '/vestigium', label: 'Maison Vestigium' },
  { href: '/achievements', label: 'Achievements' },
  { href: '/legal', label: 'Legal & Attributions' },
];

export default function SiteFooter({
  variant = 'default',
  onRoomNavigation,
}: SiteFooterProps) {
  return (
    <footer
      className={`tfam-site-footer${variant === 'compact' ? ' is-compact' : ''}`}
      aria-label="Site colophon and legal information"
    >
      <div className="tfam-footer-rule" aria-hidden="true">
        <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
          <path
            fill="currentColor"
            d="M7 0 8.75 5.25 14 7 8.75 8.75 7 14 5.25 8.75 0 7 5.25 5.25Z"
          />
        </svg>
      </div>

      <div className="tfam-footer-grid">
        <div className="tfam-footer-colophon">
          <p className="tfam-footer-eyebrow">Through Frost and Myth</p>
          <p className="tfam-footer-subtitle">Imperial Atlas &amp; Chronicles</p>
          <p className="tfam-footer-copyright">
            © 2026 Leonardo Ravenna · All rights reserved.
          </p>
        </div>

        <nav
          className="tfam-footer-nav"
          aria-label="Footer navigation"
          onClickCapture={onRoomNavigation}
        >
          {variant === 'compact' && <a href="/#map">The World</a>}
          {footerLinks.map(({ href, label }) => (
            <a key={href} href={href}>
              {label}
            </a>
          ))}
        </nav>

        <div className="tfam-studio-plate is-quiet">
          <img
            src={assetUrl('/leonardo-studio-crest.webp')}
            alt=""
            aria-hidden="true"
            width={28}
            height={27}
            className="tfam-studio-mark"
            decoding="async"
          />
          <p className="tfam-studio-credit">
            <span>Crafted by </span>
            <strong className="tfam-studio-wordmark">
              LeonardoStudio<sup className="tfam-studio-tm">™</sup>
            </strong>
          </p>
        </div>
      </div>
    </footer>
  );
}
