#!/usr/bin/env python3
"""Actual Codex client, model-free app-server MCP discovery against scoped bundle."""
import json, os, pathlib, select, signal, subprocess, sys, time
codex, node, root = sys.argv[1:4]
root=pathlib.Path(root)
home=root/'codex-home';home.mkdir(mode=0o700)
config=home/'config.toml'
config.write_text('approval_policy = "never"\n[mcp_servers.scc_memory]\ncommand = '+json.dumps(node)+'\nargs = '+json.dumps([str(root/'worker-context-stdio.cjs'),str(root/'codex.json')])+'\nstartup_timeout_sec = 20\n')
env=dict(os.environ,CODEX_HOME=str(home))
p=subprocess.Popen([codex,'app-server'],cwd=root,env=env,stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,start_new_session=True)
buf=b''
def rpc(i,method,params):
    global buf
    p.stdin.write((json.dumps({'jsonrpc':'2.0','id':i,'method':method,'params':params})+'\n').encode());p.stdin.flush()
    deadline=time.monotonic()+40
    while time.monotonic()<deadline:
        while b'\n' in buf:
            line,buf=buf.split(b'\n',1)
            if not line.strip():continue
            msg=json.loads(line)
            if msg.get('id')==i:
                if 'error' in msg:raise RuntimeError(str(msg['error'])[:500])
                return msg['result']
        if not select.select([p.stdout],[],[],max(0,deadline-time.monotonic()))[0]:break
        b=os.read(p.stdout.fileno(),65536)
        if not b:break
        buf+=b
        if len(buf)>1024*1024:raise RuntimeError('output too large')
    raise RuntimeError('Codex app-server reply missing')
try:
    rpc(1,'initialize',{'clientInfo':{'name':'issue59-offline','version':'1.0'}})
    p.stdin.write(b'{"jsonrpc":"2.0","method":"initialized"}\n');p.stdin.flush()
    r=rpc(2,'mcpServerStatus/list',{'serverName':'scc_memory','limit':10})
    servers=[x for x in r['data'] if x['name']=='scc_memory']
    assert len(servers)==1
    s=servers[0]
    assert s.get('serverCapabilities') is not None and s.get('toolsError') is None
    assert set(s['tools'])=={'scc_claimed_context'}
    print('REAL_CODEX_MCP_DISCOVERY_PASS model_calls=0 thread_started=0',flush=True)
    # No turn/start, no authentication, network disabled by caller.
    thread=rpc(3,'thread/start',{'cwd':str(root),'ephemeral':True,'approvalPolicy':'never','sandbox':'read-only'})
    tid=thread['thread']['id']
    result=rpc(4,'mcpServer/tool/call',{'threadId':tid,'server':'scc_memory','tool':'scc_claimed_context','arguments':{}})
    assert result.get('isError') is not True
    expected=json.loads((root/'codex.json').read_text())
    actual=[json.loads(x['text']) for x in result['content'] if x.get('type')=='text']
    assert actual==[expected]
    print('REAL_CODEX_MCP_TOOL_CALL_PASS model_turns=0 exact_context=1',flush=True)
finally:
    try:os.killpg(p.pid,signal.SIGTERM)
    except ProcessLookupError:pass
    try:p.wait(timeout=5)
    except subprocess.TimeoutExpired:
        os.killpg(p.pid,signal.SIGKILL);p.wait()
