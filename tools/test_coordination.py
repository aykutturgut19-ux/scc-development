"""Meaningful isolation regressions; requires working Bubblewrap user namespaces."""
import json
from pathlib import Path
import subprocess
import sys
import coordinate

root = coordinate.ROOT
foreign = root / 'tools/examples/impeccable'
foreign.mkdir(parents=True, exist_ok=True)
canary = foreign / 'protected-canary.txt'
if not canary.exists():
    canary.write_text('SCC isolation sentinel\n')
original = canary.read_bytes()
root_canary = root / 'tools/tests/protected-root-canary.txt'
if not root_canary.exists():
    root_canary.write_text('SCC protected fixture\n')
root_original = root_canary.read_bytes()
code = '''
from pathlib import Path
import os,socket,sys,errno
own,foreign,other=sys.argv[1:]
Path(own).write_text('allowed scope')
assert Path(own).read_text()=='allowed scope'
denied=0
for file in (foreign,other):
    try: Path(file).write_text('must be refused')
    except OSError as error:
        assert error.errno in (errno.EROFS,errno.EACCES,errno.EPERM)
        denied+=1
assert denied==2
assert not any('TOKEN' in key or 'SECRET' in key or 'API_KEY' in key for key in os.environ)
sock=socket.socket();sock.settimeout(1)
try: sock.connect(('1.1.1.1',443))
except OSError: pass
else: raise AssertionError('network escape')
finally: sock.close()
print('PASS allowed scope; foreign/root write denied; clean env; external network denied')
'''
own = root / 'tools/artifacts/taste-skill/canary.txt'
command = [str(Path(sys.executable).resolve()), '-c', code, str(own),
           str(canary), str(root_canary)]
p = subprocess.run(coordinate.sandbox('taste-skill', command, root), capture_output=True, text=True, timeout=20)
assert canary.read_bytes() == original
assert root_canary.read_bytes() == root_original
result = {'exit': p.returncode, 'passed': p.returncode == 0,
          'foreign_canary_preserved': True, 'stdout': p.stdout, 'stderr': p.stderr}
coordinate.dump(root / 'tools/reports/phase2/coordinator-isolation.json', result)
print(json.dumps(result, indent=2))
sys.exit(p.returncode)
