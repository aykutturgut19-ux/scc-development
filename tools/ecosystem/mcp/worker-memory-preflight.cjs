'use strict';
// Explicit models-disabled worker boundary; never calls existing AI mode.
const fs=require('node:fs'),path=require('node:path');
const {get}=require('./local-worker-service.cjs');
const {verifyEvidence}=require('./evidence-consumers.cjs');
async function main(role,args){
 if(args.length!==3)throw Error('usage: socket key-file permit-file');
 const [socket,keyFile,permitFile]=args;
 const readPrivate=(p,limit)=>{
  const fd=fs.openSync(p,fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW);
  try{const s=fs.fstatSync(fd);if(!s.isFile()||s.uid!==process.getuid()||s.nlink!==1||(s.mode&0o077)||s.size>limit)throw Error('PRIVATE_INPUT_DENIED');return fs.readFileSync(fd)}finally{fs.closeSync(fd)}
 };
 const key=readPrivate(keyFile,32);if(key.length!==32)throw Error('KEY_DENIED');
 const permit=JSON.parse(readPrivate(permitFile,4096));
 const ctx=await get(socket,key,role,permit);
 const b=permit.body;
 const out=verifyEvidence(ctx,role,{taskId:b.taskId,run:b.run,revision:b.revision,indexKey:b.indexKey,taskFingerprint:b.fingerprint,attempt:b.attempt});
 // Explicitly not an AI approval, queue routing decision, or publication authorization.
 console.log(JSON.stringify(out));
}
module.exports={main};
