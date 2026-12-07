import ids from './castilian-dossier-art-v1.json';

const portraits = new Set(ids);
const assetFolder = '/portraits/castilian-dossiers-v1';

export function castilianPortraitPath(id: string): string | undefined {
  if (id === 'teressa' || id === 'martinez') return `${assetFolder}/${id}-portrait-v2.webp`;
  return portraits.has(id) ? `${assetFolder}/${id}-portrait.webp` : undefined;
}

export const newCastilianGuard = [
  {id: 'mirana_mendoza', name: 'Mirana Mendoza', number: 13, title: 'Trece'},
  {id: 'carrera_mendoza', name: 'Carrera Mendoza', number: 18, title: 'Dieciocho'},
  {id: 'vilezia_mendoza', name: 'Vilezia Mendoza', number: 26, title: 'Veintiséis'},
  {id: 'evana_mendoza', name: 'Evana Mendoza', number: 34, title: 'Treinta y cuatro'},
  {id: 'anatasia_mendoza', name: 'Anatasia Mendoza', number: 43, title: 'Cuarenta y tres'},
  {id: 'ilumina_mendoza', name: 'Ilumina Mendoza', number: 56, title: 'Cincuenta y seis'},
  {id: 'luna_mendoza', name: 'Luna Mendoza', number: 62, title: 'Sesenta y dos'},
  {id: 'teressa', name: 'Teressa Mendoza', number: 81, title: 'Ochenta y uno'},
];
