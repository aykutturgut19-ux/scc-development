"""Apply a reviewed JSON file proposal only inside one tool's isolated example directory."""
import argparse
import json
import os
from pathlib import Path
import tempfile

root = Path(__file__).resolve().parent.parent
examples = {'agency-agents': 'agency-agents', 'taste-skill': 'taste',
            'impeccable': 'impeccable', 'img2threejs': 'img2threejs'}
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--tool', choices=examples, required=True)
parser.add_argument('--input', required=True)
args = parser.parse_args()
scope = root / 'tools/examples' / examples[args.tool]
proposal = Path(args.input).resolve()
if not proposal.is_relative_to(root / 'tools') or proposal.stat().st_size > 1_000_000:
    raise ValueError('Proposal must be a small local tools JSON file')
data = json.loads(proposal.read_text())
changes = data.get('files')
if not isinstance(changes, list) or not 1 <= len(changes) <= 20:
    raise ValueError('Expected 1..20 proposed files')
validated = []
seen = set()
for change in changes:
    relative = Path(change['path'])
    if relative.is_absolute() or '..' in relative.parts:
        raise ValueError('Absolute/traversing paths refused')
    if any(part in ('node_modules', '.git', '.codex', '.agents', 'dist') for part in relative.parts):
        raise ValueError('Dependency/config/build-output writes refused')
    target = root / relative
    if not target.resolve().is_relative_to(scope.resolve()) or target == scope:
        raise ValueError('Foreign tool/scope refused')
    for parent in [target, *target.parents]:
        if parent == root: break
        if parent.is_symlink(): raise ValueError('Symlink write refused')
    if target in seen or target.is_dir(): raise ValueError('Duplicate/directory target refused')
    seen.add(target)
    content = change.get('content')
    if not isinstance(content, str) or len(content.encode()) > 256_000 or '\0' in content:
        raise ValueError('Only small text file proposals are supported')
    validated.append((target, content))
# All paths are validated before the first write. The caller additionally mounts other tools read-only.
for target, content in validated:
    target.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(mode='w', encoding='utf-8', dir=target.parent, delete=False) as file:
        file.write(content)
        temporary = Path(file.name)
    temporary.chmod(0o644)
    os.replace(temporary, target)
print('APPLIED', len(validated), 'scoped text files; run/check/finish still required')
