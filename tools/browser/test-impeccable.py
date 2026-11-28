from pathlib import Path
import functools,http.server,json,os,subprocess,threading,tempfile,socket,time,urllib.request
root=Path(__file__).resolve().parents[2]
handler=functools.partial(http.server.SimpleHTTPRequestHandler,directory=str(root/'tools/examples/taste'))
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),handler)
thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
env=dict(os.environ,IMPECCABLE_HOME=str(root/'tools/profiles/impeccable/state'),IMPECCABLE_BROWSER=str(root/'tools/browser/chrome-safe'),CHROME_PATH=str(root/'tools/browser/chrome-safe'))
env.pop('IMPECCABLE_BIN',None)
launcher=['sh',str(root/'tools/profiles/impeccable/.agents/skills/impeccable/scripts/impeccable'),'detect']
url=f'http://127.0.0.1:{server.server_port}/bad.html'
reports=root/'tools/reports/phase2'
def scan(args):return subprocess.run(launcher+args,env=env,cwd=root/'tools/examples/taste',capture_output=True,text=True,timeout=55)
def findings(p):
 try:
  data=json.loads(p.stdout)
  return len(data) if isinstance(data,list) else 0
 except (ValueError,TypeError):return 0
try:
 p=scan([url,'--json','--no-config','--viewport','390x844']);primary=p.returncode;mode='engine_launch';sandbox_verified=False
 if p.returncode not in (0,2) or findings(p)==0:
  # Use the documented CDP path with the same hash-checked launcher and the
  # existing unprivileged network namespace. No security-disabling flags.
  with tempfile.TemporaryDirectory(prefix='scc-impeccable-') as profile:
   with socket.socket() as sock:sock.bind(('127.0.0.1',0));port=sock.getsockname()[1]
   browser=subprocess.Popen([str(root/'tools/browser/chrome-safe'),'--headless=new','--no-first-run','--no-default-browser-check','--disable-dev-shm-usage','--window-size=390,844',f'--user-data-dir={profile}',f'--remote-debugging-port={port}',url],env=env,stdout=subprocess.DEVNULL,stderr=subprocess.PIPE,text=True)
   try:
    for _ in range(40):
     if browser.poll() is not None:raise RuntimeError('guarded_browser_exited')
     try:
      with urllib.request.urlopen(f'http://127.0.0.1:{port}/json/list',timeout=1) as r:pages=json.load(r)
      if any(page.get('url')==url for page in pages):break
     except (OSError,ValueError):pass
     time.sleep(.25)
    else:raise RuntimeError('guarded_browser_cdp_unavailable')
    # Confirm the running browser process tree includes seccomp-filtered children.
    children=Path(f'/proc/{browser.pid}/task/{browser.pid}/children').read_text().split()
    descendants=list(children);seen=set()
    while descendants:
     pid=descendants.pop()
     if pid in seen:continue
     seen.add(pid)
     try:
      status=Path(f'/proc/{pid}/status').read_text()
      if 'Seccomp:\t2' in status and 'NoNewPrivs:\t1' in status:sandbox_verified=True
      descendants.extend(Path(f'/proc/{pid}/task/{pid}/children').read_text().split())
     except OSError:pass
    if not sandbox_verified:raise RuntimeError('guarded_browser_sandbox_unverified')
    p=scan(['--cdp',str(port),'--target','bad.html','--json','--no-config']);mode='guarded_cdp'
   finally:
    browser.terminate()
    try:browser.wait(timeout=5)
    except subprocess.TimeoutExpired:browser.kill();browser.wait()
 result={'exit':p.returncode,'primary_exit':primary,'operational':p.returncode in (0,2),'findings':findings(p),'launcher_engine_override':False,'browser_mode':mode,'sandbox_verified':sandbox_verified}
 (reports/'impeccable-browser.json').write_text(p.stdout);(reports/'impeccable-browser.stderr').write_text(p.stderr)
 (reports/'impeccable-browser-summary.json').write_text(json.dumps(result,indent=2)+'\n');print(result)
finally:server.shutdown();server.server_close()
