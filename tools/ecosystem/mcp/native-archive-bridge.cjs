'use strict';
// Native graph archive bridge. Only the synthetic accepted fixture; no private data or uploads.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const {openIndexStore}=require('./private-index-store.cjs');
const [mode,root,keyFile,revision,sourceFile,db]=process.argv.slice(2);
const key=fs.readFileSync(keyFile);assert.equal(key.length,32);
const files={'example.js':fs.readFileSync(sourceFile,'utf8')};
const store=openIndexStore(root,key);
if(mode==='seal'){
 const s=store.seal(revision,files,db,'synthetic');assert.equal(s.reused,false);
 console.log('REAL_NATIVE_GRAPH_SEALED bytes='+s.bytes);
}else if(mode==='restore'){
 const s=store.seal(revision,files,path.join(root,'absent-input.sqlite'),'synthetic');
 assert.equal(s.reused,true);
 assert.equal(store.lookup('f'.repeat(40),files),null);
 assert.equal(store.lookup(revision,{'example.js':files['example.js']+'changed'}),null);
 fs.copyFileSync(s.db,db,fs.constants.COPYFILE_EXCL);fs.chmodSync(db,0o600);
 console.log('REAL_NATIVE_GRAPH_RESTORED_WITHOUT_INDEX');
}else throw Error('MODE_DENIED');
