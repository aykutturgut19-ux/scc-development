'use strict';
const fs=require('node:fs'),path=require('node:path');
const gate=require('../evidence-gate.cjs');
const file=process.env.SCC_MANIFEST_PATH||path.resolve(__dirname,'../manifest.json');
let buffer=Buffer.alloc(0);
function reply(id,result,error){const msg={jsonrpc:'2.0',id};if(error)msg.error=error;else msg.result=result;const b=Buffer.from(JSON.stringify(msg));process.stdout.write('Content-Length: '+b.length+'\r\n\r\n');process.stdout.write(b)}
function handle(q){if(q?.jsonrpc!=='2.0'||!q.method||q.id===undefined)return;
if(q.method==='initialize')return reply(q.id,{protocolVersion:'2024-11-05',capabilities:{tools:{}},serverInfo:{name:'scc-readonly',version:'0.1.0'}});
if(q.method==='ping')return reply(q.id,{});
if(q.method==='tools/list')return reply(q.id,{tools:[{name:'scc_ecosystem_status',description:'Read-only SCC inventory',inputSchema:{type:'object',properties:{},additionalProperties:false}},{name:'scc_ecosystem_plan',description:'Read-only role-specific readiness; never dispatch',inputSchema:{type:'object',properties:{profile:{type:'string'}},required:['profile'],additionalProperties:false}}]});
if(q.method==='tools/call'){try{const m=gate.load(file),name=q.params?.name,args=q.params?.arguments||{};let out;if(name==='scc_ecosystem_status'&&Object.keys(args).length===0)out=gate.status(m);else if(name==='scc_ecosystem_plan'&&Object.keys(args).length===1)out=gate.plan(m,args.profile);else return reply(q.id,null,{code:-32602,message:'Unknown tool or arguments'});return reply(q.id,{content:[{type:'text',text:JSON.stringify(out)}]})}catch{return reply(q.id,null,{code:-32603,message:'Manifest or profile unavailable'})}}
reply(q.id,null,{code:-32601,message:'Method not found'})}
process.stdin.on('data',chunk=>{buffer=Buffer.concat([buffer,chunk]);while(true){const i=buffer.indexOf('\r\n\r\n');if(i<0)break;const match=/Content-Length:\s*(\d+)/i.exec(buffer.subarray(0,i).toString());if(!match){buffer=Buffer.alloc(0);break}const n=Number(match[1]);if(n>1048576){process.stdin.pause();process.exitCode=1;break}if(buffer.length<i+4+n)break;const body=buffer.subarray(i+4,i+4+n);buffer=buffer.subarray(i+4+n);try{handle(JSON.parse(body.toString()))}catch{reply(null,null,{code:-32700,message:'Parse error'})}}});
