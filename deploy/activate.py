"""Activate a CI-built static preview as the unprivileged deployment user.

No sudo, service restarts, package installs, database or public route changes.
The root-owned Nginx configuration is provisioned separately.
"""
import hashlib
import json
import os
from pathlib import Path, PurePosixPath
import re
import shutil
import sys
import tarfile
import time
import urllib.request


def activate(base, release_id, digest, health_origin=None, site_id="faghihyar"):
    if site_id not in {"faghihyar", "araz"}:
        raise ValueError("Unknown site")
    health_origin = health_origin or "http://127.0.0.1:" + str({"faghihyar": 4180, "araz": 4181}[site_id])
    if not re.fullmatch(r"[0-9a-f]{40}-[0-9]+-[0-9]+", release_id):
        raise ValueError("Invalid release id")
    if not re.fullmatch(r"[0-9a-f]{64}", digest):
        raise ValueError("Invalid SHA256")
    if (base / ".site-id").read_text().strip() != site_id:
        raise ValueError("Destination belongs to another site")
    archive = base / "incoming" / (release_id + ".tar.gz")
    with archive.open("rb") as stream:
        if hashlib.file_digest(stream, "sha256").hexdigest() != digest:
            raise ValueError("Artifact checksum mismatch")
    release = base / "releases" / release_id
    current = base / "current"
    previous_link = base / "previous"
    if current.exists() and not current.is_symlink():
        raise ValueError("current must be a symlink")
    if previous_link.exists() and not previous_link.is_symlink():
        raise ValueError("previous must be a symlink")
    previous = os.readlink(current) if current.is_symlink() else None
    if previous and not re.fullmatch(r"releases/[0-9a-f]{40}-[0-9]+-[0-9]+", previous):
        raise ValueError("Unexpected current target")

    # mkdir refuses to overwrite an earlier release, including failed releases.
    release.mkdir(mode=0o755)
    try:
        with tarfile.open(archive, "r:gz") as bundle:
            members = bundle.getmembers()
            total = 0
            for member in members:
                path = PurePosixPath(member.name)
                if path.is_absolute() or ".." in path.parts or "\\" in member.name:
                    raise ValueError("Unsafe archive path")
                if not (member.isfile() or member.isdir()):
                    raise ValueError("Links and special files are forbidden")
                if any(part.startswith(".") for part in path.parts):
                    raise ValueError("Hidden files are forbidden")
                total += member.size
            if total > 64 * 1024 * 1024 or len(members) > 2000:
                raise ValueError("Static preview artifact is too large")
            for member in members:
                target = release.joinpath(*PurePosixPath(member.name).parts)
                if member.isdir():
                    target.mkdir(parents=True, exist_ok=True)
                else:
                    target.parent.mkdir(parents=True, exist_ok=True)
                    with bundle.extractfile(member) as source, target.open("xb") as output:
                        shutil.copyfileobj(source, output)
                    target.chmod(0o644)
        for directory, _, _ in os.walk(release):
            Path(directory).chmod(0o755)
        marker = json.loads((release / "release.json").read_text())
        config = json.loads((release / "app-config.json").read_text())
        if marker != {"site": site_id, "release": release_id}:
            raise ValueError("Wrong artifact identity")
        if config != {"bffEnabled": False, "bffBasePath": "/bff"}:
            raise ValueError("Only BFF-disabled preview is supported")
        if not (release / "index.html").is_file():
            raise ValueError("Missing index.html")
    except Exception:
        # Keep failed release for inspection; do not touch current.
        raise

    def switch(link, target):
        temporary = base / (".switch-" + link.name)
        if temporary.is_symlink():
            temporary.unlink()
        elif temporary.exists():
            raise ValueError("Unexpected switch file")
        temporary.symlink_to(target)
        os.replace(temporary, link)

    switch(current, "releases/" + release_id)
    try:
        opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
        healthy = False
        for _ in range(5):
            try:
                with opener.open(health_origin + "/release.json", timeout=3) as response:
                    healthy = json.load(response) == marker
                if healthy:
                    with opener.open(health_origin + "/", timeout=3) as response:
                        healthy = response.status == 200
                    if healthy:
                        break
            except (OSError, ValueError):
                pass
            time.sleep(1)
        if not healthy:
            raise RuntimeError("Nginx preview health check failed")
        if previous:
            switch(previous_link, previous)
    except Exception:
        if previous:
            switch(current, previous)
        else:
            current.unlink()
        raise
    archive.unlink()
    print("Activated private static preview:", release_id)


if __name__ == "__main__":
    import argparse
    import fcntl  # Deployment entry point is Linux-only; archive checks are portable.
    parser = argparse.ArgumentParser()
    parser.add_argument("--site", choices=["faghihyar", "araz"], default="faghihyar")
    parser.add_argument("release_id")
    parser.add_argument("digest")
    args = parser.parse_args()
    os.umask(0o022)
    base_path = Path("/srv") / args.site
    with (base_path / ".deploy.lock").open("a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        activate(base_path, args.release_id, args.digest, site_id=args.site)
