// Risk assessments (1.40.0): writing one, the school's approval chain, readers, renewing, reminders before one runs
// out, and bringing in the files of the earlier /risks tool.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadConfig } from '../server/config.js';
import { createApp } from '../server/app.js';
import { sha256, randomToken } from '../server/security.js';
import { band, maxScore, cleanDoc, docProblems, addCycle, cleanChain, chainOf, riskReminders, DEFAULT_CHAIN } from '../server/routes/risks.js';
import { zoneDay } from '../server/routes/calendar.js';

const dirs = [];
after(() => { for (const d of dirs) fs.rmSync(d, { recursive: true, force: true }); });

async function start() {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nestbox-risks-'));
  dirs.push(dataDir);
  const app = createApp(loadConfig({ dataDir, baseUrl: 'https://nestbox.school-a.example', jobsEnabled: false, demoEnabled: false, starterBooksSha256: '' }));
  app.db.meta('setup_token_hash', sha256('setup-secret-risks'));
  const server = http.createServer(app.handle);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (token, method, url, body) => {
    const res = await fetch(base + url, { method, headers: { 'X-Nestbox': '1', 'Content-Type': 'application/json', ...(token ? { Cookie: `nb_session=${token}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
    const text = await res.text();
    let json = null; try { json = JSON.parse(text); } catch { /* not JSON */ }
    return { status: res.status, json, text };
  };
  const setup = await call(null, 'POST', '/api/setup', { setupToken: 'setup-secret-risks', schoolName: 'School A', firstName: 'Ada', lastName: 'Admin', email: 'ada@school-a.example', password: 'long enough password', lang: 'en', operator: 'School A' });
  assert.equal(setup.status, 200, setup.text);
  const session = (id, twoStep = 0) => { const t = randomToken(32); app.db.run("INSERT INTO sessions(id, user_id, kind, expires_at, idle_minutes, two_step) VALUES (?,?,'full',?,600,?)", sha256(t), id, new Date(Date.now() + 86400000).toISOString(), twoStep); return t; };
  const adminId = app.db.get("SELECT id FROM users WHERE email = 'ada@school-a.example'").id;
  app.db.run('UPDATE schools SET consent_required = 0'); // pupils may save without the parents’ choices here (those have their own tests)
  app.db.run("UPDATE users SET totp_enabled = 1, totp_secret = 'JBSWY3DPEHPK3PXP' WHERE id = ?", adminId);
  const person = (role, first, extra = '') => {
    const id = app.db.insert(`INSERT INTO users(school_id, role, first_name, last_name, email, status, password_hash) VALUES (1,?,?,?,?,'active','x')`, role, first, 'Test', role === 'pupil' ? null : `${first.toLowerCase()}@school-a.example`);
    if (extra) app.db.run(`UPDATE users SET ${extra} WHERE id = ?`, id);
    return { id, token: session(id) };
  };
  const p = { admin: { id: adminId, token: session(adminId, 1) }, tom: person('teacher', 'Tom'), sara: person('teacher', 'Sara'), hana: person('teacher', 'Hana'), kid: person('pupil', 'Mia'), mum: person('parent', 'Awa') };
  const outbox = (userId) => app.db.all('SELECT kind, payload FROM outbox WHERE user_id = ? ORDER BY id', userId).map((o) => o.kind);
  return { app, call, p, outbox, stop: () => { server.close(); app.db.close(); } };
}
const DOC = { title: 'Bench drill', location: 'STEM workshop', responsible: 'Tom Test', competence: 'Workshop induction', use: 'supervised', ageSupervised: '11', shutoff: 'Red button by the door', spills: 'First-aid box by the sink', firstAid: 'School nurse', notes: '', cycle: '1y',
  hazards: [{ hazard: 'Moving parts – entanglement', controls: 'Guard in place\nLong hair tied back', sev: 4, lik: 2 }, { hazard: 'Flying particles', controls: 'Safety glasses', sev: 3, lik: 2 }] };

test('1.40.0: scoring, bands, tidying the text and reading the files of the earlier tool', () => {
  assert.deepEqual([1, 2, 3, 5, 6, 9, 10, 15, 16, 25].map(band), ['minimal', 'minimal', 'low', 'low', 'medium', 'medium', 'high', 'high', 'stop', 'stop']);
  assert.equal(maxScore(DOC), 8);
  assert.equal(maxScore({ hazards: [] }), 0);
  assert.equal(addCycle('2026-07-27', '6m'), '2027-01-27');
  assert.equal(addCycle('2026-07-27', '2y'), '2028-07-27');
  const d = cleanDoc({ ...DOC, hazards: [...DOC.hazards, { hazard: '', controls: '' }, { hazard: 'x', controls: 'y', sev: 9, lik: -3 }, 'junk'] }, '2026-12-19');
  assert.equal(d.hazards.length, 3, 'empty rows and junk are dropped');
  assert.deepEqual([d.hazards[2].sev, d.hazards[2].lik], [5, 1], 'scores stay between 1 and 5');
  assert.deepEqual([d.assessedOn, d.reviewOn], ['2026-12-19', '2027-12-19']);
  assert.deepEqual(docProblems(d, '2026-12-19'), []);
  assert.deepEqual(docProblems(cleanDoc({ title: 'T' }, '2026-12-19'), '2026-12-19'), ['location', 'responsible', 'hazards']);
  assert.deepEqual(docProblems(cleanDoc({ ...DOC, use: 'independent', ageSupervised: '14', ageIndependent: '11' }, '2026-12-19'), '2026-12-19'), ['age_order']);
  assert.deepEqual(docProblems(cleanDoc({ ...DOC, use: 'supervised', ageSupervised: '' }, '2026-12-19'), '2026-12-19'), ['age']);
  assert.equal(cleanDoc({ ...DOC, use: 'adults', ageSupervised: '11' }).ageSupervised, '', 'adults only: no ages');
  // a version 2 file of /risks: other field names, words instead of codes, scores as text
  const old = cleanDoc({ id: 'jigsaw_729', eqName: 'Corded jigsaw', locRoom: 'Workshop', respStaff: 'J. D.', reqComp: 'Induction', revCycle: 'Annual', nextDate: '2027-07-27', assessDate: '2026-07-27', userRestriction: 'Direct supervision', ageSupervised: '11+ (Secondary, KS3)', spillsLoc: 'Sink', shutoffLoc: 'Wall switch', addNotes: 'n', hazards: [{ hazard: 'Blade', controls: 'Guard', sev: '4', lik: '2' }] });
  assert.deepEqual([old.title, old.location, old.responsible, old.competence, old.cycle, old.reviewOn, old.assessedOn, old.use, old.ageSupervised, old.spills, old.shutoff, old.notes], ['Corded jigsaw', 'Workshop', 'J. D.', 'Induction', '1y', '2027-07-27', '2026-07-27', 'supervised', '11', 'Sink', 'Wall switch', 'n']);
  assert.deepEqual(old.hazards, [{ hazard: 'Blade', controls: 'Guard', sev: 4, lik: 2 }]);
  assert.equal(cleanDoc({ eqName: 'X', revCycle: 'Bi-Annual', assessDate: '2026-01-10' }).reviewOn, '2028-01-10', 'bi-annual is every two years');
  // the chain
  assert.deepEqual(chainOf({}).map((s) => s.key), ['safety', 'head']);
  assert.equal(chainOf({ risk_chain: '[]' }).length, 0, 'a school may have no steps');
  assert.deepEqual(cleanChain([{ title: ' Safety ', userIds: [3, '3', 'x', -1, 4.5, 7], notify: 1, extra: true }, null]), [{ key: '', title: 'Safety', userIds: [3, 7], notify: true }]);
  assert.equal(cleanChain('no'), null);
  assert.ok(Object.isFrozen(DEFAULT_CHAIN));
});

test('1.40.0: any member of staff writes one; it goes Safety officer → Head teacher; readers get the approved text only', async () => {
  const s = await start();
  const { call, p } = s;
  try {
    // the admin names the people: Sara is the safety officer, the admin is the head teacher
    assert.equal((await call(p.tom.token, 'GET', '/api/risk-settings')).status, 403);
    const set = await call(p.admin.token, 'PUT', '/api/risk-settings', { chain: [{ key: 'safety', title: '', userIds: [p.sara.id, 99999, p.kid.id], notify: true }, { key: 'head', title: 'Head teacher', userIds: [p.admin.id] }] });
    assert.equal(set.status, 200, set.text);
    assert.deepEqual(set.json.chain.map((x) => x.userIds), [[p.sara.id], [p.admin.id]], 'only staff of the school can be named');

    // pupils and parents cannot write one
    assert.equal((await call(p.kid.token, 'POST', '/api/risks', DOC)).status, 403);
    assert.equal((await call(p.mum.token, 'POST', '/api/risks', DOC)).status, 403);
    const made = await call(p.tom.token, 'POST', '/api/risks', { title: 'Bench drill' });
    assert.equal(made.status, 200, made.text);
    const id = made.json.id;
    // not complete yet: it cannot be sent
    const early = await call(p.tom.token, 'POST', `/api/risks/${id}/submit`);
    assert.deepEqual([early.status, early.json.error], [400, 'not_complete']);
    assert.ok(early.json.problems.includes('hazards'));
    assert.equal((await call(p.tom.token, 'PUT', `/api/risks/${id}`, DOC)).status, 200);
    // a draft is for the people working on it
    assert.equal((await call(p.hana.token, 'GET', `/api/risks/${id}`)).status, 404, 'another teacher');
    assert.equal((await call(p.kid.token, 'GET', `/api/risks/${id}`)).status, 404);
    assert.equal((await call(p.kid.token, 'GET', '/api/risks')).json.items.length, 0);
    assert.equal((await call(p.hana.token, 'PUT', `/api/risks/${id}`, { ...DOC, title: 'Hacked' })).status, 403);
    assert.equal((await call(p.sara.token, 'GET', `/api/risks/${id}`)).status, 200, 'the safety officer sees every draft');

    assert.equal((await call(p.tom.token, 'POST', `/api/risks/${id}/submit`)).json.status, 'review');
    assert.deepEqual(s.outbox(p.sara.id), ['risk_to_approve']);
    assert.deepEqual(s.outbox(p.admin.id), [], 'the second step is not asked yet');
    // while it is being checked the text cannot change
    assert.equal((await call(p.tom.token, 'PUT', `/api/risks/${id}`, DOC)).json.error, 'in_review');
    // only the person of the step approves: not the author, not the head teacher yet, not another teacher
    for (const who of [p.tom, p.admin, p.hana]) assert.equal((await call(who.token, 'POST', `/api/risks/${id}/approve`, {})).status, 403);
    let view = (await call(p.sara.token, 'GET', `/api/risks/${id}`)).json;
    assert.deepEqual([view.canApprove, view.waitingForMe, view.step], [true, true, 0]);
    assert.deepEqual(view.chain.map((c) => [c.key, c.people, c.current, c.done]), [['safety', ['Sara Test'], true, false], ['head', ['Ada Admin'], false, false]]);
    assert.equal((await call(p.sara.token, 'GET', '/api/risks')).json.items[0].waitingForMe, true);

    // sent back: a comment is required, and the author is told
    assert.equal((await call(p.sara.token, 'POST', `/api/risks/${id}/return`, { note: ' ' })).json.error, 'note_needed');
    assert.equal((await call(p.sara.token, 'POST', `/api/risks/${id}/return`, { note: 'Add the dust hazard.' })).status, 200);
    assert.deepEqual(s.outbox(p.tom.id), ['risk_returned']);
    view = (await call(p.tom.token, 'GET', `/api/risks/${id}`)).json;
    assert.deepEqual([view.status, view.history[0].kind, view.history[0].note, view.history[0].by], ['draft', 'returned', 'Add the dust hazard.', 'Sara Test']);
    const better = { ...DOC, hazards: [...DOC.hazards, { hazard: 'Dust', controls: 'Extraction on', sev: 2, lik: 2 }] };
    await call(p.tom.token, 'PUT', `/api/risks/${id}`, better);
    await call(p.tom.token, 'POST', `/api/risks/${id}/submit`);

    assert.equal((await call(p.sara.token, 'POST', `/api/risks/${id}/approve`, { note: 'Fine now.' })).json.status, 'review');
    assert.deepEqual(s.outbox(p.admin.id), ['risk_to_approve'], 'now the head teacher is asked');
    assert.equal((await call(p.sara.token, 'POST', `/api/risks/${id}/approve`, {})).status, 403, 'her step is done');
    assert.equal((await call(p.kid.token, 'GET', `/api/risks/${id}`)).status, 404, 'still not in force');
    assert.equal((await call(p.admin.token, 'POST', `/api/risks/${id}/approve`, {})).json.status, 'approved');
    assert.deepEqual(s.outbox(p.tom.id), ['risk_returned', 'risk_approved']);

    // now everybody in the school reads it, by number or by the link on the QR label
    const forKid = (await call(p.kid.token, 'GET', `/api/risks/${id}`)).json;
    assert.deepEqual([forKid.status, forKid.approved.hazards.length, forKid.top, forKid.band, forKid.version, forKid.draft, forKid.history, forKid.author], ['approved', 3, 8, 'medium', 1, undefined, undefined, undefined]);
    assert.equal((await call(p.mum.token, 'GET', `/api/risks/${forKid.publicId}`)).json.id, id);
    assert.match(forKid.url, /^https:\/\/nestbox\.school-a\.example\/#\/risks\/ra-[a-z0-9]{8}$/);
    assert.equal((await call(p.hana.token, 'GET', '/api/risks')).json.items.length, 1);

    // "I have read this": once per person and version; the people who look after it see the list
    assert.equal((await call(p.kid.token, 'POST', `/api/risks/${id}/read`)).status, 200);
    assert.equal((await call(p.kid.token, 'POST', `/api/risks/${id}/read`)).status, 200);
    assert.equal((await call(p.mum.token, 'POST', `/api/risks/${id}/read`)).status, 200);
    assert.equal((await call(p.kid.token, 'GET', `/api/risks/${id}`)).json.read, true);
    assert.equal((await call(p.kid.token, 'GET', `/api/risks/${id}/readers`)).status, 403);
    const readers = (await call(p.tom.token, 'GET', `/api/risks/${id}/readers`)).json.readers;
    assert.deepEqual(readers.map((x) => [x.name, x.role]).sort(), [['Awa Test', 'parent'], ['Mia T.', 'pupil']], 'a pupil is shown as first name and initial');
    assert.match((await call(p.tom.token, 'GET', `/api/risks/${id}/readers?format=csv`)).text, /Mia T\./);

    // a change after approval: the approved text stays in force until the new one has been round the chain
    await call(p.tom.token, 'PUT', `/api/risks/${id}`, { ...better, title: 'Bench drill (new guard)' });
    assert.equal((await call(p.kid.token, 'GET', `/api/risks/${id}`)).json.approved.title, 'Bench drill');
    view = (await call(p.tom.token, 'GET', `/api/risks/${id}`)).json;
    assert.deepEqual([view.status, view.changed, view.draft.title, view.history[0].kind], ['draft', true, 'Bench drill (new guard)', 'changed']);
    await call(p.tom.token, 'POST', `/api/risks/${id}/submit`);
    // taken back by the author, then sent again
    assert.equal((await call(p.tom.token, 'POST', `/api/risks/${id}/withdraw`)).status, 200);
    assert.equal((await call(p.sara.token, 'POST', `/api/risks/${id}/approve`, {})).json.error, 'not_in_review');
    await call(p.tom.token, 'POST', `/api/risks/${id}/submit`);
    await call(p.sara.token, 'POST', `/api/risks/${id}/approve`, {});
    await call(p.admin.token, 'POST', `/api/risks/${id}/approve`, {});
    const v2 = (await call(p.kid.token, 'GET', `/api/risks/${id}`)).json;
    assert.deepEqual([v2.approved.title, v2.version, v2.read], ['Bench drill (new guard)', 2, false], 'a new version is read again');

    // archive: gone for readers, kept for the people who look after it; only an admin deletes an approved one
    assert.equal((await call(p.hana.token, 'POST', `/api/risks/${id}/archive`)).status, 403);
    assert.equal((await call(p.sara.token, 'POST', `/api/risks/${id}/archive`)).status, 200);
    assert.equal((await call(p.kid.token, 'GET', `/api/risks/${id}`)).status, 404);
    assert.equal((await call(p.tom.token, 'GET', `/api/risks/${id}`)).json.status, 'archived');
    assert.equal((await call(p.tom.token, 'POST', `/api/risks/${id}/restore`)).status, 200);
    assert.equal((await call(p.kid.token, 'GET', `/api/risks/${id}`)).json.status, 'approved');
    assert.equal((await call(p.tom.token, 'DELETE', `/api/risks/${id}`)).status, 403);
    assert.equal((await call(p.admin.token, 'DELETE', `/api/risks/${id}`)).status, 200);
    assert.equal(s.app.db.get('SELECT COUNT(*) AS n FROM risk_acks').n + s.app.db.get('SELECT COUNT(*) AS n FROM risk_events').n, 0, 'its history and readers go with it');
    // the author deletes their own draft that was never approved
    const draft = (await call(p.hana.token, 'POST', '/api/risks', { title: 'Mistake' })).json.id;
    assert.equal((await call(p.tom.token, 'DELETE', `/api/risks/${draft}`)).status, 403);
    assert.equal((await call(p.hana.token, 'DELETE', `/api/risks/${draft}`)).status, 200);
    // the activity log has the steps
    const log = s.app.db.all("SELECT action FROM audit WHERE action LIKE 'risk_%'").map((x) => x.action);
    for (const a of ['risk_chain', 'risk_created', 'risk_step_approved', 'risk_returned', 'risk_approved', 'risk_changed', 'risk_archived', 'risk_deleted']) assert.ok(log.includes(a), a);
  } finally { s.stop(); }
});

test('1.40.0: the chain is the school’s own – nobody named, a third step, no steps, and nothing is ever stuck', async () => {
  const s = await start();
  const { call, p } = s;
  try {
    // a new school: Safety officer → Head teacher with nobody named, so an admin approves each step
    const first = await call(p.admin.token, 'GET', '/api/risk-settings');
    assert.deepEqual([first.json.isDefault, first.json.chain.map((c) => c.key), first.json.publicRead], [true, ['safety', 'head'], false]);
    assert.ok(first.json.staff.some((x) => x.name === 'Tom Test') && !first.json.staff.some((x) => x.name.startsWith('Mia')));
    const a = (await call(p.tom.token, 'POST', '/api/risks', DOC)).json.id;
    await call(p.tom.token, 'POST', `/api/risks/${a}/submit`);
    const view = (await call(p.admin.token, 'GET', `/api/risks/${a}`)).json;
    assert.deepEqual(view.chain.map((c) => [c.people, c.standIn]), [[['Ada Admin'], true], [['Ada Admin'], true]]);
    await call(p.admin.token, 'POST', `/api/risks/${a}/approve`, {});
    assert.equal((await call(p.admin.token, 'POST', `/api/risks/${a}/approve`, {})).json.status, 'approved');

    // three steps, and a step where the author is one of two people: the other one approves
    await call(p.admin.token, 'PUT', '/api/risk-settings', { chain: [{ title: 'Head of department', userIds: [p.tom.id, p.hana.id] }, { key: 'safety', userIds: [p.sara.id], notify: true }, { key: 'head', userIds: [p.admin.id] }] });
    const b = (await call(p.tom.token, 'POST', '/api/risks', { ...DOC, title: 'Lathe' })).json.id;
    await call(p.tom.token, 'POST', `/api/risks/${b}/submit`);
    assert.deepEqual(s.outbox(p.hana.id), ['risk_to_approve']);
    assert.equal((await call(p.tom.token, 'POST', `/api/risks/${b}/approve`, {})).status, 403, 'not your own, when a colleague can');
    // the setting changes while it is on its way: the assessment keeps the chain it was sent with
    await call(p.admin.token, 'PUT', '/api/risk-settings', { chain: [] });
    assert.equal((await call(p.hana.token, 'POST', `/api/risks/${b}/approve`, {})).json.status, 'review');
    assert.equal((await call(p.sara.token, 'POST', `/api/risks/${b}/approve`, {})).json.status, 'review');
    assert.equal((await call(p.admin.token, 'POST', `/api/risks/${b}/approve`, {})).json.status, 'approved');

    // no steps: in force as soon as it is sent
    const c = (await call(p.hana.token, 'POST', '/api/risks', { ...DOC, title: 'Glue gun' })).json.id;
    assert.equal((await call(p.hana.token, 'POST', `/api/risks/${c}/submit`)).json.status, 'approved');

    // the author is the only person named: they may approve, so a one-person department is not stuck
    await call(p.admin.token, 'PUT', '/api/risk-settings', { chain: [{ key: 'safety', userIds: [p.sara.id], notify: true }] });
    const d = (await call(p.sara.token, 'POST', '/api/risks', { ...DOC, title: 'Soldering iron' })).json.id;
    await call(p.sara.token, 'POST', `/api/risks/${d}/submit`);
    assert.deepEqual(s.outbox(p.sara.id).filter((k) => k === 'risk_to_approve').length, 1, 'she is not e-mailed about her own');
    assert.equal((await call(p.sara.token, 'POST', `/api/risks/${d}/approve`, {})).json.status, 'approved');
    // the named person has left: an admin stands in
    s.app.db.run("UPDATE users SET status = 'left' WHERE id = ?", p.sara.id);
    const e = (await call(p.tom.token, 'POST', '/api/risks', { ...DOC, title: 'Hot wire cutter' })).json.id;
    await call(p.tom.token, 'POST', `/api/risks/${e}/submit`);
    assert.equal((await call(p.admin.token, 'POST', `/api/risks/${e}/approve`, {})).json.status, 'approved');

    // switched off under Admin → Features: every request is refused, nothing is deleted
    s.app.db.run(`UPDATE schools SET features_off = '["risks"]'`);
    assert.deepEqual([(await call(p.tom.token, 'GET', '/api/risks')).status, (await call(p.admin.token, 'GET', '/api/risk-settings')).status], [403, 403]);
    assert.equal(s.app.db.get('SELECT COUNT(*) AS n FROM risk_assessments').n, 5);
  } finally { s.stop(); }
});

test('1.40.0: before it runs out the author and the safety officer are told – 30 days, 7 days, on the day – and renewing goes round the chain', async () => {
  const s = await start();
  const { call, p } = s;
  try {
    await call(p.admin.token, 'PUT', '/api/risk-settings', { chain: [{ key: 'safety', userIds: [p.sara.id], notify: true }, { key: 'head', userIds: [p.admin.id] }] });
    const id = (await call(p.tom.token, 'POST', '/api/risks', DOC)).json.id;
    await call(p.tom.token, 'POST', `/api/risks/${id}/submit`);
    await call(p.sara.token, 'POST', `/api/risks/${id}/approve`, {});
    await call(p.admin.token, 'POST', `/api/risks/${id}/approve`, {});
    const reviewOn = (await call(p.tom.token, 'GET', `/api/risks/${id}`)).json.reviewOn;
    assert.equal(reviewOn, addCycle(zoneDay(), '1y'));
    const before = (n) => { const d = new Date(reviewOn + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() - n); return d.toISOString().slice(0, 10); };
    const due = (id2) => s.outbox(id2).filter((k) => /^risk_(due|overdue)/.test(k));

    assert.equal(riskReminders(s.app.db, before(31)), 0, 'nothing yet');
    assert.equal(riskReminders(s.app.db, before(30)), 2);
    assert.equal(riskReminders(s.app.db, before(29)), 0, 'each stage once');
    assert.deepEqual([due(p.tom.id), due(p.sara.id), due(p.admin.id)], [['risk_due_30'], ['risk_due_30'], []], 'the author and the safety officer, not the head teacher');
    assert.equal(riskReminders(s.app.db, before(7)), 2);
    assert.equal(riskReminders(s.app.db, before(3)), 0);
    assert.equal(riskReminders(s.app.db, before(0)), 2);
    assert.equal(riskReminders(s.app.db, before(-5)), 0);
    assert.deepEqual(due(p.tom.id), ['risk_due_30', 'risk_due_7', 'risk_overdue']);
    assert.match(JSON.stringify(s.app.db.get("SELECT payload FROM outbox WHERE kind = 'risk_overdue' LIMIT 1")), new RegExp(`Bench drill.*${reviewOn}`));
    // the list shows it as overdue to everyone (the date itself tells readers to ask before use)
    s.app.db.run('UPDATE risk_assessments SET approved = ?, data = ? WHERE id = ?', ...[0, 0].map(() => JSON.stringify({ ...cleanDoc(DOC), assessedOn: '2025-01-10', reviewOn: '2026-01-10' })), id);
    assert.equal((await call(p.kid.token, 'GET', '/api/risks')).json.items[0].state, 'overdue');

    // renew without changes: today's date, a new review date, and round the chain again; the old one stays in force meanwhile
    assert.equal((await call(p.hana.token, 'POST', `/api/risks/${id}/renew`)).status, 403);
    const renewed = await call(p.sara.token, 'POST', `/api/risks/${id}/renew`);
    assert.deepEqual([renewed.json.status, renewed.json.reviewOn], ['review', addCycle(zoneDay(), '1y')]);
    assert.equal((await call(p.kid.token, 'GET', `/api/risks/${id}`)).json.approved.reviewOn, '2026-01-10');
    assert.equal((await call(p.admin.token, 'POST', `/api/risks/${id}/approve`, {})).status, 403, 'the safety officer wrote the renewal, but the author of the assessment is Tom: Sara still approves her step');
    await call(p.sara.token, 'POST', `/api/risks/${id}/approve`, {});
    await call(p.admin.token, 'POST', `/api/risks/${id}/approve`, {});
    const now = (await call(p.kid.token, 'GET', `/api/risks/${id}`)).json;
    assert.deepEqual([now.approved.reviewOn, now.state, now.version], [addCycle(zoneDay(), '1y'), 'ok', 2]);
    assert.equal(s.app.db.get('SELECT reminded FROM risk_assessments WHERE id = ?', id).reminded, '', 'the reminders start again for the new date');

    // nobody left to tell (the author has left, no safety officer named): the admins are told
    await call(p.admin.token, 'PUT', '/api/risk-settings', { chain: [] });
    s.app.db.run("UPDATE users SET status = 'left' WHERE id = ?", p.tom.id);
    assert.equal(riskReminders(s.app.db, addCycle(zoneDay(), '1y')), 1);
    assert.deepEqual(due(p.admin.id), ['risk_overdue']);
    // archived assessments are not chased
    s.app.db.run("UPDATE risk_assessments SET status = 'archived', reminded = ''");
    assert.equal(riskReminders(s.app.db, addCycle(zoneDay(), '2y')), 0);
  } finally { s.stop(); }
});

test('1.40.0: the files of the earlier /risks tool are imported with their links; reading without signing in is the school’s choice', async () => {
  const s = await start();
  const { call, p } = s;
  try {
    const files = [
      { id: 'black__amp__decker_corded_jigsaw_729', eqName: 'Corded jigsaw', locRoom: 'Workshop', respStaff: 'James Dyson', contactEmail: 'someone@example.org', reqComp: 'Induction', revCycle: 'Annual', nextDate: '2027-07-27', assessDate: '2026-07-27', ackName: 'A Pupil', ackChecked: true, hazards: [{ hazard: 'Blade', controls: 'Guard', sev: '4', lik: '2' }] },
      { id: '../../etc/passwd', eqName: 'Laser cutter', locRoom: 'Lab', respStaff: 'J. D.', assessDate: '2025-01-10', nextDate: '2026-01-10', hazardsJSON: JSON.stringify([{ hazard: 'Fire', controls: 'Never unattended', sev: 5, lik: 4 }]) },
      { id: 'no_hazards_1', eqName: 'Half-written', locRoom: 'Lab', respStaff: 'J. D.' },
      { eqName: '' }, 'junk',
    ];
    assert.equal((await call(p.tom.token, 'POST', '/api/risks/import', { docs: files, as: 'approved' })).status, 403, 'admins and safety officers only');
    const r1 = await call(p.admin.token, 'POST', '/api/risks/import', { docs: files, as: 'approved' });
    assert.deepEqual(r1.json, { added: 3, skipped: 2, incomplete: 1 });
    const rows = s.app.db.all('SELECT public_id, status, approved, data FROM risk_assessments ORDER BY id');
    assert.deepEqual(rows.map((x) => [x.public_id, x.status]), [['black__amp__decker_corded_jigsaw_729', 'approved'], ['etcpasswd', 'approved'], ['no_hazards_1', 'draft']], 'an incomplete one arrives as a draft');
    assert.doesNotMatch(JSON.stringify(rows), /someone@example\.org|A Pupil/, 'the old e-mail address and sign-off are not taken over');
    assert.deepEqual((await call(p.admin.token, 'POST', '/api/risks/import', { docs: files, as: 'approved' })).json, { added: 0, skipped: 5, incomplete: 0 }, 'a second run adds nothing');
    assert.equal((await call(p.admin.token, 'POST', '/api/risks/import', { docs: 'x' })).status, 400);
    const laser = (await call(p.kid.token, 'GET', '/api/risks/etcpasswd')).json;
    assert.deepEqual([laser.band, laser.top, laser.state, laser.approved.reviewOn], ['stop', 20, 'overdue', '2026-01-10']);
    // a safety officer may import too, but only as drafts to check
    await call(p.admin.token, 'PUT', '/api/risk-settings', { chain: [{ key: 'safety', userIds: [p.sara.id], notify: true }] });
    assert.deepEqual((await call(p.sara.token, 'POST', '/api/risks/import', { docs: [{ id: 'x1', eqName: 'Drill', locRoom: 'L', respStaff: 'S', hazards: [{ hazard: 'h', controls: 'c', sev: 1, lik: 1 }] }], as: 'approved' })).json, { added: 1, skipped: 0, incomplete: 0 });
    assert.equal(s.app.db.get("SELECT status FROM risk_assessments WHERE public_id = 'x1'").status, 'draft');

    // without signing in: refused unless the school has switched it on; then the approved text and nothing else
    const link = '/api/public/risks/black__amp__decker_corded_jigsaw_729';
    assert.equal((await call(null, 'GET', link)).status, 404);
    assert.equal((await call(null, 'GET', '/api/risks/1')).status, 401);
    assert.equal((await call(p.admin.token, 'PUT', '/api/risk-settings', { publicRead: true })).json.publicRead, true);
    const pub = await call(null, 'GET', link);
    assert.deepEqual([pub.status, pub.json.approved.title, pub.json.school, pub.json.band], [200, 'Corded jigsaw', 'School A', 'medium']);
    assert.deepEqual(Object.keys(pub.json).filter((k) => ['id', 'history', 'draft', 'author', 'acks', 'chain'].includes(k)), [], 'no history, no readers, no author');
    assert.equal((await call(null, 'GET', '/api/public/risks/no_hazards_1')).status, 404, 'a draft is never public');
    s.app.db.run(`UPDATE schools SET features_off = '["risks"]'`);
    assert.equal((await call(null, 'GET', link)).status, 404, 'nor when the feature is off');
  } finally { s.stop(); }
});
