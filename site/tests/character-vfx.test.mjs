import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';

function load(file) {
  file = path.resolve(file);
  if (file.endsWith('.json')) return JSON.parse(fs.readFileSync(file, 'utf8'));
  const module = { exports: {} };
  const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  vm.runInThisContext('(function(require,module,exports){' + code + '\n})', { filename: file })(
    (id) => load(path.resolve(path.dirname(file), id.endsWith('.json') ? id : id + '.ts')),
    module,
    module.exports,
  );
  return module.exports;
}

const { CHARACTER_VFX_REGISTRY, characterNameGradientStyle, resolveCharacterVfx } = load('lib/character-vfx.ts');
const ratings = load('lib/castilian-canon-ratings.json');
const HEX_RE = /^#[0-9a-f]{6}$/i;

test('every canonical character has an explicit bespoke WebGL VFX & silhouette gradient profile', () => {
  const canonIds = Object.keys(ratings);
  assert.equal(canonIds.length, 46);

  const seeds = new Set();
  for (const id of canonIds) {
    const profile = CHARACTER_VFX_REGISTRY[id];
    assert.ok(profile, `Missing VFX profile for ${id}`);
    assert.ok(Number.isInteger(profile.mode) && profile.mode >= 0 && profile.mode <= 9, `${id} mode`);
    assert.ok(profile.effectName.trim().length > 0, `${id} effectName`);
    assert.match(profile.primaryHex, HEX_RE, `${id} primaryHex`);
    assert.match(profile.secondaryHex, HEX_RE, `${id} secondaryHex`);
    assert.match(profile.accentHex, HEX_RE, `${id} accentHex`);

    for (const tuple of [profile.primaryRgb, profile.secondaryRgb, profile.accentRgb]) {
      assert.equal(tuple.length, 3);
      for (const ch of tuple) {
        assert.ok(Number.isFinite(ch) && ch >= 0 && ch <= 1, `${id} rgb channel out of range: ${ch}`);
      }
    }

    assert.equal(profile.nameStops.length, 4, `${id} 4 gradient stops`);
    for (const stop of profile.nameStops) {
      assert.match(stop, HEX_RE, `${id} nameStop ${stop}`);
    }
    assert.ok(!seeds.has(profile.seed), `Duplicate seed for ${id}`);
    seeds.add(profile.seed);
  }
});

test('character VFX resolver and gradient CSS helper handle lore signatures and unknown fallbacks', () => {
  const murad = resolveCharacterVfx({ id: 'murad_al_fassi' });
  assert.equal(murad.mode, 5);
  assert.match(murad.effectName, /Samum|Sand/i);

  const llorona = resolveCharacterVfx({ id: 'la_llorona' });
  assert.equal(llorona.mode, 6);

  const fallback = resolveCharacterVfx({ id: 'unlisted_courtier', skills_en: ['Strategy'] });
  assert.ok(fallback.mode >= 0 && fallback.mode <= 9);
  const style = characterNameGradientStyle(fallback);
  assert.match(style['--char-g1'], HEX_RE);
  assert.match(style['--char-g4'], HEX_RE);
  assert.ok(style['--char-glow'].startsWith('rgba('));
});
