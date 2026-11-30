import dossier from './castilian-dossiers-sync.json';
import exhibits from './castilian-exhibit-links.json';
import legacy from './character-connections.json';

type Row = Record<string, any>;
type Bond = {id: string; kind: string; chapter?: string};
type Item = {id: string; name_vi: string; name_en: string; href: string; image?: string};
const entries = dossier as Record<string, (typeof dossier)[keyof typeof dossier]>;
const links = exhibits as Record<string, Item[]>;
const legacyBonds = legacy.bonds as Record<string, Bond[]>;
const legacyItems = legacy.items as Record<string, Item[]>;
const dossierFields = ['lore_vi', 'lore_en', 'traits_vi', 'traits_en', 'skills_vi', 'skills_en'] as const;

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
    lore_vi: record.public_lore_vi, lore_en: record.public_lore_en,
    traits_vi: record.traits_vi.slice(0, 1), traits_en: record.traits_en.slice(0, 1),
    skills_vi: record.skills_vi.slice(0, 1), skills_en: record.skills_en.slice(0, 1),
  };
}

export function dossierBonds(character: Row): Bond[] {
  const canonical = (character.specialBonds || entries[character.id]?.specialBonds) as Bond[] | undefined;
  const original = legacyBonds[character.id] || [];
  return canonical ? [...canonical, ...original.filter(link => link.id === 'millennia_stones')] : original;
}

export function isPublicDossierBond(characterId: string, link: Bond, covered: ReadonlySet<string>) {
  return !!entries[characterId]?.specialBonds.some(bond => bond.id === link.id)
    && (!link.chapter || covered.has(link.chapter));
}

export function dossierExhibits(character: Row): Item[] {
  return links[character.id] || legacyItems[character.id] || [];
}
