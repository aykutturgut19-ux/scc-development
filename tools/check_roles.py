"""Validate six explicit SCC role adapters without invoking a model."""
import json
from pathlib import Path
import tomllib

root = Path(__file__).resolve().parent.parent
roles = json.loads((root / 'tools/roles/manifest.json').read_text())
assert len(roles) == 6
for role in roles:
    value = tomllib.loads((root / role['role_file']).read_text())
    assert value['name'] == role['role']
    assert value['sandbox_mode'] == 'read-only'
    for required in ('AGENTS.md', 'DEVELOPMENT_MEMORY.md', 'CHANGELOG.md'):
        assert required in value['developer_instructions']
print('PASS: six SCC roles; read-only; memory prerequisites present')
