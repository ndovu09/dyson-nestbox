// Parents' choices (1.2.0): parents answer online; teachers and admins record paper forms; everyone
// can see what is allowed. Every answer is kept, so the school can show who agreed to what and when.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { fail, readJson } from '../http.js';
import { requireUser, requireStaff, requireAdmin, requireClass, requirePupilAccess, childIds, pupilName, fullName } from '../perms.js';
import { consentState, consentItems, recordConsent, linkedParents, latestAnswers, unanswered, postIssues, issuesOut, ALL_ITEMS } from '../consent.js';

const inList = (ids) => (ids.length ? `(${ids.map(() => '?').join(',')})` : '(NULL)');
const parse = (s) => { try { return JSON.parse(s); } catch { return {}; } };

function recordOut(db, r, { names = true } = {}) {
  const by = r.recorded_by ? db.get('SELECT first_name, last_name FROM users WHERE id = ?', r.recorded_by) : null;
  const parent = r.parent_id ? db.get('SELECT first_name, last_name FROM users WHERE id = ?', r.parent_id) : null;
  return {
    id: r.id, at: r.created_at, source: r.source, round: r.round, answers: parse(r.answers), allParents: !!r.all_parents,
    who: names ? (parent ? fullName(parent) : r.label) : undefined, recordedBy: names && by ? fullName(by) : undefined,
  };
}

export function register(r, app) {
  // One pupil's choices: parents of the child, the child's teachers and admins.
  r.get('/api/consent/:pupilId', (ctx) => {
    const u = requireUser(ctx, ['parent', 'admin', 'teacher', 'support', 'specialist']);
    const pupilId = Number(ctx.params.pupilId);
    if (u.role === 'parent') { if (!childIds(ctx.db, u.id).includes(pupilId)) fail(404, 'pupil_not_found'); } else requirePupilAccess(ctx, pupilId);
    const pupil = ctx.db.get('SELECT * FROM users WHERE id = ?', pupilId);
    const st = consentState(ctx.db, ctx.school, pupilId);
    const out = {
      pupil: { id: pupil.id, name: pupilName(pupil), firstName: pupil.first_name, avatar: pupil.avatar },
      items: st.items, required: st.required, state: st.state, allowed: st.allowed, round: ctx.school.consent_round || 1,
      privacyUrl: ctx.school.privacy_url || '', contact: ctx.school.contact_email || '',
    };
    if (u.role === 'parent') {
      const link = ctx.db.get('SELECT responsible FROM parent_links WHERE parent_id = ? AND pupil_id = ?', u.id, pupilId);
      out.canAnswer = !!link.responsible;
      const mine = latestAnswers(ctx.db, ctx.school, pupilId).find((x) => x.responder === `parent:${u.id}`);
      out.mine = mine ? parse(mine.answers) : null;
      out.toDo = unanswered(ctx.db, ctx.school, u.id, pupilId);
      // Only this parent's own history; the other parent's answers are private to them.
      out.history = ctx.db.all("SELECT * FROM consent_records WHERE pupil_id = ? AND responder = ? ORDER BY id DESC LIMIT 50", pupilId, `parent:${u.id}`).map((x) => recordOut(ctx.db, x, { names: false }));
    } else {
      out.parents = linkedParents(ctx.db, pupilId).map((p) => {
        const a = latestAnswers(ctx.db, ctx.school, pupilId).find((x) => x.responder === `parent:${p.id}`);
        return { ...p, answers: a ? parse(a.answers) : null, at: a?.created_at || null };
      });
      out.history = ctx.db.all('SELECT * FROM consent_records WHERE pupil_id = ? ORDER BY id DESC LIMIT 100', pupilId).map((x) => recordOut(ctx.db, x));
    }
    return out;
  });

  // A parent answers (or changes an answer). Withdrawing is as easy as agreeing (GDPR Art. 7(3)).
  r.put('/api/consent/:pupilId', async (ctx) => {
    const u = requireUser(ctx, ['parent']);
    const pupilId = Number(ctx.params.pupilId);
    if (!childIds(ctx.db, u.id).includes(pupilId)) fail(404, 'pupil_not_found');
    const link = ctx.db.get('SELECT responsible FROM parent_links WHERE parent_id = ? AND pupil_id = ?', u.id, pupilId);
    if (!link.responsible) fail(403, 'not_responsible');
    const b = await readJson(ctx.req);
    const res = recordConsent(ctx.db, ctx.school, pupilId, { answers: b.answers, source: 'online', parentId: u.id });
    if (res.error) fail(400, res.error);
    app.audit(ctx, 'consent_answered', pupilId);
    return { ok: true, ...consentState(ctx.db, ctx.school, pupilId), counted: undefined };
  });

  // A teacher or admin records a paper form (or an email or letter) from a parent.
  r.post('/api/consent/:pupilId/paper', async (ctx) => {
    const u = requireStaff(ctx);
    if (u.role === 'support') fail(403, 'forbidden');
    const pupilId = Number(ctx.params.pupilId);
    requirePupilAccess(ctx, pupilId);
    const b = await readJson(ctx.req);
    const label = String(b.label || '').trim();
    if (!label) fail(400, 'consent_label_missing');
    const res = recordConsent(ctx.db, ctx.school, pupilId, { answers: b.answers, source: 'paper', label, allParents: !!b.allParents, recordedBy: u.id });
    if (res.error) fail(400, res.error);
    app.audit(ctx, 'consent_paper_recorded', pupilId);
    return { ok: true };
  });

  // The class at a glance, and work that needs checking because of parents' choices.
  r.get('/api/consent/class/:classId', (ctx) => {
    requireStaff(ctx);
    const c = requireClass(ctx, ctx.params.classId);
    const pupils = ctx.db.all("SELECT u.* FROM users u JOIN class_pupils cp ON cp.pupil_id = u.id WHERE cp.class_id = ? AND u.status = 'active' AND u.is_sample = 0 ORDER BY u.first_name", c.id);
    const cache = new Map();
    const rows = pupils.map((p) => {
      const st = consentState(ctx.db, ctx.school, p.id);
      cache.set(p.id, st.allowed);
      return { id: p.id, name: pupilName(p), avatar: p.avatar, state: st.state, allowed: st.allowed, parents: linkedParents(ctx.db, p.id).length };
    });
    const ids = pupils.map((p) => p.id);
    // Approved or waiting work whose photos or recordings are no longer (or not yet) allowed.
    const check = ctx.db.all(`SELECT * FROM posts WHERE class_id = ? AND pupil_id IN ${inList(ids)} AND status != 'returned' ORDER BY id DESC LIMIT 500`, c.id, ...ids)
      .map((p) => ({ p, issues: postIssues(ctx.db, ctx.school, p, cache) })).filter((x) => x.issues.length)
      .map(({ p, issues }) => ({ id: p.id, pupilId: p.pupil_id, status: p.status, consent: issuesOut(ctx.db, issues) }));
    const recordings = ctx.db.all(`SELECT a.id, a.pupil_id, a.created_at, rp.title FROM reading_attempts a JOIN reading_passages rp ON rp.id = a.passage_id
      WHERE a.pupil_id IN ${inList(ids)} AND a.audio_file IS NOT NULL ORDER BY a.id DESC`, ...ids)
      .filter((a) => !cache.get(a.pupil_id)?.voice).map((a) => ({ id: a.id, pupilId: a.pupil_id, at: a.created_at, title: a.title }));
    return { items: consentItems(ctx.school), required: !!ctx.school.consent_required, pupils: rows, check, recordings };
  });

  // ---- Admin -------------------------------------------------------------------
  const admin = (ctx) => {
    const u = requireAdmin(ctx);
    if (!ctx.demo && !u.totp_enabled) fail(403, 'two_factor_required');
    return u;
  };

  r.get('/api/admin/consent', (ctx) => {
    admin(ctx);
    const classes = ctx.db.all('SELECT * FROM classes WHERE school_id = ? AND archived = 0 ORDER BY name', ctx.user.school_id);
    const out = classes.map((c) => {
      const pupils = ctx.db.all("SELECT u.* FROM users u JOIN class_pupils cp ON cp.pupil_id = u.id WHERE cp.class_id = ? AND u.status = 'active' AND u.is_sample = 0 ORDER BY u.first_name, u.last_name", c.id);
      const rows = pupils.map((p) => ({ id: p.id, name: pupilName(p), fullName: fullName(p), ...(({ state, allowed }) => ({ state, allowed }))(consentState(ctx.db, ctx.school, p.id)) }));
      const counts = Object.fromEntries(ALL_ITEMS.map((i) => [i, rows.filter((x) => x.allowed[i]).length]));
      return { id: c.id, name: c.name, total: rows.length, counts, waiting: rows.filter((x) => (ctx.school.consent_required ? x.state.account : x.state.photos) === 'waiting').length, pupils: rows };
    });
    if (ctx.query.format === 'csv') {
      const items = consentItems(ctx.school);
      // Quote fields, and stop names that start with = + - @ being run as spreadsheet formulas.
      const esc = (v) => { let x = String(v); if (/^[=+\-@\t\r]/.test(x)) x = "'" + x; return /[",\n;']/.test(x) ? `"${x.replace(/"/g, '""')}"` : x; };
      const lines = [['class', 'pupil', ...items].join(',')];
      for (const c of out) for (const p of c.pupils) lines.push([c.name, p.fullName, ...items.map((i) => (p.allowed[i] ? 'yes' : p.state[i]))].map(esc).join(','));
      app.audit(ctx, 'consent_exported', '');
      ctx.res.writeHead(200, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="parents-choices.csv"', 'Cache-Control': 'no-store' });
      ctx.res.end('﻿' + lines.join('\r\n'));
      return undefined;
    }
    return { required: !!ctx.school.consent_required, round: ctx.school.consent_round || 1, items: consentItems(ctx.school), classes: out.map(({ pupils, ...c }) => c) };
  });

  // A new school year: ask every family again. Earlier answers are kept as history but stop counting.
  r.post('/api/admin/consent/round', (ctx) => {
    const u = admin(ctx);
    ctx.db.run('UPDATE schools SET consent_round = consent_round + 1 WHERE id = ?', u.school_id);
    app.audit(ctx, 'consent_new_round', '');
    return { round: ctx.db.get('SELECT consent_round FROM schools WHERE id = ?', u.school_id).consent_round };
  });

  // Whether a linked parent holds parental responsibility (only they count for consent).
  r.put('/api/admin/parent-links/:pupilId/:parentId', async (ctx) => {
    admin(ctx);
    const l = ctx.db.get('SELECT l.* FROM parent_links l JOIN users u ON u.id = l.pupil_id WHERE l.pupil_id = ? AND l.parent_id = ? AND u.school_id = ?', Number(ctx.params.pupilId), Number(ctx.params.parentId), ctx.user.school_id);
    if (!l) fail(404, 'not_found');
    const b = await readJson(ctx.req);
    if (b.responsible !== undefined) {
      ctx.db.run('UPDATE parent_links SET responsible = ? WHERE pupil_id = ? AND parent_id = ?', b.responsible ? 1 : 0, l.pupil_id, l.parent_id);
      app.audit(ctx, 'parent_responsibility_changed', l.pupil_id);
    }
    // 1.22.0: separated parents – who gets the school's bills, and whether this parent's arrangements are kept apart
    if (b.bills !== undefined) ctx.db.run('UPDATE parent_links SET bills = ? WHERE pupil_id = ? AND parent_id = ?', b.bills ? 1 : 0, l.pupil_id, l.parent_id);
    if (b.apart !== undefined) ctx.db.run('UPDATE parent_links SET apart = ? WHERE pupil_id = ? AND parent_id = ?', b.apart ? 1 : 0, l.pupil_id, l.parent_id);
    if (b.bills !== undefined || b.apart !== undefined) app.audit(ctx, 'parent_link_changed', l.pupil_id);
    return { ok: true };
  });
}

