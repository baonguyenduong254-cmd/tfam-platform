import {castilianPortraitPath, newCastilianGuard} from './castilian-dossier-art';

import {castilianCanonRating} from './character-rating';
import {withCastilianPresentation} from './castilian-presentation';
import {syncCastilianDossier} from './castilian-dossiers-sync';
import {restoreMissingGuardEntries} from './castilian-guard-register';
import ngulinh from './ngulinh-dossiers.json';

type Character = Record<string, any>;

export const CASTILIAN_DOSSIER_REVISION = 9;

function addNgulinh(characters: Character[]) {
  const existing = new Set(characters.map(character => character.id));
  const additions = Object.values(ngulinh).filter(character => !existing.has(character.id));
  for (const character of additions) {
    if (characters.some(current => Number(current.guard_number) === character.guard_number)) {
      throw new Error('Occupied Royal Guard seat: ' + character.guard_number);
    }
  }
  return [...characters, ...structuredClone(additions)];
}

export function upgradeCastilianDossiers<T extends {characters?: Character[]; castilianDossierRevision?: number}>(data: T): T {
  if ((data.castilianDossierRevision || 0) >= CASTILIAN_DOSSIER_REVISION) return data;

  const revision = data.castilianDossierRevision || 0;
  // The live v8 roster is editorial data. Append only the five new dossiers.
  if (revision === 8) return {...data, characters: addNgulinh(data.characters || []), castilianDossierRevision: CASTILIAN_DOSSIER_REVISION};
  const guardById = new Map(newCastilianGuard.map(guard => [guard.id, guard]));
  const presented = withCastilianPresentation(data);
  const characters = restoreMissingGuardEntries(presented.characters || []).map(character => {
    const portrait = castilianPortraitPath(character.id);
    const art = portrait && (revision < 2 || (revision < 4 && character.id === 'teressa'))
      ? {...character, portrait_asset: portrait, portrait_thumbnail: portrait}
      : character;
    const guard = guardById.get(character.id);
    return guard && revision < 4 ? {...art, name: guard.name, name_en: guard.name, guard_number: guard.number} : art;
  });
  const known = new Set(characters.map(character => character.id));
  for (const {id, name, number} of newCastilianGuard) {
    if (known.has(id)) continue;
    const portrait = castilianPortraitPath(id);
    characters.push({
      id, name, name_en: name, guard_number: number,
      faction_id: 'castilian_empire', castilian_branch: 'guard',
      role_en: 'Royal Guard',
      portrait_asset: portrait, portrait_thumbnail: portrait,
    });
  }
  const ratedCharacters = characters.map(character => {
    const canon = castilianCanonRating(character.id);
    if (!canon) return character;
    const names = canon.name ? {name: canon.name, name_en: canon.name} : {};
    return {...character, ...names, role_en: canon.archetype, rating_axes: canon.scores};
  });
  return {...presented, characters: addNgulinh(ratedCharacters.map(syncCastilianDossier)), castilianDossierRevision: CASTILIAN_DOSSIER_REVISION};
}
