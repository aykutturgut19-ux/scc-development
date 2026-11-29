#!/usr/bin/env python3
"""New cross-job graph test. Never receives cloud credentials or encryption key."""
import pathlib, sys, os, shutil, tarfile, tempfile, subprocess, json
import importlib.util
HERE=pathlib.Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location('native_acceptance',HERE/'native-archive-acceptance.py')
n=importlib.util.module_from_spec(spec);spec.loader.exec_module(n)
archive,db_path,receipt_path=sys.argv[1:]
mode='restore'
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
  result=n.search(m)
  # Capture the actual engine response, never reconstruct it from a fixture.
  with open(receipt_path,'x') as output:json.dump(result,output)
  os.chmod(receipt_path,0o600)
 print('RESTORED_NATIVE_SEARCH_CAPTURED reindex=0 model_calls=0',flush=True)
