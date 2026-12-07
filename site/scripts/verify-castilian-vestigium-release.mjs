import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {setTimeout as delay} from 'node:timers/promises';

const run = promisify(execFile);
const worker = 'https://through-frost-and-myth.tfamatlas.workers.dev';
const dossier = JSON.parse(await readFile('lib/castilian-dossiers-sync.json','utf8'));
const ngulinh = JSON.parse(await readFile('lib/ngulinh-dossiers.json','utf8'));
const ratings = JSON.parse(await readFile('lib/castilian-canon-ratings.json','utf8'));
const spectralExhibits = JSON.parse(await readFile('lib/ngulinh-exhibits.json','utf8'));
const murad = JSON.parse(await readFile('lib/murad-dossier.json','utf8'));
const muradExhibit = JSON.parse(await readFile('lib/murad-exhibit.json','utf8'));
const guard = Object.values(ngulinh);
const wraithIds = guard.map(({id}) => "'" + id + "'").join(',');
const seats = guard.map(({guard_number}) => guard_number).join(',');
const expected = new Set(Object.keys(dossier));
const ids = [...expected].map(id => "'" + id.replaceAll("'", "''") + "'").join(',');
const sql = [
  "SELECT COUNT(*) AS accounts FROM reader_accounts",
  "SELECT revision, json_extract(body,'$.castilianDossierRevision') AS dossier_revision, (SELECT COUNT(*) FROM json_each(body,'$.characters') WHERE json_extract(value,'$.id') IN (" + ids + ") AND json_array_length(value,'$.vestigiumIds') > 0 AND json_array_length(value,'$.specialBonds') > 0) AS dossiers FROM content WHERE id='atlas'",
  "SELECT (SELECT COUNT(*) FROM json_each(body,'$.characters') WHERE json_extract(value,'$.id') IN (" + wraithIds + ")) AS wraiths, (SELECT COUNT(*) FROM json_each(body,'$.characters') WHERE json_extract(value,'$.id') NOT IN (" + wraithIds + ") AND CAST(json_extract(value,'$.guard_number') AS INTEGER) IN (" + seats + ")) AS conflicts, (SELECT COUNT(*) FROM json_each(body,'$.characters') WHERE json_extract(value,'$.id') IN (" + wraithIds + ") AND json_type(value,'$.rating_axes')='object' AND json_array_length(value,'$.vestigiumIds')=1 AND json_array_length(value,'$.specialBonds')>=5) AS evaluated FROM content WHERE id='atlas'",
  "SELECT (SELECT COUNT(*) FROM json_each(body,'$.characters') WHERE json_extract(value,'$.id')='murad_al_fassi' AND json_extract(value,'$.guard_number')=14 AND json_extract(value,'$.rating_axes.tactics')=92 AND json_extract(value,'$.vestigiumIds[0]')='armament-filo-del-samum' AND json_array_length(value,'$.specialBonds')=3) AS murad, (SELECT COUNT(*) FROM json_each(body,'$.characters') WHERE json_extract(value,'$.id')!='murad_al_fassi' AND CAST(json_extract(value,'$.guard_number') AS INTEGER)=14) AS conflicts FROM content WHERE id='atlas'",
].join(';');
async function verify() {
  for (const path of ['/', '/vestigium', '/api/content']) {
    const response = await fetch(worker + path, {signal:AbortSignal.timeout(30000)});
    assert.equal(response.status,200,path);
    if(path !== '/api/content') {await response.body?.cancel(); continue;}
    const {data} = await response.json();
    assert.ok(data.castilianDossierRevision >= 11);
    const row = data.characters.find(character=>character.id===murad.id);
    assert.ok(row,murad.id);
    for (const field of ['guard_number','portrait_asset','portrait_thumbnail','lore_en','skills_en','vestigiumIds','specialBonds']) {
      assert.deepEqual(row[field],murad[field],murad.id + ' ' + field);
    }
    assert.deepEqual(row.rating_axes,ratings[murad.id].scores);
    for (const bond of row.specialBonds) assert.ok(data.characters.some(character=>character.id===bond.id),bond.id);
    const present = data.characters.filter(character=>expected.has(character.id) && character.vestigiumIds?.length && character.specialBonds?.length);
    assert.equal(present.length,expected.size);
    for (const wraith of guard) {
      const character = data.characters.find(row => row.id === wraith.id);
      assert.ok(character, wraith.id);
      for (const field of ['guard_number','portrait_asset','portrait_thumbnail','lore_en','skills_en','vestigiumIds','specialBonds']) {
        assert.deepEqual(character[field], wraith[field], wraith.id + ' ' + field);
      }
      assert.deepEqual(character.rating_axes,ratings[wraith.id].scores,wraith.id + ' rating_axes');
      const profile = await fetch(worker + '/characters/' + wraith.id, {signal:AbortSignal.timeout(20000)});
      assert.equal(profile.status,200,wraith.id);
      await profile.body?.cancel();
    }
  }
  const response = await fetch(worker + '/vestigium/phenomenon.json', {signal:AbortSignal.timeout(20000)});
  assert.equal(response.status,200);
  const exhibits = await response.json();
  for (const expected of spectralExhibits) {
    assert.ok(exhibits.some(record=>record.id===expected.id&&record.boundCharacterId===expected.boundCharacterId),expected.id);
  }
  const armaments = await fetch(worker + '/vestigium/armament.json', {signal:AbortSignal.timeout(20000)});
  assert.equal(armaments.status,200);
  assert.ok((await armaments.json()).some(record=>record.id===muradExhibit.id&&record.boundCharacterId===murad.id));
  const profile = await fetch(worker + '/characters/' + murad.id, {signal:AbortSignal.timeout(20000)});
  assert.equal(profile.status,200,murad.id);
  await profile.body?.cancel();
}
const after = process.argv.includes('--after');
const baseline = process.env.RUNNER_TEMP + '/tfam-castilian-d1-before.json';
if (after) {
  for(let attempt=1;;attempt++) {
    try { await verify(); break; }
    catch(error) {if(attempt===8) throw error; await delay(attempt*2000);}
  }
}
const {stdout} = await run('node_modules/.bin/wrangler', ['d1','execute','tfam-content','--remote','--config','dist/server/wrangler.cloudflare.json','--json','--command',sql]);
const results = JSON.parse(stdout);
assert.equal(results.length,4);
for (const result of results) assert.equal(result.success,true);
const account = results[0].results[0];
const atlas = results[1].results[0];
const wraiths = results[2].results[0];
const catorce = results[3].results[0];
assert.ok(Number.isInteger(account.accounts));
assert.ok(atlas,'Missing production Atlas row');
assert.equal(wraiths.conflicts,0,'A Ngũ Linh seat is already assigned to another character');
assert.equal(catorce.conflicts,0,'Seat 14 is assigned to someone other than Murad');
if (after) {
  assert.ok(atlas.dossier_revision >= 11);
  assert.equal(catorce.murad,1);
  assert.equal(wraiths.wraiths,guard.length);
  assert.equal(wraiths.evaluated,guard.length);
  assert.equal(atlas.dossiers,expected.size);
  const before = JSON.parse(await readFile(baseline,'utf8'));
  assert.ok(atlas.revision >= before.atlas.revision);
  console.log('Reader account count before and after: ' + before.accounts + ' → ' + account.accounts);
} else {
  await writeFile(baseline,JSON.stringify({atlas,accounts:account.accounts}));
}
console.log(JSON.stringify({stage:after?'after':'before',accounts:account.accounts,atlas,wraiths,catorce}));
