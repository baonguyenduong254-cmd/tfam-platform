import {castilianPortraitPath, newCastilianGuard} from './castilian-dossier-art';

type Character = Record<string, any>;

export const CASTILIAN_DOSSIER_REVISION = 1;

export function upgradeCastilianDossiers<T extends {characters?: Character[]; castilianDossierRevision?: number}>(data: T): T {
  if ((data.castilianDossierRevision || 0) >= CASTILIAN_DOSSIER_REVISION) return data;

  const characters = (data.characters || []).map(character => {
    const portrait = castilianPortraitPath(character.id);
    return portrait ? {...character, portrait_asset: portrait, portrait_thumbnail: portrait} : character;
  });
  const known = new Set(characters.map(character => character.id));
  for (const {id, name} of newCastilianGuard) {
    if (known.has(id)) continue;
    const portrait = castilianPortraitPath(id);
    characters.push({
      id, name, name_en: name, name_vi: name,
      faction_id: 'castilian_empire', castilian_branch: 'guard',
      role_en: 'Royal Guard', role_vi: 'Cận vệ Hoàng gia',
      portrait_asset: portrait, portrait_thumbnail: portrait,
    });
  }
  return {...data, characters, castilianDossierRevision: CASTILIAN_DOSSIER_REVISION};
}
