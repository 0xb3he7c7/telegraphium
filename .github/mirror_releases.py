"""Relay published releases over the mirror deploy key. Each API token stays in its own repo."""
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import urllib.parse
import urllib.request

REPO = os.environ["GITHUB_REPOSITORY"]
REF = "refs/heads/mirror-release-sync"
STATE = ".github/mirror-state.json"
PENDING = ".github/mirror-pending.json"
CHUNK = 48 * 1024 * 1024


def api(path, method="GET", data=None, binary=False):
    host = "uploads" if hasattr(data, "read") else "api"
    url = f"https://{host}.github.com/repos/{REPO}/releases{path}"
    req = urllib.request.Request(url, method=method)
    # A private asset download redirects to signed storage. Never forward our token.
    req.add_unredirected_header("Authorization", "Bearer " + os.environ["GH_TOKEN"])
    if binary:
        req.add_header("Accept", "application/octet-stream")
        return urllib.request.urlopen(req, timeout=180)
    if host == "uploads":
        req.data = data
        req.add_header("Content-Length", str(os.fstat(data.fileno()).st_size))
        req.add_header("Content-Type", "application/octet-stream")
    elif data is not None:
        req.data = json.dumps(data).encode()
        req.add_header("Content-Type", "application/json")
    with urllib.request.urlopen(req, timeout=300) as response:
        return json.loads(response.read() or b"null")


def published(include_drafts=False):
    result = {}
    page = 1
    while True:
        items = api(f"?per_page=100&page={page}")
        for release in items:
            if include_drafts or not release["draft"]:
                result[release["tag_name"]] = release
        if len(items) < 100:
            return result
        page += 1


def git(*args, data=None):
    return subprocess.check_output(["git", *args], input=data).decode().strip()


def stage(path, data):
    oid = git("hash-object", "-w", "--stdin", data=data)
    git("update-index", "--add", "--cacheinfo", f"100644,{oid},{path}")


def commit(parent, message):
    return git("commit-tree", git("write-tree"), "-p", parent, "-m", message)


def send():
    mirror = os.environ["MIRROR"]
    old = {}
    pending = False
    manual = os.environ["GITHUB_EVENT_NAME"] == "workflow_dispatch"
    if git("ls-remote", mirror, REF):
        git("fetch", "--no-tags", mirror, REF)
        # Retry from the last acknowledged inventory after a failed delivery.
        pending = git("ls-tree", "FETCH_HEAD", "--", PENDING)
        old = json.loads(git("show", "FETCH_HEAD:" + (PENDING if pending else STATE)))

    current = {}
    for tag, release in published().items():
        if any(a["state"] != "uploaded" for a in release["assets"]):
            raise RuntimeError("Asset upload still in progress. Retry on the next sync.")
        current[tag] = {k: release[k] for k in ("name", "body", "prerelease")}
        current[tag]["assets"] = [
            {k: a.get(k) for k in ("id", "name", "label", "size", "digest")}
            for a in release["assets"]
        ]
    if current == old and not manual and not pending:
        return

    git("config", "user.name", "Release mirror")
    git("config", "user.email", "41898282+github-actions[bot]@users.noreply.github.com")
    git("read-tree", "refs/heads/main")
    stage(STATE, json.dumps(current).encode())
    receipt = commit("refs/heads/main", "Record published releases")
    stage(PENDING, json.dumps(old).encode())
    for tag, release in current.items():
        for asset in release["assets"]:
            if asset in old.get(tag, {}).get("assets", []) and not manual and not pending:
                continue
            with api(f"/assets/{asset['id']}", binary=True) as stream:
                i = 0
                while block := stream.read(CHUNK):
                    stage(f".github/mirror-files/{asset['id']}/{i:06}", block)
                    i += 1
    payload = commit(receipt, "Deliver release changes")
    git("push", "--force", mirror, f"{payload}:{REF}")


def upload(rid, asset, existing):
    with tempfile.TemporaryFile() as buffer:
        digest = hashlib.sha256()
        for part in sorted(Path(f".github/mirror-files/{asset['id']}").glob("*")):
            block = part.read_bytes()
            digest.update(block)
            buffer.write(block)
        checksum = "sha256:" + digest.hexdigest()
        if buffer.tell() != asset["size"] or asset["digest"] not in (None, checksum):
            raise ValueError("Incomplete or corrupt release asset")
        buffer.seek(0)
        if existing:
            api(f"/assets/{existing['id']}", "DELETE")
        params = urllib.parse.urlencode({"name": asset["name"], "label": asset["label"] or ""})
        saved = api(f"/{rid}/assets?{params}", "POST", buffer)
        if saved["size"] != asset["size"] or saved.get("digest") not in (None, checksum):
            raise ValueError("Mirror asset verification failed")


def receive():
    current = json.loads(Path(STATE).read_text())
    old = json.loads(Path(PENDING).read_text())
    dest = published(include_drafts=True)
    for tag, release in reversed(current.items()):
        fields = {k: release[k] or "" for k in ("name", "body")}
        fields["prerelease"] = release["prerelease"]
        target = dest.get(tag)
        if not target:
            git("ls-remote", "--exit-code", "origin", "refs/tags/" + tag)
            target = api("", "POST", dict(fields, tag_name=tag, draft=True))
        rid = target["id"]
        assets = {a["name"]: a for a in target["assets"]}
        for asset in release["assets"]:
            match = assets.pop(asset["name"], None)
            if match and match["state"] == "uploaded" and match["size"] == asset["size"] and (
                (asset["digest"] and asset["digest"] == match.get("digest"))
                or (not asset["digest"] and asset in old.get(tag, {}).get("assets", []))
            ):
                if (match["label"] or "") != (asset["label"] or ""):
                    api(f"/assets/{match['id']}", "PATCH", {"label": asset["label"] or ""})
                continue
            upload(rid, asset, match)
        for extra in assets.values():
            api(f"/assets/{extra['id']}", "DELETE")
        if target["draft"] or any((target[k] or "") != (v or "") for k, v in fields.items()):
            api(f"/{rid}", "PATCH", dict(fields, draft=False))
    for tag in old.keys() - current.keys():
        if tag in dest and not dest[tag]["draft"]:
            api(f"/{dest[tag]['id']}", "DELETE")


if __name__ == "__main__":
    {"send": send, "receive": receive}[sys.argv[1]]()
