"""Audit every Git candidate without printing secret values; never stage, commit or push."""
import hashlib
import json
from pathlib import Path
import re
import subprocess
import sys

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


def audit():
    paths = subprocess.check_output(['git', 'ls-files', '-z', '--cached', '--others', '--exclude-standard'], cwd=ROOT).decode().split('\0')
    findings = []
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
    verification = ROOT / 'tools/reports/verification.json'
    if not verification.exists() or not all(item.get('passed') for item in json.loads(verification.read_text())):
        findings.append({'path': str(verification.relative_to(ROOT)), 'rule': 'core-regressions-not-passing'})
    for evidence in ('coordinator-isolation.json', 'workflow-gates.json', 'img-render-animation.json',
                     'taste-visual.json', 'agency-discovery.json', 'skill-discovery.json',
                     'restore-smoke.json', 'browser-guard.json'):
        file = ROOT / 'tools/reports/phase2' / evidence
        if not file.exists() or not json.loads(file.read_text()).get('passed'):
            findings.append({'path': str(file.relative_to(ROOT)), 'rule': 'missing-phase2-test-evidence'})
    result = {'passed': not findings, 'candidate_count': len(set(filter(None, paths))),
              'findings': findings, 'inventory': inventory,
              'scope': 'Tracked and nonignored untracked Git candidates, not ignored secrets/caches. Heuristic scanning is not a security certification.',
              'self_report_hash_excluded': str(REPORT.relative_to(ROOT)),
              'commit_created': False, 'push_performed': False}
    REPORT.parent.mkdir(parents=True, exist_ok=True)
    REPORT.write_text(json.dumps(result, ensure_ascii=False, indent=2) + '\n')
    print(json.dumps({'passed': result['passed'], 'candidate_count': result['candidate_count'], 'findings': findings}, indent=2))
    return not findings


if __name__ == '__main__':
    sys.exit(0 if audit() else 1)
