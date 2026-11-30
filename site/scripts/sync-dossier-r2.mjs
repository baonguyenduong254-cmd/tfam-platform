import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { basename } from 'node:path';

const prefixes = [
  'portraits/castilian-dossiers-v1',
  'wardrobe/mendoza-v1',
  'wardrobe/mendoza-v2',
  'wardrobe/teressa-v1',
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
    const response = await fetch(config.baseUrl + '/' + key, { signal: AbortSignal.timeout(12000) });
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
    const upload = spawnSync('npx', [
      'wrangler', 'r2', 'object', 'put', 'tfam-assets/' + file,
      '--remote', '--file', path, '--content-type', 'image/webp',
    ], { stdio: 'inherit' });
    if (upload.status !== 0) throw new Error('R2 upload failed for ' + file);
    if (!(await matches(file, expected))) throw new Error('R2 checksum verification failed for ' + file);
  }
  mappings['/' + file] = file;
}

// Establish that the deployment credential can upload before processing the batch.
const first = files.find(file => file.endsWith('/lokoh-full-v1.webp'));
if (!first) throw new Error('Missing Lokoh stage artwork');
await sync(first);
const pending = files.filter(file => file !== first);
await Promise.all(Array.from({ length: 6 }, async () => {
  while (pending.length) await sync(pending.shift());
}));
writeFileSync(manifest, JSON.stringify(mappings, null, 2) + '\n');
console.log('Verified and mapped ' + files.length + ' dossier assets on R2.');
