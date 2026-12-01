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
  assert.equal(kin.label, 'Bloodline · House Testarossa');
  assert.equal(new Set([crown.tier, spouse.tier, kin.tier]).size, 3);
  assert.equal(resolveBondStyle('romeo_harkon', 'astrid', 'special').label, 'Bloodline · House Harkon');
});

test('all six canonical bond archetypes resolve symmetrically', () => {
  assert.equal(
    resolveBondStyle('leonardo_razen', 'lokoh', 'companion').tier,
    'companion',
  );
  assert.equal(
    resolveBondStyle('lokoh', 'leonardo_razen', 'companion').tier,
    'companion',
  );
  assert.equal(
    resolveBondStyle('evelyne_vesper', 'leonardo_razen', 'special').tier,
    'special',
  );
  assert.equal(
    resolveBondStyle('leonardo_razen', 'evelyne_vesper', 'special').tier,
    'special',
  );
  assert.equal(
    resolveBondStyle('edward_spencer', 'marco_stones', 'special').tier,
    'vanguard',
  );
  assert.equal(
    resolveBondStyle('edward_spencer', 'juliet_spencer', 'special').label,
    'Bloodline · House Spencer',
  );
  assert.equal(
    resolveBondStyle('scarlet', 'isabella_testarossa_de_aragon', 'special').tier,
    'sovereign',
  );
});
