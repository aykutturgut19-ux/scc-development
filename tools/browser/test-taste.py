from pathlib import Path
import json,subprocess,os
root=Path(__file__).resolve().parents[2];reports=root/'tools/reports/phase2';results=[]
env=dict(os.environ,CHROME_PATH=str(root/'tools/browser/chrome-safe'))
for label,file in [('baseline','index.html'),('negative','bad.html')]:
 command=['node',str(root/'tools/sources/taste-skill/skills/taste-skill/assets/layout/check.mjs'),'--url',str(root/'tools/examples/taste'/file),'--sizes','1440x900,390x844','--profile','/tmp/scc-layout-'+label,'--json']
 p=subprocess.run(command,env=env,cwd=root/'tools/examples/taste',capture_output=True,text=True,timeout=90);(reports/('taste-layout-'+label+'.json')).write_text(p.stdout);(reports/('taste-layout-'+label+'.stderr')).write_text(p.stderr)
 data=json.loads(p.stdout) if p.stdout else [];results.append({'test':'layout-'+label,'exit':p.returncode,'checked_viewports':len(data),'overflow_detected':any(d.get('overflowX') for d in data),'findings':sum(len(d.get('findings',[])) for d in data),'operational':p.returncode in (0,1) and len(data)==2})
command=['node',str(root/'tools/sources/taste-skill/skills/taste-skill/scripts/consistency.mjs'),str(root/'tools/examples/taste/bad.html'),'--widths','1440,390','--quick','--profile','/tmp/scc-consistency-phase2','--out',str(root/'tools/artifacts/taste-consistency'),'--json']
p=subprocess.run(command,env=env,cwd=root/'tools/examples/taste',capture_output=True,text=True,timeout=150);(reports/'taste-consistency-negative.json').write_text(p.stdout);(reports/'taste-consistency-negative.stderr').write_text(p.stderr);results.append({'test':'consistency-negative','exit':p.returncode,'operational':p.returncode in (0,1),'quick_mode':True})
(reports/'taste-summary.json').write_text(json.dumps(results,indent=2)+'\n');print(json.dumps(results,indent=2))
