import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read=p=>fs.readFileSync(p,'utf8');
test('reader renders only the chapter response matching its selected id and discards stale responses',()=>{
 const s=read('app/components/StoryLibrary.tsx');
 assert.match(s,/const chapter=loadedChapter\?\.id===id\?loadedChapter:null/);
 assert.match(s,/!controller\.signal\.aborted&&x\.chapter\?\.id===id/);
 assert.match(s,/if\(next!==id\)\{setLoading\(true\);setChapter\(null\)/);
});
test('timeline sends users to the atlas rather than faction overview',()=>{
 assert.match(read('app/timeline/TimelineClient.tsx'),/href=\{\`\/#atlas\//);
});
test('full artifact details are opt-in for each selected dossier, independent of rarity',()=>{
 const s=read('app/components/VestigiumCollection.tsx');
 assert.match(s,/revealedDossier!==selected\.id\?</);
 assert.match(s,/setRevealedDossier\(null\)/);
 assert.match(s,/Reveal full dossier/);
 assert.doesNotMatch(s,/UNSEAL THE RECORD/);
});
test('military compare is a viewport-bounded native dialog and dossiers open with one action',()=>{
 const s=read('app/components/MilitaryRoster.tsx');
 assert.match(s,/<dialog\s+ref=\{compareDialog\}/);
 assert.match(s,/selectSpotlight\(u, false\);openDossier\(u\)/);
 assert.match(read('app/military.css'),/max-height:calc\(100dvh - 48px\)/);
});
test('guided tour is manual on entry; subscription preview does not advertise live payment',()=>{
 assert.match(read('app/components/MonumentShowcase.tsx'),/\[autoPlay, setAutoPlay\] = useState\(false\)/);
 assert.match(read('app/subscribe/SubscribeClient.tsx'),/catalog\.paymentsEnabled\?"Founding rate":"Coming soon"/);
});
