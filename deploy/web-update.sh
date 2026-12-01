#!/bin/sh
# Installs an update that an admin asked for on the admin page (Admin → Updates).
# Started as root by systemd (nestbox-update.path → nestbox-update.service) when the web
# app writes DATA_DIR/update-request. Only a release tag newer than the installed version
# is accepted; the work is done by deploy/update.sh, which backs up first and rolls back
# if the new version does not start.
# SPDX-License-Identifier: EUPL-1.2
set -u
APP_DIR=${APP_DIR:-/opt/dyson-nestbox}
ENV_FILE=${ENV_FILE:-/etc/dyson-nestbox.env}
DATA_DIR=$(grep -E '^DATA_DIR=' "$ENV_FILE" 2>/dev/null | tail -1 | cut -d= -f2- | tr -d '"')
DATA_DIR=${DATA_DIR:-/var/lib/dyson-nestbox}
REQ="$DATA_DIR/update-request"
STATUS="$DATA_DIR/update-status.json"
LOG="$DATA_DIR/update.log"

[ -f "$REQ" ] || exit 0
TAG=$(head -c 32 "$REQ" | tr -cd 'v0-9.')
rm -f "$REQ"

status() {
  printf '{"state":"%s","tag":"%s","from":"%s","at":"%s"}\n' "$1" "$TAG" "${CURRENT:-}" "$(date -u +%Y-%m-%dT%H:%M:%SZ)" > "$STATUS.tmp"
  chmod 644 "$STATUS.tmp" && mv "$STATUS.tmp" "$STATUS"
}

case "$TAG" in
  v[0-9]*.[0-9]*.[0-9]*) ;;
  *) status refused; echo "Not a release name: $TAG" > "$LOG"; chmod 644 "$LOG"; exit 1 ;;
esac
CURRENT="v$(node -p "require('$APP_DIR/package.json').version" 2>/dev/null)"
NEWEST=$(printf '%s\n%s\n' "$CURRENT" "$TAG" | sort -V | tail -1)
if [ "$TAG" = "$CURRENT" ] || [ "$NEWEST" != "$TAG" ]; then
  status refused; echo "Only newer releases can be installed from the admin page ($CURRENT → $TAG)." > "$LOG"; chmod 644 "$LOG"; exit 1
fi
cd "$APP_DIR" || exit 1
git fetch --quiet --tags origin 2>/dev/null
if ! git rev-parse --verify --quiet "refs/tags/$TAG" >/dev/null; then
  status refused; echo "Release $TAG was not found in the project's repository." > "$LOG"; chmod 644 "$LOG"; exit 1
fi

status running
# Run a copy, because the update replaces the scripts in this folder.
RUN=$(mktemp)
cp "$APP_DIR/deploy/update.sh" "$RUN"
if APP_DIR="$APP_DIR" ENV_FILE="$ENV_FILE" sh "$RUN" "$TAG" > "$LOG" 2>&1; then status done; else status failed; fi
rm -f "$RUN"
chmod 644 "$LOG"
