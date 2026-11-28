#!/usr/bin/env python3
"""Run the 12 registered cache-dependent checks; never turn setup failures into passes."""
import json, os, pathlib, shutil, signal, subprocess, sys, time
ROOT=pathlib.Path(__file__).resolve().parents[2]
P=ROOT/'tools/reports/phase2'
REPORTS={
 'browser-guard':('tools/browser/test-guard.py','browser-guard.json'),
 'impeccable-browser':('tools/browser/test-impeccable.py','impeccable-browser-summary.json'),
 'taste-full':('tools/browser/test-taste-full.py','taste-full-summary.json'),
 'taste-layout':('tools/browser/test-taste.py','taste-summary.json'),
 'three-animation':('tools/browser/test-three.mjs','img-render-animation.json'),
 'visual-layout':('tools/browser/test-visual.mjs','taste-visual.json'),
 'synthetic-dashboard-browser':('tools/examples/agency-agents/scc-master-dashboard-integration/browser.test.mjs',None),
 'legacy-phase4-browser':('tools/examples/agency-agents/scc-master-dashboard-integration/phase4/browser.test.mjs',None),
 'current-dashboard-browser':('tools/scc-gateway/test-dashboard-browser.mjs',None),
 'coordinator-isolation':('tools/test_coordination.py','coordinator-isolation.json'),
 'offline-restore':('tools/test_restore.py','restore-smoke.json'),
 'workflow-gates':('tools/test_workflow_gates.py','workflow-gates.json')
}
def run(cmd,seconds,env):
    p=subprocess.Popen(cmd,cwd=ROOT,env=env,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True,start_new_session=True)
    try: out,_=p.communicate(timeout=seconds); return p.returncode,out
    except subprocess.TimeoutExpired:
        try: os.killpg(p.pid,signal.SIGKILL)
        except ProcessLookupError: pass
        out,_=p.communicate(); return 124,out
def report_ok(id,report):
    if id=='impeccable-browser': return report.get('operational') is True and report.get('findings',0)>0
    if id=='taste-layout': return isinstance(report,list) and len(report)==3 and all(x.get('operational') is True for x in report) and report[1].get('overflow_detected') is True
    if id=='taste-full': return report.get('operational') is True and report.get('timeout') is False and report.get('quick_mode') is False and isinstance(report.get('counts'),dict)
    return report.get('passed') is True
def main():
    out=pathlib.Path(sys.argv[1]);setup_ok=sys.argv[2]=='true'
    browser_ok=sys.argv[3]=='true'
    selected=sys.argv[4:] or list(REPORTS)
    env={'PATH':os.environ['PATH'],'HOME':os.environ['HOME'],'TZ':'UTC','CI':'true','PYTHONDONTWRITEBYTECODE':'1','PLAYWRIGHT_BROWSERS_PATH':str(ROOT/'tools/cache/playwright'),'GIT_CONFIG_NOSYSTEM':'1','GIT_CONFIG_GLOBAL':'/dev/null','GIT_AUTHOR_NAME':'SCC test','GIT_AUTHOR_EMAIL':'test@example.invalid','GIT_COMMITTER_NAME':'SCC test','GIT_COMMITTER_EMAIL':'test@example.invalid'}
    if os.environ.get('SCC_CHROME_HOST_LIBS')=='1':env['SCC_CHROME_HOST_LIBS']='1'
    results=[]
    deadline=time.monotonic()+360
    for id in selected:
        rel,report=REPORTS[id]
        if not setup_ok and not (browser_ok and id in ('browser-guard','three-animation','visual-layout','synthetic-dashboard-browser','legacy-phase4-browser','current-dashboard-browser')) and id!='coordinator-isolation':
            results.append({'id':id,'status':'inconclusive','reason':'locked_setup_failed'});continue
        remaining=int(deadline-time.monotonic())
        if remaining<5:
            results.append({'id':id,'status':'inconclusive','reason':'suite_budget_exhausted'});continue
        file=P/report if report else None
        if file and file.exists(): file.unlink() # never use historical committed evidence
        # stdout never leaves the runner except normalized status and counts.
        cmd=[sys.executable if rel.endswith('.py') else shutil.which('node'),str(ROOT/rel)]
        try: code,log=run(cmd,min(remaining,120 if id not in ('taste-full','workflow-gates','offline-restore') else 320),env)
        except OSError: results.append({'id':id,'status':'inconclusive','reason':'runtime_unavailable'});continue
        ok=code==0
        if file:
            try: ok=ok and report_ok(id,json.loads(file.read_text()))
            except (OSError,ValueError,TypeError,AttributeError): ok=False
        elif id=='current-dashboard-browser':
            lines=[x for x in log.splitlines() if x.startswith('SCC_DASHBOARD_BROWSER=')]
            try:
                r=json.loads(lines[-1].split('=',1)[1]);ok=ok and r.get('passed') is True and len(r.get('viewports',[]))==8 and r.get('roleClicks')==16
            except (ValueError,IndexError,TypeError): ok=False
        result={'id':id,'status':'pass' if ok else 'inconclusive' if code==124 else 'fail','exit':code}
        if not ok:
            lower=log.lower()
            # Only bounded known error markers, never raw logs or customer content.
            markers={'python_tomllib':'no module named \'tomllib\'','glibc_version':'glibc_2.','node_import_meta':'import.meta.dirname','node_undefined_path':'received undefined','chromium_launch':'browserType.launch'.lower(),'chromium_library':'error while loading shared libraries','chromium_sandbox':'no usable sandbox','namespace_permission':'operation not permitted','assertion':'assertionerror','locator_timeout':'timeouterror','module_missing':'err_module_not_found','missing_file':'enoent','connection_refused':'econnrefused','json_parse':'jsondecodeerror'}
            result['diagnostics']=[name for name,marker in markers.items() if marker in lower]
            if id=='legacy-phase4-browser':result['stage']=next((v.split('=',1)[1] for v in reversed(log.splitlines()) if v.startswith('SCC_LEGACY_STAGE=')),None)
            if id=='impeccable-browser':
                try:
                    stderr=(P/'impeccable-browser.stderr').read_text().lower()
                    result['diagnostics'] += [name for name,marker in {**markers,'launcher_missing':'not found','browser_not_detected':'no browser','network_disabled':'network','node_version':'unsupported node','npm_missing':'npm','permission_denied':'permission denied'}.items() if marker in stderr]
                except OSError:pass
            if file:
                try:
                    rr=json.loads(file.read_text())
                    if isinstance(rr,dict):result['reportFlags']={k:rr[k] for k in ('passed','operational','timeout','quick_mode') if isinstance(rr.get(k),bool)}
                except (OSError,ValueError):pass
            result['reason']='timeout' if code==124 else 'sandbox_denied' if any(x in lower for x in ('operation not permitted','namespace','sandbox')) else 'dependency_missing' if any(x in lower for x in ('no such file','cannot find','module not found')) else 'assertion_or_runtime_failure'
        results.append(result); print('SCC_RUNTIME_CHECK='+json.dumps(result),flush=True)
    payload={'setupVerified':setup_ok,'browserSetupVerified':browser_ok,'checks':results,'browserLibraries':'host_distribution' if env.get('SCC_CHROME_HOST_LIBS')=='1' else 'locked_sysroot','network':'isolated_namespace_loopback_only','productionWrites':0,'modelCalls':0}
    out.write_text(json.dumps(payload,indent=2)+'\n'); print('SCC_RUNTIME_RESULT='+json.dumps(payload),flush=True)
    # A successful workflow must not conceal failed/inconclusive suite evidence.
    return 0 if len(results)==len(selected) and all(x['status']=='pass' for x in results) else 1
if __name__=='__main__': sys.exit(main())
