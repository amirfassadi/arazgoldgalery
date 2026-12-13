#!/usr/bin/python3
"""Root-installed Araz deploy controller. Repository code runs only as araz-build."""
import argparse
from datetime import datetime, timezone
import json
import os
from pathlib import Path
import re
import shutil
import stat
import subprocess
import tempfile
import time
import uuid

REMOTE = 'https://github.com/amirfassadi/arazgoldgalery.git'
BRANCH = 'production'
BASE = Path('/srv/araz')
STATE = Path('/var/lib/araz-deploy')
DOMAIN = 'arazgoldgallery.ir'
SHA = re.compile(r'[0-9a-f]{40}')
ENV = {'PATH': '/usr/sbin:/usr/bin:/sbin:/bin', 'HOME': str(STATE),
       'LANG': 'C.UTF-8', 'GIT_TERMINAL_PROMPT': '0', 'GIT_CONFIG_NOSYSTEM': '1'}


def run(*args, timeout=90):
    result = subprocess.run(list(map(str, args)), capture_output=True, text=True,
                            timeout=timeout, env=ENV)
    if result.returncode:
        raise RuntimeError(f'{args[0]} failed ({result.returncode}): {result.stderr[-2000:]}')
    return result.stdout.strip()


def verified_candidate(head_output, marker_output):
    lines = head_output.splitlines()
    if len(lines) != 1:
        raise ValueError('Expected exactly one production branch')
    head, ref = lines[0].split()
    if not SHA.fullmatch(head) or ref != f'refs/heads/{BRANCH}':
        raise ValueError('Unexpected production reference')
    if marker_output.splitlines() != [f'{head}\trefs/tags/araz-ci/{head}']:
        return None
    return head


def candidate():
    head = run('/usr/bin/git', 'ls-remote', '--heads', REMOTE, f'refs/heads/{BRANCH}')
    if len(head.split()) != 2 or not SHA.fullmatch(head.split()[0]):
        raise RuntimeError('Missing or invalid production branch')
    sha = head.split()[0]
    marker = run('/usr/bin/git', 'ls-remote', '--refs', REMOTE, f'refs/tags/araz-ci/{sha}')
    return verified_candidate(head, marker)


def atomic_link(target, link):
    temporary = link.parent / f'.araz-link-{uuid.uuid4().hex}'
    try:
        temporary.symlink_to(target)
        os.replace(temporary, link)
    finally:
        if temporary.is_symlink():
            temporary.unlink()


def runtime_sha(runtime):
    metadata = runtime / 'public/release.json'
    if metadata.is_file():
        return json.loads(metadata.read_text()).get('commit')
    return None  # The initial manually deployed version has no release metadata.


def validate_runtime(runtime, sha):
    if runtime.is_symlink() or not runtime.is_dir():
        raise ValueError('Runtime must be a directory')
    for root, dirs, files in os.walk(runtime, followlinks=False):
        for name in dirs + files:
            item = Path(root) / name
            mode = item.lstat().st_mode
            if not (stat.S_ISREG(mode) or stat.S_ISDIR(mode)):
                raise ValueError(f'Unsafe runtime entry: {item.relative_to(runtime)}')
    if not (runtime / 'server.js').is_file() or not (runtime / '.next/static').is_dir():
        raise ValueError('Incomplete standalone runtime')
    metadata = json.loads((runtime / 'public/release.json').read_text())
    if metadata != {'commit': sha, 'accountsEnabled': False}:
        raise ValueError('Runtime identity or account setting does not match')


def restart():
    run('/bin/systemctl', 'restart', 'araz-web.service', timeout=60)


def healthy(sha):
    last_error = None
    for attempt in range(20):
        try:
            html = run('/usr/bin/curl', '--noproxy', '*', '-fsS', '--max-time', '5',
                       'http://127.0.0.1:4181/')
            if 'ARAZ GOLD GALLERY' not in html:
                raise RuntimeError('Unexpected homepage')
            if sha:
                metadata = json.loads(run('/usr/bin/curl', '--noproxy', '*', '-fsS',
                                          '--max-time', '5', f'http://127.0.0.1:4181/release.json?v={sha}'))
                if metadata.get('commit') != sha or metadata.get('accountsEnabled') is not False:
                    raise RuntimeError('Backend serves another release')
            break
        except (RuntimeError, ValueError) as error:
            last_error = error
            time.sleep(1)
    else:
        raise RuntimeError(f'Runtime did not become healthy: {last_error}')
    base = ['/usr/bin/curl', '--noproxy', '*', '-fsS', '--max-time', '10',
            '--resolve', f'{DOMAIN}:443:127.0.0.1']
    if 'ARAZ GOLD GALLERY' not in run(*base, f'https://{DOMAIN}/'):
        raise RuntimeError('Public HTTPS homepage mismatch')
    if 'DEMO-000' not in run(*base, f'https://{DOMAIN}/preview'):
        raise RuntimeError('Public preview mismatch')
    if sha:
        metadata = json.loads(run(*base, f'https://{DOMAIN}/release.json?v={sha}'))
        if metadata.get('commit') != sha:
            raise RuntimeError('Public HTTPS release identity mismatch')


def activate(base, release, restart_app, check_health):
    current = base / 'current'
    previous = current.resolve(strict=True)
    if previous.parent != base / 'releases' or not previous.is_dir():
        raise ValueError('Current release points outside Araz releases')
    previous_sha = runtime_sha(previous)
    try:
        atomic_link(release, current)
        restart_app()
        check_health(runtime_sha(release))
    except BaseException as original:
        atomic_link(previous, current)
        try:
            restart_app()
            check_health(previous_sha)
        except BaseException as rollback_error:
            raise RuntimeError(f'Deployment AND rollback health check failed: {rollback_error}') from original
        raise RuntimeError('Deployment failed; previous release restored and verified') from original
    atomic_link(previous, base / 'previous')
    return previous


def build(sha):
    import pwd
    existing = BASE / 'releases' / sha
    if existing.exists() or existing.is_symlink():
        validate_runtime(existing, sha)
        for item in [existing, *existing.rglob('*')]:
            info = item.stat()
            if info.st_uid != 0 or info.st_mode & 0o022:
                raise RuntimeError('Existing release is not immutable and root-owned')
        return existing
    account = pwd.getpwnam('araz-build')
    directory = Path(tempfile.mkdtemp(prefix=f'{sha}-', dir=STATE / 'builds'))
    os.chown(directory, account.pw_uid, account.pw_gid)
    os.chmod(directory, 0o700)
    command = ['/usr/bin/systemd-run', '--quiet', '--collect', '--wait', '--pipe',
               f'--unit=araz-build-{sha[:12]}', '--property=Type=exec',
               '--property=User=araz-build', '--property=Group=araz-build',
               f'--property=WorkingDirectory={directory}',
               '--property=ProtectSystem=strict', '--property=ProtectHome=true',
               '--property=PrivateTmp=true', '--property=PrivateDevices=true',
               '--property=NoNewPrivileges=true', '--property=RestrictSUIDSGID=true',
               '--property=InaccessiblePaths=-/srv -/var/www -/opt -/etc/letsencrypt',
               f'--property=ReadWritePaths={directory} /var/cache/araz-build',
               '--property=MemoryMax=1536M', '--property=CPUQuota=100%',
               '--property=Nice=10', '--property=RuntimeMaxSec=1200',
               '--property=TimeoutStopSec=15', f'--setenv=HOME={directory}',
               '--setenv=npm_config_cache=/var/cache/araz-build',
               '/bin/bash', '/usr/local/lib/araz-deploy/build-verified.sh', sha]
    try:
        log = STATE / f'build-{sha}.log'
        with open(log, 'w', opener=lambda path, flags: os.open(path, flags, 0o600)) as output:
            result = subprocess.run(command, stdout=output, stderr=subprocess.STDOUT,
                                    env=ENV, timeout=1250)
        if result.returncode:
            raise RuntimeError(f'Isolated build failed; inspect {log}')
        # systemd stops the build cgroup before returning; the account has no login.
        runtime = directory / 'runtime'
        validate_runtime(runtime, sha)
        release = BASE / 'releases' / sha
        if release.exists() or release.is_symlink():
            raise RuntimeError('Immutable release directory already exists; inspect it manually')
        stage = Path(tempfile.mkdtemp(prefix=f'.{sha}-', dir=BASE / 'releases'))
        try:
            shutil.copytree(runtime, stage, dirs_exist_ok=True)
            for root, dirs, files in os.walk(stage):
                os.chown(root, 0, 0)
                os.chmod(root, 0o755)
                for filename in files:
                    item = Path(root) / filename
                    os.chown(item, 0, 0)
                    os.chmod(item, 0o644)
            stage.rename(release)
        finally:
            if stage.exists():
                shutil.rmtree(stage)
        return release
    finally:
        if directory.parent != STATE / 'builds' or directory.is_symlink():
            raise RuntimeError('Unexpected build cleanup path')
        shutil.rmtree(directory)


def prune_releases():
    keep = {(BASE / 'current').resolve(), (BASE / 'previous').resolve()}
    releases = sorted((p for p in (BASE / 'releases').iterdir()
                       if SHA.fullmatch(p.name) and p.is_dir() and not p.is_symlink()),
                      key=lambda p: p.stat().st_mtime, reverse=True)
    keep.update(releases[:3])
    for release in releases:
        if release not in keep:
            shutil.rmtree(release)
            log = STATE / f'build-{release.name}.log'
            if log.is_file() and not log.is_symlink():
                log.unlink()


def deploy(check_only=False, retry=False):
    sha = candidate()
    if sha is None:
        print('WAIT: production HEAD has no successful CI marker; live site unchanged.')
        return
    if runtime_sha(BASE / 'current') == sha:
        print(f'Already deployed: {sha}')
        return
    if check_only:
        print(f'READY: CI-verified production commit {sha}; no files or services changed.')
        return
    failed = STATE / 'failed-sha'
    if failed.exists() and failed.read_text().strip() == sha and not retry:
        print(f'WAIT: {sha} previously failed deployment; push a fix or inspect and use --retry.')
        return
    try:
        release = build(sha)
        if candidate() != sha:
            print('WAIT: production changed during build; live site unchanged.')
            return
        previous = activate(BASE, release, restart, healthy)
    except BaseException:
        failed.write_text(sha + '\n')
        raise
    if failed.exists():
        failed.unlink()
    (STATE / 'state.json').write_text(json.dumps({'commit': sha, 'previous': str(previous),
                                                'deployedAt': datetime.now(timezone.utc).isoformat()}) + '\n')
    print(f'DEPLOYED and HTTPS verified: {sha}; previous: {previous}')
    prune_releases()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true')
    parser.add_argument('--retry', action='store_true')
    args = parser.parse_args()
    if args.check:
        deploy(check_only=True)
    else:
        import fcntl
        if os.geteuid() != 0:
            parser.error('Deployment requires the root-installed service; use --check for read-only inspection')
        with open('/run/lock/araz-deploy.lock', 'w') as lock:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
            deploy(retry=args.retry)
