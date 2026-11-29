#!/usr/bin/env python3
"""New cross-job graph test. Never receives cloud credentials or encryption key."""
import pathlib, sys, os, shutil, tarfile, tempfile, subprocess, json
import importlib.util
HERE=pathlib.Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location('native_acceptance',HERE/'native-archive-acceptance.py')
n=importlib.util.module_from_spec(spec);spec.loader.exec_module(n)
mode,archive,db_path=sys.argv[1:]
archive=pathlib.Path(archive).resolve(strict=True);dest=pathlib.Path(db_path)
if mode not in ('export','restore'):raise RuntimeError('mode denied')
p=subprocess.run([sys.executable,str(HERE/'native-host-preflight.py')],env=n.ENV,stdin=subprocess.DEVNULL,capture_output=True,text=True,timeout=25)
n.require(p.returncode==0 and json.loads(p.stdout).get('ok') is True,'host preflight')
n.require(n.digest(archive)==n.ARCHIVE_SHA,'pinned native archive')
with tempfile.TemporaryDirectory(prefix='issue59-transfer-native-') as tmp:
 root=pathlib.Path(tmp);binary=root/'binary'
 with tarfile.open(archive,'r:gz') as t:
  members=t.getmembers();n.require(len(members)==4 and all(m.isfile() for m in members) and {m.name for m in members}=={'codebase-memory-mcp','LICENSE','install.sh','THIRD_PARTY_NOTICES.md'},'archive allowlist')
  member=t.getmember('codebase-memory-mcp');n.require(member.size==330641600,'native size')
  with t.extractfile(member) as src,binary.open('xb') as out:shutil.copyfileobj(src,out)
 binary.chmod(0o500);n.require(n.digest(binary)==n.BINARY_SHA,'native SHA256')
 native=n.layout(root/'native',binary)
 for k in ['auto_index','auto_watch','watcher_enabled']:n.once(native,['config','set',k,'false'])
 for k,v in [('index_max_files','200'),('index_max_source_mb','16')]:n.once(native,['config','set',k,v])
 db=native[2]/'cache'/f'{n.PROJECT}.db'
 if mode=='restore':
  n.require(not db.exists(),'new VM cache initially empty')
  n.require(dest.is_file() and dest.stat().st_size<=8388608,'bounded decrypted DB')
  shutil.copyfile(dest,db);db.chmod(0o600)
 with n.MCP(native) as m:
  m.init()
  if mode=='export':
   result=m.call('index_repository',{'repo_path':'/project/fixture','name':n.PROJECT,'mode':'fast','persistence':False})
   n.require(result.get('status')=='indexed' and result.get('project')==n.PROJECT and result.get('artifact_present') is False,'native graph created')
  n.search(m)
 if mode=='export':
  n.require(db.is_file() and 16<=db.stat().st_size<=8388608,'closed native graph')
  for suffix in ['-wal','-shm','-journal']:n.require(not pathlib.Path(str(db)+suffix).exists(),'closed native DB '+suffix)
  fd=os.open(dest,os.O_WRONLY|os.O_CREAT|os.O_EXCL,0o600)
  with os.fdopen(fd,'wb') as dst, db.open('rb') as src:shutil.copyfileobj(src,dst)
  print('CROSS_JOB_NATIVE_EXPORT_PASS bytes='+str(dest.stat().st_size),flush=True)
 else:
  print('CROSS_JOB_NATIVE_RESTORE_PASS reindex=0 model_calls=0 private_files=0',flush=True)
