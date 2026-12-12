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
