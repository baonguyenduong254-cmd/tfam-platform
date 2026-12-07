import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile, writeFile, mkdtemp, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {setTimeout as delay} from 'node:timers/promises';

const run = promisify(execFile);
const read = async path => JSON.parse(await readFile(path, 'utf8'));
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const {baseUrl} = await read('lib/media/config.json');
const releases = await read('../.github/vestigium-r2-manifest.json');
const patch = await read('content/vestigium/castilian-sync.json');
const ngulinh = await read('lib/ngulinh-dossiers.json');
const murad = await read('lib/murad-dossier.json');
const cutouts = await read('lib/character-cutouts.json');
const expectedNames = Object.values(patch).flatMap(item => item.artFile || []).sort();
assert.equal(expectedNames.length, 40);
assert.deepEqual([...releases.files.map(file => file.name), releases.fallback.name].sort(), expectedNames);
const pathsFile = 'lib/media/external-paths.json';
const metadataFile = 'lib/media/manifest.json';
const mappings = await read(pathsFile);
const metadata = await read(metadataFile);
const tmp = await mkdtemp(join(tmpdir(), 'tfam-vestigium-'));

async function cdnFile(key) {
  const response = await fetch(baseUrl + '/' + key + '?check=' + Date.now(), {signal:AbortSignal.timeout(20000)});
  if (!response.ok) return null;
  assert.match(response.headers.get('content-type') || '', /^image\/webp/i);
  return Buffer.from(await response.arrayBuffer());
}

async function sync({name, bytes, sha256}, file, {
  asset = '/vestigium/art/' + name,
  key = 'images/vestigium/full/' + name,
  requireAlpha = true,
} = {}) {
  const input = await readFile(file);
  assert.equal(input.length, bytes, name);
  assert.equal(hash(input), sha256, name);
  assert.equal(input.toString('ascii', 8, 12), 'WEBP', name);
  if (requireAlpha) {
    assert.equal(input.toString('ascii', 12, 16), 'VP8X', name);
    assert.ok(input[20] & 0x10, name + ' missing alpha');
  }
  for (let attempt = 1; attempt <= 4; attempt++) {
    try {
      let current = await cdnFile(key);
      if (!current || hash(current) !== sha256) {
        await run('node_modules/.bin/wrangler', ['r2', 'object', 'put', 'tfam-assets/' + key, '--remote', '--file', file, '--content-type', 'image/webp']);
        current = await cdnFile(key);
      }
      assert.ok(current && hash(current) === sha256, name + ' public checksum mismatch');
      mappings[asset] = key;
      metadata.assets[asset] = {key, bytes, sha256};
      console.log('Verified ' + key);
      return;
    } catch (error) {
      if (attempt === 4) throw new Error('Unable to verify ' + name, {cause:error});
      await delay(attempt * 1500);
    }
  }
}

try {
  const pending = [...releases.files];
  const results = await Promise.allSettled(Array.from({length:4}, async () => {
    while (pending.length) {
      const file = pending.shift();
      await sync(file, '../.vestigium-r2-upload/.github/vestigium-r2/' + file.name);
    }
  }));
  const failed = results.filter(result => result.status === 'rejected');
  if (failed.length) throw new AggregateError(failed.map(result => result.reason), 'Vestigium R2 upload incomplete');
  const fallback = await cdnFile(releases.fallback.key);
  if (fallback && fallback.toString('ascii', 8, 16) === 'WEBPVP8X' && (fallback[20] & 0x10)) {
    const file = join(tmp, releases.fallback.name);
    await writeFile(file, fallback);
    await sync({name:releases.fallback.name,bytes:fallback.length,sha256:hash(fallback)}, file);
    console.log('Reused existing transparent Stormroar artwork');
  } else {
    assert.ok(fallback, 'Existing Stormroar exhibit image is unavailable');
    const asset = '/vestigium/art/' + releases.fallback.name;
    mappings[asset] = releases.fallback.key;
    metadata.assets[asset] = {key:releases.fallback.key,bytes:fallback.length,sha256:hash(fallback)};
    console.log('Stormroar keeps its verified existing artwork.');
  }
  // The new profiles must never go live with unmapped or unverified media.
  await Promise.all([...Object.values(ngulinh),murad].map(async character => {
    const {full, thumbnail} = cutouts[character.id];
    for (const [asset, requireAlpha] of [
      [character.portrait_asset, false], [character.portrait_thumbnail, false],
      [full, true], [thumbnail, true],
    ]) {
      assert.match(asset, /^\/portraits\/(?:ngulinh|murad)-v1\/[a-z-]+\.webp$/);
      const file = 'public' + asset;
      const input = await readFile(file);
      const name = asset.split('/').at(-1);
      await sync({name, bytes: input.length, sha256: hash(input)}, file, {
        asset, key: 'images' + asset, requireAlpha,
      });
    }
  }));
  await writeFile(pathsFile, JSON.stringify(mappings, null, 2) + '\n');
  await writeFile(metadataFile, JSON.stringify(metadata, null, 2) + '\n');
  console.log('Verified exhibit CDN mapping count: ' + expectedNames.filter(name => mappings['/vestigium/art/' + name]).length);
} finally {
  await rm(tmp, {recursive:true,force:true});
}
