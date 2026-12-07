import {courtGroup} from './character-attributes';
import {characterRating,type RatingAxisKey} from './character-rating';

/**
 * 10 distinct procedural GLSL WebGL effect families tailored to TFAM character archetypes,
 * Vestigium weapons, and combat lore:
 * 0 = sovereign_crown   (solar imperial halo filigree & rising golden embers)
 * 1 = crimson_blade     (razor diagonal blade slashes & crimson-steel sparks)
 * 2 = glacial_frost     (crystalline ice lattice border & drifting frost shards)
 * 3 = storm_tempest     (crackling lightning forks tracing perimeter & storm plasma)
 * 4 = astral_prism      (orbiting astrolabe/lunar rings, prism rays & starlight motes)
 * 5 = steel_sand        (swirling metallic steel-sand vortex & desert mirage waves)
 * 6 = spectral_water    (rippling black water luminescence & sepulchral boundary aura)
 * 7 = shadow_veil       (phantom void rifts, drifting raven/owl feathers & mist)
 * 8 = siege_forge       (molten forge embers, bastion shockwaves & brass sparks)
 * 9 = arcane_alchemy    (luminous clockwork runes, crimson sutures & golden seals)
 */
export type CharacterVfxMode = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;

export type RgbTuple = [number, number, number];

export interface CharacterVfxProfile {
  mode: CharacterVfxMode;
  effectName: string;
  primaryHex: string;
  secondaryHex: string;
  accentHex: string;
  primaryRgb: RgbTuple;
  secondaryRgb: RgbTuple;
  accentRgb: RgbTuple;
  speed: number;
  intensity: number;
  seed: number;
  nameStops: [string, string, string, string];
  nameGlow: string;
}

type CompactSpec = [
  mode: CharacterVfxMode,
  effectName: string,
  primaryHex: string,
  secondaryHex: string,
  accentHex: string,
  nameStops: [string, string, string, string],
  speed: number,
  intensity: number,
  seed: number,
];

function hexToRgb(hex: string): RgbTuple {
  const clean = hex.replace('#', '');
  const num = Number.parseInt(clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean, 16);
  return [((num >> 16) & 255) / 255, ((num >> 8) & 255) / 255, (num & 255) / 255];
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const num = Number.parseInt(clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean, 16);
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function buildProfile([
  mode,
  effectName,
  primaryHex,
  secondaryHex,
  accentHex,
  nameStops,
  speed,
  intensity,
  seed,
]: CompactSpec): CharacterVfxProfile {
  return {
    mode,
    effectName,
    primaryHex,
    secondaryHex,
    accentHex,
    primaryRgb: hexToRgb(primaryHex),
    secondaryRgb: hexToRgb(secondaryHex),
    accentRgb: hexToRgb(accentHex),
    speed,
    intensity,
    seed,
    nameStops,
    nameGlow: hexToRgba(primaryHex, 0.52),
  };
}

const RAW_SPECS: Record<string, CompactSpec> = {
  // Crown & High Court
  isabella_testarossa_de_aragon: [0, 'Lanza de la Corona · Imperial Amber Halo', '#f5c76b', '#b81d46', '#fff2c9', ['#fff6dc', '#f6c86e', '#d6335c', '#ffdca0'], 0.95, 1.18, 0.11],
  edward_spencer: [3, 'Excalibur Remnant · Naval Storm Runes', '#6cc8ff', '#1e5aa8', '#ffe49e', ['#eef9ff', '#7ccfff', '#e8c47a', '#b6e6ff'], 1.12, 1.12, 0.17],
  juliet_spencer: [4, 'Lex Silentium · Judicial Ivory Seal', '#c8b4ff', '#6c5ce7', '#fff2dc', ['#fff8ee', '#dcd0ff', '#a28ef2', '#f7dfb4'], 0.84, 0.96, 0.23],

  // Guards 01–100 & Ngũ Linh (15, 16, 17, 19, 20) & Murad (14)
  testarossa_uno: [1, 'Speculum · Espejo del Umbral', '#ff3b5c', '#1c0f1d', '#ffd7d9', ['#fff1f3', '#ff4d6d', '#e4b77a', '#ff8aa0'], 1.24, 1.18, 0.29],
  scarlet: [9, 'Sutura · Hilo Carmesí', '#ff5978', '#8f1333', '#ffd4b8', ['#fff2f0', '#ff6685', '#c82348', '#ffc49b'], 1.05, 1.05, 0.34],
  fredo: [1, 'Vinculum · Tethered Steel Blades', '#9fb8d4', '#425b78', '#f2cf88', ['#f2f6fb', '#a9c1dc', '#d8b46d', '#c7d8ea'], 1.18, 1.02, 0.39],
  evelyne_vesper: [4, 'Zodiacum · Astral Astrolabe', '#8ce4ff', '#4b4ee6', '#ffe49e', ['#f4fcff', '#8be4ff', '#c9a6ff', '#ffe29c'], 0.92, 1.15, 0.43],
  raine: [4, 'Pentaprisma · 25 Optical Lenses', '#7ef2ff', '#4682ff', '#ffd6f6', ['#ffffff', '#84f3ff', '#9cb8ff', '#ffe3fa'], 1.14, 1.08, 0.47],
  meredith_machiavelli: [8, 'La Aguja · Penitencia Rifle', '#ff7a52', '#7a1f1c', '#ffd69e', ['#fff2e6', '#ff8c61', '#c74330', '#ffd094'], 1.10, 1.04, 0.51],
  victoria_valdes: [0, 'Absolución · Silver-White Edge', '#e4ecf7', '#899cb8', '#ffe0a3', ['#ffffff', '#dce7f7', '#f0ca86', '#b7c8e0'], 0.96, 1.08, 0.56],
  marco_stones: [8, 'Octava Forja · Siege Hammer & Blocks', '#f4a259', '#6e472b', '#ffdcb0', ['#fff4e4', '#f2ac66', '#b87642', '#ffe0ad'], 0.90, 1.10, 0.61],
  england_ruins_representative: [3, 'Heaven Roar & Stormroar · Naval Spears', '#ff5f6d', '#d89b3c', '#9be2ff', ['#fff4e8', '#ff6e76', '#f2bc64', '#92d6ff'], 1.18, 1.14, 0.66],
  cassandra: [0, 'Lys Invicta · Sapphire Royal Crest', '#7ab6ff', '#274c9c', '#ffe29e', ['#f2f8ff', '#85bdff', '#f2cf88', '#bcd8ff'], 0.94, 1.06, 0.71],
  lythienne_draevenne: [7, 'Danse Macabre · Les Jumelles', '#c87dff', '#531b7a', '#ff9ecc', ['#fbf2ff', '#d088ff', '#ff9ec8', '#b56ae6'], 1.32, 1.12, 0.75],
  romeo_harkon: [3, 'Oathbreaker & Oathbearer · Tempest', '#67d8ff', '#2d5bff', '#ffe478', ['#f2fcff', '#6ee0ff', '#ffde73', '#9db8ff'], 1.35, 1.20, 0.79],
  mirana_mendoza: [4, 'Corona Lunae · Lunar Light Blades', '#e0d6ff', '#7c6ae6', '#fff7d6', ['#ffffff', '#e2d9ff', '#9c8cf2', '#fff0bf'], 1.06, 1.12, 0.83],
  murad_al_fassi: [5, 'Filo del Samum · Desert Steel Sand', '#e6b267', '#8c5324', '#d9d4cc', ['#fff3dc', '#ebb96e', '#c97b38', '#e2d7c5'], 1.16, 1.15, 0.87],
  la_llorona: [6, 'Río de Lágrimas · Weeping Black Water', '#68b7d4', '#163547', '#d8f1fa', ['#ebf9ff', '#78c3de', '#467d99', '#bfe9f7'], 0.86, 1.16, 0.91],
  la_sayona: [7, 'Juicio de la Sayona · Smoke & Steel', '#ff5b7e', '#261024', '#cfd6e3', ['#fff0f4', '#ff6889', '#a64d79', '#dce2ee'], 1.22, 1.16, 0.95],
  la_lechuza: [7, 'Alas de la Lechuza · Shadow Feathers', '#b7a4e8', '#1f1833', '#f2d9a2', ['#f6f2ff', '#bfaee8', '#7a68a6', '#f2d9a2'], 1.12, 1.10, 0.99],
  carrera_mendoza: [8, 'Corrida · Luminous Siege Maul', '#ffbd59', '#993d1f', '#fff0b8', ['#fff8e6', '#ffc266', '#e06b34', '#ffeaad'], 1.04, 1.12, 1.03],
  la_dama_blanca: [6, 'Guardia del Sepulcro · Ash-Silver Tomb', '#dce6f2', '#5b6b82', '#a8d8ff', ['#ffffff', '#dde7f2', '#90a3bd', '#c4e2ff'], 0.82, 1.14, 1.07],
  la_mortaja: [2, 'Manto de la Reina · Snow-Ash Shroud', '#f0eef7', '#867ea1', '#ffe5bd', ['#ffffff', '#efeaf8', '#b8aecf', '#ffe8c4'], 0.78, 1.16, 1.11],
  astrid: [8, 'Northwall · Serrated Twin Shields', '#9ed1e6', '#3d667d', '#ffe0a1', ['#f4fbff', '#a8d7eb', '#e8be76', '#c5e2ef'], 0.92, 1.02, 1.15],
  martinez: [8, 'Gravitas · Two-Metre Jade Claymore', '#6be0b2', '#1d6952', '#ffe09c', ['#ecfff7', '#74e6b9', '#389e7a', '#f5d792'], 0.88, 1.08, 1.19],
  vilezia_mendoza: [1, 'Sanguis Solis · Crimson Sun Bolts', '#ff4764', '#9e1129', '#ffcf6e', ['#fff2ec', '#ff526d', '#ffc65c', '#e62e4d'], 1.26, 1.16, 1.23],
  serene_saavedra: [7, 'La Segadora Gemela · Blink Scythe', '#c292ff', '#4b1f82', '#ff8dc4', ['#fbf2ff', '#c99eff', '#834dc9', '#ff9ece'], 1.38, 1.14, 1.27],
  sigrid: [2, 'Winterthorn · Glacial Ice Rapier', '#96ecff', '#2a7da6', '#ffffff', ['#ffffff', '#9cedff', '#5cb6db', '#e2f9ff'], 1.08, 1.15, 1.31],
  evana_mendoza: [1, 'Rosarium Carnivorum · Crimson Thorns', '#ff648c', '#7d1236', '#ffb8cb', ['#fff0f5', '#ff6e93', '#ba2754', '#ffc7d6'], 1.18, 1.08, 1.35],
  barbossa: [3, 'Tridente de las Ánimas · Abyssal Gale', '#55d6c2', '#174854', '#ffe18f', ['#ebfffb', '#60decb', '#2c7e8c', '#f5d78c'], 1.15, 1.14, 1.39],
  freya: [4, 'Sköll & Hati · Dual Wolf Pistols', '#ffbe6b', '#5a6ca8', '#e6f2ff', ['#fff8eb', '#ffc678', '#8ca4e8', '#e8f3ff'], 1.28, 1.05, 1.43],
  anatasia_mendoza: [9, 'Dissonantia · Resonance Fork Rings', '#d0a8ff', '#5d349c', '#8ef2ff', ['#f8f2ff', '#d6b3ff', '#8eefff', '#9a6be0'], 1.16, 1.08, 1.47],
  nahla_al_fassi: [5, 'Sarāb · Phasing Crescent Shotel', '#ebb96e', '#6d3f22', '#c8a8ff', ['#fff6e3', '#f0c278', '#c69eff', '#d48d46'], 1.18, 1.12, 1.51],
  liv: [9, 'Gleipnir · Chains & Lockbreaker', '#86e3b8', '#2a5e4e', '#f2cf88', ['#effff7', '#8fe8bf', '#ebd08a', '#64b894'], 1.24, 1.02, 1.55],
  samira_al_fassi: [5, 'Qamar · Spinning Phase Chakram', '#ffca78', '#7d3a24', '#94e6ff', ['#fff8e6', '#ffd285', '#96e8ff', '#e0894a'], 1.30, 1.12, 1.59],
  ilumina_mendoza: [0, 'Fiat Lux · Solar Purifying Sword', '#ffe994', '#c97e22', '#ffffff', ['#ffffff', '#ffed9e', '#f5b84c', '#fff7d6'], 1.04, 1.18, 1.63],
  luna_mendoza: [4, 'Vacío Celeste · Celestial Air Rings', '#9ceeff', '#3a72b8', '#ffffff', ['#ffffff', '#a6f0ff', '#6ca4e8', '#e0faff'], 1.10, 1.08, 1.67],
  jesper: [7, 'La Batuta Negra · Marionette Strings', '#b68eff', '#26143d', '#ffd485', ['#f8f2ff', '#bd96ff', '#e8be74', '#865cd4'], 1.02, 1.10, 1.71],
  sonia: [8, 'El Último Trueno · Seven-Day Shell', '#ff8d52', '#82201a', '#ffe38f', ['#fff4e6', '#ff995e', '#d6452e', '#ffe08a'], 1.14, 1.16, 1.75],
  teressa: [9, 'Vincula Animata · Living Chain Core', '#ff5474', '#2e1221', '#f0c67d', ['#fff0f3', '#ff5e7d', '#eab86c', '#b52845'], 1.12, 1.14, 1.79],
  mirelle_montreuil: [9, 'Les Ciseaux de Minuit · Silver Shears', '#e8ecf7', '#7b4875', '#ff9ec2', ['#ffffff', '#e6ebf7', '#ffa6c6', '#b882b0'], 1.18, 1.06, 1.83],
  alvaro_morales: [6, 'Orbis · Living Brass Compass', '#6ad4c8', '#1c445c', '#f5d284', ['#ebfffc', '#76dcd0', '#f0cb7d', '#5898b5'], 0.88, 1.08, 1.87],
  lokoh: [8, 'Akano · Ember-Jaw Oil Lamp', '#ff7440', '#691910', '#ffd470', ['#fff3e0', '#ff824f', '#ffc95c', '#d13a1d'], 1.20, 1.14, 1.91],
  trucia: [9, 'Magnum Opus · Alchemical Crucible', '#9bf58e', '#2a6b48', '#ffe482', ['#f2ffed', '#a6f799', '#f5d976', '#56bd79'], 1.06, 1.16, 1.95],
  robert_salcedo: [7, 'Clavador · Ninety-Nine Anchor Nails', '#b5c2d9', '#2b3245', '#ff6b78', ['#f2f6fc', '#bdc9de', '#ff7582', '#7d8ca8'], 1.14, 1.08, 1.99],
  leonardo_razen: [0, 'Terminus & Exilium · Four Gold Pillars', '#ffe08a', '#991e42', '#9be7ff', ['#fff9e8', '#ffe28f', '#d9486c', '#9be7ff'], 1.12, 1.20, 2.03],
};

export const CHARACTER_VFX_REGISTRY: Record<string, CharacterVfxProfile> = Object.fromEntries(
  Object.entries(RAW_SPECS).map(([id, spec]) => [id, buildProfile(spec)]),
);

const AXIS_FALLBACK: Record<RatingAxisKey, CompactSpec> = {
  martial: [1, 'Imperial Vanguard Steel', '#ff7a88', '#8f1936', '#ffd9a0', ['#fff2f2', '#ff8592', '#d63356', '#ffd89e'], 1.12, 1.04, 0.42],
  vestigium: [9, 'Resonant Vestigium Seal', '#d6a4ff', '#6b2fd6', '#ffe49e', ['#faf2ff', '#ddaefa', '#9e68f0', '#ffe49e'], 1.06, 1.08, 0.58],
  tactics: [4, 'Celestial Chart & Optics', '#85e4ff', '#276bd6', '#ffe29e', ['#f2fcff', '#8ce6ff', '#6aa4f0', '#ffe29e'], 1.02, 1.02, 0.64],
  statecraft: [0, 'Imperial Chancery Seal', '#f5d084', '#7a3d24', '#fff2d6', ['#fff8ea', '#f5d38c', '#c98842', '#ffefc9'], 0.90, 1.00, 0.72],
  presence: [0, 'Royal Sovereign Aura', '#ffa4c8', '#992658', '#ffe39e', ['#fff2f7', '#ffadd0', '#d6487e', '#ffe39e'], 0.96, 1.06, 0.78],
  resolve: [8, 'Iron Bastion Resolve', '#84f0c8', '#1f7058', '#ffe09c', ['#ecfff8', '#8cf2cd', '#42ab84', '#ffe09c'], 0.94, 1.02, 0.84],
};

export function resolveCharacterVfx(character?: Record<string, any> | null): CharacterVfxProfile {
  const id = typeof character?.id === 'string' ? character.id : '';
  if (id && CHARACTER_VFX_REGISTRY[id]) {
    return CHARACTER_VFX_REGISTRY[id];
  }
  const rating = character ? characterRating(character) : null;
  if (rating && AXIS_FALLBACK[rating.topAxes[0]]) {
    return buildProfile(AXIS_FALLBACK[rating.topAxes[0]]);
  }
  if (character && courtGroup(character) === 'crown') {
    return buildProfile(AXIS_FALLBACK.presence);
  }
  return buildProfile(AXIS_FALLBACK.martial);
}

export function characterNameGradientStyle(profile: CharacterVfxProfile): Record<string, string> {
  return {
    '--char-g1': profile.nameStops[0],
    '--char-g2': profile.nameStops[1],
    '--char-g3': profile.nameStops[2],
    '--char-g4': profile.nameStops[3],
    '--char-glow': profile.nameGlow,
  };
}
