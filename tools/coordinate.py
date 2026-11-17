"""Sequential, offline SCC development gates. No arbitrary shell commands."""
import argparse
import datetime
import fcntl
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
from evidence import core_passed

ROOT = Path(__file__).resolve().parent.parent
STATE = ROOT / 'tools/state/coordinator'
REPORTS = ROOT / 'tools/reports/coordination'
MEMORY = ('AGENTS.md', 'DEVELOPMENT_MEMORY.md', 'CHANGELOG.md')
TOOLS = ('agency-agents', 'taste-skill', 'impeccable', 'img2threejs')
VERIFY_LOGS = {'tools/reports/verify-' + name + '.log' for name in ('engine-probe', 'impeccable-clean', 'impeccable-positive', 'taste-clean', 'taste-bad', 'test_workflow_state', 'test_camera_fitting_safety')}
EXAMPLES = {'agency-agents': 'agency-agents', 'taste-skill': 'taste', 'impeccable': 'impeccable', 'img2threejs': 'img2threejs'}


def now():
    return datetime.datetime.now(datetime.timezone.utc).isoformat()


def dump(file, value):
    file.parent.mkdir(parents=True, exist_ok=True)
    temporary = file.with_suffix('.tmp')
    temporary.write_text(json.dumps(value, ensure_ascii=False, indent=2) + '\n')
    temporary.replace(file)


def digest(file):
    return hashlib.sha256(file.read_bytes()).hexdigest()


def eligible_files():
    files = subprocess.check_output(
        ['git', 'ls-files', '-z', '--cached', '--others', '--exclude-standard'],
        cwd=ROOT).decode().split('\0')
    return [ROOT / name for name in files if name]


def snapshot(tool, task_id=None):
    allowed = ROOT / 'tools/examples' / EXAMPLES[tool]
    out = {}
    for file in eligible_files():
        name = str(file.relative_to(ROOT))
        # Only this task's logs and the registered regression producer may write reports.
        if name == 'tools/reports/verification.json' or name in VERIFY_LOGS:
            continue
        if task_id and name.startswith('tools/reports/coordination/' + task_id) and file.suffix in ('.json', '.log'):
            continue
        if file == allowed or allowed in file.parents:
            continue
        if file.is_symlink():
            out[str(file.relative_to(ROOT))] = 'link:' + os.readlink(file)
        elif file.is_file():
            out[str(file.relative_to(ROOT))] = digest(file)
    return out


def scope_digest(tool):
    """Bind working/regression evidence to the exact selected example tree."""
    directory = ROOT / 'tools/examples' / EXAMPLES[tool]
    values = {}
    if directory.exists():
        for parent, dirs, files in os.walk(directory, followlinks=False):
            dirs[:] = [name for name in dirs if name not in ('node_modules', '__pycache__', '.cache')]
            for name in files:
                file = Path(parent) / name
                values[str(file.relative_to(directory))] = ('link:' + os.readlink(file)) if file.is_symlink() else digest(file)
    return hashlib.sha256(json.dumps(values, sort_keys=True).encode()).hexdigest()


def sources_unchanged():
    for source in json.loads((ROOT / 'tools/reports/sources.lock.json').read_text()):
        directory = ROOT / 'tools/sources' / source['name']
        head = subprocess.check_output(['git', '-C', str(directory), 'rev-parse', 'HEAD'], text=True).strip()
        dirty = subprocess.check_output(['git', '-C', str(directory), 'status', '--porcelain'], text=True)
        if head != source['commit'] or dirty.strip():
            raise RuntimeError('Source drift: ' + source['name'])


def active():
    file = STATE / 'active.json'
    if not file.exists():
        raise RuntimeError('Önce begin gerekli')
    return json.loads(file.read_text())


def guard(record):
    current = snapshot(record['tool'], record['id'])
    previous = record['protected']
    changed = sorted(k for k in set(current) | set(previous) if current.get(k) != previous.get(k))
    if changed:
        raise RuntimeError('Kapsam dışı değişiklik/çakışma: ' + ', '.join(changed[:12]))
    sources_unchanged()


def begin(tool, task):
    if (STATE / 'active.json').exists():
        raise RuntimeError('Başka görev açık; önce finish veya gerekçeli abort gerekli')
    readings = {}
    for name in MEMORY:
        text = (ROOT / name).read_text()
        if not text.strip():
            raise RuntimeError('Boş hafıza: ' + name)
        readings[name] = {'sha256': digest(ROOT / name), 'characters_read': len(text)}
    # Read the last local results, including their limits, before starting work.
    baseline = json.loads((ROOT / 'tools/reports/verification.json').read_text())
    if not core_passed(baseline):
        raise RuntimeError('Önce temel regresyonları düzeltin')
    sources_unchanged()
    record = {'id': datetime.datetime.now(datetime.timezone.utc).strftime('%Y%m%dT%H%M%S%f'),
              'tool': tool, 'task': task, 'started': now(), 'memory_read': readings,
              'risk_review': ['Global tek görev kilidi; diğer profil/kaynaklar salt okunur',
                              'Canlı sistem/ağ yok; yalnız sentetik test girdileri',
                              'Regresyon ve hafıza güncellemesi bitmeden tamamlanamaz'],
              'runs': [], 'checked': False}
    record['protected'] = snapshot(tool, record['id'])
    dump(STATE / 'active.json', record)
    print('BEGIN', record['id'], tool)


def isolated_command(tool):
    node = str(Path(shutil.which('node')).resolve())
    py = str(Path(sys.executable).resolve())
    if tool == 'agency-agents':
        return [py, str(ROOT / 'tools/check_roles.py')], ROOT
    if tool == 'taste-skill':
        return [node, str(ROOT / 'tools/profiles/taste-skill/.agents/skills/design-taste-frontend/scripts/copy-lint.mjs'),
                str(ROOT / 'tools/tests/copy-clean.html'), '--json'], ROOT
    if tool == 'impeccable':
        return ['/bin/sh', str(ROOT / 'tools/profiles/impeccable/.agents/skills/impeccable/scripts/impeccable'),
                'detect', str(ROOT / 'tools/tests/copy-clean.html'), '--json', '--no-config'], ROOT
    return [node, str(ROOT / 'tools/examples/img2threejs/node_modules/typescript/bin/tsc'), '--noEmit'], ROOT / 'tools/examples/img2threejs'


def sandbox(tool, command, cwd):
    if not shutil.which('bwrap'):
        raise RuntimeError('Bubblewrap yok: yalıtımsız çalıştırma reddedildi')
    scopes = [ROOT / 'tools/examples' / EXAMPLES[tool], ROOT / 'tools/artifacts' / tool,
              ROOT / 'tools/state/work' / tool]
    if tool == 'impeccable':
        scopes.append(ROOT / 'tools/profiles/impeccable/state')
    args = ['bwrap', '--ro-bind', '/', '/', '--unshare-all', '--die-with-parent', '--new-session',
            '--proc', '/proc', '--dev', '/dev', '--tmpfs', '/tmp', '--tmpfs', '/home', '--tmpfs', '/root']
    for name in ('.git', '.aws', '.codex', '.agents'):
        if (ROOT / name).exists():
            args += ['--tmpfs', str(ROOT / name)]
    for account_home in (ROOT / 'tools/profiles').glob('*/codex-home'):
        if account_home.is_dir(): args += ['--tmpfs', str(account_home)]
    for scope in scopes:
        if scope.is_symlink() or not scope.resolve().is_relative_to(ROOT):
            raise RuntimeError('Güvensiz yazma kapsamı')
        scope.mkdir(parents=True, exist_ok=True)
        args += ['--bind', str(scope), str(scope)]
    args += ['--clearenv', '--setenv', 'PATH', '/usr/bin:/bin', '--setenv', 'PYTHONDONTWRITEBYTECODE', '1',
             '--setenv', 'IMPECCABLE_HOME', str(ROOT / 'tools/profiles/impeccable/state'),
             '--chdir', str(cwd), *command]
    return args


def run():
    record = active()
    guard(record)
    command, cwd = isolated_command(record['tool'])
    p = subprocess.run(sandbox(record['tool'], command, cwd), capture_output=True, text=True, timeout=120)
    logfile = REPORTS / (record['id'] + '-run.log')
    logfile.parent.mkdir(parents=True, exist_ok=True)
    logfile.write_text(p.stdout + p.stderr)
    record['runs'].append({'command': command, 'exit': p.returncode, 'log': str(logfile.relative_to(ROOT)),
                           'filesystem_sandbox': True, 'network_namespace': 'isolated'})
    record['checked'] = False
    record['run_scope_sha256'] = scope_digest(record['tool'])
    dump(STATE / 'active.json', record)
    guard(record)
    if p.returncode:
        raise RuntimeError('Görev testi başarısız: ' + str(p.returncode))
    print('RUN PASS', record['tool'])


def apply(proposal):
    record = active()
    guard(record)
    file = Path(proposal).resolve()
    if not file.is_relative_to(ROOT / 'tools'):
        raise RuntimeError('Proposal must stay under tools')
    command = [str(Path(sys.executable).resolve()), str(ROOT / 'tools/apply_scoped.py'),
               '--tool', record['tool'], '--input', str(file)]
    p = subprocess.run(sandbox(record['tool'], command, ROOT), capture_output=True, text=True, timeout=30)
    log = REPORTS / (record['id'] + '-apply-' + str(len(record.get('edits', []))) + '.log')
    log.write_text(p.stdout + p.stderr)
    record.setdefault('edits', []).append({'proposal_sha256': digest(file), 'exit': p.returncode,
                                          'log': str(log.relative_to(ROOT))})
    record['checked'] = False
    record['runs'] = []  # Every edit invalidates the previous working/regression evidence.
    dump(STATE / 'active.json', record)
    guard(record)
    if p.returncode:
        raise RuntimeError('Scoped proposal refused; see apply log')
    print('APPLY PASS; run/check/finish required')


def check():
    record = active()
    guard(record)
    if not record['runs'] or any(item['exit'] for item in record['runs']):
        raise RuntimeError('Başarılı çalışma kanıtı gerekli')
    if scope_digest(record['tool']) != record.get('run_scope_sha256'):
        raise RuntimeError('Çalışma testinden sonra dosyalar değişti; tekrar run gerekli')
    p = subprocess.run([sys.executable, str(ROOT / 'tools/verify.py')], cwd=ROOT,
                       capture_output=True, text=True, timeout=120)
    (REPORTS / (record['id'] + '-regression.log')).write_text(p.stdout + p.stderr)
    if p.returncode or not core_passed(json.loads((ROOT / 'tools/reports/verification.json').read_text())):
        raise RuntimeError('Regresyonlar geçmedi')
    guard(record)
    record['checked'] = True
    record['checked_scope_sha256'] = scope_digest(record['tool'])
    record['verification_sha256'] = digest(ROOT / 'tools/reports/verification.json')
    dump(STATE / 'active.json', record)
    print('CHECK PASS')


def finish(summary, abort=False):
    record = active()
    if not abort:
        guard(record)
        if not record['checked'] or digest(ROOT / 'tools/reports/verification.json') != record['verification_sha256']:
            raise RuntimeError('Güncel regresyon ve hafıza kapısı gerekli')
        if scope_digest(record['tool']) != record.get('checked_scope_sha256'):
            raise RuntimeError('Regresyondan sonra dosyalar değişti; kanıt güncel değil')
    record.update(finished=now(), summary=summary, status='aborted' if abort else 'complete')
    record.pop('protected', None)
    # Trusted coordinator, never the worker, performs required durable-memory updates.
    for name in ('DEVELOPMENT_MEMORY.md', 'CHANGELOG.md'):
        with (ROOT / name).open('a') as file:
            file.write(f"\n- Koordinasyon {record['id']} / {record['tool']} / {record['status']}: {summary}. Kanıt: tools/reports/coordination/{record['id']}.json\n")
    record['memory_updated'] = list(('DEVELOPMENT_MEMORY.md', 'CHANGELOG.md'))
    dump(REPORTS / (record['id'] + '.json'), record)
    (STATE / 'active.json').unlink()
    print(record['status'].upper(), record['tool'])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest='action', required=True)
    start = sub.add_parser('begin'); start.add_argument('tool', choices=TOOLS); start.add_argument('--task', required=True)
    edit = sub.add_parser('apply'); edit.add_argument('--proposal', required=True)
    sub.add_parser('run'); sub.add_parser('check')
    for verb in ('finish', 'abort'):
        end = sub.add_parser(verb); end.add_argument('--summary', required=True)
    args = parser.parse_args()
    STATE.mkdir(parents=True, exist_ok=True)
    REPORTS.mkdir(parents=True, exist_ok=True)
    with (STATE / 'lock').open('a') as lock:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        if args.action == 'begin': begin(args.tool, args.task)
        elif args.action == 'apply': apply(args.proposal)
        elif args.action == 'run': run()
        elif args.action == 'check': check()
        else: finish(args.summary, abort=args.action == 'abort')


if __name__ == '__main__':
    try:
        main()
    except (RuntimeError, BlockingIOError, subprocess.SubprocessError) as error:
        print('SCC BLOCKED:', error, file=sys.stderr)
        sys.exit(1)
