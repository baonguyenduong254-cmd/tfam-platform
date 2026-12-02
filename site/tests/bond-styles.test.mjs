import {createRequire} from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';

const nativeRequire = createRequire(import.meta.url);
function loadTs(file) {
  const full = path.resolve(file);
  const code = ts.transpileModule(fs.readFileSync(full, 'utf8'), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
  }).outputText;
  const mod = {exports: {}};
  vm.runInThisContext('(function(require,module,exports){' + code + '\n})', {filename: full})(
    nativeRequire,
    mod,
    mod.exports,
  );
  return mod.exports;
}

const {resolveBondStyle} = loadTs('lib/bond-styles.ts');

test('Isabella Testarossa de Aragon bonds produce three distinct nameplate tiers', () => {
  const crown = resolveBondStyle('isabella_testarossa_de_aragon', 'testarossa_uno', 'special');
  const spouse = resolveBondStyle('isabella_testarossa_de_aragon', 'edward_spencer', 'spouse');
  const kin = resolveBondStyle('isabella_testarossa_de_aragon', 'martinez', 'special');

  assert.equal(crown.tier, 'sovereign');
  assert.equal(crown.label, 'Sworn to the Crown');
  assert.equal(spouse.tier, 'spouse');
  assert.equal(spouse.label, 'Imperial Consort · Spouse');
  assert.equal(kin.tier, 'bloodline');
  assert.equal(kin.label, 'Cousin · House Testarossa de Aragón');
  assert.equal(new Set([crown.tier, spouse.tier, kin.tier]).size, 3);
  assert.equal(resolveBondStyle('romeo_harkon', 'astrid', 'special').label, 'Bloodline · House Harkon');
});

test('all canonical bond archetypes resolve symmetrically including adopted, origin, and beloved tiers', () => {
  assert.equal(resolveBondStyle('leonardo_razen', 'lokoh', 'companion').tier, 'companion');
  assert.equal(resolveBondStyle('lokoh', 'leonardo_razen', 'companion').tier, 'companion');
  assert.equal(resolveBondStyle('evelyne_vesper', 'leonardo_razen', 'special').tier, 'special');
  assert.equal(resolveBondStyle('leonardo_razen', 'evelyne_vesper', 'special').tier, 'special');
  assert.equal(resolveBondStyle('edward_spencer', 'marco_stones', 'special').tier, 'vanguard');
  assert.deepEqual(resolveBondStyle('edward_spencer', 'juliet_spencer', 'spouse'), {
    tier: 'spouse',
    label: 'Spouse · House Spencer',
    badge: 'Spouse',
  });
  assert.deepEqual(resolveBondStyle('juliet_spencer', 'edward_spencer', 'special'), {
    tier: 'spouse',
    label: 'Spouse · House Spencer',
    badge: 'Spouse',
  });
  assert.deepEqual(resolveBondStyle('juliet_spencer', 'isabella_testarossa_de_aragon', 'special'), {
    tier: 'adopted',
    label: 'Family · Household of Spencer',
    badge: 'Household',
  });
  assert.deepEqual(resolveBondStyle('isabella_testarossa_de_aragon', 'juliet_spencer', 'special'), {
    tier: 'adopted',
    label: 'Family · Household of Spencer',
    badge: 'Household',
  });
  assert.equal(resolveBondStyle('scarlet', 'isabella_testarossa_de_aragon', 'special').tier, 'sovereign');

  assert.deepEqual(resolveBondStyle('testarossa_uno', 'teressa', 'special'), {
    tier: 'origin',
    label: 'Mother & Daughter · Speculum Origin',
    badge: 'Origin',
  });
  assert.deepEqual(resolveBondStyle('teressa', 'testarossa_uno', 'special'), {
    tier: 'origin',
    label: 'Mother & Daughter · Speculum Origin',
    badge: 'Origin',
  });

  for (const timId of ['england_ruins_representative', 'timothy_beaumont']) {
    assert.deepEqual(resolveBondStyle('scarlet', timId, 'special'), {
      tier: 'beloved',
      label: 'Beloved · Healer & Gunner',
      badge: 'Beloved',
    });
    assert.deepEqual(resolveBondStyle(timId, 'scarlet', 'special'), {
      tier: 'beloved',
      label: 'Beloved · Healer & Gunner',
      badge: 'Beloved',
    });
  }

  const mendozaSisters = [
    'mirana_mendoza',
    'carrera_mendoza',
    'vilezia_mendoza',
    'evana_mendoza',
    'anatasia_mendoza',
    'ilumina_mendoza',
    'luna_mendoza',
  ];
  for (const sister of mendozaSisters) {
    assert.deepEqual(resolveBondStyle(sister, 'teressa', 'special'), {
      tier: 'adopted',
      label: 'Adopted Sister · House Mendoza',
      badge: 'Adopted',
    });
    assert.deepEqual(resolveBondStyle('teressa', sister, 'special'), {
      tier: 'adopted',
      label: 'Adopted Sister · House Mendoza',
      badge: 'Adopted',
    });
  }
  assert.deepEqual(resolveBondStyle('mirana_mendoza', 'carrera_mendoza', 'special'), {
    tier: 'bloodline',
    label: 'Bloodline · House Mendoza',
    badge: 'Bloodline',
  });
});
