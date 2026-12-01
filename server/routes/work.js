// Work routes: uploads, pupil posts ("eggs"), approval, feedback, assignments,
// quizzes and the safe video library.
// SPDX-License-Identifier: EUPL-1.2
import { fail, readJson, readBody } from '../http.js';
import {
  requireUser, requireStaff, requireClass, accessibleClass, canSeePupil, requirePupilAccess, isStaff, staffClassIds,
  pupilClassIds, childIds, pupilName, fullName,
} from '../perms.js';
import { notifyParentsOfPupil } from '../notify.js';
import { hmac } from '../security.js';
import { standardExists } from './standards.js';

const LANGS = ['en', 'fr', 'de', 'lb'];
const KINDS = ['text', 'photo', 'drawing', 'audio', 'video', 'file', 'home'];
const STICKERS = ['⭐', '🌟', '👏', '💡', '❤️', '🐣', '🏆', '🎨', '📚', '👍'];
const inList = (ids) => (ids.length ? `(${ids.map(() => '?').join(',')})` : '(NULL)');

function filesForPost(db, postId) {
  return db.all('SELECT f.id, f.mime, f.name, f.size, f.processing FROM post_files pf JOIN files f ON f.id = pf.file_id WHERE pf.post_id = ? ORDER BY pf.position', postId)
    .map((f) => ({ id: f.id, mime: f.mime, name: f.name, size: f.size, processing: !!f.processing, url: `/files/${f.id}` }));
}
export function postOut(db, p, { forParent = false } = {}) {
  const pupil = db.get('SELECT first_name, last_name, avatar FROM users WHERE id = ?', p.pupil_id);
  const author = p.author_id ? db.get('SELECT role, first_name, last_name FROM users WHERE id = ?', p.author_id) : null;
  return {
    id: p.id, kind: p.kind, body: p.body, status: p.status, staffOnly: !!p.staff_only, createdAt: p.created_at,
    pupil: { id: p.pupil_id, name: pupilName(pupil), avatar: pupil?.avatar },
    classId: p.class_id, assignmentId: p.assignment_id,
    assignment: p.assignment_id ? db.get('SELECT title FROM assignments WHERE id = ?', p.assignment_id)?.title : null,
    authorRole: author?.role, authorName: author && author.role !== 'pupil' ? fullName(author) : null,
    files: filesForPost(db, p.id),
    feedback: db.all('SELECT f.*, u.first_name, u.last_name FROM feedback f LEFT JOIN users u ON u.id = f.author_id WHERE f.post_id = ? ORDER BY f.created_at', p.id)
      .map((f) => ({ id: f.id, body: f.body, sticker: f.sticker, audio: f.audio_file ? `/files/${f.audio_file}` : null, from: fullName(f), at: f.created_at })),
  };
}

function postVisible(db, user, p) {
  if (!p || p.school_id !== user.school_id) return false;
  if (user.role === 'pupil') return p.pupil_id === user.id;
  if (user.role === 'parent') {
    if (!db.get('SELECT 1 AS ok FROM parent_links WHERE parent_id = ? AND pupil_id = ?', user.id, p.pupil_id)) return false;
    return (p.status === 'approved' && !p.staff_only) || p.author_id === user.id;
  }
  return !!canSeePupil(db, user, p.pupil_id);
}
function requirePost(ctx, id) {
  const p = ctx.db.get('SELECT * FROM posts WHERE id = ?', Number(id));
  if (!postVisible(ctx.db, ctx.user, p)) fail(404, 'post_not_found');
  return p;
}

// Which files may this user download?
export function canReadFile(db, user, f) {
  if (!f || f.school_id !== user.school_id) return false;
  if (f.owner_id === user.id) return true;
  if (user.role === 'admin') return true;
  if (f.purpose === 'template_audio' || f.purpose === 'template_image') return isStaff(user); // shared task library
  const post = db.get('SELECT p.* FROM post_files pf JOIN posts p ON p.id = pf.post_id WHERE pf.file_id = ?', f.id);
  if (post) return postVisible(db, user, post);
  const fb = db.get('SELECT p.* FROM feedback fb JOIN posts p ON p.id = fb.post_id WHERE fb.audio_file = ?', f.id);
  if (fb) return postVisible(db, user, fb);
  const a = db.get('SELECT * FROM assignments WHERE audio_file = ? OR image_file = ?', f.id, f.id);
  if (a) {
    if (isStaff(user)) return !!accessibleClass(db, user, a.class_id);
    if (user.role === 'pupil') return pupilClassIds(db, user.id).includes(a.class_id);
    if (user.role === 'parent') return childIds(db, user.id).some((c) => pupilClassIds(db, c).includes(a.class_id));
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
    const allowed = u.role === 'pupil' ? ['post_photo', 'post_drawing', 'post_audio', 'post_video', 'post_file', 'quiz_voice']
      : u.role === 'parent' ? ['post_photo', 'post_drawing', 'post_audio', 'post_video', 'post_file']
        : u.role === 'platform' ? [] : ['post_photo', 'post_drawing', 'post_audio', 'post_video', 'post_file', 'feedback_audio', 'instruction_audio', 'instruction_image', 'library_video', 'spelling_audio'];
    if (!allowed.includes(purpose)) fail(403, 'forbidden');
    if (!app.limiter.hit('upload:' + u.id, 60, 10 * 60000)) fail(429, 'too_many_uploads');
    const limit = (purpose.includes('video') ? cfg.maxVideoMb : cfg.maxUploadMb) * 1024 * 1024;
    const buffer = await readBody(ctx.req, limit);
    if (!buffer.length) fail(400, 'empty_file');
    return app.files.save(ctx, { buffer, purpose, name: ctx.query.name || '' });
  });

  // ---- Posts -------------------------------------------------------------------
  r.post('/api/posts', async (ctx) => {
    const u = requireUser(ctx, ['pupil', 'parent', 'admin', 'teacher', 'support', 'specialist']);
    const b = await readJson(ctx.req);
    const kind = KINDS.includes(b.kind) ? b.kind : 'text';
    const body = String(b.body || '').slice(0, 5000);
    const fileIds = Array.isArray(b.fileIds) ? b.fileIds.slice(0, 10).map(String) : [];
    if (!body && !fileIds.length) fail(400, 'empty_post');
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
      assignmentId = a.id; classId = a.class_id;
    } else classId = b.classId && classes.includes(Number(b.classId)) ? Number(b.classId) : classes[0] ?? null;
    const cls = classId ? ctx.db.get('SELECT * FROM classes WHERE id = ?', classId) : null;
    if (u.role === 'pupil') status = cls && !cls.approval_required ? 'approved' : 'pending';
    else if (u.role === 'parent') status = 'pending';
    else status = 'approved';
    const id = ctx.db.tx(() => {
      const pid = ctx.db.insert('INSERT INTO posts(school_id, pupil_id, class_id, assignment_id, author_id, kind, body, status, staff_only, approved_by, approved_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)',
        u.school_id, pupilId, classId, assignmentId, u.id, authorKind === 'home' ? 'home' : kind, body, status, isStaff(u) && !!b.staffOnly,
        status === 'approved' ? u.id : null, status === 'approved' ? new Date().toISOString() : null);
      fileIds.forEach((fid, i) => ctx.db.run('INSERT INTO post_files(post_id, file_id, position) VALUES (?,?,?)', pid, fid, i));
      return pid;
    });
    const post = ctx.db.get('SELECT * FROM posts WHERE id = ?', id);
    if (status === 'approved' && !post.staff_only) notifyParentsOfPupil(ctx.db, ctx.db.get('SELECT * FROM users WHERE id = ?', pupilId), 'work', { pupil: ctx.db.get('SELECT first_name FROM users WHERE id = ?', pupilId).first_name });
    return { post: postOut(ctx.db, post) };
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
      rows = ctx.db.all(`SELECT * FROM posts WHERE pupil_id IN ${inList(pick)} AND ((status = 'approved' AND staff_only = 0) OR author_id = ?) AND id < ? ORDER BY id DESC LIMIT ?`, ...pick, u.id, before, limit);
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
    return { posts: rows.map((p) => postOut(ctx.db, p, { forParent: u.role === 'parent' })) };
  });

  r.post('/api/posts/:id/approve', (ctx) => {
    const u = requireStaff(ctx);
    const p = requirePost(ctx, ctx.params.id);
    if (p.status === 'approved') return { ok: true };
    ctx.db.run("UPDATE posts SET status = 'approved', approved_by = ?, approved_at = ? WHERE id = ?", u.id, new Date().toISOString(), p.id);
    const pupil = ctx.db.get('SELECT * FROM users WHERE id = ?', p.pupil_id);
    if (!p.staff_only) notifyParentsOfPupil(ctx.db, pupil, 'work', { pupil: pupil.first_name });
    app.audit(ctx, 'post_approved', p.id);
    return { ok: true };
  });
  r.post('/api/posts/:id/return', async (ctx) => {
    requireStaff(ctx);
    const p = requirePost(ctx, ctx.params.id);
    const b = await readJson(ctx.req);
    ctx.db.run("UPDATE posts SET status = 'returned' WHERE id = ?", p.id);
    if (b.note) ctx.db.run('INSERT INTO feedback(post_id, author_id, body) VALUES (?,?,?)', p.id, ctx.user.id, String(b.note).slice(0, 2000));
    app.audit(ctx, 'post_returned', p.id);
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
    const paths = ctx.db.all('SELECT f.path FROM post_files pf JOIN files f ON f.id = pf.file_id WHERE pf.post_id = ?', p.id).map((x) => x.path)
      .concat(ctx.db.all('SELECT f.path FROM feedback fb JOIN files f ON f.id = fb.audio_file WHERE fb.post_id = ?', p.id).map((x) => x.path));
    ctx.db.tx(() => {
      ctx.db.run('DELETE FROM files WHERE id IN (SELECT file_id FROM post_files WHERE post_id = ?) OR id IN (SELECT audio_file FROM feedback WHERE post_id = ?)', p.id, p.id);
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
    const id = ctx.db.insert('INSERT INTO feedback(post_id, author_id, body, sticker, audio_file) VALUES (?,?,?,?,?)', p.id, u.id, String(b.body || '').slice(0, 2000), sticker, audio);
    return { id };
  });

  // ---- Assignments -------------------------------------------------------------
  const assignmentOut = (db, a, pupilId) => ({
    id: a.id, classId: a.class_id, title: a.title, instructions: JSON.parse(a.instructions || '{}'), linkUrl: a.link_url, dueDate: a.due_date, createdAt: a.created_at,
    audio: a.audio_file ? `/files/${a.audio_file}` : null, image: a.image_file ? `/files/${a.image_file}` : null,
    className: db.get('SELECT name FROM classes WHERE id = ?', a.class_id)?.name,
    pupilIds: db.all('SELECT pupil_id FROM assignment_pupils WHERE assignment_id = ?', a.id).map((x) => x.pupil_id),
    done: pupilId ? !!db.get('SELECT 1 AS x FROM posts WHERE assignment_id = ? AND pupil_id = ?', a.id, pupilId) : undefined,
    submissions: pupilId ? undefined : db.get('SELECT COUNT(DISTINCT pupil_id) AS n FROM posts WHERE assignment_id = ?', a.id).n,
    standards: pupilId ? undefined : db.all('SELECT standard FROM assignment_standards WHERE assignment_id = ? ORDER BY position', a.id).map((x) => x.standard),
  });
  function visibleAssignments(db, classIds, pupilId) {
    const rows = db.all(`SELECT * FROM assignments WHERE class_id IN ${inList(classIds)} ORDER BY COALESCE(due_date, created_at) DESC LIMIT 200`, ...classIds);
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
    const vals = [c.id, String(b.title ?? existing.title).slice(0, 200), JSON.stringify(instructions), fileOk(b.audioFileId, 'instruction_audio') ?? existing?.audio_file ?? null,
      fileOk(b.imageFileId, 'instruction_image') ?? existing?.image_file ?? null, String(b.linkUrl || ''), b.dueDate && /^\d{4}-\d{2}-\d{2}$/.test(b.dueDate) ? b.dueDate : null];
    let id = existing?.id;
    ctx.db.tx(() => {
      if (existing) ctx.db.run('UPDATE assignments SET class_id = ?, title = ?, instructions = ?, audio_file = ?, image_file = ?, link_url = ?, due_date = ? WHERE id = ?', ...vals, existing.id);
      else id = ctx.db.insert('INSERT INTO assignments(class_id, title, instructions, audio_file, image_file, link_url, due_date, school_id, author_id) VALUES (?,?,?,?,?,?,?,?,?)', ...vals, u.school_id, u.id);
      if (Array.isArray(b.standards)) {
        const keys = [...new Set(b.standards.map(String))].slice(0, 30);
        for (const k of keys) if (!standardExists(ctx.db, u.school_id, k)) fail(400, 'bad_standard');
        ctx.db.run('DELETE FROM assignment_standards WHERE assignment_id = ?', id);
        keys.forEach((k, i) => ctx.db.run('INSERT INTO assignment_standards(assignment_id, standard, position) VALUES (?,?,?)', id, k, i));
      }
      if (Array.isArray(b.pupilIds)) {
        ctx.db.run('DELETE FROM assignment_pupils WHERE assignment_id = ?', id);
        for (const pid of b.pupilIds) if (ctx.db.get('SELECT 1 AS x FROM class_pupils WHERE class_id = ? AND pupil_id = ?', c.id, Number(pid))) ctx.db.run('INSERT INTO assignment_pupils(assignment_id, pupil_id) VALUES (?,?)', id, Number(pid));
      }
    });
    return { assignment: assignmentOut(ctx.db, ctx.db.get('SELECT * FROM assignments WHERE id = ?', id)) };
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
    ctx.db.run('DELETE FROM assignments WHERE id = ?', a.id);
    return { ok: true };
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
    const rows = ctx.db.all('SELECT a.*, u.first_name, u.last_name, u.avatar FROM quiz_attempts a JOIN users u ON u.id = a.pupil_id WHERE a.quiz_id = ? ORDER BY u.first_name, a.id', q.id);
    return {
      title: q.title,
      attempts: rows.map((a) => ({
        id: a.id, pupil: pupilName(a), avatar: a.avatar, score: a.score, max: a.max, at: a.created_at,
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
