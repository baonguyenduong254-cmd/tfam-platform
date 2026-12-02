export type BondTier =
  | 'spouse'
  | 'beloved'
  | 'origin'
  | 'bloodline'
  | 'adopted'
  | 'sovereign'
  | 'companion'
  | 'vanguard'
  | 'special';

export type BondStyle = {
  tier: BondTier;
  label: string;
  badge: string;
};

const MENDOZA_BLOOD_SISTERS = new Set([
  'mirana_mendoza',
  'carrera_mendoza',
  'vilezia_mendoza',
  'evana_mendoza',
  'anatasia_mendoza',
  'ilumina_mendoza',
  'luna_mendoza',
]);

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
    members: MENDOZA_BLOOD_SISTERS,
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
]);

function normalizeId(id: string): string {
  return id === 'timothy_beaumont' ? 'england_ruins_representative' : id;
}

function isPair(a: string, b: string, first: string, second: string): boolean {
  return (a === first && b === second) || (a === second && b === first);
}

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
  const a = normalizeId(characterId);
  const b = normalizeId(targetId);

  if (isPair(a, b, 'edward_spencer', 'juliet_spencer')) {
    return {
      tier: 'spouse',
      label: 'Spouse · House Spencer',
      badge: 'Spouse',
    };
  }

  if (rawKind === 'spouse') {
    return {
      tier: 'spouse',
      label: 'Imperial Consort · Spouse',
      badge: 'Spouse',
    };
  }

  if (isPair(a, b, 'testarossa_uno', 'teressa')) {
    return {
      tier: 'origin',
      label: 'Mother & Daughter · Speculum Origin',
      badge: 'Origin',
    };
  }

  if (isPair(a, b, 'scarlet', 'england_ruins_representative')) {
    return {
      tier: 'beloved',
      label: 'Beloved · Healer & Gunner',
      badge: 'Beloved',
    };
  }

  if (
    (a === 'teressa' && MENDOZA_BLOOD_SISTERS.has(b)) ||
    (b === 'teressa' && MENDOZA_BLOOD_SISTERS.has(a))
  ) {
    return {
      tier: 'adopted',
      label: 'Adopted Sister · House Mendoza',
      badge: 'Adopted',
    };
  }

  if (
    isPair(a, b, 'isabella_testarossa_de_aragon', 'martinez') ||
    isPair(a, b, 'isabella_testarossa_de_aragon', 'martinez_testarossa_de_aragon')
  ) {
    return {
      tier: 'bloodline',
      label: 'Cousin · House Testarossa de Aragón',
      badge: 'Cousin',
    };
  }

  const sharedHouse = findSharedHouse(a, b);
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

  if (isPair(a, b, 'juliet_spencer', 'isabella_testarossa_de_aragon')) {
    return {
      tier: 'adopted',
      label: 'Family · Household of Spencer',
      badge: 'Household',
    };
  }

  if (
    a === 'isabella_testarossa_de_aragon' ||
    b === 'isabella_testarossa_de_aragon'
  ) {
    return {
      tier: 'sovereign',
      label: 'Sworn to the Crown',
      badge: 'Sovereign',
    };
  }

  if (FATED_PAIRS.has(`${a}::${b}`)) {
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
