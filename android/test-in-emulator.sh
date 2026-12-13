#!/usr/bin/env bash
# Opens the main pages inside the real Android app on an emulator (or a phone connected by USB) and checks
# that they work: pop-up windows, the screen height, drawing, voice recording, uploads, the calendar,
# offline storage and the app's own functions. Run it before every release (release.sh offers it).
#
#   ./test-in-emulator.sh                         start a local test server with the demo and test against it
#   ./test-in-emulator.sh https://dyson-nestbox.fr test against a server that has DEMO_ENABLED=true
#
# Needs: Android Studio's SDK (adb, an emulator running – Device Manager ▶), Java 17+, Node 24 (or 22.13+).
# SPDX-FileCopyrightText: 2026 The Dyson Nestbox contributors
# SPDX-License-Identifier: EUPL-1.2
set -euo pipefail
cd "$(dirname "$0")"
ROOT="$(cd .. && pwd)"

ADB="${ANDROID_HOME:-$HOME/Android/Sdk}/platform-tools/adb"
command -v adb >/dev/null 2>&1 && ADB=adb
if ! "$ADB" devices 2>/dev/null | grep -qE "device$"; then
  echo "No emulator or phone found. Start one in Android Studio (Device Manager ▶) and try again." >&2
  exit 2
fi
if [ -z "${JAVA_HOME:-}" ] && [ -d /usr/lib/jvm/java-21-openjdk-amd64 ]; then export JAVA_HOME=/usr/lib/jvm/java-21-openjdk-amd64; fi

SERVER="${1:-}"
SERVER_PID=""
cleanup() { [ -n "$SERVER_PID" ] && kill "$SERVER_PID" 2>/dev/null || true; [ -n "${TMPDATA:-}" ] && rm -rf "$TMPDATA"; }
trap cleanup EXIT

if [ -z "$SERVER" ]; then
  TMPDATA="$(mktemp -d)"
  echo "Starting a local test server with the demo (data in $TMPDATA)…"
  ( cd "$ROOT" && DATA_DIR="$TMPDATA" PORT=8099 BASE_URL=http://10.0.2.2:8099 JOBS_ENABLED=false DEMO_ENABLED=true \
      node --no-warnings=ExperimentalWarning server/index.js >"$TMPDATA/server.log" 2>&1 ) &
  SERVER_PID=$!
  for i in $(seq 1 30); do curl -fs http://localhost:8099/api/public/school >/dev/null 2>&1 && break; sleep 1; done
  # A phone on USB reaches the computer through adb reverse; the emulator uses 10.0.2.2.
  if "$ADB" devices | grep -v emulator | grep -qE "device$"; then "$ADB" reverse tcp:8099 tcp:8099 >/dev/null; SERVER=http://localhost:8099; else SERVER=http://10.0.2.2:8099; fi
fi

echo "Testing the app against $SERVER …"
if ./gradlew --quiet connectedDebugAndroidTest -Pandroid.testInstrumentationRunnerArguments.server="$SERVER"; then
  echo "✓ The app passed the in-app check."
else
  echo "✗ The in-app check failed. Details: app/build/reports/androidTests/connected/ (open index.html)," >&2
  echo "  or run:  $ADB logcat -d -s NestboxCheck" >&2
  exit 1
fi
