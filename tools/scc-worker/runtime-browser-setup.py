#!/usr/bin/env python3
"""Restore only the locked browser components, without loosening baseline checks."""
import json, os, sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import setup as s
from integrity import verify_tree
s.DOWNLOAD=True
root=s.ROOT
s.npm(root/'tools/browser')
s.npm(root/'tools/examples/img2threejs')
lock=json.loads((root/'tools/browser/browser.lock.json').read_text())
exe=root/lock['executable_relative']
if not exe.exists():
    s.run(['node',root/'tools/browser/node_modules/playwright/cli.js','install','chromium','--no-shell'],env=dict(os.environ,PLAYWRIGHT_BROWSERS_PATH=str(root/'tools/cache/playwright')))
if s.sha(exe)!=lock['executable_sha256']: raise RuntimeError('Chromium binary drift')
libs=root/'tools/browser/system-libs.lock.json'
stamp=root/'tools/cache/sysroot/.scc-libs-lock-sha256'
extracted=stamp.exists() and stamp.read_text().strip()==s.sha(libs)
for lib in json.loads(libs.read_text()):
    deb=root/'tools/cache/debs'/lib['file']
    s.fetch(lib['url'],deb,lib['sha256'])
    if not extracted:s.run(['dpkg-deb','-x',deb,root/'tools/cache/sysroot'])
stamp.parent.mkdir(parents=True,exist_ok=True)
if not extracted:stamp.write_text(s.sha(libs)+'\n')
verify_tree(root/'tools/cache/sysroot',root/'tools/browser/sysroot-content.lock.json',exclude=('.scc-libs-lock-sha256',))
model=root/'tools/examples/img2threejs/src/model.ts'
ml=json.loads((root/'tools/examples/img2threejs/model.lock.json').read_text())
if not model.exists():s.run(['python3',root/'tools/examples/img2threejs/generate.py'])
if s.sha(model)!=ml['generated_sha256']:raise RuntimeError('Generated model drift')
s.run(['npm','run','build'],cwd=root/'tools/examples/img2threejs')
print('SCC_BROWSER_LOCKED_SETUP_OK')
