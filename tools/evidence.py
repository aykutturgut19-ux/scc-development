"""Strict regression schema and content-bound validation evidence."""
import hashlib
import json
from pathlib import Path
import subprocess

CORE_TESTS = frozenset('agency-agents-commit taste-skill-commit impeccable-commit img2threejs-commit agency-count agency-toml taste-skill-skill-entry impeccable-skill-entry img2threejs-skill-entry impeccable-sha256 engine-probe impeccable-clean impeccable-positive taste-clean taste-bad test_workflow_state test_camera_fitting_safety'.split())
REQUIRED = ('coordinator-isolation.json', 'workflow-gates.json', 'img-render-animation.json',
            'taste-visual.json', 'agency-discovery.json', 'skill-discovery.json',
            'restore-smoke.json', 'browser-guard.json', 'safety-regressions.json')
SEAL = 'tools/reports/phase2/validation-seal.json'


def core_passed(value):
    return (isinstance(value, list) and len(value) == len(CORE_TESTS)
            and all(isinstance(x, dict) and x.get('passed') is True for x in value)
            and {x.get('test') for x in value} == CORE_TESTS)


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def inputs(root):
    names = subprocess.check_output(['git', 'ls-files', '-z', '--cached', '--others', '--exclude-standard'], cwd=root).decode().split('\0')
    out = {}
    for name in sorted(set(filter(None, names))):
        p = root / name
        # Reports are bound separately; human-readable logs/memory do not execute.
        selected = name.startswith('tools/') and not name.startswith('tools/reports/') and p.suffix != '.md'
        selected |= name in ('AGENTS.md', '.githooks/pre-commit', '.gitignore')
        selected |= name == 'tools/reports/sources.lock.json'
        if selected:
            out[name] = 'link:' + str(p.readlink()) if p.is_symlink() else sha(p)
    return out


def report_hashes(root):
    paths = ['tools/reports/verification.json'] + ['tools/reports/phase2/' + x for x in REQUIRED]
    return {name: sha(root / name) for name in paths}


def validation_issues(root):
    try:
        if not core_passed(json.loads((root / 'tools/reports/verification.json').read_text())):
            return ['core-regressions-not-passing']
        for name in REQUIRED:
            if json.loads((root / 'tools/reports/phase2' / name).read_text()).get('passed') is not True:
                return ['missing-phase2-test-evidence:' + name]
        seal = json.loads((root / SEAL).read_text())
        if seal.get('passed') is not True or seal.get('inputs') != inputs(root) or seal.get('reports') != report_hashes(root):
            return ['stale-validation-evidence']
        return []
    except (OSError, ValueError, TypeError, AttributeError, KeyError):
        return ['missing-or-invalid-validation-evidence']
