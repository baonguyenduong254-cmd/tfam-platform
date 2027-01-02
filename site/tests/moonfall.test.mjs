import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {runInNewContext} from 'node:vm';
import ts from 'typescript';
import * as quality from '../lib/engine/quality.ts';

// Run the real renderer with a recording context, without browser globals in CI.
function engine(globals = {}) {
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
    ...globals,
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

function scene({reduced = false, blocked = false, saving = false} = {}) {
  const reduce = Object.assign(new EventTarget(), {matches: reduced});
  const connection = Object.assign(new EventTarget(), {saveData: saving});
  const window = new EventTarget();
  const document = Object.assign(new EventTarget(), {hidden: false, documentElement: new EventTarget()});
  const video = {
    paused: true, attempts: 0,
    play() {
      this.attempts++;
      if (blocked) return Promise.reject(new Error('Autoplay blocked'));
      this.paused = false;
      return Promise.resolve();
    },
    pause() { this.paused = true; },
  };
  const times = [];
  const callbacks = new Map();
  let id = 0, now = 0, report;
  const {api, canvas} = engine({
    window, document, navigator: {connection}, matchMedia: () => reduce, AbortController,
    performance: {now: () => now},
    requestAnimationFrame(fn) { callbacks.set(++id, fn); return id; },
    cancelAnimationFrame(key) { callbacks.delete(key); },
    IntersectionObserver: class {
      constructor(fn) { report = fn; }
      observe() {}
      disconnect() {}
    },
  });
  const stop = api.playMoonfall(Object.assign(canvas, {style: {}, dataset: {}}), video, {
    resize() {}, draw(dt) { times.push(dt); }, interval: () => 1000 / 60, point() {},
  });
  return {
    video, times, stop, callbacks, connection, reduce, document, window,
    show(isIntersecting) { report([{isIntersecting}]); },
    allow() { blocked = false; window.dispatchEvent(new Event('pointerdown')); },
    advance() {
      now += 50;
      for (const [key, callback] of [...callbacks]) {
        callbacks.delete(key);
        callback(now);
      }
    },
  };
}

test('cover starts before any observer callback and resumes only once after being hidden', () => {
  const s = scene();
  assert.equal(s.video.paused, false);
  assert.equal(s.video.muted, true);
  s.advance();
  assert.deepEqual(s.times, [0, .05]);
  s.show(true);
  assert.equal(s.callbacks.size, 1);
  s.show(false);
  assert.equal(s.video.paused, true);
  assert.equal(s.callbacks.size, 0);
  s.document.hidden = true;
  s.show(true);
  assert.equal(s.callbacks.size, 0);
  s.document.hidden = false;
  s.document.dispatchEvent(new Event('visibilitychange'));
  s.window.dispatchEvent(new Event('pageshow'));
  assert.equal(s.callbacks.size, 1);
  assert.equal(s.video.paused, false);
  s.stop();
  s.allow();
  assert.equal(s.video.paused, true);
  assert.equal(s.callbacks.size, 0);
});

test('reduced motion runs a slower cover from the first frame, including with Data Saver', () => {
  const s = scene({reduced: true, saving: true});
  s.advance();
  assert.equal(s.video.attempts, 0);
  assert.ok(s.times.at(-1) > 0 && s.times.at(-1) < .05);
  s.connection.saveData = false;
  s.connection.dispatchEvent(new Event('change'));
  assert.equal(s.video.paused, false);
  assert.equal(s.video.playbackRate, .5);
  s.reduce.matches = false;
  s.reduce.dispatchEvent(new Event('change'));
  s.advance();
  assert.equal(s.times.at(-1), .05);
  assert.equal(s.video.playbackRate, 1);
  s.stop();
});

test('blocked video does not stall the weather and can recover on user activation', async () => {
  const s = scene({blocked: true});
  await Promise.resolve();
  assert.equal(s.video.paused, true);
  s.advance();
  s.advance();
  assert.deepEqual(s.times, [0, .05, .05]);
  s.allow();
  assert.equal(s.video.paused, false);
  assert.equal(s.video.attempts, 2);
  s.stop();
});

test('Low graphics setting forces bounded canvas and reduced frame cadence on a wide screen', () => {
  const {api,canvas} = engine();
  canvas.clientWidth=1363;canvas.clientHeight=936;
  const high=api.moonfallRenderer(canvas,{});high.resize();const highPixels=canvas.width*canvas.height;
  const low=api.moonfallRenderer(canvas,{},true);low.resize();
  assert.ok(canvas.width*canvas.height < highPixels);
  assert.equal(low.interval(),1000/30);
  assert.equal(high.interval(),1000/60);
});
test('campaign quality reaches Moonfall; 4K sources only render in High',()=>{
 assert.match(readFileSync('app/page.tsx','utf8'),/<CinematicEntry quality=\{quality\}/);
 assert.match(readFileSync('app/components/CinematicEntry.tsx','utf8'),/<OpeningLivingScene[^>]*quality=\{quality\}/);
 assert.match(readFileSync('app/components/OpeningLivingScene.tsx','utf8'),/quality==='high'&&<><source src=\{HERO_4K_WEBM\}/);
});
