"""Inspect the actual local Codex prompt registry without a model turn or account token copy."""
import json
import os
from pathlib import Path
import subprocess
import sys

root = Path(__file__).resolve().parent.parent
home = root / 'tools/profiles/agency-agents/codex-home'
env = dict(os.environ, CODEX_HOME=str(home))
roles = json.loads((root / 'tools/roles/manifest.json').read_text())
p = subprocess.run(['codex', 'debug', 'prompt-input'],
                   cwd=root / 'tools/profiles/agency-agents', env=env,
                   capture_output=True, text=True, timeout=30)
result = {'exit': p.returncode, 'roles': {role['role']: role['role'] in p.stdout for role in roles},
          'model_called': False, 'account_tokens_copied': False,
          'scope': 'Dedicated local Codex home; actual debug prompt registry; not a successful agent model invocation.'}
result['passed'] = p.returncode == 0 and all(result['roles'].values())
(root / 'tools/reports/phase2/agency-discovery.json').write_text(json.dumps(result, indent=2) + '\n')
print(json.dumps(result, indent=2))
sys.exit(0 if result['passed'] else 1)
