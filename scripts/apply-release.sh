#!/usr/bin/env bash
# Puts a release zip into this repository safely, on its own branch, ready for a pull request.
#   scripts/apply-release.sh ~/Downloads/dyson-nestbox-1.30.1.zip
#
# 1.29.0: never undoes a change made on Codeberg. 1.30.1: never touches main – with two or more people working on
# Dyson Nestbox, every change (a release zip too) goes in through a pull request, so the tests run against
# everyone's latest work and someone else looks at it first. See docs/developers/working-together.md.
#
# What it does:
#   1. Stops if this copy has changes that are not committed.
#   2. Fetches Codeberg (origin) and brings main up to date – only if that needs no merge.
#   3. Reads which Codeberg commit the zip was built on (the file .nestbox-base inside the zip). If Codeberg has
#      moved on since, it lists the new commits, and STOPS if copying the zip would undo any of them. Nothing is
#      changed then: send the listed files (or the output of the git diff it prints) so they are merged first.
#   4. Makes a branch release/<version> from main and copies the zip onto it with rsync (never deleting files, so
#      deploy/allowed_signers and anything else only on this laptop stays). 1.30.2: files the release removes or
#      moves are listed in .nestbox-remove in the zip, and removed with git rm. Prints the next steps: npm test,
#      commit, push the branch, open the pull request. After it is merged: scripts/tag-release.sh.
# Add --force as a second argument only when you are sure the listed changes should be replaced.
#
# DEBUGGING: "gone different ways" = commits on this laptop's main that are not on Codeberg (git log origin/main..main):
# put them on a branch (git switch -c my-work; git switch main; git reset --hard origin/main) and open a pull request.
# SPDX-FileCopyrightText: 2026 The Dyson Nestbox contributors
# SPDX-License-Identifier: EUPL-1.2
set -euo pipefail
zip="${1:?Usage: scripts/apply-release.sh <release zip> [--force]}"
force="${2:-}"
[ -f "$zip" ] || { echo "Stop: $zip not found."; exit 1; }
zip="$(cd "$(dirname "$zip")" && pwd)/$(basename "$zip")"
cd "$(git rev-parse --show-toplevel)"
if [ -n "$(git status --porcelain)" ]; then
  echo "Stop: this copy has changes that are not committed:"; git status --short | head -20
  echo "Commit them on a branch (or put them aside with git stash) first."; exit 1
fi
echo "Fetching Codeberg…"
git fetch -q origin --tags
git switch -q main
git merge -q --ff-only origin/main || { echo "Stop: this copy's main and Codeberg have gone different ways (git log origin/main..main). Sort that out first – see the DEBUGGING note at the top of this script."; exit 1; }
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
unzip -q "$zip" -d "$tmp"
src="$tmp/dyson-nestbox"
[ -d "$src" ] || { echo "Stop: this zip does not hold a dyson-nestbox folder."; exit 1; }
version=$(node -p "require('$src/package.json').version")
branch="release/$version"
if git rev-parse -q --verify "refs/tags/v$version" >/dev/null; then
  echo "Stop: v$version is already released. A published version is never changed – ask for the next version."; exit 1
fi
if git rev-parse -q --verify "refs/heads/$branch" >/dev/null || git rev-parse -q --verify "refs/remotes/origin/$branch" >/dev/null; then
  echo "Stop: the branch $branch already exists (here or on Codeberg). If it is an old attempt, delete it first:"
  echo "  git branch -D $branch; git push origin --delete $branch"; exit 1
fi
base=$(tr -d '[:space:]' < "$src/.nestbox-base" 2>/dev/null || true)
if [ -z "$base" ]; then
  echo "Note: this zip does not say which commit it was built on, so changes on Codeberg cannot be checked."
elif ! git cat-file -e "$base^{commit}" 2>/dev/null; then
  echo "Stop: the zip was built on commit $base, which is not on Codeberg."; exit 1
elif [ "$(git rev-parse HEAD)" != "$(git rev-parse "$base")" ]; then
  echo "Codeberg has commits made after this zip was built:"
  git log --oneline "$base..HEAD"
  undo=()
  while IFS= read -r f; do
    # Codeberg changed (or deleted) this file after the base, and the zip's copy is different: it would be undone.
    if [ -e "$src/$f" ] && ! cmp -s "$src/$f" "$f"; then undo+=("$f"); fi
  done < <(git diff --name-only "$base" HEAD)
  if [ ${#undo[@]} -gt 0 ] && [ "$force" != "--force" ]; then
    echo; echo "Stop: copying the zip would undo these changes from Codeberg:"; printf '  %s\n' "${undo[@]}"
    echo; echo "Nothing was changed. Send these files, or the output of:  git diff $base HEAD -- ${undo[*]}"
    echo "so they can be merged into the release first."
    exit 1
  fi
  echo "None of them is touched by this zip – going on."
else
  echo "Codeberg has not changed since this zip was built."
fi
git switch -q -c "$branch"
rsync -a --exclude '.nestbox-base' --exclude '.nestbox-remove' "$src/" ./
# 1.30.2: rsync never deletes, so a release that removes or moves a file lists it in .nestbox-remove (one path per
# line). Only files that git tracks, inside this repository, are removed – and git rm shows them in the commit.
if [ -f "$src/.nestbox-remove" ]; then
  while IFS= read -r f || [ -n "$f" ]; do
    case "$f" in ''|'#'*) continue ;; /*|*..*) echo "Skipped (not a path inside the repository): $f"; continue ;; esac
    if git ls-files --error-unmatch -- "$f" >/dev/null 2>&1; then git rm -q -- "$f" && echo "Removed (listed by the release): $f"; fi
  done < "$src/.nestbox-remove"
fi
echo; git status --short | head -60
url=$(git remote get-url origin | sed -E 's#^git@codeberg.org:#https://codeberg.org/#; s#\.git$##')
cat <<EOF

Copied onto the new branch $branch (main is unchanged). Next:
  npm test
  git add -A && git status --short | head -40
  git commit -s -m "Release $version: <what it adds>"
  git push -u origin $branch
Then open the pull request:  $url/compare/main...$branch
When the tests are green and it has been approved and merged:  scripts/tag-release.sh
EOF
