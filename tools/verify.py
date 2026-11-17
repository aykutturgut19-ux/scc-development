"""Offline checks of pinned sources and the installed local tool paths."""
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys
import tomllib

ROOT = Path(__file__).resolve().parent.parent
REPORTS = ROOT / 'tools/reports'
results = []
(REPORTS / 'verification.json').write_text('[]\n')


def check(name, ok):
    results.append({'test': name, 'passed': bool(ok)})
    print(('PASS ' if ok else 'FAIL ') + name)


def run(name, command, expected=0, cwd=ROOT):
    env = dict(os.environ, PYTHONDONTWRITEBYTECODE='1',
               IMPECCABLE_HOME=str(ROOT / 'tools/profiles/impeccable/state'))
    process = subprocess.run(command, cwd=cwd, env=env, capture_output=True,
                             text=True, timeout=120)
    (REPORTS / ('verify-' + name + '.log')).write_text(
        process.stdout + process.stderr)
    check(name, process.returncode == expected)
    results[-1].update(command=command, exit_code=process.returncode,
                       expected=expected)


for source in json.loads((REPORTS / 'sources.lock.json').read_text()):
    source_dir = ROOT / 'tools/sources' / source['name']
    actual = subprocess.check_output(
        ['git', '-C', str(source_dir), 'rev-parse', 'HEAD'], text=True).strip()
    check(source['name'] + '-commit', actual == source['commit'])

agents = list((ROOT / 'tools/profiles/agency-agents/.codex/agents').glob('*.toml'))
check('agency-count', len(agents) == 283)
check('agency-toml', all(
    all(tomllib.loads(file.read_text()).get(key)
        for key in ('name', 'description', 'developer_instructions'))
    for file in agents))
for tool in ('taste-skill', 'impeccable', 'img2threejs'):
    check(tool + '-skill-entry', any(
        (ROOT / 'tools/profiles' / tool / '.agents/skills').glob('*/SKILL.md')))

engine = ROOT / 'tools/profiles/impeccable/runtime/impeccable'
digest = 'f48aca43294a9ba1ea3eb7b1d0a0b2d595c480e8c65003e410247b9884820ddd'
engine_ok = hashlib.sha256(engine.read_bytes()).hexdigest() == digest
check('impeccable-sha256', engine_ok)
if engine_ok:
    run('engine-probe', [str(engine), 'engine-probe'])
    for label, file, expected in (
        ('clean', 'tools/tests/copy-clean.html', 0),
        ('positive', 'tools/sources/impeccable/tests/fixtures/antipatterns/typography-should-flag.html', 2),
    ):
        run('impeccable-' + label,
            [str(engine), 'detect', str(ROOT / file), '--json', '--no-config'], expected)

copy_lint = ROOT / 'tools/profiles/taste-skill/.agents/skills/design-taste-frontend/scripts/copy-lint.mjs'
for label, expected in (('clean', 0), ('bad', 1)):
    run('taste-' + label, ['node', str(copy_lint),
        str(ROOT / ('tools/tests/copy-' + label + '.html')), '--json'], expected)
for pattern in ('test_workflow_state.py', 'test_camera_fitting_safety.py'):
    run(pattern.removesuffix('.py'), ['python3', '-m', 'unittest', 'discover',
        '-s', 'forge/tests', '-p', pattern, '-v'],
        cwd=ROOT / 'tools/sources/img2threejs')

(REPORTS / 'verification.json').write_text(json.dumps(results, indent=2) + '\n')
sys.exit(0 if all(item['passed'] for item in results) else 1)
