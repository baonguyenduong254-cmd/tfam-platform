import dossier from './castilian-dossiers-sync.json';
import exhibits from './castilian-exhibit-links.json';
import legacy from './character-connections.json';
import ngulinh from './ngulinh-dossiers.json';
import ngulinhExhibits from './ngulinh-exhibits.json';
import murad from './murad-dossier.json';
import muradExhibit from './murad-exhibit.json';

type Row = Record<string, any>;
type Bond = {id: string; kind: string; chapter?: string; label_en?: string; summary_en?: string; revealArc?: number; arc7?: {kind: string; label_en: string; summary_en: string}};
export type DossierExhibitItem = {
  id: string;
  name_vi: string;
  name_en: string;
  href: string;
  image?: string;
  artwork?: string;
  rarity?: number;
  category?: string;
  form_en?: string;
  summary_en?: string;
  category_label_en?: string;
};
type Item = DossierExhibitItem;
const entries = dossier as Record<string, (typeof dossier)[keyof typeof dossier]>;
const links = exhibits as Record<string, Item[]>;
const legacyBonds = legacy.bonds as Record<string, Bond[]>;
const legacyItems = legacy.items as Record<string, Item[]>;
const dossierFields = ['lore_en', 'traits_en', 'skills_en'] as const;
const spectralDossiers = new Map(Object.entries(ngulinh));
const spectralLinks = new Map<string, Item>();
for (const record of ngulinhExhibits) {
  const {id, name_vi, name_en, category, rarity, form_en, use_en} = record;
  spectralLinks.set(record.boundCharacterId, {
    id, name_vi, name_en, category, rarity, form_en, summary_en: use_en,
    category_label_en: 'Spectral Ringwraith Vestigium',
    href: '/vestigium#vestigium/' + category + '/' + id,
  });
}
export function isSpectralDossier(id: string) {return spectralDossiers.has(id);}

function hasContent(value: unknown) {
  return typeof value === 'string' ? Boolean(value.trim()) :
    Array.isArray(value) && value.some(entry => typeof entry === 'string' && entry.trim());
}

export function syncCastilianDossier(character: Row): Row {
  const record = entries[character.id];
  if (!record) return character;
  const next: Row = {...character, specialBonds: structuredClone(record.specialBonds), vestigiumIds: [...record.vestigiumIds]};
  for (const field of dossierFields) {
    if (!('preserve' in record) || !hasContent(character[field])) next[field] = structuredClone(record[field]);
  }
  return next;
}

export function publicCastilianDossier(id: string) {
  const record = entries[id];
  if (!record) return undefined;
  return {
    lore_en: record.public_lore_en,
    traits_en: record.traits_en.slice(0, 1),
    skills_en: record.skills_en.slice(0, 1),
  };
}

export function dossierBonds(character: Row): Bond[] {
  const canonical = (character.specialBonds || entries[character.id]?.specialBonds) as Bond[] | undefined;
  if (isSpectralDossier(character.id)) {
    return (canonical || []).map(({arc7, ...bond}) => character.presentation_limited ? bond : {...bond, ...arc7});
  }
  const original = legacyBonds[character.id] || [];
  return canonical ? [...canonical, ...original.filter(link => link.id === 'millennia_stones')] : original;
}

export function isPublicDossierBond(characterId: string, link: Bond, covered: ReadonlySet<string>) {
  if (characterId === murad.id) return murad.specialBonds.some(bond => bond.id === link.id);
  const spectral = spectralDossiers.get(characterId);
  if (spectral) return (spectral.specialBonds as Bond[]).some(bond => bond.id === link.id && !bond.revealArc);
  return !!entries[characterId]?.specialBonds.some(bond => bond.id === link.id)
    && (!link.chapter || covered.has(link.chapter));
}

export function dossierExhibits(character: Row): Item[] {
  if (character.id === murad.id && character.vestigiumIds?.includes(muradExhibit.id)) {
    const {id, name_en, name_vi, form_en, use_en, rarity, category} = muradExhibit;
    return [{id, name_en, name_vi, form_en, rarity, category, summary_en: use_en,
      category_label_en: 'Royal Guard Vestigium · Catorce',
      href: '/vestigium#vestigium/' + category + '/' + id}];
  }
  const spectral = spectralLinks.get(character.id);
  if (spectral) return character.vestigiumIds?.includes(spectral.id) ? [spectral] : [];
  return links[character.id] || legacyItems[character.id] || [];
}
