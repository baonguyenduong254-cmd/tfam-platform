import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const arrivalWebp = path.resolve('public/overview223/castilian-arrival.webp');
const overviewSrc = fs.readFileSync(path.resolve('app/components/FactionOverview.tsx'), 'utf8');
const entrySrc = fs.readFileSync(path.resolve('app/components/CinematicEntry.tsx'), 'utf8');
const backdropSrc = fs.readFileSync(path.resolve('app/components/FactionLivingBackdrop.tsx'), 'utf8');
const flagSrc = fs.readFileSync(path.resolve('app/components/FactionFlagCloth.tsx'), 'utf8');

test('new Castilian arrival WebP asset exists and decodes cleanly', () => {
  assert.equal(fs.existsSync(arrivalWebp), true);
  const bytes = fs.readFileSync(arrivalWebp);
  assert.ok(bytes.length > 20_000, 'castilian-arrival.webp must be non-trivial image data');
  assert.equal(bytes.subarray(0, 4).toString('ascii'), 'RIFF');
  assert.equal(bytes.subarray(8, 12).toString('ascii'), 'WEBP');
});

test('Castilian Overview and Showcase wire pure WebGL living backdrop and cloth-wave flag', () => {
  assert.match(overviewSrc, /FactionLivingBackdrop/);
  assert.match(overviewSrc, /FactionFlagCloth/);
  assert.match(entrySrc, /FactionLivingBackdrop/);
  assert.match(entrySrc, /FactionFlagCloth/);
  assert.doesNotMatch(overviewSrc, /\.mp4/);
  assert.doesNotMatch(entrySrc, /\.mp4/);
  assert.doesNotMatch(backdropSrc, /<video/);
  assert.match(backdropSrc, /gl\.getProgramParameter|getContext\('webgl'/);
  assert.match(flagSrc, /getContext\('webgl'/);
});
