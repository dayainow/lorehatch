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
// Exercise the real view templates without starting a browser, timers, downloads, or native APIs.
test('every rendered catalog and dialog has English copy, including composed labels',async()=>{
 i18n.setLocale('en');
 const element={style:{},innerHTML:'',textContent:'',dataset:{},contains:()=>false,showModal(){},close(){},focus(){},setAttribute(){},classList:{toggle(){},add(){},remove(){}}};
 const nodes=new Map();const get=key=>{if(!nodes.has(key))nodes.set(key,{...element});return nodes.get(key);};
 let tick, monotonicTime=0;
 const events=new Map();
 const context=vm.createContext({...domain,...catalog,...notes,...journal,...activity,...storageModule,...i18n,t:i18n.translateText,localize:()=>{},
  desktop:null,storage:{getItem:()=>null},localStorage:{getItem:()=>null},navigator:{language:'en'},URL,URLSearchParams,Date,Math,JSON,CSS:{escape:s=>s},
  location:{search:'?lang=en',href:'http://localhost/?lang=en'},
  document:{documentElement:{setAttribute(key,value){this[key]=value;}},body:{classList:{toggle(){},contains:()=>false}},activeElement:null,querySelector:selector=>selector==='dialog[open]'?null:get(selector),querySelectorAll:()=>[],addEventListener:(name,listener)=>events.set(name,listener)},
  window:{addEventListener:(name,listener)=>events.set(name,listener),matchMedia:()=>({matches:false})},
  performance:{now:()=>monotonicTime},setInterval:callback=>{tick=callback;},setTimeout(){},clearTimeout(){},
  installed:()=>false,installationAvailable:()=>false,shareableURL,SITE:'https://dayainow.github.io/lorehatch/',shareText
 });
 let source=(await readFile(new URL('../app/main.mjs',import.meta.url),'utf8')).replace(/^import .*;\n/gm,'');
 source=source.slice(0,source.lastIndexOf('\nrender();\nif(desktop)'));
 source=source.replaceAll('import.meta.url',JSON.stringify('http://localhost/app/main.mjs'));
 vm.runInContext(source,context);
 const check=html=>{
  const text=[...html.matchAll(/>([^<>]*)</g)].map(m=>m[1]).concat([...html.matchAll(/(?:aria-label|placeholder)="([^"]*)"/g)].map(m=>m[1]));
  for(const s of text)if(s.trim()&&!s.includes('한국어'))assert.doesNotMatch(i18n.translateText(s,'en'),/[가-힣]/,s);
 };
 const run=expression=>vm.runInContext(expression,context);
 for(const expression of ['gardenPage()','collectionPage()','journalPage()'])check(run(expression));

 // The shortcut has a neutral manifest start. Warn only people installing from Quick Demo.
 const installKo='설치한 앱은 기본적으로 일반 정원을 열어요. 빠른 체험 친구는 같은 브라우저에서 체험 링크를 다시 열어 만나세요.';
 const installEn='The installed app is set to open the regular garden. To revisit your demo companion, reopen the demo link in the same browser.';
 for(const language of ['ko','en'])for(const gardenMode of ['normal','demo']){
  const query=`?lang=${language}${gardenMode==='demo'?'&mode=demo':''}`;
  const dialogNodes=new Map();
  const select=key=>{
   if(key==='dialog[open]')return null;
   if(!dialogNodes.has(key))dialogNodes.set(key,{...element,dataset:{}});
   return dialogNodes.get(key);
  };
  const dialog=vm.createContext({...context,location:{search:query,href:'http://localhost/'+query},
   document:{...context.document,querySelector:select,addEventListener(){}},
   window:{...context.window,addEventListener(){}},setInterval(){}
  });
  vm.runInContext(source,dialog);
  vm.runInContext('showInstall()',dialog);
  assert.equal(select('#modal').innerHTML.includes(installKo),gardenMode==='demo');
  if(gardenMode==='demo')assert.equal(i18n.translateText(installKo,language),language==='ko'?installKo:installEn);
 }
 i18n.setLocale('en');


 // A reopened garden says hello in its partner’s voice, without changing progress.
 const previousGarden=run('state');
 const welcomes=[
  ['G02','네 자리 비워 뒀어.','I saved you a spot.'],
  ['G01','잠깐 쉬었다 갈래?','Stay and rest a bit?'],
  ['D01','앗, 너 왔다!','Oh, it’s you!']
 ];
 for(const gardenMode of ['normal','demo'])for(const [id,ko,en] of welcomes){
  context.welcomeGarden={...domain.initialState(gardenMode,'2026-12-12'),partner:id,pets:[{id,stage:'baby',nickname:'',hatchedAt:'2026-12-12T00:00:00.000Z'}]};
  const original=JSON.stringify(context.welcomeGarden);
  run('state=welcomeGarden;running=false');
  const footer=markup=>markup.match(/<div class="scene-bottom"><span>([^<]*)<\/span>/)[1];
  assert.equal(footer(run('scene()')),ko);
  assert.equal(i18n.translateText(ko,'en'),en);
  assert.equal(JSON.stringify(context.welcomeGarden),original);
  run('running=true');
  assert.equal(footer(run('scene()')),'같이 작업하는 중');
 }
 context.previousGarden=previousGarden;
 run('state=previousGarden;running=false');

 // Three distinct shells are the first entry point and keep their secret across reload.
 const savedEggs=new Map();
 context.storage.getItem=key=>savedEggs.get(key)??null;
 context.storage.setItem=(key,value)=>savedEggs.set(key,value);
 context.window.scrollTo=()=>{};
 let focusedFirstEgg=false;
 get('.first-hatch-target').focus=()=>{focusedFirstEgg=true;};
 const clickEgg=(dataset)=>events.get('click')({target:{closest:()=>({dataset,hasAttribute:()=>false})}});
 const shells=['sprout','cloud','glimmer'];
 let nextStepFocus=0;
 get('main [data-action="toggle"]').focus=()=>nextStepFocus++;
 for(const gardenMode of ['normal','demo']){
  context.start=domain.initialState(gardenMode);
  run('state=start;lockOwned=false');
  assert.equal((run('gardenPage()').match(/data-egg="[A-Z0-9]+" disabled/g)??[]).length,3);
  run('lockOwned=true');
  for(const [i,id] of catalog.starters.entries()){
   run('state=start;page="garden"');
   const cover=run('gardenPage()');
   assert.equal((cover.match(/data-egg=/g)??[]).length,3);
   assert.doesNotMatch(cover,/-baby-0\.svg/);
   shells.forEach(shell=>assert.ok(cover.includes('/eggs/'+shell+'.svg')));
   catalog.starters.forEach(starter=>assert.ok(!cover.includes(catalog.content[starter].name)));
   run('eggs()');
   const picker=get('#modal').innerHTML;
   check(picker);
   assert.doesNotMatch(picker,/-baby-0\.svg/);
   focusedFirstEgg=false;
   clickEgg({egg:id});
   assert.equal(focusedFirstEgg,true);
   assert.equal(run('state.phase'),'hatch_ready');
   assert.equal(run('state.pets.length'),0);
   const hatchView=run('gardenPage()');
   // The one-shot wobble may already be over, or never run with reduced motion.
   const cue=hatchView.match(/<p class="panel-description">([^<]+)<\/p>/)[1];
   assert.doesNotMatch(cue,/흔들/);
   assert.match(cue,/알을 톡 눌러/);
   assert.match(i18n.translateText(cue,'en'),/Tap the egg/);
   assert.ok(hatchView.includes('/eggs/'+shells[i]+'.svg'));
   assert.ok(!hatchView.includes(catalog.content[id].name));
   check(hatchView);
   assert.doesNotMatch(hatchView,/data-action="decorate"/);
   assert.doesNotMatch(hatchView,/data-ritual=|birdhouse\.svg/);
   assert.match(hatchView,/<button class="scene-egg ready first-hatch-target" data-action="confirm"[^>]*>/);
   run('lockOwned=false');
   assert.match(run('scene()'),/data-action="confirm" disabled>/);
   clickEgg({action:'confirm'});
   assert.equal(run('state.pets.length'),0);
   run('lockOwned=true');
   context.reopened=storageModule.load(context.storage,gardenMode).state;
   assert.equal(context.reopened.active.id,id);
   run('state=reopened');
   const menu=[];
   context.desktop={menu:(...args)=>menu.push(args)};
   run('previousMenu="";updateMenu()');
   assert.equal(menu[0][2],'egg');
   assert.ok(!menu[0][0].includes(i18n.translateText(catalog.content[id].name,'en')));
   context.desktop=null;
   clickEgg({action:'confirm'});
   assert.equal(run('state.pets[0].id'),id);
   assert.ok(get('#modal').innerHTML.includes(id+'-baby-0.svg'));
   assert.match(run('gardenPage()'),/data-action="toggle"/);
   const priorFocus=nextStepFocus;
   if(i%2===0){
    let handled=false;
    events.get('cancel')({target:{id:'modal'},preventDefault(){handled=true;}});
    assert.equal(handled,true);
   }else clickEgg({action:'close'});
   assert.equal(nextStepFocus,priorFocus+1);
   assert.equal(run('running'),false);
   clickEgg({action:'confirm'});
   assert.equal(run('state.pets.length'),1);
   assert.equal(storageModule.load(context.storage,gardenMode).state.pets[0].id,id);
  }
  if(gardenMode==='normal')assert.equal(storageModule.load(context.storage,'demo').state.pets.length,0);
 }
 assert.equal(storageModule.load(context.storage,'normal').state.pets[0].id,catalog.starters.at(-1));
 // Duration selection replaces the panel. Keep keyboard users on the newly selected option.
 {
  const originalQuery=context.document.querySelector;
  const app=get('#app'),oldHTML=app.innerHTML;
  let html=oldHTML;
  Object.defineProperty(app,'innerHTML',{configurable:true,get:()=>html,set:value=>{
   html=value;context.document.activeElement=null; // the focused control was removed with this subtree
  }});
  const durationButton=n=>({dataset:{duration:String(n)},closest:()=>null,
   focus(){context.document.activeElement=this;}});
  let replacement=null,expected;
  context.document.querySelector=selector=>selector===`main button[data-duration="${expected}"]`
   ?(replacement=durationButton(expected)):originalQuery(selector);
  const previous=run('({sessionLimit,sessionElapsed,running})');
  for(const n of [5,15,30,0]){
   expected=n;replacement=null;
   context.document.activeElement=durationButton(n);
   clickEgg({duration:String(n)});
   assert.equal(run('sessionLimit'),n*60);
   assert.ok(replacement&&context.document.activeElement===replacement,'focus stays on the replacement duration choice');
   assert.match(html,new RegExp('data-duration="'+n+'" aria-pressed="true"'));
   assert.equal(run('running'),false);
  }
  context.sessionBeforeChoice=previous;
  run('({sessionLimit,sessionElapsed,running}=sessionBeforeChoice)');
  context.document.activeElement=null;context.document.querySelector=originalQuery;
  Object.defineProperty(app,'innerHTML',{configurable:true,writable:true,value:oldHTML});
 }
 // When disk writes fail, the warning wins over the egg toast or hatch celebration.
 const successfulSet=context.storage.setItem;
 context.storage.setItem=()=>{throw new Error('storage quota');};
 let noticeFocus=0;
 get('#garden-notice').focus=()=>noticeFocus++;
 get('#toast').textContent='';
 run('state=initialState();lockOwned=true');
 clickEgg({egg:catalog.starters[0]});
 assert.equal(run('saveBlocked'),true);
 assert.equal(noticeFocus,1);
 assert.equal(get('#toast').textContent,'');
 assert.match(get('#app').innerHTML,/id="garden-notice"[^>]*>저장 공간에 기록하지 못했어요/);
 assert.match(run('scene()'),/data-action="confirm" disabled>/);
 assert.equal(i18n.translateText(run('notice'),'en'),'Could not save progress. In Settings, choose “Save recovery file”.');
 get('#modal').innerHTML='';
 run('saveBlocked=false');
 clickEgg({action:'confirm'});
 assert.equal(run('saveBlocked'),true);
 assert.equal(noticeFocus,2);
 assert.equal(get('#modal').innerHTML,'');
 assert.equal(run('state.pets[0].id'),catalog.starters[0]); // still available for manual export
 context.storage.setItem=successfulSet;
 run('saveBlocked=false;notice=""');
 // Detail care can fail while the modal still traps focus and postpones rendering the warning.
 {
  const originalQuery=context.document.querySelector,modal=get('#modal');
  const originalShow=modal.showModal,originalClose=modal.close,originalStorage=context.storage;
  const originalDownload=context.downloadFile,originalBlob=context.Blob;
  let opened=false;
  modal.showModal=()=>{opened=true;};modal.close=()=>{opened=false;};
  context.document.querySelector=selector=>selector==='dialog[open]'?(opened?modal:null):originalQuery(selector);
  for(const quick of [false,true]){
   const baseline=domain.confirmReady(domain.selectEgg(domain.initialState(),catalog.starters[0]));
   const disk=new Map();context.storage={getItem:k=>disk.get(k)??null,setItem:(k,v)=>disk.set(k,v)};
   storageModule.persist(context.storage,baseline);
   context.careBaseline=baseline;run('state=careBaseline;saveBlocked=false;notice="";lockOwned=true;render()');
   if(!quick){run('detail(state.partner)');assert.equal(opened,true);}
   const before=noticeFocus;
   context.storage.setItem=()=>{throw new Error('quota');};
   get('#toast').textContent='';
   clickEgg(quick?{action:'quick-care'}:{care:baseline.partner});
   assert.equal(opened,false,'a modal must not hide the recovery warning');
   assert.equal(noticeFocus,before+1);
   assert.match(get('#app').innerHTML,/id="garden-notice"[^>]*>저장 공간에 기록하지 못했어요/);
   assert.equal(get('#toast').textContent,'','do not imply care was saved');
   assert.ok(!storageModule.load(context.storage,baseline.mode).state.pets[0].care?.includes('baby'));
   context.Blob=Blob;let exported;context.downloadFile=async blob=>{exported=blob;};
   clickEgg({action:'export'});
   assert.ok(domain.parseSave(await exported.text(),baseline.mode).pets[0].care.includes('baby'));
  }
  modal.showModal=originalShow;modal.close=originalClose;context.document.querySelector=originalQuery;
  context.storage=originalStorage;context.downloadFile=originalDownload;context.Blob=originalBlob;
  run('saveBlocked=false;notice=""');
 }
 // An unsaved decoration must point to recovery, not back to a now-disabled choice.
 {
  const priorStorage=context.storage, priorDownload=context.downloadFile;
  const baseline=domain.confirmReady(domain.selectEgg(domain.initialState(),catalog.starters[0]));
  baseline.pets[0].nickname="Mochi";baseline.total=420;
  const disk=new Map();context.storage={getItem:k=>disk.get(k)??null,setItem:(k,v)=>disk.set(k,v)};
  context.decorBaseline=baseline;context.Blob=Blob;
  for(const [attr,choice] of [['theme','sea'],['prop','birdhouse']]){
   const selector='button[data-'+attr+'="'+choice+'"]',focused=[];
   get(selector).focus=options=>focused.push(options?.preventScroll);
   run('state=decorBaseline;running=true;saveBlocked=false;notice=""');
   clickEgg({[attr]:choice});
   assert.deepEqual(focused,[true]);
   assert.equal(run('running'),true);
   const wanted=run('JSON.stringify(state.settings.garden)');
   run('state=decorBaseline');storageModule.persist(context.storage,baseline);
   const persisted=new Map(disk),beforeFocus=noticeFocus;
   const write=context.storage.setItem;
   context.storage.setItem=()=>{throw new Error('storage quota');};
   clickEgg({[attr]:choice});
   assert.equal(noticeFocus,beforeFocus+1,'recovery warning receives focus on '+attr+' write failure');
   assert.deepEqual(focused,[true],'disabled decoration must not receive focus');
   assert.ok(run('saveBlocked'));assert.equal(run('running'),false);
   assert.deepEqual(disk,persisted);
   assert.match(get('#app').innerHTML,/id="garden-notice"[^>]*>저장 공간에 기록하지 못했어요/);
   assert.equal(i18n.translateText(run('notice'),'en'),'Could not save progress. In Settings, choose “Save recovery file”.');
   let exported;context.downloadFile=async blob=>{exported=blob;};
   clickEgg({action:'export'});
   const recovered=domain.parseSave(await exported.text(),baseline.mode);
   assert.equal(recovered.pets[0].nickname,"Mochi");assert.equal(recovered.total,420);
   assert.equal(JSON.stringify(recovered.settings.garden),wanted);
   context.storage.setItem=write;
  }
  context.storage=priorStorage;context.downloadFile=priorDownload;
  run('saveBlocked=false;notice=""');
 }
 run('state=initialState();lockOwned=false');
 for(const id of domain.IDS){run(`detail('${id}')`);check(get('#modal').innerHTML);}
 const full=domain.initialState();full.tutorialClaimed=true;full.phase='complete';full.partner='G02';full.pets=domain.IDS.map(id=>({id,stage:'adult',nickname:'',hatchedAt:'2026-11-11T00:00:00Z',grownAt:'2026-11-11T01:00:00Z',care:['baby','adult']}));
 context.fixture=full;run('state=fixture');
 for(let habitat=0;habitat<5;habitat++){run(`guideHabitat=${habitat}`);check(run('collectionPage()'));}
 for(const id of domain.IDS){
  run(`detail('${id}')`);check(get('#modal').innerHTML);
  run(`detail('${id}','baby')`);check(get('#modal').innerHTML);
  run(`encounterPage('${id}')`);check(get('#modal').innerHTML);
  run(`state.memories=['${id}'];encounterPage('${id}')`);check(get('#modal').innerHTML);
 }

 // The daily visitor is an owned pet. Its postcard should show the same form as the garden.
 for(const form of ['baby','adult','final']){
  context.visitorPet={...full.pets.find(p=>p.id==='G02'),stage:form==='baby'?'baby':'adult',finalForm:form==='final'};
  run('state={...fixture,pets:[visitorPet],partner:visitorPet.id}');
  const garden=run('gardenPage()');
  const frame=/assets\/sprites\/([^"/]+-0[.]svg)/;
  const portrait=section=>garden.split(section)[1]?.match(frame)?.[1];
  assert.equal(portrait('class="scene-pet '),'G02-'+form+'-0.svg');
  assert.equal(portrait('class="visitor-character"'),portrait('class="scene-pet '));
  // Follow the invitation into the story, then reopen it from the notebook.
  // Both views represent this owned friend, not a manual evolution-stage preview.
  for(const collected of [false,true]){
   run(collected?'state={...state,memories:["G02"]}':'state={...state,memories:[]}');
   const journal=run('journalPage()');
   const tile=journal.match(/<button class="memory-card [^"]*" data-encounter="G02">([\s\S]*?)<\/button>/)?.[1];
   assert.equal(tile?.match(frame)?.[1],portrait('class="visitor-character"'),'memory tile uses visitor form');
   assert.match(journal,/data-detail="G01"><span class="sprite silhouette"[^>]*><img src="[^"]*G01-adult-0[.]svg"/);
   clickEgg({encounter:'G02'});
   const modal=get('#modal').innerHTML;
   assert.equal(modal.match(frame)?.[1],portrait('class="visitor-character"'),'encounter uses visitor form');
   assert.ok(modal.includes(collected?'data-action="open-journal"':'data-memory-id="G02"'));
  }
  if(form==='final'){
   run("detail('G02','adult')");
   assert.match(get('#modal').innerHTML,/data-stage="adult" aria-pressed="true"[^>]*>[\s\S]*?G02-adult-0[.]svg/);
  }
 }
 run('state=fixture');

 // Closing a visitor's story returns keyboard users to that invitation (or its notebook tile),
 // not an unrelated control that opened the previous dialog before the page was repainted.
 {
  const oldActive=context.document.activeElement;
  const selector='[data-encounter="G02"]',replacement=get(selector),oldFocus=replacement.focus;
  let restored=0;
  replacement.focus=options=>{assert.equal(options.preventScroll,true);restored++;};
  for(const [index,page] of ['garden','journal'].entries()){
   run(`page="${page}";modalReturnFocus='[data-action="help"]'`);
   const opener={dataset:{encounter:'G02'}};
   context.document.activeElement=opener;
   clickEgg(opener.dataset);
   assert.equal(get('#modal').dataset.kind,'encounter');
   context.document.activeElement={dataset:{action:'close'}};
   if(index===0)events.get('cancel')({target:{id:'modal'},preventDefault(){}});
   else clickEgg({action:'close'});
   assert.equal(restored,index+1,'focus returns to the repainted encounter opener');
   assert.equal(run('page'),page);
  }
  replacement.focus=oldFocus;context.document.activeElement=oldActive;
  run('page="garden";modalReturnFocus=null');
 }
 // Every species and evolution form reaches the shared motion view and native bridge.
 const sent=[];
 context.desktop={menu:(...args)=>sent.push(args)};
 for(const id of domain.IDS)for(const form of ['baby','adult','final']){
  run(`state.partner='${id}';state.pets=state.pets.map(p=>p.id==='${id}'?{...p,stage:'${form==='baby'?'baby':'adult'}',finalForm:${form==='final'}}:p)`);
  for(const active of [false,true]){
   run(`running=${active};previousMenu='';updateMenu()`);
   const html=run('scene()');
   assert.match(html,new RegExp(id+'-'+form+'-0.svg'));
   assert.match(html,new RegExp('data-mood="'+(active?'focus':'idle')+'"'));
   assert.equal(sent.at(-1)[2],id+'-'+form);
   assert.equal(sent.at(-1)[4],active);
  }
 }
 run('running=false');
 context.desktop=null;
 const shareStatus='dialog[open] #share-status';
 const shareAttempts=[];
 context.navigator.share=msg=>shareAttempts.push(msg);
 run('share()');
 assert.match(get('#modal').innerHTML,/data-action="share-image"/);
 assert.doesNotMatch(get('#modal').innerHTML,/data-action="share-link"|id="share-url"/);
 await run('shareLink()');
 assert.equal(shareAttempts.length,0);
 // The preview and PNG compose the visible form of each owned pet, never its nickname or focus history.
 const savedShareState=run('state');
 context.sharedPets=[
  {id:'D01',stage:'baby',nickname:'Private nickname'},
  {id:'G01',stage:'adult'},
  {id:'G02',stage:'adult',finalForm:true},
 ];
 run('state={...state,pets:sharedPets,partner:"G02",total:123456}');
 const calls=[];
 context.document.createElement=tag=>{
  assert.equal(tag,'canvas');
  const context2d={fillRect(){},fillText(text,x,y){calls.push(['text',text,x,y,this.font]);},
   drawImage(img,...box){calls.push(['sprite',new URL(img.src).pathname.split('/').at(-1),...box]);}};
  return {getContext:()=>context2d,toBlob(cb,type){calls.push(['mime',type]);cb({type});}};
 };
 context.Image=class {set src(url){this.url=url;this.onload();}get src(){return this.url;}};
 context.downloadFile=async(_blob,fileName)=>calls.push(['filename',fileName]);
 const forms=['D01-baby-0.svg','G01-adult-0.svg','G02-final-0.svg'];
 for(const cardLocale of ['en','ko']){
  context.locale=cardLocale;i18n.setLocale(cardLocale);
  calls.length=0;
  run('share()');
  const preview=get('#modal').innerHTML;
  assert.deepEqual([...preview.matchAll(/assets\/sprites\/([^"/]+-0[.]svg)/g)].map(m=>m[1]),forms);
  const caption=cardLocale==='ko'?'만난 친구 3 / 30 · 성장한 친구 2':'Friends met: 3 / 30 · Grown: 2';
  assert.ok(preview.includes('<span>'+caption+'</span>'));
  assert.doesNotMatch(preview,/Private nickname|123456/);
  await run('shareImage()');
  assert.deepEqual(calls.filter(([op])=>op==='sprite'),
   forms.map((file,i)=>['sprite',file,144+224*i,206,224,224]));
  assert.ok(calls.some(([op,text])=>op==='text'&&text===(cardLocale==='ko'?'모아몬 · 나의 작은 정원':'MOAMON · MY LITTLE GARDEN')));
  assert.deepEqual(calls.filter(([op])=>op==='text')[2],['text',caption,64,528,'bold 36px Pretendard, sans-serif']);
  assert.doesNotMatch(JSON.stringify(calls),/Private nickname|123456/);
  assert.deepEqual(calls.slice(-2),[['mime','image/png'],['filename','lorehatch-garden.png']]);
  // A single friend in its final form is still just one grown friend.
  const single=cardLocale==='ko'?'만난 친구 1 / 30 · 성장한 친구 1':'Friends met: 1 / 30 · Grown: 1';
  run('state={...state,pets:[sharedPets[2]]};share()');
  assert.ok(get('#modal').innerHTML.includes('<span>'+single+'</span>'));
  calls.length=0;
  await run('shareImage()');
  assert.equal(calls.filter(([op])=>op==='text')[2][1],single);
  run('state={...state,pets:sharedPets}');
 }
 for(const file of forms)await readFile(new URL('../assets/sprites/'+file,import.meta.url));
 run('state={...state,pets:[],partner:null};share()');
 assert.match(get('#modal').innerHTML,/assets\/sprites\/egg-0[.]svg/);
 calls.length=0;
 await run('shareImage()');
 assert.deepEqual(calls.filter(([op])=>op==='sprite'),[['sprite','egg-0.svg',368,206,224,224]]);
 for(const count of [6,7,19,20,21,29,30]){
  const ids=Array.from(run('Object.keys(content)')).slice(0,count);
  context.galleryPets=ids.map((id,i)=>({id,stage:'adult',finalForm:i%2===1,nickname:'Private nickname'}));
  run('state={...state,pets:galleryPets,partner:galleryPets[0].id};share()');
  const preview=get('#modal').innerHTML;
  const previewFiles=html=>[...html.matchAll(/assets\/sprites\/([^"/]+-0[.]svg)/g)].map(m=>m[1]);
  assert.match(preview,/data-action="share-image"/);
  assert.doesNotMatch(preview,/Private nickname|123456/);
  if(count<=6)assert.doesNotMatch(preview,/class="share-shelves"/);
  calls.length=0;
  await run('shareImage()');
  const sprites=calls.filter(([op])=>op==='sprite');
  assert.deepEqual(sprites.map(([,file])=>file),ids.map((id,i)=>id+(i%2===1?'-final-':'-adult-')+'0.svg'));
  assert.match(calls.filter(([op])=>op==='text').map(([,label])=>label).join(' '),new RegExp(count+' / 30'));
  assert.doesNotMatch(JSON.stringify(calls),/Private nickname/);
  const shelves=new Map();
  for(const [,,x,y,w,h] of sprites){
   assert.ok(x>=48 && x+w<=912 && y>=200 && y+h<=430,'keep sprites clear of the title, footer and frame');
   assert.ok(w===h && w>=64,'keep the pixel sprites recognizable at the collection limit');
   if(!shelves.has(y))shelves.set(y,[]);
   const shelf=shelves.get(y),last=shelf.at(-1);
   if(last)assert.ok(x>=last[0]+last[1]+(count>6?8:0),'leave space between sprites');
   shelf.push([x,w]);
  }
  assert.equal(shelves.size,count<=6?1:Math.max(2,Math.ceil(count/10)));
  const widths=[...shelves.values()].map(shelf=>shelf.length);
  assert.deepEqual(previewFiles(preview),sprites.map(([,file])=>file));
  if(count>6){
   const previewRows=[...preview.matchAll(/<div class="share-shelf">(.*?)<\/div>/g)].map(([,html])=>previewFiles(html).length);
   assert.deepEqual(previewRows,widths,'the preview and PNG use the same balanced shelves');
  }
  assert.ok(Math.max(...widths)-Math.min(...widths)<=1,'balance the number of sprites per shelf');
  const ys=[...shelves.keys()];
  assert.ok(ys.every((y,i)=>!i||y>=ys[i-1]+shelves.get(ys[i-1])[0][1]+8),'shelves do not overlap');
  for(const shelf of shelves.values())assert.ok(Math.abs(shelf[0][0]+shelf.at(-1)[0]+shelf.at(-1)[1]-960)<=2,'each shelf is centered');
 }
 context.oldShareState=savedShareState;
 run('state=oldShareState');
 context.locale='en';i18n.setLocale('en');
 // A sprite load failure must only suggest share options available in this build.
 context.document.createElement=tag=>{
  assert.equal(tag,'canvas');
  return {getContext:()=>({fillRect(){},fillText(){}})};
 };
 let rejectedSprites=0;
 context.Image=class {set src(url){assert.match(url,/assets\/sprites\//);rejectedSprites++;this.onerror(new Error('sprite unavailable'));}};
 clickEgg({action:'share-image'});
 await new Promise(resolve=>setImmediate(resolve));
 assert.ok(rejectedSprites>0);
 assert.equal(get(shareStatus).textContent,'Could not create the card image. Reopen this page and try again.');
 const previewHref=context.location.href;
 context.location.href='https://dayainow.github.io/lorehatch/?mode=demo#garden';
 run('share()');
 assert.match(get('#modal').innerHTML,/data-action="share-link"/);
 clickEgg({action:'share-image'});
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(get(shareStatus).textContent,'Could not create the image. Please share a link instead.');
 await run('shareLink()');
 assert.equal(shareAttempts.at(-1).url,'https://dayainow.github.io/lorehatch/');
 assert.match(get('#modal').innerHTML,/id="share-status" role="status" aria-live="polite"/);
 const nativeShare=context.navigator.share;delete context.navigator.share;
 let selectedLinks=0;
 get('#share-url').select=()=>selectedLinks++;
 context.Image=class {set src(url){this.onload();}};
 const beforeFeedback=get('#toast').textContent;
 for(const language of ['ko','en']){
  context.locale=language;i18n.setLocale(language);
  const english=language==='en';
  context.document.createElement=()=>({getContext:()=>({fillRect(){},fillText(){},drawImage(){}}),toBlob:cb=>cb(null)});
  const downloads=calls.length;
  await run('shareImage()');
  assert.equal(get(shareStatus).textContent,english?'Could not create the image. Please share a link instead.':'이미지를 만들지 못했어요. 링크 공유를 이용해 주세요.');
  assert.equal(calls.length,downloads);
  context.navigator.clipboard={writeText:async()=>{throw Error('clipboard denied');}};
  await run('shareLink()');
  assert.equal(get(shareStatus).textContent,english?'Please copy the link manually.':'공유 주소를 직접 복사해 주세요.');
  context.navigator.clipboard.writeText=async text=>assert.doesNotMatch(text,/mode=demo|#garden|Private nickname/);
  await run('shareLink()');
  assert.equal(get(shareStatus).textContent,english?'Copied the message and link.':'공유 문구와 주소를 복사했어요.');
 }
 assert.equal(selectedLinks,2);
 assert.equal(get('#toast').textContent,beforeFeedback);
 // A late clipboard failure must not select a link in a reopened dialog or replace a newer result.
 let rejectCopy;
 context.navigator.clipboard.writeText=()=>new Promise((_,reject)=>{rejectCopy=reject;});
 for(const reopen of [false,true]){
  const pending=run('shareLink()');
  if(reopen)nodes.delete(shareStatus);
  else await run('shareImage()');
  const current=get(shareStatus).textContent;
  rejectCopy(Error('late failure'));await pending;
  assert.equal(get(shareStatus).textContent,current);assert.equal(selectedLinks,2);
 }
 delete context.navigator.clipboard;context.navigator.share=nativeShare;
 context.location.href=previewHref;
 context.desktop={};
 await run('shareLink()');
 assert.equal(shareAttempts.length,2);
 assert.equal(shareAttempts.at(-1).url,'https://dayainow.github.io/lorehatch/');
 context.desktop=null;

 check(run('gardenPage()'));check(run('journalPage()'));
 run('settings()');
 const recoverySettings=get('#modal').innerHTML;
 const demoContext=vm.createContext({...context,storage:{getItem:()=>null},setInterval(){},document:{...context.document,addEventListener(){}},window:{...context.window,addEventListener(){}},location:{search:'?lang=en&mode=demo'}});
 vm.runInContext(source,demoContext);
 const demoPanel=vm.runInContext("state=confirmReady(selectEgg(state,starters[0])); focusPanel()",demoContext);
 const demoHint='체험: 다음 알은 15초, 첫 진화는 30초';
 assert.ok(demoPanel.includes(demoHint));
 assert.equal(i18n.translateText(demoHint,'en'),'Demo: later eggs take 15s · first evolution takes 30s');
 assert.match(recoverySettings,/data-action="export">복구용 진행 파일 저장<\/button>/);
 const recoveryCue='진행 기록과 설정한 별명이 담겨요. 공유할 때는 도감 카드 이미지를 사용해 주세요.';
 assert.ok(recoverySettings.includes(recoveryCue));
 assert.equal(i18n.translateText('복구용 진행 파일 저장','en'),'Save recovery file');
 assert.equal(i18n.translateText(recoveryCue,'en'),'This file includes your progress and any nicknames you set. To share, use the collection card image.');
 for(const expression of ['settings()','help()','share()','showInstall()']){run(expression);check(get('#modal').innerHTML);}

 // The bundled Windows preview keeps feedback private; regular Help still links to GitHub.
 assert.match((run('help()'),get('#modal').innerHTML),/class="secondary feedback-link"/);
 const preview=get('[data-preview-build]');
 preview.dataset={previewBuild:'test-preview'};
 const privateHelp=(run('help()'),get('#modal').innerHTML);
 assert.match(privateHelp,/체험판을 보내 준 사람에게 개인적으로/);
 assert.match(privateHelp,/복구 파일은 보내지 마세요/);
 assert.doesNotMatch(privateHelp,/feedback-link|\/issues/);
 const previewCopy=privateHelp.match(/<p>(이 Windows 체험판[^<]+)<\/p>/)[1];
 assert.match(i18n.translateText(previewCopy,'en'),/report problems privately/);
 check(privateHelp);
 preview.dataset={};

 context.desktop={companion:()=>({visible:true,size:144})};run('state.activity={enabled:true}');
 check(run('activitySettings()'));check(run('desktopSettings()'));

 // A hidden Mac garden still earns for a pet session, and suspend clears the native focus indicator.
 const focusStates=[];
 context.desktop={backgroundFocus:true,menu:(...args)=>focusStates.push(args[4])};
 context.storage.setItem=()=>{};
 const egg=domain.selectEgg(domain.initialState(),catalog.starters[0]);
 context.fixture=domain.confirmReady(egg);
 context.document.hidden=true;
 run('state=fixture; lockOwned=true');
 assert.equal(run('toggleSession()'),'started');
 check(run('quickActions()'));
 assert.match(run('quickActions()'), /data-running="true"/);
 events.get('moamon-garden-closed')();
 monotonicTime=1000;
 tick();
 assert.equal(run('state.active.progress'),1);
 assert.equal(focusStates.at(-1),true);
 events.get('lorehatch-suspend')();
 assert.equal(focusStates.at(-1),false);
 context.desktop=null;
 run('toggleSession()');
 monotonicTime=2000;
 tick();
 assert.equal(run('state.active.progress'),1);

 // Theme and decoration changes are playable without ending an active focus session.
 assert.equal(run('running'),true);
 const gardenClick=dataset=>events.get('click')({target:{closest:()=>({dataset,hasAttribute:()=>false})}});
 let editorFocused=false,editorScrolled=false;
 get('#garden-customizer summary').focus=()=>{editorFocused=true;};
 get('#garden-customizer').scrollIntoView=options=>{editorScrolled=options.behavior==='instant';};
 const petBeforeRitual=run('state.partner');
 let restoredCareFocus=0;
 get('.garden-care-actions button[data-ritual="feed"]').focus=()=>restoredCareFocus++;
 check(run('gardenCare()'));
 const ritualHeading=run('gardenCare()').match(/<span class="eyebrow">([^<]+)<\/span>/)[1];
 assert.equal(i18n.translateText(ritualHeading,'ko'),'작은 일상');
 assert.equal(i18n.translateText(ritualHeading,'en'),'LITTLE DAILY RITUALS');
 assert.equal(i18n.translateText('\uE000작은 일상\uE001','en'),'작은 일상');
 gardenClick({ritual:'feed'});
 assert.equal(get('.scene-pet').dataset.affection,run('snackByAct[petAct(state.partner)].motion'));
 assert.match(get('#garden-care-response').textContent,/munch|flutter|nibble/);
 assert.equal(restoredCareFocus,1);
 assert.match(run('gardenCare()'),/오늘 했어요/);
 gardenClick({ritual:'play'});
 assert.equal(get('.garden-care-peek').dataset.reaction,'play');
 assert.ok(get('#garden-care-response').textContent.length);
 assert.equal(run('running'),true);
 assert.equal(run('state.active.progress'),1);
 assert.equal(run('state.partner'),petBeforeRitual);
 assert.equal(run('dailyCare(state.pets[0]).length'),2);
 check(run('gardenCare()'));
 const gardenScene=run('scene()');
 assert.match(gardenScene,/data-action="decorate" aria-controls="garden-customizer"/);
 check(gardenScene);
 gardenClick({action:'decorate'});
 assert.equal(get('#garden-customizer').open,true);
 assert.equal(editorFocused,true);
 assert.equal(editorScrolled,true);
 assert.equal(run('running'),true);
 assert.equal(run('state.active.progress'),1);
 assert.match(run('decorateGarden()'),/id="garden-customizer" class="garden-customizer" open/);
 context.storage.setItem=(key,value)=>savedEggs.set(key,value);
 for(const [theme,prop] of [['sea','shell'],['winter','snowfriend'],['meadow','tulips']]){
  gardenClick({theme});
  assert.equal(run('running'),true);
  assert.equal(run('state.active.progress'),1);
  assert.match(run('scene()'),new RegExp('data-theme="'+theme+'"'));
  assert.equal(context.document.documentElement['data-garden-theme'],theme);
  run('page="journal";render()');
  assert.equal(context.document.documentElement['data-garden-theme'],theme);
  run('page="garden";render()');
  assert.ok(run('scene()').includes(prop+'.svg'));
  check(run('decorateGarden()'));
  context.themeReopened=storageModule.load(context.storage,run('mode')).state;
  assert.equal(context.themeReopened.settings.garden.theme,theme);
  run('state=themeReopened;render()');
  assert.equal(context.document.documentElement['data-garden-theme'],theme);
  const placement=()=>run('decorateGarden()').match(new RegExp('data-prop="'+prop+'"[^>]*>[^<]*<small class="prop-placement" aria-hidden="true">([^<]+)</small>'))?.[1];
  assert.equal(i18n.translateText(placement(),'en'),'Placed');
  gardenClick({prop});
  assert.equal(i18n.translateText(placement(),'en'),'Stored');
  assert.ok(!run('scene()').includes(prop+'.svg'));
  assert.match(run('decorateGarden()'),new RegExp('data-prop="'+prop+'" aria-pressed="false"'));
 }

 // Care feels optional even after a partial visit; records and controls are unchanged.
 {
  context.beforeCareCopy=run('[state, lockOwned]');
  const title='친구와 보내는 시간';
  const idle='간식을 나누거나 잠깐 같이 놀아도 좋아요.';
  const partial='함께해서 좋았어요. 이제 쉬어도 좋아요.';
  const quiet='잠시 친구 곁에 머물러요.';
  const basket='소풍 바구니에도 딸기 간식이 있어요.';
  const thanks='오늘도 다정한 시간을 보냈어요.';
  const phrases=new Map([[title,'A little time together'],[idle,'Share a snack or play together for a bit, if you like.'],[partial,'That was nice. It’s okay to take a rest.'],[quiet,'Spend a quiet moment with your friend.'],[basket,'There’s a strawberry snack in the picnic basket, too.'],[thanks,'A sweet little day together.']]);
  for(const gardenMode of ['normal','demo'])for(const meadow of [false,true])for(const writable of [false,true]){
   for(const done of [[],['feed'],['play'],['feed','play']]){
    const id=catalog.starters[0];
    const state=domain.chooseGardenTheme({...domain.initialState(gardenMode),partner:id,pets:[{id,stage:'baby',nickname:'',dailyCare:{day:context.dayKey(),done}}]},meadow?'meadow':'forest');
    const before=JSON.stringify(state);
    Object.assign(context,{careCopyFixture:state,careCopyWritable:writable});
    const html=run('state=careCopyFixture;lockOwned=careCopyWritable;gardenCare()');
    assert.equal(html.match(/<h2 id="garden-care-title">([^<]*)<\/h2>/)[1],title);
    const msg=html.match(/<p id="garden-care-response" role="status">([^<]*)<\/p>/)[1];
    const expected=done.length===2?thanks:!writable?quiet:meadow&&!done.includes('feed')?basket:done.length?partial:idle;
    assert.equal(msg,expected);
     assert.equal(i18n.translateText(msg,'en'),phrases.get(expected));
    assert.equal(i18n.translateText(title,'en'),phrases.get(title));
    assert.equal((html.match(/<small>오늘 했어요<\/small>/g)??[]).length,done.length);
    assert.equal((html.match(/data-ritual="(?:feed|play)"/g)??[]).length,2);
    check(html);
    assert.equal(JSON.stringify(state),before);
   }
  }
  run('state=beforeCareCopy[0];lockOwned=beforeCareCopy[1]');
 }

 // A visible meadow basket opens the same snack ritual, with no new reward or focus side effect.
 run('state={...state,pets:state.pets.map(p=>p.id===state.partner?{...p,dailyCare:undefined}:p)};render()');
 let basketFocused=0;
 get('button[data-picnic]').focus=()=>basketFocused++;
 assert.match(run('scene()'),/<button[^>]+data-picnic[^>]+aria-label="소풍 간식 주기"/);
 check(run('scene()'));check(run('gardenCare()'));
 gardenClick({ritual:'feed',picnic:''});
 assert.equal(get('.scene-pet').dataset.affection,'picnic');
 assert.match(get('#garden-care-response').textContent,/strawberry/);
 assert.equal(basketFocused,1);
 assert.deepEqual([...run('dailyCare(state.pets.find(p=>p.id===state.partner))')],['feed']);
 const beforePicnic=run('state');
 assert.equal(run('running'),true);
 assert.equal(run('state.active.progress'),1);
 gardenClick({ritual:'feed'});
 assert.equal(get('.scene-pet').dataset.affection,'picnic');
 assert.equal(run('state'),beforePicnic);
 run('lockOwned=false');
 assert.match(run('scene()'),/data-picnic[^>]+disabled>/);
 assert.doesNotMatch(run('gardenCare()'),/소풍 바구니에도 딸기 간식/);
 gardenClick({ritual:'feed',picnic:''});
 assert.equal(basketFocused,1);
 run('lockOwned=true');
 gardenClick({prop:'picnic'});
 assert.doesNotMatch(run('scene()'),/data-picnic|berry-bite[.]svg/);
 gardenClick({ritual:'feed',picnic:''});
 assert.equal(basketFocused,1);
 gardenClick({ritual:'feed'});
 assert.equal(get('.scene-pet').dataset.affection,run('snackByAct[petAct(state.partner)].motion'));
 // Revisit a previously decorated room without resetting its prop selection.
 gardenClick({theme:'sea'});
 assert.ok(!run('scene()').includes('shell.svg'));
 assert.ok(run('scene()').includes('lighthouse.svg'));
 assert.equal(run('state.active.progress'),1);
 assert.equal(run('running'),true);
 assert.match(run('decorateGarden()'),/data-action="finish-decorating"/);
 let sceneFocused=false,sceneScrolled=false;
 get('.scene-decorate').focus=options=>{sceneFocused=options.preventScroll;};
 get('.scene').scrollIntoView=options=>{sceneScrolled=options.behavior==='instant';};
 gardenClick({action:'finish-decorating'});
 assert.equal(get('#garden-customizer').open,false);
 assert.equal(sceneFocused,true);
 assert.equal(sceneScrolled,true);
 assert.doesNotMatch(run('decorateGarden()'),/class="garden-customizer" open/);
 assert.equal(run('state.active.progress'),1);
 assert.equal(run('running'),true);
 assert.ok(!run('scene()').includes('shell.svg'));
 gardenClick({action:'decorate'});
 gardenClick({theme:'forest'});
 assert.match(run('scene()'),/data-theme="forest"/);
 assert.equal(context.document.documentElement['data-garden-theme'],'forest');
 assert.ok(run('scene()').includes('birdhouse.svg'));
 gardenClick({prop:'birdhouse'});
 assert.ok(!run('scene()').includes('birdhouse.svg'));

 for(const [id,act,touch] of [['G02','perk','nuzzle'],['G01','flutter','flutter'],['D01','pounce','bounce']]){
  context.testPet=domain.confirmReady(domain.selectEgg(domain.initialState(),id));
  run('state=testPet');
  assert.match(run('scene()'),new RegExp('data-act="'+act+'"'));
  gardenClick({action:'pet'});
  assert.equal(get('.scene-pet').dataset.affection,touch);
 }
 // Play tells the same little story as the motion, even when the scene is not visible.
 const playFocus=[];
 get('.garden-care-actions button[data-ritual="play"]').focus=options=>playFocus.push(options.preventScroll);
 for(const [id,motion,ko,en] of [
  ['D01','wiggle','몸을 씰룩씰룩 흔들어요.','A little wiggle, then another.'],
  ['G01','flutter','사뿐히 떠올랐다가 살며시 내려와요.','A soft flutter up, then gently back down.'],
  ['G02','bounce','신이 나서 제자리에서 폴짝 뛰어요.','One happy hop straight up!'],
 ]){
  context.testPet=domain.confirmReady(domain.selectEgg(domain.initialState(),id));
  run('state={...testPet,settings:{...testPet.settings,reducedMotion:true}}');
  assert.match(run('gardenCare()'),/id="garden-care-response" role="status"/);
  const before=playFocus.length;
  for(const [lang,caption] of [['ko',ko],['en',en]]){
   context.locale=lang;i18n.setLocale(lang);
   gardenClick({ritual:'play'});
   assert.equal(get('.scene-pet').dataset.affection,motion);
   assert.equal(get('#garden-care-response').textContent,caption);
   const saved=run('JSON.stringify(state)');
   const select=context.document.querySelector;
   context.document.querySelector=key=>key==='.scene-pet'?null:select(key);
   get('#garden-care-response').textContent='';
   gardenClick({ritual:'play'});
   context.document.querySelector=select;
   assert.equal(get('#garden-care-response').textContent,caption);
   assert.equal(run('JSON.stringify(state)'),saved);
   assert.deepEqual(Array.from(run('dailyCare(state.pets[0])')),['play']);
  }
  assert.deepEqual(playFocus.slice(before),[true,true,true,true]);
 }
 for(const [id,motion,ko,en] of [
  ['G02','nuzzle','살포시 다가와 간식을 오물오물 먹어요.','They nestle close and munch on their snack.'],
  ['G01','flutter','한입 먹고 기분 좋게 살랑 떠올라요.','One bite, then a happy little flutter.'],
  ['D01','bounce','폴짝 다가와 간식을 한입 베어 물어요.','They hop over for a little nibble.'],
 ]){
  context.testPet=domain.confirmReady(domain.selectEgg(domain.initialState(),id));
  run('state={...testPet,settings:{...testPet.settings,reducedMotion:true}}');
  for(const [lang,caption] of [['ko',ko],['en',en]]){
   context.locale=lang;i18n.setLocale(lang);
   gardenClick({ritual:'feed'});
   assert.equal(get('.scene-pet').dataset.affection,motion);
   assert.equal(get('#garden-care-response').textContent,caption);
   const saved=run('JSON.stringify(state)');
   gardenClick({ritual:'feed'});
   assert.equal(run('JSON.stringify(state)'),saved);
   assert.deepEqual(Array.from(run('dailyCare(state.pets[0])')),['feed']);
  }
 }
 run('state={...fixture,settings:{...fixture.settings,garden:{theme:"invalid-theme"}}};render()');
 assert.equal(context.document.documentElement['data-garden-theme'],'forest');
 run('state=fixture');

 // The same action works from the garden, mobile quick bar, and Mac menu.
 const id=catalog.starters[0];
 run(`detail('${id}')`);
 assert.match(get('#modal').innerHTML,/data-stage="adult"[^>]*disabled/);
 check(get('#modal').innerHTML);
 run("for(let i=0;i<180 && state.phase==='raising';i++)state=earn(state, Math.min(5,targetSeconds(state)-state.active.progress))");
 assert.equal(run('state.phase'),'growth_ready');
 assert.equal(run('menuCare()[0]'),'confirm');
 assert.equal(i18n.translateText(run('menuCare()[1]'),'en'),'Evolve');
 check(run('gardenPage()'));
 assert.match(run('quickActions()'),/진화시키기/);
 events.get('click')({target:{closest:()=>({dataset:{action:'confirm'},hasAttribute:()=>false})}});
 assert.equal(run('state.pets[0].stage'),'adult');
 assert.equal(get('#modal').dataset.kind,'evolution');
 assert.match(get('#modal').innerHTML,new RegExp(id+'-baby-0'));
 assert.match(get('#modal').innerHTML,new RegExp(id+'-adult-0'));
 check(get('#modal').innerHTML);
 // Exercise the existing garden controls across local midnight, without reloading the page.
 {
  const RealDate=context.Date, select=context.document.querySelector, wallStart=new Date(2026,11,13,23,59,59,500).getTime();
  let wall=wallStart;
  context.Date=class extends Date{static now(){return wall;}};
  context.dayKey=(date=new Date(wall))=>domain.dayKey(date);
  context.dailyCare=(pet,day=context.dayKey())=>domain.dailyCare(pet,day);
  const yesterday=context.dayKey(),savedRolloverState=run('state');
  const marked=domain.recordDailyCare(domain.recordDailyCare(savedRolloverState,savedRolloverState.partner,'feed',yesterday),savedRolloverState.partner,'play',yesterday);
  context.rollState={...marked,day:yesterday,daily:120};
  for(const hidden of [false,true]){
   wall=wallStart;
   const language=hidden?'ko':'en';context.locale=language;i18n.setLocale(language);
   context.document.hidden=false;
   run("page='garden';state=rollState;running=false;petFocus=false;sessionLimit=0;sessionElapsed=0");
   const markup=run('gardenPage()');
   assert.match(markup,/id="daily">2<small>/);
   get('#daily').innerHTML='2';get('#daily-bar').style.width='previous';
   const buttons=['feed','play'].map(id=>{
    const html=markup.split('class="garden-care-actions"')[1].split('data-ritual="'+id+'"')[1].split('</button>')[0];
    let badge=html.includes('<small>')?{remove(){badge=null;}}:null;
    return {dataset:{ritual:id},querySelector:()=>badge};
   });
   assert.ok(buttons.every(b=>b.querySelector('small')));
   const section={dataset:{careDay:markup.match(/data-care-day="([^"]+)"/)?.[1]},querySelectorAll:()=>buttons}, response={textContent:'yesterday'};
   const captionSelector='#garden-care-response';
   context.document.querySelector=key=>key==='.garden-care'?section:key===captionSelector?response:select(key);
   context.document.activeElement=buttons[0];
   const previous=run('JSON.stringify(state.pets)');
   // A visible timer should earn exactly one second, never restart at midnight.
   run('running=true;lastTick=performance.now();lastWall=Date.now()');
   if(hidden){context.document.hidden=true;events.get('visibilitychange')();}
   const elapsed=run('sessionElapsed');
   const stableApp=get('#app').innerHTML;
   Object.defineProperty(get('#app'),'innerHTML',{configurable:true,get:()=>stableApp,set:()=>assert.fail('rollover replaced garden controls')});
   wall+=1000;monotonicTime+=1000;tick();
   if(hidden){
    assert.ok(buttons.every(b=>b.querySelector('small')));
    context.document.hidden=false;events.get('visibilitychange')();
   }
   assert.ok(buttons.every(b=>!b.querySelector('small')),'yesterday’s care badges should clear in the open garden');
   assert.equal(response.textContent,i18n.translateText('간식을 나누거나 잠깐 같이 놀아도 좋아요.',language));
   assert.equal(get('#daily').innerHTML,`0<small> / ${hidden?'150분':'150m'}</small>`);
   assert.equal(get('#daily-bar').style.width,`${(hidden?0:0.5)/domain.MODES.normal.cap*100}%`);
   assert.equal(run('state.daily'),hidden?120:0.5,'only earning advances the saved day');
   assert.equal(run('sessionElapsed'),elapsed+(hidden?0:1));
   assert.equal(run('running'),!hidden);
   assert.equal(run('JSON.stringify(state.pets)'),previous);
   Object.defineProperty(get('#app'),'innerHTML',{configurable:true,writable:true,value:stableApp});
   assert.equal(context.document.activeElement,buttons[0]);
   context.document.querySelector=select;context.document.activeElement=null;
  }
  context.locale='en';i18n.setLocale('en');context.dailyCare=domain.dailyCare;context.Date=RealDate;context.dayKey=domain.dayKey;context.rollState=savedRolloverState;
  run('state=rollState;running=false');
 }

 assert.match(run('collectionPage(true)'),/1차 진화/);
 run(`detail('${id}')`);
 assert.match(get('#modal').innerHTML,/data-stage="adult" aria-pressed="true"/);

 // A hidden browser tab stops earning until a successful manual restart.
 run('state=fixture;running=false;sessionLimit=0;sessionElapsed=0');
 assert.equal(run('toggleSession()'),'started');
 context.document.hidden=true;
 events.get('visibilitychange')();
 const atHide=run('[state.daily,state.active.progress,sessionElapsed].join(",")');
 monotonicTime+=60000;
 tick();
 context.document.hidden=false;
 events.get('visibilitychange')();
 tick();
 assert.equal(run('running'),false);
 assert.equal(run('[state.daily,state.active.progress,sessionElapsed].join(",")'),atHide);
 assert.match(run('gardenPage()'),/aria-describedby="session-hint"/);
 assert.match(run('quickActions()'),/aria-describedby="quick-remaining"/);
 check(run('gardenPage()'));check(run('quickActions()'));
 run('saveBlocked=true');
 assert.equal(run('toggleSession()'),'blocked');
 assert.equal(run('pausedOnTabHide'),true);
 run('saveBlocked=false');
 assert.equal(run('toggleSession()'),'started');
 assert.doesNotMatch(run('gardenPage()+quickActions()'),/탭을 떠나/);
 monotonicTime+=1000;tick();
 assert.equal(run('sessionElapsed'),1);

});
