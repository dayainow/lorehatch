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
// Fresh boot each time: only storage survives the simulated tab close.
test('first egg → hatch → feed → focus → close → reopen preserves the normal garden',async()=>{
 const disk=new Map(), storage={getItem:k=>disk.get(k)??null,setItem:(k,v)=>disk.set(k,v),removeItem:k=>disk.delete(k)};
 const base=new Date();base.setHours(12,0,0,0);let wall=base.getTime();
 class Clock extends Date { static now(){return wall;} constructor(...args){super(...(args.length?args:[wall]));} }
 const source=(await readFile(new URL('../app/main.mjs',import.meta.url),'utf8')).replace(/^import .*;\n/gm,'').replaceAll('import.meta.url',JSON.stringify('http://localhost/app/main.mjs'));
 function boot(){
 const element={style:{},innerHTML:'',textContent:'',dataset:{},contains:()=>false,showModal(){},close(){},focus(){},setAttribute(){},classList:{toggle(){},add(){},remove(){}}};
 const nodes=new Map();const get=key=>{if(!nodes.has(key))nodes.set(key,{...element});return nodes.get(key);};
 let tick, monotonicTime=0;
 const events=new Map();
 const context=vm.createContext({...domain,...catalog,...notes,...journal,...activity,...storageModule,...i18n,t:i18n.translateText,localize:()=>{},
  desktop:null,storage,localStorage:storage,navigator:{language:'en',locks:{request:(_k,_o,grant)=>grant({})}},URL,URLSearchParams,Date:Clock,Math,JSON,CSS:{escape:s=>s},
  location:{search:'?lang=en',href:'http://localhost/?lang=en'},
  document:{documentElement:{setAttribute(key,value){this[key]=value;}},body:{classList:{toggle(){},contains:()=>false}},activeElement:null,querySelector:selector=>['dialog[open]','.garden-care'].includes(selector)?null:get(selector),querySelectorAll:()=>[],addEventListener:(name,listener)=>events.set(name,listener)},
  window:{scrollTo(){},addEventListener:(name,listener)=>events.set(name,listener),matchMedia:()=>({matches:false})},
  performance:{now:()=>monotonicTime},setInterval:callback=>{tick=callback;},setTimeout(){},clearTimeout(){},
  registerApp(){},installed:()=>false,installationAvailable:()=>false,shareableURL,SITE:'https://dayainow.github.io/lorehatch/',shareText
 });
 vm.runInContext(source,context);
 const run=s=>vm.runInContext(s,context);
 return {run,html:()=>get('#app').innerHTML,click:dataset=>events.get('click')({target:{closest:()=>({dataset,hasAttribute:()=>false})}}),
 step(){wall+=1000;monotonicTime+=1000;tick();},close(){events.get('pagehide')();}};
 }
 const tab=boot(),id=catalog.starters[0];
 assert.match(tab.html(),/data-egg=/);
 tab.click({egg:id});assert.equal(tab.run('state.phase'),'hatch_ready');
 tab.click({action:'confirm'});tab.click({action:'close'});
 assert.equal(tab.run('state.partner'),id);assert.match(tab.html(),/data-ritual="feed"/);
 tab.click({ritual:'feed'});tab.click({duration:'5'});tab.click({action:'toggle'});
 assert.equal(tab.run('running'),true);
 for(let i=0;i<7;i++)tab.step();
 assert.equal(storageModule.load(storage,'normal').state.active.progress,5,'periodic checkpoint');
 tab.close();wall+=3600000;
 const revisit=boot();
 assert.equal(revisit.run('state.pets.length'),1);assert.equal(revisit.run('state.partner'),id);
 assert.deepEqual([...revisit.run('dailyCare(state.pets[0])')],['feed']);
 assert.equal(revisit.run('running'),false);revisit.step();
 assert.equal(revisit.run('state.active.progress'),7,'close saved the last two seconds; offline time was not earned');
 assert.equal(revisit.run('state.daily'),7);
 assert.match(revisit.html(),/data-action="toggle"/);
});
