'use strict';
// Read-only synthetic bundle server. No raw native engine, filesystem selector or model API.
const fs=require('node:fs'),readline=require('node:readline');
const ctx=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
if(ctx.scope!=='synthetic'||ctx.role!=='codex'||ctx.modelDispatch!==false||ctx.nativeExecution!==false)process.exit(1);
const send=x=>process.stdout.write(JSON.stringify(x)+'\n');
const tool={name:'scc_claimed_context',description:'Return the bounded synthetic code context for this single claimed task.',inputSchema:{type:'object',properties:{},additionalProperties:false},annotations:{readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false}};
readline.createInterface({input:process.stdin,crlfDelay:Infinity}).on('line',line=>{
 let m;try{m=JSON.parse(line)}catch{return}
 if(m.id===undefined)return;
 let result;
 if(m.method==='initialize')result={protocolVersion:m.params?.protocolVersion||'2024-11-05',capabilities:{tools:{}},serverInfo:{name:'scc-claimed-context',version:'1.0.0'}};
 else if(m.method==='tools/list')result={tools:[tool]};
 else if(m.method==='tools/call'&&m.params?.name===tool.name&&Object.keys(m.params?.arguments||{}).length===0)result={content:[{type:'text',text:JSON.stringify(ctx)}]};
 else if(m.method==='ping')result={};
 else{send({jsonrpc:'2.0',id:m.id,error:{code:-32601,message:'not allowed'}});return}
 send({jsonrpc:'2.0',id:m.id,result});
});
