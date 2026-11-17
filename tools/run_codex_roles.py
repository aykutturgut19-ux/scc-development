"""Start a read-only role session only with an existing ChatGPT login; never API-key billing."""
import os
from pathlib import Path
import subprocess
import sys

root = Path(__file__).resolve().parent.parent
home = root / 'tools/profiles/agency-agents/codex-home'
for variable in ('OPENAI_API_KEY', 'AZURE_OPENAI_API_KEY', 'ANTHROPIC_API_KEY', 'GEMINI_API_KEY', 'OPENAI_BASE_URL'):
    if os.environ.get(variable):
        sys.exit('SCC: API/provider environment present; refusing potential API billing: ' + variable)
env = dict(os.environ, CODEX_HOME=str(home))
status = subprocess.run(['codex', 'login', 'status'], env=env, capture_output=True, text=True, timeout=15)
if status.returncode or 'Logged in using ChatGPT' not in status.stdout + status.stderr:
    sys.exit('SCC: existing ChatGPT login required in the dedicated Codex home. No model call started.')
subprocess.run(['python3', str(root / 'tools/check_roles.py')], check=True)
sys.exit(subprocess.call(['codex', '-C', str(root / 'tools/profiles/agency-agents'),
                         '--sandbox', 'read-only', '-c', 'model_provider="openai"', '-c', 'forced_login_method="chatgpt"'], env=env))
