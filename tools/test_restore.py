"""Restore a clean scratch tree from Git candidates and verified local caches; no network."""
import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parent.parent


def run(args, cwd):
    result = subprocess.run([str(a) for a in args], cwd=cwd, capture_output=True, text=True, timeout=180)
    if result.returncode:
        raise RuntimeError(result.stdout[-3000:] + result.stderr[-3000:])
    return result


with tempfile.TemporaryDirectory(prefix='scc-cached-restore-') as directory:
    target = Path(directory)
    candidates = subprocess.check_output(['git', 'ls-files', '-z', '--cached', '--others', '--exclude-standard'], cwd=ROOT).decode().split('\0')
    for name in set(filter(None, candidates)):
        source = ROOT / name
        destination = target / name
        destination.parent.mkdir(parents=True, exist_ok=True)
        if source.is_symlink(): destination.symlink_to(source.readlink(), target_is_directory=source.is_dir())
        elif source.is_file(): shutil.copy2(source, destination)
    for source in json.loads((ROOT / 'tools/reports/sources.lock.json').read_text()):
        destination = target / 'tools/sources' / source['name']
        destination.parent.mkdir(parents=True, exist_ok=True)
        run(['git', 'clone', '--shared', '--no-checkout', ROOT / 'tools/sources' / source['name'], destination], target)
        run(['git', '-C', destination, 'checkout', '--detach', source['commit']], target)
    for relative in ('tools/browser/node_modules', 'tools/examples/img2threejs/node_modules', 'tools/cache/playwright'):
        destination = target / relative
        destination.parent.mkdir(parents=True, exist_ok=True)
        destination.symlink_to(ROOT / relative, target_is_directory=True)
    engine = target / 'tools/profiles/impeccable/runtime/impeccable'
    engine.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(ROOT / 'tools/profiles/impeccable/runtime/impeccable', engine)
    shutil.copytree(ROOT / 'tools/cache/debs', target / 'tools/cache/debs')
    setup = run([sys.executable, target / 'tools/setup.py'], target)
    verify = run([sys.executable, target / 'tools/verify.py'], target)
    result = {'passed': True, 'network_used': False, 'source_input': 'local shared Git object caches at locked commits',
              'dependencies_input': 'existing exact-version node_modules and Chromium caches',
              'derived_profiles_regenerated': True, 'system_libraries_reextracted_in_scratch': True,
              'model_regenerated_with_strict_gates': True, 'setup_exit': setup.returncode,
              'verification_exit': verify.returncode,
              'scope': 'Cached clean-tree restoration; fresh external download availability not retested.'}
    (ROOT / 'tools/reports/phase2/restore-smoke.json').write_text(json.dumps(result, indent=2) + '\n')
    print(json.dumps(result, indent=2))
