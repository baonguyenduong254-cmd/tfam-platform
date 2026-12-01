export type BondTier =
  | 'spouse'
  | 'bloodline'
  | 'sovereign'
  | 'companion'
  | 'vanguard'
  | 'special';

export type BondStyle = {
  tier: BondTier;
  label: string;
  badge: string;
};

const BLOODLINE_HOUSES: ReadonlyArray<{
  house: string;
  members: ReadonlySet<string>;
}> = [
  {
    house: 'House Testarossa',
    members: new Set([
      'isabella_testarossa_de_aragon',
      'martinez',
      'martinez_testarossa_de_aragon',
    ]),
  },
  {
    house: 'House Spencer',
    members: new Set(['edward_spencer', 'juliet_spencer']),
  },
  {
    house: 'House Harkon',
    members: new Set([
      'romeo_harkon',
      'astrid',
      'sigrid',
      'freya',
      'liv',
      'astrid_harkon',
      'sigrid_harkon',
      'freya_harkon',
      'liv_harkon',
    ]),
  },
  {
    house: 'House Mendoza',
    members: new Set([
      'teressa',
      'mirana_mendoza',
      'carrera_mendoza',
      'vilezia_mendoza',
      'evana_mendoza',
      'anatasia_mendoza',
      'ilumina_mendoza',
      'luna_mendoza',
    ]),
  },
  {
    house: 'House al-Fassi',
    members: new Set(['nahla_al_fassi', 'samira_al_fassi']),
  },
  {
    house: 'House Machiavelli',
    members: new Set(['meredith_machiavelli', 'sonia']),
  },
];

const FATED_PAIRS = new Set<string>([
  'evelyne_vesper::leonardo_razen',
  'leonardo_razen::evelyne_vesper',
  'testarossa_uno::teressa',
  'teressa::testarossa_uno',
]);

function findSharedHouse(characterId: string, targetId: string): string | undefined {
  for (const entry of BLOODLINE_HOUSES) {
    if (entry.members.has(characterId) && entry.members.has(targetId)) {
      return entry.house;
    }
  }
  return undefined;
}

export function resolveBondStyle(
  characterId: string,
  targetId: string,
  rawKind?: string,
): BondStyle {
  if (rawKind === 'spouse') {
    return {
      tier: 'spouse',
      label: 'Imperial Consort · Spouse',
      badge: 'Spouse',
    };
  }

  const sharedHouse = findSharedHouse(characterId, targetId);
  if (sharedHouse) {
    return {
      tier: 'bloodline',
      label: `Bloodline · ${sharedHouse}`,
      badge: 'Bloodline',
    };
  }

  if (rawKind === 'companion') {
    return {
      tier: 'companion',
      label: 'Soulbound Companion',
      badge: 'Companion',
    };
  }

  if (
    characterId === 'isabella_testarossa_de_aragon' ||
    targetId === 'isabella_testarossa_de_aragon'
  ) {
    return {
      tier: 'sovereign',
      label: 'Sworn to the Crown',
      badge: 'Sovereign',
    };
  }

  if (FATED_PAIRS.has(`${characterId}::${targetId}`)) {
    return {
      tier: 'special',
      label: 'Fated Bond',
      badge: 'Fated',
    };
  }

  return {
    tier: 'vanguard',
    label: 'Comrade in Arms',
    badge: 'Vanguard',
  };
}
