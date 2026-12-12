#!/usr/bin/env python3
"""Copy the toolkit from the project folder into the private GitHub repo, then commit and push.

The project folder (/mnt/project-files) stays the working copy. This mirrors its
bedrock-toolkit/ and website/ folders into the repo clone, leaving out backups and
old "(before X)" / "(original)" copies, and pushes only when something changed.

Usage:
  python3 sync_repo.py                      # copy, show what changed, commit and push
  python3 sync_repo.py --dry-run            # only show what would change
  python3 sync_repo.py -m "Add frostbite"   # commit message (repeat -m for more paragraphs)

It refuses to push if the repo is not private (the toolkit holds real base coords).
"""
import argparse
import filecmp
import os
import shutil
import subprocess
import sys
import time

OWNER_REPO = "jv7jysgv9z-ui/bedrock-toolkit"
REPO_URL = f"https://github.com/{OWNER_REPO}"
SRC_ROOT = os.path.realpath("/mnt/project-files")
FOLDERS = ["bedrock-toolkit", "website"]
SKIP_DIRS = {"backups", "wip-stronghold-dye", "__pycache__", "node_modules", "shots", ".git"}
SKIP_FILES = {".DS_Store", "Thumbs.db", "desktop.ini"}


def skipped(name, is_dir):
    if is_dir:
        return name in SKIP_DIRS
    return (name in SKIP_FILES or name.endswith((".pyc", ".log"))
            or "(before " in name or "(original)" in name)


def walk(root):
    """Relative paths of every file under root that belongs in the repo."""
    out = set()
    for dirpath, dirnames, filenames in os.walk(root):
        dirnames[:] = sorted(d for d in dirnames if not skipped(d, True))
        for f in filenames:
            if not skipped(f, False):
                out.add(os.path.relpath(os.path.join(dirpath, f), root))
    return out


def git(repo, *args, check=True):
    return subprocess.run(["git", "-C", repo, *args], check=check, text=True,
                          capture_output=True)


def retry(fn, what):
    for i in range(4):
        r = fn()
        if r.returncode == 0:
            return r
        print(f"{what} failed (try {i + 1}):\n{r.stderr.strip()}", file=sys.stderr)
        time.sleep(2 ** (i + 1))
    sys.exit(f"{what} kept failing; nothing pushed.")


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

    # Never push to a public repo: the toolkit and portal-network.json hold real coords.
    r = subprocess.run(["gh", "api", f"repos/{OWNER_REPO}", "--jq", ".private"],
                       text=True, capture_output=True)
    if r.stdout.strip() != "true":
        sys.exit(f"Repo privacy check failed ({r.stdout.strip() or r.stderr.strip()}); not pushing.")

    if not a.dry_run:
        retry(lambda: git(repo, "pull", "--rebase", "--autostash", "origin", "main", check=False), "git pull")

    changed, added, repo_only = [], [], []
    for folder in FOLDERS:
        src, dst = os.path.join(SRC_ROOT, folder), os.path.join(repo, folder)
        if not os.path.isdir(src):
            sys.exit(f"Missing {src}; is the project folder mounted? Nothing copied.")
        src_files = walk(src)
        dst_files = walk(dst) if os.path.isdir(dst) else set()
        for rel in sorted(src_files):
            s, d = os.path.join(src, rel), os.path.join(dst, rel)
            if os.path.exists(d) and filecmp.cmp(s, d, shallow=False):
                continue
            (changed if os.path.exists(d) else added).append(f"{folder}/{rel}")
            if not a.dry_run:
                os.makedirs(os.path.dirname(d), exist_ok=True)
                shutil.copyfile(s, d)
        repo_only += [f"{folder}/{rel}" for rel in sorted(dst_files - src_files)]

    for label, items in (("Changed", changed), ("New", added)):
        for p in items:
            print(f"{label}: {p}")
    for p in repo_only:
        print(f"Only in repo (left alone, delete by hand if it was removed on purpose): {p}")

    if a.dry_run:
        print("Dry run: nothing copied or pushed." if changed or added else "Repo already matches.")
        return
    if not (changed or added):
        print("Repo already matches the project folder; nothing to push.")
        return

    git(repo, "add", "--", *FOLDERS)
    msg = a.message or [f"Weekly update {time.strftime('%Y-%m-%d', time.gmtime())}"]
    git(repo, "commit", *[x for m in msg for x in ("-m", m)])
    retry(lambda: git(repo, "-c", "push.negotiate=true", "push", "-u", "origin", "main",
                      check=False), "git push")
    sha = git(repo, "rev-parse", "--short", "HEAD").stdout.strip()
    print(f"Pushed {sha} to {OWNER_REPO} main ({len(changed)} changed, {len(added)} new).")


if __name__ == "__main__":
    main()
