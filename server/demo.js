// Demo mode: each visitor gets a private, in-memory copy of a made-up school.
// Nothing is written to the real database; everything disappears after 30 minutes
// of inactivity or when the visitor signs out.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Db } from './db.js';
import { randomToken, hashPicture, encryptText } from './security.js';
import { runFfmpeg, hasFfmpeg } from './files.js';
import { recordConsent } from './consent.js';

const IDLE_MS = 30 * 60 * 1000;

const SVG_SUN = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><rect width="400" height="300" fill="#bfe6ff"/><rect y="220" width="400" height="80" fill="#8fd16a"/><circle cx="320" cy="70" r="40" fill="#ffd34d"/><g stroke="#ffd34d" stroke-width="6" stroke-linecap="round"><path d="M320 10v12M320 118v12M260 70h12M368 70h12M278 28l9 9M353 103l9 9M278 112l9-9M353 37l9-9"/></g><rect x="90" y="140" width="120" height="90" fill="#e8734a"/><path d="M80 145l70-60 70 60z" fill="#7e4828"/><rect x="135" y="185" width="30" height="45" fill="#5c3219"/><rect x="105" y="160" width="22" height="22" fill="#fff"/><rect x="175" y="160" width="22" height="22" fill="#fff"/><ellipse cx="300" cy="235" rx="26" ry="18" fill="#1c1c1c"/><circle cx="278" cy="220" r="12" fill="#1c1c1c"/><path d="M266 220l-10 4 10 4z" fill="#f4a300"/><circle cx="276" cy="207" r="5" fill="#d7263d"/></svg>`;
const SVG_CAT = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><rect width="400" height="300" fill="#fff8ec"/><circle cx="200" cy="160" r="80" fill="#f4a300"/><path d="M135 110l10-60 40 40zM265 110l-10-60-40 40z" fill="#f4a300"/><circle cx="170" cy="150" r="10" fill="#1c1c1c"/><circle cx="230" cy="150" r="10" fill="#1c1c1c"/><path d="M190 180q10 10 20 0" stroke="#1c1c1c" stroke-width="5" fill="none"/><g stroke="#1c1c1c" stroke-width="3"><path d="M120 175h50M120 190l50-5M230 175h50M230 185l50 5"/></g><text x="200" y="285" text-anchor="middle" font-family="sans-serif" font-size="26" fill="#7e4828">My cat Bella</text></svg>`;

function seed(db, files, video, secret) {
  const yearEnd = new Date(Date.now() + 200 * 86400000).toISOString().slice(0, 10);
  const sid = db.insert("INSERT INTO schools(name, slug, operator, year_end, contact_email) VALUES ('Quail Valley School (demo)', 'demo', 'Dyson-Nestbox demo', ?, 'demo@example.org')", yearEnd);
  const user = (role, first, last, email, extra = {}) => db.insert(
    'INSERT INTO users(school_id, role, first_name, last_name, email, avatar, picture_hash, picture_enc, home_code, totp_enabled, can_message_parents, is_safeguarding, lang) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)',
    sid, role, first, last, email, extra.avatar || '🐣', extra.picture || null, extra.picture ? encryptText(secret, 'picture', '0-1-2') : null, extra.home || null, role === 'admin' ? 1 : 0, 1, role === 'admin' ? 1 : 0, 'en');
  const pic = hashPicture('0-1-2');
  const admin = user('admin', 'Ada', 'Admin', 'ada@demo.example');
  const teacher = user('teacher', 'Tom', 'Teacher', 'tom@demo.example');
  const support = user('support', 'Sara', 'Support', 'sara@demo.example');
  const c1 = db.insert("INSERT INTO classes(school_id, name, year_group, qr_token) VALUES (?, 'Quail Class 2', '2', ?)", sid, randomToken(16));
  const c2 = db.insert("INSERT INTO classes(school_id, name, year_group, qr_token) VALUES (?, 'Robin Class 3', '3', ?)", sid, randomToken(16));
  for (const [c, s] of [[c1, teacher], [c1, support], [c2, teacher]]) db.run('INSERT INTO class_staff(class_id, user_id) VALUES (?,?)', c, s);
  const kids = [['Mia', 'Muller', '🦉'], ['Leo', 'Klein', '🐢'], ['Zoe', 'Santos', '🦋'], ['Sam', 'Becker', '🐳'], ['Noah', 'Weber', '🦊'], ['Lina', 'Ferreira', '🐰'], ['Ben', 'Thill', '🦁'], ['Emma', 'Reuter', '🐧']];
  const ids = kids.map(([f, l, a], i) => {
    const id = user('pupil', f, l, null, { avatar: a, picture: pic, home: 'demo' + randomToken(6) });
    db.run('INSERT INTO class_pupils(class_id, pupil_id) VALUES (?,?)', i < 6 ? c1 : c2, id);
    db.run('UPDATE users SET year_group = ? WHERE id = ?', i < 6 ? '2' : '3', id);
    return id;
  });
  const [mia, leo, zoe] = ids;
  const parent = user('parent', 'Pat', 'Parent', 'pat@demo.example');
  db.run('INSERT INTO parent_links(parent_id, pupil_id) VALUES (?,?), (?,?)', parent, mia, parent, leo);
  // 1.2.0 parents' choices: Pat answered online for Mia and Leo; the others are paper forms. Lina's
  // family has not answered yet, and Zoe's family does not want photos shown to other families.
  const school = db.get('SELECT * FROM schools WHERE id = ?', sid);
  const yes = { account: 1, photos: 1, voice: 1, share: 1, yearbook: 1 };
  for (const id of [mia, leo]) recordConsent(db, school, id, { answers: yes, source: 'online', parentId: parent });
  ids.forEach((id, i) => {
    if ([mia, leo].includes(id) || kids[i][0] === 'Lina') return;
    recordConsent(db, school, id, { answers: kids[i][0] === 'Zoe' ? { ...yes, share: 0, yearbook: 0 } : yes, source: 'paper', label: 'Enrolment form', allParents: true, recordedBy: teacher });
  });

  const a1 = db.insert('INSERT INTO assignments(school_id, class_id, author_id, title, instructions, due_date) VALUES (?,?,?,?,?,?)', sid, c1, teacher, 'Draw your favourite animal',
    JSON.stringify({ en: 'Draw your favourite animal. Then record yourself saying its name in Luxembourgish!', fr: 'Dessine ton animal préféré. Ensuite, enregistre-toi en disant son nom en luxembourgeois !', de: 'Male dein Lieblingstier. Dann nimm auf, wie du seinen Namen auf Luxemburgisch sagst!', lb: 'Mol däi Léifsten Déier. Dann hol op, wéi s du säin Numm op Lëtzebuergesch sees!' }),
    new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10));
  const a2 = db.insert('INSERT INTO assignments(school_id, class_id, author_id, title, instructions, due_date) VALUES (?,?,?,?,?,?)', sid, c1, teacher, 'My weekend',
    JSON.stringify({ en: 'Write two sentences about your weekend.', fr: 'Écris deux phrases sur ton week-end.', de: 'Schreibe zwei Sätze über dein Wochenende.', lb: 'Schreif zwee Sätz iwwer däi Weekend.' }),
    new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10));
  db.insert('INSERT INTO assignments(school_id, class_id, author_id, title, instructions) VALUES (?,?,?,?,?)', sid, c1, teacher, 'Photo of something green',
    JSON.stringify({ en: 'Find something green in the classroom and take a photo of it.', fr: 'Trouve quelque chose de vert dans la classe et prends-le en photo.', de: 'Finde etwas Grünes im Klassenzimmer und mach ein Foto davon.', lb: 'Fann eppes Gréngs am Klassesall a maach eng Foto dovun.' }));

  const addSvg = (svg, owner) => {
    const id = randomToken(18);
    const buf = Buffer.from(svg);
    files.set(id, buf);
    db.run("INSERT INTO files(id, school_id, owner_id, purpose, mime, size, name, path) VALUES (?,?,?,?,?,?,?,?)", id, sid, owner, 'post_drawing', 'image/svg+xml', buf.length, 'drawing.svg', 'mem:' + id);
    return id;
  };
  const post = (pupil, kind, body, status, assignment, fileId, ago) => {
    const at = new Date(Date.now() - ago * 3600000).toISOString();
    const id = db.insert('INSERT INTO posts(school_id, pupil_id, class_id, assignment_id, author_id, kind, body, status, approved_by, approved_at, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)',
      sid, pupil, c1, assignment, pupil, kind, body, status, status === 'approved' ? teacher : null, status === 'approved' ? at : null, at);
    if (fileId) db.run('INSERT INTO post_files(post_id, file_id) VALUES (?,?)', id, fileId);
    return id;
  };
  const p1 = post(mia, 'drawing', 'My house and our chicken', 'approved', a1, addSvg(SVG_SUN, mia), 50);
  db.run("INSERT INTO feedback(post_id, author_id, body, sticker) VALUES (?,?,?,?)", p1, teacher, 'What a lovely chicken, Mia! Can you tell me its name next time?', '🌟');
  const p2 = post(mia, 'text', 'On Saturday I went to the Schueberfouer with my grandma. I ate Gromperekichelcher!', 'approved', a2, null, 30);
  db.run("INSERT INTO feedback(post_id, author_id, body, sticker) VALUES (?,?,?,?)", p2, teacher, 'Yum! Great sentences.', '👏');
  post(leo, 'drawing', 'This is my cat', 'pending', a1, addSvg(SVG_CAT, leo), 3);
  post(leo, 'text', 'I played football and it rained.', 'pending', a2, null, 2);
  // 1.1.0: Leo and Zoe worked together on one tablet; each has a copy in their nest. Zoe's parents
  // have not agreed to photos being shared with other families, so Leo's copy waits for the teacher to check it.
  const gk = randomToken(12);
  for (const [who, ago] of [[leo, 4], [zoe, 4]]) {
    const fid = addSvg(SVG_CAT, who);
    db.run("UPDATE files SET purpose = 'post_photo' WHERE id = ?", fid); // stands in for a photo of the two of them
    const gp = post(who, 'photo', 'Our cat Bella – we made her together', 'pending', a1, fid, ago);
    db.run('UPDATE posts SET group_key = ? WHERE id = ?', gk, gp);
  }
  const p5 = post(zoe, 'text', 'weekend', 'returned', a2, null, 20);
  db.run("INSERT INTO feedback(post_id, author_id, body) VALUES (?,?,?)", p5, teacher, 'Can you write two full sentences, Zoe?');

  db.run('INSERT INTO quizzes(school_id, class_id, author_id, title, questions, max_attempts) VALUES (?,?,?,?,?,?)', sid, c1, teacher, 'Animals and colours', JSON.stringify([
    { type: 'choice', prompt: 'Which animal says "cock-a-doodle-doo"?', options: ['🐮 Cow', '🐔 Chicken', '🐟 Fish'], answer: 1, points: 1 },
    { type: 'truefalse', prompt: 'A quail is a kind of bird.', answer: true, points: 1 },
    { type: 'short', prompt: 'What is "chicken" in Luxembourgish?', answer: ['Hong', 'Hénchen'], points: 1 },
    { type: 'order', prompt: 'Put these in order, smallest first.', options: ['🥚 Egg', '🐣 Chick', '🐔 Hen'], points: 1 },
    { type: 'match', prompt: 'Match the colour to the thing.', pairs: [['Yellow', '🌞 Sun'], ['Green', '🐸 Frog'], ['Red', '🍎 Apple']], points: 1 },
    { type: 'voice', prompt: 'Say "Moien" to your teacher!', points: 1 },
  ]), 3);

  // Spelling: an English list (Mia has already taken the test) and a Luxembourgish one.
  const monday = (() => { const d = new Date(); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.toISOString().slice(0, 10); })();
  const friday = new Date(Date.parse(monday) + 4 * 86400000).toISOString().slice(0, 10);
  const spellList = (title, lang, words) => {
    const id = db.insert('INSERT INTO spelling_lists(school_id, class_id, author_id, title, lang, week_of, test_date) VALUES (?,?,?,?,?,?,?)', sid, c1, teacher, title, lang, monday, friday);
    const wordIds = words.map(([w, sentence], i) => db.insert('INSERT INTO spelling_words(list_id, position, word, sentence) VALUES (?,?,?,?)', id, i, w, sentence));
    return { id, wordIds };
  };
  const en = spellList('Tricky words', 'en', [
    ['because', 'I stayed inside because it was raining.'], ['friend', 'My friend sits next to me.'], ['school', 'We walk to school.'], ['people', 'Lots of people came to the fair.'],
    ['could', 'Could you help me, please?'], ['would', 'I would like an apple.'], ['laugh', 'The joke made us laugh.'], ['eggs', 'The hens laid six eggs.'],
  ]);
  spellList('Lëtzebuergesch: Déieren a Wierder', 'lb', [
    ['Moien', 'Moien, wéi geet et?'], ['Äddi', 'Äddi, bis muer!'], ['Merci', 'Merci fir d’Hëllef!'], ['Hong', 'D’Hong leet en Ee.'],
    ['Kaz', 'D’Kaz schléift.'], ['Hond', 'Den Hond bellt.'], ['Schoul', 'Ech ginn an d’Schoul.'], ['Frënd', 'Mäi Frënd heescht Leo.'],
  ]);
  const typed = ['because', 'frend', 'school', 'peeple', 'could', 'would', 'laugh', 'eggs'];
  db.run("INSERT INTO spelling_attempts(list_id, pupil_id, mode, score, max, answers) VALUES (?,?,'test',6,8,?)", en.id, mia,
    JSON.stringify(en.wordIds.map((wordId, i) => ({ wordId, typed: typed[i], correct: ![1, 3].includes(i) }))));
  db.run("INSERT INTO spelling_attempts(list_id, pupil_id, mode, score, max) VALUES (?,?,'unscramble',7,8), (?,?,'listen',5,8)", en.id, mia, en.id, leo);

  // Curriculum standards on two tasks, with some marks already given.
  const link = (task, keys) => keys.forEach((k, i) => db.run('INSERT INTO assignment_standards(assignment_id, standard, position) VALUES (?,?,?)', task, k, i));
  link(a1, ['lu-pe:LB-EO-C2-1', 'lu-pe:LB-EO-C2-2', 'en-nc:COMP-KS1-4']);
  link(a2, ['en-nc:LANG-KS2-10', 'csta:1A-DA-05']);
  const mark = (pupil, task, title, key, level) => db.run('INSERT INTO standard_marks(school_id, pupil_id, assignment_id, task_title, standard, level, marked_by) VALUES (?,?,?,?,?,?,?)', sid, pupil, task, title, key, level, teacher);
  mark(mia, a1, 'Draw your favourite animal', 'lu-pe:LB-EO-C2-1', 2); mark(mia, a1, 'Draw your favourite animal', 'lu-pe:LB-EO-C2-2', 3); mark(mia, a1, 'Draw your favourite animal', 'en-nc:COMP-KS1-4', 2);
  mark(leo, a1, 'Draw your favourite animal', 'lu-pe:LB-EO-C2-1', 1); mark(leo, a1, 'Draw your favourite animal', 'en-nc:COMP-KS1-4', 2);
  mark(mia, a2, 'My weekend', 'en-nc:LANG-KS2-10', 2);

  // Progress in the bundled practice apps (summaries only; the apps fill in the rest when used).
  const prog = (pupil, appId, summary) => db.run('INSERT INTO practice_progress(pupil_id, app, state, summary) VALUES (?,?,?,?)', pupil, appId, 'null', JSON.stringify(summary));
  prog(mia, 'type', { level: 4, stars: 9, wpm: 14, accuracy: 93, trophies: 3 }); prog(leo, 'type', { level: 2, stars: 4, wpm: 8, accuracy: 85, trophies: 1 });
  const qz = db.get('SELECT id FROM quizzes WHERE school_id = ? ORDER BY id LIMIT 1', sid);
  if (qz) db.run("INSERT INTO quiz_attempts(quiz_id, pupil_id, answers, score, max) VALUES (?,?,'[]',5,6), (?,?,'[]',4,6)", qz.id, mia, qz.id, leo);
  prog(mia, 'luxembourgish', { units: 3, words: 21, feathers: 40, cards: 3 }); prog(zoe, 'luxembourgish', { units: 1, words: 7, feathers: 12, cards: 1 });

  // Times tables: the 2, 5 and 10 times tables this week; Mia has played a few games.
  const tt = db.insert('INSERT INTO times_sets(school_id, class_id, author_id, title, tables, division, max_factor, week_of, due_date) VALUES (?,?,?,?,?,?,?,?,?)',
    sid, c1, teacher, '2, 5 and 10 times tables', '[2,5,10]', 0, 10, monday, new Date(Date.parse(monday) + 11 * 86400000).toISOString().slice(0, 10));
  const ttItems = (n, wrong) => Array.from({ length: n }, (_, i) => { const tb = [2, 5, 10][i % 3], f = (i * 7) % 10 + 1; return [tb, f, 0, wrong.includes(`${tb}x${f}`) ? 0 : 1, 1400 + (i % 5) * 300]; });
  db.run("INSERT INTO times_attempts(pupil_id, set_id, game, correct, total, best_streak, rate, items) VALUES (?,?,'sprint',?,?,?,?,?)", mia, tt, 16, 18, 9, 16, JSON.stringify(ttItems(18, ['5x7', '2x8'])));
  db.run("INSERT INTO times_attempts(pupil_id, set_id, game, correct, total, best_streak, rate, items) VALUES (?,?,'nest',?,?,?,NULL,?)", mia, tt, 14, 16, 8, JSON.stringify(ttItems(16, ['5x7'])));
  db.run("INSERT INTO times_attempts(pupil_id, set_id, game, correct, total, best_streak, rate, items) VALUES (?,?,'sprint',?,?,?,?,?)", leo, tt, 9, 12, 5, 9, JSON.stringify(ttItems(12, ['5x7', '5x9', '2x7'])));

  if (video) {
    const id = randomToken(18);
    files.set(id, video);
    db.run("INSERT INTO files(id, school_id, owner_id, purpose, mime, size, name, path) VALUES (?,?,?,?,?,?,?,?)", id, sid, teacher, 'library_video', 'video/mp4', video.length, 'colours.mp4', 'mem:' + id);
    db.run("INSERT INTO videos(school_id, class_id, title, file_id, created_by, subject, questions, checked_by, checked_at) VALUES (?,?,?,?,?,?,?,?,strftime('%Y-%m-%dT%H:%M:%fZ','now'))", sid, c1, 'Colours and shapes (5 seconds)', id, teacher, 'Art', JSON.stringify(['Which colours did you see?', 'Can you find a circle in our classroom?']), teacher);
  }

  db.run('INSERT INTO announcements(school_id, class_id, author_id, title, body) VALUES (?,?,?,?,?)', sid, c1, teacher, 'Class trip on Friday', 'We are visiting the Natur Musée. Please bring a packed lunch and a raincoat.');
  db.run('INSERT INTO announcements(school_id, class_id, author_id, title, body) VALUES (?,NULL,?,?,?)', sid, admin, 'Welcome to Dyson-Nestbox', 'This is a demo school. Nothing you do here is saved.');
  const th = db.insert('INSERT INTO threads(school_id, parent_id, staff_id, pupil_id, subject) VALUES (?,?,?,?,?)', sid, parent, teacher, mia, 'Reading book');
  db.run('INSERT INTO messages(thread_id, author_id, body, created_at) VALUES (?,?,?,?)', th, parent, 'Hello Mr Teacher, Mia left her reading book at school. Could she bring it home tomorrow?', new Date(Date.now() - 20 * 3600000).toISOString());
  db.run('INSERT INTO messages(thread_id, author_id, body, created_at) VALUES (?,?,?,?)', th, teacher, 'Of course – I will put it in her bag.', new Date(Date.now() - 18 * 3600000).toISOString());

  // 1.0.0: proud eggs, a teacher's note pinned on a drawing, an off-screen task, reading aloud,
  // plan d'études 2026 marks and the school's own text on the front page.
  db.run("UPDATE posts SET starred = 1, starred_at = created_at WHERE id IN (?, ?)", p1, p2);
  const drawingId = db.get('SELECT file_id FROM post_files WHERE post_id = ?', p1).file_id;
  db.run('INSERT INTO feedback(post_id, author_id, body, target_file, pins) VALUES (?,?,?,?,?)', p1, teacher, '', drawingId,
    JSON.stringify([{ x: 0.75, y: 0.76, text: 'Your chicken has a lovely red comb!' }, { x: 0.3, y: 0.62, text: 'Try adding a door handle.' }]));
  db.insert('INSERT INTO assignments(school_id, class_id, author_id, title, instructions, off_screen, off_minutes) VALUES (?,?,?,?,?,?,?)', sid, c1, teacher, 'Find three different leaves',
    JSON.stringify({ en: 'Go outside with your group and find three different leaves. Put them side by side and take one photo.', fr: 'Sors avec ton groupe et trouve trois feuilles différentes. Pose-les côte à côte et prends une photo.', de: 'Geh mit deiner Gruppe nach draußen und finde drei verschiedene Blätter. Leg sie nebeneinander und mach ein Foto.', lb: 'Gitt mat ärem Grupp eraus a fannt dräi verschidde Blieder. Leet se niewentenee a maacht eng Foto.' }), 1, 15);
  const story = 'D’Hong Bella wunnt an engem klenge Stall. All Moien leet si en Ee. D’Kanner kommen a soen: Moien Bella! Si kréien d’Ee a soen Merci. Dann leeft d’Bella an de Gaart a sicht no Wierm.';
  const rp = db.insert('INSERT INTO reading_passages(school_id, class_id, author_id, title, body, lang) VALUES (?,?,?,?,?,?)', sid, c1, teacher, 'D’Hong Bella', story, 'lb');
  const nWords = story.split(/\s+/).length;
  const readAt = (days) => new Date(Date.now() - days * 86400000).toISOString();
  for (const [days, secs, errs] of [[42, 62, [3, 9, 17, 25]], [21, 52, [9, 25]], [5, 44, [25]]]) {
    db.run('INSERT INTO reading_attempts(passage_id, pupil_id, seconds, words, errors, wcpm, note, reviewed_by, reviewed_at, created_at) VALUES (?,?,?,?,?,?,?,?,?,?)',
      rp, mia, secs, nWords, JSON.stringify(errs), Math.round(((nWords - errs.length) / (secs / 60)) * 10) / 10, days === 5 ? 'Super gelies, Mia!' : '', teacher, readAt(days), readAt(days));
  }
  db.run('INSERT INTO reading_attempts(passage_id, pupil_id, seconds, words, created_at) VALUES (?,?,?,?,?)', rp, leo, 58, nWords, readAt(1));
  link(a1, ['lu-pe26:C2-LB-EO', 'lu-pe26:C2-AR-VI']);
  link(a2, ['lu-pe26:C2-DE-EE']);
  const ids1 = db.all('SELECT pupil_id FROM class_pupils WHERE class_id = ?', c1).map((r) => r.pupil_id);
  ids1.forEach((pid, i) => {
    mark(pid, a1, 'Draw your favourite animal', 'lu-pe26:C2-LB-EO', [2, 1, 2, 3, 0, 2][i] ?? 1);
    mark(pid, a1, 'Draw your favourite animal', 'lu-pe26:C2-AR-VI', [3, 2, 2, 2, 1, 2][i] ?? 2);
    if (i < 4) mark(pid, a2, 'My weekend', 'lu-pe26:C2-DE-EE', [2, 1, 1, 2][i]);
  });
  db.run('UPDATE schools SET front_info = ? WHERE id = ?', JSON.stringify({ enabled: true,
    title: { en: 'About this demo', fr: 'À propos de cette démo', de: 'Über diese Demo', lb: 'Iwwer dës Demo' },
    text: {
      en: 'This page shows the optional text a school can add about its own installation, for example who runs it, where it is hosted and who to contact.\n\nDocumentation: https://codeberg.org/ndovu09/dyson-nestbox',
      fr: 'Cette page montre le texte facultatif qu’une école peut ajouter sur sa propre installation : qui la gère, où elle est hébergée, qui contacter.\n\nDocumentation : https://codeberg.org/ndovu09/dyson-nestbox',
      de: 'Hier steht der freiwillige Text, den eine Schule über ihre Installation hinzufügen kann: wer sie betreibt, wo sie gehostet wird, wen man fragen kann.\n\nDokumentation: https://codeberg.org/ndovu09/dyson-nestbox',
      lb: 'Hei steet de fräiwëllegen Text, deen eng Schoul iwwer hir Installatioun derbäisetze kann: wien se bedreift, wou se gehost gëtt, wien een ufroe kann.\n\nDokumentatioun: https://codeberg.org/ndovu09/dyson-nestbox',
    } }), sid);

  // 1.20.0: a small school library – Tom runs it; Mia has two books at home (one late), Leo has read some.
  db.run('UPDATE users SET is_librarian = 1 WHERE id = ?', teacher);
  db.run("INSERT INTO lib_settings(school_id, next_barcode) VALUES (?, 1)", sid);
  const books = [
    ['9782070612758', 'Le petit prince', 'Antoine de Saint-Exupéry', 'Gallimard', '2007', 'fr', '7-8', '843', 2],
    ['9783551551672', 'Harry Potter und der Stein der Weisen', 'J. K. Rowling', 'Carlsen', '1998', 'de', '9-10', '823', 1],
    ['', 'The Tale of Peter Rabbit', 'Beatrix Potter', 'Frederick Warne', '1902', 'en', '5-6', 'POT', 3],
    ['', 'The Wind in the Willows', 'Kenneth Grahame', '', '1908', 'en', '9-10', 'GRA', 1],
    ['', 'Emil und die Detektive', 'Erich Kästner', '', '1929', 'de', '9-10', 'KÄS', 2],
    ['', 'Heidi', 'Johanna Spyri', '', '1880', 'de', '7-8', 'SPY', 1],
    ['', 'Alice’s Adventures in Wonderland', 'Lewis Carroll', '', '1865', 'en', '7-8', 'CAR', 2],
    ['', 'Max und Moritz', 'Wilhelm Busch', '', '1865', 'de', '7-8', 'BUS', 1],
  ];
  let n = 1;
  const copyOf = {};
  for (const [isbn, title, author, publisher, year, lang, age, shelf, count] of books) {
    const t = db.insert('INSERT INTO lib_titles(school_id, isbn, title, author, publisher, year, lang, age, shelfmark, source, created_by) VALUES (?,?,?,?,?,?,?,?,?,?,?)', sid, isbn, title, author, publisher, year, lang, age, shelf, 'manual', teacher);
    copyOf[title] = [];
    for (let i = 0; i < count; i++) copyOf[title].push(db.insert('INSERT INTO lib_copies(school_id, title_id, barcode, location) VALUES (?,?,?,?)', sid, t, `B${String(n++).padStart(5, '0')}`, lang === 'en' ? 'English' : lang === 'fr' ? 'Français' : 'Deutsch'));
    copyOf[title].titleId = t;
  }
  db.run('UPDATE lib_settings SET next_barcode = ? WHERE school_id = ?', n, sid);
  const day = (d) => { const x = new Date(Date.now() + d * 86400000); return x.toISOString().slice(0, 10); };
  const lend = (who, title, issued, due, returned) => {
    const c = copyOf[title][0];
    db.run('INSERT INTO lib_loans(school_id, copy_id, title_id, borrower_id, issued_by, issued_at, due_date, returned_at) VALUES (?,?,?,?,?,?,?,?)', sid, c, copyOf[title].titleId, who, teacher, day(issued) + 'T09:00:00.000Z', day(due), returned === null ? null : day(returned) + 'T09:00:00.000Z');
    if (returned === null) db.run("UPDATE lib_copies SET status = 'loaned' WHERE id = ?", c);
  };
  lend(mia, 'The Tale of Peter Rabbit', -40, -26, -27);
  lend(mia, 'Heidi', -25, -11, -12);
  lend(mia, 'Le petit prince', -10, 4, null);
  lend(mia, 'Max und Moritz', -20, -3, null);
  lend(leo, 'Alice’s Adventures in Wonderland', -30, -16, -15);
  lend(leo, 'Emil und die Detektive', -5, 9, null);
  db.run('UPDATE users SET library_card = ? WHERE id = ?', 'N482915733', mia); // 1.25.0: cards are random ("N", 8 digits, check digit)
  db.run("INSERT INTO lib_reviews(school_id, title_id, user_id, stars, body, status, decided_by, decided_at) VALUES (?,?,?,?,?,'approved',?,?)", sid, copyOf['The Tale of Peter Rabbit'].titleId, mia, 5, 'Peter is naughty but funny. I liked the picture of him in the jacket.', teacher, day(-20));
  db.run("INSERT INTO lib_reviews(school_id, title_id, user_id, stars, body, status) VALUES (?,?,?,?,?,'pending')", sid, copyOf['Alice’s Adventures in Wonderland'].titleId, leo, 4, 'Very strange and a bit long, but the tea party is the best part.');

  // 1.26.0: rooms and equipment, the school day, and some weeks of bookings so the usage map has something to show
  const P = [['1', '08:00', '08:55'], ['2', '08:55', '09:50'], ['3', '10:05', '11:00'], ['4', '11:00', '12:00'], ['5', '14:00', '15:00'], ['6', '15:00', '16:00']];
  for (const [l, a, b] of P) db.run('INSERT INTO room_periods(school_id, label, starts, ends, days) VALUES (?,?,?,?,?)', sid, l, a, b, l > '4' ? '1245' : '12345');
  const room = (kind, name, type, extra = {}) => db.insert('INSERT INTO rooms(school_id, kind, name, type, building, capacity, units, description, needs_approval, max_weeks_ahead) VALUES (?,?,?,?,?,?,?,?,?,?)',
    sid, kind, name, type, extra.building || 'Main building', extra.capacity ?? null, extra.units || 1, extra.description || '', extra.approval ? 1 : 0, extra.weeks || 0);
  const hall = room('room', 'Hall', 'Hall', { capacity: 200, approval: true, description: 'Stage, piano and 120 chairs. Ask the caretaker a day ahead if you need the chairs out.' });
  const gym = room('room', 'Sports hall', 'Sports', { building: 'Sports building', capacity: 60 });
  const ict = room('room', 'Computer room', 'Computer room', { capacity: 26, description: '24 computers and a projector.' });
  const music = room('room', 'Music room', 'Classroom', { capacity: 30 });
  const lib = room('room', 'Library', 'Classroom', { capacity: 30, weeks: 6 });
  const ipads = room('equipment', 'iPad trolley', 'Tablets', { units: 24, description: '24 iPads with Book Creator. Please plug them back in.' });
  const bots = room('equipment', 'Bee-Bots', 'Robots', { units: 12 });
  const proj = room('equipment', 'Portable projector', 'Projector', { units: 1 });
  const wd = (d) => { const w = new Date(day(d) + 'T12:00:00Z').getUTCDay(); return w === 0 ? 7 : w; };
  const book = (r, d, p, who, units = 1, title = '', status = 'confirmed') => db.run('INSERT INTO room_bookings(school_id, room_id, user_id, starts_at, ends_at, units, title, status) VALUES (?,?,?,?,?,?,?,?)',
    sid, r, who, `${day(d)}T${P[p][1]}`, `${day(d)}T${P[p][2]}`, units, title, status);
  let k = 7;
  const rnd = () => { k = (k * 9301 + 49297) % 233280; return k / 233280; };
  for (let d = -84; d <= 10; d++) {
    const w = wd(d);
    if (w > 5) continue;
    if (w <= 2) book(gym, d, 1, teacher, 1, 'PE – Quail Class 2');
    if (w === 4) book(gym, d, 4, teacher, 1, 'PE – Robin Class 3');
    if (w === 1 || w === 3) book(ict, d, 2, teacher, 1, 'Coding');
    if (rnd() < 0.5) book(ict, d, rnd() < 0.5 ? 0 : 3, support, 1, 'Reading groups');
    if (w === 5) book(hall, d, 0, admin, 1, 'Assembly');
    if (rnd() < 0.35) book(music, d, 4, teacher, 1, 'Singing');
    if (rnd() < 0.25) book(lib, d, 1, support);
    if (w === 2 || w === 3) book(ipads, d, 2, teacher, 12, 'Book Creator');
    if (w === 3 && rnd() < 0.7) book(ipads, d, 2, support, 12);
    if (rnd() < 0.4) book(bots, d, 3, teacher, 6);
    if (rnd() < 0.2) book(proj, d, Math.floor(rnd() * 6), support);
  }
  for (let d = -80; d <= 0; d += 7) {
    db.run('INSERT INTO room_demand(school_id, room_id, kind, type, starts_at, ends_at, reason) VALUES (?,?,?,?,?,?,?)', sid, ipads, 'equipment', 'Tablets', `${day(d + 2)}T10:05`, `${day(d + 2)}T11:00`, 'clash');
    db.run('INSERT INTO room_demand(school_id, room_id, kind, type, starts_at, ends_at, reason) VALUES (?,?,?,?,?,?,?)', sid, gym, 'room', 'Sports', `${day(d)}T08:55`, `${day(d)}T09:50`, 'clash');
  }
  db.run('INSERT INTO room_demand(school_id, room_id, kind, type, starts_at, ends_at, reason) VALUES (?,?,?,?,?,?,?)', sid, null, 'room', 'Computer room', `${day(-9)}T10:05`, `${day(-9)}T11:00`, 'none_free');
  const nextWed = [1, 2, 3, 4, 5, 6, 7].find((d) => wd(d) === 3);
  book(hall, nextWed, 4, support, 1, 'Class 3 play rehearsal', 'pending');

  // 1.27.0: clubs, a learning plan shared with the family, praise, a seating plan, a fault, staff training
  const club = (name, place, wd, starts, ends, places, years, leader, extra = {}) => {
    const first = day([1, 2, 3, 4, 5, 6, 7].map((n) => n - 21).find((n) => new Date(day(n) + 'T12:00:00Z').getUTCDay() === wd));
    const id = db.insert('INSERT INTO clubs(school_id, name, description, place, leader_id, leader_name, starts, ends, first_day, last_day, repeat, places, year_groups, bring, created_by) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
      sid, name, extra.description || '', place, leader, extra.leaderName || '', starts, ends, first, day(120), 'weekly', places, JSON.stringify(years), extra.bring || '', teacher);
    for (let d = first; d <= day(120); d = new Date(new Date(d + 'T12:00:00Z').getTime() + 7 * 86400000).toISOString().slice(0, 10)) db.run('INSERT OR IGNORE INTO club_sessions(club_id, day) VALUES (?,?)', id, d);
    return id;
  };
  const chess = club('Chess club', 'Library', 2, '15:30', '16:30', 12, ['2', '3'], teacher, { description: 'Learn the moves, then play a friend.' });
  const foot = club('Football', 'Sports hall', 4, '15:30', '16:30', 2, ['2', '3'], null, { leaderName: 'Coach Marc (FC Quail)', bring: 'Trainers and a water bottle', description: 'Games and skills for beginners.' });
  club('Choir', 'Music room', 5, '12:30', '13:00', 0, [], support, { description: 'Everyone welcome – no audition.' });
  for (const [c, k, st] of [[chess, mia, 'member'], [chess, leo, 'member'], [foot, zoe, 'member'], [foot, ids[3], 'member'], [foot, leo, 'waiting']]) db.run('INSERT INTO club_members(club_id, pupil_id, status, asked_by) VALUES (?,?,?,?)', c, k, st, parent);
  for (const s2 of db.all('SELECT id FROM club_sessions WHERE club_id = ? AND day < ?', chess, day(0))) {
    db.run("INSERT INTO club_register(session_id, pupil_id, mark, marked_by) VALUES (?,?,'present',?), (?,?,?,?)", s2.id, mia, teacher, s2.id, leo, s2.id % 3 ? 'present' : 'absent', teacher);
  }
  const planBody = { strengths: 'Leo loves building and explaining how things work. Kind to younger children.', needs: 'Finds it hard to start writing; gets tired copying from the board.', support: 'Ms Support, 3 × 20 minutes a week (Mon, Wed, Fri).', helps: 'Sitting near the front, a word mat, talking an idea through before writing.',
    targets: [{ id: 't1', text: 'Writes three sentences about a picture with a word mat', pupilText: 'I can write three sentences with my word mat', strategies: 'Talk first, then write; sentence starters', measure: 'Three sentences, two times a week', status: 'working' },
      { id: 't2', text: 'Copies a short sentence from a card on the desk', pupilText: 'I can copy a sentence from my card', strategies: 'Card on the desk instead of the board', measure: 'Without help, 4 of 5 times', status: 'achieved' }] };
  const plan = db.insert('INSERT INTO learning_plans(school_id, pupil_id, title, body_enc, family_can_see, pupil_can_see, review_on, created_by) VALUES (?,?,?,?,?,?,?,?)', sid, leo, 'Writing support', encryptText(secret, 'plan', JSON.stringify(planBody)), 1, 1, day(30), teacher);
  db.run("INSERT INTO plan_notes(plan_id, kind, body_enc, by_id) VALUES (?, 'review', ?, ?)", plan, encryptText(secret, 'plan', JSON.stringify({ text: 'Leo now copies from his card without help. Next: writing his own sentences.', on: day(-10) })), teacher);
  for (const [k, v, note, dd] of [[mia, 'Kindness', 'Helped a new classmate find the library', -1], [leo, 'Curiosity', 'Asked brilliant questions about magnets', -2], [zoe, 'Teamwork', '', -3], [mia, 'Effort', 'Kept going with a tricky puzzle', -8]]) {
    db.run('INSERT INTO praise(school_id, class_id, pupil_id, value, note, by_id, created_at) VALUES (?,?,?,?,?,?,?)', sid, c1, k, v, note, teacher, new Date(Date.now() + dd * 86400000).toISOString());
  }
  db.run('INSERT INTO seating_plans(class_id, name, cols, rows, seats, updated_by) VALUES (?,?,?,?,?,?)', c1, 'Tables', 6, 4, JSON.stringify({ '1-0': ids[0], '1-1': ids[1], '1-3': ids[2], '1-4': ids[3], '2-0': ids[4], '2-1': ids[5], '2-3': 0, '2-4': 0 }), teacher);
  db.run('INSERT INTO room_faults(school_id, room_id, reported_by, description, units_out) VALUES (?,?,?,?,?)', sid, ipads, support, 'Two iPads have cracked screens (numbers 7 and 12).', 2);
  db.run('INSERT INTO room_faults(school_id, room_id, reported_by, description) VALUES (?,?,?,?)', sid, music, teacher, 'The piano’s middle C sticks.');
  db.run('UPDATE users SET caretaker = 1 WHERE id = ?', support);
  const ti = (kind, title, every, roles, description) => db.insert('INSERT INTO training_items(school_id, kind, title, description, every_months, due_days, for_roles, created_by, created_at) VALUES (?,?,?,?,?,?,?,?,?)', sid, kind, title, description, every, 30, JSON.stringify(roles), admin, new Date(Date.now() - 90 * 86400000).toISOString());
  const cp = ti('policy', 'Child protection policy', 12, ['admin', 'teacher', 'support', 'specialist'], 'Read it every September.');
  const os2 = ti('policy', 'Online safety policy', 12, ['admin', 'teacher', 'support', 'specialist'], '');
  const fa = ti('course', 'First aid (paediatric)', 36, ['teacher', 'support'], 'Two-day course with the Red Cross.');
  for (const [i, u2, d2] of [[cp, teacher, -60], [cp, support, -20], [os2, teacher, -300], [fa, support, -1050], [cp, admin, -5]]) db.run("INSERT INTO training_records(item_id, user_id, done_on, how, recorded_by) VALUES (?,?,?,'read',?)", i, u2, day(d2), u2);

  const classToken = db.get('SELECT qr_token FROM classes WHERE id = ?', c1).qr_token;
  return { roles: { admin, teacher, support, parent, pupil: mia }, classToken };
}

export class DemoManager {
  constructor(app) {
    this.app = app;
    this.sessions = new Map();
    this.video = null;
    setInterval(() => this.sweep(), 60000).unref();
    this.prepareVideo().catch(() => {});
  }
  async prepareVideo() {
    if (!(await hasFfmpeg(this.app.cfg))) return;
    const out = path.join(os.tmpdir(), `nestbox-demo-${process.pid}.mp4`);
    const ok = await runFfmpeg(this.app.cfg, ['-y', '-f', 'lavfi', '-i', 'testsrc2=duration=5:size=480x270:rate=20', '-pix_fmt', 'yuv420p', '-c:v', 'libx264', '-preset', 'veryfast', '-movflags', '+faststart', out], 60000);
    if (ok) { this.video = fs.readFileSync(out); fs.unlinkSync(out); }
  }
  start(role) {
    if (this.sessions.size >= this.app.cfg.demoMaxSessions) {
      const oldest = [...this.sessions.values()].sort((a, b) => a.lastSeen - b.lastSeen)[0];
      if (oldest) this.end(oldest.id);
    }
    const db = new Db(':memory:');
    const d = { id: randomToken(24), db, files: new Map(), bytes: 0, lastSeen: Date.now(), tmpDir: fs.mkdtempSync(path.join(os.tmpdir(), 'nestbox-demo-')) };
    const s = seed(db, d.files, this.video, this.app.cfg.secret);
    d.roles = s.roles; d.classToken = s.classToken;
    d.userId = s.roles[role] ?? s.roles.teacher;
    this.sessions.set(d.id, d);
    return d;
  }
  get(id) {
    const d = this.sessions.get(id);
    if (!d) return null;
    if (Date.now() - d.lastSeen > IDLE_MS) { this.end(id); return null; }
    d.lastSeen = Date.now();
    return d;
  }
  switchRole(d, role) { if (d.roles[role]) { d.userId = d.roles[role]; d.partners = []; } }
  end(id) {
    const d = this.sessions.get(id);
    if (!d) return;
    this.sessions.delete(id);
    try { d.db.close(); } catch {}
    try { fs.rmSync(d.tmpDir, { recursive: true, force: true }); } catch {}
  }
  sweep() { for (const [id, d] of this.sessions) if (Date.now() - d.lastSeen > IDLE_MS) this.end(id); }
}
