import test from 'node:test';
import assert from 'node:assert/strict';
import {publicURL,shareText,shareableURL} from '../app/share.mjs';
test('sharing strips private queries and fragments while preserving project path',()=>{
 const url='https://dayainow.github.io/lorehatch/?mode=demo&nickname=private#secret';
 assert.equal(publicURL(url),'https://dayainow.github.io/lorehatch/');
 assert.ok(!shareText(url).includes('private'));assert.ok(!shareText(url).includes('secret'));
});

test('an installed loopback preview never produces a shareable browser URL',()=>{
 for(const url of ['http://localhost:4187/?mode=demo','http://LOCALHOST.:4187/','http://127.0.0.1:4187/','http://[::1]:4187/','https://test.localhost/','file:///tmp/moamon/index.html']){
  assert.equal(shareableURL(url),null,url);
 }
 assert.equal(shareableURL('https://dayainow.github.io/lorehatch/?mode=demo#test'),'https://dayainow.github.io/lorehatch/');
});
