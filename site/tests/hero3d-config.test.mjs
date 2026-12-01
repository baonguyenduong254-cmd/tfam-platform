import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';

const cache=new Map();
function load(file){
 file=path.resolve(file);
 if(cache.has(file))return cache.get(file);
 const module={exports:{}};
 const code=ts.transpileModule(fs.readFileSync(file,'utf8'),{
  compilerOptions:{module:ts.ModuleKind.CommonJS,esModuleInterop:true,target:ts.ScriptTarget.ES2022},
 }).outputText;
 vm.runInThisContext('(function(require,module,exports){'+code+'\n})',{filename:file})(
  id=>load(path.resolve(path.dirname(file),id.endsWith('.ts')?id:id+'.ts')),
  module,
  module.exports,
 );
 cache.set(file,module.exports);
 return module.exports;
}

const {qualitySettings}=load('lib/engine/quality.ts');
const {
 HERO_CAMERA_PRESETS,
 HERO_CAMERA_PRESET_ORDER,
 ORBIT_BOUNDS,
 computeOrbitPosition,
 resolveHeroQuality,
}=load('lib/engine/hero3d-config.ts');

test('all 3 hero camera presets exist with finite coordinates and bounded FOV/radius',()=>{
 assert.deepEqual(HERO_CAMERA_PRESET_ORDER,['overlook','citadel','celestial']);
 for(const id of HERO_CAMERA_PRESET_ORDER){
  const p=HERO_CAMERA_PRESETS[id];
  assert.equal(p.id,id);
  assert.ok(p.label.length>0&&p.subtitle.length>0);
  assert.ok(Number.isFinite(p.yaw)&&Number.isFinite(p.pitch));
  assert.ok(p.pitch>=ORBIT_BOUNDS.minPitch&&p.pitch<=ORBIT_BOUNDS.maxPitch);
  assert.ok(p.radius>=ORBIT_BOUNDS.minRadius&&p.radius<=ORBIT_BOUNDS.maxRadius);
  assert.ok(p.mobileRadius>=ORBIT_BOUNDS.minRadius&&p.mobileRadius<=ORBIT_BOUNDS.maxRadius);
  assert.ok(p.fov>=30&&p.fov<=75);
  for(const coord of [...p.target,...p.mobileTarget]){
   assert.ok(Number.isFinite(coord));
  }
 }
});

test('resolveHeroQuality enforces qualitySettings caps, handles reduced motion, and scales mobile/desktop',()=>{
 const desktop=resolveHeroQuality({viewportWidth:1440,devicePixelRatio:2,hardwareConcurrency:12,reducedMotion:false});
 assert.equal(desktop.enabled,true);
 assert.equal(desktop.tier,'high');
 assert.equal(desktop.dpr,qualitySettings.high.dpr);
 assert.equal(desktop.particles,qualitySettings.high.particles);
 assert.equal(desktop.shadowMapSize,2048);

 const mobileMid=resolveHeroQuality({viewportWidth:390,devicePixelRatio:3,hardwareConcurrency:8,reducedMotion:false});
 assert.equal(mobileMid.enabled,true);
 assert.equal(mobileMid.tier,'medium');
 assert.equal(mobileMid.dpr,qualitySettings.medium.dpr);
 assert.equal(mobileMid.particles,qualitySettings.medium.particles);

 const mobileLow=resolveHeroQuality({viewportWidth:390,devicePixelRatio:2,hardwareConcurrency:2,reducedMotion:false});
 assert.equal(mobileLow.enabled,true);
 assert.equal(mobileLow.tier,'low');
 assert.equal(mobileLow.dpr,qualitySettings.low.dpr);
 assert.equal(mobileLow.particles,qualitySettings.low.particles);

 const reduced=resolveHeroQuality({viewportWidth:1440,devicePixelRatio:2,hardwareConcurrency:12,reducedMotion:true});
 assert.equal(reduced.enabled,true);
 assert.equal(reduced.motionScale,0);
 assert.equal(reduced.tier,'medium');

 const reducedOverrideHigh=resolveHeroQuality({viewportWidth:1440,devicePixelRatio:2,hardwareConcurrency:12,reducedMotion:true,override:'high'});
 assert.equal(reducedOverrideHigh.enabled,true);
 assert.equal(reducedOverrideHigh.tier,'high');
 assert.equal(reducedOverrideHigh.motionScale,1);

 for(const tier of ['low','medium','high']){
  const res=resolveHeroQuality({viewportWidth:1440,devicePixelRatio:3,override:tier});
  assert.ok(res.dpr<=1.65&&res.particles<=2200);
 }
});

test('computeOrbitPosition clamps pitch and radius cleanly across extreme inputs',()=>{
 const target=[2,3,-4];
 const cases=[
  [0,0,20,20],
  [Math.PI*2,2.5,200,ORBIT_BOUNDS.maxRadius],
  [-Math.PI/3,-2.5,2,ORBIT_BOUNDS.minRadius],
  [NaN,NaN,NaN,28],
 ];
 for(const [yaw,pitch,radius,expectedRadius] of cases){
  const [x,y,z]=computeOrbitPosition(target,yaw,pitch,radius);
  assert.ok(Number.isFinite(x)&&Number.isFinite(y)&&Number.isFinite(z));
  const dist=Math.hypot(x-target[0],y-target[1],z-target[2]);
  assert.ok(Math.abs(dist-expectedRadius)<1e-6,`dist=${dist} expected=${expectedRadius}`);
 }
});
