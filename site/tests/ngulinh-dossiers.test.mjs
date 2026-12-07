import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {runInThisContext} from 'node:vm';
import ts from 'typescript';

const cache = new Map();
function load(file) {
  if (file.endsWith('.json')) return JSON.parse(readFileSync(file, 'utf8'));
  if (!cache.has(file)) {
    const module = {exports: {}};
    cache.set(file, module);
    const {outputText} = ts.transpileModule(readFileSync(file, 'utf8'), {
      compilerOptions: {module: ts.ModuleKind.CommonJS, esModuleInterop: true, target: ts.ScriptTarget.ES2022},
    });
    runInThisContext('(function(require,module,exports){' + outputText + '\n})', {filename:file})(
      id => load(resolve(dirname(file), id.endsWith('.json') ? id : id + '.ts')), module, module.exports,
    );
  }
  return cache.get(file).exports;
}

const base = name => load(resolve('lib', name));
const {upgradeCastilianDossiers} = base('castilian-dossier-upgrade.ts');
const {presentCharacter} = base('revelation.ts');
const {canonicalCharacterRole} = base('canonical-characters.ts');
const {characterArtwork, characterCutout} = base('character-artwork.ts');
const {castilianGuardRegister} = base('castilian-guard-register.ts');
const wraiths = Object.values(base('ngulinh-dossiers.json'));

test('v9 appends precisely five canonical guards without rewriting existing D1 content', () => {
  const data = {castilianDossierRevision: 8, characters: [{id: 'existing', lore_en: 'author edit'}], custom: {keep: true}};
  const upgraded = upgradeCastilianDossiers(data);
  assert.equal(upgraded.castilianDossierRevision, 9);
  assert.deepEqual(upgraded.custom, data.custom);
  assert.equal(upgraded.characters[0], data.characters[0]);
  assert.deepEqual(upgraded.characters.slice(1).map(c => c.guard_number), [15, 16, 17, 19, 20]);
  assert.equal(upgradeCastilianDossiers(upgraded), upgraded);
  assert.equal(data.characters.length, 1);
  const imported = {...wraiths[0], lore_en: 'newer author edit'};
  const withImport = upgradeCastilianDossiers({...data, characters: [imported]});
  assert.equal(withImport.characters[0], imported);
  assert.equal(withImport.characters.length, 5);
  assert.throws(() => upgradeCastilianDossiers({...data, characters: [{id:'different',guard_number:15}]}), /Occupied Royal Guard seat/);
});

test('profiles separate public teasers and Arc VII lore, portrait and transparent hero', () => {
  for (const row of wraiths) {
    assert.equal(castilianGuardRegister.get(row.id).number, row.guard_number);
    assert.equal(canonicalCharacterRole(row), 'Royal Guard · ' + row.guard_title);
    const guest = presentCharacter(row, new Set());
    assert.equal(guest.presentation_visible, true);
    assert.equal(guest.lore_en, row.public_lore_en);
    assert.deepEqual(guest.skills_en, [row.skills_en[0].split('. ')[0]]);
    assert.deepEqual(guest.specialBonds, []);
    const unlocked = presentCharacter(row, new Set(['arc-7']));
    assert.equal(unlocked.lore_en, row.lore_en);
    assert.deepEqual(unlocked.skills_en, row.skills_en);
    assert.equal(characterArtwork(row), row.portrait_asset);
    assert.equal(characterArtwork(row, true), row.portrait_thumbnail);
    for (const path of [row.portrait_asset, row.portrait_thumbnail, characterCutout(row, false, true), characterCutout(row, true, true)]) {
      assert.ok(path && existsSync('public' + path), path);
    }
  }
});
