import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {runInThisContext} from 'node:vm';
import ts from 'typescript';

const cache = new Map();
function load(file) {
  if (file.endsWith('.json')) return JSON.parse(readFileSync(file, 'utf8'));
  if (!cache.has(file)) {
    const module = {exports: {}};
    cache.set(file, module);
    const {outputText} = ts.transpileModule(readFileSync(file, 'utf8'), {
      compilerOptions: {module: ts.ModuleKind.CommonJS, esModuleInterop: true, target: ts.ScriptTarget.ES2022},
    });
    runInThisContext('(function(require,module,exports){' + outputText + '\n})', {filename:file})(
      id => load(resolve(dirname(file), id.endsWith('.json') ? id : id + '.ts')), module, module.exports,
    );
  }
  return cache.get(file).exports;
}

const base = name => load(resolve('lib', name));
const {upgradeCastilianDossiers} = base('castilian-dossier-upgrade.ts');
const {presentCharacter, canRevealExhibit} = base('revelation.ts');
const {dossierBonds, dossierExhibits, isPublicDossierBond} = base('castilian-dossiers-sync.ts');
const {characterRating, gradeForScore} = base('character-rating.ts');
const {canonicalCharacterRole} = base('canonical-characters.ts');
const {characterArtwork, characterCutout} = base('character-artwork.ts');
const {castilianGuardRegister} = base('castilian-guard-register.ts');
const wraiths = Object.values(base('ngulinh-dossiers.json'));

test('v11 from revision 8 appends the five wraiths and Murad without rewriting existing D1 content', () => {
  const data = {castilianDossierRevision: 8, characters: [{id: 'existing', lore_en: 'author edit'}], custom: {keep: true}};
  const upgraded = upgradeCastilianDossiers(data);
  assert.equal(upgraded.castilianDossierRevision, 11);
  assert.deepEqual(upgraded.custom, data.custom);
  assert.equal(upgraded.characters[0], data.characters[0]);
  assert.deepEqual(upgraded.characters.slice(1).map(c => c.guard_number), [15, 16, 17, 19, 20, 14]);
  assert.equal(upgradeCastilianDossiers(upgraded), upgraded);
  assert.equal(data.characters.length, 1);
  const imported = {...wraiths[0], lore_en: 'newer author edit'};
  const withImport = upgradeCastilianDossiers({...data, castilianDossierRevision: 9, characters: [imported]});
  assert.equal(withImport.characters[0].lore_en, imported.lore_en);
  assert.equal(withImport.characters[0].portrait_asset, imported.portrait_asset);
  assert.equal(withImport.characters.length, 6);
  assert.throws(() => upgradeCastilianDossiers({...data, characters: [{id:'different',guard_number:15}]}), /Occupied Royal Guard seat/);
});

test('profiles separate public teasers and Arc VII lore, portrait and transparent hero', () => {
  for (const row of wraiths) {
    assert.equal(castilianGuardRegister.get(row.id).number, row.guard_number);
    assert.equal(canonicalCharacterRole(row), 'Royal Guard · ' + row.guard_title);
    const guest = presentCharacter(row, new Set());
    assert.equal(guest.presentation_visible, true);
    assert.equal(guest.lore_en, row.public_lore_en);
    assert.deepEqual(guest.skills_en, [row.skills_en[0].split('. ')[0]]);
    assert.ok(guest.specialBonds.length >= 4);
    assert.ok(guest.specialBonds.every(bond => !bond.revealArc && !bond.arc7 && isPublicDossierBond(row.id, bond, new Set())));
    const unlocked = presentCharacter(row, new Set(['arc-7']));
    assert.equal(unlocked.lore_en, row.lore_en);
    assert.deepEqual(unlocked.skills_en, row.skills_en);
    assert.equal(characterArtwork(row), row.portrait_asset);
    assert.equal(characterArtwork(row, true), row.portrait_thumbnail);
    for (const path of [row.portrait_asset, row.portrait_thumbnail, characterCutout(row, false, true), characterCutout(row, true, true)]) {
      assert.ok(path && existsSync('public' + path), path);
    }
  }
});

test('spec scores use the shared site grades and one reciprocal exhibit per Ringwraith', () => {
  const expected = {
    la_llorona: ['S+',94,'Weeping Sovereign Wraith',88,97,85,68,96,96],
    la_sayona: ['S+',92,'Vengeful Executioner',94,95,84,62,93,94],
    la_lechuza: ['S',90,'Nocturnal Sky Stalker',89,93,92,60,88,91],
    la_dama_blanca: ['S+',93,'Sepulchral Warden',92,94,91,90,94,96],
    la_mortaja: ['EX',95,'Shrouded Matriarch',78,98,88,92,97,99],
  };
  const records = base('ngulinh-exhibits.json');
  const {characters} = upgradeCastilianDossiers({characters:wraiths,castilianDossierRevision:9});
  for (const row of characters) {
    if (!expected[row.id]) continue;
    const rating=characterRating(row), [item] = dossierExhibits(row);
    assert.deepEqual([rating.overallGrade,rating.overallScore,rating.archetype,...Object.values(rating.scores)],expected[row.id]);
    assert.deepEqual(Object.fromEntries(Object.entries(rating.scores).map(([key,score])=>[key,gradeForScore(score)])),rating.grades);
    assert.deepEqual(row.vestigiumIds,[item.id]);
    const record=records.find(record=>record.id===item.id);
    assert.equal(record.boundCharacterId,row.id);
    assert.equal(record.royal_guard.number,row.guard_number);
    assert.equal(item.href,'/vestigium#vestigium/'+record.category+'/'+record.id);
    assert.ok(canRevealExhibit(record.id,new Set()));
    assert.equal(new Set(row.specialBonds.map(b=>b.id)).size,row.specialBonds.length);
  }
});

test('v11 adds Catorce between Trece and Quince, with canonical scores, bonds and published artwork',()=>{
  const murad=base('murad-dossier.json');
  const castile='castilian_empire';
  const mirana={id:'mirana_mendoza',name:'Mirana',guard_number:13,faction_id:castile,lore_en:'Keep my edits'};
  const llorona={id:'la_llorona',guard_number:15,faction_id:castile};
  const {characters}=upgradeCastilianDossiers({characters:[mirana,llorona],castilianDossierRevision:10});
  assert.equal(characters[0],mirana);
  assert.equal(characters[1],llorona);
  assert.deepEqual(base('character-order.ts').orderCharacters(characters).map(row=>row.guard_number),[13,14,15]);
  const row=characters[2];
  assert.equal(row.id,murad.id);
  assert.equal(canonicalCharacterRole(row),'Royal Guard · Catorce');
  assert.equal(presentCharacter(row,new Set()).lore_en,murad.lore_en);
  const rating=characterRating(row);
  assert.deepEqual([rating.overallGrade,rating.overallScore,rating.archetype,...Object.values(rating.scores)],
    ['S',91,'Desert Vanguard Commander',89,93,92,86,88,92]);
  assert.match(rating.notes.resolve,/five siege campaigns/);
  assert.deepEqual(dossierBonds(row).map(b=>b.id),['nahla_al_fassi','samira_al_fassi','leonardo_razen']);
  assert.ok(dossierBonds(row).every(b=>isPublicDossierBond(row.id,b,new Set())));
  const [item]=dossierExhibits(row);
  assert.equal(item.href,'/vestigium#vestigium/armament/armament-filo-del-samum');
  assert.ok(canRevealExhibit(item.id,new Set()));
  assert.equal(characterArtwork(row),murad.portrait_asset);
  assert.ok(existsSync('public'+characterCutout(row,false,true)));
  assert.throws(()=>upgradeCastilianDossiers({characters:[{id:'other',guard_number:14}],castilianDossierRevision:10}),/Occupied Royal Guard seat: 14/);
});

test('kinship and the oath beyond death follow the existing Arc VII spoiler boundary',()=>{
  const row=wraiths.find(row=>row.id==='la_dama_blanca');
  const guest=dossierBonds(presentCharacter(row,new Set()));
  const revealed=dossierBonds(presentCharacter(row,new Set(['arc-7'])));
  assert.ok(guest.every(b=>b.id!=='isabella_testarossa_de_aragon'));
  assert.equal(guest.find(b=>b.id==='la_mortaja').label_en,'Covenant of the 1701 Ring');
  assert.equal(revealed.find(b=>b.id==='la_mortaja').label_en,'Sworn Sister in Death');
  assert.equal(revealed.find(b=>b.id==='isabella_testarossa_de_aragon').label_en,'Blood Kin (Forbidden True Name)');
});
