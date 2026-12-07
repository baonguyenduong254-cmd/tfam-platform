import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { registerHooks } from 'node:module';
import test from 'node:test';

const site = new URL('../', import.meta.url);
const readJson = path => JSON.parse(readFileSync(new URL(path, site), 'utf8'));

registerHooks({
  load(url, context, nextLoad) {
    if (url.startsWith(site.href) && url.endsWith('.json')) {
      return nextLoad(url, { ...context, importAttributes: { type: 'json' } });
    }
    return nextLoad(url, context);
  },
  resolve(specifier, context, nextResolve) {
    if (context.parentURL?.endsWith('.ts') && specifier.startsWith('.')) {
      if (!/\.[^/]+$/.test(specifier)) return nextResolve(specifier + '.ts', context);
    }
    return nextResolve(specifier, context);
  },
});

test('poster and Open Graph images are registered in both media catalogs', () => {
  const paths = readJson('lib/media/external-paths.json');
  const { assets } = readJson('lib/media/manifest.json');
  const filenames = ['celestial', 'naval'].flatMap(theme =>
    [320, 480, 680].map(width => `tfam-poster-${theme}-${width}.webp`),
  );
  filenames.push('og-tfam-posters.jpg');

  for (const filename of filenames) {
    const path = '/brand/' + filename;
    assert.ok(Object.hasOwn(paths, path), `External paths missing ${path}`);
    assert.ok(Object.hasOwn(assets, path), `Manifest missing ${path}`);
    assert.equal(assets[path].key, paths[path], path);
  }
});

test('glossary highlights whole words once per entry and caps each paragraph at three', async () => {
  const { loreGlossary, segmentParagraphWithGlossary } = await import('../lib/lore-glossary.ts');
  const paragraph = 'xMadrid Madridx Madrid, MADRID; Castilian Empire (Castilian), Fes and Palermo.';
  const segments = segmentParagraphWithGlossary(paragraph, loreGlossary);

  assert.deepEqual(segments.filter(segment => segment.type === 'term').map(segment => segment.value),
    ['Madrid', 'Castilian Empire', 'Fes']);
  assert.equal(segments.map(segment => segment.value).join(''), paragraph);
});

test('glossary highlights locked entries only when supplied at their unlock arc', async () => {
  const { loreGlossary, segmentParagraphWithGlossary } = await import('../lib/lore-glossary.ts');
  const paragraph = 'Requiem, Madrid and Romeo Harkon.';
  const highlighted = unlocked => segmentParagraphWithGlossary(
    paragraph,
    loreGlossary.filter(entry => (entry.minArc ?? 0) <= unlocked),
  ).filter(segment => segment.type === 'term').map(segment => segment.value);

  assert.deepEqual(highlighted(6), ['Madrid']);
  assert.deepEqual(highlighted(7), ['Requiem', 'Madrid', 'Romeo Harkon']);
});

test('timeline milestones have an era and complete bilingual copy', async () => {
  const { timelineMilestones } = await import('../lib/timeline-data.ts');
  assert.ok(timelineMilestones.length > 0);
  for (const milestone of timelineMilestones) {
    assert.ok(['prelude', '1715', '1716'].includes(milestone.eraId), milestone.id);
    for (const field of ['titleEn', 'titleVi', 'summaryEn', 'summaryVi']) {
      assert.ok(milestone[field]?.trim(), `${milestone.id} is missing ${field}`);
    }
  }
});

test('timeline filtering respects era, unlock thresholds and spoiler visibility', async () => {
  const { timelineMilestones, filterTimelineMilestones } = await import('../lib/timeline-data.ts');
  const ids = (era, unlockedArc, showSpoilers = false) =>
    filterTimelineMilestones(timelineMilestones, era, unlockedArc, showSpoilers)
      .map(milestone => milestone.id);

  assert.deepEqual(ids('all', 0), ['winter-prelude', 'multi-front-war', 'pyrenees-north-africa']);
  assert.deepEqual(ids('1715', 1), ['multi-front-war', 'pyrenees-north-africa', 'inverness']);
  assert.deepEqual(ids('1716', 1), []);
  assert.deepEqual(ids('1716', 2), ['morocco-campaign']);
  assert.deepEqual(ids('1716', 0, true),
    ['morocco-campaign', 'palermo-treaty', 'western-caliphate', 'vestigium-requiem']);
});

test('English lore glossary summaries contain no Vietnamese diacritics', async () => {
  const { loreGlossary } = await import('../lib/lore-glossary.ts');
  const viPattern = /[ảãạăắằẳẵặấầẩẫậđẻẽẹếềểễệỉĩịỏõọốồổỗộơớờởỡợủũụưứừửữựỳỷỹỵ]|kinh đô|Bắc Kinh|Thăng Long/i;
  for (const entry of loreGlossary) {
    assert.ok(!viPattern.test(entry.summaryEn), `${entry.id} summaryEn leaks Vietnamese text: ${entry.summaryEn}`);
  }
});

test('growth and discovery entry points exist', () => {
  for (const path of [
    'app/timeline/page.tsx',
    'app/robots.ts',
    'app/sitemap.ts',
    'app/feed.xml/route.ts',
    'drizzle/0007_ratings_and_newsletter.sql',
    'app/api/engagement/my-comments/route.ts',
    'app/api/newsletter/route.ts',
  ]) {
    assert.ok(statSync(new URL(path, site), { throwIfNoEntry: false })?.isFile(), path);
  }
  for (const removed of ['app/start/page.tsx', 'app/showcase/page.tsx']) {
    assert.equal(statSync(new URL(removed, site), { throwIfNoEntry: false }), undefined, `${removed} should be removed`);
  }
});

