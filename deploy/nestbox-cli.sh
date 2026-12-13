#!/usr/bin/env bash
# Runs Dyson-Nestbox's command-line tools with the server's own settings, as the nestbox user.
#   /opt/dyson-nestbox/deploy/nestbox-cli.sh stats
#   /opt/dyson-nestbox/deploy/nestbox-cli.sh restore-test
#   systemctl stop nestbox && /opt/dyson-nestbox/deploy/nestbox-cli.sh restore && systemctl start nestbox
# SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
# SPDX-License-Identifier: EUPL-1.2
set -euo pipefail
APP_DIR="${APP_DIR:-$(cd "$(dirname "$0")/.." && pwd)}"
ENV_FILE="${ENV_FILE:-/etc/dyson-nestbox.env}"
cd "$APP_DIR"
# Read the settings file the way systemd does (KEY=value per line), without running it as shell code.
if [ -f "$ENV_FILE" ]; then
  while IFS= read -r line || [ -n "$line" ]; do
    case "$line" in ''|'#'*|';'*) continue ;; *=*) ;; *) continue ;; esac
    key=${line%%=*}; val=${line#*=}
    case "$key" in *[!A-Za-z0-9_]*|'') continue ;; esac
    case "$val" in \"*\") val=${val#\"}; val=${val%\"} ;; \'*\') val=${val#\'}; val=${val%\'} ;; esac
    export "$key=$val"
  done < "$ENV_FILE"
fi
if [ "$(id -u)" = "0" ] && id nestbox >/dev/null 2>&1; then
  exec runuser -u nestbox -- node --no-warnings=ExperimentalWarning server/cli.js "$@"
fi
exec node --no-warnings=ExperimentalWarning server/cli.js "$@"
