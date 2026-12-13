// Debug logging (1.29.0). Off by default; turn areas on with the environment variable NESTBOX_DEBUG, for example
//   NESTBOX_DEBUG=live,monitor          (in /etc/dyson-nestbox.env, then restart the service)
//   NESTBOX_DEBUG=*                      (everything – noisy, use for a short time only)
// and read the lines with: journalctl -u nestbox -f
//
// Areas used in the code: live (live lessons), monitor (server status samples and alerts), jobs (background jobs),
// mail (sending email). LOG_REQUESTS=1 (server/app.js) logs every request with its status and time as well.
//
// RULE: debug lines must never contain personal data – no names, email addresses, message text, sign-in codes or
// tokens. Log ids, counts, states and error codes instead, so logs can be shared when asking for help.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2

const areas = new Set(String(process.env.NESTBOX_DEBUG || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean));

/** Whether an area is being logged (use it to skip building expensive debug output). */
export const debugOn = (area) => areas.has('*') || areas.has(area);

/** Logs one line for an area, if that area is on: `2026-12-11T18:00:00.000Z [live] join 12 pupil k3x9…`. */
export function debug(area, ...args) {
  if (!debugOn(area)) return;
  console.log(new Date().toISOString(), `[${area}]`, ...args.map((a) => (a && typeof a === 'object' ? JSON.stringify(a) : a)));
}
