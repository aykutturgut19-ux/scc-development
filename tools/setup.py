"""Idempotent restore of pinned local SCC tool profiles. Offline unless --download is explicit."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import platform
import shutil
import subprocess
import tempfile
from integrity import verify_tree, verify_packages

ROOT = Path(__file__).resolve().parent.parent
EVENTS = []
DOWNLOAD = False


def run(args, cwd=ROOT, env=None):
    subprocess.run([str(a) for a in args], cwd=cwd, env=env, check=True)


def sha(file):
    return hashlib.sha256(file.read_bytes()).hexdigest()


def fetch(url, destination, expected):
    if destination.exists():
        if sha(destination) != expected:
            raise RuntimeError('Integrity mismatch; not overwriting: ' + str(destination))
        EVENTS.append('reuse ' + str(destination.relative_to(ROOT)))
        return
    if not DOWNLOAD:
        raise RuntimeError('Missing offline artifact; explicit --download required: ' + str(destination))
    destination.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=destination.parent, delete=False) as file:
        temporary = Path(file.name)
    try:
        # Archive packages can rotate out of the live mirror. Use the historical
        # Ubuntu snapshot only for the exact locked package; keep the original hash.
        urls = [url]
        from urllib.parse import urlparse
        parsed = urlparse(url)
        if parsed.scheme == 'https' and parsed.hostname in ('archive.ubuntu.com', 'security.ubuntu.com') and parsed.path.startswith('/ubuntu/pool/'):
            pool = parsed.path.removeprefix('/ubuntu/')
            urls.extend(['https://snapshot.ubuntu.com/ubuntu/' + stamp + '/' + pool for stamp in ('20261117T180000Z', '20261118T000000Z')])
        for index, candidate in enumerate(urls):
            try:
                run(['curl', '--fail', '--location', '--connect-timeout', '12', '--max-time', '45', '--proto', '=https', '--proto-redir', '=https',
                     candidate, '-o', temporary])
                break
            except subprocess.CalledProcessError:
                if index + 1 == len(urls): raise
                EVENTS.append('locked archive URL unavailable; trying historical mirror')
        if sha(temporary) != expected:
            raise RuntimeError('Download checksum mismatch: ' + url)
        temporary.replace(destination)
        EVENTS.append('download verified ' + str(destination.relative_to(ROOT)))
    finally:
        if temporary.exists(): temporary.unlink()


def link(target, destination):
    if destination.is_symlink():
        if destination.resolve() != target.resolve():
            raise RuntimeError('Foreign symlink: ' + str(destination))
        return
    if destination.exists():
        raise RuntimeError('Refusing to replace existing data: ' + str(destination))
    destination.parent.mkdir(parents=True, exist_ok=True)
    destination.symlink_to(os.path.relpath(target, destination.parent), target_is_directory=target.is_dir())
    EVENTS.append('link ' + str(destination.relative_to(ROOT)))


def npm(directory):
    package = json.loads((directory / 'package.json').read_text())
    dependencies = {**package.get('dependencies', {}), **package.get('devDependencies', {})}
    if (directory / 'node_modules').exists():
        for name, version in dependencies.items():
            actual = json.loads((directory / 'node_modules' / name / 'package.json').read_text())['version']
            if actual != version: raise RuntimeError('Dependency version drift: ' + name)
        verify_packages(directory)
        verify_tree(directory / 'node_modules', directory / 'installed-content.lock.json')
        EVENTS.append('reuse npm ' + str(directory.relative_to(ROOT)))
        return
    if not DOWNLOAD: raise RuntimeError('Missing npm dependencies: ' + str(directory))
    run(['npm', 'ci', '--ignore-scripts', '--no-audit', '--no-fund', '--cache', ROOT / 'tools/cache/npm'], cwd=directory)
    verify_packages(directory)
    verify_tree(directory / 'node_modules', directory / 'installed-content.lock.json')


def main():
    global DOWNLOAD
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--download', action='store_true', help='Allow pinned HTTPS downloads; no lifecycle scripts')
    args = parser.parse_args(); DOWNLOAD = args.download
    if platform.system() != 'Linux' or platform.machine() != 'x86_64':
        raise RuntimeError('This tested lock targets Linux x86_64; do not substitute an unverified binary')
    sources = json.loads((ROOT / 'tools/reports/sources.lock.json').read_text())
    for source in sources:
        directory = ROOT / 'tools/sources' / source['name']
        if not directory.exists():
            if not DOWNLOAD: raise RuntimeError('Missing source: ' + source['name'])
            directory.parent.mkdir(parents=True, exist_ok=True)
            run(['git', 'clone', '--no-checkout', '--depth', '1', source['url'], directory])
            run(['git', '-C', directory, 'fetch', '--depth', '1', 'origin', source['commit']])
            run(['git', '-C', directory, 'checkout', '--detach', source['commit']])
        actual = subprocess.check_output(['git', '-C', str(directory), 'rev-parse', 'HEAD'], text=True).strip()
        dirty = subprocess.check_output(['git', '-C', str(directory), 'status', '--porcelain'], text=True)
        if actual != source['commit'] or dirty.strip():
            raise RuntimeError('Source drift; not updating existing checkout: ' + source['name'])
        EVENTS.append('reuse pinned source ' + source['name'])
    profiles = ROOT / 'tools/profiles'
    for name, relative, installed in (
        ('taste-skill', 'skills/taste-skill', 'design-taste-frontend'),
        ('img2threejs', '.', 'img2threejs')):
        link(ROOT / 'tools/sources' / name / relative, profiles / name / '.agents/skills' / installed)
    generated = profiles / 'agency-agents/generated/codex/agents'
    if not generated.exists():
        run(['bash', ROOT / 'tools/sources/agency-agents/scripts/convert.sh', '--tool', 'codex',
             '--out', profiles / 'agency-agents/generated'])
    link(generated, profiles / 'agency-agents/.codex/agents')
    home = profiles / 'agency-agents/codex-home'; home.mkdir(parents=True, exist_ok=True)
    config = 'sandbox_mode = "read-only"\napproval_policy = "on-request"\n[agents]\nmax_threads = 2\nmax_depth = 1\n[analytics]\nenabled = false\n'
    if (home / 'config.toml').exists() and (home / 'config.toml').read_text() != config:
        raise RuntimeError('Existing dedicated Codex home config differs; refusing overwrite')
    if not (home / 'config.toml').exists(): (home / 'config.toml').write_text(config)
    link(ROOT / 'tools/roles', home / 'agents')
    impeccable = next(source for source in sources if source['name'] == 'impeccable')
    engine = profiles / 'impeccable/runtime/impeccable'
    fetch(impeccable['engine_url'], engine, impeccable['engine_sha256']); engine.chmod(0o755)
    skill = profiles / 'impeccable/.agents/skills/impeccable'
    source_skill = ROOT / 'tools/sources/impeccable/.agents/skills/impeccable'
    if skill.is_symlink():
        if skill.resolve() != source_skill.resolve(): raise RuntimeError('Foreign skill symlink')
        skill.unlink()
    if not skill.exists():
        shutil.copytree(source_skill, skill)
        EVENTS.append('copy pinned impeccable skill')
    if sha(skill / 'SKILL.md') != sha(source_skill / 'SKILL.md'):
        raise RuntimeError('Existing local skill differs; refusing overwrite')
    link(engine, skill / 'scripts/bin/linux-x64/impeccable')
    npm(ROOT / 'tools/browser')
    npm(ROOT / 'tools/examples/img2threejs')
    browser = json.loads((ROOT / 'tools/browser/browser.lock.json').read_text())
    exe = ROOT / browser['executable_relative']
    if not exe.exists():
        if not DOWNLOAD: raise RuntimeError('Missing Chromium cache')
        run(['node', ROOT / 'tools/browser/node_modules/playwright/cli.js', 'install', 'chromium', '--no-shell'],
            env=dict(os.environ, PLAYWRIGHT_BROWSERS_PATH=str(ROOT / 'tools/cache/playwright')))
    if sha(exe) != browser['executable_sha256']: raise RuntimeError('Chromium binary drift')
    libs_lock = ROOT / 'tools/browser/system-libs.lock.json'
    stamp = ROOT / 'tools/cache/sysroot/.scc-libs-lock-sha256'
    extracted = stamp.exists() and stamp.read_text().strip() == sha(libs_lock)
    for library in json.loads(libs_lock.read_text()):
        deb = ROOT / 'tools/cache/debs' / library['file']
        fetch(library['url'], deb, library['sha256'])
        # Extraction executes no maintainer scripts, and writes only our isolated sysroot.
        if not extracted:
            run(['dpkg-deb', '-x', deb, ROOT / 'tools/cache/sysroot'])
    stamp.parent.mkdir(parents=True, exist_ok=True)
    if not extracted: stamp.write_text(sha(libs_lock) + '\n')
    verify_tree(ROOT / 'tools/cache/sysroot', ROOT / 'tools/browser/sysroot-content.lock.json', exclude=('.scc-libs-lock-sha256',))
    model = ROOT / 'tools/examples/img2threejs/src/model.ts'
    lock = json.loads((ROOT / 'tools/examples/img2threejs/model.lock.json').read_text())
    if not model.exists():
        run(['python3', ROOT / 'tools/examples/img2threejs/generate.py'])
    if sha(model) != lock['generated_sha256']: raise RuntimeError('Generated model drift')
    run(['python3', ROOT / 'tools/check_roles.py'])
    EVENTS.append('offline setup complete; no model calls')
    report = ROOT / 'tools/reports/phase2/setup.json'; report.parent.mkdir(parents=True, exist_ok=True)
    report.write_text(json.dumps({'download_enabled': DOWNLOAD, 'events': EVENTS}, indent=2) + '\n')
    print('\n'.join(EVENTS))


if __name__ == '__main__':
    main()
