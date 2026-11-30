import ids from './castilian-dossier-art-v1.json';

const portraits = new Set(ids);
const assetFolder = '/portraits/castilian-dossiers-v1';

export function castilianPortraitPath(id: string): string | undefined {
  return portraits.has(id) ? `${assetFolder}/${id}-portrait.webp` : undefined;
}

export const newCastilianGuard = [
  {id: 'teressa', name: 'Teressa'},
  {id: 'vilezia_mendoza', name: 'Vilezia Mendoza'},
  {id: 'luna_mendoza', name: 'Luna Mendoza'},
  {id: 'ilumina_mendoza', name: 'Ilumina Mendoza'},
  {id: 'mirana_mendoza', name: 'Mirana Mendoza'},
  {id: 'carrera_mendoza', name: 'Carrera Mendoza'},
  {id: 'evana_mendoza', name: 'Evana Mendoza'},
  {id: 'anatasia_mendoza', name: 'Anatasia Mendoza'},
];
