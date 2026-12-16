import test from 'node:test';
import assert from 'node:assert/strict';
import {access,readFile} from 'node:fs/promises';

const luminance=(hex)=>hex.slice(1).match(/../g).map(pair=>parseInt(pair,16)/255)
 .map(s=>s<=.04045?s/12.92:((s+.055)/1.055)**2.4)
 .reduce((sum,v,i)=>sum+v*[.2126,.7152,.0722][i],0);
const contrast=(a,b)=>{const values=[luminance(a),luminance(b)].sort((x,y)=>y-x);return (values[0]+.05)/(values[1]+.05);};

test('garden window palettes keep themed text and focus rings readable',async()=>{
 const css=await readFile(new URL('../app/style.css',import.meta.url),'utf8');
 const stationery=css.split('/* Stationery for each garden.')[1];
 const palettes=[...stationery.matchAll(/:root(?:\[data-garden-theme="([^"]+)"\])?\s*\{([^}]+)\}/g)]
  .filter(([, , body])=>body.includes('--trim-motif'));
 assert.deepEqual(palettes.map(([,theme])=>theme??'forest'),['forest','sea','winter','meadow']);
 for(const [,name,decl] of palettes){
  const vars=Object.fromEntries([...decl.matchAll(/--trim-([\w-]+):(#[a-f\d]{6})/g)].map(([,key,value])=>[key,value]));
  const label=name??'forest';
  for(const fill of ['accent','strong'])assert.ok(contrast('#fffaf2',vars[fill])>=4.5,label+'/'+fill);
  assert.ok(contrast(vars.accent,vars.wash)>=3,label+' selected edge');
  for(const fill of ['paper','card','wash']){
   assert.ok(contrast(vars.strong,vars[fill])>=4.5,label+'/'+fill+' text');
   assert.ok(contrast(vars.focus,vars[fill])>=3,label+'/'+fill+' focus');
  }
  const motif=decl.match(/--trim-motif:url\('([^']+)'\)/)?.[1];
  assert.ok(motif,label);
  await access(new URL(motif,new URL('../app/style.css',import.meta.url)));
 }
});

test('garden scene focus has two edges for light and dark art',async()=>{
 const css=await readFile(new URL('../app/style.css',import.meta.url),'utf8');
 const gardenRule=/:root\[data-garden-theme\] \.scene :is\(button,a\):focus-visible \{/;
 const [,gold]=css.match(new RegExp(gardenRule.source+'outline-color:(#[a-f0-9]{6})'))??[];
 const [,green]=css.match(new RegExp(gardenRule.source+'box-shadow:0 0 0 8px (#[a-f0-9]{6})'))??[];
 assert.ok(gold&&green);
 assert.ok(contrast(gold,green)>=3);
 // Source palette samples; not a contrast scan of the rendered viewport.
 for(const snow of ['#dfeef0','#e2ecf1','#9db7cf'])assert.ok(contrast(green,snow)>=3);
 assert.ok(contrast(gold,'#163c39')>=3);
 assert.match(css,/box-shadow:none;outline-color:Highlight/);
});

test('selected garden controls retain their own mark alongside keyboard focus',async()=>{
 const css=await readFile(new URL('../app/style.css',import.meta.url),'utf8');
 const pressed=/\.garden-theme-list button\[aria-pressed=true\],\s*\.garden-prop-list button\[aria-pressed=true\]\s*\{([^}]+)\}/g;
 const rules=[...css.matchAll(pressed)].map(([,body])=>body);
 // Focus owns the outer outline; selecting a button must never compete for that property.
 assert.ok(rules.length>=2);
 assert.ok(rules.every(body=>!/(?:^|[;\s])outline(?:-color|-offset)?:/.test(body)));
 assert.ok(rules.some(body=>/box-shadow:inset 0 0 0 2px var\(--trim-accent\)/.test(body)));
 assert.match(css,/\.garden-customizer :is\(button,summary\):focus-visible\s*\{outline:3px solid [^;]+;outline-offset:[1-9]\d*px/);
 // High-contrast modes can suppress shadows: a pressed label still needs a non-color cue.
 assert.match(css,/@media\s*\(forced-colors:active\)\s*\{\s*\.garden-customizer button\[aria-pressed=true\]\s*\{[^}]*text-decoration:underline/);
});

test('shore crab movement is decorative, quiet during focus, and opt-out aware',async()=>{
 const css=await readFile(new URL('../app/style.css',import.meta.url),'utf8');
 const gate='body:not(.reduce-motion) .scene[data-theme="sea"]:has(.scene-pet[data-mood="idle"]) .scene-props > img[src$="/crab.svg"]';
 const rule=css.slice(css.indexOf(gate),css.indexOf('}',css.indexOf(gate)));
 assert.ok(css.includes('@media (prefers-reduced-motion: no-preference) {\n  '+gate));
 assert.match(rule,/animation: shore-crab-steps 14s steps\(2, end\) infinite/);
 assert.equal((css.match(/animation:\s*shore-crab-steps\b/g)??[]).length,1);
});

test('narrow first hatch keeps its cue and size toggle in separate flow rows',async()=>{
 const css=await readFile(new URL('../app/style.css',import.meta.url),'utf8');
 // At 320px the old 37% anchor put the 110px shell + cue below the
 // 216px scene (198px compact), behind the absolutely positioned footer.
 const scope='.scene:has(> .first-hatch-target)';
 const mobile=css.split('@media (max-width:540px) {').find(block=>block.includes(scope));
 assert.ok(mobile,'narrow first hatch must reserve space for the cue');
 const rule=selector=>mobile.split(scope+selector+' {')[1]?.split('}')[0]??'';
 assert.match(rule(''),/display:grid/);
 assert.match(rule(''),/aspect-ratio:auto/);
 assert.ok(parseFloat(rule('').match(/gap:([\d.]+)px/)?.[1])>=8,'room for the focus edge');
 const rows=rule(' > :is(.scene-top,.first-hatch-target,.scene-bottom)');
 assert.match(rows,/position:relative/);
 assert.match(rows,/inset:auto/);
 assert.match(rows,/transform:none/);
 assert.match(rule(' .pet-tag'),/white-space:normal/);
});
