#!/usr/bin/env bash
# Signs and publishes a release once its pull request is merged into main (1.30.1).
#   scripts/tag-release.sh                    # the version in package.json on main
#   scripts/tag-release.sh --skip-test-check  # only if Codeberg's tests cannot run (Actions switched off)
#   scripts/tag-release.sh --skip-mirror-check  # only if the GitHub mirror is down (say so in the release notes)
#
# What it does:
#   1. Stops if this copy has changes that are not committed; switches to main and brings it up to date.
#   2. Checks the release is complete: package.json, web/sw.js and CHANGELOG.md all name the same new version,
#      and its tag does not exist yet (a published tag is never moved – a mistake gets the next version).
#   3. Asks Codeberg whether its tests passed on exactly this commit of main. Green → goes on; still running →
#      stops, try again in a minute; red or none → stops.
#   4. 1.46.0: no dependency problems (scripts/check-dependencies.mjs: licences, hashes, known malicious packages,
#      HIGH or CRITICAL vulnerabilities not accounted for in docs/security/vex.json), and the security checks that
#      run only on the GitHub mirror passed on this commit (scripts/mirror-checks.mjs: Trivy, Gitleaks; Semgrep and
#      CodeQL not failed). See docs/security/policies.md.
#   5. Signs the tag with the release key (ssh-add it first), checks the signature, pushes the tag and makes the
#      Codeberg release with the printable guides and the SBOM (scripts/codeberg-release.mjs, scripts/sbom.mjs).
#      Prints the server command.
#
# DEBUGGING: the test check is a plain GET of https://codeberg.org/api/v1/repos/<owner>/<repo>/commits/<sha>/status
# (no token needed for a public repository); open it in a browser to see what Codeberg reports.
# SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
# SPDX-License-Identifier: EUPL-1.2
set -euo pipefail
skip=""; skip_mirror=""
for a in "$@"; do
  case "$a" in
    --skip-test-check) skip="$a" ;;
    --skip-mirror-check) skip_mirror=1 ;;
    *) echo "Unknown option: $a"; exit 1 ;;
  esac
done
cd "$(git rev-parse --show-toplevel)"
if [ -n "$(git status --porcelain)" ]; then
  echo "Stop: this copy has changes that are not committed:"; git status --short | head -20; exit 1
fi
echo "Fetching Codeberg…"
git fetch -q --prune origin --tags
git switch -q main
git merge -q --ff-only origin/main || { echo "Stop: this copy's main and Codeberg have gone different ways (git log origin/main..main)."; exit 1; }
version=$(node -p "require('./package.json').version")
# 1.47.0: only in a Dyson-Nestbox copy. On 20 December 2026 a Dyson-Roost tag (v0.4.1) was made in this repository
# by mistake; a tag made here always says "Dyson-Nestbox <version>" and always matches package.json.
name=$(node -p "require('./package.json').name")
[ "$name" = "dyson-nestbox" ] || { echo "Stop: this is not a Dyson-Nestbox copy (package.json says \"$name\"). Tag other projects in their own folder."; exit 1; }
tag="v$version"
if git rev-parse -q --verify "refs/tags/$tag" >/dev/null; then
  # 1.30.2: main still holds the version that is already released – almost always a release pull request not merged yet.
  open=$(git branch -r --list 'origin/release/*' | sed 's#^ *origin/##' | tr '\n' ' ')
  echo "Stop: main is still at $version, which is already released ($tag)."
  if [ -n "$open" ]; then echo "      Merge the release pull request first ($open), then run this again."
  else echo "      Merge the new release's pull request first, then run this again. (A published tag is never moved.)"; fi
  exit 1
fi
grep -q "nestbox-v$version'" web/sw.js || { echo "Stop: web/sw.js does not say nestbox-v$version."; exit 1; }
grep -q "^## \[$version\]" CHANGELOG.md || { echo "Stop: CHANGELOG.md has no section for $version."; exit 1; }
sha=$(git rev-parse HEAD)
url=$(git remote get-url origin | sed -E 's#^git@codeberg.org:#https://codeberg.org/#; s#^https://[^@/]*@#https://#; s#\.git$##')
repo=${url#https://codeberg.org/}
if [ "$skip" = "--skip-test-check" ]; then
  echo "Not checking Codeberg's tests (--skip-test-check). Run npm test yourself first."
else
  state=$(node -e '
    fetch(process.argv[1]).then((r) => r.ok ? r.json() : Promise.reject(new Error("HTTP " + r.status)))
      .then((s) => console.log((s.statuses || []).length ? s.state : "none"))
      .catch((e) => console.log("unreachable " + e.message));
  ' "https://codeberg.org/api/v1/repos/$repo/commits/$sha/status")
  case "$state" in
    success) echo "Codeberg's tests passed on ${sha:0:7}." ;;
    pending) echo "Stop: Codeberg's tests are still running on ${sha:0:7}. Try again in a minute: $url/actions"; exit 1 ;;
    none) echo "Stop: Codeberg has no test result for ${sha:0:7}. Are Actions switched on (Settings → Units)? See $url/actions"; exit 1 ;;
    unreachable*) echo "Stop: could not ask Codeberg ($state). Check the connection, or use --skip-test-check after npm test."; exit 1 ;;
    *) echo "Stop: Codeberg's tests did not pass on ${sha:0:7} ($state): $url/actions"; exit 1 ;;
  esac
fi
# 1.46.0: the dependency and mirror checks of docs/security/policies.md ("Before a release").
echo "Checking the dependencies (OSV, licences, hashes)…"
rc=0; node scripts/check-dependencies.mjs || rc=$?
case "$rc" in
  0) ;;
  2) echo "Stop: OSV could not be asked. Try again later."; exit 1 ;;
  *) echo "Stop: fix the dependency problems above in a new release first (or account for them in docs/security/vex.json)."; exit 1 ;;
esac
mirror=""
[ "$repo" = "ndovu09/dyson-nestbox" ] && mirror="ndovu09/dyson-nestbox"
mirror="${NESTBOX_GITHUB_MIRROR:-$mirror}"
if [ -n "$skip_mirror" ]; then
  echo "Not checking the GitHub mirror's security checks (--skip-mirror-check). Say so in the release notes."
elif [ -z "$mirror" ]; then
  echo "No GitHub mirror known (set NESTBOX_GITHUB_MIRROR=owner/repo to check one)."
else
  echo "Checking the security scans on the GitHub mirror ($mirror)…"
  rc=0; node scripts/mirror-checks.mjs "$sha" "$mirror" || rc=$?
  case "$rc" in
    0) ;;
    2) echo "Stop: not finished yet. Try again in a few minutes."; exit 1 ;;
    3) echo "Stop: GitHub could not be asked. Try again, or use --skip-mirror-check if GitHub is down."; exit 1 ;;
    *) echo "Stop: fix what failed in a new release first."; exit 1 ;;
  esac
fi

echo "Signing $tag (the release key must be loaded: ssh-add ~/Documents/keys/nestbox-release)…"
git tag -s "$tag" -m "Dyson-Nestbox $version"
git tag -v "$tag"
git push origin "$tag"
# 1.46.0: the SBOM goes with the release (the same file GitHub's release workflow makes).
sbom_dir=$(mktemp -d); trap 'rm -rf "$sbom_dir"' EXIT
SOURCE_DATE_EPOCH=$(git log -1 --format=%ct "$tag") node scripts/sbom.mjs server "$version" > "$sbom_dir/dyson-nestbox-$version.cdx.json"
node scripts/codeberg-release.mjs --attach "$sbom_dir/dyson-nestbox-$version.cdx.json"
cat <<EOF

Released $tag. On each server:
  sudo /opt/dyson-nestbox/deploy/update.sh $tag
EOF
