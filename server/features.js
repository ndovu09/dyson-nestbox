// Features a school's admin can switch on and off (1.16.2). Everything is on by default. When a feature is off,
// its menu entries and buttons are hidden, and the server refuses its requests (403 feature_off), so a switched-off
// feature cannot be used from an old page, the app or a script either. Switching a feature off deletes nothing:
// switched on again, everything is back.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2

/** Keys, grouped as on the admin page. Practice apps are added at run time as `app:<id>`. */
export const FEATURES = [
  // Families and communication
  { key: 'news', group: 'families' },
  { key: 'messages', group: 'families' },
  { key: 'calendar', group: 'families' },
  { key: 'meetings', group: 'families' },
  { key: 'video', group: 'families' },
  { key: 'family_posts', group: 'families' },
  { key: 'family_comments', group: 'families' },
  { key: 'web_push', group: 'families' },
  { key: 'weekly_summary', group: 'families' },
  { key: 'offline_reading', group: 'families' }, // 1.42.0: pages and books kept on a device for reading offline (kept by the browser: no request to refuse)
  { key: 'forms', group: 'families' }, // 1.24.0: trip and activity forms
  { key: 'clubs', group: 'families' }, // 1.27.0: clubs with places, a waiting list and registers
  { key: 'translate', group: 'families' }, // 1.24.0: translating messages with the school's own translation engine
  // Learning
  { key: 'quizzes', group: 'learning' },
  { key: 'spelling', group: 'learning' },
  { key: 'times', group: 'learning' },
  { key: 'reading', group: 'learning' },
  { key: 'books', group: 'learning' }, // 1.19.0: reading books – the class bookshelf
  { key: 'lending', group: 'learning' }, // 1.20.0: the school library – lending printed books
  { key: 'phonics', group: 'learning' }, // 1.23.0: phonics – sounds and words, in class and at home
  { key: 'home_reading', group: 'learning' }, // 1.24.0: home reading record and reading challenges
  { key: 'plans', group: 'learning' }, // 1.27.0: individual learning plans
  { key: 'praise', group: 'learning' }, // 1.27.0: praise in the school's own words – no points or league tables
  { key: 'vocab', group: 'learning' },
  { key: 'videos', group: 'learning' },
  { key: 'video_links', group: 'learning' }, // 1.34.1: YouTube and Vimeo links in Videos; off = the school's own video files only
  { key: 'live', group: 'learning' }, // 1.29.0: home learning – live lessons taught online
  { key: 'practice', group: 'learning' },
  { key: 'class_wall', group: 'learning' },
  { key: 'group_work', group: 'learning' },
  // Tools for staff
  { key: 'library', group: 'staff' },
  { key: 'journal', group: 'staff' },
  { key: 'toolkit', group: 'staff' },
  { key: 'capture', group: 'staff' },
  { key: 'seating', group: 'staff' }, // 1.27.0: seating plans
  { key: 'training', group: 'staff' }, // 1.27.0: staff training and policies
  { key: 'risks', group: 'staff' }, // 1.40.0: risk assessments with an approval chain
  { key: 'qr', group: 'staff' }, // 1.41.0: the QR code maker (made in the browser: there are no server requests to refuse)
  { key: 'rooms', group: 'staff' }, // 1.26.0: booking rooms and equipment, and the usage map
  { key: 'yearbook', group: 'staff' }, // 1.18.0: full-quality copies for the school yearbook, and the parents' choice for it
];
const KEYS = new Set(FEATURES.map((f) => f.key));
export const isFeatureKey = (k) => KEYS.has(k) || /^app:[a-z0-9-]{1,40}$/.test(String(k));

export function featuresOff(school) {
  try { return new Set((JSON.parse(school?.features_off || '[]') || []).filter(isFeatureKey)); } catch { return new Set(); }
}
export const featureOn = (school, key) => !featuresOff(school).has(key);

// Which requests belong to which feature: [feature, methods ('*' = all), path pattern].
const RULES = [
  ['news', '*', /^\/api\/announcements(\/|$)/],
  ['family_comments', 'POST', /^\/api\/announcements\/\d+\/heart$/],
  ['live', '*', /^\/api\/live(\/|$)/],
  ['messages', '*', /^\/api\/(threads|messaging)(\/|$)/],
  ['calendar', '*', /^\/api\/(events|calendar\/feed)(\/|$)/],
  ['video', '*', /^\/api\/meetings\/slots\/\d+\/(call|signal)$/],
  ['meetings', '*', /^\/api\/meetings(\/|$)/],
  ['family_comments', 'POST', /^\/api\/posts\/\d+\/(heart|comments)$/],
  ['web_push', 'POST', /^\/api\/push\/subscribe$/],
  ['quizzes', '*', /^\/api\/quizzes(\/|$)/],
  ['spelling', '*', /^\/api\/spelling(\/|$)/],
  ['times', '*', /^\/api\/times(\/|$)/],
  ['reading', '*', /^\/api\/reading(\/|$)/],
  ['books', '*', /^\/api\/(books|bookshelf|words)(\/|$)/],
  ['phonics', '*', /^\/api\/phonics(\/|$)/],
  ['home_reading', '*', /^\/api\/(home-reading|reading-challenges)(\/|$)/],
  ['forms', '*', /^\/api\/forms(\/|$)/],
  ['translate', '*', /^\/api\/translate(\/|$)/],
  ['lending', '*', /^\/api\/lending(\/|$)/],
  ['vocab', '*', /^\/api\/vocab(\/|$)/],
  ['videos', '*', /^\/api\/videos(\/|$)/],
  ['practice', '*', /^\/api\/practice\/(?!apps$)/],
  ['class_wall', '*', /^\/api\/(class-wall|posts\/\d+\/wall)$/],
  ['yearbook', '*', /^\/api\/((admin\/)?yearbook(\/|$)|posts\/\d+\/yearbook$|files\/[A-Za-z0-9_-]+\/full$)/],
  ['group_work', '*', /^\/api\/class-code\/[^/]+\/partner$/],
  ['library', '*', /^\/api\/library(\/|$)/],
  ['journal', '*', /^\/api\/pupils\/\d+\/book$/],
  ['capture', '*', /^\/api\/files\/waiting$/],
  ['rooms', '*', /^\/api\/(rooms(-settings)?|faults)(\/|$)/],
  ['clubs', '*', /^\/api\/clubs(\/|$)/],
  ['plans', '*', /^\/api\/(plans|plan-leads)(\/|$)/],
  ['praise', '*', /^\/api\/(praise|admin\/praise-values)(\/|$)/],
  ['seating', '*', /^\/api\/classes\/\d+\/seating(\/|$)/],
  ['training', '*', /^\/api\/(training|training-leads)(\/|$)/],
  ['risks', '*', /^\/api\/(risks|risk-settings)(\/|$)/],
];

/** The switched-off feature a request needs, or null. */
export function blockedFeature(school, method, path) {
  const off = featuresOff(school);
  if (!off.size) return null;
  for (const [key, m, re] of RULES) if ((m === '*' || m === method) && re.test(path) && off.has(key)) return key;
  const app = /^\/api\/practice\/([a-z0-9-]+)\//.exec(path);
  if (app && off.has('app:' + app[1])) return 'app:' + app[1];
  return null;
}
