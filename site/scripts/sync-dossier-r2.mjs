import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { setTimeout as delay } from 'node:timers/promises';

const run = promisify(execFile);
import { basename } from 'node:path';

const prefixes = [
  'portraits/castilian-dossiers-v1',
  'wardrobe/mendoza-v1',
  'wardrobe/mendoza-v2',
  'wardrobe/teressa-v1',
  'wardrobe/castilian-battle-v1',
];
const config = JSON.parse(readFileSync('lib/media/config.json', 'utf8'));
const manifest = 'lib/media/external-paths.json';
const mappings = JSON.parse(readFileSync(manifest, 'utf8'));
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const files = prefixes.flatMap(prefix =>
  readdirSync('public/' + prefix).filter(name => name.endsWith('.webp')).map(name => prefix + '/' + basename(name)),
);

async function matches(key, expected) {
  try {
    const response = await fetch(config.baseUrl + '/' + key + '?sha=' + expected.slice(0, 12) + '&check=' + Date.now(), { signal: AbortSignal.timeout(12000) });
    return response.ok && hash(Buffer.from(await response.arrayBuffer())) === expected;
  } catch {
    return false;
  }
}

async function sync(file) {
  const path = 'public/' + file;
  const expected = hash(readFileSync(path));
  const alreadyPublished = await matches(file, expected);
  if (!alreadyPublished) {
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        await run('node_modules/.bin/wrangler', [
          'r2', 'object', 'put', 'tfam-assets/' + file,
          '--remote', '--file', path, '--content-type', 'image/webp',
        ]);
        for (let probe = 0; probe < 4; probe++) {
          if (await matches(file, expected)) {
            mappings['/' + file] = file;
            return;
          }
          await delay(1000 * (probe + 1));
        }
        throw new Error('Public checksum did not match after upload');
      } catch (error) {
        if (attempt === 3) throw new Error('R2 sync failed for ' + file, { cause: error });
        await delay(1500 * attempt);
      }
    }
  }
  mappings['/' + file] = file;
}

// Establish that the deployment credential can upload before processing the batch.
const first = files.find(file => file.endsWith('/lokoh-full-v1.webp'));
if (!first) throw new Error('Missing Lokoh stage artwork');
await sync(first);
const pending = files.filter(file => file !== first);
const failures = [];
await Promise.all(Array.from({ length: 4 }, async () => {
  while (pending.length) {
    const file = pending.shift();
    try { await sync(file); } catch (error) { failures.push(error); }
  }
}));
if (failures.length) throw new AggregateError(failures, 'R2 migration incomplete');
writeFileSync(manifest, JSON.stringify(mappings, null, 2) + '\n');
console.log('Verified and mapped ' + files.length + ' dossier assets on R2.');
