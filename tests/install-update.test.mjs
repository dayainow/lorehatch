import test from 'node:test';
import assert from 'node:assert/strict';

let fixtureId=0;
async function fixture(t,{installing=false,firstInstall=false}={}){
 const page=new EventTarget(),workers=new EventTarget(),registration=new EventTarget(),update=new EventTarget();
 const messages=[];let offers=0,reloads=0;
 update.postMessage=message=>messages.push(message);
 registration.installing=installing?update:null;registration.waiting=installing?null:update;
 workers.controller=firstInstall?null:{};workers.register=async()=>registration;
 page.addEventListener('lorehatch-update-ready',()=>offers++);
 for(const [key,value] of Object.entries({window:page,navigator:{serviceWorker:workers},location:{reload:()=>reloads++}})){
  const original=Object.getOwnPropertyDescriptor(globalThis,key);
  Object.defineProperty(globalThis,key,{configurable:true,value});
  t.after(()=>original?Object.defineProperty(globalThis,key,original):delete globalThis[key]);
 }
 const {registerApp,applyUpdate}=await import(`../app/install.mjs?fixture=${++fixtureId}`);
 await registerApp();
 return {
  update,messages,applyUpdate,registration,
  offers:()=>offers,reloads:()=>reloads,
  finishInstalling(){registration.installing=null;registration.waiting=update;update.dispatchEvent(new Event('statechange'));},
  claim(controller=update){
   registration.waiting=null;workers.controller=controller;
   update.dispatchEvent(new Event('statechange'));
   workers.dispatchEvent(new Event('controllerchange'));
  }
 };
}
test('an update already installing is offered and only reloads once after explicit activation',async t=>{
 const f=await fixture(t,{installing:true});
 assert.equal(f.offers(),0);
 f.finishInstalling();assert.equal(f.offers(),1);
 f.applyUpdate();f.applyUpdate();
 assert.deepEqual(f.messages,[{type:'SKIP_WAITING'}]);assert.equal(f.reloads(),0);
 f.claim();f.claim();assert.equal(f.reloads(),1);
});
for(const installing of [false,true]){
 test(`a peer activation never reloads this page until clicked (${installing?'installing':'waiting'} at registration)`,async t=>{
  const f=await fixture(t,{installing});
  if(installing)f.finishInstalling();
  assert.equal(f.offers(),1);
  f.claim();assert.equal(f.reloads(),0);
  assert.equal(f.applyUpdate(),true);
  assert.deepEqual(f.messages,[]);assert.equal(f.reloads(),1);
  f.applyUpdate();f.claim();assert.equal(f.reloads(),1);
 });
}
test('first-install claim is not treated as an offered update',async t=>{
 const f=await fixture(t,{installing:true,firstInstall:true});
 f.finishInstalling();assert.equal(f.offers(),0);
 f.claim();assert.equal(f.applyUpdate(),false);
 assert.equal(f.reloads(),0);assert.deepEqual(f.messages,[]);
});
test('an outdated offer does not post to an old or replacement worker or latch a later reload',async t=>{
 const f=await fixture(t);
 f.registration.waiting={postMessage(){assert.fail('not the worker that was offered');}};
 assert.equal(f.applyUpdate(),false);f.claim({});
 assert.equal(f.reloads(),0);assert.deepEqual(f.messages,[]);
});
test('a request does not reload on an unrelated controller change',async t=>{
 const f=await fixture(t);
 f.applyUpdate();f.claim({});assert.equal(f.reloads(),0);
});
test('a save failure blocks immediate peer reload and rechecks before asynchronous reload',async t=>{
 const f=await fixture(t);let canSave=false;const mayReload=()=>canSave;
 assert.equal(f.applyUpdate(mayReload),false);assert.deepEqual(f.messages,[]);
 canSave=true;assert.equal(f.applyUpdate(mayReload),true);
 canSave=false;f.claim();assert.equal(f.reloads(),0);
 assert.equal(f.applyUpdate(mayReload),false);assert.equal(f.reloads(),0);
 canSave=true;assert.equal(f.applyUpdate(mayReload),true);assert.equal(f.reloads(),1);
});
