#!/bin/sh
# Updates Dyson-Nestbox to the newest release and restarts it.
# If the new version does not start, it goes back to the previous one automatically.
#
#   sudo /opt/dyson-nestbox/deploy/update.sh          # newest release (tag); leave out sudo if you are root
#   sudo /opt/dyson-nestbox/deploy/update.sh v0.2.0   # a specific release
#   sudo /opt/dyson-nestbox/deploy/update.sh v1.45.0 --downgrade   # an older release, on purpose (1.47.0)
#
# 1.16.1: releases are signed; only a release tag signed by a key in /etc/dyson-nestbox/allowed_signers is installed.
# 1.20.0: if that file is missing, the project's key is installed there first – after checking that its fingerprint
# is the one published in SECURITY.md – so every server checks signatures, also those set up before 1.16.1.
# (For your own fork without signed tags: ALLOW_UNSIGNED=1.) Published release tags are never changed: if one was
# moved on the code host, the update stops.
# 1.45.0: when the project's repository cannot be reached, the release tags come from its mirror instead
# (deploy/fetch-releases.sh, UPDATE_FALLBACK_REPO); the same signature check applies.
# 1.47.0: a release is installed only if the version in its package.json matches its tag name, and never an older
# version than the one running (or the same version with other code) unless --downgrade is given. A signed tag of
# another project, or one pushed to the wrong repository by mistake, is refused that way.
#
# SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
# SPDX-License-Identifier: EUPL-1.2
set -eu

ARG_TARGET=''; DOWNGRADE=0
for a in "$@"; do
  case "$a" in
    --downgrade) DOWNGRADE=1 ;;
    -*) echo "Unknown option: $a"; exit 1 ;;
    *) [ -z "$ARG_TARGET" ] || { echo "Only one release at a time."; exit 1; }; ARG_TARGET=$a ;;
  esac
done

APP_DIR=${APP_DIR:-/opt/dyson-nestbox}
ENV_FILE=${ENV_FILE:-/etc/dyson-nestbox.env}
SIGNERS=${SIGNERS:-/etc/dyson-nestbox/allowed_signers}
SERVICE=${SERVICE:-nestbox}
# 1.30.1: the release keys of the project's maintainers, one fingerprint each, separated by spaces – the same as in
# SECURITY.md. Each maintainer signs with their own key; keys are never shared. A first install trusts only the lines
# of deploy/allowed_signers whose key is listed here; a server that already trusts keys adds another one with
# deploy/trust-signer.sh. Add a fingerprint only in a pull request approved by another maintainer.
RELEASE_KEY_FPS='SHA256:croTeZdqPXD4BZXp3QPnVWmMwqOVg1Zrv4HNWqZvHLM'
PORT=$(grep -E '^PORT=' "$ENV_FILE" 2>/dev/null | cut -d= -f2 || true)
PORT=${PORT:-8080}

[ "$(id -u)" -eq 0 ] || { echo "Please run as root (with sudo if your server has it)."; exit 1; }
cd "$APP_DIR"
[ -d .git ] || { echo "$APP_DIR is not a git copy. See docs/install/updating.md (switching to git)."; exit 1; }

# Read the settings file the way systemd does (KEY=value per line), without running it as shell
# code, so values such as MAIL_FROM=Dyson-Nestbox <no-reply@school.lu> are safe.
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
# Only server release tags (vX.Y.Z), and never a tag that changed after it was published.
# 1.45.0: deploy/fetch-releases.sh asks the project's repository and, only if it cannot be reached, its mirror
# (UPDATE_FALLBACK_REPO); a tag from the mirror must still pass the signature check below. (Before 1.45.0 an
# unreachable Codeberg stopped this script here.) web-update.sh has fetched already and says so with FETCHED=1.
if [ "${FETCHED:-0}" != 1 ]; then
  if [ -f "$APP_DIR/deploy/fetch-releases.sh" ]; then
    RC=0; export APP_DIR ENV_FILE; sh "$APP_DIR/deploy/fetch-releases.sh" || RC=$?
    [ "$RC" -ne 2 ] || exit 1
  elif ! git fetch origin 'refs/tags/v*:refs/tags/v*' 2>"$ERR"; then
    if grep -q 'would clobber' "$ERR"; then
      echo "Stop: a release tag was changed on the code host after it was published:"; grep 'would clobber' "$ERR"
      echo "Published releases must never change. Ask the project (or, if you moved it yourself, see docs/install/updating.md)."
      exit 1
    fi
    cat "$ERR"
  fi
fi
OLD=$(git rev-parse HEAD)
TARGET=${ARG_TARGET:-$(git tag -l 'v*.*.*' --sort=-v:refname | head -n 1)}
[ -n "$TARGET" ] || { echo "No release found."; exit 1; }
case "$TARGET" in v[0-9]*.[0-9]*.[0-9]*) ;; *) echo "Not a release name: $TARGET"; exit 1 ;; esac
if [ ! -f "$SIGNERS" ] && [ "${ALLOW_UNSIGNED:-0}" != 1 ]; then
  KEYFILE="$APP_DIR/deploy/allowed_signers"
  # Only the lines whose key is one of the maintainers' published fingerprints (RELEASE_KEY_FPS) are trusted.
  TRUSTED=$(mktemp); FOUND=''; OTHERS=''
  if [ -f "$KEYFILE" ]; then
    while IFS= read -r line || [ -n "$line" ]; do
      key=$(printf '%s\n' "$line" | grep -o 'ssh-ed25519 [A-Za-z0-9+/=]*' || true)
      [ -n "$key" ] || continue
      fp=$(printf '%s\n' "$key" | ssh-keygen -lf /dev/stdin 2>/dev/null | awk '{print $2}' || true)
      case " $RELEASE_KEY_FPS " in
        *" $fp "*) [ -n "$fp" ] && { printf '%s\n' "$line" >> "$TRUSTED"; FOUND="$FOUND $fp"; } ;;
        *) OTHERS="$OTHERS ${fp:-unreadable}" ;;
      esac
    done < "$KEYFILE"
  fi
  if [ -s "$TRUSTED" ]; then
    mkdir -p "$(dirname "$SIGNERS")"
    install -m 644 "$TRUSTED" "$SIGNERS"
    echo "     Installed the project's release keys to $SIGNERS:$FOUND"
    echo "     The same as in SECURITY.md. From now on only signed releases are installed."
    [ -z "$OTHERS" ] || echo "     Not trusted (not a published maintainer key):$OTHERS"
    rm -f "$TRUSTED"
  else
    rm -f "$TRUSTED"
    echo "Stop: $SIGNERS is missing, and no release key could be checked."
    [ -f "$KEYFILE" ] || echo "     $KEYFILE is not there."
    [ -z "$OTHERS" ] || echo "     Its keys have the fingerprints$OTHERS – none of the published ones ($RELEASE_KEY_FPS, SECURITY.md)."
    command -v ssh-keygen >/dev/null 2>&1 || echo "     ssh-keygen is missing: apt install -y openssh-client"
    echo "     See docs/install/updating.md (Signed releases). For your own fork without signed tags: ALLOW_UNSIGNED=1 $0"
    exit 1
  fi
fi
if [ -f "$SIGNERS" ]; then
  if git -c gpg.format=ssh -c gpg.ssh.allowedSignersFile="$SIGNERS" verify-tag "$TARGET" 2>"$VER"; then
    echo "     Signature checked: $(grep -o 'Good "git" signature for [^ ]*' "$VER" | head -n 1)"
  else
    cat "$VER"
    echo "Stop: release $TARGET is not signed by a key in $SIGNERS."
    echo "     If it was signed by a maintainer this server does not trust yet, check their fingerprint in SECURITY.md"
    echo "     and on their Codeberg profile, then: sudo $APP_DIR/deploy/trust-signer.sh SHA256:… (see docs/install/updating.md)."
    exit 1
  fi
else
  echo "     Note: releases are not checked (ALLOW_UNSIGNED=1)."
fi
if [ "$(git rev-parse "$TARGET^{commit}")" = "$OLD" ]; then
  echo "Already up to date ($TARGET)."
  exit 0
fi
# 1.47.0: the tag must be a Dyson-Nestbox release of that version, and not older than what runs now.
if [ -f "$APP_DIR/deploy/check-release.sh" ]; then
  sh "$APP_DIR/deploy/check-release.sh" "$TARGET" "$OLD" "$DOWNGRADE" || exit 1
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
