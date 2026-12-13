#!/usr/bin/env bash
# Pins the Dockerfile's base image to its exact digest (1.34.0), so a build always starts from the same image
# until a reviewed change moves it on. Dependabot then proposes each new digest (weekly) as a reminder.
#   scripts/pin-images.sh           # FROM node:24-alpine  →  FROM node:24-alpine@sha256:…
#   scripts/pin-images.sh --check   # exit 1 if a FROM line has no digest (used by tests/supply-chain.test.js)
#   scripts/pin-images.sh --update  # look the digest up again for an already pinned line (same tag)
#
# Needs only curl. It asks Docker Hub (or the image's own registry) for the digest of the tag's image index, the
# value `docker buildx imagetools inspect node:24-alpine` shows as "Digest". Run it on the laptop before committing
# a release that changes the FROM line; the change shows in git diff for review.
#
# DEBUGGING: "no digest" = the registry did not answer (offline, or the tag does not exist). Check the tag on
# https://hub.docker.com/_/node and try again; nothing is changed when a lookup fails.
# SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
# SPDX-License-Identifier: EUPL-1.2
set -euo pipefail
cd "$(dirname "$0")/.."
mode="${1:-pin}"
files=(Dockerfile)

ACCEPT='application/vnd.oci.image.index.v1+json,application/vnd.docker.distribution.manifest.list.v2+json,application/vnd.oci.image.manifest.v1+json,application/vnd.docker.distribution.manifest.v2+json'

# digest <image> <tag>  →  sha256:…
digest() {
  local image="$1" tag="$2" host repo url hdrs auth realm service token
  case "$image" in
    */*.*/*|*.*/*) host="${image%%/*}"; repo="${image#*/}" ;;   # registry.example.org/team/app
    */*) host=registry-1.docker.io; repo="$image" ;;          # team/app on Docker Hub
    *) host=registry-1.docker.io; repo="library/$image" ;;     # node → library/node
  esac
  url="${PIN_IMAGES_SCHEME:-https}://$host/v2/$repo/manifests/$tag"  # PIN_IMAGES_SCHEME=http: tests only
  hdrs=$(curl -sSI -H "Accept: $ACCEPT" "$url" | tr -d '\r') || return 1
  if ! head -1 <<<"$hdrs" | grep -q ' 200'; then
    # Anonymous token, as the registry's 401 answer describes (Docker Hub: auth.docker.io).
    auth=$(grep -i '^www-authenticate:' <<<"$hdrs" || true)
    realm=$(sed -n 's/.*realm="\([^"]*\)".*/\1/p' <<<"$auth")
    service=$(sed -n 's/.*service="\([^"]*\)".*/\1/p' <<<"$auth")
    [ -n "$realm" ] || return 1
    token=$(curl -fsS "$realm?service=$service&scope=repository:$repo:pull" | sed -n 's/.*"token" *: *"\([^"]*\)".*/\1/p')
    [ -n "$token" ] || return 1
    hdrs=$(curl -fsSI -H "Accept: $ACCEPT" -H "Authorization: Bearer $token" "$url" | tr -d '\r') || return 1
  fi
  awk -F': ' 'tolower($1)=="docker-content-digest"{print $2}' <<<"$hdrs" | grep -E '^sha256:[0-9a-f]{64}$'
}

status=0
for f in "${files[@]}"; do
  while IFS= read -r line; do
    ref=$(awk '{print $2}' <<<"$line")
    base="${ref%@*}"; image="${base%:*}"; tag="${base##*:}"
    [ "$tag" = "$base" ] && tag=latest
    if [ "$mode" = "--check" ]; then
      [[ "$ref" == *@sha256:* ]] || { echo "$f: not pinned by digest: $line"; status=1; }
      continue
    fi
    [[ "$ref" == *@sha256:* && "$mode" != "--update" ]] && { echo "$f: already pinned: $ref"; continue; }
    d=$(digest "$image" "$tag") || { echo "$f: no digest for $image:$tag – nothing changed"; exit 1; }
    new="$image:$tag@$d"
    # Replace only this FROM line's image reference; the rest of the line (AS name) stays.
    python3 - "$f" "$ref" "$new" <<'EOF'
import sys
path, old, new = sys.argv[1:]
text = open(path, encoding='utf-8').read().splitlines(keepends=True)
for i, l in enumerate(text):
    parts = l.split()
    if len(parts) >= 2 and parts[0].upper() == 'FROM' and parts[1] == old:
        text[i] = l.replace(old, new, 1)
open(path, 'w', encoding='utf-8').write(''.join(text))
EOF
    echo "$f: $ref → $new"
  done < <(grep -E '^[[:space:]]*FROM[[:space:]]' "$f")
done
exit $status
