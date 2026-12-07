import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';

function load(file) {
  file = path.resolve(file);
  if (file.endsWith('.json')) return JSON.parse(fs.readFileSync(file, 'utf8'));
  const module = { exports: {} };
  const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true, target:ts.ScriptTarget.ES2022 },
  }).outputText;
  vm.runInThisContext('(function(require,module,exports){' + code + '\n})', { filename: file })(
    (id) => load(path.resolve(path.dirname(file), id.endsWith('.json') ? id : id + '.ts')),
    module,
    module.exports,
  );
  return module.exports;
}

const { characterHref } = load('lib/character-slug.ts');
const overviewSrc = fs.readFileSync(path.resolve('app/components/FactionOverview.tsx'), 'utf8');
const pageSrc = fs.readFileSync(path.resolve('app/page.tsx'), 'utf8');
const cssSrc = fs.readFileSync(path.resolve('app/overview-empire.css'), 'utf8');

test('overview slide helper functions and 6-slide presentation structure are wired', () => {
  assert.match(overviewSrc, /SCREEN_LABELS\s*=\s*\['Empire',\s*'Doctrine',\s*'Court',\s*'Landmarks',\s*'Forces',\s*'Realms'\]/);
  assert.match(overviewSrc, /export function clampScreen\(index:number\)/);
  assert.match(overviewSrc, /export function overviewWheelStep\(/);
  assert.doesNotMatch(overviewSrc, /overview-deck-topbar/);
  assert.doesNotMatch(overviewSrc, /overview-deck-hud/);
  assert.match(overviewSrc, /screen-chapter-rail/);
  assert.match(overviewSrc, /screen-filter-grade/);
  assert.match(overviewSrc, /screen-film-grain/);
  assert.match(overviewSrc, /char-name-gradient/);
  assert.match(cssSrc, /height:\s*100dvh/);
  assert.match(cssSrc, /\.screen-filter-grade/);
});

test('overview navigation links resolve canonical character slugs and clean hash destinations', () => {
  assert.equal(characterHref('england_ruins_representative'), '/characters/timothy_beaumont');
  assert.equal(characterHref('murad_al_fassi'), '/characters/murad_al_fassi');
  assert.match(pageSrc, /characterHref\(a\.id\)/);
  assert.match(pageSrc, /if\(!hash\)/);
  assert.match(pageSrc, /previousFaction=\{previousFaction!==undefined\?data\.factions\[previousFaction\]:undefined\}/);
});
