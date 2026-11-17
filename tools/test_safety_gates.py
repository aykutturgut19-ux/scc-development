"""Synthetic regressions for index scanning, evidence freshness and failure cleanup."""
import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
from unittest.mock import patch

import coordinate
import evidence
import precommit_audit
from integrity import tree_manifest, verify_tree, verify_packages

ROOT = Path(__file__).resolve().parent.parent
checks = []


def check(name, value):
    checks.append({'test': name, 'passed': bool(value)})
    if not value:
        raise AssertionError(name)


def git(root, *args):
    return subprocess.check_output(['git', *args], cwd=root)


report = ROOT / 'tools/reports/phase2/safety-regressions.json'
report.write_text(json.dumps({'passed': False, 'status': 'running'}) + '\n')
passed = False
try:
    with tempfile.TemporaryDirectory(prefix='scc-safety-') as directory:
        root = Path(directory)
        git(root, 'init', '-q')
        (root / 'tools').mkdir()
        file = root / 'sample.txt'
        file.write_bytes(b'gh' + b'p_' + b'A' * 36)
        git(root, 'add', 'sample.txt')
        file.write_text('clean working tree\n')
        issues = precommit_audit.index_findings(root)
        check('staged-secret-clean-worktree-rejected', any(x['rule'] == 'index-github-token' for x in issues))
        git(root, 'add', 'sample.txt')
        file.write_text('changed after stage\n')
        check('staged-content-mismatch-rejected', bool(precommit_audit.index_findings(root, True)))
        file.write_text('clean working tree\n')
        check('matching-clean-index-accepted', not precommit_audit.index_findings(root, True))
        link = root / 'link'
        link.symlink_to('/outside-missing-scc')
        git(root, 'add', 'link')
        link.unlink()
        link.write_text('apparently clean\n')
        check('staged-foreign-symlink-rejected', any(x['rule'] == 'index-foreign-or-broken-symlink' for x in precommit_audit.index_findings(root)))
        link.unlink()
        git(root, 'rm', '--cached', '-q', 'link')
        valid = [{'test': name, 'passed': True} for name in sorted(evidence.CORE_TESTS)]
        check('exact-core-schema-accepted', evidence.core_passed(valid))
        for name, value in [('empty', []), ('missing', valid[:-1]), ('duplicate', valid[:-1]+valid[:1]), ('wrong-type', {}), ('false', [{'test': x['test'], 'passed': False} for x in valid])]:
            check('core-' + name + '-rejected', not evidence.core_passed(value))
        phase = root / 'tools/reports/phase2'
        phase.mkdir(parents=True)
        (root / 'tools/reports/verification.json').write_text(json.dumps(valid))
        for name in evidence.REQUIRED:
            (phase / name).write_text(json.dumps({'passed': True}))
        code = root / 'tools/example.py'
        code.write_text('pass\n')
        seal = {'passed': True, 'inputs': evidence.inputs(root), 'reports': evidence.report_hashes(root)}
        (root / evidence.SEAL).write_text(json.dumps(seal))
        check('fresh-evidence-accepted', not evidence.validation_issues(root))
        code.write_text('changed = True\n')
        check('changed-source-rejects-old-evidence', bool(evidence.validation_issues(root)))
        code.write_text('pass\n')
        (phase / evidence.REQUIRED[0]).write_text(json.dumps({'passed': True, 'tampered': True}))
        check('changed-report-rejects-seal', bool(evidence.validation_issues(root)))
        with patch.object(coordinate, 'ROOT', root):
            before = coordinate.snapshot('agency-agents', 'synthetic-task')
            protected = root / 'tools/reports/sources.lock.json'
            protected.write_text('[]\n')
            check('source-lock-is-protected', coordinate.snapshot('agency-agents', 'synthetic-task') != before)
            before = coordinate.snapshot('agency-agents', 'synthetic-task')
            (phase / 'arbitrary-report.json').write_text('{}\n')
            check('other-reports-are-protected', coordinate.snapshot('agency-agents', 'synthetic-task') != before)
            record={'tool':'agency-agents','id':'synthetic-task','protected':before}
            try:
                with patch.object(coordinate, 'sources_unchanged', side_effect=AssertionError('lock read before guard')):
                    coordinate.guard(record)
            except RuntimeError:
                check('guard-rejects-report-drift-before-reading-lock', True)
            else:
                check('guard-rejects-report-drift-before-reading-lock', False)
        installed = root / 'installed'
        installed.mkdir()
        (installed / 'library.js').write_text('original\n')
        lock = root / 'content.lock.json'
        lock.write_text(json.dumps({'files': tree_manifest(installed)}))
        verify_tree(installed, lock)
        (installed / 'library.js').write_text('same version, tampered body\n')
        try:
            verify_tree(installed, lock)
        except RuntimeError:
            check('same-version-content-tamper-rejected', True)
        else:
            check('same-version-content-tamper-rejected', False)
        (installed / 'library.js').write_text('original\n')
        (installed / 'extra.js').write_text('unexpected\n')
        try:
            verify_tree(installed, lock)
        except RuntimeError:
            check('unexpected-installed-file-rejected', True)
        else:
            check('unexpected-installed-file-rejected', False)
        packages = root / 'packages'
        (packages / 'node_modules/transitive').mkdir(parents=True)
        (packages / 'package-lock.json').write_text(json.dumps({'packages': {'': {}, 'node_modules/transitive': {'version': '1.0.0'}}}))
        (packages / 'node_modules/transitive/package.json').write_text(json.dumps({'version':'2.0.0'}))
        try:
            verify_packages(packages)
        except RuntimeError:
            check('transitive-version-drift-rejected', True)
        else:
            check('transitive-version-drift-rejected', False)
        # Run the real workflow harness against a synthetic failing coordinator.
        (root / 'DEVELOPMENT_MEMORY.md').write_text('synthetic memory\n')
        shutil.copy2(ROOT / 'tools/test_workflow_gates.py', root / 'tools/test_workflow_gates.py')
        (root / 'tools/verify.py').write_text('pass\n')
        (root / 'tools/coordinate.py').write_text('''from pathlib import Path
import sys
p=Path('tools/state/coordinator/active.json');p.parent.mkdir(parents=True,exist_ok=True)
if sys.argv[1]=='begin':
 if p.exists():sys.exit(1)
 p.write_text('{"id":"synthetic-owned-task"}');sys.exit(0)
if sys.argv[1]=='abort':p.unlink();sys.exit(0)
sys.exit(1)
''')
        (phase / 'workflow-gates.json').write_text(json.dumps({'passed':True}))
        result = subprocess.run([sys.executable, str(root / 'tools/test_workflow_gates.py')], cwd=root, capture_output=True, timeout=30)
        failed = json.loads((phase / 'workflow-gates.json').read_text())
        check('workflow-failure-invalidates-old-success', result.returncode != 0 and failed['passed'] is False)
        check('workflow-failure-aborts-own-task', not (root / 'tools/state/coordinator/active.json').exists())
    passed = True
finally:
    report.write_text(json.dumps({'passed': passed and len(checks) >= 20 and all(x['passed'] for x in checks), 'checks':checks},indent=2)+'\n')
print('PASS safety regressions:', len(checks))
