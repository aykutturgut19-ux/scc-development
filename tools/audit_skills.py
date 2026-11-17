"""Current profile skill discovery through local Codex JSON-RPC, without threads/model calls."""
import json
import os
from pathlib import Path
import selectors
import subprocess
import tempfile
import time

root = Path(__file__).resolve().parent.parent
with tempfile.TemporaryDirectory(prefix='scc-skill-discovery-') as home:
    process = subprocess.Popen(['codex', 'app-server', '--stdio'], cwd=root,
                               env=dict(os.environ, CODEX_HOME=home), stdin=subprocess.PIPE,
                               stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True, bufsize=1)
    selector = selectors.DefaultSelector(); selector.register(process.stdout, selectors.EVENT_READ)

    def send(value):
        process.stdin.write(json.dumps(value) + '\n'); process.stdin.flush()

    def response(identifier):
        deadline = time.monotonic() + 25
        while time.monotonic() < deadline:
            if selector.select(timeout=1):
                line = process.stdout.readline()
                if not line: raise RuntimeError('Local Codex server closed')
                value = json.loads(line)
                if value.get('id') == identifier: return value
        raise TimeoutError('No local Codex response')

    try:
        send({'id': 1, 'method': 'initialize', 'params': {'clientInfo': {'name': 'scc-phase2-audit', 'version': '1.0'}}})
        if 'error' in response(1): raise RuntimeError('Local initialize failed')
        send({'method': 'initialized', 'params': {}})
        profiles = ['taste-skill', 'impeccable', 'img2threejs']
        send({'id': 2, 'method': 'skills/list', 'params': {'cwds': [str(root / 'tools/profiles' / name) for name in profiles], 'forceReload': True}})
        result = response(2)
        if 'error' in result: raise RuntimeError('Local skills/list failed')
        entries = []
        for entry in result['result']['data']:
            local = [item for item in entry.get('skills', []) if str(root / 'tools') in str(item.get('path', ''))]
            entries.append({'cwd': entry['cwd'], 'errors': entry.get('errors', []),
                            'skills': [{'name': item['name'], 'path': item['path'], 'enabled': item.get('enabled')} for item in local]})
        passed = len(entries) == 3 and all(not entry['errors'] and entry['skills'] and all(item['enabled'] for item in entry['skills']) for entry in entries)
        report = {'passed': passed, 'profiles': entries, 'model_called': False,
                  'scope': 'Fresh isolated Codex home; current disk entries only, not the managed account session or a skill model invocation.'}
        (root / 'tools/reports/phase2/skill-discovery.json').write_text(json.dumps(report, indent=2) + '\n')
        print(json.dumps(report, indent=2))
        if not passed: raise RuntimeError('Skill discovery incomplete')
    finally:
        process.terminate()
        try: process.wait(timeout=5)
        except subprocess.TimeoutExpired: process.kill(); process.wait()
