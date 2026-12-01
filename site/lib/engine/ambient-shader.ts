import {factionTheme} from '../faction-theme';

export type AmbientVariant =
  | 'obsidian'
  | 'frost'
  | 'crimson'
  | 'vestigium'
  | 'chronicles'
  | 'faction'
  | 'world'
  | 'archive'
  | 'reader';

export type RgbTriplet = [number, number, number];

export type AmbientPalette = {
  base: RgbTriplet;
  glow: RgbTriplet;
  accent: RgbTriplet;
  mistDensity: number;
  particleTint: RgbTriplet;
};

export type AmbientBudget = {
  renderScale: number;
  maxDpr: number;
  particleCount: number;
  animate: boolean;
  timeScale: number;
};

const clamp01 = (n: number) => Math.max(0, Math.min(1, Number.isFinite(n) ? n : 0));

export function hexToRgbTriplet(hex?: string, fallback: RgbTriplet = [0.051, 0.035, 0.078]): RgbTriplet {
  if (typeof hex !== 'string') return fallback;
  const cleaned = hex.trim().replace(/^#/, '');
  const full = cleaned.length === 3 ? cleaned.split('').map(c => c + c).join('') : cleaned.slice(0, 6);
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return fallback;
  return [
    clamp01(parseInt(full.slice(0, 2), 16) / 255),
    clamp01(parseInt(full.slice(2, 4), 16) / 255),
    clamp01(parseInt(full.slice(4, 6), 16) / 255),
  ];
}

const OBSIDIAN_BASE: RgbTriplet = [0.051, 0.035, 0.078];

const VARIANT_PALETTES: Record<Exclude<AmbientVariant, 'faction'>, AmbientPalette> = {
  obsidian: {
    base: OBSIDIAN_BASE,
    glow: [0.28, 0.11, 0.19],
    accent: [0.875, 0.761, 0.561],
    mistDensity: 0.42,
    particleTint: [0.94, 0.84, 0.64],
  },
  frost: {
    base: OBSIDIAN_BASE,
    glow: [0.12, 0.24, 0.34],
    accent: [0.608, 0.831, 0.91],
    mistDensity: 0.55,
    particleTint: [0.76, 0.92, 0.98],
  },
  crimson: {
    base: [0.06, 0.03, 0.06],
    glow: [0.48, 0.13, 0.22],
    accent: [0.875, 0.761, 0.561],
    mistDensity: 0.48,
    particleTint: [0.95, 0.72, 0.56],
  },
  vestigium: {
    base: OBSIDIAN_BASE,
    glow: [0.22, 0.14, 0.34],
    accent: [0.69, 0.518, 0.875],
    mistDensity: 0.46,
    particleTint: [0.82, 0.88, 0.98],
  },
  chronicles: {
    base: OBSIDIAN_BASE,
    glow: [0.24, 0.16, 0.14],
    accent: [0.875, 0.761, 0.561],
    mistDensity: 0.38,
    particleTint: [0.96, 0.86, 0.66],
  },
  world: {
    base: OBSIDIAN_BASE,
    glow: [0.14, 0.20, 0.28],
    accent: [0.875, 0.761, 0.561],
    mistDensity: 0.48,
    particleTint: [0.84, 0.90, 0.96],
  },
  archive: {
    base: OBSIDIAN_BASE,
    glow: [0.20, 0.12, 0.22],
    accent: [0.835, 0.706, 0.431],
    mistDensity: 0.36,
    particleTint: [0.92, 0.82, 0.62],
  },
  reader: {
    base: OBSIDIAN_BASE,
    glow: [0.16, 0.12, 0.18],
    accent: [0.875, 0.761, 0.561],
    mistDensity: 0.28,
    particleTint: [0.90, 0.82, 0.68],
  },
};

export function resolveAmbientPalette(variant: AmbientVariant, factionId?: string): AmbientPalette {
  if (variant !== 'faction') {
    return VARIANT_PALETTES[variant] || VARIANT_PALETTES.obsidian;
  }
  const theme = factionTheme(factionId || 'castilian_empire');
  const factionGlow = hexToRgbTriplet(theme.accent, [0.54, 0.25, 0.24]);
  const accent = hexToRgbTriplet(theme.metal, [0.875, 0.761, 0.561]);
  // Keep chiaroscuro velvet depth so ivory text stays >= 4.5:1 legible.
  const mutedGlow: RgbTriplet = [
    clamp01(factionGlow[0] * 0.58 + 0.06),
    clamp01(factionGlow[1] * 0.45 + 0.03),
    clamp01(factionGlow[2] * 0.58 + 0.08),
  ];
  return {
    base: OBSIDIAN_BASE,
    glow: mutedGlow,
    accent,
    mistDensity: factionId === 'castilian_empire' ? 0.46 : 0.42,
    particleTint: [
      clamp01(accent[0] * 0.75 + 0.25),
      clamp01(accent[1] * 0.75 + 0.23),
      clamp01(accent[2] * 0.75 + 0.20),
    ],
  };
}

export function resolveAmbientBudget({
  width,
  dpr,
  reducedMotion,
  lowMemory = false,
}: {
  width: number;
  dpr: number;
  reducedMotion: boolean;
  lowMemory?: boolean;
}): AmbientBudget {
  if (reducedMotion) {
    return {renderScale: 0.6, maxDpr: 1, particleCount: 180, animate: true, timeScale: 0.25};
  }
  const safeDpr = Number.isFinite(dpr) && dpr > 0 ? dpr : 1;
  if (width <= 768) {
    return {
      renderScale: 0.6,
      maxDpr: Math.min(safeDpr, 1.15),
      particleCount: lowMemory ? 140 : 220,
      animate: true,
      timeScale: 1,
    };
  }
  return {
    renderScale: 0.72,
    maxDpr: Math.min(safeDpr, 1.25),
    particleCount: lowMemory ? 380 : 720,
    animate: true,
    timeScale: 1,
  };
}
