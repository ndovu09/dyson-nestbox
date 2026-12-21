#!/bin/sh
# Is this tag a Dyson-Nestbox release that may replace the running version? (1.47.0, used by deploy/update.sh)
#
#   sh deploy/check-release.sh <tag> <running commit> [1 = downgrade on purpose]
#
# Refuses (exit 1, nothing changed) when
#   - the version in the tag's package.json is not the tag's name: a signed tag of another project, or one pushed to
#     this repository by mistake (Dyson-Roost's v0.4.1 on 20 December 2026), is not a Dyson-Nestbox release;
#   - the tag is older than the running version, or the same version with other code – unless the third argument
#     is 1 (update.sh --downgrade), for going back on purpose.
# Run inside the git copy (APP_DIR). The signature has been checked before this.
#
# SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
# SPDX-License-Identifier: EUPL-1.2
set -u
TARGET=${1:-}; OLD=${2:-}; DOWNGRADE=${3:-0}
case "$TARGET" in v[0-9]*.[0-9]*.[0-9]*) ;; *) echo "Not a release name: $TARGET"; exit 1 ;; esac
version_of() { git show "$1:package.json" 2>/dev/null | sed -n 's/^  "version": "\([0-9][0-9.]*\)".*/\1/p' | head -n 1; }
NEWV=$(version_of "$TARGET")
if [ "v$NEWV" != "$TARGET" ]; then
  echo "Stop: $TARGET is not a Dyson-Nestbox release (its package.json says ${NEWV:-no version})."
  echo "     A tag of another project, or one pushed to this repository by mistake. Nothing was changed."
  exit 1
fi
CURV=$(version_of "$OLD")
[ -n "$CURV" ] || exit 0
[ "$DOWNGRADE" = 1 ] && { echo "     Going back on purpose: $CURV → $NEWV (--downgrade)."; exit 0; }
LOWER=$(printf '%s\n%s\n' "$NEWV" "$CURV" | sort -V | head -n 1)
if [ "$NEWV" = "$CURV" ] || [ "$LOWER" = "$NEWV" ]; then
  echo "Stop: $TARGET is not newer than the version running now ($CURV). Nothing was changed."
  echo "     To go back to an older release on purpose: sudo deploy/update.sh $TARGET --downgrade (see docs/install/updating.md)."
  exit 1
fi
exit 0
