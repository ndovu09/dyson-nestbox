// Database: SQLite through Node's built-in node:sqlite module. No outside libraries.
//
// HOW THE DATABASE CHANGES BETWEEN VERSIONS (no migration files):
//  - every table is created with CREATE TABLE IF NOT EXISTS at each start (SCHEMA below);
//  - new columns of existing tables are listed in ADDED_COLUMNS and added when missing;
//  - one-off data changes run once and leave a marker in the meta table (SELECT key, value FROM meta).
// DEBUGGING: look inside a live database without risk, read-only:
//   sudo -u nestbox sqlite3 -readonly "$DATA_DIR/nestbox.sqlite" '.tables'
// Never change a live database by hand; if you must, stop the service and take a backup first
// (deploy/nestbox-cli.sh backup). Which data is kept and for how long: STORES (near the end) and lifecycle.js.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { randomInt } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';

const SCHEMA = `
CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT);

CREATE TABLE IF NOT EXISTS schools (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  operator TEXT NOT NULL DEFAULT '',
  privacy_url TEXT NOT NULL DEFAULT '',
  contact_email TEXT NOT NULL DEFAULT '',
  default_lang TEXT NOT NULL DEFAULT 'en',
  year_end TEXT,
  download_days INTEGER NOT NULL DEFAULT 30,
  max_downloads INTEGER NOT NULL DEFAULT 10,
  carry_over INTEGER NOT NULL DEFAULT 0,
  archive_copy INTEGER NOT NULL DEFAULT 0,
  approval_default INTEGER NOT NULL DEFAULT 1,
  quiet_start TEXT NOT NULL DEFAULT '18:00',
  quiet_end TEXT NOT NULL DEFAULT '07:30',
  quiet_weekends INTEGER NOT NULL DEFAULT 1,
  message_retention_days INTEGER NOT NULL DEFAULT 365,
  staff_grace_days INTEGER NOT NULL DEFAULT 30,
  google_domain TEXT NOT NULL DEFAULT '',
  microsoft_tenant TEXT NOT NULL DEFAULT '',
  class_code_networks TEXT NOT NULL DEFAULT '',
  link_domains TEXT NOT NULL DEFAULT '',
  pupil_idle_minutes INTEGER NOT NULL DEFAULT 20,
  year_state TEXT NOT NULL DEFAULT 'open',
  theme TEXT NOT NULL DEFAULT '',
  logo TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY,
  school_id INTEGER REFERENCES schools(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('platform','admin','teacher','support','specialist','parent','pupil','it')),
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL DEFAULT '',
  email TEXT,
  password_hash TEXT,
  totp_secret TEXT,
  totp_enabled INTEGER NOT NULL DEFAULT 0,
  lang TEXT NOT NULL DEFAULT 'en',
  avatar TEXT NOT NULL DEFAULT '🐣',
  picture_hash TEXT,
  picture_enc TEXT,
  pin_hash TEXT,
  pin_enc TEXT,
  home_code TEXT UNIQUE,
  ext_id TEXT,
  year_group TEXT NOT NULL DEFAULT '',
  all_classes INTEGER NOT NULL DEFAULT 0,
  can_message_parents INTEGER NOT NULL DEFAULT 1,
  is_safeguarding INTEGER NOT NULL DEFAULT 0,
  image_consent INTEGER NOT NULL DEFAULT 0,
  digest TEXT NOT NULL DEFAULT 'instant',
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','invited','leaving','left')),
  delete_after TEXT,
  failed_logins INTEGER NOT NULL DEFAULT 0,
  locked_until TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  last_login TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS users_email ON users(school_id, email) WHERE email IS NOT NULL;
CREATE INDEX IF NOT EXISTS users_school_role ON users(school_id, role);
CREATE INDEX IF NOT EXISTS users_ext ON users(school_id, ext_id);

CREATE TABLE IF NOT EXISTS classes (
  id INTEGER PRIMARY KEY,
  school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  year_group TEXT NOT NULL DEFAULT '',
  qr_token TEXT UNIQUE NOT NULL,
  sign_in_mode TEXT NOT NULL DEFAULT 'picture' CHECK (sign_in_mode IN ('picture','pin','none')),
  approval_required INTEGER NOT NULL DEFAULT 1,
  ext_id TEXT,
  archived INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE TABLE IF NOT EXISTS class_staff (
  class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  PRIMARY KEY (class_id, user_id)
);
CREATE TABLE IF NOT EXISTS class_pupils (
  class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  pupil_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  PRIMARY KEY (class_id, pupil_id)
);
CREATE TABLE IF NOT EXISTS parent_links (
  parent_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  pupil_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  PRIMARY KEY (parent_id, pupil_id)
);

CREATE TABLE IF NOT EXISTS files (
  id TEXT PRIMARY KEY,
  school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  owner_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  purpose TEXT NOT NULL,
  mime TEXT NOT NULL,
  size INTEGER NOT NULL,
  name TEXT NOT NULL DEFAULT '',
  path TEXT NOT NULL,
  processing INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS assignments (
  id INTEGER PRIMARY KEY,
  school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  author_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  instructions TEXT NOT NULL DEFAULT '{}',
  audio_file TEXT REFERENCES files(id) ON DELETE SET NULL,
  image_file TEXT REFERENCES files(id) ON DELETE SET NULL,
  link_url TEXT NOT NULL DEFAULT '',
  due_date TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE TABLE IF NOT EXISTS assignment_pupils (
  assignment_id INTEGER NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
  pupil_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  PRIMARY KEY (assignment_id, pupil_id)
);

CREATE TABLE IF NOT EXISTS spelling_lists (
  id INTEGER PRIMARY KEY,
  school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  author_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  lang TEXT NOT NULL DEFAULT 'en',
  week_of TEXT,
  test_date TEXT,
  case_sensitive INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS spelling_lists_class ON spelling_lists(class_id);
CREATE TABLE IF NOT EXISTS spelling_words (
  id INTEGER PRIMARY KEY,
  list_id INTEGER NOT NULL REFERENCES spelling_lists(id) ON DELETE CASCADE,
  position INTEGER NOT NULL DEFAULT 0,
  word TEXT NOT NULL,
  sentence TEXT NOT NULL DEFAULT '',
  audio_file TEXT REFERENCES files(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS spelling_words_list ON spelling_words(list_id);
CREATE TABLE IF NOT EXISTS spelling_pupils (
  list_id INTEGER NOT NULL REFERENCES spelling_lists(id) ON DELETE CASCADE,
  pupil_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  PRIMARY KEY (list_id, pupil_id)
);
CREATE TABLE IF NOT EXISTS spelling_attempts (
  id INTEGER PRIMARY KEY,
  list_id INTEGER NOT NULL REFERENCES spelling_lists(id) ON DELETE CASCADE,
  pupil_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  mode TEXT NOT NULL,
  score INTEGER NOT NULL DEFAULT 0,
  max INTEGER NOT NULL DEFAULT 0,
  answers TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS spelling_attempts_pupil ON spelling_attempts(pupil_id, list_id);

-- Times tables: teacher assignments and pupils' practice. Only the facts asked, whether they
-- were right and how long they took are kept (not what was typed).
-- Shared library of tasks and quizzes, kept from year to year. Files are copies owned by
-- the school (not by a teacher), so they stay when the author leaves.
CREATE TABLE IF NOT EXISTS library_items (
  id INTEGER PRIMARY KEY,
  school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('task','quiz')),
  title TEXT NOT NULL,
  data TEXT NOT NULL DEFAULT '{}',
  audio_file TEXT REFERENCES files(id) ON DELETE SET NULL,
  image_file TEXT REFERENCES files(id) ON DELETE SET NULL,
  subject TEXT NOT NULL DEFAULT '',
  year_group TEXT NOT NULL DEFAULT '',
  shared INTEGER NOT NULL DEFAULT 1,
  author_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  uses INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS library_school ON library_items(school_id, kind);

-- Curriculum standards: links from tasks, and the teacher's mark for each pupil (0 not yet,
-- 1 working towards, 2 met, 3 exceeding). Built-in frameworks live in server/standards/;
-- frameworks a school imports (for example the ISTE Standards) are stored here.
CREATE TABLE IF NOT EXISTS custom_standards (
  id INTEGER PRIMARY KEY,
  school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  framework TEXT NOT NULL,
  framework_name TEXT NOT NULL,
  code TEXT NOT NULL,
  strand TEXT NOT NULL DEFAULT '',
  band TEXT NOT NULL DEFAULT '',
  text TEXT NOT NULL,
  position INTEGER NOT NULL DEFAULT 0,
  UNIQUE (school_id, framework, code)
);
CREATE TABLE IF NOT EXISTS assignment_standards (
  assignment_id INTEGER NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
  standard TEXT NOT NULL,
  position INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (assignment_id, standard)
);
CREATE TABLE IF NOT EXISTS standard_marks (
  id INTEGER PRIMARY KEY,
  school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  pupil_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  assignment_id INTEGER REFERENCES assignments(id) ON DELETE SET NULL,
  task_title TEXT NOT NULL DEFAULT '',
  standard TEXT NOT NULL,
  level INTEGER NOT NULL CHECK (level BETWEEN 0 AND 3),
  marked_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  marked_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE UNIQUE INDEX IF NOT EXISTS standard_marks_one ON standard_marks(pupil_id, assignment_id, standard);
CREATE INDEX IF NOT EXISTS standard_marks_pupil ON standard_marks(pupil_id, marked_at);

CREATE TABLE IF NOT EXISTS times_sets (
  id INTEGER PRIMARY KEY,
  school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  author_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  tables TEXT NOT NULL DEFAULT '[]',
  division INTEGER NOT NULL DEFAULT 0,
  max_factor INTEGER NOT NULL DEFAULT 10,
  week_of TEXT,
  due_date TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS times_sets_class ON times_sets(class_id);
CREATE TABLE IF NOT EXISTS times_pupils (
  set_id INTEGER NOT NULL REFERENCES times_sets(id) ON DELETE CASCADE,
  pupil_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  PRIMARY KEY (set_id, pupil_id)
);
CREATE TABLE IF NOT EXISTS times_attempts (
  id INTEGER PRIMARY KEY,
  pupil_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  set_id INTEGER REFERENCES times_sets(id) ON DELETE SET NULL,
  game TEXT NOT NULL,
  correct INTEGER NOT NULL DEFAULT 0,
  total INTEGER NOT NULL DEFAULT 0,
  best_streak INTEGER NOT NULL DEFAULT 0,
  rate REAL,
  items TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS times_attempts_pupil ON times_attempts(pupil_id, created_at);

-- Progress in bundled practice apps (typing, Luxembourgish…): one row per pupil and app.
CREATE TABLE IF NOT EXISTS practice_progress (
  id INTEGER PRIMARY KEY,
  pupil_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  app TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT '{}',
  summary TEXT NOT NULL DEFAULT '{}',
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE (pupil_id, app)
);

CREATE TABLE IF NOT EXISTS posts (
  id INTEGER PRIMARY KEY,
  school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  pupil_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  class_id INTEGER REFERENCES classes(id) ON DELETE SET NULL,
  assignment_id INTEGER REFERENCES assignments(id) ON DELETE SET NULL,
  author_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  kind TEXT NOT NULL,
  body TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','returned')),
  staff_only INTEGER NOT NULL DEFAULT 0,
  approved_by INTEGER,
  approved_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS posts_pupil ON posts(pupil_id, created_at);
CREATE INDEX IF NOT EXISTS posts_class_status ON posts(class_id, status);
CREATE TABLE IF NOT EXISTS post_files (
  post_id INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  file_id TEXT NOT NULL REFERENCES files(id) ON DELETE CASCADE,
  position INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (post_id, file_id)
);
CREATE TABLE IF NOT EXISTS feedback (
  id INTEGER PRIMARY KEY,
  post_id INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  author_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  body TEXT NOT NULL DEFAULT '',
  sticker TEXT NOT NULL DEFAULT '',
  audio_file TEXT REFERENCES files(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS quizzes (
  id INTEGER PRIMARY KEY,
  school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  author_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  questions TEXT NOT NULL DEFAULT '[]',
  max_attempts INTEGER NOT NULL DEFAULT 3,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE TABLE IF NOT EXISTS quiz_attempts (
  id INTEGER PRIMARY KEY,
  quiz_id INTEGER NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
  pupil_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  answers TEXT NOT NULL DEFAULT '[]',
  score REAL NOT NULL DEFAULT 0,
  max REAL NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE TABLE IF NOT EXISTS attempt_files (
  attempt_id INTEGER NOT NULL REFERENCES quiz_attempts(id) ON DELETE CASCADE,
  file_id TEXT NOT NULL REFERENCES files(id) ON DELETE CASCADE,
  question INTEGER NOT NULL,
  PRIMARY KEY (attempt_id, file_id)
);

CREATE TABLE IF NOT EXISTS videos (
  id INTEGER PRIMARY KEY,
  school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  class_id INTEGER REFERENCES classes(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  file_id TEXT NOT NULL REFERENCES files(id) ON DELETE CASCADE,
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS announcements (
  id INTEGER PRIMARY KEY,
  school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  class_id INTEGER REFERENCES classes(id) ON DELETE CASCADE,
  author_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS threads (
  id INTEGER PRIMARY KEY,
  school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  parent_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  staff_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  pupil_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  subject TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY,
  thread_id INTEGER NOT NULL REFERENCES threads(id) ON DELETE CASCADE,
  author_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  body TEXT NOT NULL,
  read_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

-- 1.7.0: more staff in a parent conversation (threads.staff_id stays the lead), and how far each person has read
CREATE TABLE IF NOT EXISTS thread_staff (
  thread_id INTEGER NOT NULL REFERENCES threads(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  added_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY (thread_id, user_id)
);
CREATE TABLE IF NOT EXISTS thread_reads (
  thread_id INTEGER NOT NULL REFERENCES threads(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  last_id INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (thread_id, user_id)
);
-- 1.29.0: home learning – live lessons taught online. Only the lesson and who joined when are kept (90 days);
-- the picture and sound go between the browsers and are never stored. See server/routes/live.js.
CREATE TABLE IF NOT EXISTS live_lessons (
  id INTEGER PRIMARY KEY,
  school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  teacher_id INTEGER REFERENCES users(id) ON DELETE SET NULL, -- the host: whoever runs it now
  title TEXT NOT NULL DEFAULT '',
  starts_at TEXT,                -- planned start, school time 'YYYY-MM-DDTHH:MM'; NULL when started straight away
  minutes INTEGER NOT NULL DEFAULT 45,
  status TEXT NOT NULL DEFAULT 'planned', -- planned | live | ended | cancelled
  started_at TEXT,
  ended_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS live_lessons_class ON live_lessons(class_id, status);
CREATE TABLE IF NOT EXISTS live_attendance (
  lesson_id INTEGER NOT NULL REFERENCES live_lessons(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  first_joined TEXT NOT NULL,
  last_seen TEXT NOT NULL,
  PRIMARY KEY (lesson_id, user_id)
);
-- 1.28.5: staff who pass a conversation on keep a read-only copy of it up to then (until_id is the
-- 'passed' event). It is only a right to read those messages: they go with the usual message retention.
CREATE TABLE IF NOT EXISTS thread_kept (
  thread_id INTEGER NOT NULL REFERENCES threads(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  until_id INTEGER NOT NULL,
  passed_to INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY (thread_id, user_id)
);
-- 1.7.0: a colleague tagged on a piece of work can see that piece, read-only
CREATE TABLE IF NOT EXISTS post_shares (
  post_id INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  shared_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY (post_id, user_id)
);
CREATE INDEX IF NOT EXISTS post_shares_user ON post_shares(user_id);

-- 1.8.0: photos and videos on class news (class story), the children shown, and hearts from families
CREATE TABLE IF NOT EXISTS announcement_files (
  announcement_id INTEGER NOT NULL REFERENCES announcements(id) ON DELETE CASCADE,
  file_id TEXT NOT NULL REFERENCES files(id) ON DELETE CASCADE,
  position INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (announcement_id, file_id)
);
CREATE TABLE IF NOT EXISTS announcement_pupils (
  announcement_id INTEGER NOT NULL REFERENCES announcements(id) ON DELETE CASCADE,
  pupil_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  PRIMARY KEY (announcement_id, pupil_id)
);
CREATE TABLE IF NOT EXISTS announcement_hearts (
  announcement_id INTEGER NOT NULL REFERENCES announcements(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  PRIMARY KEY (announcement_id, user_id)
);
-- 1.8.0: a child's family reacts to and comments on the child's own work (comments: teacher approves)
CREATE TABLE IF NOT EXISTS post_hearts (
  post_id INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY (post_id, user_id)
);
CREATE TABLE IF NOT EXISTS post_comments (
  id INTEGER PRIMARY KEY,
  post_id INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  author_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved')),
  approved_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS post_comments_post ON post_comments(post_id);
-- 1.8.0: calendar – events (school-wide when class_id is NULL), replies, volunteer sign-ups,
-- parent-meeting times, and private calendar feed links
CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY,
  school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  class_id INTEGER REFERENCES classes(id) ON DELETE CASCADE,
  author_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL DEFAULT '',
  place TEXT NOT NULL DEFAULT '',
  starts_at TEXT NOT NULL,
  ends_at TEXT,
  all_day INTEGER NOT NULL DEFAULT 0,
  rsvp INTEGER NOT NULL DEFAULT 0,
  slots TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS events_school ON events(school_id, starts_at);
CREATE TABLE IF NOT EXISTS event_replies (
  event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  answer TEXT NOT NULL CHECK (answer IN ('yes','no','maybe')),
  people INTEGER NOT NULL DEFAULT 1,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY (event_id, user_id)
);
CREATE TABLE IF NOT EXISTS event_signups (
  event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  slot INTEGER NOT NULL,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  PRIMARY KEY (event_id, slot, user_id)
);
CREATE TABLE IF NOT EXISTS meeting_slots (
  id INTEGER PRIMARY KEY,
  school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  staff_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  starts_at TEXT NOT NULL,
  minutes INTEGER NOT NULL DEFAULT 10,
  place TEXT NOT NULL DEFAULT '',
  booked_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  pupil_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  booked_at TEXT
);
CREATE INDEX IF NOT EXISTS meeting_slots_class ON meeting_slots(class_id, starts_at);
-- 1.14.0: parents' evenings for the whole school (an admin sets the day, the times and who takes part),
-- and a waiting list for teachers whose times are all taken.
CREATE TABLE IF NOT EXISTS meeting_evenings (
  id INTEGER PRIMARY KEY,
  school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  day TEXT NOT NULL,
  from_hm TEXT NOT NULL,
  to_hm TEXT NOT NULL,
  minutes INTEGER NOT NULL DEFAULT 10,
  gap INTEGER NOT NULL DEFAULT 0,
  mode TEXT NOT NULL DEFAULT 'in_person',
  place TEXT NOT NULL DEFAULT '',
  opens_on TEXT,
  closes_on TEXT,
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
-- 1.15.0: a teacher's notes after a parent meeting: private notes (staff only) and an optional summary that is
-- sent to the family. Kept for a year after the meeting, or until the child's data is deleted.
CREATE TABLE IF NOT EXISTS meeting_notes (
  id INTEGER PRIMARY KEY,
  school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  slot_id INTEGER,
  staff_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  pupil_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  met_at TEXT NOT NULL,
  private_text TEXT NOT NULL DEFAULT '',
  shared_text TEXT NOT NULL DEFAULT '',
  shared_at TEXT,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE (slot_id)
);
CREATE TABLE IF NOT EXISTS meeting_waitlist (
  id INTEGER PRIMARY KEY,
  school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  staff_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  pupil_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  parent_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  evening_id INTEGER REFERENCES meeting_evenings(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  told_at TEXT,
  UNIQUE (staff_id, pupil_id)
);
-- 1.19.0: reading books. A school's books: imported from the starter list (public-domain books from
-- Project Gutenberg), bundled with Dyson-Nestbox, or made by staff page by page. Teachers give books to
-- classes; each pupil's place in a book is kept so they can stop and carry on later.
CREATE TABLE IF NOT EXISTS books (
  id INTEGER PRIMARY KEY,
  school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  author TEXT NOT NULL DEFAULT '',
  illustrator TEXT NOT NULL DEFAULT '',
  lang TEXT NOT NULL DEFAULT 'en',
  age TEXT NOT NULL DEFAULT '',
  source TEXT NOT NULL DEFAULT 'own',
  source_ref TEXT,
  credits TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'draft',
  import_error TEXT,
  cover_file TEXT REFERENCES files(id) ON DELETE SET NULL,
  cover_url TEXT,
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  published_at TEXT
);
CREATE INDEX IF NOT EXISTS books_school ON books(school_id, status);
CREATE TABLE IF NOT EXISTS book_pages (
  id INTEGER PRIMARY KEY,
  book_id INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  text TEXT NOT NULL DEFAULT '',
  image_file TEXT REFERENCES files(id) ON DELETE SET NULL,
  image_url TEXT,
  image_alt TEXT NOT NULL DEFAULT '',
  flags TEXT NOT NULL DEFAULT '[]'
);
CREATE INDEX IF NOT EXISTS book_pages_book ON book_pages(book_id, position);
CREATE TABLE IF NOT EXISTS book_classes (
  book_id INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  assigned_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  assigned_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY (book_id, class_id)
);
CREATE INDEX IF NOT EXISTS book_classes_class ON book_classes(class_id);
CREATE TABLE IF NOT EXISTS book_progress (
  pupil_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  book_id INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  page INTEGER NOT NULL DEFAULT 0,
  furthest INTEGER NOT NULL DEFAULT 0,
  pages INTEGER NOT NULL DEFAULT 0,
  started_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  finished_at TEXT,
  PRIMARY KEY (pupil_id, book_id)
);
CREATE INDEX IF NOT EXISTS book_progress_book ON book_progress(book_id);
-- 1.19.2: a pupil's own words – words they tapped while reading because they did not know them. One
-- list per language; the same words go into the pupil's own spelling list for that language.
CREATE TABLE IF NOT EXISTS pupil_words (
  id INTEGER PRIMARY KEY,
  school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  pupil_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  word TEXT NOT NULL,
  lang TEXT NOT NULL DEFAULT 'en',
  sentence TEXT NOT NULL DEFAULT '',
  book_id INTEGER REFERENCES books(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE (pupil_id, lang, word)
);
-- 1.20.0: the school library – printed books the school lends. A title (what the book is), its copies (each
-- with the barcode on its label), loans (who has which copy, until when) and readers' reviews, which the
-- librarian approves before anyone else sees them.
CREATE TABLE IF NOT EXISTS lib_titles (
  id INTEGER PRIMARY KEY,
  school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  isbn TEXT NOT NULL DEFAULT '',
  title TEXT NOT NULL,
  subtitle TEXT NOT NULL DEFAULT '',
  author TEXT NOT NULL DEFAULT '',
  illustrator TEXT NOT NULL DEFAULT '',
  publisher TEXT NOT NULL DEFAULT '',
  year TEXT NOT NULL DEFAULT '',
  lang TEXT NOT NULL DEFAULT '',
  age TEXT NOT NULL DEFAULT '',
  level TEXT NOT NULL DEFAULT '',
  shelfmark TEXT NOT NULL DEFAULT '',
  series TEXT NOT NULL DEFAULT '',
  pages INTEGER,
  summary TEXT NOT NULL DEFAULT '',
  subjects TEXT NOT NULL DEFAULT '',
  cover_file TEXT REFERENCES files(id) ON DELETE SET NULL,
  source TEXT NOT NULL DEFAULT 'manual',
  ext_id TEXT NOT NULL DEFAULT '',
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS lib_titles_isbn ON lib_titles(school_id, isbn);
CREATE TABLE IF NOT EXISTS lib_copies (
  id INTEGER PRIMARY KEY,
  school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  title_id INTEGER NOT NULL REFERENCES lib_titles(id) ON DELETE CASCADE,
  barcode TEXT NOT NULL,
  location TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'available',
  note TEXT NOT NULL DEFAULT '',
  added_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE (school_id, barcode)
);
CREATE TABLE IF NOT EXISTS lib_loans (
  id INTEGER PRIMARY KEY,
  school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  copy_id INTEGER REFERENCES lib_copies(id) ON DELETE SET NULL,
  title_id INTEGER REFERENCES lib_titles(id) ON DELETE SET NULL,
  borrower_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  issued_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  issued_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  due_date TEXT NOT NULL,
  renewals INTEGER NOT NULL DEFAULT 0,
  returned_at TEXT,
  returned_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  lost INTEGER NOT NULL DEFAULT 0,
  reminded_at TEXT
);
CREATE INDEX IF NOT EXISTS lib_loans_borrower ON lib_loans(borrower_id, returned_at);
CREATE INDEX IF NOT EXISTS lib_loans_copy ON lib_loans(copy_id, returned_at);
CREATE TABLE IF NOT EXISTS lib_reviews (
  id INTEGER PRIMARY KEY,
  school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  title_id INTEGER NOT NULL REFERENCES lib_titles(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  stars INTEGER NOT NULL,
  body TEXT NOT NULL DEFAULT '',
  hide_name INTEGER NOT NULL DEFAULT 0,
  flags TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'pending',
  note TEXT NOT NULL DEFAULT '',
  decided_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  decided_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE (title_id, user_id)
);
-- 1.21.0: reservations (a pupil asks for a book; the next copy back goes on the reserved pile for them) and
-- self-service stations (a library computer that can only lend and take back books).
CREATE TABLE IF NOT EXISTS lib_reservations (
  id INTEGER PRIMARY KEY,
  school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  title_id INTEGER NOT NULL REFERENCES lib_titles(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'waiting',
  copy_id INTEGER REFERENCES lib_copies(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  ready_at TEXT,
  done_at TEXT
);
CREATE INDEX IF NOT EXISTS lib_reservations_title ON lib_reservations(title_id, status);
CREATE TABLE IF NOT EXISTS lib_kiosks (
  id INTEGER PRIMARY KEY,
  school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL DEFAULT '',
  pin_hash TEXT NOT NULL,
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  expires_at TEXT NOT NULL,
  last_seen TEXT,
  ended_at TEXT
);
CREATE TABLE IF NOT EXISTS lib_settings (
  school_id INTEGER PRIMARY KEY REFERENCES schools(id) ON DELETE CASCADE,
  loan_days INTEGER NOT NULL DEFAULT 14,
  max_loans INTEGER NOT NULL DEFAULT 2,
  max_renewals INTEGER NOT NULL DEFAULT 2,
  pupils_renew INTEGER NOT NULL DEFAULT 0,
  sources TEXT NOT NULL DEFAULT '["openlibrary","bnf","dnb","loc","google"]',
  next_barcode INTEGER NOT NULL DEFAULT 1,
  barcode_prefix TEXT NOT NULL DEFAULT 'B'
);
-- 1.23.0: phonics. What each class (and, if the teacher moves them on or back, each pupil) is learning in each
-- language; teachers' own recordings of sounds and words; words a school adds or hides; practice and checks.
CREATE TABLE IF NOT EXISTS phon_classes (
  class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  lang TEXT NOT NULL,
  set_index INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (class_id, lang)
);
CREATE TABLE IF NOT EXISTS phon_pupils (
  pupil_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  lang TEXT NOT NULL,
  set_index INTEGER NOT NULL,
  PRIMARY KEY (pupil_id, lang)
);
CREATE TABLE IF NOT EXISTS phon_audio (
  school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  lang TEXT NOT NULL,
  item TEXT NOT NULL,
  owner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  file_id TEXT NOT NULL REFERENCES files(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY (school_id, lang, item, owner_id)
);
CREATE TABLE IF NOT EXISTS phon_words (
  id INTEGER PRIMARY KEY,
  school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  lang TEXT NOT NULL,
  word TEXT NOT NULL,
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE TABLE IF NOT EXISTS phon_hidden (
  school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  lang TEXT NOT NULL,
  text TEXT NOT NULL,
  PRIMARY KEY (school_id, lang, text)
);
CREATE TABLE IF NOT EXISTS phon_attempts (
  id INTEGER PRIMARY KEY,
  school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  pupil_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  lang TEXT NOT NULL,
  activity TEXT NOT NULL,
  item TEXT NOT NULL,
  ok INTEGER NOT NULL,
  ms INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS phon_attempts_pupil ON phon_attempts(pupil_id, lang, created_at);
CREATE TABLE IF NOT EXISTS phon_checks (
  id INTEGER PRIMARY KEY,
  school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  pupil_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  lang TEXT NOT NULL,
  kind TEXT NOT NULL,
  item TEXT NOT NULL,
  ok INTEGER NOT NULL,
  checked_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS phon_checks_pupil ON phon_checks(pupil_id, lang, created_at);
-- 1.22.0: what a family is asked to pay for a lost or damaged library book. The title, barcode and amounts are
-- copied in, so the record stays right if the book is changed or deleted. Deleted with the pupil.
CREATE TABLE IF NOT EXISTS lib_charges (
  id INTEGER PRIMARY KEY,
  school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  pupil_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  loan_id INTEGER REFERENCES lib_loans(id) ON DELETE SET NULL,
  copy_id INTEGER REFERENCES lib_copies(id) ON DELETE SET NULL,
  title TEXT NOT NULL DEFAULT '',
  barcode TEXT NOT NULL DEFAULT '',
  reason TEXT NOT NULL DEFAULT 'lost',
  price_cents INTEGER NOT NULL DEFAULT 0,
  fee_cents INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'open',
  note TEXT NOT NULL DEFAULT '',
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  done_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  done_at TEXT
);
CREATE INDEX IF NOT EXISTS lib_charges_pupil ON lib_charges(pupil_id, status);
-- 1.18.1: the admin's selection for the yearbook (kept until the file is deleted)
CREATE TABLE IF NOT EXISTS yearbook_picks (
  file_id TEXT PRIMARY KEY REFERENCES files(id) ON DELETE CASCADE,
  school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  picked_by INTEGER,
  picked_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE TABLE IF NOT EXISTS calendar_feeds (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  last_used TEXT
);

-- 1.9.0: a teacher's comment bank (own comments; "shared" ones are offered to all staff of the school)
CREATE TABLE IF NOT EXISTS comment_bank (
  id INTEGER PRIMARY KEY,
  school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  owner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  next_step INTEGER NOT NULL DEFAULT 0,
  shared INTEGER NOT NULL DEFAULT 0,
  uses INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
-- 1.9.0: "remind families" for a task (at most once a day per child and task)
CREATE TABLE IF NOT EXISTS assignment_nudges (
  assignment_id INTEGER NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
  pupil_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  at TEXT NOT NULL,
  PRIMARY KEY (assignment_id, pupil_id)
);
-- 1.9.0: which families have seen a news item (staff only ever see the number)
CREATE TABLE IF NOT EXISTS announcement_views (
  announcement_id INTEGER NOT NULL REFERENCES announcements(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  PRIMARY KEY (announcement_id, user_id)
);
-- 1.9.0: "Report a problem" (technical details are shown to the person before sending)
-- 1.11.0: vocabulary practice ("Bonjour, Pip !" and teachers' own word lists)
CREATE TABLE IF NOT EXISTS vocab_lists (
  id INTEGER PRIMARY KEY,
  school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  class_id INTEGER REFERENCES classes(id) ON DELETE CASCADE,
  owner_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  lang TEXT NOT NULL DEFAULT 'fr',
  emoji TEXT NOT NULL DEFAULT '📝',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE TABLE IF NOT EXISTS vocab_items (
  id INTEGER PRIMARY KEY,
  list_id INTEGER NOT NULL REFERENCES vocab_lists(id) ON DELETE CASCADE,
  position INTEGER NOT NULL DEFAULT 0,
  art TEXT NOT NULL DEFAULT '',
  word TEXT NOT NULL,
  alt TEXT NOT NULL DEFAULT '[]',
  pic TEXT NOT NULL DEFAULT '',
  image_file TEXT,
  sentence TEXT NOT NULL DEFAULT '',
  audio_file TEXT,
  sentence_audio TEXT
);
-- Real voices for the built-in words and sentences, recorded once per school
CREATE TABLE IF NOT EXISTS vocab_recordings (
  school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  word TEXT NOT NULL,
  file_id TEXT NOT NULL,
  owner_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  PRIMARY KEY (school_id, word)
);
CREATE TABLE IF NOT EXISTS vocab_settings (
  class_id INTEGER PRIMARY KEY REFERENCES classes(id) ON DELETE CASCADE,
  show_text TEXT NOT NULL DEFAULT 'auto',
  daily_list TEXT NOT NULL DEFAULT '',
  daily_n INTEGER NOT NULL DEFAULT 5,
  standards TEXT NOT NULL DEFAULT '{}'
);
CREATE TABLE IF NOT EXISTS vocab_checks (
  id INTEGER PRIMARY KEY,
  school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  list_key TEXT NOT NULL,
  words TEXT NOT NULL DEFAULT '[]',
  closed INTEGER NOT NULL DEFAULT 0,
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
-- One row per answer: the word, the skill, right (2) / nearly (1) / wrong (0), the kind of mistake.
-- Spoken answers have a recording and no result until a teacher has listened.
CREATE TABLE IF NOT EXISTS vocab_attempts (
  id INTEGER PRIMARY KEY,
  pupil_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  class_id INTEGER REFERENCES classes(id) ON DELETE SET NULL,
  list_key TEXT NOT NULL,
  word TEXT NOT NULL,
  skill TEXT NOT NULL,
  result INTEGER,
  error TEXT NOT NULL DEFAULT '',
  check_id INTEGER REFERENCES vocab_checks(id) ON DELETE SET NULL,
  audio_file TEXT,
  marked_by INTEGER,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS vocab_attempts_pupil ON vocab_attempts(pupil_id, list_key);
-- 1.50.0: ideas and feedback for the people who develop Dyson-Nestbox, saved only when FEEDBACK_EXPORT_TOKEN is set.
-- On purpose there is no school and no person here: only the words, and what is needed to understand them.
CREATE TABLE IF NOT EXISTS ideas (
  id INTEGER PRIMARY KEY,
  kind TEXT NOT NULL DEFAULT 'idea' CHECK (kind IN ('idea','problem','like','other')),
  body TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT '',
  lang TEXT NOT NULL DEFAULT '',
  page TEXT NOT NULL DEFAULT '',
  version TEXT NOT NULL DEFAULT '',
  demo INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE TABLE IF NOT EXISTS problem_reports (
  id INTEGER PRIMARY KEY,
  school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  body TEXT NOT NULL DEFAULT '',
  details TEXT NOT NULL DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','closed')),
  closed_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE TABLE IF NOT EXISTS concerns (
  id INTEGER PRIMARY KEY,
  school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  reporter_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  pupil_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  post_id INTEGER REFERENCES posts(id) ON DELETE SET NULL,
  body TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL DEFAULT 'full',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  expires_at TEXT NOT NULL,
  idle_minutes INTEGER NOT NULL DEFAULT 720,
  last_seen TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE TABLE IF NOT EXISTS tokens (
  id TEXT PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  data TEXT NOT NULL DEFAULT '{}',
  expires_at TEXT NOT NULL,
  used INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS packs (
  id INTEGER PRIMARY KEY,
  school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  pupil_id INTEGER,
  parent_id INTEGER,
  label TEXT NOT NULL DEFAULT '',
  token_hash TEXT UNIQUE NOT NULL,
  path TEXT NOT NULL,
  password_hash TEXT,
  expires_at TEXT NOT NULL,
  downloads INTEGER NOT NULL DEFAULT 0,
  max_downloads INTEGER NOT NULL DEFAULT 10,
  reminded INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS audit (
  id INTEGER PRIMARY KEY,
  school_id INTEGER,
  actor_id INTEGER,
  action TEXT NOT NULL,
  target TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS audit_school ON audit(school_id, created_at);
CREATE TABLE IF NOT EXISTS deletion_log (
  id INTEGER PRIMARY KEY,
  school_id INTEGER,
  summary TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS roster_sources (
  school_id INTEGER PRIMARY KEY REFERENCES schools(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  config TEXT NOT NULL DEFAULT '',
  mapping TEXT NOT NULL DEFAULT '{}',
  auto_sync INTEGER NOT NULL DEFAULT 0,
  last_run TEXT,
  last_result TEXT
);

-- Reading aloud log (1.0.0): the teacher writes or pastes a passage, pupils record themselves
-- reading it, and the teacher listens and taps the words read wrongly. No automatic scoring.
CREATE TABLE IF NOT EXISTS reading_passages (
  id INTEGER PRIMARY KEY,
  school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  author_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  lang TEXT NOT NULL DEFAULT 'en',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS reading_passages_class ON reading_passages(class_id);
CREATE TABLE IF NOT EXISTS reading_attempts (
  id INTEGER PRIMARY KEY,
  passage_id INTEGER NOT NULL REFERENCES reading_passages(id) ON DELETE CASCADE,
  pupil_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  audio_file TEXT REFERENCES files(id) ON DELETE SET NULL,
  seconds REAL,
  words INTEGER NOT NULL DEFAULT 0,
  errors TEXT NOT NULL DEFAULT '[]',
  wcpm REAL,
  note TEXT NOT NULL DEFAULT '',
  reviewed_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS reading_attempts_pupil ON reading_attempts(pupil_id, created_at);

-- Parents' choices (1.2.0). One row per answer form, never changed afterwards, so the school can
-- show who agreed to what and when. The latest row from each person in the current round counts.
CREATE TABLE IF NOT EXISTS consent_records (
  id INTEGER PRIMARY KEY,
  school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  pupil_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  round INTEGER NOT NULL DEFAULT 1,
  responder TEXT NOT NULL,
  parent_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  label TEXT NOT NULL DEFAULT '',
  all_parents INTEGER NOT NULL DEFAULT 0,
  source TEXT NOT NULL CHECK (source IN ('online','paper','import')),
  answers TEXT NOT NULL DEFAULT '{}',
  recorded_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  wording TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS consent_pupil ON consent_records(pupil_id, round);

-- Phone notifications from the Android app (1.4.0). The app keeps a random key that can only ask
-- "how many new things are there?" – never content. Only a hash of the key is stored here.
CREATE TABLE IF NOT EXISTS app_news_tokens (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  last_used TEXT
);

-- Web Push (1.13.0): browsers and iPhone/iPad Home Screen apps that asked for notifications. Only the push
-- service's address for that browser is kept; pushes are sent empty, so no content goes to the push service.
CREATE TABLE IF NOT EXISTS push_subs (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  endpoint TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  last_push TEXT,
  pending INTEGER NOT NULL DEFAULT 0,
  fails INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS outbox (
  id INTEGER PRIMARY KEY,
  school_id INTEGER REFERENCES schools(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  payload TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  sent_at TEXT
);
-- 1.24.0: cover teachers. A member of staff takes a class for some days; on the first day they are added to the
-- class, after the last day they are taken off again (and, if asked, their account is paused).
CREATE TABLE IF NOT EXISTS class_cover (
  id INTEGER PRIMARY KEY,
  school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  starts_on TEXT NOT NULL,
  ends_on TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  pause_after INTEGER NOT NULL DEFAULT 0,
  granted_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  ended_at TEXT
);
CREATE INDEX IF NOT EXISTS class_cover_dates ON class_cover(school_id, ends_on);
-- 1.24.0: decodable stories a school writes itself, and built-in ones it hides
CREATE TABLE IF NOT EXISTS phon_stories (
  id INTEGER PRIMARY KEY,
  school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  lang TEXT NOT NULL,
  set_index INTEGER NOT NULL,
  title TEXT NOT NULL,
  pages TEXT NOT NULL DEFAULT '[]',
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE TABLE IF NOT EXISTS phon_story_hidden (
  school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  lang TEXT NOT NULL,
  story TEXT NOT NULL,
  PRIMARY KEY (school_id, lang, story)
);
-- 1.24.0: home reading record. A family (or the child, or a teacher) notes a time they read: which book, how long,
-- how. Kept for the school year: deleted with the pupil, and one year after it was written.
CREATE TABLE IF NOT EXISTS home_reading (
  id INTEGER PRIMARY KEY,
  school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  pupil_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  by_user INTEGER REFERENCES users(id) ON DELETE SET NULL,
  by_role TEXT NOT NULL DEFAULT 'parent',
  day TEXT NOT NULL,
  title TEXT NOT NULL DEFAULT '',
  title_id INTEGER REFERENCES lib_titles(id) ON DELETE SET NULL,
  minutes INTEGER,
  how TEXT NOT NULL DEFAULT 'together',
  finished INTEGER NOT NULL DEFAULT 0,
  comment TEXT NOT NULL DEFAULT '',
  teacher_note TEXT NOT NULL DEFAULT '',
  seen_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS home_reading_pupil ON home_reading(pupil_id, day);
-- 1.24.0: a class reading challenge – read a number of books between two dates, counted for the class together
CREATE TABLE IF NOT EXISTS reading_challenges (
  id INTEGER PRIMARY KEY,
  school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  goal_books INTEGER NOT NULL DEFAULT 0,
  each_books INTEGER NOT NULL DEFAULT 0,
  starts_on TEXT NOT NULL,
  ends_on TEXT NOT NULL,
  counts TEXT NOT NULL DEFAULT 'both',
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
-- 1.24.0: trip and activity forms. Staff ask families a question about a trip or activity (may my child go?) with
-- a few questions of their own; each family answers on the child's page. Deleted 90 days after the day itself.
CREATE TABLE IF NOT EXISTS forms (
  id INTEGER PRIMARY KEY,
  school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  kind TEXT NOT NULL DEFAULT 'trip',
  title TEXT NOT NULL,
  body TEXT NOT NULL DEFAULT '',
  place TEXT NOT NULL DEFAULT '',
  starts_at TEXT,
  ends_at TEXT,
  cost_cents INTEGER NOT NULL DEFAULT 0,
  pay_note TEXT NOT NULL DEFAULT '',
  deadline TEXT,
  questions TEXT NOT NULL DEFAULT '[]',
  who TEXT NOT NULL DEFAULT 'one',
  consent TEXT NOT NULL DEFAULT 'yesno',
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  closed_at TEXT,
  reminded_at TEXT
);
CREATE TABLE IF NOT EXISTS form_pupils (
  form_id INTEGER NOT NULL REFERENCES forms(id) ON DELETE CASCADE,
  pupil_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  class_id INTEGER REFERENCES classes(id) ON DELETE SET NULL,
  PRIMARY KEY (form_id, pupil_id)
);
CREATE TABLE IF NOT EXISTS form_answers (
  id INTEGER PRIMARY KEY,
  form_id INTEGER NOT NULL REFERENCES forms(id) ON DELETE CASCADE,
  pupil_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  parent_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  answer TEXT NOT NULL,
  answers TEXT NOT NULL DEFAULT '{}',
  signed_name TEXT NOT NULL DEFAULT '',
  on_paper INTEGER NOT NULL DEFAULT 0,
  recorded_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE (form_id, pupil_id, parent_id)
);
-- 1.24.0: translations from the school's own translation engine, kept 30 days so the same text is not sent twice
CREATE TABLE IF NOT EXISTS translations (
  hash TEXT PRIMARY KEY,
  text TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
-- 1.26.0: room and equipment booking, for staff only. A room or a piece of equipment (with a number of units, for
-- example a trolley of 30 laptops), the school's periods, closures (holidays, a room being painted), bookings and
-- "demand" – times someone wanted a room and could not have it, for the usage map.
CREATE TABLE IF NOT EXISTS rooms (
  id INTEGER PRIMARY KEY,
  school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  kind TEXT NOT NULL DEFAULT 'room',
  name TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT '',
  building TEXT NOT NULL DEFAULT '',
  capacity INTEGER,
  units INTEGER NOT NULL DEFAULT 1,
  description TEXT NOT NULL DEFAULT '',
  photo_file_id TEXT REFERENCES files(id) ON DELETE SET NULL,
  needs_approval INTEGER NOT NULL DEFAULT 0,
  max_weeks_ahead INTEGER NOT NULL DEFAULT 0,
  max_hours_week INTEGER NOT NULL DEFAULT 0,
  only_users TEXT NOT NULL DEFAULT '[]',
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE TABLE IF NOT EXISTS room_periods (
  id INTEGER PRIMARY KEY,
  school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  starts TEXT NOT NULL,
  ends TEXT NOT NULL,
  days TEXT NOT NULL DEFAULT '12345'
);
CREATE TABLE IF NOT EXISTS room_closures (
  id INTEGER PRIMARY KEY,
  school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  room_id INTEGER REFERENCES rooms(id) ON DELETE CASCADE,
  starts_on TEXT NOT NULL,
  ends_on TEXT NOT NULL,
  label TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS room_bookings (
  id INTEGER PRIMARY KEY,
  school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  room_id INTEGER NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  starts_at TEXT NOT NULL,
  ends_at TEXT NOT NULL,
  units INTEGER NOT NULL DEFAULT 1,
  title TEXT NOT NULL DEFAULT '',
  class_id INTEGER REFERENCES classes(id) ON DELETE SET NULL,
  note TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'confirmed',
  series INTEGER,
  remind INTEGER NOT NULL DEFAULT 0,
  decided_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  decided_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS room_bookings_room ON room_bookings(room_id, starts_at);
CREATE INDEX IF NOT EXISTS room_bookings_user ON room_bookings(user_id, starts_at);
CREATE TABLE IF NOT EXISTS room_demand (
  id INTEGER PRIMARY KEY,
  school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  room_id INTEGER REFERENCES rooms(id) ON DELETE CASCADE,
  kind TEXT NOT NULL DEFAULT 'room',
  type TEXT NOT NULL DEFAULT '',
  starts_at TEXT NOT NULL,
  ends_at TEXT NOT NULL,
  reason TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS room_demand_school ON room_demand(school_id, starts_at);
CREATE TABLE IF NOT EXISTS clubs (
  id INTEGER PRIMARY KEY,
  school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  place TEXT NOT NULL DEFAULT '',
  leader_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  leader_name TEXT NOT NULL DEFAULT '',
  starts TEXT NOT NULL,
  ends TEXT NOT NULL,
  first_day TEXT NOT NULL,
  last_day TEXT NOT NULL,
  repeat TEXT NOT NULL DEFAULT 'weekly',
  places INTEGER NOT NULL DEFAULT 0,
  year_groups TEXT NOT NULL DEFAULT '[]',
  open INTEGER NOT NULL DEFAULT 1,
  bring TEXT NOT NULL DEFAULT '',
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE TABLE IF NOT EXISTS club_sessions (
  id INTEGER PRIMARY KEY,
  club_id INTEGER NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
  day TEXT NOT NULL,
  cancelled INTEGER NOT NULL DEFAULT 0,
  note TEXT NOT NULL DEFAULT '',
  UNIQUE(club_id, day)
);
CREATE TABLE IF NOT EXISTS club_members (
  id INTEGER PRIMARY KEY,
  club_id INTEGER NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
  pupil_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'member',
  asked_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  asked_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE(club_id, pupil_id)
);
CREATE TABLE IF NOT EXISTS club_register (
  session_id INTEGER NOT NULL REFERENCES club_sessions(id) ON DELETE CASCADE,
  pupil_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  mark TEXT NOT NULL,
  marked_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  marked_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY (session_id, pupil_id)
);
CREATE TABLE IF NOT EXISTS learning_plans (
  id INTEGER PRIMARY KEY,
  school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  pupil_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  body_enc TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'active',
  family_can_see INTEGER NOT NULL DEFAULT 0,
  pupil_can_see INTEGER NOT NULL DEFAULT 0,
  review_on TEXT,
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS learning_plans_pupil ON learning_plans(pupil_id);
CREATE TABLE IF NOT EXISTS plan_notes (
  id INTEGER PRIMARY KEY,
  plan_id INTEGER NOT NULL REFERENCES learning_plans(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  body_enc TEXT NOT NULL,
  by_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE TABLE IF NOT EXISTS room_faults (
  id INTEGER PRIMARY KEY,
  school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  room_id INTEGER NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  reported_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  description TEXT NOT NULL,
  photo_file_id TEXT REFERENCES files(id) ON DELETE SET NULL,
  units_out INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'open',
  assigned_to INTEGER REFERENCES users(id) ON DELETE SET NULL,
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  done_at TEXT
);
CREATE TABLE IF NOT EXISTS seating_plans (
  id INTEGER PRIMARY KEY,
  class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  cols INTEGER NOT NULL DEFAULT 6,
  rows INTEGER NOT NULL DEFAULT 5,
  seats TEXT NOT NULL DEFAULT '{}',
  updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE TABLE IF NOT EXISTS praise (
  id INTEGER PRIMARY KEY,
  school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  class_id INTEGER REFERENCES classes(id) ON DELETE SET NULL,
  pupil_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  value TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  share_family INTEGER NOT NULL DEFAULT 1,
  by_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  seen INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS praise_pupil ON praise(pupil_id, created_at);
CREATE TABLE IF NOT EXISTS training_items (
  id INTEGER PRIMARY KEY,
  school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  kind TEXT NOT NULL DEFAULT 'policy',
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  link TEXT NOT NULL DEFAULT '',
  file_id TEXT REFERENCES files(id) ON DELETE SET NULL,
  every_months INTEGER NOT NULL DEFAULT 0,
  due_days INTEGER NOT NULL DEFAULT 30,
  for_roles TEXT NOT NULL DEFAULT '["admin","teacher","support","specialist"]',
  active INTEGER NOT NULL DEFAULT 1,
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE TABLE IF NOT EXISTS training_records (
  id INTEGER PRIMARY KEY,
  item_id INTEGER NOT NULL REFERENCES training_items(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  done_on TEXT NOT NULL,
  how TEXT NOT NULL DEFAULT 'read',
  file_id TEXT REFERENCES files(id) ON DELETE SET NULL,
  recorded_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS training_records_user ON training_records(user_id, item_id);

-- 1.40.0: risk assessments with an approval chain (server/routes/risks.js). data = the working text;
-- approved = the text as last approved, which is what readers see.
CREATE TABLE IF NOT EXISTS risk_assessments (
  id INTEGER PRIMARY KEY,
  school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  public_id TEXT NOT NULL,
  data TEXT NOT NULL DEFAULT '{}',
  approved TEXT,
  approved_at TEXT,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','review','approved','archived')),
  step INTEGER NOT NULL DEFAULT 0,
  chain TEXT NOT NULL DEFAULT '[]',
  version INTEGER NOT NULL DEFAULT 1,
  reminded TEXT NOT NULL DEFAULT '',
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE UNIQUE INDEX IF NOT EXISTS risk_assessments_link ON risk_assessments(school_id, public_id);
CREATE TABLE IF NOT EXISTS risk_events (
  id INTEGER PRIMARY KEY,
  assessment_id INTEGER NOT NULL REFERENCES risk_assessments(id) ON DELETE CASCADE,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  kind TEXT NOT NULL,
  step INTEGER,
  note TEXT NOT NULL DEFAULT '',
  at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS risk_events_of ON risk_events(assessment_id);
CREATE TABLE IF NOT EXISTS risk_acks (
  id INTEGER PRIMARY KEY,
  assessment_id INTEGER NOT NULL REFERENCES risk_assessments(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  version INTEGER NOT NULL,
  at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE (assessment_id, user_id, version)
);
`;

// A plain-language description of everything Dyson-Nestbox stores, used by the
// public "What Dyson-Nestbox stores" page. Keep it in step with the schema above.
export const STORES = [
  { item: 'pupil_name', fields: ['first_name', 'last_name (initial only)', 'avatar', 'year_group', 'class'], why: 'pupil_name_why', kept: 'kept_until_pack_expiry' },
  { item: 'pupil_work', fields: ['photos', 'drawings', 'voice', 'video', 'writing', 'files', 'stars the pupil chose', 'classmates it was made with', 'how the pupil rated it against “I can…”', 'a video’s title and trim', 'full-quality copies of photos and videos, only with the family’s yearbook choice'], why: 'pupil_work_why', kept: 'kept_until_pack_expiry' },
  { item: 'feedback', fields: ['text', 'voice', 'stickers', 'pen marks on work', 'pinned notes', 'next steps'], why: 'feedback_why', kept: 'kept_until_pack_expiry' },
  { item: 'reading', fields: ['recording of reading aloud', 'words read wrongly', 'words a minute', 'teacher note'], why: 'reading_why', kept: 'kept_until_pack_expiry' },
  { item: 'quiz_results', fields: ['answers', 'score'], why: 'quiz_why', kept: 'kept_until_pack_expiry' },
  { item: 'spelling_results', fields: ['typed words', 'score', 'games played'], why: 'spelling_why', kept: 'kept_until_pack_expiry' },
  { item: 'learning_goals', fields: ['curriculum standard', 'level reached', 'task', 'date'], why: 'goals_why', kept: 'kept_until_pack_expiry' },
  { item: 'times_results', fields: ['facts practised', 'right or wrong', 'time taken', 'scores'], why: 'times_why', kept: 'kept_until_pack_expiry' },
  { item: 'practice_progress', fields: ['level', 'scores', 'badges'], why: 'practice_why', kept: 'kept_until_pack_expiry' },
  { item: 'pupil_sign_in', fields: ['picture_password (hashed)', 'pin (hashed)', 'home_code'], why: 'sign_in_why', kept: 'kept_with_pupil' },
  { item: 'app_news', fields: ['a random key for this phone (stored as a hash)', 'when it was made and last used'], why: 'app_news_why', kept: 'app_news_kept' },
  { item: 'web_push', fields: ['the push address of this browser (from Apple, Google, Mozilla or Microsoft)', 'when the last notification was sent'], why: 'web_push_why', kept: 'web_push_kept' },
  { item: 'consent', fields: ['each parent’s answers', 'parent account or paper form', 'date', 'who recorded a paper form'], why: 'consent_why', kept: 'kept_with_pupil' },
  { item: 'reading_settings', fields: ['easier font', 'larger text', 'higher contrast', 'less movement', 'read aloud automatically'], why: 'reading_settings_why', kept: 'kept_with_account' },
  { item: 'parents', fields: ['first_name', 'last_name', 'email', 'sign-in name (if no email)', 'language', 'linked children', 'Friday summary choices'], why: 'parents_why', kept: 'kept_with_last_child' },
  { item: 'staff', fields: ['first_name', 'last_name', 'email', 'role', 'classes', 'two-step sign-in key (encrypted)'], why: 'staff_why', kept: 'kept_staff_grace' },
  { item: 'messages', fields: ['messages', 'announcements', 'a read-only copy for staff who passed a conversation on (up to then)'], why: 'messages_why', kept: 'kept_message_retention' },
  { item: 'live_lessons', fields: ['lesson title, class, times and who ran it', 'which pupils joined, and when they first joined and were last seen'], why: 'live_why', kept: 'live_kept' }, // 1.29.0 – no picture or sound is ever stored
  { item: 'class_story', fields: ['class photos and videos', 'which children can be seen', 'hearts from families (count)'], why: 'class_story_why', kept: 'kept_message_retention' },
  { item: 'family_comments', fields: ['hearts on a child’s work', 'comments from the child’s family and classmates (1.9.0)', 'which teacher approved a comment'], why: 'family_comments_why', kept: 'kept_until_pack_expiry' },
  { item: 'calendar', fields: ['events', 'replies (yes, no, maybe, how many people)', 'volunteer sign-ups', 'booked parent meetings (with the language and note a family chose, and colleagues invited to a video call)', 'waiting lists for parent meetings', 'the teacher’s notes after a meeting (private) and the summary sent to the family'], why: 'calendar_why', kept: 'calendar_kept' },
  { item: 'comment_bank', fields: ['saved feedback comments of each teacher'], why: 'comment_bank_why', kept: 'comment_bank_kept' },
  { item: 'seen_by', fields: ['which family has opened which news item'], why: 'seen_by_why', kept: 'kept_message_retention' },
  { item: 'ideas', fields: ['your words', 'what it is about, your role (for example teacher or parent), the language, the page you were on and the version', 'never your name, your email address or your school'], why: 'ideas_why', kept: 'ideas_kept' }, // 1.50.0, only on a server that saves ideas
  { item: 'problem_reports', fields: ['what went wrong (your words)', 'version, page, screen size, browser, language, recent error messages', 'a screenshot, only if you chose to add one, with your marks (1.29.1)'], why: 'problem_reports_why', kept: 'problem_reports_kept' },
  { item: 'vocab', fields: ['each answer in the French practice app: word, skill, right or wrong, kind of mistake', 'spoken answers (recordings) until the teacher has listened', 'word lists and recordings made by teachers'], why: 'vocab_why', kept: 'kept_until_pack_expiry' },
  { item: 'library', fields: ['books borrowed from the school library: which book, when lent, due and brought back', 'library card number', 'reviews of books (stars, words, approved or not)', 'which members of staff are librarians'], why: 'library_why', kept: 'library_kept' }, // 1.20.0
  { item: 'home_reading', fields: ['reading noted at home: day, book, minutes, how, finished or not, a comment', 'the teacher’s word back, and whether it was seen', 'class reading challenges (books counted, no ranking)'], why: 'home_reading_why', kept: 'home_reading_kept' }, // 1.24.0
  { item: 'forms', fields: ['trip and activity forms: what, when, where, cost', 'each family’s answer (yes / no), their answers to the questions and the name they typed', 'paper answers recorded by staff'], why: 'forms_why', kept: 'forms_kept' }, // 1.24.0
  { item: 'cover', fields: ['who covers which class, from when to when, who arranged it', 'whether the account is paused afterwards'], why: 'cover_why', kept: 'cover_kept' }, // 1.24.0
  { item: 'rooms', fields: ['room and equipment bookings: which, when, who, what for, class, note, the answer to a request', 'for the usage map: when something could not be booked because it was taken (which and when, not who)', 'rooms and equipment: name, description, photo, rules'], why: 'rooms_why', kept: 'rooms_kept' }, // 1.26.0
  { item: 'clubs', fields: ['clubs: name, when, where, places', 'which children have a place or are waiting, and who asked', 'the register for each session (present, late, absent, excused)'], why: 'clubs_why', kept: 'clubs_kept' }, // 1.27.0
  { item: 'learning_plans', fields: ['a pupil’s strengths, what is hard, what helps, support (encrypted)', 'targets, how staff will help and how they will know (encrypted)', 'reviews, staff notes, what the child says and family comments (encrypted)', 'whether the family and the child may see it', 'each time staff opened it (activity log)'], why: 'learning_plans_why', kept: 'learning_plans_kept' }, // 1.27.0
  { item: 'praise', fields: ['who was praised, for what (the school’s words), a short note, by whom, when', 'whether the family may see it'], why: 'praise_why', kept: 'praise_kept' }, // 1.27.0
  { item: 'seating', fields: ['seating plans: which child sits where'], why: 'seating_why', kept: 'seating_kept' }, // 1.27.0
  { item: 'faults', fields: ['fault reports on rooms and equipment: what, a photo, who reported it, who fixes it, notes'], why: 'faults_why', kept: 'faults_kept' }, // 1.27.0
  { item: 'risks', fields: ['risk assessments written by staff', 'who approved each step and when', 'who confirmed they have read one, and when'], why: 'risks_why', kept: 'risks_kept' }, // 1.40.0
  { item: 'training', fields: ['policies and training staff must do', 'when each member of staff read or did them, and a certificate if they added one'], why: 'training_why', kept: 'training_kept' }, // 1.27.0
  { item: 'class_videos', fields: ['the video file, or a YouTube or Vimeo link with its title and a copy of its picture', 'the part shown, subject, notes for staff, questions', 'who ticked that they watched it all, and when'], why: 'class_videos_why', kept: 'class_videos_kept' }, // 1.26.0
  { item: 'translations', fields: ['texts someone asked to translate and the translation (from the school’s own translation service)'], why: 'translations_why', kept: 'translations_kept' }, // 1.24.0
  { item: 'calendar_feed', fields: ['a random calendar link (stored as a hash)', 'when it was made and last used'], why: 'calendar_feed_why', kept: 'calendar_feed_kept' },
  { item: 'concerns', fields: ['what was reported (encrypted)', 'who reported it, about which child, when', 'whether it was dealt with, and when'], why: 'concerns_why', kept: 'concerns_kept' }, // 1.28.2
  { item: 'audit', fields: ['user number', 'action', 'time'], why: 'audit_why', kept: 'kept_12_months' },
  { item: 'server_logs', fields: ['shortened IP address', 'time', 'page'], why: 'logs_why', kept: 'kept_14_days' },
];
export const NEVER_STORED = ['date_of_birth', 'home_address', 'phone_number', 'gender', 'nationality', 'profile_photo', 'location', 'device_fingerprint', 'analytics'];

function clean(params) {
  return params.map((p) => (p === undefined ? null : typeof p === 'boolean' ? (p ? 1 : 0) : p));
}

// Columns added after 0.1.0. On start, any that an existing database lacks are added,
// so updating never needs manual SQL. Only ever append to this list.
const ADDED_COLUMNS = [
  // 1.14.0: parents' evenings – which evening, who may book (one class, any class of this teacher, the whole
  // school), in person or by video, and what the family chose and wrote when booking.
  ['meeting_slots', 'evening_id', 'INTEGER'],
  ['meeting_slots', 'scope', "TEXT NOT NULL DEFAULT 'class'"],
  ['meeting_slots', 'mode', "TEXT NOT NULL DEFAULT 'in_person'"],
  ['meeting_slots', 'booked_mode', 'TEXT'],
  ['meeting_slots', 'lang', 'TEXT'],
  ['meeting_slots', 'note', 'TEXT'],
  ['schools', 'features_off', "TEXT NOT NULL DEFAULT '[]'"], // 1.16.2: features the admin switched off (JSON list)
  ['meeting_slots', 'call_guests', "TEXT NOT NULL DEFAULT ''"], // 1.16.0: colleagues invited to a video call (",3,7,")
  ['schools', 'theme', "TEXT NOT NULL DEFAULT ''"], // 0.2.0: school colours (JSON)
  ['schools', 'logo', "TEXT NOT NULL DEFAULT ''"], // 0.2.0: logo version stamp
  ['schools', 'standards_off', "TEXT NOT NULL DEFAULT '[]'"], // 0.5.0: curriculum frameworks switched off
  ['users', 'access', "TEXT NOT NULL DEFAULT '{}'"], // 1.0.0: reading and accessibility settings (JSON)
  ['posts', 'starred', 'INTEGER NOT NULL DEFAULT 0'], // 1.0.0: "proud egg" chosen by the pupil
  ['posts', 'starred_at', 'TEXT'],
  ['feedback', 'target_file', 'TEXT'], // 1.0.0: pen marks and pinned notes on a picture
  ['feedback', 'overlay_file', 'TEXT'],
  ['feedback', 'pins', "TEXT NOT NULL DEFAULT '[]'"],
  ['assignments', 'off_screen', 'INTEGER NOT NULL DEFAULT 0'], // 1.0.0: tasks done away from the screen
  ['assignments', 'off_minutes', 'INTEGER NOT NULL DEFAULT 0'],
  ['schools', 'break_minutes', 'INTEGER NOT NULL DEFAULT 0'], // 1.0.0: screen-break reminder for pupils (0 = off)
  ['schools', 'front_info', "TEXT NOT NULL DEFAULT ''"], // 1.0.0: optional text on the front page (JSON)
  ['sessions', 'partners', "TEXT NOT NULL DEFAULT '[]'"], // 1.1.0: classmates working together on one tablet
  ['posts', 'group_key', 'TEXT'], // 1.1.0: copies of the same group work in each pupil's nest
  ['schools', 'consent_required', 'INTEGER NOT NULL DEFAULT 1'], // 1.2.0: pupils add work only after a parent agrees
  ['schools', 'consent_round', 'INTEGER NOT NULL DEFAULT 1'], // 1.2.0: "ask all families again" starts a new round
  ['parent_links', 'responsible', 'INTEGER NOT NULL DEFAULT 1'], // 1.2.0: holds parental responsibility (counts for consent)
  ['posts', 'consent_ok', "TEXT NOT NULL DEFAULT '[]'"], // 1.2.0: consent questions a teacher checked (JSON keys)
  ['messages', 'kind', "TEXT NOT NULL DEFAULT 'text'"], // 1.7.0: 'text', or 'event' (someone added, passed on, left; JSON body)
  ['messages', 'urgent', 'INTEGER NOT NULL DEFAULT 0'], // 1.7.0: a parent marked it urgent
  ['threads', 'urgent_open', 'INTEGER NOT NULL DEFAULT 0'], // 1.7.0: urgent and not yet answered or dealt with
  ['assignments', 'available_from', 'TEXT'], // 1.7.0: hidden from pupils and parents before this day (repeats)
  ['assignments', 'series_key', 'TEXT'], // 1.7.0: copies made together (several classes, repeats)
  ['sessions', 'acting_role', "TEXT NOT NULL DEFAULT ''"], // 1.7.0: 'parent' when a staff member uses the parent view
  // 1.16.5: staff can look at a class through the eyes of a sample pupil ("Pupil view")
  ['users', 'is_sample', 'INTEGER NOT NULL DEFAULT 0'],
  ['sessions', 'acting_pupil', 'INTEGER'],
  // 1.18.0: a video title, pieces marked for the yearbook, and full-quality copies (kept next to the file as <path>.full)
  ['posts', 'title', "TEXT NOT NULL DEFAULT ''"],
  // 1.19.2: built-in books are refreshed when the copy that comes with Dyson-Nestbox changes;
  // a pupil's own spelling list of words they picked while reading ("Words from my books")
  ['books', 'builtin_version', "TEXT NOT NULL DEFAULT ''"],
  ['spelling_lists', 'words_of', 'INTEGER'],
  ['posts', 'yearbook', 'INTEGER NOT NULL DEFAULT 0'],
  ['files', 'full_size', 'INTEGER'],
  ['files', 'full_mime', 'TEXT'],
  ['assignments', 'worksheet', 'INTEGER NOT NULL DEFAULT 0'], // 1.8.0: pupils draw, label and talk on the task's picture
  ['assignments', 'ican', "TEXT NOT NULL DEFAULT '{}'"], // 1.8.0: "I can…" statement per language (JSON)
  ['posts', 'reflection', 'INTEGER'], // 1.8.0: pupil's own rating against "I can…": 2 yes, 1 nearly, 0 not yet
  ['feedback', 'next_step', 'INTEGER NOT NULL DEFAULT 0'], // 1.8.0: feedback that is a next step (families see it)
  ['announcements', 'kind', "TEXT NOT NULL DEFAULT 'news'"], // 1.8.0: 'news' or 'story' (with photos/videos)
  ['announcements', 'no_children', 'INTEGER NOT NULL DEFAULT 0'], // 1.8.0: the teacher said no child can be seen
  ['posts', 'class_wall', 'INTEGER NOT NULL DEFAULT 0'],
  ['posts', 'alt_text', "TEXT NOT NULL DEFAULT ''"], // 1.12.0: what a picture or drawing shows, for screen readers (idea from Trellis by Aleksandar Gjorgjiev)
  ['posts', 'transcript', "TEXT NOT NULL DEFAULT ''"], // 1.12.0: the words of a recording or video // 1.9.0: shown on the class wall (classmates may comment)
  ['users', 'weekly_summary', 'INTEGER NOT NULL DEFAULT 1'], // 1.9.0: Friday summary email for families
  ['users', 'weekly_picture', 'INTEGER NOT NULL DEFAULT 0'], // 1.9.0: …with a picture of the best work (opt-in)
  ['users', 'is_librarian', 'INTEGER NOT NULL DEFAULT 0'], // 1.20.0: runs the school library desk
  ['users', 'library_card', "TEXT NOT NULL DEFAULT ''"], // 1.20.0: the number on a pupil's library card (kept from Reading Cloud or made here)
  ['lib_settings', 'max_reservations', 'INTEGER NOT NULL DEFAULT 3'], // 1.21.0: books a pupil may reserve at once
  ['lib_settings', 'hold_days', 'INTEGER NOT NULL DEFAULT 7'], // 1.21.0: days a reserved book waits on the pile
  ['lib_titles', 'price_cents', 'INTEGER'], // 1.22.0: what the book costs to replace (euro cents)
  ['lib_settings', 'charge_lost', 'INTEGER NOT NULL DEFAULT 0'], // 1.22.0: ask families to pay for lost books
  ['lib_settings', 'lost_fee_cents', 'INTEGER NOT NULL DEFAULT 0'], // 1.22.0: the school's admin fee on top
  ['lib_settings', 'default_price_cents', 'INTEGER NOT NULL DEFAULT 0'], // 1.22.0: used when a book has no price
  ['parent_links', 'bills', 'INTEGER NOT NULL DEFAULT 0'], // 1.22.0: this parent gets the school's bills (library)
  ['parent_links', 'apart', 'INTEGER NOT NULL DEFAULT 0'], // 1.22.0: separated parents – own meetings, not told of the other's
  ['class_staff', 'cover_id', 'INTEGER'], // 1.24.0: this place in the class is a cover teacher's, for a while
  ['users', 'paused', 'INTEGER NOT NULL DEFAULT 0'], // 1.24.0: a cover teacher's account, paused after the cover ended
  ['forms', 'version', 'INTEGER NOT NULL DEFAULT 1'], // 1.25.0: goes up when the trip changes after families answered
  ['form_answers', 'version', 'INTEGER NOT NULL DEFAULT 1'], // 1.25.0: the version of the form this answer agreed to
  ['form_answers', 'agreed', "TEXT NOT NULL DEFAULT ''"], // 1.25.0: a copy of what the family read when they answered
  ['users', 'room_manager', 'INTEGER NOT NULL DEFAULT 0'], // 1.26.0: manages rooms and approves bookings (besides admins)
  ['videos', 'kind', "TEXT NOT NULL DEFAULT 'file'"], // 1.26.0: 'file' (on this server), 'youtube' or 'vimeo'
  ['videos', 'source_id', "TEXT NOT NULL DEFAULT ''"], // 1.26.0: the YouTube or Vimeo video id
  ['videos', 'source_hash', 'TEXT'], // an unlisted Vimeo video's key
  ['videos', 'source_url', "TEXT NOT NULL DEFAULT ''"], // for a link, file_id is its picture, copied here so children's devices never ask YouTube
  ['videos', 'start_s', 'INTEGER NOT NULL DEFAULT 0'],
  ['videos', 'end_s', 'INTEGER'],
  ['videos', 'subject', "TEXT NOT NULL DEFAULT ''"],
  ['videos', 'notes', "TEXT NOT NULL DEFAULT ''"],
  ['videos', 'questions', "TEXT NOT NULL DEFAULT '[]'"],
  ['videos', 'checked_by', 'INTEGER'], // 1.26.0: the teacher who watched the whole clip and said it is suitable
  ['videos', 'checked_at', 'TEXT'],
  ['videos', 'channel', "TEXT NOT NULL DEFAULT ''"],
  ['users', 'caretaker', 'INTEGER NOT NULL DEFAULT 0'], // 1.27.0: sees and works through fault reports
  ['users', 'plan_lead', 'INTEGER NOT NULL DEFAULT 0'], // 1.27.0: sees every learning plan (for example the school's inclusion lead)
  ['users', 'training_lead', 'INTEGER NOT NULL DEFAULT 0'], // 1.27.0: manages staff training and policies
  ['users', 'training_mailed', 'TEXT'], // 1.27.0: when training reminders were last sent
  ['schools', 'praise_values', "TEXT NOT NULL DEFAULT ''"], // 1.27.0: the school's own words for praise (one per line)
  ['schools', 'styles', "TEXT NOT NULL DEFAULT ''"], // 1.28.0: styles offered and the defaults ('' = classic everywhere)
  ['schools', 'legal', "TEXT NOT NULL DEFAULT ''"], // 1.28.1: the school's own host/publisher for the legal notice ('' = the server's)
  ['sessions', 'two_step', 'INTEGER NOT NULL DEFAULT 0'], // 1.28.2: 1 = a code from an authenticator app, 2 = the school's sign-in service with a second step
  ['users', 'totp_pending', 'TEXT'], // 1.28.2: a new authenticator key, kept apart until its first code is typed
  ['users', 'totp_last', 'INTEGER NOT NULL DEFAULT 0'], // 1.28.2: the last time step used, so a code works once
  ['schools', 'two_step', "TEXT NOT NULL DEFAULT ''"], // 1.28.2: '' = admins and sensitive roles; 'all_staff' = every member of staff
  ['schools', 'accessibility', "TEXT NOT NULL DEFAULT ''"], // 1.28.2: the school's accessibility statement (law of 28 May 2019)
  ['files', 'failed', 'INTEGER NOT NULL DEFAULT 0'], // 1.28.2: processing failed; the upload was deleted
  ['users', 'it_contact', 'INTEGER NOT NULL DEFAULT 0'], // 1.30.0: an admin who also gets the technical messages
  ['users', 'login_name', 'TEXT'], // 1.39.0: the sign-in name of a parent who has no e-mail address
  ['schools', 'risk_chain', 'TEXT'], // 1.40.0: who approves risk assessments, in order (NULL = Safety officer → Head teacher, nobody named yet)
  ['schools', 'risk_public', 'INTEGER NOT NULL DEFAULT 0'], // 1.40.0: approved risk assessments can be read without signing in (QR labels on machines)
  ['schools', 'low_data', 'INTEGER NOT NULL DEFAULT 0'], // 1.42.0: low-data mode is the default on every device of this school
  ['schools', 'content_langs', "TEXT NOT NULL DEFAULT ''"], // 1.44.0: the languages of the school's own content (empty = en, fr, de, lb)
  ['schools', 'staff_sign_in', "TEXT NOT NULL DEFAULT 'any'"], // 1.30.0: 'school' = staff sign in with Microsoft or Google only
  ['schools', 'country', "TEXT NOT NULL DEFAULT ''"], // 1.38.0: the school's country ('' = the server's COUNTRY setting, else Luxembourg) – server/countries.js
  ['problem_reports', 'shot_file', 'TEXT'], // 1.29.1: a screenshot the person chose to add, with their marks (files.id)
  ['concerns', 'closed_at', 'TEXT'], // 1.28.2: deletion counts 90 days from closing, not from the report
];

// 1.30.0: users.role may also be 'it' (IT admins). SQLite cannot change a CHECK constraint with ALTER TABLE, so the
// stored definition is widened in place – SQLite's documented way for a change that leaves every stored row valid
// (sqlite.org/lang_altertable.html, "Making Other Kinds Of Table Schema Changes"). Where that is refused (a
// "defensive" SQLite), the table is rebuilt instead, with foreign keys paused and checked afterwards.
const OLD_ROLES = "CHECK (role IN ('platform','admin','teacher','support','specialist','parent','pupil'))";
const NEW_ROLES = "CHECK (role IN ('platform','admin','teacher','support','specialist','parent','pupil','it'))";
export function widenUserRoles(raw, { rebuild = false } = {}) {
  const row = raw.prepare("SELECT sql FROM sqlite_schema WHERE type = 'table' AND name = 'users'").get();
  if (!row || !row.sql.includes(OLD_ROLES)) return 'nothing to do';
  const sql = row.sql.replace(OLD_ROLES, NEW_ROLES);
  let how = 'in place';
  try {
    if (rebuild) throw new Error('rebuild asked for');
    const v = raw.prepare('PRAGMA schema_version').get().schema_version;
    raw.exec('PRAGMA writable_schema = ON');
    raw.prepare("UPDATE sqlite_schema SET sql = ? WHERE type = 'table' AND name = 'users'").run(sql);
    raw.exec(`PRAGMA schema_version = ${v + 1}`);
    raw.exec('PRAGMA writable_schema = OFF');
  } catch {
    try { raw.exec('PRAGMA writable_schema = OFF'); } catch { /* was not on */ }
    how = 'rebuilt';
    const extra = raw.prepare("SELECT sql FROM sqlite_schema WHERE tbl_name = 'users' AND type IN ('index','trigger') AND sql IS NOT NULL").all();
    raw.exec('PRAGMA foreign_keys = OFF');
    try {
      raw.exec('BEGIN');
      raw.exec(sql.replace(/^CREATE TABLE\s+"?users"?/i, 'CREATE TABLE users_new'));
      raw.exec('INSERT INTO users_new SELECT * FROM users');
      raw.exec('DROP TABLE users');
      raw.exec('ALTER TABLE users_new RENAME TO users');
      for (const x of extra) raw.exec(x.sql);
      if (raw.prepare('PRAGMA foreign_key_check').all().length) throw new Error('foreign key check failed');
      raw.exec('COMMIT');
    } catch (e) {
      try { raw.exec('ROLLBACK'); } catch { /* nothing open */ }
      throw e;
    } finally {
      raw.exec('PRAGMA foreign_keys = ON');
    }
  }
  const ok = raw.prepare('PRAGMA integrity_check').get();
  if (Object.values(ok)[0] !== 'ok') throw new Error('users role upgrade: integrity check failed');
  return how;
}

function migrate(raw) {
  widenUserRoles(raw); // 1.30.0: IT admins
  for (const [table, column, type] of ADDED_COLUMNS) {
    const cols = raw.prepare(`PRAGMA table_info(${table})`).all().map((c) => c.name);
    if (!cols.includes(column)) raw.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${type}`);
  }
  // 1.39.0: a sign-in name is unique in its school (made here: the column does not exist yet when the tables are created)
  raw.exec('CREATE UNIQUE INDEX IF NOT EXISTS users_login_name ON users(school_id, login_name) WHERE login_name IS NOT NULL');
  // 1.2.0: the old "photos may be shared" tick box becomes a recorded answer from the school, so
  // nothing that was allowed before is lost. Whether the child may use Dyson-Nestbox is asked afresh.
  if (!raw.prepare("SELECT 1 AS x FROM meta WHERE key = 'consent_import_1_2'").get()) {
    raw.exec(`INSERT INTO consent_records(school_id, pupil_id, round, responder, label, all_parents, source, answers, wording)
      SELECT u.school_id, u.id, COALESCE(s.consent_round, 1), 'paper:before 1.2.0', 'before 1.2.0', 1, 'import', '{"photos":1,"share":1}', 'before-1.2.0'
      FROM users u JOIN schools s ON s.id = u.school_id WHERE u.role = 'pupil' AND u.image_consent = 1`);
    raw.exec("INSERT INTO meta(key, value) VALUES ('consent_import_1_2', '1')");
  }
  // 1.22.0: schools that kept the standard look-up sources also ask the Library of Congress
  if (!raw.prepare("SELECT 1 AS x FROM meta WHERE key = 'lib_sources_1_22'").get()) {
    raw.exec(`UPDATE lib_settings SET sources = '["openlibrary","bnf","dnb","loc","google"]' WHERE sources = '["openlibrary","bnf","dnb","google"]'`);
    raw.exec("INSERT INTO meta(key, value) VALUES ('lib_sources_1_22', '1')");
  }
  // 1.25.0: library cards made here were "P" + the database number (P00042) – easy to guess at the self-service
  // station. They get random numbers ("N" + 8 digits + check digit); librarians reprint the cards and class lists.
  if (!raw.prepare("SELECT 1 AS x FROM meta WHERE key = 'lib_cards_1_25'").get()) {
    const luhn = (d) => { let sum = 0; for (let i = 0; i < d.length; i++) { let x = Number(d[d.length - 1 - i]); if (i % 2 === 0) { x *= 2; if (x > 9) x -= 9; } sum += x; } return String((10 - (sum % 10)) % 10); };
    const taken = new Set(raw.prepare("SELECT school_id || ':' || lower(library_card) AS k FROM users WHERE library_card != ''").all().map((r) => r.k));
    const upd = raw.prepare('UPDATE users SET library_card = ? WHERE id = ?');
    for (const u of raw.prepare("SELECT id, school_id, library_card FROM users WHERE library_card GLOB 'P[0-9][0-9][0-9][0-9][0-9]*'").all()) {
      if (!/^P\d{5}(-\d+)?$/.test(u.library_card)) continue;
      let code;
      do { const d = String(randomInt(10000000, 100000000)); code = `N${d}${luhn(d)}`; } while (taken.has(`${u.school_id}:${code.toLowerCase()}`));
      taken.add(`${u.school_id}:${code.toLowerCase()}`);
      upd.run(code, u.id);
    }
    raw.exec("INSERT INTO meta(key, value) VALUES ('lib_cards_1_25', '1')");
  }
  // 1.28.2: sessions of people who already use two-step sign-in were opened with their code.
  if (!raw.prepare("SELECT 1 AS x FROM meta WHERE key = 'two_step_1_28_2'").get()) {
    raw.exec('UPDATE sessions SET two_step = 1 WHERE user_id IN (SELECT id FROM users WHERE totp_enabled = 1)');
    raw.exec("INSERT INTO meta(key, value) VALUES ('two_step_1_28_2', '1')");
  }
  // 1.26.0: videos need a teacher's "I watched it all" before children see them; those already shared were checked
  if (!raw.prepare("SELECT 1 AS x FROM meta WHERE key = 'videos_checked_1_26'").get()) {
    raw.exec('UPDATE videos SET checked_by = created_by, checked_at = created_at WHERE checked_at IS NULL');
    raw.exec("INSERT INTO meta(key, value) VALUES ('videos_checked_1_26', '1')");
  }
}

export class Db {
  constructor(file) {
    this.file = file;
    this.raw = new DatabaseSync(file);
    this.raw.exec('PRAGMA foreign_keys = ON; PRAGMA secure_delete = ON;');
    if (file !== ':memory:') this.raw.exec('PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;');
    this.raw.exec(SCHEMA);
    migrate(this.raw);
    this.cache = new Map();
  }
  stmt(sql) {
    let s = this.cache.get(sql);
    if (!s) {
      s = this.raw.prepare(sql);
      this.cache.set(sql, s);
    }
    return s;
  }
  get(sql, ...p) { return this.stmt(sql).get(...clean(p)); }
  all(sql, ...p) { return this.stmt(sql).all(...clean(p)); }
  run(sql, ...p) { return this.stmt(sql).run(...clean(p)); }
  insert(sql, ...p) { return Number(this.run(sql, ...p).lastInsertRowid); }
  exec(sql) { this.raw.exec(sql); }
  tx(fn) {
    this.raw.exec('BEGIN');
    try {
      const r = fn();
      this.raw.exec('COMMIT');
      return r;
    } catch (e) {
      this.raw.exec('ROLLBACK');
      throw e;
    }
  }
  meta(key, value) {
    if (value === undefined) return this.get('SELECT value FROM meta WHERE key = ?', key)?.value ?? null;
    this.run('INSERT INTO meta(key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', key, String(value));
  }
  close() { this.raw.close(); }
}

export function openDb(cfg) {
  return new Db(path.join(cfg.dataDir, 'nestbox.sqlite'));
}

export const now = () => new Date().toISOString();
export const addDays = (d, n) => new Date(new Date(d).getTime() + n * 86400000).toISOString();
export const addMinutes = (d, n) => new Date(new Date(d).getTime() + n * 60000).toISOString();
