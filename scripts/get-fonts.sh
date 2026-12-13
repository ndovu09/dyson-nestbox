#!/usr/bin/env bash
# Downloads the OpenDyslexic font (SIL Open Font License 1.1) into web/fonts/, so the
# "Dyslexia font" reading setting can use it. Run once from the project folder, then commit
# the files. Dyson-Nestbox serves them itself; pupils' devices never contact another site.
# SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
# SPDX-License-Identifier: EUPL-1.2
set -euo pipefail
cd "$(dirname "$0")/.."
BASE="https://cdn.jsdelivr.net/fontsource/fonts/opendyslexic@latest"
curl -fsSL "$BASE/latin-400-normal.woff2" -o web/fonts/OpenDyslexic-Regular.woff2
curl -fsSL "$BASE/latin-700-normal.woff2" -o web/fonts/OpenDyslexic-Bold.woff2
curl -fsSL "https://cdn.jsdelivr.net/npm/@fontsource/opendyslexic/LICENSE" -o web/fonts/OFL-OpenDyslexic.txt
for f in web/fonts/OpenDyslexic-Regular.woff2 web/fonts/OpenDyslexic-Bold.woff2; do
  head -c 4 "$f" | grep -q "wOF2" || { echo "✗ $f is not a font file – try again later." >&2; rm -f "$f"; exit 1; }
done
ls -l web/fonts/OpenDyslexic-*.woff2 web/fonts/OFL-OpenDyslexic.txt
echo "✓ OpenDyslexic added. Commit web/fonts/ (git add web/fonts && git commit -m 'OpenDyslexic font')."
