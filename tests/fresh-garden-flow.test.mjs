import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import * as domain from '../app/domain.mjs';
import * as catalog from '../app/content.mjs';
import * as notes from '../app/fieldnotes.mjs';
import * as journal from '../app/journal.mjs';
import * as activity from '../app/activity.mjs';
import * as storageModule from '../app/storage.mjs';
import * as i18n from '../app/i18n.mjs';
import {shareableURL,shareText} from '../app/share.mjs';
async function browserProfile(){
 const heldLocks=new Map();
 const disk=new Map(), storage={getItem:k=>disk.get(k)??null,setItem:(k,v)=>disk.set(k,v),removeItem:k=>disk.delete(k)};
 const base=new Date();base.setHours(12,0,0,0);let wall=base.getTime();
 class Clock extends Date { static now(){return wall;} constructor(...args){super(...(args.length?args:[wall]));} }
 const source=(await readFile(new URL('../app/main.mjs',import.meta.url),'utf8')).replace(/^import .*;\n/gm,'').replaceAll('import.meta.url',JSON.stringify('http://localhost/app/main.mjs'));
 function boot(mode="normal",{lang="en",lockAPI="available"}={}){
 const owner=Symbol(),search="?lang="+lang+"&mode="+mode;
 const element={style:{},innerHTML:'',textContent:'',dataset:{},contains:()=>false,showModal(){},close(){},focus(){},setAttribute(){},classList:{toggle(){},add(){},remove(){}}};
 const nodes=new Map();const get=key=>{if(!nodes.has(key))nodes.set(key,{...element});return nodes.get(key);};
 let tick, monotonicTime=0;
 const events=new Map();
 const context=vm.createContext({...domain,...catalog,...notes,...journal,...activity,...storageModule,...i18n,t:i18n.translateText,localize:()=>{},
  desktop:null,storage,localStorage:storage,navigator:{language:lang,locks:lockAPI==='missing'?undefined:{request:(key,options,grant)=>{
   if(lockAPI==='rejected')return Promise.reject(new Error('unavailable'));
   assert.equal(options.ifAvailable,true);if(heldLocks.has(key))return grant(null);
   heldLocks.set(key,owner);return grant({name:key});
  }}},URL,URLSearchParams,Date:Clock,Math,JSON,CSS:{escape:s=>s},
  location:{search,href:'http://localhost/'+search},
  document:{documentElement:{setAttribute(key,value){this[key]=value;}},body:{classList:{toggle(){},contains:()=>false}},activeElement:null,querySelector:selector=>['dialog[open]','.garden-care'].includes(selector)?null:get(selector),querySelectorAll:()=>[],addEventListener:(name,listener)=>events.set(name,listener)},
  window:{scrollTo(){},addEventListener:(name,listener)=>events.set(name,listener),matchMedia:()=>({matches:false})},
  performance:{now:()=>monotonicTime},setInterval:callback=>{tick=callback;},setTimeout(){},clearTimeout(){},
  registerApp(){},installed:()=>false,installationAvailable:()=>false,shareableURL,SITE:'https://dayainow.github.io/lorehatch/',shareText
 });
 vm.runInContext(source,context);
 const run=s=>vm.runInContext(s,context);
 return {run,html:()=>get('#app').innerHTML,click:dataset=>events.get('click')({target:{closest:()=>({dataset,hasAttribute:()=>false})}}),
 step(){wall+=1000;monotonicTime+=1000;tick();},storageEvent:key=>events.get('storage')({key}),close(){
  events.get('pagehide')(); // The browser releases a document’s Web Locks on destruction, not on pagehide.
  for(const [key,holder] of heldLocks)if(holder===owner)heldLocks.delete(key);
 }};
 }
 return {boot,storage,advance:ms=>{wall+=ms;}};
}
test('first egg → hatch → feed → focus → close → reopen preserves the normal garden',async()=>{
 const {boot,storage,advance}=await browserProfile();
 const tab=boot(),id=catalog.starters[0];
 assert.match(tab.html(),/data-egg=/);
 tab.click({egg:id});assert.equal(tab.run('state.phase'),'hatch_ready');
 tab.click({action:'confirm'});tab.click({action:'close'});
 assert.equal(tab.run('state.partner'),id);assert.match(tab.html(),/data-ritual="feed"/);
 tab.click({ritual:'feed'});tab.click({duration:'5'});tab.click({action:'toggle'});
 assert.equal(tab.run('running'),true);
 for(let i=0;i<7;i++)tab.step();
 assert.equal(storageModule.load(storage,'normal').state.active.progress,5,'periodic checkpoint');
 tab.close();advance(3600000);
 const revisit=boot();
 assert.equal(revisit.run('state.pets.length'),1);assert.equal(revisit.run('state.partner'),id);
 assert.deepEqual([...revisit.run('dailyCare(state.pets[0])')],['feed']);
 assert.equal(revisit.run('running'),false);revisit.step();
 assert.equal(revisit.run('state.active.progress'),7,'close saved the last two seconds; offline time was not earned');
 assert.equal(revisit.run('state.daily'),7);
 assert.match(revisit.html(),/data-action="toggle"/);
});

test('a second tab observes but cannot overwrite the owner, while demo is independent',async()=>{
 const {boot,storage}=await browserProfile(),normal=storageModule.keyFor('normal'),demo=storageModule.keyFor('demo');
 const primary=boot(),viewer=boot(),trial=boot('demo');
 assert.equal(primary.run('canWrite()'),true);assert.equal(viewer.run('canWrite()'),false);
 assert.match(viewer.html(),/Close the other tab and reload/);
 assert.equal(trial.run('canWrite()'),true);
 const hatch=(tab,id)=>{tab.click({egg:id});tab.click({action:'confirm'});tab.click({action:'close'});};
 hatch(primary,catalog.starters[0]);hatch(trial,catalog.starters[1]);
 viewer.storageEvent(demo);assert.equal(viewer.run('state.pets.length'),0);
 viewer.storageEvent(normal);assert.equal(viewer.run('state.partner'),catalog.starters[0]);
 primary.click({ritual:'feed'}); // The viewer is one write behind.
 const saved=storage.getItem(normal),backup=storage.getItem(normal+'.backup'),trialSave=storage.getItem(demo);
 viewer.click({ritual:'play'});viewer.click({action:'toggle'});assert.equal(viewer.run('running'),false);
 viewer.close();assert.equal(storage.getItem(normal),saved);assert.equal(storage.getItem(normal+'.backup'),backup);
 const waiting=boot();assert.equal(waiting.run('canWrite()'),false,'closing the viewer did not release the primary lock');
 primary.close();assert.equal(waiting.run('canWrite()'),false,'an existing viewer must reload before taking ownership');
 waiting.close();const next=boot();assert.equal(next.run('canWrite()'),true);
 assert.deepEqual([...next.run('dailyCare(state.pets[0])')],['feed']);
 next.click({ritual:'play'});assert.deepEqual([...storageModule.load(storage,'normal').state.pets.map(p=>p.id)],[catalog.starters[0]]);
 assert.deepEqual([...next.run('dailyCare(state.pets[0])')].sort(),['feed','play']);
 assert.equal(storage.getItem(demo),trialSave);assert.equal(trial.run('state.partner'),catalog.starters[1]);
});


test('read-only explanations match the lock outcome and preserve separate recovery notices',async()=>{
 for(const lang of ['ko','en'])for(const lockAPI of ['missing','rejected','busy']){
  const {boot,storage}=await browserProfile(),key=storageModule.keyFor('normal');
  storage.setItem(key,'broken save');
  if(lockAPI==='busy')boot('normal',{lang});
  const viewer=boot('normal',{lang,lockAPI});await Promise.resolve();
  const warning=viewer.html().match(/<div class="warning" role="status">([^<]+)<\/div>/g)??[];
  assert.equal(warning.length,1);
  assert.match(warning[0],({
   missing:lang==='ko'?/브라우저를 업데이트/:/Update your browser/,
   rejected:lang==='ko'?/이 탭을 새로고침/:/Reload this tab/,
   busy:lang==='ko'?/다른 탭을 닫은 후/:/Close the other tab/
  })[lockAPI]);
  assert.match(viewer.html(),/id="garden-notice"[^>]*>[^<]+/);
  assert.equal(viewer.run('canWrite()'),false);viewer.click({egg:catalog.starters[0]});
  viewer.close();assert.equal(storage.getItem(key),'broken save');
 }
});
