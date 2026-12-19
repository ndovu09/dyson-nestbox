// A school's content languages (1.44.0) on the server: the list in web/js/contentlangs.js, read from the school row.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { cleanContentLangs } from '../web/js/contentlangs.js';

/** The codes a school may use for its own content. A language once used stays readable even if the school drops it. */
export const schoolLangs = (school) => cleanContentLangs(school?.content_langs);
/** `asked` if the school has it, else `fallback` (which may be an older value of the same thing). */
export const pickLang = (school, asked, fallback = 'en') => (schoolLangs(school).includes(asked) ? asked : fallback);
