'use strict';
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const {DatabaseSync}=require('node:sqlite'),{test}=require('node:test');
const {openIndexStore}=require('./private-index-store.cjs');
const rev='a'.repeat(40),files={'src/example.js':'function reserve(){return 1;}'};
function fixture(fn){const dir=fs.mkdtempSync(path.join(os.tmpdir(),'scc-index-'));try{const root=path.join(dir,'store'),src=path.join(dir,'fixture.sqlite'),key=crypto.randomBytes(32);fs.mkdirSync(root,{mode:0o700});fs.closeSync(fs.openSync(src,'wx',0o600));const db=new DatabaseSync(src);db.exec("CREATE TABLE synthetic_nodes (name TEXT); INSERT INTO synthetic_nodes VALUES ('reserve')");db.close();fn({root,src,key,store:openIndexStore(root,key)})}finally{fs.rmSync(dir,{recursive:true,force:true})}}
test('sealed synthetic SQLite survives store reopen, source deletion and no reindex',()=>fixture(f=>{const s=f.store.seal(rev,files,f.src,'synthetic');assert.equal(s.reused,false);fs.unlinkSync(f.src);const r=openIndexStore(f.root,f.key).seal(rev,files,f.src,'synthetic');assert.equal(r.reused,true);const d=new DatabaseSync(r.db,{readOnly:true});assert.equal(d.prepare('SELECT name FROM synthetic_nodes').get().name,'reserve');d.close()}));
test('changed revision and content invalidate reuse',()=>fixture(f=>{f.store.seal(rev,files,f.src,'synthetic');assert.equal(f.store.lookup('b'.repeat(40),files),null);assert.equal(f.store.lookup(rev,{'src/example.js':'changed'}),null)}));
test('reject private scope and active database',()=>fixture(f=>{assert.throws(()=>f.store.seal(rev,files,f.src,'reviewed-private'),/SCOPE_DENIED/);fs.writeFileSync(f.src+'-wal','test');assert.throws(()=>f.store.seal(rev,files,f.src,'synthetic'),/ACTIVE_DB_DENIED/)}));
test('tampered database is rejected',()=>fixture(f=>{const s=f.store.seal(rev,files,f.src,'synthetic');fs.appendFileSync(s.db,'x');assert.throws(()=>f.store.lookup(rev,files),/INDEX_TAMPERED/)}));
test('wrong key rejected',()=>fixture(f=>{f.store.seal(rev,files,f.src,'synthetic');assert.throws(()=>openIndexStore(f.root,crypto.randomBytes(32)).lookup(rev,files),/MANIFEST_DENIED/)}));
test('symlink input rejected',()=>fixture(f=>{const link=f.src+'-link';fs.symlinkSync(f.src,link);assert.throws(()=>f.store.seal(rev,files,link,'synthetic'))}));
test('unsafe directory permissions refused',()=>fixture(f=>{fs.chmodSync(f.root,0o755);assert.throws(()=>openIndexStore(f.root,f.key),/STORE_DIR_DENIED/)}));
