'use strict';
// Local authenticated transport. Synthetic only; no remote listener or model API.
// Trusted task grants and role keys are provisioned by the coordinator, never by clients.
const net=require('node:net'),crypto=require('node:crypto'),fs=require('node:fs'),path=require('node:path');
const roles=['aider','codex','pullfrog','ai-auditor'];
const mac=(key,b)=>crypto.createHmac('sha256',key).update(JSON.stringify(b)).digest('hex');
const same=(a,b)=>typeof a==='string'&&/^[a-f0-9]{64}$/.test(a)&&crypto.timingSafeEqual(Buffer.from(a,'hex'),Buffer.from(b,'hex'));
function request(key,role,permit){const body={role,permit};return {body,signature:mac(key,body)}}
function listen({dir,coordinator,keys,loadTrusted,allowedRole=null}){
 if(allowedRole!==null&&!roles.includes(allowedRole))throw Error('ROLE_DENIED');
 const st=fs.lstatSync(dir);if(!st.isDirectory()||st.isSymbolicLink()||(st.mode&0o077)||st.uid!==process.getuid()||fs.realpathSync(dir)!==path.resolve(dir))throw Error('SOCKET_DIR_DENIED');
 if(!roles.every(r=>Buffer.isBuffer(keys[r])&&keys[r].length===32)||new Set(roles.map(r=>keys[r].toString('hex'))).size!==4)throw Error('ROLE_KEYS_DENIED');
 const socket=path.join(dir,'worker.sock');if(fs.existsSync(socket))throw Error('SOCKET_EXISTS');
 let active=0;
 const server=net.createServer(conn=>{
  if(active>=8){conn.destroy();return}active++;conn.once('close',()=>active--);conn.on('error',()=>{});conn.setTimeout(3000,()=>conn.destroy());
  let buf=Buffer.alloc(0),done=false;
  conn.on('data',chunk=>{
   if(done)return;
   buf=Buffer.concat([buf,chunk]);if(buf.length>8192){done=true;conn.destroy();return}
   const i=buf.indexOf(10);if(i<0)return;done=true;
   try{
    if(i!==buf.length-1)throw Error('FRAME_DENIED');
    const q=JSON.parse(buf.subarray(0,i).toString('utf8')),b=q.body;
    if(!b||!roles.includes(b.role)||(allowedRole!==null&&b.role!==allowedRole)||!same(q.signature,mac(keys[b.role],b)))throw Error('AUTH_DENIED');
    const t=loadTrusted(); // server-owned snapshot and ledger
    const context=coordinator.consume(t.ledger,b.permit,{files:t.files,receipt:t.receipt},b.role);
    conn.end(JSON.stringify({ok:true,context})+'\n');
   }catch{conn.end('{"ok":false,"error":"DENIED"}\n')}
  });
 });
 return new Promise((resolve,reject)=>{server.once('error',reject);server.listen(socket,()=>{fs.chmodSync(socket,0o600);resolve({socket,close:()=>new Promise((r,j)=>server.close(e=>e?j(e):r()))})})});
}
function get(socket,key,role,permit){
 return new Promise((resolve,reject)=>{
  const s=net.createConnection(socket),q=JSON.stringify(request(key,role,permit))+'\n';let buf=Buffer.alloc(0);
  s.setTimeout(4000,()=>s.destroy(Error('TIMEOUT')));s.once('error',reject);s.once('connect',()=>s.write(q));
  s.on('data',b=>{buf=Buffer.concat([buf,b]);if(buf.length>8192)s.destroy(Error('LIMIT'))});
  s.once('end',()=>{try{const r=JSON.parse(buf.toString('utf8'));if(!r.ok)throw Error('DENIED');resolve(r.context)}catch(e){reject(e)}});
 });
}
module.exports={listen,get};
