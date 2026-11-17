"""Exercise lock, evidence, regression and mandatory-memory gates with four local tools."""
from pathlib import Path
import json,subprocess,sys
root=Path(__file__).resolve().parent.parent;results=[];owned_id=None
def call(arguments,expected=0):
 global owned_id
 p=subprocess.run([sys.executable,str(root/'tools/coordinate.py'),*arguments],cwd=root,capture_output=True,text=True,timeout=150);results.append({'args':arguments,'expected':expected,'exit':p.returncode,'passed':p.returncode==expected,'stdout':p.stdout,'stderr':p.stderr});assert p.returncode==expected,p.stderr
 if arguments[0]=='begin' and p.returncode==0:
  owned_id=json.loads((root/'tools/state/coordinator/active.json').read_text())['id']
 if arguments[0]=='finish' and p.returncode==0:
  owned_id=None
report=root/'tools/reports/phase2/workflow-gates.json'
active=root/'tools/state/coordinator/active.json'
if active.exists():
 raise RuntimeError('Existing task belongs to another operation; refusing test')
passed=False
report.write_text(json.dumps({'passed':False,'status':'running','checks':[]})+'\n')
try:
 baseline=subprocess.run([sys.executable,str(root/'tools/verify.py')],cwd=root,capture_output=True,text=True,timeout=120)
 assert baseline.returncode==0,baseline.stderr
 before=(root/'DEVELOPMENT_MEMORY.md').read_text()
 for i,tool in enumerate(['agency-agents','taste-skill','impeccable','img2threejs']):
  call(['begin',tool,'--task','Phase 2 offline cross-tool coordination smoke'])
  if i==0:
   call(['begin','taste-skill','--task','must be blocked by active task'],1)
   call(['finish','--summary','must fail without regression evidence'],1)
   proposals=root/'tools/state/proposals';proposals.mkdir(parents=True,exist_ok=True)
   bad=proposals/'foreign.json';bad.write_text(json.dumps({'files':[{'path':'tools/examples/impeccable/foreign-write.txt','content':'must be refused'}]}))
   call(['apply','--proposal',str(bad)],1)
   assert not (root/'tools/examples/impeccable/foreign-write.txt').exists()
   good=proposals/'scoped.json';good.write_text(json.dumps({'files':[{'path':'tools/examples/agency-agents/coordination-smoke.txt','content':'SCC scoped development proposal test\n'}]}))
   call(['apply','--proposal',str(good)])
   call(['finish','--summary','apply alone is not a regression test'],1)
  call(['run']);call(['check'])
  if i==0:
   file=root/'tools/examples/agency-agents/coordination-smoke.txt'
   file.write_text(file.read_text()+'Changed after check; evidence must expire.\n')
   call(['finish','--summary','must fail because evidence is stale'],1)
   call(['run']);call(['check'])
  call(['finish','--summary','Offline registered smoke and core regressions passed; model invocation not tested'])
 after=(root/'DEVELOPMENT_MEMORY.md').read_text();assert len(after)>len(before);assert not (root/'tools/state/coordinator/active.json').exists()
 passed=True
 print('PASS four-tool sequence, exclusive lock, finish gate, regressions, memory updates')
finally:
 cleanup=None
 if active.exists() and owned_id is not None and json.loads(active.read_text()).get('id')==owned_id:
  p=subprocess.run([sys.executable,str(root/'tools/coordinate.py'),'abort','--summary','Workflow test failed; stale success invalidated'],cwd=root,capture_output=True,text=True)
  cleanup={'exit':p.returncode}
 report.write_text(json.dumps({'passed':passed,'checks':results,'memory_updated':passed,'cleanup':cleanup},indent=2)+'\n')
