"""Audit every Git candidate without printing secret values; never stage, commit or push."""
import argparse
import os
import hashlib
import json
from pathlib import Path
import re
import subprocess
import sys

from evidence import validation_issues
from integrity import validate_installations

ROOT = Path(__file__).resolve().parent.parent
REPORT = ROOT / 'tools/reports/phase2/precommit-audit.json'
SECRET_RULES = {
    'private-key': re.compile(rb'-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----'),
    'aws-access-id': re.compile(rb'\b(?:AKIA|ASIA)[A-Z0-9]{16}\b'),
    'github-token': re.compile(rb'\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,})\b'),
    'openai-token': re.compile(rb'\bsk-(?:proj-|svcacct-)?[A-Za-z0-9_-]{24,}\b'),
    'literal-credential': re.compile(rb'(?i)\b(?:api[_-]?key|access[_-]?token|secret|password)\s*[:=]\s*[\x22\x27][A-Za-z0-9_+/=-]{24,}[\x22\x27]'),
}


def content_issues(data):
    return [name for name, rule in SECRET_RULES.items() if rule.search(data)]


def index_findings(root, require_match=False):
    """Read the actual staged blobs, never substitute working-tree content."""
    records = subprocess.check_output(['git', 'ls-files', '--stage', '-z'], cwd=root).split(b'\0')
    findings = []
    for record in filter(None, records):
        metadata, raw_name = record.split(b'\t', 1)
        mode, oid, stage = metadata.decode().split()
        name = os.fsdecode(raw_name)
        if stage != '0' or mode not in ('100644', '100755', '120000'):
            findings.append({'path': name, 'rule': 'unsupported-index-entry'})
            continue
        data = subprocess.check_output(['git', 'cat-file', 'blob', oid], cwd=root)
        findings.extend({'path': name, 'rule': 'index-' + x} for x in content_issues(data))
        if len(data) > 1_000_000 or b'\0' in data[:8192]:
            findings.append({'path': name, 'rule': 'index-binary-or-large-file'})
        file = root / name
        if mode == '120000':
            target = (file.parent / os.fsdecode(data)).resolve()
            if not target.is_relative_to(root / 'tools') or not target.exists():
                findings.append({'path': name, 'rule': 'index-foreign-or-broken-symlink'})
        if require_match:
            expected = os.fsencode(file.readlink()) if file.is_symlink() else file.read_bytes() if file.is_file() else None
            if data != expected:
                findings.append({'path': name, 'rule': 'index-worktree-mismatch'})
    return findings


def audit(staged=False):
    paths = subprocess.check_output(['git', 'ls-files', '-z', '--cached', '--others', '--exclude-standard'], cwd=ROOT).decode().split('\0')
    findings = index_findings(ROOT, require_match=staged)
    if staged:
        indexed = set(filter(None, subprocess.check_output(['git', 'ls-files', '-z', '--cached'], cwd=ROOT).decode().split('\0')))
        findings.extend({'path': name, 'rule': 'unstaged-git-candidate'} for name in sorted(set(filter(None, paths)) - indexed))
    inventory = []
    for name in sorted(set(filter(None, paths))):
        file = ROOT / name
        parts = Path(name).parts
        banned = any(part in ('node_modules', '.aws', '.cache', '__pycache__') for part in parts)
        banned |= file.name in ('auth.json', 'credentials', 'credentials.json')
        banned |= file.name.startswith('.env') and file.name != '.env.example'
        banned |= file.suffix in ('.pem', '.key', '.deb', '.zip', '.exe', '.sqlite', '.db', '.glb', '.mp4')
        if banned: findings.append({'path': name, 'rule': 'excluded-file-is-a-git-candidate'})
        if file.is_symlink():
            target = file.resolve()
            if not target.is_relative_to(ROOT / 'tools') or not target.exists():
                findings.append({'path': name, 'rule': 'foreign-or-broken-symlink'})
            inventory.append({'path': name, 'type': 'symlink', 'target': str(target.relative_to(ROOT)) if target.is_relative_to(ROOT) else 'outside-workspace'})
            continue
        if not file.is_file():
            findings.append({'path': name, 'rule': 'missing-file'})
            continue
        data = file.read_bytes()
        if len(data) > 1_000_000: findings.append({'path': name, 'rule': 'large-file-over-1MB'})
        if b'\0' in data[:8192]: findings.append({'path': name, 'rule': 'binary-git-candidate'})
        findings.extend({'path': name, 'rule': rule} for rule in content_issues(data))
        if file != REPORT:
            inventory.append({'path': name, 'bytes': len(data), 'sha256': hashlib.sha256(data).hexdigest()})
    if (ROOT / 'tools/state/coordinator/active.json').exists():
        findings.append({'path': 'tools/state/coordinator/active.json', 'rule': 'unfinished-task'})
    for name in ('AGENTS.md', 'DEVELOPMENT_MEMORY.md', 'CHANGELOG.md'):
        if not (ROOT / name).exists() or not (ROOT / name).read_text().strip():
            findings.append({'path': name, 'rule': 'missing-memory'})
    try:
        validate_installations(ROOT)
    except (OSError, ValueError, RuntimeError, subprocess.SubprocessError):
        findings.append({'path': 'tools', 'rule': 'installed-content-or-source-drift'})
    findings.extend({'path': 'tools/reports/phase2/validation-seal.json', 'rule': issue} for issue in validation_issues(ROOT))
    result = {'passed': not findings, 'candidate_count': len(set(filter(None, paths))),
              'findings': findings, 'inventory': inventory,
              'scope': 'Tracked and nonignored untracked Git candidates, not ignored secrets/caches. Heuristic scanning is not a security certification.',
              'self_report_hash_excluded': str(REPORT.relative_to(ROOT)),
              'commit_created': False, 'push_performed': False}
    if not staged:  # A hook must not mutate staged evidence or the worktree.
        REPORT.parent.mkdir(parents=True, exist_ok=True)
        REPORT.write_text(json.dumps(result, ensure_ascii=False, indent=2) + '\n')
    print(json.dumps({'passed': result['passed'], 'candidate_count': result['candidate_count'], 'findings': findings}, indent=2))
    return not findings


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--staged', action='store_true')
    sys.exit(0 if audit(parser.parse_args().staged) else 1)
