#!/usr/bin/env bash
# Puts a release zip into this repository safely (1.29.0), so a change made on Codeberg is never undone by mistake.
#   scripts/apply-release.sh ~/Downloads/dyson-nestbox-1.29.0.zip
# What it does:
#   1. Stops if this copy has changes that are not committed.
#   2. Fetches Codeberg (origin) and brings this copy up to date – only if that needs no merge.
#   3. Reads which Codeberg commit the zip was built on (the file .nestbox-base inside the zip). If Codeberg has
#      moved on since, it lists the new commits, and STOPS if copying the zip would undo any of them. Nothing is
#      changed then: send the listed files (or the output of the git diff it prints) so they are merged first.
#   4. Copies the zip in with rsync (never deleting files, so deploy/allowed_signers and the keys stay) and shows
#      what changed. Then: npm test, commit, sign the tag – as in the install guide.
# Add --force as a second argument only when you are sure the listed changes should be replaced.
# SPDX-License-Identifier: EUPL-1.2
set -euo pipefail
zip="${1:?Usage: scripts/apply-release.sh <release zip> [--force]}"
force="${2:-}"
[ -f "$zip" ] || { echo "Stop: $zip not found."; exit 1; }
cd "$(git rev-parse --show-toplevel)"
if [ -n "$(git status --porcelain)" ]; then
  echo "Stop: this copy has changes that are not committed:"; git status --short | head -20
  echo "Commit them (or put them aside with git stash) first."; exit 1
fi
echo "Fetching Codeberg…"
git fetch -q origin --tags
git merge -q --ff-only origin/main || { echo "Stop: this copy and Codeberg have gone different ways (git log origin/main..main). Sort that out first."; exit 1; }
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
unzip -q "$zip" -d "$tmp"
src="$tmp/dyson-nestbox"
[ -d "$src" ] || { echo "Stop: this zip does not hold a dyson-nestbox folder."; exit 1; }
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
rsync -a --exclude '.nestbox-base' "$src/" ./
echo; git status --short | head -60
echo; echo "Copied. Next: npm test, then commit and sign the tag (see the install guide)."
