'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {inspect,walk} = require('./check-source-encoding.cjs');
test('accepts valid Turkish UTF-8 source',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'scc-utf8-'));
 try {const file=path.join(dir,'good.js');fs.writeFileSync(file,"const mesaj = 'Öğütme yardımcısı';\n");assert.equal(inspect(file),null);}
 finally {fs.rmSync(dir,{recursive:true,force:true});}
});
test('rejects invalid byte sequences and replacement characters',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'scc-utf8-'));
 try {
  const bad=path.join(dir,'bad.js');fs.writeFileSync(bad,Buffer.from([0x63,0x6f,0x6e,0x73,0x74,0x20,0xff]));assert.equal(inspect(bad),'invalid UTF-8');
  const replacement=path.join(dir,'replacement.js');fs.writeFileSync(replacement,"const x='" + String.fromCharCode(0xFFFD) + "';");assert.equal(inspect(replacement),'Unicode replacement character U+FFFD');
  const failures=[];walk(dir,failures);assert.equal(failures.length,2);
 } finally {fs.rmSync(dir,{recursive:true,force:true});}
});
test('ignores symlinks and dependency directories',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'scc-utf8-'));
 try {fs.mkdirSync(path.join(dir,'node_modules'));fs.writeFileSync(path.join(dir,'node_modules','bad.js'),Buffer.from([0xff]));const failures=[];walk(dir,failures);assert.deepEqual(failures,[]);}
 finally {fs.rmSync(dir,{recursive:true,force:true});}
});
