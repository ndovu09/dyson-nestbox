#!/bin/sh
# Installs an update that an admin asked for on the admin page (Admin → Updates).
# Started as root by systemd (nestbox-update.path → nestbox-update.service) when the web
# app writes DATA_DIR/update-request. Only a release tag newer than the installed version
# is accepted, and (1.16.1) only if it is signed by a key in /etc/dyson-nestbox/allowed_signers;
# the work is done by deploy/update.sh, which backs up first and rolls back if the new version
# does not start.
# 1.16.1: progress and the log are written to a folder that only root can change
# (/var/lib/dyson-nestbox-update), never into the app's own data folder, and the request file
# is only read if it is an ordinary file.
# 1.45.0: releases come from the project's repository or, when it cannot be reached, its mirror
# (deploy/fetch-releases.sh); the status file says which host was used ("via", "mirror").
# SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
# SPDX-License-Identifier: EUPL-1.2
set -u
APP_DIR=${APP_DIR:-/opt/dyson-nestbox}
ENV_FILE=${ENV_FILE:-/etc/dyson-nestbox.env}
DATA_DIR=$(grep -E '^DATA_DIR=' "$ENV_FILE" 2>/dev/null | tail -1 | cut -d= -f2- | tr -d '"')
DATA_DIR=${DATA_DIR:-/var/lib/dyson-nestbox}
UPDATE_DIR=${UPDATE_DIR:-/var/lib/dyson-nestbox-update}
REQ="$DATA_DIR/update-request"
STATUS="$UPDATE_DIR/update-status.json"
LOG="$UPDATE_DIR/update.log"

mkdir -p "$UPDATE_DIR" && chown root:root "$UPDATE_DIR" && chmod 755 "$UPDATE_DIR"
[ -e "$REQ" ] || [ -L "$REQ" ] || exit 0
if [ -L "$REQ" ] || [ ! -f "$REQ" ]; then rm -f "$REQ"; exit 1; fi
TAG=$(head -c 32 "$REQ" | tr -cd 'v0-9.')
rm -f "$REQ"

VIA=''; MIRROR=false
status() {
  printf '{"state":"%s","tag":"%s","from":"%s","at":"%s","via":"%s","mirror":%s}\n' "$1" "$TAG" "${CURRENT:-}" "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$VIA" "$MIRROR" > "$STATUS.tmp"
  chmod 644 "$STATUS.tmp" && mv "$STATUS.tmp" "$STATUS"
}
say() { echo "$1" > "$LOG"; chmod 644 "$LOG"; }

case "$TAG" in
  v[0-9]*.[0-9]*.[0-9]*) ;;
  *) status refused; say "Not a release name: $TAG"; exit 1 ;;
esac
CURRENT="v$(node -p "require('$APP_DIR/package.json').version" 2>/dev/null)"
NEWEST=$(printf '%s\n%s\n' "$CURRENT" "$TAG" | sort -V | tail -1)
# 1.48.0: asked twice (a second press of Install, or an update over SSH at the same moment): not an error.
if [ "$TAG" = "$CURRENT" ]; then
  status current; say "$TAG is already installed. Nothing was changed."; exit 0
fi
if [ "$NEWEST" != "$TAG" ]; then
  status refused; say "Only newer releases can be installed from the admin page ($CURRENT → $TAG)."; exit 1
fi
if [ ! -f /etc/dyson-nestbox/allowed_signers ]; then
  status refused; say "Updates from the admin page need signed releases: /etc/dyson-nestbox/allowed_signers is missing. See docs/install/updating.md (Signed releases), or update over SSH."; exit 1
fi
cd "$APP_DIR" || exit 1
# 1.45.0: from the project's repository or, if it cannot be reached, its mirror (see deploy/fetch-releases.sh).
export APP_DIR ENV_FILE
RC=0; FETCH=$(sh "$APP_DIR/deploy/fetch-releases.sh" 2>&1) || RC=$?
FROM=$(printf '%s\n' "$FETCH" | grep -m 1 'Releases from:' || true)
VIA=$(printf '%s\n' "$FROM" | sed -E 's/.*Releases from: ([^ ]*).*/\1/' | tr -cd 'A-Za-z0-9.-' | cut -c1-100)
case "$FROM" in *'(mirror'*) MIRROR=true ;; esac
if [ "$RC" -eq 2 ]; then status refused; say "$FETCH"; exit 1; fi
if ! git rev-parse --verify --quiet "refs/tags/$TAG" >/dev/null; then
  status refused; say "$FETCH
Release $TAG was not found in the project's repository or its mirror."; exit 1
fi

status running
# Run a copy, because the update replaces the scripts in this folder.
RUN=$(mktemp)
cp "$APP_DIR/deploy/update.sh" "$RUN"
if { printf '%s\n' "$FETCH"; REQUIRE_SIGNED=1 FETCHED=1 sh "$RUN" "$TAG"; } > "$LOG" 2>&1; then status 'done'; else status failed; fi
rm -f "$RUN"
chmod 644 "$LOG"
