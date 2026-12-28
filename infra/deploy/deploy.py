#!/usr/bin/env python3
"""Deploy only the image recorded by the release workflow on the current main."""
import fcntl
import json
import os
from pathlib import Path
import re
import subprocess
from urllib.request import Request, urlopen

ROOT = Path("/opt/oxegastei/deploy")
STATE = Path("/var/lib/oxegastei-deploy")
REPOS = {"backend": "oxegastei-backend", "frontend": "oxegastei-web-frontend"}


def github(repo, path):
    url = f"https://api.github.com/repos/eladiojunior/{repo}/{path}"
    with urlopen(Request(url, headers={"User-Agent": "oxegastei-deploy"}), timeout=15) as response:
        return json.load(response)


def release(repo):
    status = github(repo, "commits/main/status")
    sha = status["sha"]
    if not re.fullmatch("[0-9a-f]{40}", sha):
        raise ValueError("invalid commit")
    for item in status["statuses"]:
        if item["context"] != "oxegastei/image":
            continue
        # The combined status can omit creator. Only trust the exact same status ID.
        if "creator" not in item:
            full = github(repo, f"commits/{sha}/statuses")
            item = next(entry for entry in full if entry["id"] == item["id"])
        if item["state"] != "success" or (item.get("creator") or {}).get("login") != "github-actions[bot]":
            return None
        digest = item["description"]
        if not re.fullmatch("sha256:[0-9a-f]{64}", digest):
            raise ValueError("invalid digest")
        return {"sha": sha, "image": f"ghcr.io/eladiojunior/{repo}@{digest}"}
    return None


def docker(*args, env=None, timeout=120):
    return subprocess.check_output(["docker", *args], text=True, env=env, timeout=timeout).strip()


def compose(service, version, *args):
    return docker("compose", "-p", f"oxegastei-{service}", "-f", str(ROOT / f"{service}.yaml"),
                  *args, env={**os.environ, "IMAGE": version["image"]}, timeout=190)


def start(service, version):
    compose(service, version, "up", "-d", "--pull", "never", "--wait", "--wait-timeout", "120")
    container = compose(service, version, "ps", "-q", service)
    actual = docker("inspect", "-f", "{{.Image}}", container)
    if actual != docker("image", "inspect", "-f", "{{.Id}}", version["image"]):
        raise RuntimeError("unexpected image")
    if service == "frontend":
        html = docker("exec", container, "wget", "-qO-", "http://127.0.0.1:8081/index.html")
        asset = re.search(r'src="(/assets/[-a-zA-Z0-9_.]+\.js)"', html)
        if not asset:
            raise RuntimeError("missing frontend bundle")
        docker("exec", container, "wget", "-qO", "/dev/null", "http://127.0.0.1:8081" + asset[1])


def save(path, data):
    tmp = path.with_suffix(".tmp")
    tmp.write_text(json.dumps(data, indent=2) + "\n")
    tmp.replace(path)


def update(service, repo):
    if (ROOT / f"{service}.paused").exists():
        return
    path = STATE / f"{service}.json"
    state = json.loads(path.read_text()) if path.exists() else {}
    current = state.get("current")
    # Recover an interrupted replacement before attempting another deployment.
    if state.get("deploying"):
        if current:
            start(service, current)
        else:
            compose(service, state["deploying"], "down")
        state["failed"] = state.pop("deploying")
        save(path, state)
    candidate = release(repo)
    if not candidate or candidate == current:
        return
    if service == "backend" and not (ROOT / "backend.env").is_file():
        print("backend: waiting for backend.env")
        return
    if candidate == state.get("failed"):
        raise RuntimeError("failed release blocked until a new digest or manual retry")
    print(service, "pulling", candidate["image"], flush=True)
    docker("pull", candidate["image"], timeout=300)
    revision = docker("image", "inspect", "-f",
                      '{{index .Config.Labels "org.opencontainers.image.revision"}}', candidate["image"])
    if revision != candidate["sha"] or release(repo) != candidate:
        raise RuntimeError("revision mismatch or main changed during download")
    state["deploying"] = candidate
    save(path, state)
    try:
        start(service, candidate)
    except Exception:
        if current:
            start(service, current)
        else:
            compose(service, candidate, "down")
        state["failed"] = state.pop("deploying")
        save(path, state)
        raise
    save(path, {"previous": current, "current": candidate})
    print(service, "healthy", candidate["sha"], flush=True)
    obsolete = state.get("previous")
    if obsolete and obsolete not in (candidate, current):
        docker("image", "rm", obsolete["image"])


def main():
    with (STATE / "lock").open("w") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        for service, repo in REPOS.items():
            update(service, repo)


if __name__ == "__main__":
    main()
