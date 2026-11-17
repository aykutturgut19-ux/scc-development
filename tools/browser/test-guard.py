from pathlib import Path
import json,subprocess
root=Path(__file__).resolve().parents[2];guard=root/'tools/browser/chrome-safe';tests=[]
for flag in ['--no-sandbox','--no-sandbox=true','--disable-setuid-sandbox','--disable-web-security','--disable-gpu-sandbox','--ignore-certificate-errors']:
 p=subprocess.run([str(guard),flag],capture_output=True,text=True,timeout=10);tests.append({'flag':flag,'exit':p.returncode,'passed':p.returncode!=0 and 'refused' in p.stderr})
p=subprocess.run([str(guard),'--version'],capture_output=True,text=True,timeout=20);tests.append({'test':'verified browser version','exit':p.returncode,'passed':p.returncode==0 and '159.0.8154.6' in p.stdout})
result={'passed':all(t['passed'] for t in tests),'tests':tests};(root/'tools/reports/phase2/browser-guard.json').write_text(json.dumps(result,indent=2)+'\n');print(result)
raise SystemExit(0 if result['passed'] else 1)
