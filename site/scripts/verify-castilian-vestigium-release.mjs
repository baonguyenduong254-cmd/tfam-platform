import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {setTimeout as delay} from 'node:timers/promises';

const run = promisify(execFile);
const worker = 'https://through-frost-and-myth.tfamatlas.workers.dev';
const dossier = JSON.parse(await readFile('lib/castilian-dossiers-sync.json','utf8'));
const expected = new Set(Object.keys(dossier));
const ids = [...expected].map(id => "'" + id.replaceAll("'", "''") + "'").join(',');
const sql = [
  "SELECT COUNT(*) AS accounts FROM reader_accounts",
  "SELECT revision, json_extract(body,'$.castilianDossierRevision') AS dossier_revision, (SELECT COUNT(*) FROM json_each(body,'$.characters') WHERE json_extract(value,'$.id') IN (" + ids + ") AND json_array_length(value,'$.vestigiumIds') > 0 AND json_array_length(value,'$.specialBonds') > 0) AS dossiers FROM content WHERE id='atlas'",
].join(';');
async function verify() {
  for (const path of ['/', '/vestigium', '/api/content']) {
    const response = await fetch(worker + path, {signal:AbortSignal.timeout(30000)});
    assert.equal(response.status,200,path);
    if(path !== '/api/content') {await response.body?.cancel(); continue;}
    const {data} = await response.json();
    assert.equal(data.castilianDossierRevision,8);
    const present = data.characters.filter(character=>expected.has(character.id) && character.vestigiumIds?.length && character.specialBonds?.length);
    assert.equal(present.length,expected.size);
  }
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
assert.equal(results.length,2);
for (const result of results) assert.equal(result.success,true);
const account = results[0].results[0];
const atlas = results[1].results[0];
assert.ok(Number.isInteger(account.accounts));
assert.ok(atlas,'Missing production Atlas row');
if (after) {
  assert.ok(atlas.dossier_revision >= 8);
  assert.equal(atlas.dossiers,expected.size);
  const before = JSON.parse(await readFile(baseline,'utf8'));
  assert.ok(atlas.revision >= before.atlas.revision);
  console.log('Reader account count before and after: ' + before.accounts + ' → ' + account.accounts);
} else {
  await writeFile(baseline,JSON.stringify({atlas,accounts:account.accounts}));
}
console.log(JSON.stringify({stage:after?'after':'before',accounts:account.accounts,atlas}));
