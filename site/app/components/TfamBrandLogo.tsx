'use client';

import '../tfam-brand.css';

type TfamBrandLogoProps = {
  variant?: 'mark' | 'compact' | 'lockup';
  size?: number;
  href?: string;
  className?: string;
};

const brandName = 'Through Frost and Myth';

const defaultSizes = {
  mark: 36,
  compact: 38,
  lockup: 56,
};

export function TfamBrandLogo({
  variant = 'compact',
  size = defaultSizes[variant],
  href,
  className,
}: TfamBrandLogoProps) {
  const classes = ['tfam-brand', `tfam-brand--${variant}`, className]
    .filter(Boolean)
    .join(' ');

  const artwork = (
    <>
      <img
        src="/art/icons-3d/tfam-brand-crest.webp"
        alt=""
        aria-hidden="true"
        width={size}
        height={size}
        className="tfam-brand__crest-img"
        decoding="async"
      />

      {variant !== 'mark' && (
        <span className="tfam-brand__type">
          <span className="tfam-brand__name">{brandName}</span>
          {variant === 'lockup' && (
            <span className="tfam-brand__kicker">Imperial Atlas &amp; Chronicles</span>
          )}
        </span>
      )}
    </>
  );

  if (href !== undefined) {
    return (
      <a
        className={classes}
        href={href}
        aria-label={variant === 'mark' ? brandName : undefined}
      >
        {artwork}
      </a>
    );
  }

  if (variant === 'mark') {
    return (
      <span className={classes} role="img" aria-label={brandName}>
        {artwork}
      </span>
    );
  }

  return <span className={classes}>{artwork}</span>;
}

export default TfamBrandLogo;
