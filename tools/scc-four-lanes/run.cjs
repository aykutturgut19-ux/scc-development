#!/usr/bin/env node
'use strict';
const fs=require('node:fs'),path=require('node:path');
const root=process.cwd();
const mode=process.argv[2]||'audit';
const output=process.env.GITHUB_STEP_SUMMARY||'/tmp/scc-four-lanes-summary.md';
function append(s){fs.appendFileSync(output,s+'\n');console.log(s)}
function safe(s){return String(s??'').replace(/[\r\n|]/g,' ').slice(0,160)}
async function github(url){const r=await fetch('https://api.github.com'+url,{headers:{Authorization:'Bearer '+process.env.GITHUB_TOKEN,Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'}});if(!r.ok)throw Error('GitHub '+r.status);return r.json()}
async function worker(){
 if(!process.env.GITHUB_TOKEN)throw Error('GitHub token missing');
 const issues=await github('/repos/aykutturgut19-ux/scc-development/issues?state=open&per_page=30');
 const tasks=issues.filter(i=>!i.pull_request).map(i=>({id:i.number,title:safe(i.title),url:i.html_url}));
 append('## Development worker — read-only task intake\n'+(tasks.length?tasks.map(t=>'- #'+t.id+' '+t.title).join('\n'):'No open tasks'));
 append('No autonomous code edits: external LLM credential and safe scoped task runner must be verified before enabling PR writes.');
}
function design(){
 const p='tools/examples/agency-agents/scc-master-dashboard-integration/phase4/index.html';
 const html=fs.readFileSync(path.join(root,p),'utf8');
 const checks={viewport:/name="viewport"/.test(html),mobileBreakpoint:/max-width:480px/.test(html),reducedMotion:/prefers-reduced-motion/.test(html),keyboardFocus:/:focus-visible/.test(html),touchTargets:/min-height:44px/.test(html)};
 append('## Design audit\n'+Object.entries(checks).map(([k,v])=>'- '+k+': '+(v?'PASS':'FAIL')).join('\n'));
 if(Object.values(checks).some(v=>!v))append('Design findings require review; audit completed without claiming full compliance.');
}
async function analyst(){
 const token=process.env.SCC_NOTION_READ_TOKEN;
 if(!token){append('## CRM analyst\nBLOCKED: read-only Notion integration token not configured. No fabricated counts.');return}
 const id=process.env.SCC_NOTION_KPI_PAGE_ID||'41722dadc33a813d8bafd0cf86cfa787';
 const r=await fetch('https://api.notion.com/v1/pages/'+encodeURIComponent(id),{headers:{Authorization:'Bearer '+token,'Notion-Version':'2022-06-28'}});
 if(!r.ok){append('## CRM analyst\nBLOCKED: Notion API HTTP '+r.status);process.exitCode=1;return}
 const page=await r.json(),properties=page.properties||{};
 const number=k=>properties[k]?.number??null;
 append('## CRM analyst — Notion live read-only KPI\n- Target: '+safe(number('Hedef'))+'\n- Recorded: '+safe(number('Gerçekleşen'))+'\n- Source page: '+id+'\n- Retrieved live; this is a KPI-card field, not independently reconciled visit records.');
}
function security(){
 const files=['tools/examples/agency-agents/scc-master-dashboard-integration/phase4/api/metrics.js','tools/examples/agency-agents/scc-master-dashboard-integration/phase4/api.test.cjs'];
 for(const f of files){if(!fs.existsSync(f))throw Error('Missing '+f)}
 const code=fs.readFileSync(files[0],'utf8');
 const tests=fs.readFileSync(files[1],'utf8');
 const checks={noWrites:/req.method!=='GET'/.test(code),privateNoStore:/private, no-store/.test(code),completedPeriodGate:/isCompleted&&m&&/.test(code),plannedVisitRegression:/Planlanan ziyaret/.test(tests)};
 append('## Security and regression review\n'+Object.entries(checks).map(([k,v])=>'- '+k+': '+(v?'PASS':'FAIL')).join('\n'));
 if(Object.values(checks).some(v=>!v))append('Security findings require review; audit completed without claiming full compliance.');
}
(async()=>{append('# SCC four-lane autonomous audit');if(mode==='worker')await worker();else if(mode==='design')design();else if(mode==='analyst')await analyst();else if(mode==='security')security();else throw Error('Unknown mode')})().catch(e=>{console.error(e.message);process.exitCode=1});
