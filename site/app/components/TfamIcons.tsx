import type { ReactNode } from 'react';

type TfamIconProps = {
  size?: number;
  className?: string;
};

function IconFrame({
  size = 18,
  className,
  children,
}: TfamIconProps & { children: ReactNode }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  );
}

function IconAsset3D({
  src,
  size = 22,
  className,
}: TfamIconProps & { src: string }) {
  return (
    <img
      src={src}
      alt=""
      aria-hidden="true"
      width={size}
      height={size}
      className={['tfam-icon-3d', className].filter(Boolean).join(' ')}
      decoding="async"
    />
  );
}

export function CompassAtlasIcon(props: TfamIconProps) {
  return <IconAsset3D src="/art/icons-3d/atlas-compass.webp" {...props} />;
}

export function ChroniclesFolioIcon(props: TfamIconProps) {
  return <IconAsset3D src="/art/icons-3d/chronicles-folio.webp" {...props} />;
}

export function VestigiumGemIcon(props: TfamIconProps) {
  return <IconAsset3D src="/art/icons-3d/vestigium-relic.webp" {...props} />;
}

export function RealmsStandardIcon(props: TfamIconProps) {
  return <IconAsset3D src="/art/icons-3d/realms-standard.webp" {...props} />;
}

export function CourtCrestIcon(props: TfamIconProps) {
  return (
    <IconFrame {...props}>
      <path d="M12 3 4.5 6v4.5c0 4.5 2.6 7.8 7.5 10.5 4.9-2.7 7.5-6 7.5-10.5V6L12 3Z" />
      <path d="M12 8c-.8 1.8-2.1 3.2-4 4 1.9.8 3.2 2.2 4 4 .8-1.8 2.1-3.2 4-4-1.9-.8-3.2-2.2-4-4Z" />
    </IconFrame>
  );
}

export function SabresMilitaryIcon(props: TfamIconProps) {
  return (
    <IconFrame {...props}>
      <path d="M7.5 16.5C12.6 15.1 17 10.6 19.5 4c.5 5.8-2.1 10.5-6.7 13.5" />
      <path d="M16.5 16.5C11.4 15.1 7 10.6 4.5 4c-.4 4 .8 7.6 3.2 10.5" />
      <path d="m6 15 3 3m-1.5-1.5L4 20m14-5-3 3m1.5-1.5L20 20" />
    </IconFrame>
  );
}

export function CitadelLandmarkIcon(props: TfamIconProps) {
  return (
    <IconFrame {...props}>
      <path d="M4 20V6h3v3h3V6h4v3h3V6h3v14H4Z" />
      <path d="M9.5 20v-4a2.5 2.5 0 0 1 5 0v4M2.5 20h19" />
    </IconFrame>
  );
}

export function CrownTierIcon(props: TfamIconProps) {
  return <IconAsset3D src="/art/icons-3d/imperial-crown.webp" {...props} />;
}

export function TrophyLaurelIcon(props: TfamIconProps) {
  return <IconAsset3D src="/art/icons-3d/trophy-laurel.webp" {...props} />;
}
