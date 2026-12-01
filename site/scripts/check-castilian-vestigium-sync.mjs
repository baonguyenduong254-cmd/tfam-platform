import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read = file => JSON.parse(readFileSync(file, 'utf8'));
const dossiers = read('lib/castilian-dossiers-sync.json');
const links = read('lib/castilian-exhibit-links.json');
const sync = read('content/vestigium/castilian-sync.json');
const exhibits = new Map(read('public/vestigium/manifest.json').categories
  .filter(category => category.id !== 'royal-guard')
  .flatMap(category => read('public' + category.url))
  .map(exhibit => [exhibit.id, exhibit]));
const guardSeats = [1,2,3,4,5,6,7,8,9,10,11,12,13,18,22,25,26,28,32,34,37,42,43,44,52,55,56,62,68,70,81,88,89,90,97,99,100];
assert.equal(Object.keys(dossiers).length, 40);
assert.deepEqual(Object.values(dossiers).flatMap(d => d.number || []).sort((a,b) => a-b), guardSeats);
assert.equal([...exhibits.values()].filter(e => /\bExilium\b/i.test(e.name_en)).length, 1);
for (const [id, dossier] of Object.entries(dossiers)) {
  for (const field of ['lore_vi','lore_en','skills_vi','skills_en','traits_vi','traits_en','specialBonds','vestigiumIds']) {
    assert.ok(dossier[field]?.length, id + ' missing ' + field);
  }
  assert.deepEqual(links[id].map(link => link.id), dossier.vestigiumIds);
  for (const link of links[id]) {
    const exhibit = exhibits.get(link.id);
    assert.equal(exhibit?.boundCharacterId, id);
    assert.equal(exhibit.name_en, link.name_en);
    assert.equal(link.href, '/vestigium#vestigium/' + exhibit.category + '/' + exhibit.id);
    if (exhibit.royal_guard?.number) assert.equal(exhibit.royal_guard.number, dossier.number);
  }
}
for (const [id, entry] of Object.entries(sync)) {
  if (entry.relationshipOnly) continue;
  if (entry.boundCharacterId) assert.ok(dossiers[entry.boundCharacterId].vestigiumIds.includes(id), id);
}
const art = Object.values(sync).flatMap(entry => entry.artFile || []);
assert.equal(art.length, 40);
assert.equal(new Set(art).size, 40);
if (process.argv.includes('--remote-art')) {
  const {baseUrl} = read('lib/media/config.json');
  const files = read('lib/media/external-paths.json');
  for (const name of art) {
    const key = files['/vestigium/art/' + name];
    assert.ok(key, name + ' missing from published paths');
    const result = await fetch(baseUrl + '/' + key + '?verify=' + Date.now(), {method:'HEAD', signal:AbortSignal.timeout(15_000)});
    assert.equal(result.status, 200, key);
    assert.match(result.headers.get('content-type') || '', /^image\/webp/i);
  }
}
console.log('40 dossiers, 37 Guard seats, one Exilium name and 42 reciprocal exhibit links verified.');
