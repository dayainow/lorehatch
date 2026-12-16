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
 function boot(mode="normal",{lang="en",lockAPI="available",confirm=()=>false,href}={}){
 const owner=Symbol(),location=new URL(href??"http://localhost/?lang="+lang+"&mode="+mode);
 const element={style:{},innerHTML:'',textContent:'',dataset:{},contains:()=>false,showModal(){},close(){},focus(){},setAttribute(){},classList:{toggle(){},add(){},remove(){}}};
 const nodes=new Map();const get=key=>{if(!nodes.has(key))nodes.set(key,{...element});return nodes.get(key);};
 let tick, monotonicTime=0;
 const events=new Map(),downloads=[];
 const context=vm.createContext({...domain,...catalog,...notes,...journal,...activity,...storageModule,...i18n,t:i18n.translateText,localize:()=>{},
  Blob,confirm,downloadFile:async(blob,name)=>{downloads.push({blob,name});},
  desktop:null,storage,localStorage:storage,navigator:{language:lang,locks:lockAPI==='missing'?undefined:{request:(key,options,grant)=>{
   if(lockAPI==='rejected')return Promise.reject(new Error('unavailable'));
   assert.equal(options.ifAvailable,true);if(heldLocks.has(key))return grant(null);
   heldLocks.set(key,owner);return grant({name:key});
  }}},URL,URLSearchParams,Date:Clock,Math,JSON,CSS:{escape:s=>s},
  location,history:{replaceState:(_state,_unused,url)=>{location.href=url.href;}},
  // A spread of the i18n namespace otherwise snapshots its live locale binding.
  setLocale:value=>context.locale=i18n.setLocale(value),
  document:{documentElement:{setAttribute(key,value){this[key]=value;}},body:{classList:{toggle(){},contains:()=>false}},activeElement:null,querySelector:selector=>['dialog[open]','.garden-care'].includes(selector)?null:get(selector),querySelectorAll:()=>[],addEventListener:(name,listener)=>events.set(name,listener)},
  window:{scrollTo(){},addEventListener:(name,listener)=>events.set(name,listener),matchMedia:()=>({matches:false})},
  performance:{now:()=>monotonicTime},setInterval:callback=>{tick=callback;},setTimeout(){},clearTimeout(){},
  registerApp(){},installed:()=>false,installationAvailable:()=>false,shareableURL,SITE:'https://dayainow.github.io/lorehatch/',shareText
 });
 vm.runInContext(source,context);
 const run=s=>vm.runInContext(s,context);
 return {run,html:()=>get('#app').innerHTML,click:dataset=>events.get('click')({target:{closest:()=>({dataset,hasAttribute:()=>false})}}),
 downloads,rename(value){get('#nickname').value=value;events.get('submit')({target:{id:'rename-form'},preventDefault(){}});},
 async importFile(file){
  const input=get('#import-file');
  input.click=()=>{input.id='import-file';input.files=[file];input.value='chosen.json';};
  this.click({action:'import'});assert.equal(input.value,'chosen.json');
  await events.get('change')({target:input});
  return {value:input.value,status:get('#import-status').textContent};
 },
 step(ms=1000){wall+=ms;monotonicTime+=ms;tick();},storageEvent:key=>events.get('storage')({key}),close(){
  events.get('pagehide')(); // The browser releases a document’s Web Locks on destruction, not on pagehide.
  for(const [key,holder] of heldLocks)if(holder===owner)heldLocks.delete(key);
 }};
 }
 return {boot,storage,advance:ms=>{wall+=ms;}};
}
test('app launch honors the last language switch without overriding explicit browser links',async()=>{
 for(const file of ['manifest.webmanifest','manifest.en.webmanifest']){
  const manifest=JSON.parse(await readFile(new URL('../'+file,import.meta.url),'utf8'));
  const lang=file==='manifest.webmanifest'?'ko':'en',other=lang==='ko'?'en':'ko';
  assert.equal(manifest.lang,lang);
  assert.equal(manifest.id,'./');assert.equal(manifest.scope,'./');
  for(const base of ['http://127.0.0.1:4187/','https://example.test/lorehatch/']){
   const href=new URL(manifest.start_url,new URL(file,base)).href;
   const {boot,storage}=await browserProfile();
   const fresh=boot('normal',{lang,href});
   assert.equal(fresh.run('document.documentElement.lang'),lang);
   fresh.click({action:'language'});
   assert.equal(storage.getItem('moamon.language'),other);
   fresh.close();
   const reopened=boot('normal',{lang,href});
   assert.equal(reopened.run('document.documentElement.lang'),other);
   assert.equal(storage.getItem('moamon.language'),other);
   assert.equal(reopened.run('mode'),'normal');
   assert.equal(href,base);
   reopened.close();
   const link=boot('demo',{lang:other,href:base+'?lang='+lang+'&mode=demo'});
   assert.equal(link.run('document.documentElement.lang'),lang);
   assert.equal(link.run('mode'),'demo');
   link.close();
  }
 }
});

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

test('quick greeting shows the current form response, separate from snack and play during focus',async()=>{
 for(const lang of ['ko','en'])for(const mode of ['normal','demo']){
  const {boot,storage}=await browserProfile();
  const tab=boot(mode,{lang}),id=catalog.starters[0];
  tab.click({egg:id});tab.click({action:'confirm'});tab.click({action:'close'});
  const button=tab.html().match(/<button [^>]*data-action="quick-care"[^>]*>([^<]+)<\/button>/);
  const label=i18n.translateText(button[1],lang);
  assert.equal(label,lang==='ko'?'인사':'Say hi');
  const accessible=i18n.translateText(button[0].match(/aria-label="([^"]+)"/)[1],lang);
  assert.ok(accessible.startsWith(label));
  assert.match(accessible,lang==='ko'?/반응/:/reaction/);
  tab.click({action:'toggle'});tab.step();
  tab.click({action:'quick-care'});
  const pet=()=>storageModule.load(storage,mode).state.pets[0];
  assert.equal(tab.run("$('#toast').textContent"),i18n.translateText(notes.fieldnotes[id][2],lang));
  assert.deepEqual(pet().care,['baby']);
  assert.deepEqual(domain.dailyCare(pet()),[]);
  tab.click({ritual:'feed'});tab.click({action:'quick-care'});
  assert.deepEqual(domain.dailyCare(pet()),['feed']);
  tab.click({ritual:'play'});tab.step();
  assert.deepEqual(domain.dailyCare(pet()),['feed','play']);
  assert.deepEqual(pet().care,['baby']);
  assert.equal(tab.run('running'),true);
  assert.equal(tab.run('sessionElapsed'),2);
  assert.equal(tab.run('state.active.progress'),2);
  tab.close();
 }
});

test('a quick greeting can still finish a friendship story without daily actions',async()=>{
 const {boot,storage}=await browserProfile();
 const [a,b,title]=notes.pairs[0],now=new Date().toISOString();
 const pets=[a,b].map(id=>({id,nickname:'',stage:'adult',hatchedAt:now,grownAt:now}));
 storageModule.persist(storage,domain.recordCare({...domain.initialState(),tutorialClaimed:true,partner:b,pets},a));
 const tab=boot();
 tab.click({action:'quick-care'});
 assert.equal(tab.run("$('#modal').dataset.kind"),'bond');
 assert.ok(tab.run("$('#modal').innerHTML").includes(title));
 const saved=storageModule.load(storage,'normal').state;
 assert.ok(notes.friendship(b,saved.pets).complete);
 assert.ok(saved.pets.every(p=>domain.dailyCare(p).length===0));
 tab.close();
});

test('returning after a skipped day shows a fresh daily clock without spending or resetting saved progress',async()=>{
 for(const mode of ['normal','demo'])for(const lang of ['ko','en']){
  const {boot,storage}=await browserProfile(),id=catalog.starters[0],key=storageModule.keyFor(mode);
  const past=new Date();past.setDate(past.getDate()-2);
  const day=domain.dayKey(past),cap=domain.MODES[mode].cap;
  const pet=domain.confirmReady(domain.selectEgg(domain.initialState(mode,day),id),past.toISOString());
  const cared=domain.recordDailyCare(pet,id,'feed',day);
  const saved={...journal.rememberEncounter(cared,id,journal.encounters[id][2]),daily:cap,total:cap};
  storageModule.persist(storage,saved);
  i18n.setLocale(lang);
  const original=storage.getItem(key),tab=boot(mode,{lang});
  assert.equal(tab.html().match(/id="daily">(\d+)<small>/)?.[1],'0');
  assert.match(tab.html(),/오늘 집중한 시간/);
  assert.doesNotMatch(tab.html(),/id="daily-bar"| \/ 150/);
  assert.equal(i18n.translateText('오늘 집중한 시간',lang),lang==='ko'?'오늘 집중한 시간':'Focus time today');
  assert.doesNotMatch(tab.html(),/오늘 했어요/);
  assert.ok(tab.html().includes(`data-encounter="${id}"`));
  assert.ok(tab.run('journalPage()').includes(journal.encounters[id][3]));
  assert.deepEqual(tab.run('state'),saved);
  assert.equal(storage.getItem(key),original);
  assert.equal(storage.getItem(key+'.backup'),null);
  // Rewinding the clock must not reopen a capped day, even visually.
  tab.run('const localDay=dayKey');
  for(const date of [day,'2000-01-01']){
   tab.run(`dayKey=()=>"${date}"`);
   assert.match(tab.run('focusPanel()'),/id="daily">150<small>/);
   assert.equal(tab.run('toggleSession()'),'daily-limit');
  }
  tab.run('dayKey=localDay');
  assert.equal(tab.run('toggleSession()'),'started');
  tab.step();
  assert.equal(tab.run('state.daily'),1);
  assert.equal(tab.run('state.total'),cap+1);
  assert.equal(tab.run(`$('#daily').innerHTML`),`0<small>${lang==='ko'?'분':' min'}</small>`);
  tab.close();
 }
});

test('elapsed clock shows completed seconds without jumping ahead at minute boundaries',async()=>{
 const {boot}=await browserProfile(),tab=boot();
 tab.click({egg:catalog.starters[0]});tab.click({action:'confirm'});tab.click({action:'start-after-hatch'});
 for(let minute=0;minute<2;minute++){
  for(let i=0;i<59;i++)tab.step();
  for(let quarter=1;quarter<=4;quarter++){
   tab.step(250);
   const expected=quarter<4?`0${minute}:59`:`0${minute+1}:00`;
   assert.equal(tab.run("$('#session-clock').textContent"),expected);

  }
 }
 assert.equal(tab.run('state.active.progress'),120);
 tab.close();
});

test('starting focus gives a companion hello and an unambiguous session countdown on garden and journal',async()=>{
 for(const [mode,lang] of [['normal','ko'],['normal','en'],['demo','ko'],['demo','en']]){
  const {boot,storage}=await browserProfile(),tab=boot(mode,{lang});
  const id=mode==='normal'?'G02':'G01';
  tab.click({egg:id});tab.click({action:'confirm'});tab.click({action:'close'});
  assert.doesNotMatch(tab.html(),/id="focus-moment"/);
  const key=storageModule.keyFor(mode),before=storage.getItem(key);
  tab.click({duration:'5'});tab.click({action:'toggle'});
  assert.equal(tab.run('running'),true);
  assert.match(tab.html(),/id="focus-moment".*같이 집중 중/);
  assert.match(tab.html(),/aria-describedby="focus-moment"/);
  assert.ok(tab.html().includes(id+'-baby-0.svg'));
  const label=mode==='demo'?'진화까지':'집중 종료까지',initial=mode==='demo'?'00:30':'05:00',next=mode==='demo'?'00:29':'04:59';
  assert.equal(tab.run('focusClock().label'),label);
  assert.equal(i18n.translateText('집중 종료까지',lang),lang==='ko'?'집중 종료까지':'Focus ends in');
  assert.match(tab.html(),new RegExp(`id="focus-countdown">${initial}`));
  assert.match(tab.html(),new RegExp(`id="quick-focus-countdown">${initial}`));
  const expectedMotion=tab.run('focusGreetings[petAct(state.partner)].motion');
  assert.equal(tab.run("$('.scene-pet').dataset.affection"),expectedMotion);
  assert.equal(storage.getItem(key),before,'a start reaction grants no care or time');
  tab.step(250);
  assert.equal(tab.run("$('#focus-countdown').textContent"),initial);
  tab.step(750);
  assert.equal(tab.run("$('#focus-countdown').textContent"),next);
  assert.equal(tab.run("$('#quick-focus-countdown').textContent"),next);
  tab.click({page:'journal'});
  assert.doesNotMatch(tab.html(),/id="focus-moment"/);
  assert.match(tab.html(),new RegExp(`id="quick-focus-countdown">${next}`));
  tab.click({action:'toggle'});
  assert.doesNotMatch(tab.html(),/id="quick-focus-countdown"/);
  assert.equal(tab.run('sessionElapsed'),1);
  tab.click({action:'toggle'});
  assert.match(tab.html(),new RegExp(`id="quick-focus-countdown">${next}`));
  tab.close();
  const reloaded=boot(mode,{lang});
  assert.equal(reloaded.run('state.partner'),id);
  assert.equal(reloaded.run('state.active.progress'),1);
  assert.deepEqual([...reloaded.run('dailyCare(state.pets[0])')],[]);
  assert.equal(reloaded.run('running'),false);
  reloaded.close();
 }
});

test('open-ended focus names what is counting down and uses elapsed time when there is no growth target',async()=>{
 const {boot}=await browserProfile(),tab=boot('demo');
 tab.click({egg:'D01'});tab.click({action:'confirm'});tab.click({action:'start-after-hatch'});
 assert.equal(tab.run('focusClock().label'),'진화까지');
 assert.match(tab.html(),/진화까지 <b id="focus-countdown">00:30/);
 for(let n=0;n<29;n++)tab.step();
 assert.equal(tab.run("$('#quick-focus-countdown').textContent"),'00:01');
 tab.step();
 assert.equal(tab.run('running'),false);
 assert.doesNotMatch(tab.html(),/id="quick-focus-countdown"/);
 tab.run("state={...state,phase:'complete',active:null};render()");
 tab.click({action:'toggle'});
 assert.equal(tab.run('focusClock().label'),'함께한 시간');
 assert.match(tab.html(),/함께한 시간 <b id="focus-countdown">00:30/);
 tab.step();assert.equal(tab.run("$('#quick-focus-countdown').textContent"),'00:31');
 tab.close();
});

test('fixed focus names the earlier evolution boundary and keeps the reason in the journal dock',async()=>{
 for(const lang of ['ko','en']){
  const {boot,storage}=await browserProfile(),tab=boot('demo',{lang});
  tab.click({egg:'G02'});tab.click({action:'confirm'});tab.click({action:'close'});
  tab.click({duration:'5'});tab.click({action:'toggle'});tab.click({page:'journal'});
  assert.match(tab.html(),/진화까지 <b id="quick-focus-countdown">00:30/);
  for(let n=0;n<30;n++)tab.step();
  assert.equal(tab.run('running'),false);
  assert.equal(tab.run('sessionElapsed'),30);
  assert.equal(storageModule.load(storage,'demo').state.phase,'growth_ready');
  assert.match(tab.html(),/data-stage-stop="true"/);
  assert.match(tab.html(),/id="quick-remaining">새 모습을 만날 준비가 돼서 집중을 멈췄어요/);
  assert.match(tab.html(),/data-action="confirm" aria-describedby="quick-remaining"/);
  tab.click({page:'garden'});
  assert.match(tab.html(),/data-stage-stop="true"/);
  tab.click({action:'confirm'});tab.click({action:'close'});
  assert.doesNotMatch(tab.html(),/data-stage-stop="true"/);
  tab.close();
 }
});

test('the first field sheet has three mystery eggs and the journal prioritizes the actual companion',async()=>{
 const {boot}=await browserProfile(),tab=boot();
 assert.match(tab.html(),/class="nest-map"/);
 assert.equal((tab.html().match(/data-egg=/g)||[]).length,3);
 assert.match(tab.html(),/class="field-footer"/);
 assert.doesNotMatch(tab.html(),/G01-baby-0\.svg|G02-baby-0\.svg|D01-baby-0\.svg/);
 tab.click({egg:'G02'});tab.click({action:'confirm'});tab.click({action:'close'});
 tab.click({page:'journal'});
 const html=tab.html();
 assert.ok(html.indexOf('data-encounter="G02"') < html.indexOf('data-fold="unseen"'));
 assert.ok(html.indexOf('data-fold="unseen"') < html.indexOf('data-fold="stamps"'));
 assert.match(html,/data-fold="unseen" ><summary>/);
 tab.close();
});

test('a private JSON backup restores the full garden in a different profile only after same-mode confirmation',async()=>{
 const source=await browserProfile(),destination=await browserProfile();
 const key=storageModule.keyFor('normal'),id=catalog.starters[1];
 const original=source.boot();
 original.click({egg:id});original.click({action:'confirm'});original.click({action:'close'});
 original.click({detail:id});original.rename('별사탕 🌟');original.click({action:'close'});
 original.click({ritual:'feed'});original.click({theme:'sea'});original.click({prop:'crab'});
 original.click({action:'toggle'});original.step();original.click({action:'settings'});
 const expected=JSON.parse(source.storage.getItem(key));
 assert.equal(expected.partner,id);assert.equal(expected.pets[0].nickname,'별사탕 🌟');
 assert.deepEqual(domain.dailyCare(expected.pets[0]),['feed']);assert.equal(expected.total,1);
 assert.deepEqual(expected.settings.garden,{theme:'sea',hiddenByTheme:{sea:['crab']}});
 original.click({action:'export'});assert.equal(original.downloads.length,1);
 const {blob,name}=original.downloads[0];
 assert.equal(blob.type,'application/json');assert.match(name,/^lorehatch-normal-\d{4}-\d{2}-\d{2}\.json$/);
 assert.deepEqual(JSON.parse(await blob.text()),expected);original.close();

 let prompts=0,accept=false;
 const confirm=()=>{prompts++;return accept;};
 for(const mode of ['demo','normal']){
  const tab=destination.boot(mode,{confirm}),target=storageModule.keyFor(mode);
  tab.click({egg:catalog.starters[0]});tab.click({action:'confirm'});tab.click({action:'close'});
  tab.click({action:'settings'});
  const primary=destination.storage.getItem(target),backup=destination.storage.getItem(target+'.backup');
  const unchanged=()=>{
   assert.equal(destination.storage.getItem(target),primary);
   assert.equal(destination.storage.getItem(target+'.backup'),backup);
   assert.deepEqual(tab.run('state'),JSON.parse(primary));
  };
  const rejected=await tab.importFile(mode==='demo'?blob:new Blob(['{']));
  assert.equal(rejected.value,'');assert.ok(rejected.status);assert.equal(prompts,0);unchanged();
  if(mode==='normal'){
   assert.equal((await tab.importFile(blob)).value,'');assert.equal(prompts,1);unchanged();
   accept=true;await tab.importFile(blob);assert.equal(prompts,2);
   assert.deepEqual(tab.run('state'),expected);assert.equal(destination.storage.getItem(target+'.backup'),primary);
  }
  tab.close();
 }
 assert.deepEqual(JSON.parse(destination.storage.getItem(key)),expected);
 const reopened=destination.boot();
 assert.deepEqual(reopened.run('state'),expected);assert.equal(reopened.run('running'),false);
 reopened.close();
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

function trackRecoveryDialog(tab){
 tab.run(`
  const query=document.querySelector,dialog=query('#modal');
  dialog.showModal=()=>{dialog.open=true;};
  dialog.close=()=>{dialog.open=false;};
  document.querySelector=s=>s==='dialog[open]'?(dialog.open?dialog:null):query(s);
  query('#garden-notice').focus=()=>{document.activeElement=query('#garden-notice');};
 `);
}
test('a failed memory write exits the encounter and offers recovery with the new memory',async()=>{
 for(const mode of ['normal','demo'])for(const lang of ['ko','en']){
  const {boot,storage}=await browserProfile(),tab=boot(mode,{lang}),id=catalog.starters[0];
  tab.click({egg:id});tab.click({action:'confirm'});tab.click({action:'close'});
  trackRecoveryDialog(tab);
  tab.click({action:'toggle'});tab.step();
  assert.equal(tab.run('running'),true);
  tab.click({encounter:id});
  assert.equal(tab.run('dialog.open'),true);
  const key=storageModule.keyFor(mode),before=storage.getItem(key);
  storage.setItem=()=>{throw new Error('quota');};
  tab.click({memoryId:id,choice:String(journal.encounters[id][2])});
  assert.equal(tab.run('saveBlocked'),true);
  assert.equal(tab.run('running'),false);
  assert.equal(tab.run('dialog.open'),false,'the encounter must not trap focus away from recovery');
  assert.match(tab.html(),/id="garden-notice"[^>]*>저장 공간에 기록하지 못했어요/);
  assert.equal(tab.run("document.activeElement===$('#garden-notice')"),true);
  assert.equal(storage.getItem(key),before);
  tab.click({action:'export'});
  const recovered=domain.parseSave(await tab.downloads[0].blob.text(),mode);
  assert.deepEqual(recovered.memories,[id]);
  assert.equal(recovered.active.progress,1);
  tab.close();
 }
});

for(const mode of ['normal','demo'])for(const lang of ['ko','en']){
 test(`a failed nickname write focuses recovery without a false success (${mode}, ${lang})`,async()=>{
  const {boot,storage}=await browserProfile(),tab=boot(mode,{lang}),id=catalog.starters[0];
  tab.click({egg:id});tab.click({action:'confirm'});tab.click({action:'close'});
  trackRecoveryDialog(tab);
  tab.click({action:'toggle'});tab.step();
  tab.click({detail:id});tab.rename('Bean');
  const key=storageModule.keyFor(mode),before=storage.getItem(key);
  assert.equal(domain.parseSave(before,mode).pets[0].nickname,'Bean');
  assert.equal(tab.run("$('#toast').textContent"),lang==='ko'?'별명을 저장했어요.':'Nickname saved.');
  assert.equal(tab.run('dialog.open && running'),true);
  tab.run("$('#toast').textContent=''");
  storage.setItem=()=>{throw new Error('quota');};
  tab.rename('별콩');
  assert.equal(tab.run('saveBlocked'),true);
  assert.equal(tab.run('running'),false);
  assert.equal(tab.run("$('#toast').textContent"),'');
  assert.equal(tab.run('dialog.open'),false);
  assert.match(tab.html(),/id="garden-notice"[^>]*>저장 공간에 기록하지 못했어요/);
  assert.equal(tab.run("document.activeElement===$('#garden-notice')"),true);
  assert.equal(storage.getItem(key),before);
  tab.click({action:'export'});
  const recovered=domain.parseSave(await tab.downloads[0].blob.text(),mode);
  assert.equal(recovered.pets[0].nickname,'별콩');
  assert.equal(recovered.active.progress,1);
  tab.click({action:'share'});
  assert.match(tab.run('dialog.innerHTML'),/class="share-preview/);
  assert.doesNotMatch(tab.run('dialog.innerHTML'),/별콩/);
  tab.close();
 });
}

for(const mode of ['normal','demo'])for(const lang of ['ko','en']){
 test(`changing partners reports success only if saved (${mode}, ${lang})`,async()=>{
  for(const failure of ['none','backup','primary']){
   const {boot,storage}=await browserProfile(),key=storageModule.keyFor(mode);
   const [oldPartner,newPartner]=catalog.starters,hatchedAt='2026-12-12T00:00:00.000Z';
   const pets=[oldPartner,newPartner].map(id=>({id,stage:'adult',nickname:'',hatchedAt,grownAt:hatchedAt}));
   storageModule.persist(storage,{...domain.initialState(mode),pets,partner:oldPartner,tutorialClaimed:true});
   const before=storage.getItem(key),tab=boot(mode,{lang});
   trackRecoveryDialog(tab);
   tab.click({detail:newPartner});
   assert.equal(tab.run('dialog.open'),true);
   const write=storage.setItem;
   storage.setItem=(k,v)=>{
    if(failure==='backup'&&k===key+'.backup'||failure==='primary'&&k===key)throw new Error('quota');
    write(k,v);
   };
   tab.click({partner:newPartner});
   assert.equal(tab.run('dialog.open'),false);
   if(failure==='none'){
    assert.equal(tab.run("$('#toast').textContent"),lang==='ko'?'파트너로 선택했어요.':'Partner selected.');
   }else{
    assert.equal(tab.run('saveBlocked'),true);
    assert.equal(tab.run("$('#toast').textContent"),'',failure+' failure must not say the change was saved');
    assert.equal(tab.run("document.activeElement===$('#garden-notice')"),true);
    assert.equal(storage.getItem(key),before);
    tab.click({action:'export'});
    const recovered=domain.parseSave(await tab.downloads[0].blob.text(),mode);
    assert.equal(recovered.partner,newPartner);
   }
   tab.close();
   storage.setItem=write;
   const reopened=boot(mode,{lang});
   assert.equal(reopened.run('state.partner'),failure==='none'?newPartner:oldPartner);
   reopened.close();
  }
 });
}
