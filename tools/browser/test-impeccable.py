from pathlib import Path
import functools,http.server,json,os,subprocess,threading
root=Path(__file__).resolve().parents[2]
handler=functools.partial(http.server.SimpleHTTPRequestHandler,directory=str(root/'tools/examples/taste'))
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),handler)
thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
env=dict(os.environ,IMPECCABLE_HOME=str(root/'tools/profiles/impeccable/state'),IMPECCABLE_BROWSER=str(root/'tools/browser/chrome-safe'),CHROME_PATH=str(root/'tools/browser/chrome-safe'))
env.pop('IMPECCABLE_BIN',None)
try:
 p=subprocess.run(['sh',str(root/'tools/profiles/impeccable/.agents/skills/impeccable/scripts/impeccable'),'detect',f'http://127.0.0.1:{server.server_port}/bad.html','--json','--no-config','--viewport','390x844'],env=env,cwd=root/'tools/examples/taste',capture_output=True,text=True,timeout=90)
 reports=root/'tools/reports/phase2';(reports/'impeccable-browser.json').write_text(p.stdout);(reports/'impeccable-browser.stderr').write_text(p.stderr)
 result={'exit':p.returncode,'operational':p.returncode in (0,2),'findings':len(json.loads(p.stdout)) if p.stdout.strip() else 0,'launcher_engine_override':False};(reports/'impeccable-browser-summary.json').write_text(json.dumps(result,indent=2)+'\n');print(result)
finally:server.shutdown();server.server_close()
