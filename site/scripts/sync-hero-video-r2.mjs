import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { promisify } from 'node:util';

const run = promisify(execFile);

const config = JSON.parse(readFileSync('lib/media/config.json', 'utf8'));
const baseUrl = String(config.baseUrl || '').replace(/\/+$/, '');
const RELEASE_BASE =
  'https://github.com/baonguyenduong254-cmd/tfam-platform/releases/download/media-hero-moonfall-v1';

const ASSETS = [
  {
    name: 'tfam-hero-poster-4k.webp',
    contentType: 'image/webp',
    bytes: 788806,
    sha256: '0964edd2c74b14c222e155a31c804dfae03afa22c2ce79131e590c7e2f71dd2b',
  },
  {
    name: 'tfam-hero-1080p.webm',
    contentType: 'video/webm',
    bytes: 2151253,
    sha256: '691f5d891185f720dbf1d6b587658cbbf3ab645be6a2923f200d417a77a3345e',
  },
  {
    name: 'tfam-hero-4k.webm',
    contentType: 'video/webm',
    bytes: 5750255,
    sha256: '09f83705b4888e079cfa9ee7ffcc90e82f859053120754429323d20acda261d5',
  },
  {
    name: 'tfam-hero-1080p.mp4',
    contentType: 'video/mp4',
    bytes: 7803810,
    sha256: 'd6d9aced34f392f8a465a9158be535c5bde90bfb44a5c359a5094567242d621c',
  },
  {
    name: 'tfam-hero-4k.mp4',
    contentType: 'video/mp4',
    bytes: 19117351,
    sha256: '06ce638109fe623159e5f62ca05366d7408973a18133dedb960fbf941236d9c2',
  },
];

function sha256Hex(buffer) {
  return createHash('sha256').update(buffer).digest('hex');
}

async function isAlreadyLive(key, expectedBytes) {
  try {
    const res = await fetch(`${baseUrl}/${key}?probe=${Date.now()}`, {
      method: 'HEAD',
      signal: AbortSignal.timeout(12000),
    });
    if (!res.ok) return false;
    const len = Number(res.headers.get('content-length') || 0);
    return len === expectedBytes;
  } catch {
    return false;
  }
}

async function syncAsset(asset) {
  const key = `video/backgrounds/${asset.name}`;
  if (await isAlreadyLive(key, asset.bytes)) {
    console.log(`[skip] ${key} already live on R2 (${asset.bytes} bytes)`);
    return;
  }

  const downloadUrl = `${RELEASE_BASE}/${asset.name}`;
  console.log(`[download] ${downloadUrl}`);
  const res = await fetch(downloadUrl, { signal: AbortSignal.timeout(120000) });
  if (!res.ok) {
    throw new Error(`Failed to fetch ${downloadUrl}: HTTP ${res.status}`);
  }
  const buffer = Buffer.from(await res.arrayBuffer());
  if (buffer.byteLength !== asset.bytes) {
    throw new Error(`Size mismatch for ${asset.name}: ${buffer.byteLength} !== ${asset.bytes}`);
  }
  const actualHash = sha256Hex(buffer);
  if (actualHash !== asset.sha256) {
    throw new Error(`SHA-256 mismatch for ${asset.name}: ${actualHash} !== ${asset.sha256}`);
  }

  const tmpPath = path.join(os.tmpdir(), asset.name);
  writeFileSync(tmpPath, buffer);
  try {
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        await run('node_modules/.bin/wrangler', [
          'r2',
          'object',
          'put',
          `tfam-assets/${key}`,
          '--remote',
          '--file',
          tmpPath,
          '--content-type',
          asset.contentType,
          '--cache-control',
          'public, max-age=31536000, immutable',
        ]);
        for (let probe = 0; probe < 4; probe++) {
          if (await isAlreadyLive(key, asset.bytes)) {
            console.log(`[uploaded] ${key} (${asset.bytes} bytes)`);
            return;
          }
          await delay(1000 * (probe + 1));
        }
        throw new Error(`Public R2 HEAD verification failed after upload for ${key}`);
      } catch (err) {
        if (attempt === 3) {
          throw new Error(`R2 upload failed for ${key}`, { cause: err });
        }
        await delay(1500 * attempt);
      }
    }
  } finally {
    rmSync(tmpPath, { force: true });
  }
}

for (const asset of ASSETS) {
  await syncAsset(asset);
}
console.log(`Verified ${ASSETS.length} hero backdrop media assets on R2.`);
