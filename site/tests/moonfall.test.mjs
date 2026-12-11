import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {runInNewContext} from 'node:vm';
import ts from 'typescript';
import * as quality from '../lib/engine/quality.ts';

// Run the real renderer with a recording context, without browser globals in CI.
function engine() {
  const stamps = [];
  const ink = {
    createRadialGradient: () => ({addColorStop() {}}),
    fillRect() {}, save() {}, restore() {}, translate() {}, rotate() {}, scale() {}, setTransform() {},
    clearRect: () => { stamps.length = 0; },
    drawImage(_tile, ...bounds) { stamps.push([...bounds, this.globalAlpha]); },
  };
  const canvas = {clientWidth: 1280, clientHeight: 720, getContext: () => ink};
  const api = {};
  const {outputText} = ts.transpileModule(readFileSync('lib/engine/moonfall.ts', 'utf8'), {
    compilerOptions: {target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS},
  });
  runInNewContext(outputText, {
    exports: api, require(id) { assert.equal(id, './quality'); return quality; },
    window: {devicePixelRatio: 2}, navigator: {hardwareConcurrency: 8},
    document: {createElement: () => ({getContext: () => ink})},
    getComputedStyle: () => ({objectPosition: '85% 18%'}),
  });
  return {api, canvas, stamps};
}

const {api: {coverFrame, snowBudget}} = engine();

test('Moonfall maps the collision point through desktop, ultrawide and portrait crops', () => {
  const full = coverFrame(1920, 1080, .68, .28);
  assert.equal(full.left + full.scale * 895, 1342.5);
  const wide = coverFrame(2560, 1080, .68, .28);
  assert.equal(wide.left, 0);
  assert.ok(Math.abs(wide.top + 100.8) < 1e-6);
  const phone = coverFrame(390, 421, .85, .18);
  assert.equal(phone.top, 0);
  for (const x of [727, 895, 1064]) {
    const projected = phone.left + phone.scale * x;
    assert.ok(projected > 0 && projected < 390);
  }
});

test('snow density and backing store stay bounded at high device pixel ratios', () => {
  for (const modest of [false, true]) {
    for (const [w, h] of [[0, 0], [390, 440], [1440, 820], [3840, 2160]]) {
      const b = snowBudget(w, h, 3, modest);
      assert.ok(b.ratio > 0 && b.ratio <= 1.6);
      assert.ok(w * h * b.ratio ** 2 <= (modest ? 900001 : 1800001));
      assert.ok(b.count >= 64 && b.count <= (modest ? 260 : 490));
      assert.equal(b.fps, modest ? 30 : 60);
    }
  }
});

test('snow advances with time, holds at pause, and reprojects on resize', () => {
  const {api, canvas, stamps} = engine();
  assert.equal(api.moonfallRenderer({getContext: () => null}, {}), null);
  const field = api.moonfallRenderer(canvas, {});
  field.resize();
  field.draw(0);
  const first = stamps.slice();
  assert.ok(first.length > 100);
  field.point(1, 0);
  field.draw(.05);
  const moved = stamps.slice();
  assert.notDeepEqual(first, moved);
  field.draw(0);
  assert.deepEqual(stamps, moved);
  canvas.clientWidth = 390;
  canvas.clientHeight = 421;
  field.resize();
  field.draw(.03);
  assert.equal(field.interval(), 1000 / 30);
  assert.ok(stamps.length < first.length);
  assert.ok(stamps.every(row => row.every(Number.isFinite) && row[4] > 0 && row[4] <= 1));
});
