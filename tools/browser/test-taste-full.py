from pathlib import Path
import json,os,signal,subprocess
root=Path(__file__).resolve().parents[2];reports=root/'tools/reports/phase2'
command=['node',str(root/'tools/sources/taste-skill/skills/taste-skill/scripts/consistency.mjs'),str(root/'tools/examples/taste/index.html'),'--widths','1440,390','--profile','/tmp/scc-consistency-phase2-full','--out',str(root/'tools/artifacts/taste-full'),'--json']
p=subprocess.Popen(command,cwd=root/'tools/examples/taste',env=dict(os.environ,CHROME_PATH=str(root/'tools/browser/chrome-safe')),stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True,start_new_session=True)
try:
 stdout,stderr=p.communicate(timeout=300);result={'exit':p.returncode,'operational':p.returncode in (0,1),'quick_mode':False,'timeout':False}
except subprocess.TimeoutExpired:
 os.killpg(p.pid,signal.SIGTERM)
 try:stdout,stderr=p.communicate(timeout=5)
 except subprocess.TimeoutExpired:os.killpg(p.pid,signal.SIGKILL);stdout,stderr=p.communicate()
 result={'exit':p.returncode,'operational':False,'quick_mode':False,'timeout':True}
(reports/'taste-consistency-full.json').write_text(stdout);(reports/'taste-consistency-full.stderr').write_text(stderr)
if stdout.strip():
 try:
  data=json.loads(stdout);result.update(counts=data.get('counts'),notChecked=data.get('notChecked'))
 except ValueError:result['operational']=False
(reports/'taste-full-summary.json').write_text(json.dumps(result,indent=2)+'\n');print(result)
