#!/usr/bin/env node
// Read-only fixed-resource connection checks. Never print tokens or response bodies.
const checks=[
 ['notion','NOTION_TOKEN','https://api.notion.com/v1/pages/41a22dadc33a81cf83f7cad29d046781',{'Notion-Version':'2022-06-28'}],
 ['vercel','VERCEL_TOKEN','https://api.vercel.com/v9/projects/prj_GzuV4gUW2DfIP6qiDNPGiOEvKGAD?teamId=team_6wpSLEAfsRAZkNVrMjYqGpoV',{}]
];
for (const [name,key,url,headers] of checks) {
 const token=process.env[key];
 if(!token){console.log(name+'=credential_missing');continue;}
 try {
 const r=await fetch(url,{headers:{...headers,Authorization:'Bearer '+token},redirect:'error',signal:AbortSignal.timeout(12000)});
 console.log(name+'='+(r.ok?'reachable':'http_'+r.status));
 await r.body?.cancel();
 } catch {console.log(name+'=network_or_timeout');}
}
