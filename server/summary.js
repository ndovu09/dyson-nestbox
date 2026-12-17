// Friday summary email for families (1.9.0). For each child: how much work families can see this
// week, feedback and next steps, and the best piece of work. Families can switch it off in Settings.
// A picture of the best work is only included when the family turned that on themselves, because a
// picture in an email leaves Dyson-Nestbox (it then sits in the family's mailbox).
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { featureOn } from './features.js';
import { compose, tr } from './mail.js';
import { postIssues, consentState } from './consent.js';
import { childIds } from './notify.js';

const MAX_PICTURE = 1.5 * 1024 * 1024;

export async function sendWeeklySummaries(app, at = new Date()) {
  const { db, cfg, mailer } = app;
  const since = new Date(at.getTime() - 7 * 86400000).toISOString();
  let sent = 0;
  const parents = db.all("SELECT * FROM users WHERE role = 'parent' AND status = 'active' AND email IS NOT NULL AND weekly_summary = 1 AND digest != 'none'");
  for (const u of parents) {
    const school = db.get('SELECT * FROM schools WHERE id = ?', u.school_id);
    if (!school || !featureOn(school, 'weekly_summary')) continue; // 1.16.2: the admin can switch the summary off
    const lines = [];
    let image = null;
    for (const kid of childIds(db, u.id)) {
      const child = db.get("SELECT * FROM users WHERE id = ? AND status = 'active'", kid);
      if (!child) continue;
      const posts = db.all(`SELECT p.*, a.title AS task FROM posts p LEFT JOIN assignments a ON a.id = p.assignment_id
        WHERE p.pupil_id = ? AND p.status = 'approved' AND p.staff_only = 0 AND COALESCE(p.approved_at, p.created_at) >= ? ORDER BY p.starred DESC, p.created_at DESC`, kid, since)
        .filter((p) => !postIssues(db, school, p).length);
      const ids = posts.map((p) => p.id);
      const q = (sql) => (ids.length ? db.get(sql.replace('IDS', ids.map(() => '?').join(',')), ...ids).n : 0);
      const feedback = q('SELECT COUNT(*) AS n FROM feedback WHERE post_id IN (IDS)');
      const steps = db.get(`SELECT COUNT(*) AS n FROM feedback f JOIN posts p ON p.id = f.post_id WHERE p.pupil_id = ? AND f.next_step = 1 AND f.created_at >= ? AND p.status = 'approved' AND p.staff_only = 0`, kid, since).n;
      const vv = app.vocabFor ? app.vocabFor(db, kid, []) : null;
      if (!posts.length && !steps && !vv?.week.words) continue;
      lines.push(tr(u.lang, 'weekly_child', { name: child.first_name, work: posts.length, feedback, steps }));
      const best = posts[0];
      // 1.11.0: a line about French practice, with one word to try at home
      const v = app.vocabFor ? app.vocabFor(db, kid, []) : null;
      if (v?.week.words) lines.push(tr(u.lang, 'weekly_vocab', { name: child.first_name, n: v.week.words, word: v.week.lastWord }));
      if (best) lines.push(tr(u.lang, 'weekly_best', { name: child.first_name, title: best.task || best.body?.slice(0, 60) || tr(u.lang, 'weekly_untitled') }));
      // The picture: the first image of the best work that has one (photos only if the family allows photos).
      if (!image && u.weekly_picture && consentState(db, school, kid).allowed.photos) {
        for (const p of posts) {
          const f = db.get(`SELECT f.* FROM post_files pf JOIN files f ON f.id = pf.file_id WHERE pf.post_id = ? AND f.mime IN ('image/jpeg','image/png') AND f.size <= ? ORDER BY pf.position LIMIT 1`, p.id, MAX_PICTURE);
          const data = f && app.files.readAll(f);
          if (data) { image = { cid: 'best-work', mime: f.mime, data, alt: tr(u.lang, 'weekly_best_alt', { name: child.first_name }) }; break; }
        }
      }
    }
    if (!lines.length) continue;
    const mail = compose({
      lang: u.lang, school: school.name, name: u.first_name,
      subject: tr(u.lang, 'weekly_subject', { school: school.name }),
      lines: [tr(u.lang, 'weekly_intro'), ...lines],
      button: { label: tr(u.lang, 'notify_button'), url: cfg.baseUrl + '/' },
      image: image ? { cid: image.cid, alt: image.alt, note: tr(u.lang, 'weekly_picture_note') } : null,
    });
    try {
      await mailer.send({ to: u.email, ...mail, images: image ? [image] : [], schoolId: u.school_id });
      sent++;
    } catch (e) { console.error('weekly summary failed', e.message); }
  }
  return sent;
}
