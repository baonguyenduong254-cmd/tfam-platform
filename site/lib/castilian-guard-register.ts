import {castilianCanonRating} from './character-rating';
import {newCastilianGuard} from './castilian-dossier-art';
import ngulinh from './ngulinh-dossiers.json';
import murad from './murad-dossier.json';

type Character = Record<string, any>;

// Debuted identities from TFAM - POWER. This index grants no access to story fields.
export const castilianGuardRegister = new Map<string, {number: number; name?: string}>([
  [murad.id, {number: murad.guard_number}],
  ['testarossa_uno', {number: 1}],
  ['scarlet', {number: 2, name: castilianCanonRating('scarlet')?.name}],
  ['fredo', {number: 3, name: castilianCanonRating('fredo')?.name}],
  ['evelyne_vesper', {number: 4}],
  ['raine', {number: 5}],
  ['meredith_machiavelli', {number: 6, name: 'Meredith Machiavelli'}],
  ['victoria_valdes', {number: 7}],
  ['marco_stones', {number: 8, name: castilianCanonRating('marco_stones')?.name}],
  ['england_ruins_representative', {number: 9}],
  ['cassandra', {number: 10, name: 'Cassandra Azurena'}],
  ['lythienne_draevenne', {number: 11, name: 'Lythienne Draevenne'}],
  ['romeo_harkon', {number: 12}],
  ['astrid', {number: 22}],
  ['martinez', {number: 25, name: castilianCanonRating('martinez')?.name}],
  ['serene_saavedra', {number: 28, name: 'Serene Saavedra'}],
  ['sigrid', {number: 32}],
  ['barbossa', {number: 37, name: 'Gaspar Barbossa'}],
  ['freya', {number: 42}],
  ['nahla_al_fassi', {number: 44}],
  ['liv', {number: 52}],
  ['samira_al_fassi', {number: 55}],
  ['jesper', {number: 68, name: 'Jesper Calderón'}],
  ['sonia', {number: 70, name: 'Sonia Machiavelli'}],
  ['alvaro_morales', {number: 89, name: 'Álvaro Morales'}],
  ['mirelle_montreuil', {number: 88, name: 'Mirelle Montreuil'}],
  ['lokoh', {number: 90}],
  ['trucia', {number: 97, name: castilianCanonRating('trucia')?.name}],
  ['robert_salcedo', {number: 99, name: 'Robert Salcedo'}],
  ['leonardo_razen', {number: 100}],
  ...newCastilianGuard.map(({id, number, name}): [string, {number: number; name: string}] => [id, {number, name}]),
  ...Object.values(ngulinh).map(({id, guard_number}): [string, {number: number}] => [id, {number: guard_number}]),
]);

export function restoreMissingGuardEntries(characters: Character[]): Character[] {
  const missing = ['alvaro_morales', 'robert_salcedo','meredith_machiavelli','lythienne_draevenne','serene_saavedra','mirelle_montreuil','sonia','trucia']
    .filter(id => !characters.some(character => character.id === id))
    .map(id => {
      const {name, number} = castilianGuardRegister.get(id)!;
      return {
        id, faction_id: 'castilian_empire', castilian_branch: 'guard', guard_number: number,
        name: name, name_en: name, role_en: number===70?'Royal Guard · Setenta':number===97?'Royal Guard · Noventa y Siete':'Royal Guard',
        portrait_asset: ['sonia','trucia'].includes(id)?null:['alvaro_morales','robert_salcedo'].includes(id)?`/portraits/castilian/${id}-v2.webp`:`/wardrobe/${id}-uniform.webp`,
        portrait_thumbnail: ['sonia','trucia'].includes(id)?null:['alvaro_morales','robert_salcedo'].includes(id)?`/portraits/castilian/${id}-v2-thumb.webp`:`/wardrobe/${id}-uniform.webp`,
      };
    });
  return [...characters, ...missing].map(character => {
    if (!['sonia','trucia'].includes(character.id)) return character;
    const {name,number}=castilianGuardRegister.get(character.id)!;
    const title=number===70?'Setenta':'Noventa y Siete';
    return {...character,name,name_en:name,guard_number:number,castilian_branch:'guard',role_en:character.role_en || 'Royal Guard · '+title};
  });
}
