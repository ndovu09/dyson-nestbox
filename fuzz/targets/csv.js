// Fuzz target: the roster CSV import (server/roster/sources.js parseCsv) never throws and returns rows of fields.
// SPDX-FileCopyrightText: 2026 The Dyson Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { parseCsv } from '../../server/roster/sources.js';
import { must } from '../check.js';

export function fuzz(data) {
  const rows = parseCsv(data.toString('utf8'));
  must(Array.isArray(rows), 'CSV: rows are an array');
  for (const row of rows) must(row && typeof row === 'object', 'CSV: every row is an object');
}
