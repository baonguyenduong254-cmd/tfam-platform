import {castilianPortraitPath, newCastilianGuard} from './castilian-dossier-art';

import {castilianCanonRating} from './character-rating';
import {withCastilianPresentation} from './castilian-presentation';
import {syncCastilianDossier} from './castilian-dossiers-sync';
import {restoreMissingGuardEntries} from './castilian-guard-register';

type Character = Record<string, any>;

export const CASTILIAN_DOSSIER_REVISION = 6;

export function upgradeCastilianDossiers<T extends {characters?: Character[]; castilianDossierRevision?: number}>(data: T): T {
  if ((data.castilianDossierRevision || 0) >= CASTILIAN_DOSSIER_REVISION) return data;

  const revision = data.castilianDossierRevision || 0;
  const guardById = new Map(newCastilianGuard.map(guard => [guard.id, guard]));
  const presented = withCastilianPresentation(data);
  const characters = restoreMissingGuardEntries(presented.characters || []).map(character => {
    const portrait = castilianPortraitPath(character.id);
    const art = portrait && (revision < 2 || (revision < 4 && character.id === 'teressa'))
      ? {...character, portrait_asset: portrait, portrait_thumbnail: portrait}
      : character;
    const guard = guardById.get(character.id);
    return guard && revision < 4 ? {...art, name: guard.name, name_en: guard.name, name_vi: guard.name, guard_number: guard.number} : art;
  });
  const known = new Set(characters.map(character => character.id));
  for (const {id, name, number} of newCastilianGuard) {
    if (known.has(id)) continue;
    const portrait = castilianPortraitPath(id);
    characters.push({
      id, name, name_en: name, name_vi: name, guard_number: number,
      faction_id: 'castilian_empire', castilian_branch: 'guard',
      role_en: 'Royal Guard', role_vi: 'Cận vệ Hoàng gia',
      portrait_asset: portrait, portrait_thumbnail: portrait,
    });
  }
  const ratedCharacters = characters.map(character => {
    const canon = castilianCanonRating(character.id);
    if (!canon) return character;
    const names = canon.name ? {name: canon.name, name_en: canon.name, name_vi: canon.name} : {};
    return {...character, ...names, role_en: canon.archetype, rating_axes: canon.scores};
  });
  return {...presented, characters: ratedCharacters.map(syncCastilianDossier), castilianDossierRevision: CASTILIAN_DOSSIER_REVISION};
}
