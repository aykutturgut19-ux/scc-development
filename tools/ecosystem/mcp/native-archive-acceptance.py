#!/usr/bin/env python3
"""Synthetic-only native MCP acceptance. No model calls, credentials, private code or uploads."""
import hashlib, json, os, pathlib, select, shutil, signal, stat, subprocess, sys, tarfile, tempfile, time
HERE=pathlib.Path(__file__).resolve().parent
ARCHIVE_SHA='8c3d0341064301e78ecc84cf7348d4e2c6562a0f57448243ea560aaa34de36c1'
BINARY_SHA='77745491f0a9c346d6da23eed4d92b5feaa31a27a883c9faa4fa9f47c8183705'
ENV={'PATH':'/usr/bin:/bin','LANG':'C'}
PROJECT='issue59-fixture'
SYMBOL='cbmFixtureReserve'

def digest(path):
    with open(path,'rb') as f: return hashlib.file_digest(f,'sha256').hexdigest()

def require(ok, label):
    if not ok: raise RuntimeError(label)
    print('PASS '+label,flush=True)

def layout(root, executable):
    jail=root/'jail'; source=root/'source'; state=root/'state'
    for p in [jail,source,state]: p.mkdir(mode=0o700,parents=True)
    for name in ['project','state','proc','dev']: (jail/name).mkdir()
    (jail/'dev/null').touch()
    (jail/'dev/urandom').touch()
    # Private exact Linux RNG inode; host device permissions are untouched.
    os.mknod(root/'rng-device',stat.S_IFCHR|0o400,os.makedev(1,9))
    (root/'rng-device').chmod(0o400)
    shutil.copyfile(executable,jail/'engine'); (jail/'engine').chmod(0o500)
    (source/'example.js').write_text('function cbmFixtureReserve(x) { return x + 1; }\nfunction cbmFixtureRoute(x) { return cbmFixtureReserve(x); }\n')
    # Keep probe fixture at root, but give native index a dedicated narrow project root.
    (source/'fixture').mkdir(mode=0o700)
    shutil.copyfile(source/'example.js',source/'fixture/example.js')
    (state/'cache').mkdir(mode=0o700)
    (state/'cache/config.json').write_text('{"ui_enabled":false,"ui_port":9749}\n')
    return jail,source,state

def cmd(layout,args):
    return ['unshare','-Urnmpf','-i','-u','--kill-child',sys.executable,str(HERE/'native-jail.py'),'--inner-proc',*map(str,layout),*args]

def once(layout,args,timeout=35):
    p=subprocess.run(cmd(layout,args),env=ENV,stdin=subprocess.DEVNULL,capture_output=True,text=True,timeout=timeout)
    if p.returncode:
        raise RuntimeError('isolated command failed: '+p.stderr[-1400:])
    return p.stdout

class MCP:
    def __init__(self,layout):
        self.err=tempfile.TemporaryFile()
        self.state=layout[2]
        self.p=subprocess.Popen(cmd(layout,[]),stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=self.err,env=ENV,start_new_session=True)
        self.buf=b''; self.seq=0
    def send(self,method,params,notify=False):
        msg={'jsonrpc':'2.0','method':method,'params':params}
        if not notify:
            self.seq+=1; msg['id']=self.seq
        self.p.stdin.write(json.dumps(msg).encode()+b'\n'); self.p.stdin.flush()
        if notify:return None
        end=time.monotonic()+60
        while time.monotonic()<end:
            while b'\n' in self.buf:
                line,self.buf=self.buf.split(b'\n',1)
                if not line.strip():continue
                obj=json.loads(line)
                if obj.get('id')!=self.seq:continue
                if 'error' in obj:raise RuntimeError('MCP error '+json.dumps(obj['error'])[:700])
                return obj['result']
            if not select.select([self.p.stdout],[],[],max(0,end-time.monotonic()))[0]:break
            data=os.read(self.p.stdout.fileno(),65536)
            if not data:break
            self.buf+=data
            if len(self.buf)>1024*1024:raise RuntimeError('MCP output limit')
        self.err.seek(0);raise RuntimeError('MCP response missing: '+self.err.read()[-1400:].decode(errors='replace'))
    def init(self):
        r=self.send('initialize',{'protocolVersion':'2024-11-05','capabilities':{},'clientInfo':{'name':'issue59-offline','version':'1'}})
        require('serverInfo' in r and 'tools' in r.get('capabilities',{}),'native initialize')
        self.send('notifications/initialized',{},True)
        names={x['name'] for x in self.send('tools/list',{})['tools']}
        require({'index_repository','search_graph','index_status','list_projects'}<=names,'native tools/list')
    def call(self,name,args):
        r=self.send('tools/call',{'name':name,'arguments':args})
        if r.get('isError'):raise RuntimeError('tool error '+json.dumps(r)[:900])
        if 'structuredContent' in r:return r['structuredContent']
        texts=[x['text'] for x in r.get('content',[]) if x.get('type')=='text']
        require(len(texts)==1,'single tool response '+name)
        return json.loads(texts[0])
    def __enter__(self):return self
    def __exit__(self,*exc):
        try:
            if self.p.stdin:self.p.stdin.close()
            self.p.wait(timeout=10)
        except (OSError,subprocess.TimeoutExpired):
            try:os.killpg(self.p.pid,signal.SIGKILL)
            except ProcessLookupError:pass
            self.p.wait(timeout=5)
        finally:
            if exc[0] is not None:
                for filename in ['cbm-daemon.log','daemon-conflicts.ndjson']:
                    log=self.state/'cache/logs'/filename
                    if log.is_file() and not log.is_symlink():
                        with log.open('rb') as stream:
                            stream.seek(max(0,log.stat().st_size-2400))
                            print('SYNTHETIC_DAEMON_DIAGNOSTIC '+filename+' '+stream.read(2400).decode(errors='replace'),flush=True)
                    else:print('SYNTHETIC_DAEMON_DIAGNOSTIC_MISSING '+filename,flush=True)
            self.err.close()

def strings(value):
    if isinstance(value,str):yield value
    elif isinstance(value,list):
        for x in value:yield from strings(x)
    elif isinstance(value,dict):
        for x in value.values():yield from strings(x)

def search(mcp):
    result=mcp.call('search_graph',{'project':PROJECT,'name_pattern':'^'+SYMBOL+'$','format':'json','limit':8})
    cols=result.get('cols',[])
    require(all(k in cols for k in ('name','label','lines')) and len(set(cols))==len(cols),'grouped search columns')
    require(result.get('total')==result.get('returned')==result.get('count')==1 and result.get('has_more') is False and result.get('truncated') is False,'complete exact search page')
    groups=result.get('groups',[])
    require(len(groups)==1 and groups[0].get('file') in ('example.js','/project/fixture/example.js'),'exact fixture file')
    rows=groups[0].get('rows',[])
    require(len(rows)==1 and len(rows[0])==len(cols),'exact fixture row')
    row=dict(zip(cols,rows[0]))
    require(row['name']==SYMBOL and row['label']=='Function' and row['lines'] in ('1','1-1'),'native exact fixture symbol and line')
    return result

def main(archive, node, revision):
    preflight=subprocess.run([sys.executable,str(HERE/'native-host-preflight.py')],env=ENV,stdin=subprocess.DEVNULL,capture_output=True,text=True,timeout=25)
    if preflight.returncode!=0:
        raise RuntimeError('host isolation preflight failed; native execution refused: '+preflight.stdout[-1500:])
    proof=json.loads(preflight.stdout)
    require(proof.get('ok') is True and len(proof.get('checks',{}))==6 and all(v is True for v in proof['checks'].values()),'fresh namespace proc preflight')
    require(digest(archive)==ARCHIVE_SHA,'pinned archive SHA256')
    with tempfile.TemporaryDirectory(prefix='cbm59-native-') as tmp:
        root=pathlib.Path(tmp); binary=root/'binary'
        with tarfile.open(archive,'r:gz') as t:
            members=t.getmembers()
            require(len(members)==4 and all(m.isfile() for m in members) and {m.name for m in members}=={'codebase-memory-mcp','LICENSE','install.sh','THIRD_PARTY_NOTICES.md'},'regular allowlisted archive')
            member=t.getmember('codebase-memory-mcp')
            require(member.size==330641600,'native binary size')
            with t.extractfile(member) as src, binary.open('xb') as dst:shutil.copyfileobj(src,dst)
        binary.chmod(0o500);require(digest(binary)==BINARY_SHA,'native binary SHA256')
        probe_src=(HERE/'native-jail-probe.c').read_text().replace('T(access("/proc/self/status",F_OK)<0);','T(access("/proc/self/status",F_OK)==0);T(access("/proc/1/exe",F_OK)==0);T(access("/proc/2/stat",F_OK)<0);T((fd=open("/dev/null",O_RDWR))>=0);close(fd);T((fd=open("/dev/urandom",O_RDONLY))>=0);unsigned char entropy[32];T(read(fd,entropy,sizeof entropy)==sizeof entropy);close(fd);T(open("/dev/urandom",O_WRONLY)<0);')
        (root/'probe.c').write_text(probe_src)
        subprocess.run(['gcc','-static','-O2',str(root/'probe.c'),'-o',str(root/'probe')],check=True,env=ENV,timeout=20)
        proof=once(layout(root/'probe-jail',root/'probe'),[])
        require('PASS 25 isolation assertions' in proof,'fresh proc and 25 isolation assertions including read-only OS entropy')
        native=layout(root/'native',binary)
        require(digest(native[0]/'engine')==BINARY_SHA,'jail binary hash')
        require('0.12.1' in once(native,['--version']),'native version')
        for key in ['auto_index','auto_watch','watcher_enabled']:
            once(native,['config','set',key,'false'])
        for key,value in [('index_max_files','200'),('index_max_source_mb','16')]:
            once(native,['config','set',key,value])
        with MCP(native) as m:
            m.init()
            indexed=m.call('index_repository',{'repo_path':'/project/fixture','name':PROJECT,'mode':'fast','persistence':False})
            require(indexed.get('status')=='indexed' and indexed.get('project')==PROJECT and indexed.get('nodes',0)>0 and indexed.get('artifact_present') is False,'native indexed fixture without public artifact')
            search(m)
        # Fresh store, separate process, then remove the entire first native state.
        db=native[2]/'cache'/f'{PROJECT}.db'
        require(db.is_file() and db.stat().st_size>0,'closed native graph present')
        db.chmod(0o600)
        archive_dir=root/'archive';archive_dir.mkdir(mode=0o700)
        key=root/'archive-key'
        fd=os.open(key,os.O_WRONLY|os.O_CREAT|os.O_EXCL,0o600)
        with os.fdopen(fd,'wb') as k:k.write(os.urandom(32))
        source=native[1]/'fixture/example.js'
        bridge=str(HERE/'native-archive-bridge.cjs')
        subprocess.run([node,bridge,'seal',str(archive_dir),str(key),revision,str(source),str(db)],check=True,env=ENV,timeout=20)
        # Recreate all runtime/cache paths; keep only the signed archive and the fixture.
        shutil.rmtree(native[2])
        require(not db.exists(),'original native state removed')
        restored=layout(root/'restored',binary)
        for k in ['auto_index','auto_watch','watcher_enabled']:
            once(restored,['config','set',k,'false'])
        for k,v in [('index_max_files','200'),('index_max_source_mb','16')]:
            once(restored,['config','set',k,v])
        target=restored[2]/'cache'/f'{PROJECT}.db'
        require(not target.exists(),'fresh cache before restore')
        subprocess.run([node,bridge,'restore',str(archive_dir),str(key),revision,str(restored[1]/'fixture/example.js'),str(target)],check=True,env=ENV,timeout=20)
        # No index_repository invocation after restoring: only init/list and search.
        with MCP(restored) as m:
            m.init()
            search(m)
        print('NATIVE_ARCHIVE_REUSE_PASS model_calls=0 private_files=0 fresh_cache=1 reindex=0',flush=True)

if __name__=='__main__':
    if len(sys.argv)!=4:sys.exit('usage: native-archive-acceptance.py pinned-archive node revision')
    main(pathlib.Path(sys.argv[1]).resolve(strict=True),sys.argv[2],sys.argv[3])
