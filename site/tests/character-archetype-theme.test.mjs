import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {createRequire} from 'node:module';
import ts from 'typescript';

const require=createRequire(import.meta.url);
const sharp=require('../node_modules/.pnpm/node_modules/sharp');

function load(file){
 file=path.resolve(file);
 if(file.endsWith('.json'))return JSON.parse(fs.readFileSync(file,'utf8'));
 const module={exports:{}};
 const code=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,esModuleInterop:true,target:ts.ScriptTarget.ES2022}}).outputText;
 vm.runInThisContext('(function(require,module,exports){'+code+'\n})',{filename:file})(id=>load(path.resolve(path.dirname(file),id.endsWith('.json')?id:id+'.ts')),module,module.exports);
 return module.exports;
}

const {RATING_AXES,characterRating}=load('lib/character-rating.ts');
const {resolveGradeMaterial,resolveArchetypeTheme}=load('lib/character-archetype-theme.ts');

const PUBLIC_DIR=path.resolve('public');

test('every RatingGrade maps to valid metallic stops and distinct upper tier classes',()=>{
 const grades=['EX','S+','S','A+','A','B+','B','C','D'];
 const topClasses=new Set();
 for(const grade of grades){
  const mat=resolveGradeMaterial(grade);
  assert.ok(mat.from&&mat.mid&&mat.to,`${grade} missing gradient stops`);
  assert.ok(mat.ring&&mat.glow&&mat.coreTint,`${grade} missing glow/ring tokens`);
  assert.ok(mat.tierClass.startsWith('is-tier-'),`${grade} unexpected tierClass`);
  if(['EX','S+','S','A+','A'].includes(grade))topClasses.add(mat.tierClass);
 }
 assert.equal(topClasses.size,5);
});

test('every pillar axis resolves to an existing decodable WebP plate texture',async()=>{
 for(const axis of RATING_AXES){
  const fakeRating={
   scores:{martial:70,vestigium:70,tactics:70,statecraft:70,presence:70,resolve:70,[axis.key]:95},
   grades:{martial:'B',vestigium:'B',tactics:'B',statecraft:'B',presence:'B',resolve:'B',[axis.key]:'EX'},
   notes:{martial:'',vestigium:'',tactics:'',statecraft:'',presence:'',resolve:''},
   overallScore:90,
   overallGrade:'S',
   archetype:'Test Archetype',
   topAxes:[axis.key,axis.key==='martial'?'tactics':'martial'],
  };
  const theme=resolveArchetypeTheme(fakeRating,'official');
  const filePath=path.join(PUBLIC_DIR,theme.backdropPath.replace(/^\//,''));
  assert.ok(fs.existsSync(filePath),`Missing plate asset: ${filePath}`);
  const meta=await sharp(filePath).metadata();
  assert.equal(meta.format,'webp');
  assert.ok((meta.width||0)>=640&&((meta.height||0)>=180));
 }
});

test('grade-crest-frame.webp exists with RGBA transparency and decodes cleanly',async()=>{
 const framePath=path.join(PUBLIC_DIR,'art/emblems/grade-crest-frame.webp');
 assert.ok(fs.existsSync(framePath),'Missing grade-crest-frame.webp');
 const meta=await sharp(framePath).metadata();
 assert.equal(meta.format,'webp');
 assert.equal(meta.width,256);
 assert.equal(meta.height,256);
 assert.equal(meta.hasAlpha,true);
});

test('emblemKind routes crown, vestigium, guard, and official archetypes accurately',()=>{
 const crownTheme=resolveArchetypeTheme({
  scores:{martial:80,vestigium:85,tactics:90,statecraft:95,presence:98,resolve:92},
  grades:{martial:'A',vestigium:'A+',tactics:'S',statecraft:'EX',presence:'EX',resolve:'S+'},
  notes:{martial:'',vestigium:'',tactics:'',statecraft:'',presence:'',resolve:''},
  overallScore:98,
  overallGrade:'EX',
  archetype:'Sovereign Architect',
  topAxes:['presence','statecraft'],
 },'crown');
 assert.equal(crownTheme.emblemKind,'crown');

 const vestTheme=resolveArchetypeTheme({
  scores:{martial:75,vestigium:99,tactics:96,statecraft:81,presence:74,resolve:92},
  grades:{martial:'B+',vestigium:'EX',tactics:'EX',statecraft:'A',presence:'B+',resolve:'S+'},
  notes:{martial:'',vestigium:'',tactics:'',statecraft:'',presence:'',resolve:''},
  overallScore:93,
  overallGrade:'S+',
  archetype:'Astral Strategist',
  topAxes:['vestigium','tactics'],
 },'guard');
 assert.equal(vestTheme.emblemKind,'vestigium');

 const guardTheme=resolveArchetypeTheme({
  scores:{martial:90,vestigium:89,tactics:92,statecraft:79,presence:82,resolve:91},
  grades:{martial:'S',vestigium:'S',tactics:'S+',statecraft:'A',presence:'A',resolve:'S'},
  notes:{martial:'',vestigium:'',tactics:'',statecraft:'',presence:'',resolve:''},
  overallScore:90,
  overallGrade:'S',
  archetype:'Recon Commander',
  topAxes:['tactics','resolve'],
 },'guard');
 assert.equal(guardTheme.emblemKind,'guard');

 // Real character sanity check (Fredo Alvarez)
 const fredoRating=characterRating({id:'fredo',faction_id:'castilian_empire',guard_number:2});
 assert.ok(fredoRating);
 const fredoTheme=resolveArchetypeTheme(fredoRating,'guard');
 assert.equal(fredoTheme.backdropPath,'/art/archetypes/plate-tactics.webp');
});
