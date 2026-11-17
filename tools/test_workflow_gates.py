"""Exercise lock, evidence, regression and mandatory-memory gates with four local tools."""
from pathlib import Path
import json,subprocess,sys
root=Path(__file__).resolve().parent.parent;results=[]
def call(arguments,expected=0):
 p=subprocess.run([sys.executable,str(root/'tools/coordinate.py'),*arguments],cwd=root,capture_output=True,text=True,timeout=150);results.append({'args':arguments,'expected':expected,'exit':p.returncode,'passed':p.returncode==expected,'stdout':p.stdout,'stderr':p.stderr});assert p.returncode==expected,p.stderr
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
(root/'tools/reports/phase2/workflow-gates.json').write_text(json.dumps({'passed':all(r['passed'] for r in results),'checks':results,'memory_updated':True},indent=2)+'\n');print('PASS four-tool sequence, exclusive lock, finish gate, regressions, memory updates')
