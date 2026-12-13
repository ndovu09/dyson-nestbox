// Fuzz target: library catalogue import (server/library/marc.js) – MARC 21 files (ISO 2709) and MARCXML from other
// library systems are read without throwing, and every record becomes a title or is skipped.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { parseIso2709, parseMarcXml, recordToTitle } from '../../server/library/marc.js';
import { must } from '../check.js';

export function fuzz(data) {
  const binary = parseIso2709(data, { maxRecords: 200 });
  const xml = parseMarcXml(data.toString('utf8'), { maxRecords: 200 });
  for (const result of [binary, xml]) {
    const records = Array.isArray(result) ? result : result?.records;
    must(Array.isArray(records), 'MARC: returns a list of records');
    for (const rec of records) recordToTitle(rec); // must not throw
  }
}
