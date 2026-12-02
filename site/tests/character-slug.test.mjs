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

const {resolveCharacterId, characterSlug, characterHref} = loadTs('lib/character-slug.ts');

test('Timothy Beaumont canonical slug resolves cleanly to england_ruins_representative and back', () => {
  assert.equal(resolveCharacterId('timothy_beaumont'), 'england_ruins_representative');
  assert.equal(resolveCharacterId('england_ruins_representative'), 'england_ruins_representative');
  assert.equal(characterSlug('england_ruins_representative'), 'timothy_beaumont');
  assert.equal(characterHref('england_ruins_representative'), '/characters/timothy_beaumont');
  assert.equal(characterHref('timothy_beaumont'), '/characters/timothy_beaumont');
});

test('regular character identifiers pass through unchanged', () => {
  assert.equal(resolveCharacterId('scarlet'), 'scarlet');
  assert.equal(characterSlug('mirana_mendoza'), 'mirana_mendoza');
  assert.equal(characterHref('isabella_testarossa_de_aragon'), '/characters/isabella_testarossa_de_aragon');
});
