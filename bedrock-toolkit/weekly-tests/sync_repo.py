#!/usr/bin/env python3
"""Keep the GitHub repo and the project folder in step, then commit and push.

The project folder (/mnt/project-files) is the working copy. This compares its
bedrock-toolkit/ and website/ folders with the repo clone (leaving out backups and
old "(before X)" / "(original)" copies) against the last synced commit:

  changed only in the project folder  -> copied into the repo, committed and pushed
  changed only in the repo (a merged PR) -> copied back into the project folder
  changed on both sides               -> left alone and reported as a conflict

The last synced commit is kept in weekly-tests/repo-sync-state.json (not synced).

Usage:
  python3 sync_repo.py                      # sync, commit and push
  python3 sync_repo.py --dry-run            # only show what would happen
  python3 sync_repo.py -m "Add frostbite"   # commit message (repeat -m for more paragraphs)

The repo is public by Aaron's choice (2026-12-21), base coords included, so the
script only reports the repo's visibility; it no longer refuses to push.
"""
import argparse
import json
import os
import shutil
import subprocess
import sys
import time

OWNER_REPO = "jv7jysgv9z-ui/bedrock-toolkit"
REPO_URL = f"https://github.com/{OWNER_REPO}"
SRC_ROOT = os.path.realpath("/mnt/project-files")
FOLDERS = ["bedrock-toolkit", "website"]
STATE = os.path.join(SRC_ROOT, "bedrock-toolkit", "weekly-tests", "repo-sync-state.json")
SKIP_DIRS = {"backups", "wip-stronghold-dye", "__pycache__", "node_modules", "shots", ".git"}
SKIP_FILES = {".DS_Store", "Thumbs.db", "desktop.ini", os.path.basename(STATE)}


def skipped(name, is_dir):
    if is_dir:
        return name in SKIP_DIRS
    return (name in SKIP_FILES or name.endswith((".pyc", ".log"))
            or "(before " in name or "(original)" in name)


def walk(root):
    """Relative paths of every file under root that belongs in the repo."""
    out = set()
    if not os.path.isdir(root):
        return out
    for dirpath, dirnames, filenames in os.walk(root):
        dirnames[:] = sorted(d for d in dirnames if not skipped(d, True))
        for f in filenames:
            if not skipped(f, False):
                out.add(os.path.relpath(os.path.join(dirpath, f), root))
    return out


def git(repo, *args, check=True, text=True):
    return subprocess.run(["git", "-C", repo, *args], check=check, text=text,
                          capture_output=True)


def retry(fn, what):
    for i in range(4):
        r = fn()
        if r.returncode == 0:
            return r
        print(f"{what} failed (try {i + 1}):\n{r.stderr.strip()}", file=sys.stderr)
        time.sleep(2 ** (i + 1))
    sys.exit(f"{what} kept failing; nothing pushed.")


def read(path):
    try:
        with open(path, "rb") as f:
            return f.read()
    except FileNotFoundError:
        return None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--repo", default="/home/claude/bedrock-toolkit")
    ap.add_argument("-m", "--message", action="append")
    ap.add_argument("--dry-run", action="store_true")
    a = ap.parse_args()
    repo = a.repo

    if not os.path.isdir(os.path.join(repo, ".git")):
        print(f"Cloning {REPO_URL} into {repo}")
        r = subprocess.run(["git", "clone", REPO_URL, repo], text=True, capture_output=True)
        if r.returncode:
            sys.exit(f"Clone failed (is the repo attached to this session?):\n{r.stderr}")

    # Aaron chose to keep the repo public on 2026-12-21, knowing the toolkit and
    # portal-network.json hold his real base coords, so just report the visibility.
    r = subprocess.run(["gh", "api", f"repos/{OWNER_REPO}", "--jq", ".visibility"],
                       text=True, capture_output=True)
    print(f"Repo visibility: {r.stdout.strip() or 'unknown (' + r.stderr.strip() + ')'}")

    if git(repo, "rev-parse", "--abbrev-ref", "HEAD").stdout.strip() != "main":
        git(repo, "checkout", "main")
    if a.dry_run:
        retry(lambda: git(repo, "fetch", "origin", "main", check=False), "git fetch")
        ref = "origin/main"
    else:
        retry(lambda: git(repo, "pull", "--rebase", "--autostash", "origin", "main", check=False),
              "git pull")
        ref = "HEAD"

    state = json.loads(read(STATE) or b"{}")
    base = state.get("last_sync_commit")
    if base and git(repo, "cat-file", "-e", base + "^{commit}", check=False).returncode:
        print(f"Last synced commit {base} is not in the repo; treating the repo as up to date.")
        base = None
    if not base:
        print("No last synced commit recorded: repo-side changes can't be told apart this time.")

    def at(commit, path):
        r = git(repo, "show", f"{commit}:{path}", check=False, text=False)
        return r.stdout if r.returncode == 0 else None

    to_repo, to_project, conflicts, notes = [], [], [], []
    for folder in FOLDERS:
        src_dir = os.path.join(SRC_ROOT, folder)
        if not os.path.isdir(src_dir):
            sys.exit(f"Missing {src_dir}; is the project folder mounted? Nothing copied.")
        repo_files = {p for p in git(repo, "ls-tree", "-r", "-z", "--name-only", ref, "--", folder)
                      .stdout.split("\0") if p}
        rels = walk(src_dir) | {os.path.relpath(p, folder) for p in repo_files
                                if not any(skipped(x, True) for x in p.split("/")[:-1])
                                and not skipped(p.split("/")[-1], False)}
        for rel in sorted(rels):
            path = f"{folder}/{rel}"
            src = read(os.path.join(src_dir, rel))
            cur = at(ref, path)
            if src == cur:
                continue
            old = at(base, path) if base else cur
            if cur == old:                      # only the project folder changed
                if src is None:
                    notes.append(f"Deleted in the project folder, still in the repo (left alone): {path}")
                else:
                    to_repo.append(path)
            elif src == old:                    # only the repo changed
                if cur is None:
                    notes.append(f"Deleted in the repo, still in the project folder (left alone): {path}")
                else:
                    to_project.append(path)
            else:
                conflicts.append(path)

    for p in to_repo:
        print(f"Project -> repo: {p}")
    for p in to_project:
        print(f"Repo -> project folder: {p}")
    for p in conflicts:
        print(f"CONFLICT (changed in both, left alone; merge by hand): {p}")
    for n in notes:
        print(n)

    if a.dry_run:
        print("Dry run: nothing copied or pushed." if to_repo or to_project or conflicts
              else "Repo already matches.")
        return

    for p in to_project:
        dst = os.path.join(SRC_ROOT, p)
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        with open(dst, "wb") as f:
            f.write(at("HEAD", p))
    for p in to_repo:
        dst = os.path.join(repo, p)
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        shutil.copyfile(os.path.join(SRC_ROOT, p), dst)

    if to_repo:
        git(repo, "add", "--", *to_repo)
        msg = a.message or [f"Weekly update {time.strftime('%Y-%m-%d', time.gmtime())}"]
        git(repo, "commit", *[x for m in msg for x in ("-m", m)])
        retry(lambda: git(repo, "-c", "push.negotiate=true", "push", "-u", "origin", "main",
                          check=False), "git push")
    head = git(repo, "rev-parse", "HEAD").stdout.strip()
    if not conflicts:  # keep the old base while a conflict waits, so it is found again
        with open(STATE, "w") as f:
            json.dump({"last_sync_commit": head,
                       "synced_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())}, f, indent=1)
    if to_repo:
        print(f"Pushed {head[:7]} to {OWNER_REPO} main ({len(to_repo)} file(s)).")
    elif not (to_project or conflicts):
        print("Repo already matches the project folder; nothing to push.")
    if to_project:
        print(f"Copied {len(to_project)} file(s) from the repo into the project folder.")
    if conflicts:
        sys.exit(f"{len(conflicts)} conflict(s) left for a person to merge.")


if __name__ == "__main__":
    main()
