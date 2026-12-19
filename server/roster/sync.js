// Roster sync: compare a roster (from CSV, iSAMS or OneRoster) with the database,
// show the admin a preview, then apply it. One-way only: nothing is written back.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { hmac, randomToken, hashPicture, encryptText, secureInt } from '../security.js';
import { now, addDays } from '../db.js';
import { sendInvite, randomPictures, AVATARS } from '../routes/auth.js';
import { startLeaving } from '../lifecycle.js';

export const extId = (cfg, source, type, key) => hmac(cfg.secret, `${source}:${type}:${key}`).slice(0, 40);

export function computePlan(app, db, school, roster, source, opts = {}) {
  const cfg = app.cfg;
  // A CSV may list only some pupils, so it never marks anyone as leaving unless asked.
  const markLeavers = opts.markLeavers ?? source !== 'csv';
  const plan = { source, classes: { add: [], update: [] }, pupils: { add: [], update: [], leave: [] }, staff: { add: [], update: [], leave: [] }, parents: { add: [], update: [] } };

  const classByExt = new Map(db.all('SELECT * FROM classes WHERE school_id = ? AND ext_id IS NOT NULL', school.id).map((c) => [c.ext_id, c]));
  const classByName = new Map(db.all('SELECT * FROM classes WHERE school_id = ? AND archived = 0', school.id).map((c) => [c.name.toLowerCase(), c]));
  for (const c of roster.classes) {
    const ext = extId(cfg, source, 'class', c.key);
    const existing = classByExt.get(ext) || (source === 'csv' ? classByName.get(c.name.toLowerCase()) : null);
    if (!existing) plan.classes.add.push({ ext, name: c.name, yearGroup: c.yearGroup });
    else if (existing.name !== c.name || existing.year_group !== c.yearGroup || existing.ext_id !== ext) plan.classes.update.push({ id: existing.id, ext, name: c.name, yearGroup: c.yearGroup, from: existing.name });
  }
  const classExt = (key) => extId(cfg, source, 'class', key);

  const pupils = db.all("SELECT * FROM users WHERE school_id = ? AND role = 'pupil' AND status = 'active' AND is_sample = 0", school.id);
  const pupilByExt = new Map(pupils.filter((p) => p.ext_id).map((p) => [p.ext_id, p]));
  const seenPupils = new Set();
  for (const p of roster.pupils) {
    const ext = extId(cfg, source, 'pupil', p.key);
    seenPupils.add(ext);
    const ex = pupilByExt.get(ext);
    const item = { ext, firstName: p.firstName, lastName: p.lastName, yearGroup: p.yearGroup, classExts: p.classKeys.map(classExt) };
    if (!ex) plan.pupils.add.push(item);
    else {
      const cur = db.all('SELECT c.ext_id FROM class_pupils cp JOIN classes c ON c.id = cp.class_id WHERE cp.pupil_id = ? AND c.ext_id IS NOT NULL', ex.id).map((r) => r.ext_id).sort().join(',');
      if (ex.first_name !== p.firstName || ex.last_name !== p.lastName || ex.year_group !== p.yearGroup || cur !== [...item.classExts].sort().join(',')) plan.pupils.update.push({ id: ex.id, ...item });
    }
  }
  for (const p of markLeavers ? pupils : []) {
    if (p.ext_id && !seenPupils.has(p.ext_id) && db.meta('ext:' + p.ext_id) === source) {
      plan.pupils.leave.push({ id: p.id, name: `${p.first_name} ${p.last_name.slice(0, 1)}.` });
    }
  }

  const staff = db.all("SELECT * FROM users WHERE school_id = ? AND role IN ('admin','teacher','support','specialist') AND status IN ('active','invited')", school.id);
  const staffByExt = new Map(staff.filter((s) => s.ext_id).map((s) => [s.ext_id, s]));
  const staffByEmail = new Map(staff.map((s) => [String(s.email).toLowerCase(), s]));
  const seenStaff = new Set();
  for (const s of roster.staff) {
    const ext = extId(cfg, source, 'staff', s.key);
    const ex = staffByExt.get(ext) || staffByEmail.get(s.email);
    const item = { ext, firstName: s.firstName, lastName: s.lastName, email: s.email, role: s.role, classExts: s.classKeys.map(classExt) };
    if (ex) seenStaff.add(ex.id);
    if (!ex) plan.staff.add.push(item);
    else plan.staff.update.push({ id: ex.id, ...item, role: ex.role });
  }
  for (const s of markLeavers ? staff : []) {
    if (s.ext_id && !seenStaff.has(s.id) && s.role !== 'admin' && db.get('SELECT value FROM meta WHERE key = ?', 'ext:' + s.ext_id)?.value === source) {
      plan.staff.leave.push({ id: s.id, name: `${s.first_name} ${s.last_name}` });
    }
  }

  const parents = db.all("SELECT * FROM users WHERE school_id = ? AND role = 'parent'", school.id);
  const parentByExt = new Map(parents.filter((p) => p.ext_id).map((p) => [p.ext_id, p]));
  const parentByEmail = new Map(parents.filter((p) => p.email).map((p) => [String(p.email).toLowerCase(), p])); // 1.39.0: a parent may have no address
  for (const c of roster.contacts) {
    const ext = extId(cfg, source, 'contact', c.key);
    const ex = parentByExt.get(ext) || parentByEmail.get(c.email);
    const item = { ext, firstName: c.firstName, lastName: c.lastName, email: c.email, lang: c.lang || school.default_lang, pupilExts: c.pupilKeys.map((k) => extId(cfg, source, 'pupil', k)) };
    if (!ex) plan.parents.add.push(item);
    else plan.parents.update.push({ id: ex.id, ...item });
  }

  plan.counts = {
    classesAdded: plan.classes.add.length, classesChanged: plan.classes.update.length,
    pupilsAdded: plan.pupils.add.length, pupilsChanged: plan.pupils.update.length, pupilsLeaving: plan.pupils.leave.length,
    staffAdded: plan.staff.add.length, staffLeaving: plan.staff.leave.length,
    parentsAdded: plan.parents.add.length,
  };
  return plan;
}

function newPupilSecrets(cfg) {
  const pics = randomPictures();
  return { picture_hash: hashPicture(pics.join('-')), picture_enc: encryptText(cfg.secret, 'picture', pics.join('-')), home_code: randomToken(12) };
}

export async function applyPlan(app, db, school, plan, { sendInvites = true, demoFiles, packDir } = {}) {
  const cfg = app.cfg;
  const remember = (ext) => db.meta('ext:' + ext, plan.source);
  const classIdByExt = () => new Map(db.all('SELECT id, ext_id FROM classes WHERE school_id = ? AND ext_id IS NOT NULL', school.id).map((c) => [c.ext_id, c.id]));
  const invites = [];
  db.tx(() => {
    for (const c of plan.classes.add) {
      db.run('INSERT INTO classes(school_id, name, year_group, qr_token, approval_required, ext_id) VALUES (?,?,?,?,?,?)', school.id, c.name, c.yearGroup || '', randomToken(16), school.approval_default, c.ext);
    }
    for (const c of plan.classes.update) db.run('UPDATE classes SET name = ?, year_group = ?, ext_id = ?, archived = 0 WHERE id = ?', c.name, c.yearGroup || '', c.ext, c.id);
    const cmap = classIdByExt();
    const setClasses = (table, col, userId, exts) => {
      db.run(`DELETE FROM ${table} WHERE ${col} = ? AND class_id IN (SELECT id FROM classes WHERE school_id = ? AND ext_id IS NOT NULL)`, userId, school.id);
      for (const e of exts) { const cid = cmap.get(e); if (cid) db.run(`INSERT OR IGNORE INTO ${table}(class_id, ${col}) VALUES (?,?)`, cid, userId); }
    };
    for (const p of plan.pupils.add) {
      const s = newPupilSecrets(cfg);
      const id = db.insert("INSERT INTO users(school_id, role, first_name, last_name, year_group, ext_id, avatar, picture_hash, picture_enc, home_code, lang) VALUES (?,'pupil',?,?,?,?,?,?,?,?,?)",
        school.id, p.firstName, p.lastName, p.yearGroup, p.ext, AVATARS[secureInt(0, AVATARS.length)], s.picture_hash, s.picture_enc, s.home_code, school.default_lang);
      setClasses('class_pupils', 'pupil_id', id, p.classExts);
      remember(p.ext);
    }
    for (const p of plan.pupils.update) {
      db.run('UPDATE users SET first_name = ?, last_name = ?, year_group = ? WHERE id = ?', p.firstName, p.lastName, p.yearGroup, p.id);
      setClasses('class_pupils', 'pupil_id', p.id, p.classExts);
    }
    for (const s of plan.staff.add) {
      const id = db.insert("INSERT INTO users(school_id, role, first_name, last_name, email, ext_id, status, lang) VALUES (?,?,?,?,?,?,'invited',?)",
        school.id, s.role, s.firstName, s.lastName, s.email, s.ext, school.default_lang);
      setClasses('class_staff', 'user_id', id, s.classExts);
      remember(s.ext);
      invites.push(id);
    }
    for (const s of plan.staff.update) {
      db.run('UPDATE users SET first_name = ?, last_name = ?, ext_id = ? WHERE id = ?', s.firstName, s.lastName, s.ext, s.id);
      setClasses('class_staff', 'user_id', s.id, s.classExts);
      remember(s.ext);
    }
    for (const s of plan.staff.leave) {
      db.run("UPDATE users SET status = 'left', delete_after = ? WHERE id = ?", addDays(now(), school.staff_grace_days), s.id);
      db.run('DELETE FROM sessions WHERE user_id = ?', s.id);
    }
    const pupilByExt = new Map(db.all("SELECT id, ext_id FROM users WHERE school_id = ? AND role = 'pupil' AND ext_id IS NOT NULL", school.id).map((p) => [p.ext_id, p.id]));
    const link = (parentId, exts) => {
      const ids = exts.map((e) => pupilByExt.get(e)).filter(Boolean);
      db.run("DELETE FROM parent_links WHERE parent_id = ? AND pupil_id IN (SELECT id FROM users WHERE school_id = ? AND ext_id IS NOT NULL)", parentId, school.id);
      for (const id of ids) db.run('INSERT OR IGNORE INTO parent_links(parent_id, pupil_id) VALUES (?,?)', parentId, id);
    };
    for (const p of plan.parents.add) {
      const id = db.insert("INSERT INTO users(school_id, role, first_name, last_name, email, ext_id, status, lang) VALUES (?,'parent',?,?,?,?,'invited',?)",
        school.id, p.firstName, p.lastName, p.email, p.ext, p.lang);
      link(id, p.pupilExts);
      remember(p.ext);
      invites.push(id);
    }
    for (const p of plan.parents.update) { db.run('UPDATE users SET ext_id = ? WHERE id = ?', p.ext, p.id); link(p.id, p.pupilExts); remember(p.ext); }
  });
  for (const p of plan.pupils.leave) {
    const pupil = db.get('SELECT * FROM users WHERE id = ?', p.id);
    if (pupil && pupil.status === 'active') await startLeaving(app, db, pupil, { demoFiles, packDir, sendEmail: !packDir });
  }
  if (sendInvites) {
    for (const id of invites) {
      const u = db.get('SELECT * FROM users WHERE id = ?', id);
      if (u?.email) await sendInvite(app, db, u, school);
    }
  }
  const result = { at: now(), ...plan.counts };
  db.run('INSERT INTO audit(school_id, action, target) VALUES (?,?,?)', school.id, 'roster_sync_' + plan.source, JSON.stringify(plan.counts));
  return result;
}
