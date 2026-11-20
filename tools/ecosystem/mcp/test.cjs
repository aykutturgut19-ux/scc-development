'use strict';
const assert=require('node:assert/strict'),{spawn}=require('node:child_process'),path=require('node:path');
const child=spawn(process.execPath,[path.join(__dirname,'server.cjs')],{env:{...process.env,SCC_MANIFEST_PATH:path.resolve(__dirname,'../manifest.json')}});
let buffer=Buffer.alloc(0);const results=[];
child.stdout.on('data',chunk=>{buffer=Buffer.concat([buffer,chunk]);while(true){const i=buffer.indexOf('\r\n\r\n');if(i<0)break;const n=Number(/Content-Length:\s*(\d+)/i.exec(buffer.subarray(0,i).toString())[1]);if(buffer.length<i+4+n)break;results.push(JSON.parse(buffer.subarray(i+4,i+4+n).toString()));buffer=buffer.subarray(i+4+n);if(results.length===3){try{assert.equal(results[0].result.serverInfo.name,'scc-readonly');assert.equal(results[1].result.tools[0].name,'scc_ecosystem_status');assert.equal(JSON.parse(results[2].result.content[0].text).total,20);console.log('SCC_MCP_STDIO_PASS initialize tools/list tools/call inventory=20')}catch(e){console.error(e);process.exitCode=1}child.kill()}}});
function send(id,method,params={}){const b=Buffer.from(JSON.stringify({jsonrpc:'2.0',id,method,params}));child.stdin.write('Content-Length: '+b.length+'\r\n\r\n');child.stdin.write(b)}
send(1,'initialize');send(2,'tools/list');send(3,'tools/call',{name:'scc_ecosystem_status',arguments:{}});
setTimeout(()=>{if(results.length<3){console.error('TIMEOUT');process.exitCode=1;child.kill()}},3000).unref();
