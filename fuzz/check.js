// Shared rules for the fuzz targets (1.31.0). A target throws only when one of these rules is broken:
// Jazzer.js then keeps the input that broke it. Anything a parser is allowed to do (refuse an input, return null)
// is not a finding.
// SPDX-FileCopyrightText: 2026 The Dyson Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2

/** Breaks the run with a clear message when a rule does not hold. */
export function must(ok, what) {
  if (!ok) throw new Error(`Rule broken: ${what}`);
}

/** The call must throw – used for inputs that have to be refused (changed or cut-short encrypted data). */
export function mustRefuse(fn, what) {
  let returned;
  try { returned = fn(); } catch { return; }
  throw new Error(`Rule broken: ${what} (it was accepted${Buffer.isBuffer(returned) ? `, ${returned.length} bytes` : ''})`);
}

/** Cleaning a cleaned picture must change nothing: anything a second pass would still remove leaked the first time. */
export function cleanedOnce(strip, input, kind) {
  const once = strip(input);
  must(once === null || Buffer.isBuffer(once), `${kind}: returns a Buffer or null`);
  if (once === null) return null;
  must(once.length <= input.length, `${kind}: cleaning never adds bytes`);
  const twice = strip(once);
  must(twice !== null && twice.equals(once), `${kind}: a cleaned picture is clean (a second pass changed it)`);
  return once;
}
