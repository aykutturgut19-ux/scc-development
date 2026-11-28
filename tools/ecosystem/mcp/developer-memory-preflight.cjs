'use strict';
// Model-free developer adapter. Output is limited to the one authenticated context.
const fs=require('node:fs');
const {get}=require('./local-worker-service.cjs');
async function main(){
 const [role,socket,keyFile,permitFile]=process.argv.slice(2);
 if(!['aider','codex'].includes(role))throw Error('ROLE_DENIED');
 const read=(p,max)=>{
  const fd=fs.openSync(p,fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW);
  try{const s=fs.fstatSync(fd);if(!s.isFile()||s.uid!==process.getuid()||s.nlink!==1||(s.mode&0o077)||s.size>max)throw Error('INPUT_DENIED');return fs.readFileSync(fd)}finally{fs.closeSync(fd)}
 };
 const key=read(keyFile,32),permit=JSON.parse(read(permitFile,4096));if(key.length!==32)throw Error('KEY_DENIED');
 const c=await get(socket,key,role,permit);
 if(c.role!==role||c.scope!=='synthetic'||c.modelDispatch!==false||c.nativeExecution!==false||!Array.isArray(c.snippets)||!c.snippets.length)throw Error('CONTEXT_DENIED');
 console.log(JSON.stringify(c));
}
main().catch(()=>{console.error('CONTEXT_DENIED');process.exitCode=1});
