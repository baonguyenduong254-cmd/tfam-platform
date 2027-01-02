import test from 'node:test';
import assert from 'node:assert/strict';
import {chapterMentions,normalizeEntityName} from '../lib/entity-mentions.ts';
const data=[
 {id:'isabella',recordType:'character',name_en:'Isabella Testarossa de Aragón'},
 {id:'edward',recordType:'character',name_en:'Edward Spencer'},
 {id:'juliet',recordType:'character',name_en:'Juliet Spencer'},
 {id:'raine',recordType:'character',name_en:'Rainé'},
 {id:'empire',recordType:'faction',name_en:'Castilian Empire'}
];
test('detect unique given names and accent-insensitive full names in mention order',()=>{
 assert.deepEqual(chapterMentions(data,'Rainé arrived. EDWARD called Isabella, then Juliet. The Castilian Empire.').map(x=>x.id),['raine','edward','isabella','juliet','empire']);
});
test('does not match arbitrary substrings, shared surnames or ambiguous given names',()=>{
 assert.equal(chapterMentions(data,'Edwardian Spencer Rainess Castilian').length,0);
 assert.equal(chapterMentions([...data,{id:'other',recordType:'character',name_en:'Edward Wellington'}],'Edward arrived').length,0);
 assert.equal(chapterMentions(data,'Edward Spencer')[0].id,'edward');
 assert.equal(normalizeEntityName('Rainé—Aragón'),'raine aragon');
});
