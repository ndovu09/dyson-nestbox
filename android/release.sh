#!/usr/bin/env bash
# Builds a signed release APK of the Dyson-Nestbox app, the same way every time, so that
# F-Droid can rebuild it from the source and check it matches (reproducible builds).
# SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
# SPDX-License-Identifier: EUPL-1.2
#
# Usage:  cd android && ./release.sh
# The passwords are asked for and never stored. The key file stays outside the project.
set -euo pipefail
cd "$(dirname "$0")"

OFFICIAL_CERT="D0:2E:D6:6A:22:D3:D5:F1:BE:40:DA:FA:C9:9F:67:EF:86:30:41:7C:64:90:DA:7B:3C:20:FF:9B:9A:16:C5:A4"
VERSION=$(sed -n 's/.*versionName = "\([^"]*\)".*/\1/p' app/build.gradle.kts)
TAG="app-v$VERSION"
echo "Dyson-Nestbox app $VERSION"

# 1. Build only from a clean, tagged checkout, so the APK matches the published source exactly.
if [ -n "$(git status --porcelain)" ]; then
  echo "Stop: there are uncommitted changes. Commit or discard them first (git status)." >&2; exit 1
fi
if [ "$(git describe --exact-match --tags 2>/dev/null || true)" != "$TAG" ]; then
  echo "Note: this commit is not tagged $TAG."
  echo "      For F-Droid, run:  git tag $TAG && git push --tags   and then this script again."
  read -r -p "Build anyway (for testing only)? [y/N] " ok; [ "$ok" = "y" ] || exit 1
fi
# 1.34.0: a higher versionCode than the last app-v… tag, and store change notes in four languages – Google Play
# refuses an upload with a versionCode it has seen before (scripts/check-android-version.mjs).
if command -v node >/dev/null; then
  node ../scripts/check-android-version.mjs --tag || { echo "Stop: raise the app version first (see above)." >&2; exit 1; }
else
  echo "Note: Node.js not found, so the version check (scripts/check-android-version.mjs --tag) was skipped."
fi

# 2. Tools: Android Studio's own Java and the Android SDK, if not set already.
java_major() { "$1/bin/java" -version 2>&1 | sed -n 's/.*version "\(1\.\)\{0,1\}\([0-9]*\).*/\2/p' | head -1; }
if [ -n "${JAVA_HOME:-}" ] && [ "$(java_major "$JAVA_HOME" || echo 0)" -lt 17 ] 2>/dev/null; then
  echo "JAVA_HOME points to an old Java ($JAVA_HOME); looking for Android Studio's own Java instead."
  unset JAVA_HOME
fi
if [ -z "${JAVA_HOME:-}" ]; then
  for j in /snap/android-studio/current/jbr /opt/android-studio/jbr "$HOME/android-studio/jbr"; do
    [ -x "$j/bin/java" ] && export JAVA_HOME="$j" && break
  done
fi
if [ ! -f local.properties ] && [ -z "${ANDROID_HOME:-}" ] && [ -d "$HOME/Android/Sdk" ]; then
  export ANDROID_HOME="$HOME/Android/Sdk"
fi
SDK="${ANDROID_HOME:-$(sed -n 's/^sdk.dir=//p' local.properties 2>/dev/null)}"

# 2b. The in-app check on an emulator or phone (1.9.0): catches problems that only happen inside the app.
ADB_BIN="$SDK/platform-tools/adb"; command -v adb >/dev/null 2>&1 && ADB_BIN=adb
if [ -x "$(command -v "$ADB_BIN" 2>/dev/null || echo "$ADB_BIN")" ] && "$ADB_BIN" devices 2>/dev/null | grep -qE "device$"; then
  read -r -p "An emulator or phone is connected. Run the in-app check first? [Y/n] " runcheck
  if [ "${runcheck:-y}" != "n" ]; then
    ANDROID_HOME="$SDK" ./test-in-emulator.sh || { echo "The in-app check failed – not building the release." >&2; exit 1; }
  fi
else
  echo "Tip: start an emulator (Android Studio → Device Manager ▶) to run the in-app check before releasing."
fi

# 3. The signing key (asked for, never saved).
default_ks="${NESTBOX_KEYSTORE:-$HOME/Documents/keys/dyson-nestbox.jks}"
read -r -p "Key file [$default_ks]: " ks; ks="${ks:-$default_ks}"
[ -f "$ks" ] || { echo "Stop: no key file at $ks" >&2; exit 1; }
read -r -p "Key alias [key0]: " alias; alias="${alias:-key0}"
read -r -s -p "Key store password: " sp; echo
read -r -s -p "Key password (Enter if the same): " kp; echo
export NESTBOX_KEYSTORE="$ks" NESTBOX_KEY_ALIAS="$alias" NESTBOX_KEYSTORE_PASSWORD="$sp" NESTBOX_KEY_PASSWORD="${kp:-$sp}"

# 4. Build.
./gradlew --no-daemon clean assembleRelease bundleRelease
unset NESTBOX_KEYSTORE_PASSWORD NESTBOX_KEY_PASSWORD

mkdir -p dist
OUT="dist/dyson-nestbox-app-$VERSION.apk"
cp app/build/outputs/apk/release/app-release.apk "$OUT"
AAB="dist/dyson-nestbox-app-$VERSION.aab"   # for Google Play only
cp app/build/outputs/bundle/release/app-release.aab "$AAB"

# 4b. 1.46.0: the SBOM (CycloneDX) – every library in the release build, from Gradle's own dependency report
# (nothing is added to the app's build). It goes on the Codeberg release next to the APK (docs/security/policies.md).
SBOM="dist/dyson-nestbox-app-$VERSION.cdx.json"
if command -v node >/dev/null; then
  ./gradlew --no-daemon -q :app:dependencies --configuration releaseRuntimeClasspath > "dist/dependencies-$VERSION.txt"
  SOURCE_DATE_EPOCH=$(git log -1 --format=%ct) node ../scripts/sbom.mjs android "$VERSION" "dist/dependencies-$VERSION.txt" > "$SBOM"
else
  echo "Stop: Node.js is needed for the SBOM (scripts/sbom.mjs). Install it, then run this again." >&2; exit 1
fi

# 5. Show what to publish, and check the signature is the official one.
echo
echo "APK:      $(pwd)/$OUT"
echo "SHA-256:  $(sha256sum "$OUT" | cut -d' ' -f1)"
signer=$(ls -d "$SDK"/build-tools/*/apksigner 2>/dev/null | sort -V | tail -1 || true)
if [ -n "$signer" ]; then
  cert=$("$signer" verify --print-certs "$OUT" | sed -n 's/^Signer #1 certificate SHA-256 digest: //p' | tr 'a-f' 'A-F' | sed 's/../&:/g; s/:$//')
  echo "Signed:   $cert"
  if [ "$cert" = "$OFFICIAL_CERT" ]; then echo "          ✓ official Dyson-Nestbox key"
  else echo "          ✗ NOT the official key – do not publish this APK" >&2; exit 1; fi
fi
echo
echo "SBOM:     $(pwd)/$SBOM"
echo "Next: attach $OUT and $SBOM to the Codeberg release for tag $TAG, titled \"Android app $VERSION\" (keep the file names)."
echo "Google Play: upload $(pwd)/$AAB in Play Console (docs/developers/google-play.md)."

# 1.34.0: the "What's new" text for Play Console, from the store change notes, ready to paste (one block per language).
CODE=$(sed -n 's/^ *versionCode = \([0-9]*\).*/\1/p' app/build.gradle.kts)
NOTES="dist/play-release-notes-$VERSION.txt"
: > "$NOTES"
for lang in en-US fr-FR de-DE lb; do
  f="../fastlane/metadata/android/$lang/changelogs/$CODE.txt"
  [ -f "$f" ] && printf '<%s>\n%s\n</%s>\n' "$lang" "$(cat "$f")" "$lang" >> "$NOTES"
done
echo "Release notes for Play Console (also in $(pwd)/$NOTES):"
echo
cat "$NOTES"
