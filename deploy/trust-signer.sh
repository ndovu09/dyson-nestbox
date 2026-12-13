#!/usr/bin/env bash
# Chooses whose signed releases this server installs (1.30.1). The project has more than one maintainer, and each
# signs releases with their own key; a server installs a release only if its tag is signed by a key it trusts
# (/etc/dyson-nestbox/allowed_signers). That file is never changed by an update: an admin changes it here.
#
#   sudo /opt/dyson-nestbox/deploy/trust-signer.sh --list
#   sudo /opt/dyson-nestbox/deploy/trust-signer.sh SHA256:…            trust a maintainer's key
#   sudo /opt/dyson-nestbox/deploy/trust-signer.sh --remove SHA256:…   stop trusting it (for example someone who left)
#
# Before trusting a key, compare its fingerprint in two places: SECURITY.md in the project and the maintainer's own
# Codeberg profile (or ask them in person). The key itself is taken only from this installed version's
# deploy/allowed_signers – so update to the release that adds it first.
# SPDX-FileCopyrightText: 2026 The Dyson Nestbox contributors
# SPDX-License-Identifier: EUPL-1.2
set -euo pipefail
APP_DIR=${APP_DIR:-/opt/dyson-nestbox}
SIGNERS=${SIGNERS:-/etc/dyson-nestbox/allowed_signers}
KEYFILE="$APP_DIR/deploy/allowed_signers"
[ "$(id -u)" -eq 0 ] || [ "${NESTBOX_TEST:-0}" = 1 ] || { echo "Please run as root (with sudo)."; exit 1; }
command -v ssh-keygen >/dev/null 2>&1 || { echo "Stop: ssh-keygen is missing: apt install -y openssh-client"; exit 1; }

# One "fingerprint  name" line per key in a signers file.
fps() {
  [ -f "$1" ] || return 0
  while IFS= read -r line || [ -n "$line" ]; do
    key=$(printf '%s\n' "$line" | grep -o 'ssh-ed25519 [A-Za-z0-9+/=]*' || true)
    [ -n "$key" ] || continue
    fp=$(printf '%s\n' "$key" | ssh-keygen -lf /dev/stdin 2>/dev/null | awk '{print $2}' || true)
    printf '%s  %s\n' "${fp:-unreadable}" "${line%% *}"
  done < "$1"
}
line_for() { # the line of file $1 whose key has fingerprint $2
  while IFS= read -r line || [ -n "$line" ]; do
    key=$(printf '%s\n' "$line" | grep -o 'ssh-ed25519 [A-Za-z0-9+/=]*' || true)
    [ -n "$key" ] || continue
    [ "$(printf '%s\n' "$key" | ssh-keygen -lf /dev/stdin 2>/dev/null | awk '{print $2}')" = "$2" ] && { printf '%s\n' "$line"; return 0; }
  done < "$1"
  return 1
}
valid() { [[ "$1" =~ ^SHA256:[A-Za-z0-9+/]{43}$ ]] || { echo "Stop: \"$1\" is not a key fingerprint (SHA256: and 43 characters)."; exit 1; }; }

case "${1:-}" in
  --list|'')
    echo "Trusted by this server ($SIGNERS):"; fps "$SIGNERS" | sed 's/^/  /'
    [ -f "$SIGNERS" ] || echo "  (none yet – the next update sets it up from the published keys)"
    echo "Published in this version ($KEYFILE):"; fps "$KEYFILE" | sed 's/^/  /'
    ;;
  --remove)
    fp="${2:-}"; valid "$fp"
    [ -f "$SIGNERS" ] && line_for "$SIGNERS" "$fp" >/dev/null || { echo "That key is not trusted here – nothing to do."; exit 0; }
    [ "$(fps "$SIGNERS" | wc -l)" -gt 1 ] || { echo "Stop: that is the only trusted key; this server could then install no release."; exit 1; }
    tmp=$(mktemp); keep=$(line_for "$SIGNERS" "$fp")
    grep -vxF -- "$keep" "$SIGNERS" > "$tmp" || true
    install -m 644 "$tmp" "$SIGNERS"; rm -f "$tmp"
    echo "No longer trusted: $fp. Releases signed with it are refused from now on."
    ;;
  SHA256:*)
    fp="$1"; valid "$fp"
    if [ -f "$SIGNERS" ] && line_for "$SIGNERS" "$fp" >/dev/null; then echo "Already trusted: $fp"; exit 0; fi
    line=$(line_for "$KEYFILE" "$fp") || {
      echo "Stop: no key with fingerprint $fp in $KEYFILE."
      echo "     Update to the release that adds it to deploy/allowed_signers first, or check the fingerprint."; exit 1; }
    mkdir -p "$(dirname "$SIGNERS")"
    { [ -f "$SIGNERS" ] && cat "$SIGNERS"; printf '%s\n' "$line"; } > "$SIGNERS.new"
    chmod 644 "$SIGNERS.new"; mv "$SIGNERS.new" "$SIGNERS"
    echo "Trusted: $fp (${line%% *}). Releases signed with this key are installed from now on."
    ;;
  *) echo "Usage: $0 --list | SHA256:<fingerprint> | --remove SHA256:<fingerprint>"; exit 1 ;;
esac
