import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';

function load(file) {
  file = path.resolve(file);
  const box = {exports: {}};
  const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022},
  }).outputText;
  vm.runInThisContext('(function(module,exports){' + code + '\n})', {filename: file})(box, box.exports);
  return box.exports;
}

const {computeCardPhysics} = load('lib/motion/card-physics.ts');

test('computeCardPhysics stays centered at rest and bounds extreme pointer coordinates', () => {
  const center = computeCardPhysics(100, 150, 200, 300, 6);
  assert.equal(center.rotateX, 0);
  assert.equal(center.rotateY, 0);
  assert.equal(center.glareX, 50);
  assert.equal(center.glareY, 50);

  const farCorner = computeCardPhysics(9999, -9999, 200, 300, 6);
  assert.equal(farCorner.rotateX, 6);
  assert.equal(farCorner.rotateY, 6);
  assert.equal(farCorner.glareX, 100);
  assert.equal(farCorner.glareY, 0);
  assert.ok(farCorner.shadowX < 0 && farCorner.shadowY > 12);
});

test('computeCardPhysics safely handles degenerate dimensions and NaN inputs', () => {
  const safe = computeCardPhysics(Number.NaN, 50, 0, -10, 6);
  assert.equal(safe.rotateX, 0);
  assert.equal(safe.rotateY, 0);
  assert.equal(safe.glareX, 50);
  assert.equal(safe.glareY, 50);
});
