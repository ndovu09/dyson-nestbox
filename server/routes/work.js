// Work routes: uploads, pupil posts ("eggs"), approval, feedback, assignments,
// quizzes and the safe video library.
// SPDX-License-Identifier: EUPL-1.2
import { featureOn } from '../features.js';
import { fail, readJson, readBody } from '../http.js';
import {
  requireUser, requireStaff, requireClass, accessibleClass, canSeePupil, requirePupilAccess, isStaff, staffClassIds,
  pupilClassIds, childIds, pupilName, fullName, STAFF,
} from '../perms.js';
import { notifyParentsOfPupil, queue } from '../notify.js';
import { hmac, randomToken } from '../security.js';
import { standardExists } from './standards.js';
import { consentState, postIssues, issuesOut } from '../consent.js';
import { yearbookAllowed, checkFullCopies } from './yearbook.js';

// The school's calendar day (the server runs in the school's time zone), as YYYY-MM-DD.
export const localDay = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const isDay = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v + 'T12:00:00'));
const addDaysTo = (day, n) => { const d = new Date(day + 'T12:00:00'); d.setDate(d.getDate() + n); return localDay(d); };
// Days of a repeating task (1.7.0): every day, school days (Mon–Fri), every week or every month, from start to until.
export function repeatDays(start, every, until, max = 200) {
  const out = [];
  if (!isDay(start) || !isDay(until) || until < start) return out;
  const startDate = new Date(start + 'T12:00:00');
  for (let i = 0; out.length <= max; i++) {
    let d;
    if (every === 'day' || every === 'weekday') d = addDaysTo(start, i);
    else if (every === 'week') d = addDaysTo(start, i * 7);
    else if (every === 'month') {
      const x = new Date(startDate); x.setDate(1); x.setMonth(x.getMonth() + i);
      const last = new Date(x.getFullYear(), x.getMonth() + 1, 0, 12).getDate();
      x.setDate(Math.min(startDate.getDate(), last)); d = localDay(x);
    } else return [];
    if (d > until) break;
    if (every === 'weekday') { const wd = new Date(d + 'T12:00:00').getDay(); if (wd === 0 || wd === 6) continue; }
    out.push(d);
  }
  return out;
}

const LANGS = ['en', 'fr', 'de', 'lb'];
const KINDS = ['text', 'photo', 'drawing', 'audio', 'video', 'file', 'home'];
const STICKERS = ['⭐', '🌟', '👏', '💡', '❤️', '🐣', '🏆', '🎨', '📚', '👍'];
const inList = (ids) => (ids.length ? `(${ids.map(() => '?').join(',')})` : '(NULL)');

function filesForPost(db, postId) {
  return db.all('SELECT f.id, f.mime, f.name, f.size, f.processing FROM post_files pf JOIN files f ON f.id = pf.file_id WHERE pf.post_id = ? ORDER BY pf.position', postId)
    .map((f) => ({ id: f.id, mime: f.mime, name: f.name, size: f.size, processing: !!f.processing, url: `/files/${f.id}` }));
}
export function postOut(db, p, { forParent = false, forStaff = false, school = null, viewer = null } = {}) {
  const pupil = db.get('SELECT first_name, last_name, avatar FROM users WHERE id = ?', p.pupil_id);
  // Group work (1.1.0): the other children's names are shown to staff and pupils, not to parents.
  const group = p.group_key ? db.all('SELECT u.first_name, u.last_name, u.avatar FROM posts x JOIN users u ON u.id = x.pupil_id WHERE x.group_key = ? AND x.id != ? ORDER BY x.id', p.group_key, p.id) : [];
  const author = p.author_id ? db.get('SELECT role, first_name, last_name FROM users WHERE id = ?', p.author_id) : null;
  const files = filesForPost(db, p.id);
  return {
    id: p.id, kind: p.kind, body: p.body, title: p.title || '', status: p.status, staffOnly: !!p.staff_only, createdAt: p.created_at, starred: !!p.starred,
    yearbook: forStaff ? !!p.yearbook : undefined, // 1.18.0
    pupil: { id: p.pupil_id, name: pupilName(pupil), avatar: pupil?.avatar },
    classId: p.class_id, assignmentId: p.assignment_id,
    assignment: p.assignment_id ? db.get('SELECT title FROM assignments WHERE id = ?', p.assignment_id)?.title : null,
    authorRole: author?.role, authorName: author && author.role !== 'pupil' ? fullName(author) : null,
    files,
    group: p.group_key ? (forParent ? true : group.map((g) => ({ name: pupilName(g), avatar: g.avatar }))) : null,
    // Parents' choices that stop this work being shown to families until a teacher checks it (1.2.0)
    consent: forStaff ? issuesOut(db, postIssues(db, school || db.get('SELECT * FROM schools WHERE id = ?', p.school_id), p)) : undefined,
    feedback: db.all('SELECT f.*, u.first_name, u.last_name FROM feedback f LEFT JOIN users u ON u.id = f.author_id WHERE f.post_id = ? ORDER BY f.created_at', p.id)
      .map((f) => feedbackOut(f)),
    // 1.8.0: the pupil's own "I can…" rating, the task's "I can…", and the family's hearts and comments
    reflection: p.reflection ?? null,
    classWall: !!p.class_wall,
    altText: p.alt_text || '', transcript: p.transcript || '', // 1.12.0
    ican: p.assignment_id ? JSON.parse(db.get('SELECT ican FROM assignments WHERE id = ?', p.assignment_id)?.ican || '{}') : {},
    hearts: db.get('SELECT COUNT(*) AS n FROM post_hearts WHERE post_id = ?', p.id).n,
    hearted: viewer ? !!db.get('SELECT 1 AS x FROM post_hearts WHERE post_id = ? AND user_id = ?', p.id, viewer.id) : false,
    comments: commentsFor(db, p.id, viewer, forStaff),
  };
}
/** Family comments on a child's work: staff see all; others see approved ones and their own. */
export function commentsFor(db, postId, viewer, forStaff) {
  return db.all('SELECT c.*, u.first_name, u.last_name FROM post_comments c LEFT JOIN users u ON u.id = c.author_id WHERE c.post_id = ? ORDER BY c.created_at', postId)
    .filter((c) => forStaff || c.status === 'approved' || (viewer && c.author_id === viewer.id))
    .map((c) => ({ id: c.id, body: c.body, from: fullName(c) || '–', status: c.status, at: c.created_at, mine: !!viewer && c.author_id === viewer.id }));
}
export function parsePins(json) {
  try { const v = JSON.parse(json || '[]'); return Array.isArray(v) ? v : []; } catch { return []; }
}
function feedbackOut(f) {
  return {
    id: f.id, body: f.body, sticker: f.sticker, audio: f.audio_file ? `/files/${f.audio_file}` : null, from: fullName(f), at: f.created_at, authorId: f.author_id,
    nextStep: !!f.next_step,
    // Pen marks and pinned notes drawn on one picture of the work (1.0.0)
    target: f.target_file || null, overlay: f.overlay_file ? `/files/${f.overlay_file}` : null,
    pins: parsePins(f.pins).map((p, i) => ({ n: i + 1, x: p.x, y: p.y, text: p.text || '', audio: p.audio ? `/files/${p.audio}` : null })),
  };
}
/** Every file id a feedback row uses (voice note, pen layer, pinned voice notes). */
export function feedbackFileIds(fb) {
  return [fb.audio_file, fb.overlay_file, ...parsePins(fb.pins).map((p) => p.audio)].filter(Boolean);
}

function postVisible(db, user, p) {
  if (!p || p.school_id !== user.school_id) return false;
  if (user.role === 'pupil') return p.pupil_id === user.id;
  if (user.role === 'parent') {
    if (!db.get('SELECT 1 AS ok FROM parent_links WHERE parent_id = ? AND pupil_id = ?', user.id, p.pupil_id)) return false;
    if (p.author_id === user.id) return true;
    // Approved work, and only if every family choice it depends on allows it (1.2.0).
    return p.status === 'approved' && !p.staff_only && !postIssues(db, db.get('SELECT * FROM schools WHERE id = ?', p.school_id), p).length;
  }
  return !!canSeePupil(db, user, p.pupil_id);
}
// Reading only (1.7.0): a colleague tagged on a piece of work may look at it (and its files), but
// approving, feedback, starring and deleting still need the usual access through the pupil's class.
function postReadable(db, user, p) {
  if (postVisible(db, user, p)) return true;
  return !!(p && isStaff(user) && p.school_id === user.school_id && db.get('SELECT 1 AS x FROM post_shares WHERE post_id = ? AND user_id = ?', p.id, user.id));
}
function requirePost(ctx, id) {
  const p = ctx.db.get('SELECT * FROM posts WHERE id = ?', Number(id));
  if (!postVisible(ctx.db, ctx.user, p)) fail(404, 'post_not_found');
  return p;
}

// Which files may this user download?
export function canReadFile(db, user, f) {
  if (!f || f.school_id !== user.school_id) return false;
  // Work on the class wall (1.9.0): classmates may see it while the family's choices allow it.
  if (user.role === 'pupil') {
    const wall = db.get('SELECT p.* FROM post_files pf JOIN posts p ON p.id = pf.post_id WHERE pf.file_id = ? AND p.class_wall = 1', f.id);
    if (wall && wall.pupil_id !== user.id && pupilClassIds(db, user.id).includes(wall.class_id)) {
      const school = db.get('SELECT * FROM schools WHERE id = ?', wall.school_id);
      if (wall.status === 'approved' && !wall.staff_only && consentState(db, school, wall.pupil_id).allowed.share && !postIssues(db, school, wall).length) return true;
    }
  }
  if (f.owner_id === user.id) return true;
  if (user.role === 'admin') return true;
  if (f.purpose === 'template_audio' || f.purpose === 'template_image') return isStaff(user); // shared task library
  // Phonics (1.23.0): a teacher's recording of a sound or a word – staff and pupils of the school.
  if (f.purpose === 'phonics_audio') return (isStaff(user) || user.role === 'pupil') && !!db.get('SELECT 1 AS x FROM phon_audio WHERE file_id = ?', f.id);
  // School library covers (1.20.0): a picture of a book's cover, not of anyone – everyone at the school.
  if (f.purpose === 'library_cover') return ['admin', 'teacher', 'support', 'specialist', 'pupil', 'parent'].includes(user.role);
  // Reading books (1.19.0): every member of staff; pupils when the book is published and given to one of their classes.
  if (f.purpose === 'book_image') {
    if (isStaff(user)) return true;
    if (user.role !== 'pupil') return false;
    const cls = pupilClassIds(db, user.id);
    return !!cls.length && !!db.get(`SELECT 1 AS x FROM books b JOIN book_classes bc ON bc.book_id = b.id WHERE b.status = 'published' AND bc.class_id IN (${cls.map(() => '?').join(',')})
      AND (b.cover_file = ? OR EXISTS (SELECT 1 FROM book_pages p WHERE p.book_id = b.id AND p.image_file = ?))`, ...cls, f.id, f.id);
  }
  const post = db.get('SELECT p.* FROM post_files pf JOIN posts p ON p.id = pf.post_id WHERE pf.file_id = ?', f.id);
  if (post) return postReadable(db, user, post);
  const fb = db.get('SELECT p.* FROM feedback fb JOIN posts p ON p.id = fb.post_id WHERE fb.audio_file = ? OR fb.overlay_file = ? OR fb.pins LIKE ?', f.id, f.id, `%"${f.id}"%`);
  if (fb) return postReadable(db, user, fb);
  // Vocabulary (1.11.0): teachers' recordings and pictures for everyone at the school who practises; pupils' spoken answers for their teachers.
  if (f.purpose === 'vocab_speak') { const va = db.get('SELECT pupil_id FROM vocab_attempts WHERE audio_file = ?', f.id); return !!va && isStaff(user) && !!canSeePupil(db, user, va.pupil_id); }
  if (f.purpose === 'vocab_audio' || f.purpose === 'vocab_image') {
    if (user.role === 'parent') return false;
    if (db.get('SELECT 1 AS x FROM vocab_recordings WHERE file_id = ?', f.id)) return true;
    const li = db.get('SELECT l.class_id FROM vocab_items i JOIN vocab_lists l ON l.id = i.list_id WHERE i.audio_file = ? OR i.image_file = ? OR i.sentence_audio = ?', f.id, f.id, f.id);
    if (!li) return false;
    if (li.class_id === null) return true;
    return isStaff(user) ? !!accessibleClass(db, user, li.class_id) : pupilClassIds(db, user.id).includes(li.class_id);
  }
  const ra = db.get('SELECT pupil_id FROM reading_attempts WHERE audio_file = ?', f.id);
  if (ra) return isStaff(user) && !!canSeePupil(db, user, ra.pupil_id);
  // Copies of a task in several classes, or repeats, share their files (1.7.0): any copy will do.
  const tasks = db.all('SELECT * FROM assignments WHERE audio_file = ? OR image_file = ?', f.id, f.id);
  if (tasks.length) {
    if (isStaff(user)) return tasks.some((a) => !!accessibleClass(db, user, a.class_id));
    const shown = tasks.filter((a) => !a.available_from || a.available_from <= localDay());
    if (user.role === 'pupil') { const mine = pupilClassIds(db, user.id); return shown.some((a) => mine.includes(a.class_id)); }
    if (user.role === 'parent') { const cls = childIds(db, user.id).flatMap((c) => pupilClassIds(db, c)); return shown.some((a) => cls.includes(a.class_id)); }
  }
  const v = db.get('SELECT * FROM videos WHERE file_id = ?', f.id);
  if (v) {
    if (v.class_id === null) return user.role !== 'parent';
    if (isStaff(user)) return !!accessibleClass(db, user, v.class_id);
    if (user.role === 'pupil') return pupilClassIds(db, user.id).includes(v.class_id);
    return false;
  }
  const sw = db.get('SELECT l.class_id FROM spelling_words w JOIN spelling_lists l ON l.id = w.list_id WHERE w.audio_file = ?', f.id);
  if (sw) {
    if (isStaff(user)) return !!accessibleClass(db, user, sw.class_id);
    if (user.role === 'pupil') return pupilClassIds(db, user.id).includes(sw.class_id);
    if (user.role === 'parent') return childIds(db, user.id).some((c) => pupilClassIds(db, c).includes(sw.class_id));
    return false;
  }
  const at = db.get('SELECT a.pupil_id FROM attempt_files af JOIN quiz_attempts a ON a.id = af.attempt_id WHERE af.file_id = ?', f.id);
  if (at) return isStaff(user) && !!canSeePupil(db, user, at.pupil_id);
  // Class story pictures (1.8.0): whoever can see the news item, unless a family has withdrawn a choice.
  const story = db.get('SELECT a.* FROM announcement_files af JOIN announcements a ON a.id = af.announcement_id WHERE af.file_id = ?', f.id);
  if (story) {
    const classIds = user.role === 'parent' ? childIds(db, user.id).flatMap((c) => pupilClassIds(db, c)) : user.role === 'pupil' ? pupilClassIds(db, user.id) : staffClassIds(db, user);
    if (story.class_id !== null && !classIds.includes(story.class_id)) return false;
    if (isStaff(user)) return true;
    const school = db.get('SELECT * FROM schools WHERE id = ?', story.school_id);
    return db.all('SELECT pupil_id FROM announcement_pupils WHERE announcement_id = ?', story.id)
      .every((x) => { const a = consentState(db, school, x.pupil_id).allowed; return a.photos && a.share; });
  }
  return false;
}

function linkAllowed(school, url) {
  if (!url) return true;
  let u; try { u = new URL(url); } catch { return false; }
  if (u.protocol !== 'https:') return false;
  const list = String(school.link_domains || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
  if (!list.length) return true;
  return list.some((d) => u.hostname === d || u.hostname.endsWith('.' + d));
}

const norm = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
const itemId = (cfg, quizId, q, i) => hmac(cfg.secret, `${quizId}:${q}:${i}`).slice(0, 10);

export function scoreQuiz(cfg, quiz, questions, answers) {
  let score = 0, max = 0; const results = [];
  questions.forEach((q, qi) => {
    const pts = Number(q.points) || 1;
    const a = answers?.[qi];
    let ok = null;
    switch (q.type) {
      case 'choice': ok = Number(a) === Number(q.answer); break;
      case 'truefalse': ok = (a === true || a === 'true') === !!q.answer; break;
      case 'multi': { const want = [...(q.answer || [])].map(Number).sort().join(','); ok = Array.isArray(a) && [...a].map(Number).sort().join(',') === want; break; }
      case 'short': ok = (q.answer || []).map(norm).includes(norm(a)); break;
      case 'order': ok = Array.isArray(a) && a.length === q.options.length && a.every((id, i) => id === itemId(cfg, quiz.id, qi, i)); break;
      case 'match': ok = Array.isArray(a) && a.length === q.pairs.length && a.every((id, i) => id === itemId(cfg, quiz.id, qi, i)); break;
      case 'voice': ok = null; break;
      default: ok = false;
    }
    if (ok !== null) { max += pts; if (ok) score += pts; }
    results.push(ok);
  });
  return { score, max, results };
}

function shuffle(a) { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; }

function quizForPupil(cfg, quiz) {
  const qs = JSON.parse(quiz.questions);
  return qs.map((q, qi) => {
    const base = { type: q.type, prompt: q.prompt, points: q.points || 1 };
    if (q.type === 'choice' || q.type === 'multi') return { ...base, options: q.options };
    if (q.type === 'order') return { ...base, items: shuffle(q.options.map((t, i) => ({ id: itemId(cfg, quiz.id, qi, i), text: t }))) };
    if (q.type === 'match') return { ...base, left: q.pairs.map((p) => p[0]), right: shuffle(q.pairs.map((p, i) => ({ id: itemId(cfg, quiz.id, qi, i), text: p[1] }))) };
    return base;
  });
}

function cleanQuestions(list) {
  if (!Array.isArray(list) || !list.length || list.length > 50) fail(400, 'bad_questions');
  return list.map((q) => {
    const t = q.type;
    const prompt = String(q.prompt || '').slice(0, 500);
    if (!prompt) fail(400, 'bad_questions');
    const points = Math.max(1, Math.min(10, Number(q.points) || 1));
    const opts = (x) => (Array.isArray(x) ? x.map((o) => String(o).slice(0, 200)).filter(Boolean).slice(0, 10) : []);
    switch (t) {
      case 'choice': { const o = opts(q.options); if (o.length < 2) fail(400, 'bad_questions'); return { type: t, prompt, points, options: o, answer: Math.min(o.length - 1, Math.max(0, Number(q.answer) || 0)) }; }
      case 'multi': { const o = opts(q.options); if (o.length < 2) fail(400, 'bad_questions'); return { type: t, prompt, points, options: o, answer: (q.answer || []).map(Number).filter((n) => n >= 0 && n < o.length) }; }
      case 'truefalse': return { type: t, prompt, points, answer: !!q.answer };
      case 'short': { const a = opts(q.answer); if (!a.length) fail(400, 'bad_questions'); return { type: t, prompt, points, answer: a }; }
      case 'order': { const o = opts(q.options); if (o.length < 2) fail(400, 'bad_questions'); return { type: t, prompt, points, options: o }; }
      case 'match': { const pairs = (q.pairs || []).map((p) => [String(p[0] || '').slice(0, 120), String(p[1] || '').slice(0, 120)]).filter((p) => p[0] && p[1]).slice(0, 8); if (pairs.length < 2) fail(400, 'bad_questions'); return { type: t, prompt, points, pairs }; }
      case 'voice': return { type: t, prompt, points };
      default: fail(400, 'bad_questions');
    }
  });
}

export function register(r, app) {
  const cfg = app.cfg;

  // ---- Uploads -----------------------------------------------------------------
  // The browser sends the file itself as the request body (no multipart parsing needed).
  r.post('/api/files', async (ctx) => {
    const u = requireUser(ctx);
    const purpose = String(ctx.query.purpose || '');
    const allowed = u.role === 'pupil' ? ['post_photo', 'post_drawing', 'post_audio', 'post_video', 'post_file', 'quiz_voice', 'reading_audio', 'vocab_speak']
      : u.role === 'parent' ? ['post_photo', 'post_drawing', 'post_audio', 'post_video', 'post_file']
        : u.role === 'platform' ? [] : ['post_photo', 'post_drawing', 'post_audio', 'post_video', 'post_file', 'feedback_audio', 'instruction_audio', 'instruction_image', 'library_video', 'spelling_audio', 'annotation_image', 'story_photo', 'story_video', 'vocab_audio', 'vocab_image', 'book_image', 'library_cover', 'phonics_audio'];
    if (!allowed.includes(purpose)) fail(403, 'forbidden');
    // Recordings of a child's voice only with the parents' agreement – for every child in a group (1.2.0).
    if (u.role === 'pupil' && ['post_audio', 'post_video', 'quiz_voice', 'reading_audio', 'vocab_speak'].includes(purpose)) {
      for (const id of [u.id, ...(ctx.partnerIds || [])]) if (!consentState(ctx.db, ctx.school, id).allowed.voice) fail(403, 'consent_voice');
    }
    if (!app.limiter.hit('upload:' + u.id, 60, 10 * 60000)) fail(429, 'too_many_uploads');
    const limit = (purpose.includes('video') ? cfg.maxVideoMb : cfg.maxUploadMb) * 1024 * 1024;
    const buffer = await readBody(ctx.req, limit);
    if (!buffer.length) fail(400, 'empty_file');
    // 1.18.0: a video can be trimmed and get a short title (drawn over its first seconds), and a full-quality
    // copy is kept for the yearbook when the school uses it and the family agreed (checked again when posted).
    let edit = null, keepFull = false;
    if (purpose === 'post_video') {
      const num = (v) => (Number.isFinite(Number(v)) && Number(v) >= 0 ? Math.min(Number(v), 3600) : 0);
      const start = num(ctx.query.trimStart), end = num(ctx.query.trimEnd);
      const title = String(ctx.query.title || '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, 60);
      edit = { start, end: end > start ? end : 0, title };
      keepFull = ctx.query.full === '1' && (u.role !== 'pupil' || [u.id, ...(ctx.partnerIds || [])].every((id) => yearbookAllowed(ctx.db, ctx.school, id)))
        && featureOn(ctx.school, 'yearbook');
    }
    return app.files.save(ctx, { buffer, purpose, name: ctx.query.name || '', edit, keepFull });
  });

  // ---- Captured on a phone (1.15.0) -------------------------------------------------
  // The Android and iPhone apps can take photos and recordings with no connection and upload them later. They
  // arrive as ordinary uploads that are not in a post yet; the person then chooses the child and adds them to the
  // nest on the website. Only the person who uploaded them sees them; unused ones are deleted after 7 days.
  r.get('/api/files/waiting', (ctx) => {
    const u = requireUser(ctx, ['pupil', 'parent', 'admin', 'teacher', 'support', 'specialist']);
    const rows = ctx.db.all(`SELECT id, purpose, mime, size, name, created_at FROM files f WHERE owner_id = ? AND purpose IN ('post_photo','post_audio','post_video')
      AND created_at > strftime('%Y-%m-%dT%H:%M:%fZ','now','-7 days') AND NOT EXISTS (SELECT 1 FROM post_files pf WHERE pf.file_id = f.id) AND name LIKE 'capture-%' ORDER BY created_at DESC LIMIT 100`, u.id);
    return { files: rows.map((f) => ({ id: f.id, kind: f.purpose.slice(5), mime: f.mime, size: f.size, name: f.name, createdAt: f.created_at, url: `/files/${f.id}` })) };
  });
  r.del('/api/files/:id', (ctx) => {
    const u = requireUser(ctx);
    const f = ctx.db.get('SELECT * FROM files WHERE id = ? AND owner_id = ?', String(ctx.params.id), u.id);
    if (!f || !f.purpose.startsWith('post_') || ctx.db.get('SELECT 1 AS x FROM post_files WHERE file_id = ?', f.id)) fail(404, 'not_found');
    app.files.removePaths([f.path]);
    ctx.db.run('DELETE FROM files WHERE id = ?', f.id);
    return { ok: true };
  });

  // ---- Posts -------------------------------------------------------------------
  r.post('/api/posts', async (ctx) => {
    const u = requireUser(ctx, ['pupil', 'parent', 'admin', 'teacher', 'support', 'specialist']);
    const b = await readJson(ctx.req);
    const kind = KINDS.includes(b.kind) ? b.kind : 'text';
    const body = String(b.body || '').slice(0, 5000);
    const postTitle = String(b.title || '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, 60); // 1.18.0: a video's title
    const fileIds = Array.isArray(b.fileIds) ? b.fileIds.slice(0, 10).map(String) : [];
    if (!body && !fileIds.length) fail(400, 'empty_post');
    if (u.role === 'parent' && !featureOn(ctx.school, 'family_posts')) fail(403, 'feature_off', { feature: 'family_posts' }); // 1.16.2
    for (const fid of fileIds) {
      const f = ctx.db.get('SELECT * FROM files WHERE id = ?', fid);
      if (!f || f.owner_id !== u.id || !f.purpose.startsWith('post_') || ctx.db.get('SELECT 1 AS x FROM post_files WHERE file_id = ?', fid)) fail(400, 'bad_file');
    }
    let pupilId, classId = null, status, assignmentId = null, authorKind = kind;
    if (u.role === 'pupil') pupilId = u.id;
    else if (u.role === 'parent') {
      pupilId = Number(b.pupilId);
      if (!childIds(ctx.db, u.id).includes(pupilId)) fail(404, 'pupil_not_found');
      authorKind = 'home';
    } else {
      pupilId = Number(b.pupilId);
      requirePupilAccess(ctx, pupilId);
    }
    const classes = pupilClassIds(ctx.db, pupilId);
    if (b.assignmentId) {
      const a = ctx.db.get('SELECT * FROM assignments WHERE id = ? AND school_id = ?', Number(b.assignmentId), u.school_id);
      if (!a || !classes.includes(a.class_id)) fail(404, 'assignment_not_found');
      if (!isStaff(u) && a.available_from && a.available_from > localDay()) fail(404, 'assignment_not_found');
      assignmentId = a.id; classId = a.class_id;
    } else classId = b.classId && classes.includes(Number(b.classId)) ? Number(b.classId) : classes[0] ?? null;
    const cls = classId ? ctx.db.get('SELECT * FROM classes WHERE id = ?', classId) : null;
    if (u.role === 'pupil') status = cls && !cls.approval_required ? 'approved' : 'pending';
    else if (u.role === 'parent') status = 'pending';
    else status = 'approved';
    // Parents' choices (1.2.0): nothing is added to a nest until a parent has agreed (when the school
    // asks for it); voice recordings need the voice choice of every child in the group; photos and
    // videos need the photo choice, and the "other families" choice for classmates in a group.
    const members = [pupilId, ...(u.role === 'pupil' ? ctx.partnerIds || [] : [])];
    const allowed = new Map(members.map((id) => [id, consentState(ctx.db, ctx.school, id).allowed]));
    if (members.some((id) => !allowed.get(id).account)) fail(403, 'consent_needed');
    const fileRows = fileIds.map((fid) => ctx.db.get('SELECT mime, purpose FROM files WHERE id = ?', fid));
    const hasImage = fileRows.some((f) => /^(image|video)\//.test(f.mime) && f.purpose !== 'post_drawing'); // drawing-pad pictures hold no photos
    const hasSound = fileRows.some((f) => /^(audio|video)\//.test(f.mime));
    if (hasSound && members.some((id) => !allowed.get(id).voice)) fail(403, 'consent_voice');
    const imageIssues = (owner) => (hasImage ? [
      ...(allowed.get(owner).photos ? [] : [`photos:${owner}`]),
      ...members.filter((id) => id !== owner && !allowed.get(id).share).map((id) => `share:${id}`),
    ] : []);
    let consentOk = [];
    if (imageIssues(pupilId).length) {
      if (isStaff(u)) {
        // A teacher adding a photo for a child without the photo choice must confirm the child cannot be seen.
        if (b.consentConfirmed !== true) fail(409, 'consent_check', { consent: issuesOut(ctx.db, imageIssues(pupilId)) });
        consentOk = imageIssues(pupilId);
        app.audit(ctx, 'consent_checked', pupilId);
      } else status = 'pending'; // pupils and parents: the teacher checks it first
    }
    const id = ctx.db.tx(() => {
      const pid = ctx.db.insert('INSERT INTO posts(school_id, pupil_id, class_id, assignment_id, author_id, kind, body, status, staff_only, approved_by, approved_at, consent_ok, title) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)',
        u.school_id, pupilId, classId, assignmentId, u.id, authorKind === 'home' ? 'home' : kind, body, status, isStaff(u) && !!b.staffOnly,
        status === 'approved' ? u.id : null, status === 'approved' ? new Date().toISOString() : null, JSON.stringify(consentOk), postTitle);
      fileIds.forEach((fid, i) => ctx.db.run('INSERT INTO post_files(post_id, file_id, position) VALUES (?,?,?)', pid, fid, i));
      if (u.role === 'pupil' && [0, 1, 2].includes(b.reflection)) ctx.db.run('UPDATE posts SET reflection = ? WHERE id = ?', b.reflection, pid);
      return pid;
    });
    // Working together: each classmate signed in on this tablet gets their own copy, with its own
    // copy of the files, so it stays theirs when another child leaves or is deleted.
    const together = u.role === 'pupil' ? (ctx.partnerIds || []) : [];
    if (together.length) {
      const key = randomToken(12);
      ctx.db.run('UPDATE posts SET group_key = ? WHERE id = ?', key, id);
      for (const partnerId of together) {
        const pClasses = pupilClassIds(ctx.db, partnerId);
        const pClass = classId && pClasses.includes(classId) ? classId : pClasses[0] ?? null;
        const pCls = pClass ? ctx.db.get('SELECT * FROM classes WHERE id = ?', pClass) : null;
        const pStatus = pCls && !pCls.approval_required && !imageIssues(partnerId).length ? 'approved' : 'pending';
        const copies = fileIds.map((fid) => app.files.copy(ctx, fid, ctx.db.get('SELECT purpose FROM files WHERE id = ?', fid).purpose, partnerId)).filter(Boolean);
        ctx.db.tx(() => {
          const pid = ctx.db.insert('INSERT INTO posts(school_id, pupil_id, class_id, assignment_id, author_id, kind, body, status, approved_by, approved_at, group_key, title) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',
            u.school_id, partnerId, pClass, assignmentId && pClasses.includes(classId) ? assignmentId : null, partnerId, kind, body, pStatus, null, pStatus === 'approved' ? new Date().toISOString() : null, key, postTitle);
          copies.forEach((fid, i) => ctx.db.run('INSERT INTO post_files(post_id, file_id, position) VALUES (?,?,?)', pid, fid, i));
          checkFullCopies(app, ctx.db, ctx.school, pid);
        });
        if (pStatus === 'approved') { const pu = ctx.db.get('SELECT * FROM users WHERE id = ?', partnerId); notifyParentsOfPupil(ctx.db, pu, 'work', { pupil: pu.first_name }); }
      }
    }
    checkFullCopies(app, ctx.db, ctx.school, id);
    const post = ctx.db.get('SELECT * FROM posts WHERE id = ?', id);
    if (status === 'approved' && !post.staff_only) notifyParentsOfPupil(ctx.db, ctx.db.get('SELECT * FROM users WHERE id = ?', pupilId), 'work', { pupil: ctx.db.get('SELECT first_name FROM users WHERE id = ?', pupilId).first_name });
    return { post: postOut(ctx.db, post, { forStaff: isStaff(u), school: ctx.school, viewer: u }), copies: together.length };
  });

  r.get('/api/posts', (ctx) => {
    const u = requireUser(ctx);
    const limit = Math.min(100, Number(ctx.query.limit) || 40);
    const before = ctx.query.before ? Number(ctx.query.before) : 1e15;
    let rows = [];
    if (u.role === 'pupil') {
      rows = ctx.db.all('SELECT * FROM posts WHERE pupil_id = ? AND id < ? ORDER BY id DESC LIMIT ?', u.id, before, limit);
    } else if (u.role === 'parent') {
      const kids = childIds(ctx.db, u.id);
      const pick = ctx.query.pupilId ? kids.filter((k) => k === Number(ctx.query.pupilId)) : kids;
      rows = ctx.db.all(`SELECT * FROM posts WHERE pupil_id IN ${inList(pick)} AND ((status = 'approved' AND staff_only = 0) OR author_id = ?) AND id < ? ORDER BY id DESC LIMIT ?`, ...pick, u.id, before, limit)
        .filter((p) => postVisible(ctx.db, u, p));
    } else if (isStaff(u)) {
      const status = ['pending', 'approved', 'returned'].includes(ctx.query.status) ? ctx.query.status : null;
      if (ctx.query.pupilId) {
        requirePupilAccess(ctx, ctx.query.pupilId);
        rows = ctx.db.all(`SELECT * FROM posts WHERE pupil_id = ? ${status ? 'AND status = ?' : ''} AND id < ? ORDER BY id DESC LIMIT ?`, ...[Number(ctx.query.pupilId), ...(status ? [status] : []), before, limit]);
      } else {
        const ids = ctx.query.classId ? [requireClass(ctx, ctx.query.classId).id] : staffClassIds(ctx.db, u);
        rows = ctx.db.all(`SELECT * FROM posts WHERE class_id IN ${inList(ids)} ${status ? 'AND status = ?' : ''} AND id < ? ORDER BY ${status === 'pending' ? 'id ASC' : 'id DESC'} LIMIT ?`, ...ids, ...(status ? [status] : []), before, limit);
      }
    } else fail(403, 'forbidden');
    return { posts: rows.map((p) => postOut(ctx.db, p, { forParent: u.role === 'parent', forStaff: isStaff(u), school: ctx.school, viewer: u })) };
  });

  // Group work: approving, sending back or giving feedback on one copy does the same for every
  // copy the teacher can see (each child in the group gets the same response).
  const groupOf = (ctx, p) => (p.group_key
    ? ctx.db.all('SELECT * FROM posts WHERE group_key = ? AND school_id = ? ORDER BY id', p.group_key, p.school_id).filter((x) => postVisible(ctx.db, ctx.user, x))
    : [p]);
  r.post('/api/posts/:id/approve', async (ctx) => {
    const u = requireStaff(ctx);
    const p = requirePost(ctx, ctx.params.id);
    const b = await readJson(ctx.req).catch(() => ({}));
    const group = groupOf(ctx, p);
    // Photos, videos or voices of children whose families have not agreed: the teacher must check
    // and confirm before families can see it (1.2.0). The confirmation is kept with the work.
    const issues = group.flatMap((x) => postIssues(ctx.db, ctx.school, x).map((k) => [x, k]));
    if (issues.length) {
      if (b?.consentConfirmed !== true) fail(409, 'consent_check', { consent: issuesOut(ctx.db, [...new Set(issues.map(([, k]) => k))]) });
      for (const x of group) {
        const mine = issues.filter(([y]) => y.id === x.id).map(([, k]) => k);
        if (!mine.length) continue;
        let ok = []; try { ok = JSON.parse(x.consent_ok || '[]'); } catch {}
        ctx.db.run('UPDATE posts SET consent_ok = ? WHERE id = ?', JSON.stringify([...new Set([...ok, ...mine])]), x.id);
        app.audit(ctx, 'consent_checked', x.id);
      }
    }
    for (const x of group) {
      if (x.status === 'approved') continue;
      ctx.db.run("UPDATE posts SET status = 'approved', approved_by = ?, approved_at = ? WHERE id = ?", u.id, new Date().toISOString(), x.id);
      const pupil = ctx.db.get('SELECT * FROM users WHERE id = ?', x.pupil_id);
      if (!x.staff_only) notifyParentsOfPupil(ctx.db, pupil, 'work', { pupil: pupil.first_name });
      app.audit(ctx, 'post_approved', x.id);
    }
    return { ok: true };
  });
  // Approve all (1.9.0): everything waiting in a class that needs no consent check; the rest stays for
  // the teacher to look at one by one.
  r.post('/api/posts/approve-all', async (ctx) => {
    const u = requireStaff(ctx);
    const b = await readJson(ctx.req);
    const c = requireClass(ctx, b.classId);
    let approved = 0, needCheck = 0;
    for (const p of ctx.db.all("SELECT * FROM posts WHERE class_id = ? AND status = 'pending' ORDER BY created_at", c.id)) {
      const fresh = ctx.db.get('SELECT * FROM posts WHERE id = ?', p.id);
      if (fresh.status !== 'pending') continue; // already approved as part of a group
      const group = groupOf(ctx, fresh);
      if (group.some((x) => postIssues(ctx.db, ctx.school, x).length)) { needCheck++; continue; }
      for (const x of group) {
        if (x.status === 'approved') continue;
        ctx.db.run("UPDATE posts SET status = 'approved', approved_by = ?, approved_at = ? WHERE id = ?", u.id, new Date().toISOString(), x.id);
        const pupil = ctx.db.get('SELECT * FROM users WHERE id = ?', x.pupil_id);
        if (!x.staff_only) notifyParentsOfPupil(ctx.db, pupil, 'work', { pupil: pupil.first_name });
        app.audit(ctx, 'post_approved', x.id);
        approved++;
      }
    }
    return { approved, needCheck };
  });
  r.post('/api/comments/approve-all', async (ctx) => {
    const u = requireStaff(ctx);
    const b = await readJson(ctx.req);
    const c = requireClass(ctx, b.classId);
    const res = ctx.db.run(`UPDATE post_comments SET status = 'approved', approved_by = ? WHERE status = 'pending' AND post_id IN (SELECT id FROM posts WHERE class_id = ?)`, u.id, c.id);
    return { approved: Number(res.changes) };
  });

  // ---- Class wall (1.9.0): work a teacher puts up for the class; classmates may comment ----------
  // Only work whose family allows "other families may see" can go up, and it comes down by itself
  // (is no longer shown) if that choice changes.
  const wallOk = (db, school, p) => p.status === 'approved' && !p.staff_only && consentState(db, school, p.pupil_id).allowed.share && !postIssues(db, school, p).length;
  r.post('/api/posts/:id/wall', async (ctx) => {
    requireStaff(ctx);
    const p = requirePost(ctx, ctx.params.id);
    const b = await readJson(ctx.req);
    if (b.on !== false && !wallOk(ctx.db, ctx.school, p)) fail(409, p.status !== 'approved' ? 'not_yet' : 'wall_consent');
    ctx.db.run('UPDATE posts SET class_wall = ? WHERE id = ?', b.on === false ? 0 : 1, p.id);
    return { classWall: b.on !== false };
  });
  r.get('/api/class-wall', (ctx) => {
    const u = requireUser(ctx, ['pupil', ...STAFF]);
    const classIds = u.role === 'pupil' ? pupilClassIds(ctx.db, u.id) : ctx.query.classId ? [requireClass(ctx, ctx.query.classId).id] : staffClassIds(ctx.db, u);
    const rows = ctx.db.all(`SELECT * FROM posts WHERE class_wall = 1 AND class_id IN ${inList(classIds)} ORDER BY approved_at DESC, created_at DESC LIMIT 60`, ...classIds)
      .filter((p) => wallOk(ctx.db, ctx.school, p));
    return {
      posts: rows.map((p) => {
        const o = postOut(ctx.db, p, { forStaff: isStaff(u), school: ctx.school, viewer: u });
        // Classmates see the work and kind comments – not the teacher's feedback, ratings or the family's hearts.
        if (u.role === 'pupil' && p.pupil_id !== u.id) Object.assign(o, { feedback: [], reflection: null, hearts: 0, hearted: false });
        return o;
      }),
    };
  });
  // 1.12.0: a description of a picture and the words of a recording, so the work can be followed with a
  // screen reader (from Trellis by Aleksandar Gjorgjiev: drawing descriptions and transcripts).
  // Staff who can see the pupil, and the pupil who made it, can write them.
  r.put('/api/posts/:id/describe', async (ctx) => {
    const u = requireUser(ctx);
    const p = ctx.db.get('SELECT * FROM posts WHERE id = ? AND school_id = ?', Number(ctx.params.id), u.school_id);
    if (!p || !(isStaff(u) ? canSeePupil(ctx.db, u, p.pupil_id) : u.role === 'pupil' && p.pupil_id === u.id)) fail(404, 'not_found');
    const b = await readJson(ctx.req);
    const altText = String(b.altText ?? p.alt_text).trim().slice(0, 500);
    const transcript = String(b.transcript ?? p.transcript).trim().slice(0, 4000);
    ctx.db.run('UPDATE posts SET alt_text = ?, transcript = ? WHERE id = ?', altText, transcript, p.id);
    return { altText, transcript };
  });
  r.post('/api/posts/:id/return', async (ctx) => {
    requireStaff(ctx);
    const p = requirePost(ctx, ctx.params.id);
    const b = await readJson(ctx.req);
    for (const x of groupOf(ctx, p)) {
      if (x.status === 'approved' && x.id !== p.id) continue;
      ctx.db.run("UPDATE posts SET status = 'returned' WHERE id = ?", x.id);
      if (b.note) ctx.db.run('INSERT INTO feedback(post_id, author_id, body) VALUES (?,?,?)', x.id, ctx.user.id, String(b.note).slice(0, 2000));
      app.audit(ctx, 'post_returned', x.id);
    }
    return { ok: true };
  });
  r.patch('/api/posts/:id', async (ctx) => {
    requireStaff(ctx);
    const p = requirePost(ctx, ctx.params.id);
    const b = await readJson(ctx.req);
    if (b.staffOnly !== undefined) ctx.db.run('UPDATE posts SET staff_only = ? WHERE id = ?', !!b.staffOnly, p.id);
    return { ok: true };
  });
  r.del('/api/posts/:id', (ctx) => {
    const u = requireUser(ctx);
    const p = requirePost(ctx, ctx.params.id);
    const own = p.author_id === u.id && p.status !== 'approved';
    if (!own && !isStaff(u)) fail(403, 'forbidden');
    const ids = ctx.db.all('SELECT file_id FROM post_files WHERE post_id = ?', p.id).map((x) => x.file_id)
      .concat(ctx.db.all('SELECT * FROM feedback WHERE post_id = ?', p.id).flatMap(feedbackFileIds));
    const paths = ids.map((id) => ctx.db.get('SELECT path FROM files WHERE id = ?', id)?.path).filter(Boolean);
    ctx.db.tx(() => {
      for (const id of ids) ctx.db.run('DELETE FROM files WHERE id = ?', id);
      ctx.db.run('DELETE FROM posts WHERE id = ?', p.id);
    });
    app.files.removePaths(paths);
    app.audit(ctx, 'post_deleted', p.id);
    return { ok: true };
  });

  r.post('/api/posts/:id/feedback', async (ctx) => {
    const u = requireStaff(ctx);
    const p = requirePost(ctx, ctx.params.id);
    const b = await readJson(ctx.req);
    const sticker = STICKERS.includes(b.sticker) ? b.sticker : '';
    let audio = null;
    if (b.audioFileId) {
      const f = ctx.db.get("SELECT * FROM files WHERE id = ? AND owner_id = ? AND purpose = 'feedback_audio'", String(b.audioFileId), u.id);
      if (!f) fail(400, 'bad_file');
      audio = f.id;
    }
    if (!b.body && !sticker && !audio) fail(400, 'empty_feedback');
    const next = b.nextStep && b.body ? 1 : 0; // 1.8.0: a written next step
    const id = ctx.db.insert('INSERT INTO feedback(post_id, author_id, body, sticker, audio_file, next_step) VALUES (?,?,?,?,?,?)', p.id, u.id, String(b.body || '').slice(0, 2000), sticker, audio, next);
    for (const x of groupOf(ctx, p)) {
      if (x.id === p.id) continue;
      const a2 = audio ? app.files.copy(ctx, audio, 'feedback_audio', u.id) : null;
      ctx.db.insert('INSERT INTO feedback(post_id, author_id, body, sticker, audio_file, next_step) VALUES (?,?,?,?,?,?)', x.id, u.id, String(b.body || '').slice(0, 2000), sticker, a2, next);
    }
    return { id };
  });

  // ---- "I can…" reflection and next steps (1.8.0) ---------------------------------
  r.post('/api/posts/:id/reflection', async (ctx) => {
    const u = requireUser(ctx, ['pupil']);
    const p = requirePost(ctx, ctx.params.id);
    if (p.pupil_id !== u.id) fail(403, 'forbidden');
    const b = await readJson(ctx.req);
    const v = [0, 1, 2].includes(b.value) ? b.value : null;
    ctx.db.run('UPDATE posts SET reflection = ? WHERE id = ?', v, p.id);
    return { reflection: v };
  });
  r.get('/api/pupils/:id/next-steps', (ctx) => {
    const u = requireUser(ctx);
    const pupilId = Number(ctx.params.id);
    if (u.role === 'pupil' ? pupilId !== u.id : u.role === 'parent' ? !childIds(ctx.db, u.id).includes(pupilId) : !canSeePupil(ctx.db, u, pupilId)) fail(404, 'pupil_not_found');
    const rows = ctx.db.all(`SELECT f.id, f.body, f.created_at, f.post_id, u.first_name, u.last_name, p.status, p.staff_only, p.school_id, p.pupil_id, p.author_id, p.consent_ok, p.id AS pid
      FROM feedback f JOIN posts p ON p.id = f.post_id LEFT JOIN users u ON u.id = f.author_id
      WHERE p.pupil_id = ? AND f.next_step = 1 ORDER BY f.created_at DESC LIMIT 30`, pupilId);
    const visible = rows.filter((x) => postVisible(ctx.db, u, ctx.db.get('SELECT * FROM posts WHERE id = ?', x.post_id))).slice(0, 10);
    return { nextSteps: visible.map((x) => ({ id: x.id, body: x.body, from: fullName(x), at: x.created_at, postId: x.post_id })) };
  });

  // ---- Family hearts and comments on a child's work (1.8.0) -----------------------
  // Only the child's own family can react. Hearts show as a count; comments wait for a
  // teacher before the child (and the rest of the family) can see them.
  const requireFamilyPost = (ctx) => {
    const u = requireUser(ctx, ['parent']);
    const p = requirePost(ctx, ctx.params.id);
    if (p.status !== 'approved' || p.staff_only) fail(400, 'not_yet');
    return { u, p };
  };
  // Families comment on their own child's work; pupils (1.9.0) on work on their class wall.
  const requireCommentable = (ctx) => {
    if (ctx.user?.role !== 'pupil') return requireFamilyPost(ctx);
    const u = ctx.user;
    const p = ctx.db.get('SELECT * FROM posts WHERE id = ? AND school_id = ?', Number(ctx.params.id), u.school_id);
    if (!p || !p.class_wall || !pupilClassIds(ctx.db, u.id).includes(p.class_id) || !wallOk(ctx.db, ctx.school, p)) fail(404, 'not_found');
    return { u, p };
  };
  r.post('/api/posts/:id/heart', async (ctx) => {
    const { u, p } = requireFamilyPost(ctx);
    const b = await readJson(ctx.req);
    if (b.on === false) ctx.db.run('DELETE FROM post_hearts WHERE post_id = ? AND user_id = ?', p.id, u.id);
    else ctx.db.run('INSERT OR IGNORE INTO post_hearts(post_id, user_id) VALUES (?,?)', p.id, u.id);
    return { hearts: ctx.db.get('SELECT COUNT(*) AS n FROM post_hearts WHERE post_id = ?', p.id).n, hearted: b.on !== false };
  });
  r.post('/api/posts/:id/comments', async (ctx) => {
    const { u, p } = requireCommentable(ctx);
    const b = await readJson(ctx.req);
    const body = String(b.body || '').trim().slice(0, 500);
    if (!body) fail(400, 'missing_fields');
    if (ctx.db.get("SELECT COUNT(*) AS n FROM post_comments WHERE author_id = ? AND created_at > ?", u.id, new Date(Date.now() - 3600e3).toISOString()).n >= 20) fail(429, 'rate_limited');
    const id = ctx.db.insert('INSERT INTO post_comments(post_id, author_id, body) VALUES (?,?,?)', p.id, u.id, body);
    return { comment: commentsFor(ctx.db, p.id, u, false).find((c) => c.id === id) };
  });
  r.get('/api/comments/pending', (ctx) => {
    const u = requireStaff(ctx);
    const ids = staffClassIds(ctx.db, u);
    const rows = ctx.db.all(`SELECT c.*, u.first_name, u.last_name, u.role AS author_role, p.pupil_id, p.class_id FROM post_comments c JOIN posts p ON p.id = c.post_id LEFT JOIN users u ON u.id = c.author_id
      WHERE c.status = 'pending' AND p.school_id = ? AND p.class_id IN ${inList(ids)} ORDER BY c.created_at LIMIT 200`, u.school_id, ...ids);
    if (ctx.query.count === '1') return { count: rows.length };
    return {
      comments: rows.map((c) => {
        const pupil = ctx.db.get('SELECT first_name, last_name FROM users WHERE id = ?', c.pupil_id);
        return { id: c.id, body: c.body, from: fullName(c) || '–', byPupil: c.author_role === 'pupil', at: c.created_at, postId: c.post_id, pupil: pupilName(pupil), post: postOut(ctx.db, ctx.db.get('SELECT * FROM posts WHERE id = ?', c.post_id), { forStaff: true, viewer: u }) };
      }),
    };
  });
  const requireComment = (ctx) => {
    const c = ctx.db.get('SELECT c.*, p.school_id, p.pupil_id FROM post_comments c JOIN posts p ON p.id = c.post_id WHERE c.id = ?', Number(ctx.params.id));
    if (!c || c.school_id !== ctx.user?.school_id) fail(404, 'not_found');
    return c;
  };
  r.post('/api/comments/:id/approve', (ctx) => {
    const u = requireStaff(ctx);
    const c = requireComment(ctx);
    if (!canSeePupil(ctx.db, u, c.pupil_id)) fail(404, 'not_found');
    ctx.db.run("UPDATE post_comments SET status = 'approved', approved_by = ? WHERE id = ?", u.id, c.id);
    return { ok: true };
  });
  r.del('/api/comments/:id', (ctx) => {
    const u = requireUser(ctx);
    const c = requireComment(ctx);
    if (c.author_id !== u.id && !(isStaff(u) && canSeePupil(ctx.db, u, c.pupil_id))) fail(404, 'not_found');
    ctx.db.run('DELETE FROM post_comments WHERE id = ?', c.id);
    return { ok: true };
  });

  // ---- Proud eggs: work the pupil is proudest of (1.0.0) ------------------------
  // Pupils star their own work; staff can star for the youngest pupils. Starred work comes
  // first in "Show my nest", the report notes and the book of the year.
  const MAX_STARS = 30;
  r.post('/api/posts/:id/star', async (ctx) => {
    const u = requireUser(ctx, ['pupil', 'admin', 'teacher', 'support', 'specialist']);
    const p = requirePost(ctx, ctx.params.id);
    const b = await readJson(ctx.req);
    const on = !!b.on;
    if (on && !p.starred) {
      if (p.status === 'returned') fail(400, 'not_starrable');
      const n = ctx.db.get('SELECT COUNT(*) AS n FROM posts WHERE pupil_id = ? AND starred = 1', p.pupil_id).n;
      if (n >= MAX_STARS) fail(400, 'too_many_stars', { max: MAX_STARS });
    }
    ctx.db.run('UPDATE posts SET starred = ?, starred_at = ? WHERE id = ?', on, on ? new Date().toISOString() : null, p.id);
    return { starred: on };
  });

  // "Show my nest": starred work (or, if nothing is starred yet, the newest work) as a slideshow.
  r.get('/api/showcase', (ctx) => {
    const u = requireUser(ctx, ['pupil', 'parent', 'admin', 'teacher', 'support', 'specialist']);
    let pupilId;
    if (u.role === 'pupil') pupilId = u.id;
    else if (u.role === 'parent') { pupilId = Number(ctx.query.pupilId); if (!childIds(ctx.db, u.id).includes(pupilId)) fail(404, 'pupil_not_found'); }
    else pupilId = requirePupilAccess(ctx, ctx.query.pupilId).id;
    const hide = u.role === 'parent' ? 'AND staff_only = 0' : '';
    let rows = ctx.db.all(`SELECT * FROM posts WHERE pupil_id = ? AND status = 'approved' AND starred = 1 ${hide} ORDER BY starred_at DESC LIMIT ${MAX_STARS}`, pupilId);
    const starred = rows.length > 0;
    if (!starred) rows = ctx.db.all(`SELECT * FROM posts WHERE pupil_id = ? AND status = 'approved' ${hide} ORDER BY id DESC LIMIT 12`, pupilId);
    if (u.role === 'parent') rows = rows.filter((p) => postVisible(ctx.db, u, p));
    const pupil = ctx.db.get('SELECT first_name, avatar FROM users WHERE id = ?', pupilId);
    return { pupil: { id: pupilId, firstName: pupil.first_name, avatar: pupil.avatar }, starred, posts: rows.map((p) => postOut(ctx.db, p, { forParent: u.role === 'parent', forStaff: isStaff(u), school: ctx.school, viewer: u })) };
  });

  // ---- Pen marks and pinned notes on a picture of the work (1.0.0) ---------------
  // The pen marks are a separate transparent picture laid over the pupil's picture, so the
  // pupil's own work is never changed. Pins are points (0–1 across and down) with a short
  // written note and/or a voice note.
  r.post('/api/posts/:id/annotate', async (ctx) => {
    const u = requireStaff(ctx);
    const p = requirePost(ctx, ctx.params.id);
    const b = await readJson(ctx.req);
    const target = ctx.db.get("SELECT f.* FROM post_files pf JOIN files f ON f.id = pf.file_id WHERE pf.post_id = ? AND f.id = ? AND f.mime LIKE 'image/%'", p.id, String(b.targetFileId || ''));
    if (!target) fail(400, 'bad_file');
    let overlay = null;
    if (b.overlayFileId) {
      const f = ctx.db.get("SELECT * FROM files WHERE id = ? AND owner_id = ? AND purpose = 'annotation_image'", String(b.overlayFileId), u.id);
      if (!f || ctx.db.get('SELECT 1 AS x FROM feedback WHERE overlay_file = ?', f.id)) fail(400, 'bad_file');
      overlay = f.id;
    }
    const num = (v) => Math.max(0, Math.min(1, Number(v) || 0));
    const pins = (Array.isArray(b.pins) ? b.pins : []).slice(0, 12).map((x) => {
      let audio = null;
      if (x.audioFileId) {
        const f = ctx.db.get("SELECT * FROM files WHERE id = ? AND owner_id = ? AND purpose = 'feedback_audio'", String(x.audioFileId), u.id);
        if (!f) fail(400, 'bad_file');
        audio = f.id;
      }
      return { x: Math.round(num(x.x) * 1000) / 1000, y: Math.round(num(x.y) * 1000) / 1000, text: String(x.text || '').slice(0, 300), audio };
    }).filter((x) => x.text || x.audio);
    if (!overlay && !pins.length) fail(400, 'empty_feedback');
    const id = ctx.db.insert('INSERT INTO feedback(post_id, author_id, body, target_file, overlay_file, pins) VALUES (?,?,?,?,?,?)',
      p.id, u.id, String(b.body || '').slice(0, 2000), target.id, overlay, JSON.stringify(pins));
    app.audit(ctx, 'work_marked_up', p.id);
    return { id };
  });
  r.del('/api/feedback/:id', (ctx) => {
    const u = requireStaff(ctx);
    const fb = ctx.db.get('SELECT * FROM feedback WHERE id = ?', Number(ctx.params.id));
    if (!fb) fail(404, 'not_found');
    requirePost(ctx, fb.post_id);
    if (fb.author_id !== u.id && u.role !== 'admin') fail(403, 'forbidden');
    const ids = feedbackFileIds(fb);
    const paths = ids.map((id) => ctx.db.get('SELECT path FROM files WHERE id = ?', id)?.path).filter(Boolean);
    ctx.db.tx(() => {
      ctx.db.run('DELETE FROM feedback WHERE id = ?', fb.id);
      for (const id of ids) ctx.db.run('DELETE FROM files WHERE id = ?', id);
    });
    app.files.removePaths(paths);
    return { ok: true };
  });

  // ---- Showing a piece of work to a colleague (1.7.0) ------------------------------
  // Any member of staff who can see the work can tag colleagues at the same school, even ones who
  // are not in the class, for example to share a good example. They can look, nothing more.
  const shareOut = (db, x) => ({ userId: x.user_id, name: fullName(db.get('SELECT first_name, last_name FROM users WHERE id = ?', x.user_id)) || '–',
    by: fullName(db.get('SELECT first_name, last_name FROM users WHERE id = ?', x.shared_by)) || '–', byId: x.shared_by, note: x.note, at: x.created_at });
  r.get('/api/staff-list', (ctx) => {
    const u = requireStaff(ctx);
    const rows = ctx.db.all("SELECT id, first_name, last_name, role FROM users WHERE school_id = ? AND id != ? AND status = 'active' AND role IN ('admin','teacher','support','specialist') ORDER BY first_name, last_name", u.school_id, u.id);
    return { staff: rows.map((x) => ({ id: x.id, name: fullName(x), role: x.role })) };
  });
  r.get('/api/posts/:id/shares', (ctx) => {
    requireStaff(ctx);
    const p = requirePost(ctx, ctx.params.id);
    return { shares: ctx.db.all('SELECT * FROM post_shares WHERE post_id = ? ORDER BY created_at', p.id).map((x) => shareOut(ctx.db, x)) };
  });
  r.post('/api/posts/:id/share', async (ctx) => {
    const u = requireStaff(ctx);
    const p = requirePost(ctx, ctx.params.id);
    const b = await readJson(ctx.req);
    const note = String(b.note || '').trim().slice(0, 500);
    const ids = [...new Set((Array.isArray(b.userIds) ? b.userIds : []).map(Number))].slice(0, 20);
    let added = 0;
    for (const id of ids) {
      const s2 = ctx.db.get("SELECT * FROM users WHERE id = ? AND school_id = ? AND status = 'active' AND role IN ('admin','teacher','support','specialist')", id, u.school_id);
      if (!s2 || s2.id === u.id) continue;
      if (ctx.db.get('SELECT 1 AS x FROM post_shares WHERE post_id = ? AND user_id = ?', p.id, s2.id)) continue;
      ctx.db.run('INSERT INTO post_shares(post_id, user_id, shared_by, note) VALUES (?,?,?,?)', p.id, s2.id, u.id, note);
      queue(ctx.db, u.school_id, s2.id, 'shared_work', { from: fullName(u) });
      added++;
    }
    if (!added && ids.length) fail(409, 'already_shared');
    app.audit(ctx, 'work_shared', `${p.id}:${ids.join(',')}`);
    return { added };
  });
  r.del('/api/posts/:id/share/:userId', (ctx) => {
    const u = requireStaff(ctx);
    const row = ctx.db.get('SELECT ps.* FROM post_shares ps JOIN posts p ON p.id = ps.post_id WHERE ps.post_id = ? AND ps.user_id = ? AND p.school_id = ?', Number(ctx.params.id), Number(ctx.params.userId), u.school_id);
    if (!row) fail(404, 'not_found');
    // The person who shared it, the colleague it was shared with, or an admin can remove it.
    if (![row.shared_by, row.user_id].includes(u.id) && u.role !== 'admin') fail(403, 'forbidden');
    ctx.db.run('DELETE FROM post_shares WHERE post_id = ? AND user_id = ?', row.post_id, row.user_id);
    app.audit(ctx, 'work_share_removed', `${row.post_id}:${row.user_id}`);
    return { ok: true };
  });
  r.get('/api/shared', (ctx) => {
    const u = requireStaff(ctx);
    const rows = ctx.db.all('SELECT ps.*, p.* , ps.created_at AS shared_at FROM post_shares ps JOIN posts p ON p.id = ps.post_id WHERE ps.user_id = ? AND p.school_id = ? ORDER BY ps.created_at DESC LIMIT 100', u.id, u.school_id);
    if (ctx.query.count === '1') return { count: rows.length };
    return {
      shared: rows.map((x) => ({
        post: postOut(ctx.db, x, { forStaff: true, viewer: u }), className: x.class_id ? ctx.db.get('SELECT name FROM classes WHERE id = ?', x.class_id)?.name : null,
        by: fullName(ctx.db.get('SELECT first_name, last_name FROM users WHERE id = ?', x.shared_by)) || '–', note: x.note, at: x.shared_at,
      })),
    };
  });

  // ---- Assignments -------------------------------------------------------------
  const assignmentOut = (db, a, pupilId) => ({
    id: a.id, classId: a.class_id, title: a.title, instructions: JSON.parse(a.instructions || '{}'), linkUrl: a.link_url, dueDate: a.due_date, createdAt: a.created_at,
    offScreen: !!a.off_screen, offMinutes: a.off_minutes || 0, availableFrom: a.available_from || null, seriesKey: a.series_key || null,
    audio: a.audio_file ? `/files/${a.audio_file}` : null, image: a.image_file ? `/files/${a.image_file}` : null,
    worksheet: !!(a.worksheet && a.image_file), ican: JSON.parse(a.ican || '{}'),
    className: db.get('SELECT name FROM classes WHERE id = ?', a.class_id)?.name,
    pupilIds: db.all('SELECT pupil_id FROM assignment_pupils WHERE assignment_id = ?', a.id).map((x) => x.pupil_id),
    done: pupilId ? !!db.get('SELECT 1 AS x FROM posts WHERE assignment_id = ? AND pupil_id = ?', a.id, pupilId) : undefined,
    submissions: pupilId ? undefined : db.get('SELECT COUNT(DISTINCT pupil_id) AS n FROM posts WHERE assignment_id = ?', a.id).n,
    standards: pupilId ? undefined : db.all('SELECT standard FROM assignment_standards WHERE assignment_id = ? ORDER BY position', a.id).map((x) => x.standard),
  });
  function visibleAssignments(db, classIds, pupilId) {
    // Pupils and parents see a task from its day on (repeats, scheduled tasks); staff see them all.
    const rows = pupilId
      ? db.all(`SELECT * FROM assignments WHERE class_id IN ${inList(classIds)} AND (available_from IS NULL OR available_from <= ?) ORDER BY COALESCE(available_from, due_date, substr(created_at, 1, 10)) DESC, id DESC LIMIT 200`, ...classIds, localDay())
      : db.all(`SELECT * FROM assignments WHERE class_id IN ${inList(classIds)} ORDER BY COALESCE(available_from, due_date, substr(created_at, 1, 10)) DESC, id DESC LIMIT 500`, ...classIds);
    if (!pupilId) return rows;
    return rows.filter((a) => {
      const targets = db.all('SELECT pupil_id FROM assignment_pupils WHERE assignment_id = ?', a.id).map((x) => x.pupil_id);
      return !targets.length || targets.includes(pupilId);
    });
  }
  r.get('/api/assignments', (ctx) => {
    const u = requireUser(ctx);
    if (u.role === 'pupil') return { assignments: visibleAssignments(ctx.db, pupilClassIds(ctx.db, u.id), u.id).map((a) => assignmentOut(ctx.db, a, u.id)) };
    if (u.role === 'parent') {
      const kid = Number(ctx.query.pupilId);
      if (!childIds(ctx.db, u.id).includes(kid)) fail(404, 'pupil_not_found');
      return { assignments: visibleAssignments(ctx.db, pupilClassIds(ctx.db, kid), kid).map((a) => assignmentOut(ctx.db, a, kid)) };
    }
    requireStaff(ctx);
    const ids = ctx.query.classId ? [requireClass(ctx, ctx.query.classId).id] : staffClassIds(ctx.db, u);
    return { assignments: visibleAssignments(ctx.db, ids).map((a) => assignmentOut(ctx.db, a)) };
  });
  async function saveAssignment(ctx, existing) {
    const u = requireStaff(ctx);
    const b = await readJson(ctx.req);
    const c = requireClass(ctx, b.classId ?? existing?.class_id);
    if (!b.title && !existing) fail(400, 'missing_fields');
    const instructions = {};
    for (const l of LANGS) if (b.instructions?.[l]) instructions[l] = String(b.instructions[l]).slice(0, 5000);
    if (b.linkUrl && !linkAllowed(ctx.school, b.linkUrl)) fail(400, 'link_not_allowed');
    const fileOk = (id, purpose) => {
      if (!id) return null;
      const f = ctx.db.get('SELECT * FROM files WHERE id = ? AND school_id = ? AND purpose = ?', String(id), u.school_id, purpose);
      if (!f) fail(400, 'bad_file');
      return f.id;
    };
    const due = isDay(b.dueDate) ? b.dueDate : null;
    const from = b.availableFrom === undefined ? existing?.available_from ?? null : isDay(b.availableFrom) && b.availableFrom > localDay() ? b.availableFrom : null;
    const common = [String(b.title ?? existing.title).slice(0, 200), JSON.stringify(instructions), fileOk(b.audioFileId, 'instruction_audio') ?? existing?.audio_file ?? null,
      fileOk(b.imageFileId, 'instruction_image') ?? existing?.image_file ?? null, String(b.linkUrl || ''),
      b.offScreen === undefined ? existing?.off_screen ?? 0 : !!b.offScreen,
      b.offMinutes === undefined ? existing?.off_minutes ?? 0 : Math.max(0, Math.min(120, Math.round(Number(b.offMinutes) || 0))),
      b.worksheet === undefined ? existing?.worksheet ?? 0 : b.worksheet ? 1 : 0,
      b.ican === undefined ? existing?.ican ?? '{}' : JSON.stringify(Object.fromEntries(LANGS.filter((l) => b.ican?.[l]).map((l) => [l, String(b.ican[l]).trim().slice(0, 200)])))];
    let standardKeys = null;
    if (Array.isArray(b.standards)) {
      standardKeys = [...new Set(b.standards.map(String))].slice(0, 30);
      for (const k of standardKeys) if (!standardExists(ctx.db, u.school_id, k)) fail(400, 'bad_standard');
    }
    const setStandards = (id) => {
      if (!standardKeys) return;
      ctx.db.run('DELETE FROM assignment_standards WHERE assignment_id = ?', id);
      standardKeys.forEach((k, i) => ctx.db.run('INSERT INTO assignment_standards(assignment_id, standard, position) VALUES (?,?,?)', id, k, i));
    };
    const setPupils = (id, classId) => {
      if (!Array.isArray(b.pupilIds) || classId !== c.id) return; // chosen pupils belong to the first class only
      ctx.db.run('DELETE FROM assignment_pupils WHERE assignment_id = ?', id);
      for (const pid of b.pupilIds) if (ctx.db.get('SELECT 1 AS x FROM class_pupils WHERE class_id = ? AND pupil_id = ?', classId, Number(pid))) ctx.db.run('INSERT INTO assignment_pupils(assignment_id, pupil_id) VALUES (?,?)', id, Number(pid));
    };
    if (existing) {
      ctx.db.tx(() => {
        ctx.db.run('UPDATE assignments SET class_id = ?, title = ?, instructions = ?, audio_file = ?, image_file = ?, link_url = ?, off_screen = ?, off_minutes = ?, worksheet = ?, ican = ?, due_date = ?, available_from = ? WHERE id = ?',
          c.id, ...common, due, from, existing.id);
        setStandards(existing.id); setPupils(existing.id, c.id);
      });
      return { assignment: assignmentOut(ctx.db, ctx.db.get('SELECT * FROM assignments WHERE id = ?', existing.id)), created: 1 };
    }
    // New (1.7.0): the same task in several of the teacher's classes, and/or repeated until an end date.
    const classIds = [c.id];
    for (const id of Array.isArray(b.alsoClassIds) ? b.alsoClassIds : []) {
      const extra = accessibleClass(ctx.db, u, Number(id));
      if (extra && !classIds.includes(extra.id)) classIds.push(extra.id);
    }
    let days = [from];
    if (b.repeat && b.repeat.every) {
      const start = isDay(b.repeat.start) ? b.repeat.start : from || localDay();
      days = repeatDays(start, String(b.repeat.every), b.repeat.until, 200);
      if (!days.length) fail(400, 'bad_repeat');
    }
    if (days.length * classIds.length > 200) fail(400, 'too_many_repeats');
    // A due date moves with each repeat, keeping the same gap after the day it appears.
    const gap = b.repeat && due && days[0] ? Math.round((Date.parse(due + 'T12:00:00') - Date.parse(days[0] + 'T12:00:00')) / 86400000) : null;
    const series = days.length * classIds.length > 1 ? randomToken(12) : null;
    const today = localDay();
    const ids = [];
    ctx.db.tx(() => {
      for (const classId of classIds) for (const day of days) {
        const dueFor = gap !== null && gap >= 0 ? addDaysTo(day, gap) : b.repeat && day ? day : due;
        const id = ctx.db.insert('INSERT INTO assignments(class_id, title, instructions, audio_file, image_file, link_url, off_screen, off_minutes, worksheet, ican, due_date, available_from, series_key, school_id, author_id) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
          classId, ...common, dueFor, day && day > today ? day : null, series, u.school_id, u.id);
        setStandards(id); setPupils(id, classId);
        ids.push(id);
      }
    });
    if (ids.length > 1) app.audit(ctx, 'tasks_created', `${ids.length} in ${classIds.length} class(es)`);
    return { assignment: assignmentOut(ctx.db, ctx.db.get('SELECT * FROM assignments WHERE id = ?', ids[0])), created: ids.length };
  }
  r.post('/api/assignments', (ctx) => saveAssignment(ctx, null));
  r.put('/api/assignments/:id', (ctx) => {
    requireStaff(ctx);
    const a = ctx.db.get('SELECT * FROM assignments WHERE id = ? AND school_id = ?', Number(ctx.params.id), ctx.user.school_id);
    if (!a || !accessibleClass(ctx.db, ctx.user, a.class_id)) fail(404, 'not_found');
    return saveAssignment(ctx, a);
  });
  r.del('/api/assignments/:id', (ctx) => {
    requireStaff(ctx);
    const a = ctx.db.get('SELECT * FROM assignments WHERE id = ? AND school_id = ?', Number(ctx.params.id), ctx.user.school_id);
    if (!a || !accessibleClass(ctx.db, ctx.user, a.class_id)) fail(404, 'not_found');
    if (ctx.query.series === 'later' && a.series_key) {
      // This copy and every later one of the same series, in the classes this person can manage.
      const rows = ctx.db.all("SELECT id, class_id FROM assignments WHERE series_key = ? AND school_id = ? AND COALESCE(available_from, '') >= ?", a.series_key, a.school_id, a.available_from || '');
      const ids = rows.filter((x) => accessibleClass(ctx.db, ctx.user, x.class_id)).map((x) => x.id);
      ctx.db.tx(() => { for (const id of ids) ctx.db.run('DELETE FROM assignments WHERE id = ?', id); });
      return { ok: true, deleted: ids.length };
    }
    ctx.db.run('DELETE FROM assignments WHERE id = ?', a.id);
    return { ok: true, deleted: 1 };
  });

  // ---- Quizzes -----------------------------------------------------------------
  r.get('/api/quizzes', (ctx) => {
    const u = requireUser(ctx, ['pupil', 'admin', 'teacher', 'support', 'specialist']);
    const ids = u.role === 'pupil' ? pupilClassIds(ctx.db, u.id) : ctx.query.classId ? [requireClass(ctx, ctx.query.classId).id] : staffClassIds(ctx.db, u);
    const rows = ctx.db.all(`SELECT * FROM quizzes WHERE class_id IN ${inList(ids)} ORDER BY id DESC`, ...ids);
    return {
      quizzes: rows.map((q) => {
        const base = { id: q.id, classId: q.class_id, title: q.title, maxAttempts: q.max_attempts, questions: JSON.parse(q.questions).length, createdAt: q.created_at };
        if (u.role === 'pupil') {
          const att = ctx.db.all('SELECT score, max FROM quiz_attempts WHERE quiz_id = ? AND pupil_id = ? ORDER BY id', q.id, u.id);
          return { ...base, attempts: att.length, best: att.length ? Math.max(...att.map((a) => a.score)) : null, max: att[0]?.max ?? null };
        }
        return { ...base, attempts: ctx.db.get('SELECT COUNT(*) AS n FROM quiz_attempts WHERE quiz_id = ?', q.id).n };
      }),
    };
  });
  r.get('/api/quizzes/:id', (ctx) => {
    const u = requireUser(ctx, ['pupil', 'admin', 'teacher', 'support', 'specialist']);
    const q = ctx.db.get('SELECT * FROM quizzes WHERE id = ? AND school_id = ?', Number(ctx.params.id), u.school_id);
    if (!q) fail(404, 'not_found');
    if (u.role === 'pupil') {
      if (!pupilClassIds(ctx.db, u.id).includes(q.class_id)) fail(404, 'not_found');
      const used = ctx.db.get('SELECT COUNT(*) AS n FROM quiz_attempts WHERE quiz_id = ? AND pupil_id = ?', q.id, u.id).n;
      return { quiz: { id: q.id, title: q.title, questions: quizForPupil(cfg, q), attemptsLeft: Math.max(0, q.max_attempts - used) } };
    }
    if (!accessibleClass(ctx.db, u, q.class_id)) fail(404, 'not_found');
    return { quiz: { id: q.id, classId: q.class_id, title: q.title, maxAttempts: q.max_attempts, questions: JSON.parse(q.questions) } };
  });
  async function saveQuiz(ctx, existing) {
    const u = requireStaff(ctx);
    const b = await readJson(ctx.req);
    const c = requireClass(ctx, b.classId ?? existing?.class_id);
    const qs = cleanQuestions(b.questions);
    const title = String(b.title || existing?.title || '').slice(0, 200);
    if (!title) fail(400, 'missing_fields');
    const maxAttempts = Math.max(1, Math.min(10, Number(b.maxAttempts) || 3));
    if (existing) {
      ctx.db.run('UPDATE quizzes SET class_id = ?, title = ?, questions = ?, max_attempts = ? WHERE id = ?', c.id, title, JSON.stringify(qs), maxAttempts, existing.id);
      return { id: existing.id };
    }
    return { id: ctx.db.insert('INSERT INTO quizzes(school_id, class_id, author_id, title, questions, max_attempts) VALUES (?,?,?,?,?,?)', u.school_id, c.id, u.id, title, JSON.stringify(qs), maxAttempts) };
  }
  r.post('/api/quizzes', (ctx) => saveQuiz(ctx, null));
  r.put('/api/quizzes/:id', (ctx) => {
    requireStaff(ctx);
    const q = ctx.db.get('SELECT * FROM quizzes WHERE id = ? AND school_id = ?', Number(ctx.params.id), ctx.user.school_id);
    if (!q || !accessibleClass(ctx.db, ctx.user, q.class_id)) fail(404, 'not_found');
    return saveQuiz(ctx, q);
  });
  r.del('/api/quizzes/:id', (ctx) => {
    requireStaff(ctx);
    const q = ctx.db.get('SELECT * FROM quizzes WHERE id = ? AND school_id = ?', Number(ctx.params.id), ctx.user.school_id);
    if (!q || !accessibleClass(ctx.db, ctx.user, q.class_id)) fail(404, 'not_found');
    const paths = ctx.db.all('SELECT f.path FROM attempt_files af JOIN quiz_attempts a ON a.id = af.attempt_id JOIN files f ON f.id = af.file_id WHERE a.quiz_id = ?', q.id).map((x) => x.path);
    ctx.db.run('DELETE FROM files WHERE id IN (SELECT af.file_id FROM attempt_files af JOIN quiz_attempts a ON a.id = af.attempt_id WHERE a.quiz_id = ?)', q.id);
    ctx.db.run('DELETE FROM quizzes WHERE id = ?', q.id);
    app.files.removePaths(paths);
    return { ok: true };
  });
  r.post('/api/quizzes/:id/attempt', async (ctx) => {
    const u = requireUser(ctx, ['pupil']);
    const q = ctx.db.get('SELECT * FROM quizzes WHERE id = ? AND school_id = ?', Number(ctx.params.id), u.school_id);
    if (!q || !pupilClassIds(ctx.db, u.id).includes(q.class_id)) fail(404, 'not_found');
    const used = ctx.db.get('SELECT COUNT(*) AS n FROM quiz_attempts WHERE quiz_id = ? AND pupil_id = ?', q.id, u.id).n;
    if (used >= q.max_attempts) fail(400, 'no_attempts_left');
    const b = await readJson(ctx.req);
    const qs = JSON.parse(q.questions);
    const { score, max, results } = scoreQuiz(cfg, q, qs, b.answers);
    const aid = ctx.db.insert('INSERT INTO quiz_attempts(quiz_id, pupil_id, answers, score, max) VALUES (?,?,?,?,?)', q.id, u.id, JSON.stringify(b.answers ?? []).slice(0, 20000), score, max);
    for (const [qi, fid] of Object.entries(b.voiceFiles || {})) {
      const f = ctx.db.get("SELECT * FROM files WHERE id = ? AND owner_id = ? AND purpose = 'quiz_voice'", String(fid), u.id);
      if (f && qs[Number(qi)]?.type === 'voice') ctx.db.run('INSERT OR IGNORE INTO attempt_files(attempt_id, file_id, question) VALUES (?,?,?)', aid, f.id, Number(qi));
    }
    return { score, max, results, attemptsLeft: Math.max(0, q.max_attempts - used - 1) };
  });
  r.get('/api/quizzes/:id/results', (ctx) => {
    requireStaff(ctx);
    const q = ctx.db.get('SELECT * FROM quizzes WHERE id = ? AND school_id = ?', Number(ctx.params.id), ctx.user.school_id);
    if (!q || !accessibleClass(ctx.db, ctx.user, q.class_id)) fail(404, 'not_found');
    const rows = ctx.db.all('SELECT a.*, u.first_name, u.last_name, u.avatar, u.is_sample FROM quiz_attempts a JOIN users u ON u.id = a.pupil_id WHERE a.quiz_id = ? ORDER BY u.is_sample, u.first_name, a.id', q.id);
    return {
      title: q.title,
      attempts: rows.map((a) => ({
        id: a.id, pupil: pupilName(a), avatar: a.avatar, score: a.score, max: a.max, at: a.created_at, sample: !!a.is_sample, // 1.18.0: shown greyed, never counted
        voice: ctx.db.all('SELECT file_id, question FROM attempt_files WHERE attempt_id = ?', a.id).map((v) => ({ question: v.question, url: `/files/${v.file_id}` })),
      })),
    };
  });

  // ---- Safe video library ------------------------------------------------------
  r.get('/api/videos', (ctx) => {
    const u = requireUser(ctx, ['pupil', 'admin', 'teacher', 'support', 'specialist']);
    const ids = u.role === 'pupil' ? pupilClassIds(ctx.db, u.id) : staffClassIds(ctx.db, u);
    const rows = ctx.db.all(`SELECT v.*, f.processing, f.mime FROM videos v JOIN files f ON f.id = v.file_id WHERE v.school_id = ? AND (v.class_id IS NULL OR v.class_id IN ${inList(ids)}) ORDER BY v.id DESC`, u.school_id, ...ids);
    return { videos: rows.map((v) => ({ id: v.id, title: v.title, classId: v.class_id, url: `/files/${v.file_id}`, processing: !!v.processing, mime: v.mime, createdAt: v.created_at })) };
  });
  r.post('/api/videos', async (ctx) => {
    const u = requireStaff(ctx);
    const b = await readJson(ctx.req);
    const f = ctx.db.get("SELECT * FROM files WHERE id = ? AND owner_id = ? AND purpose = 'library_video'", String(b.fileId || ''), u.id);
    if (!f || !b.title) fail(400, 'missing_fields');
    let classId = null;
    if (b.classId) classId = requireClass(ctx, b.classId).id;
    else if (u.role !== 'admin') fail(403, 'school_wide_admin_only');
    const id = ctx.db.insert('INSERT INTO videos(school_id, class_id, title, file_id, created_by) VALUES (?,?,?,?,?)', u.school_id, classId, String(b.title).slice(0, 200), f.id, u.id);
    return { id };
  });
  r.del('/api/videos/:id', (ctx) => {
    const u = requireStaff(ctx);
    const v = ctx.db.get('SELECT * FROM videos WHERE id = ? AND school_id = ?', Number(ctx.params.id), u.school_id);
    if (!v || (v.class_id ? !accessibleClass(ctx.db, u, v.class_id) : u.role !== 'admin')) fail(404, 'not_found');
    const f = ctx.db.get('SELECT path FROM files WHERE id = ?', v.file_id);
    ctx.db.run('DELETE FROM files WHERE id = ?', v.file_id);
    app.files.removePaths([f?.path]);
    return { ok: true };
  });

  // ---- Pupil home screen -------------------------------------------------------
  r.get('/api/pupil/home', (ctx) => {
    const u = requireUser(ctx, ['pupil']);
    const classIds = pupilClassIds(ctx.db, u.id);
    const assignments = visibleAssignments(ctx.db, classIds, u.id).map((a) => assignmentOut(ctx.db, a, u.id));
    return {
      me: { firstName: u.first_name, avatar: u.avatar, lang: u.lang },
      classes: ctx.db.all(`SELECT id, name FROM classes WHERE id IN ${inList(classIds)}`, ...classIds),
      assignments,
      todo: assignments.filter((a) => !a.done).length,
      quizzes: ctx.db.get(`SELECT COUNT(*) AS n FROM quizzes WHERE class_id IN ${inList(classIds)}`, ...classIds).n,
      videos: ctx.db.get(`SELECT COUNT(*) AS n FROM videos WHERE school_id = ? AND (class_id IS NULL OR class_id IN ${inList(classIds)})`, u.school_id, ...classIds).n,
      newFeedback: ctx.db.get("SELECT COUNT(*) AS n FROM feedback f JOIN posts p ON p.id = f.post_id WHERE p.pupil_id = ? AND f.created_at > strftime('%Y-%m-%dT%H:%M:%fZ','now','-7 days')", u.id).n,
      stickers: ['⭐', '🌟', '👏', '💡', '❤️', '🐣', '🏆', '🎨', '📚', '👍'],
    };
  });
  r.get('/api/stickers', () => ({ stickers: STICKERS }));
}
