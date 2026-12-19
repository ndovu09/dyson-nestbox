// The school's library of tasks and quizzes. A teacher saves a copy of a task or quiz,
// for themselves or for all staff, and anyone can use it again in one or more classes,
// this year or next. Library items do not belong to a class, so they survive the end of
// the school year; their recordings and pictures are copies owned by the school.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { fail, readJson } from '../http.js';
import { requireStaff, requireClass, accessibleClass } from '../perms.js';
import { standardExists } from './standards.js';
import { isContentLang } from '../../web/js/contentlangs.js';

const clip = (s, n) => String(s ?? '').trim().slice(0, n);

export function register(r, app) {
  const canSee = (u, it) => it.shared || it.author_id === u.id || u.role === 'admin';
  const canEdit = (u, it) => it.author_id === u.id || u.role === 'admin';
  const requireItem = (ctx, { edit = false } = {}) => {
    const u = requireStaff(ctx);
    const it = ctx.db.get('SELECT * FROM library_items WHERE id = ? AND school_id = ?', Number(ctx.params.id), u.school_id);
    if (!it || !canSee(u, it)) fail(404, 'not_found');
    if (edit && !canEdit(u, it)) fail(403, 'forbidden');
    return it;
  };
  const out = (db, u, it) => {
    const d = JSON.parse(it.data || '{}');
    const author = it.author_id ? db.get('SELECT first_name, last_name FROM users WHERE id = ?', it.author_id) : null;
    return {
      id: it.id, kind: it.kind, title: it.title, subject: it.subject, yearGroup: it.year_group, shared: !!it.shared, mine: it.author_id === u.id, canEdit: canEdit(u, it),
      author: author ? `${author.first_name} ${author.last_name}`.trim() : null, uses: it.uses, createdAt: it.created_at, updatedAt: it.updated_at,
      instructions: d.instructions || {}, linkUrl: d.linkUrl || '', standards: d.standards || [], offScreen: !!d.offScreen, questions: it.kind === 'quiz' ? d.questions || [] : undefined,
      maxAttempts: d.maxAttempts, audio: it.audio_file ? `/files/${it.audio_file}` : null, image: it.image_file ? `/files/${it.image_file}` : null,
    };
  };

  r.get('/api/library', (ctx) => {
    const u = requireStaff(ctx);
    const q = String(ctx.query.q || '').toLowerCase();
    const rows = ctx.db.all('SELECT * FROM library_items WHERE school_id = ? ORDER BY updated_at DESC LIMIT 1000', u.school_id)
      .filter((it) => canSee(u, it))
      .filter((it) => !ctx.query.kind || it.kind === ctx.query.kind)
      .filter((it) => !ctx.query.mine || it.author_id === u.id)
      .filter((it) => !q || `${it.title} ${it.subject} ${it.year_group} ${it.data}`.toLowerCase().includes(q));
    const all = ctx.db.all('SELECT subject, year_group FROM library_items WHERE school_id = ?', u.school_id);
    return { items: rows.map((it) => out(ctx.db, u, it)), subjects: [...new Set(all.map((x) => x.subject).filter(Boolean))].sort(), yearGroups: [...new Set(all.map((x) => x.year_group).filter(Boolean))].sort() };
  });

  // Save a copy of a task or quiz: { from: 'task'|'quiz', id, shared, subject, yearGroup, title }
  r.post('/api/library', async (ctx) => {
    const u = requireStaff(ctx);
    const b = await readJson(ctx.req);
    let kind, title, data, audio = null, image = null;
    if (b.from === 'task') {
      const a = ctx.db.get('SELECT * FROM assignments WHERE id = ? AND school_id = ?', Number(b.id), u.school_id);
      if (!a || !accessibleClass(ctx.db, u, a.class_id)) fail(404, 'not_found');
      kind = 'task'; title = a.title;
      data = { instructions: JSON.parse(a.instructions || '{}'), linkUrl: a.link_url, offScreen: !!a.off_screen, offMinutes: a.off_minutes || 0,
        standards: ctx.db.all('SELECT standard FROM assignment_standards WHERE assignment_id = ? ORDER BY position', a.id).map((x) => x.standard) };
      audio = app.files.copy(ctx, a.audio_file, 'template_audio');
      image = app.files.copy(ctx, a.image_file, 'template_image');
    } else if (b.from === 'quiz') {
      const q = ctx.db.get('SELECT * FROM quizzes WHERE id = ? AND school_id = ?', Number(b.id), u.school_id);
      if (!q || !accessibleClass(ctx.db, u, q.class_id)) fail(404, 'not_found');
      kind = 'quiz'; title = q.title;
      data = { questions: JSON.parse(q.questions || '[]'), maxAttempts: q.max_attempts };
    } else fail(400, 'bad_source');
    const id = ctx.db.insert('INSERT INTO library_items(school_id, kind, title, data, audio_file, image_file, subject, year_group, shared, author_id) VALUES (?,?,?,?,?,?,?,?,?,?)',
      u.school_id, kind, clip(b.title || title, 200) || title, JSON.stringify(data), audio, image, clip(b.subject, 60), clip(b.yearGroup, 20), b.shared === false ? 0 : 1, u.id);
    return { item: out(ctx.db, u, ctx.db.get('SELECT * FROM library_items WHERE id = ?', id)) };
  });

  r.put('/api/library/:id', async (ctx) => {
    const it = requireItem(ctx, { edit: true });
    const b = await readJson(ctx.req);
    ctx.db.run("UPDATE library_items SET title = ?, subject = ?, year_group = ?, shared = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?",
      clip(b.title ?? it.title, 200) || it.title, clip(b.subject ?? it.subject, 60), clip(b.yearGroup ?? it.year_group, 20), b.shared === undefined ? it.shared : b.shared ? 1 : 0, it.id);
    return { item: out(ctx.db, ctx.user, ctx.db.get('SELECT * FROM library_items WHERE id = ?', it.id)) };
  });

  r.del('/api/library/:id', (ctx) => {
    const it = requireItem(ctx, { edit: true });
    const files = ctx.db.all('SELECT id, path FROM files WHERE id IN (?, ?)', it.audio_file || '', it.image_file || '');
    ctx.db.run('DELETE FROM library_items WHERE id = ?', it.id);
    app.files.removePaths(files.map((f) => f.path));
    for (const f of files) ctx.db.run('DELETE FROM files WHERE id = ?', f.id);
    return { ok: true };
  });

  // Use in one or more classes: { classIds: [..], dueDate }
  r.post('/api/library/:id/use', async (ctx) => {
    const it = requireItem(ctx);
    const u = ctx.user;
    const b = await readJson(ctx.req);
    const classes = [...new Set((Array.isArray(b.classIds) ? b.classIds : []).map(Number))].slice(0, 50).map((id) => requireClass(ctx, id));
    if (!classes.length) fail(400, 'missing_fields');
    const d = JSON.parse(it.data || '{}');
    const due = b.dueDate && /^\d{4}-\d{2}-\d{2}$/.test(b.dueDate) ? b.dueDate : null;
    const created = [];
    for (const c of classes) {
      if (it.kind === 'task') {
        const ins = {};
        for (const l of Object.keys(d.instructions || {}).filter(isContentLang)) if (d.instructions[l]) ins[l] = String(d.instructions[l]).slice(0, 5000); // 1.44.0: every content language
        const audio = app.files.copy(ctx, it.audio_file, 'instruction_audio', u.id);
        const image = app.files.copy(ctx, it.image_file, 'instruction_image', u.id);
        const id = ctx.db.insert('INSERT INTO assignments(school_id, class_id, author_id, title, instructions, audio_file, image_file, link_url, due_date, off_screen, off_minutes) VALUES (?,?,?,?,?,?,?,?,?,?,?)',
          u.school_id, c.id, u.id, it.title, JSON.stringify(ins), audio, image, String(d.linkUrl || ''), due, !!d.offScreen, Math.max(0, Math.min(120, Number(d.offMinutes) || 0)));
        (d.standards || []).filter((k) => standardExists(ctx.db, u.school_id, k)).forEach((k, i) => ctx.db.run('INSERT INTO assignment_standards(assignment_id, standard, position) VALUES (?,?,?)', id, k, i));
        created.push({ classId: c.id, id });
      } else {
        const id = ctx.db.insert('INSERT INTO quizzes(school_id, class_id, author_id, title, questions, max_attempts) VALUES (?,?,?,?,?,?)',
          u.school_id, c.id, u.id, it.title, JSON.stringify(d.questions || []), Math.max(1, Math.min(10, Number(d.maxAttempts) || 3)));
        created.push({ classId: c.id, id });
      }
    }
    ctx.db.run('UPDATE library_items SET uses = uses + ? WHERE id = ?', created.length, it.id);
    return { kind: it.kind, created };
  });
}
