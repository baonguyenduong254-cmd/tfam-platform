import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';

function load(file) {
  file = path.resolve(file);
  if (file.endsWith('.json')) return JSON.parse(fs.readFileSync(file, 'utf8'));
  const box = {exports: {}};
  const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: {module: ts.ModuleKind.CommonJS, esModuleInterop: true, target: ts.ScriptTarget.ES2022},
  }).outputText;
  vm.runInThisContext('(function(require,module,exports){' + code + '\n})', {filename: file})(
    id => load(path.resolve(path.dirname(file), id.endsWith('.json') ? id : id + '.ts')),
    box,
    box.exports,
  );
  return box.exports;
}

const {hexToRgbTriplet, resolveAmbientPalette, resolveAmbientBudget} = load('lib/engine/ambient-shader.ts');

test('resolveAmbientPalette returns bounded RGB values for every variant and faction fallback', () => {
  for (const v of ['obsidian', 'frost', 'crimson', 'vestigium', 'chronicles', 'faction', 'world', 'archive', 'reader']) {
    const p = resolveAmbientPalette(v, 'castilian_empire');
    for (const ch of [...p.base, ...p.glow, ...p.accent, ...p.particleTint]) {
      assert.ok(Number.isFinite(ch) && ch >= 0 && ch <= 1, `${v} channel out of bounds`);
    }
    assert.ok(p.mistDensity > 0 && p.mistDensity <= 1);
  }
  const unknown = resolveAmbientPalette('faction', 'non_existent_faction_id');
  assert.equal(unknown.base.length, 3);
  assert.deepEqual(hexToRgbTriplet('bad-hex'), [0.051, 0.035, 0.078]);
});

test('resolveAmbientBudget enforces reduced-motion calm-motion cap, mobile caps, and desktop bounds', () => {
  const rm = resolveAmbientBudget({width: 1440, dpr: 2, reducedMotion: true});
  assert.equal(rm.animate, true);
  assert.equal(rm.timeScale, 0.25);
  assert.equal(rm.particleCount, 180);
  assert.equal(rm.maxDpr, 1);

  const mob = resolveAmbientBudget({width: 390, dpr: 3, reducedMotion: false});
  assert.equal(mob.animate, true);
  assert.equal(mob.timeScale, 1);
  assert.equal(mob.particleCount, 220);
  assert.ok(mob.maxDpr <= 1.15);

  const desk = resolveAmbientBudget({width: 1440, dpr: 2, reducedMotion: false});
  assert.equal(desk.animate, true);
  assert.equal(desk.timeScale, 1);
  assert.equal(desk.particleCount, 720);
  assert.ok(desk.maxDpr <= 1.25);

  const lowMem = resolveAmbientBudget({width: 1440, dpr: 2, reducedMotion: false, lowMemory: true});
  assert.equal(lowMem.particleCount, 380);
});
