#!/bin/sh
# Fetches the release tags (vX.Y.Z) for deploy/update.sh and deploy/web-update.sh (1.45.0).
#
# First from the project's own repository (the git remote "origin", normally Codeberg). Only when that cannot be
# reached, from a mirror: UPDATE_FALLBACK_REPO in /etc/dyson-nestbox.env, or – when it is not set and origin is the
# official project – its GitHub mirror. UPDATE_FALLBACK_REPO= (empty) turns the mirror off.
#
# The mirror is never trusted more than the project:
#   - a tag this server already has is never replaced; if the mirror has the same tag with other contents, this stops;
#   - a new tag from the mirror is only added, and update.sh still installs it only if it is signed by a key in
#     /etc/dyson-nestbox/allowed_signers (or with ALLOW_UNSIGNED=1 on your own fork);
#   - only https:// addresses are used, git never asks for a password, and nothing but release tags is kept.
#
# Exit status: 0 = fetched (the last line says from where), 1 = no host could be reached (the releases this server
# already knows can still be installed), 2 = a published release tag was changed: stop.
#
# SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
# SPDX-License-Identifier: EUPL-1.2
set -u

APP_DIR=${APP_DIR:-/opt/dyson-nestbox}
ENV_FILE=${ENV_FILE:-/etc/dyson-nestbox.env}
OFFICIAL='https://codeberg.org/ndovu09/dyson-nestbox'
OFFICIAL_MIRROR='https://github.com/ndovu09/dyson-nestbox'
NS='refs/nestbox-mirror'
export GIT_TERMINAL_PROMPT=0 GIT_ASKPASS=/bin/true SSH_ASKPASS=/bin/true

cd "$APP_DIR" || exit 1
ERR=$(mktemp)
cleanup() { git for-each-ref --format='delete %(refname)' "$NS/" 2>/dev/null | git update-ref --stdin 2>/dev/null; rm -f "$ERR"; }
trap cleanup EXIT

# The host name of a repository address, for messages (https://host/…, git@host:…).
host_of() { printf '%s\n' "$1" | sed -E 's#^[A-Za-z+]+://([^@/]*@)?([^/:]+).*#\2#; s#^[^@/]*@([^:]+):.*#\1#'; }
# The first line of git's complaint, without anything that looks like a password in an address.
why() { grep -m 1 -E 'fatal|error|unable|Could not' "$ERR" | sed -E 's#://[^/@]*@#://#g' | cut -c1-200; }
is_release() { printf '%s\n' "$1" | grep -qE '^v[0-9]+\.[0-9]+\.[0-9]+$'; }

ORIGIN=$(git config --get remote.origin.url 2>/dev/null || true)   # as written, before any url.*.insteadOf
OHOST=$(host_of "$ORIGIN")

# 1. The project's own repository. A tag that moved there stops everything (git refuses to "clobber" it).
# Not --quiet: with it, git does not say "would clobber", and a moved tag looked like an unreachable host.
if git fetch origin 'refs/tags/v*:refs/tags/v*' 2>"$ERR"; then
  git fetch --quiet origin main 2>/dev/null || true
  echo "     Releases from: $OHOST"
  exit 0
fi
if grep -q 'would clobber' "$ERR"; then
  echo "Stop: a release tag was changed on the code host after it was published:"; grep 'would clobber' "$ERR"
  echo "Published releases must never change. Ask the project (or, if you moved it yourself, see docs/install/updating.md)."
  exit 2
fi
echo "     $OHOST could not be reached: $(why)"

# 2. The mirror.
if grep -qE '^UPDATE_FALLBACK_REPO=' "$ENV_FILE" 2>/dev/null; then
  FALLBACK=$(grep -E '^UPDATE_FALLBACK_REPO=' "$ENV_FILE" | tail -n 1 | cut -d= -f2- | tr -d "\"' \r")
else
  case "$ORIGIN" in "$OFFICIAL"|"$OFFICIAL.git"|"$OFFICIAL/") FALLBACK=$OFFICIAL_MIRROR ;; *) FALLBACK='' ;; esac
fi
FALLBACK=${FALLBACK%/}
if [ -z "$FALLBACK" ]; then
  echo "     No mirror is set (UPDATE_FALLBACK_REPO), so only releases this server already has can be installed."
  exit 1
fi
if ! printf '%s\n' "$FALLBACK" | grep -qE '^https://[A-Za-z0-9.-]+/[A-Za-z0-9._-]+/[A-Za-z0-9._-]+$'; then
  echo "     UPDATE_FALLBACK_REPO is not an https:// project address (https://host/owner/project); it was not used."
  exit 1
fi
MHOST=$(host_of "$FALLBACK")
cleanup; ERR=$(mktemp)
if ! git fetch --quiet --no-tags "$FALLBACK" "+refs/tags/v*:$NS/v*" 2>"$ERR"; then
  echo "     The mirror $MHOST could not be reached either: $(why)"
  exit 1
fi

# Compare first, change nothing until every tag the mirror shares with this server is the same.
CHANGED=''
for ref in $(git for-each-ref --format='%(refname)' "$NS/"); do
  tag=${ref#"$NS"/}
  is_release "$tag" || continue
  mine=$(git rev-parse -q --verify "refs/tags/$tag" 2>/dev/null) || continue
  [ "$mine" = "$(git rev-parse "$ref")" ] || CHANGED="$CHANGED $tag"
done
if [ -n "$CHANGED" ]; then
  echo "Stop: the mirror $MHOST has release tags that differ from the ones this server already has:$CHANGED"
  echo "Nothing was taken from it. Tell the project (see SECURITY.md); updates from $OHOST still work when it answers."
  exit 2
fi
NEW=''
for ref in $(git for-each-ref --format='%(refname)' "$NS/"); do
  tag=${ref#"$NS"/}
  is_release "$tag" || continue
  # The empty old value means "only if it does not exist yet": a tag is added, never replaced.
  git update-ref "refs/tags/$tag" "$(git rev-parse "$ref")" '' 2>/dev/null && NEW="$NEW $tag"
done
[ -z "$NEW" ] || echo "     New from the mirror:$NEW"
echo "     Releases from: $MHOST (mirror, because $OHOST could not be reached)"
exit 0
