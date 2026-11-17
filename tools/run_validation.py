"""Run the complete local safety suite and seal exact code/report hashes on success."""
import json
from pathlib import Path
import subprocess
import sys
from integrity import validate_installations
from evidence import CORE_TESTS, REQUIRED, SEAL, core_passed, inputs, report_hashes

ROOT = Path(__file__).resolve().parent.parent
PHASE = ROOT / 'tools/reports/phase2'


def main():
    seal = ROOT / SEAL
    seal.write_text(json.dumps({'passed': False, 'status': 'running'}) + '\n')
    # Invalidate all required success claims before running any producer.
    for name in REQUIRED:
        (PHASE / name).write_text(json.dumps({'passed': False, 'status': 'pending validation'}) + '\n')
    baseline = inputs(ROOT)
    steps = [
        ['python3', 'tools/setup.py'],
        ['python3', 'tools/verify.py'],
        ['python3', 'tools/test_precommit_audit.py'],
        ['python3', 'tools/test_safety_gates.py'],
        ['python3', 'tools/audit_codex_roles.py'],
        ['python3', 'tools/audit_skills.py'],
        ['python3', 'tools/browser/test-guard.py'],
        ['python3', 'tools/test_workflow_gates.py'],
        ['python3', 'tools/test_coordination.py'],
        ['python3', 'tools/test_restore.py'],
        ['npm', 'run', 'typecheck', '--prefix', 'tools/examples/img2threejs'],
        ['npm', 'run', 'build', '--prefix', 'tools/examples/img2threejs'],
        ['node', 'tools/browser/test-three.mjs'],
        ['node', 'tools/browser/test-visual.mjs'],
        ['python3', 'tools/browser/test-impeccable.py'],
    ]
    results = []
    passed = False
    try:
        for i, command in enumerate(steps):
            print('RUN', ' '.join(command), flush=True)
            log = PHASE / ('validation-step-' + str(i) + '.log')
            with log.open('w') as output:
                p = subprocess.run(command, cwd=ROOT, stdout=output, stderr=subprocess.STDOUT, timeout=300)
            results.append({'command': command, 'exit': p.returncode, 'log': str(log.relative_to(ROOT))})
            if p.returncode:
                raise RuntimeError('Validation failed; see ' + str(log.relative_to(ROOT)))
        validate_installations(ROOT)
        if inputs(ROOT) != baseline:
            raise RuntimeError('Source/config changed during validation; rerun required')
        if not core_passed(json.loads((ROOT / 'tools/reports/verification.json').read_text())):
            raise RuntimeError('Exact core regression schema failed')
        for name in REQUIRED:
            if json.loads((PHASE / name).read_text()).get('passed') is not True:
                raise RuntimeError('Required report did not pass: ' + name)
        passed = True
        seal.write_text(json.dumps({'passed':True,'inputs':baseline,'reports':report_hashes(ROOT),'steps':results},indent=2)+'\n')
    finally:
        (PHASE / 'validation-run.json').write_text(json.dumps({'passed':passed,'steps':results},indent=2)+'\n')
    print('PASS complete local validation; exact source/report hashes sealed', flush=True)


if __name__ == '__main__':
    main()
