import test from 'node:test';
import assert from 'node:assert/strict';

// Run the real page-side update module with a controlled service-worker lifecycle.
test('an update already installing at page registration is offered before manual activation', async t=>{
 const page=new EventTarget(),workers=new EventTarget(),registration=new EventTarget(),updating=new EventTarget();
 const messages=[];let offers=0,reloads=0;
 updating.postMessage=message=>messages.push(message);
 registration.installing=updating;registration.waiting=null;
 workers.controller={};workers.register=async()=>registration;
 page.addEventListener('lorehatch-update-ready',()=>offers++);
 for(const [key,value] of Object.entries({window:page,navigator:{serviceWorker:workers},location:{reload:()=>reloads++}})){
  const original=Object.getOwnPropertyDescriptor(globalThis,key);
  Object.defineProperty(globalThis,key,{configurable:true,value});
  t.after(()=>original?Object.defineProperty(globalThis,key,original):delete globalThis[key]);
 }
 const {registerApp,applyUpdate}=await import('../app/install.mjs');
 // updatefound has already fired before the page attaches; no new updatefound is due.
 await registerApp();assert.equal(offers,0);
 registration.waiting=updating;registration.installing=null;updating.dispatchEvent(new Event('statechange'));
 assert.equal(offers,1,'the waiting update is discoverable without reopening the garden');
 workers.dispatchEvent(new Event('controllerchange'));
 assert.equal(reloads,0);assert.deepEqual(messages,[]);
 applyUpdate();assert.deepEqual(messages,[{type:'SKIP_WAITING'}]);assert.equal(reloads,0);
 workers.dispatchEvent(new Event('controllerchange'));assert.equal(reloads,1);
});
