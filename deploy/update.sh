#!/bin/sh
# Updates Dyson Nestbox to the newest release and restarts it.
# If the new version does not start, it goes back to the previous one automatically.
#
#   sudo /opt/dyson-nestbox/deploy/update.sh          # newest release (tag); leave out sudo if you are root
#   sudo /opt/dyson-nestbox/deploy/update.sh v0.2.0   # a specific release
#
# 1.16.1: releases are signed. If /etc/dyson-nestbox/allowed_signers exists (see docs/install/updating.md,
# "Signed releases"), only a release tag signed by a key listed there is installed. Published release tags are
# never changed: if one was moved on the code host, the update stops.
#
# SPDX-License-Identifier: EUPL-1.2
set -eu

APP_DIR=${APP_DIR:-/opt/dyson-nestbox}
ENV_FILE=${ENV_FILE:-/etc/dyson-nestbox.env}
SIGNERS=${SIGNERS:-/etc/dyson-nestbox/allowed_signers}
SERVICE=${SERVICE:-nestbox}
PORT=$(grep -E '^PORT=' "$ENV_FILE" 2>/dev/null | cut -d= -f2 || true)
PORT=${PORT:-8080}

[ "$(id -u)" -eq 0 ] || { echo "Please run as root (with sudo if your server has it)."; exit 1; }
cd "$APP_DIR"
[ -d .git ] || { echo "$APP_DIR is not a git copy. See docs/install/updating.md (switching to git)."; exit 1; }

# Read the settings file the way systemd does (KEY=value per line), without running it as shell
# code, so values such as MAIL_FROM=Dyson Nestbox <no-reply@school.lu> are safe.
load_env() {
  [ -f "$ENV_FILE" ] || return 0
  while IFS= read -r line || [ -n "$line" ]; do
    case "$line" in ''|'#'*|';'*) continue ;; *=*) ;; *) continue ;; esac
    key=${line%%=*}; val=${line#*=}
    case "$key" in *[!A-Za-z0-9_]*|'') continue ;; esac
    case "$val" in \"*\") val=${val#\"}; val=${val%\"} ;; \'*\') val=${val#\'}; val=${val%\'} ;; esac
    export "$key=$val"
  done < "$ENV_FILE"
}
cli() { ( load_env; runuser -u nestbox -- node --no-warnings=ExperimentalWarning server/cli.js "$@" ); }
health() { curl -fsS "http://127.0.0.1:$PORT/api/health" 2>/dev/null; }

echo "1/4  Backing up the database…"
cli backup

echo "2/4  Fetching updates…"
ERR=$(mktemp); VER=$(mktemp)
trap 'rm -f "$ERR" "$VER"' EXIT
git fetch --quiet origin main
# Only server release tags (vX.Y.Z), and never a tag that changed after it was published.
if ! git fetch --quiet origin 'refs/tags/v*:refs/tags/v*' 2>"$ERR"; then
  if grep -q 'would clobber' "$ERR"; then
    echo "Stop: a release tag was changed on the code host after it was published:"; grep 'would clobber' "$ERR"
    echo "Published releases must never change. Ask the project (or, if you moved it yourself, see docs/install/updating.md)."
    exit 1
  fi
  cat "$ERR"
fi
OLD=$(git rev-parse HEAD)
TARGET=${1:-$(git tag -l 'v*.*.*' --sort=-v:refname | head -n 1)}
[ -n "$TARGET" ] || { echo "No release found."; exit 1; }
case "$TARGET" in v[0-9]*.[0-9]*.[0-9]*) ;; *) echo "Not a release name: $TARGET"; exit 1 ;; esac
if [ -f "$SIGNERS" ]; then
  if git -c gpg.format=ssh -c gpg.ssh.allowedSignersFile="$SIGNERS" verify-tag "$TARGET" 2>"$VER"; then
    echo "     Signature checked: $(grep -o 'Good "git" signature for [^ ]*' "$VER" | head -n 1)"
  else
    cat "$VER"
    echo "Stop: release $TARGET is not signed by a key in $SIGNERS."
    exit 1
  fi
elif [ "${REQUIRE_SIGNED:-0}" = 1 ]; then
  echo "Stop: $SIGNERS is missing, so the release cannot be checked. See docs/install/updating.md (Signed releases)."
  exit 1
else
  echo "     Note: releases are not checked, because $SIGNERS does not exist. See docs/install/updating.md (Signed releases)."
fi
if [ "$(git rev-parse "$TARGET^{commit}")" = "$OLD" ]; then
  echo "Already up to date ($TARGET)."
  exit 0
fi
git -c advice.detachedHead=false checkout --quiet "$TARGET"

echo "3/4  Restarting…"
systemctl restart "$SERVICE"

echo "4/4  Checking it started…"
i=0
until health >/dev/null; do
  i=$((i + 1))
  if [ $i -ge 20 ]; then
    echo "The new version did not start. Going back to the previous version."
    journalctl -u "$SERVICE" -n 30 --no-pager || true
    git -c advice.detachedHead=false checkout --quiet "$OLD"
    systemctl restart "$SERVICE"
    exit 1
  fi
  sleep 1
done
echo "Done: $(health)"
echo "What changed: $APP_DIR/CHANGELOG.md"
