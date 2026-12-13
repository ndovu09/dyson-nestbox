#!/bin/sh
# Lets admins install updates from the admin page (Admin → Updates) instead of over SSH.
# Run once, as root, on a systemd install that was set up from git (see docs/install/updating.md):
#   /opt/dyson-nestbox/deploy/enable-web-updates.sh
# To turn it off again: systemctl disable --now nestbox-update.path, and set WEB_UPDATES=false.
# SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
# SPDX-License-Identifier: EUPL-1.2
set -eu
APP_DIR=${APP_DIR:-/opt/dyson-nestbox}
ENV_FILE=${ENV_FILE:-/etc/dyson-nestbox.env}
[ "$(id -u)" -eq 0 ] || { echo "Please run as root (with sudo if your server has it)."; exit 1; }
[ -d "$APP_DIR/.git" ] || { echo "$APP_DIR is not a git copy. Switch to git first (docs/install/updating.md)."; exit 1; }
command -v git >/dev/null || { echo "Please install git first: apt install -y git"; exit 1; }
DATA_DIR=$(grep -E '^DATA_DIR=' "$ENV_FILE" 2>/dev/null | tail -1 | cut -d= -f2- | tr -d '"')
DATA_DIR=${DATA_DIR:-/var/lib/dyson-nestbox}

sed "s#/var/lib/dyson-nestbox#$DATA_DIR#" "$APP_DIR/deploy/nestbox-update.path" > /etc/systemd/system/nestbox-update.path
sed "s#/opt/dyson-nestbox#$APP_DIR#" "$APP_DIR/deploy/nestbox-update.service" > /etc/systemd/system/nestbox-update.service
if grep -qE '^WEB_UPDATES=' "$ENV_FILE"; then sed -i 's/^WEB_UPDATES=.*/WEB_UPDATES=true/' "$ENV_FILE"; else echo 'WEB_UPDATES=true' >> "$ENV_FILE"; fi
systemctl daemon-reload
systemctl enable --now nestbox-update.path
systemctl restart nestbox
echo "Done. Admins can now install updates in Admin → Updates."
