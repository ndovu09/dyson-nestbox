// Data lifecycle: Hatch packs, year end, timed deletion, reminders and backups.
// SPDX-License-Identifier: EUPL-1.2
import fs from 'node:fs';
import path from 'node:path';
import { ZipWriter } from './zip.js';
import { now, addDays } from './db.js';
import { randomToken, sha256, encrypt, decrypt } from './security.js';
import { compose, tr } from './mail.js';
import { pupilName } from './perms.js';
import { masteryLevels } from './routes/times.js';
import { standardInfo } from './routes/standards.js';

const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'audio/webm': 'webm', 'audio/ogg': 'ogg', 'audio/mp4': 'm4a', 'audio/mpeg': 'mp3', 'audio/wav': 'wav', 'video/mp4': 'mp4', 'video/webm': 'webm', 'video/quicktime': 'mov', 'application/pdf': 'pdf', 'image/svg+xml': 'svg' };

const VIEWER_TEXT = {
  en: { title: 'My nest', work: 'Work', feedback: 'Feedback', quizzes: 'Quizzes', score: 'Score', task: 'Task', made: 'Made with Dyson Nestbox', note: 'This pack belongs to your family. Nothing in it is online, so you can keep it safely on your own computer.', none: 'Nothing here yet.', spelling: 'Spelling', best: 'Best test', games: 'Games played', practice: 'Practice', updated: 'Last practised', times: 'Times tables', speed: 'Best speed (right answers a minute)', known: 'Facts known well', tricky: 'Still tricky', goals: 'Learning goals', levels: ['Not yet', 'Working towards', 'Met', 'Exceeding'] },
  fr: { title: 'Mon nid', work: 'Travaux', feedback: 'Commentaires', quizzes: 'Quiz', score: 'Score', task: 'Consigne', made: 'Créé avec Dyson Nestbox', note: 'Ce pack appartient à votre famille. Rien n’est en ligne : vous pouvez le garder en sécurité sur votre ordinateur.', none: 'Rien pour l’instant.', spelling: 'Orthographe', best: 'Meilleur test', games: 'Jeux joués', practice: 'Entraînement', updated: 'Dernier entraînement', times: 'Tables de multiplication', speed: 'Meilleure vitesse (bonnes réponses par minute)', known: 'Calculs bien connus', tricky: 'Encore difficiles', goals: 'Objectifs d’apprentissage', levels: ['Pas encore', 'En progrès', 'Atteint', 'Dépassé'] },
  de: { title: 'Mein Nest', work: 'Arbeiten', feedback: 'Rückmeldungen', quizzes: 'Quiz', score: 'Punkte', task: 'Aufgabe', made: 'Erstellt mit Dyson Nestbox', note: 'Dieses Paket gehört Ihrer Familie. Nichts davon ist online – Sie können es sicher auf Ihrem Computer aufbewahren.', none: 'Noch nichts hier.', spelling: 'Rechtschreibung', best: 'Bester Test', games: 'Gespielte Spiele', practice: 'Üben', updated: 'Zuletzt geübt', times: 'Einmaleins', speed: 'Beste Geschwindigkeit (richtige Antworten pro Minute)', known: 'Gut gekonnte Aufgaben', tricky: 'Noch schwierig', goals: 'Lernziele', levels: ['Noch nicht', 'Auf dem Weg', 'Erreicht', 'Übertroffen'] },
  lb: { title: 'Mäin Nascht', work: 'Aarbechten', feedback: 'Feedback', quizzes: 'Quizzen', score: 'Punkten', task: 'Aufgab', made: 'Gemaach mat Dyson Nestbox', note: 'Dëse Pak gehéiert Ärer Famill. Näischt dovun ass online – Dir kënnt en sécher op Ärem Computer halen.', none: 'Nach näischt hei.', spelling: 'Rechtschreiwung', best: 'Beschten Test', games: 'Gespillt Spiller', practice: 'Üben', updated: 'Fir d’lescht geüübt', times: 'Eemol-Eens', speed: 'Bescht Vitess (richteg Äntwerten an der Minutt)', known: 'Gutt gekonnt Rechnungen', tricky: 'Nach schwiereg', goals: 'Léierziler', levels: ['Nach net', 'Um Wee', 'Erreecht', 'Iwwertraff'] },
};

function viewerHtml(data, lang) {
  const json = JSON.stringify({ data, text: VIEWER_TEXT, lang }).replace(/</g, '\\u003c');
  return `<!doctype html>
<html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Dyson Nestbox – ${data.pupil.replace(/[<>&"]/g, '')}</title>
<style>
body{margin:0;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;background:#FFF4DE;color:#3B2414}
header{background:#7E4828;color:#fff;padding:20px}header h1{margin:0;font-size:26px}header p{margin:4px 0 0;opacity:.9}
nav{display:flex;gap:6px;padding:10px 20px;background:#F3E3C3}nav button{border:0;background:#fff;border-radius:8px;padding:8px 12px;font-size:15px;cursor:pointer}nav button.on{background:#3B2414;color:#fff}
main{max-width:860px;margin:0 auto;padding:20px}.card{background:#fff;border-radius:14px;padding:16px;margin:0 0 16px;box-shadow:0 1px 2px rgba(0,0,0,.08)}
.meta{font-size:13px;color:#7a6250}.media img,.media video{max-width:100%;border-radius:10px;display:block;margin:8px 0}.media audio{width:100%;margin:8px 0}
.fb{background:#FFF4DE;border-radius:10px;padding:8px 12px;margin-top:8px}.note{font-size:14px;color:#7a6250}h2{font-size:20px}
.body{white-space:pre-wrap}footer{text-align:center;padding:20px;font-size:13px;color:#7a6250}
</style></head><body>
<header><h1 id="h"></h1><p id="sub"></p></header>
<nav id="langs"></nav>
<main id="m"></main><footer id="f"></footer>
<script type="application/json" id="d">${json}</script>
<script>
(function(){var all=JSON.parse(document.getElementById('d').textContent);var d=all.data,lang=all.lang;
function T(k){return (all.text[lang]||all.text.en)[k];}
function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e;}
function fmt(s){try{return new Date(s).toLocaleDateString(lang==='lb'?'lb-LU':lang,{year:'numeric',month:'long',day:'numeric'});}catch(e){return s;}}
function media(f){if(/^image/.test(f.mime)){var i=el('img');i.src=f.path;i.alt='';return i;}if(/^audio/.test(f.mime)){var a=el('audio');a.controls=true;a.src=f.path;return a;}if(/^video/.test(f.mime)){var v=el('video');v.controls=true;v.src=f.path;v.setAttribute('playsinline','');return v;}var l=el('a',null,f.name||f.path);l.href=f.path;return l;}
function render(){document.documentElement.lang=lang;document.getElementById('h').textContent=d.avatar+' '+d.pupil+' – '+T('title');document.getElementById('sub').textContent=d.school+' · '+d.classes.join(', ')+' · '+fmt(d.created);
var nav=document.getElementById('langs');nav.innerHTML='';['en','fr','de','lb'].forEach(function(l){var b=el('button',l===lang?'on':'',l.toUpperCase());b.onclick=function(){lang=l;render();};nav.appendChild(b);});
var m=document.getElementById('m');m.innerHTML='';var n=el('p','note',T('note'));m.appendChild(n);
m.appendChild(el('h2',null,T('work')));if(!d.posts.length)m.appendChild(el('p',null,T('none')));
d.posts.forEach(function(p){var c=el('div','card');c.appendChild(el('div','meta',fmt(p.date)+(p.task?' · '+T('task')+': '+p.task:'')));if(p.body)c.appendChild(el('p','body',p.body));var md=el('div','media');p.files.forEach(function(f){md.appendChild(media(f));});c.appendChild(md);
p.feedback.forEach(function(f){var b=el('div','fb');b.appendChild(el('div','meta',T('feedback')+' · '+f.from));if(f.sticker||f.body)b.appendChild(el('div',null,(f.sticker?f.sticker+' ':'')+(f.body||'')));if(f.audio)b.appendChild(media(f.audio));c.appendChild(b);});m.appendChild(c);});
if(d.quizzes.length){m.appendChild(el('h2',null,T('quizzes')));d.quizzes.forEach(function(q){var c=el('div','card');c.appendChild(el('strong',null,q.title));c.appendChild(el('div','meta',fmt(q.date)+' · '+T('score')+': '+q.score+' / '+q.max));m.appendChild(c);});}
if(d.spelling&&d.spelling.length){m.appendChild(el('h2',null,T('spelling')));d.spelling.forEach(function(s){var c=el('div','card');c.appendChild(el('strong',null,s.title));c.appendChild(el('div','meta',(s.week?fmt(s.week)+' · ':'')+(s.best?T('best')+': '+s.best.score+' / '+s.best.max+' · ':'')+T('games')+': '+s.games));c.appendChild(el('p',null,s.words.join(' · ')));m.appendChild(c);});}
if(d.practice&&d.practice.length){m.appendChild(el('h2',null,T('practice')));d.practice.forEach(function(p){var c=el('div','card');c.appendChild(el('strong',null,p.app));var parts=[];for(var k in p.summary)parts.push(k+': '+p.summary[k]);if(parts.length)c.appendChild(el('p',null,parts.join(' · ')));c.appendChild(el('div','meta',T('updated')+': '+fmt(p.updated)));m.appendChild(c);});}
if(d.goals&&d.goals.length){m.appendChild(el('h2',null,T('goals')));var gc=el('div','card');d.goals.forEach(function(g){var p=el('p',null,(g.code?g.code+' – ':'')+g.text);p.appendChild(el('div','meta',T('levels')[g.level]+(g.task?' · '+g.task:'')+' · '+fmt(g.date)));gc.appendChild(p);});m.appendChild(gc);}
if(d.times){m.appendChild(el('h2',null,T('times')));var tc=el('div','card');tc.appendChild(el('div','meta',T('games')+': '+d.times.games+' · '+T('speed')+': '+d.times.bestRate+' · '+T('known')+': '+d.times.known));if(d.times.tricky.length)tc.appendChild(el('p',null,T('tricky')+': '+d.times.tricky.join(', ')));m.appendChild(tc);}
document.getElementById('f').textContent='🐔 '+T('made');}
render();})();
</script></body></html>`;
}

// Build one Hatch pack ZIP for a pupil. Returns the file path.
export function buildPack(app, db, pupil, lang = 'en', demoFiles = null, packDir = null) {
  const school = db.get('SELECT * FROM schools WHERE id = ?', pupil.school_id);
  const classes = db.all('SELECT c.name FROM classes c JOIN class_pupils cp ON cp.class_id = c.id WHERE cp.pupil_id = ?', pupil.id).map((c) => c.name);
  const dir = packDir ?? path.join(app.cfg.dataDir, 'packs', String(pupil.school_id));
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  const out = path.join(dir, randomToken(18) + '.zip');
  const zip = new ZipWriter(out);
  const used = new Map();
  const addFile = (fileId) => {
    if (!fileId) return null;
    if (used.has(fileId)) return used.get(fileId);
    const f = db.get('SELECT * FROM files WHERE id = ?', fileId);
    if (!f) return null;
    let buf = null;
    if (f.path.startsWith('mem:')) buf = demoFiles?.get(f.id) ?? null;
    else if (fs.existsSync(f.path)) buf = fs.readFileSync(f.path);
    if (!buf) return null;
    const name = `media/${String(used.size + 1).padStart(4, '0')}.${EXT[f.mime] || 'bin'}`;
    zip.add(name, buf, { compress: false });
    const entry = { path: name, mime: f.mime, name: f.name };
    used.set(fileId, entry);
    return entry;
  };
  const posts = db.all("SELECT p.*, a.title AS task FROM posts p LEFT JOIN assignments a ON a.id = p.assignment_id WHERE p.pupil_id = ? AND p.status != 'returned' ORDER BY p.created_at", pupil.id);
  const data = {
    pupil: pupilName(pupil), avatar: pupil.avatar, school: school?.name || '', classes, created: now(),
    posts: posts.map((p) => ({
      date: p.created_at, kind: p.kind, body: p.body, task: p.task || '',
      files: db.all('SELECT file_id FROM post_files WHERE post_id = ? ORDER BY position', p.id).map((r) => addFile(r.file_id)).filter(Boolean),
      feedback: db.all('SELECT f.*, u.first_name, u.last_name FROM feedback f LEFT JOIN users u ON u.id = f.author_id WHERE f.post_id = ? ORDER BY f.created_at', p.id)
        .map((f) => ({ from: f.first_name ? `${f.first_name} ${f.last_name}`.trim() : '', body: f.body, sticker: f.sticker, audio: addFile(f.audio_file) })),
    })),
    quizzes: db.all('SELECT q.title, a.score, a.max, a.created_at FROM quiz_attempts a JOIN quizzes q ON q.id = a.quiz_id WHERE a.pupil_id = ? ORDER BY a.created_at', pupil.id)
      .map((q) => ({ title: q.title, score: q.score, max: q.max, date: q.created_at })),
    spelling: db.all('SELECT DISTINCT l.* FROM spelling_lists l JOIN spelling_attempts a ON a.list_id = l.id WHERE a.pupil_id = ? ORDER BY COALESCE(l.week_of, l.created_at)', pupil.id).map((l) => {
      const best = db.get("SELECT score, max FROM spelling_attempts WHERE list_id = ? AND pupil_id = ? AND mode = 'test' ORDER BY score * 1.0 / MAX(max, 1) DESC, id DESC LIMIT 1", l.id, pupil.id);
      return {
        title: l.title, week: l.week_of, best: best || null,
        games: db.get("SELECT COUNT(*) AS n FROM spelling_attempts WHERE list_id = ? AND pupil_id = ? AND mode != 'test'", l.id, pupil.id).n,
        words: db.all('SELECT word FROM spelling_words WHERE list_id = ? ORDER BY position', l.id).map((w) => w.word),
      };
    }),
    practice: db.all('SELECT app, summary, updated_at FROM practice_progress WHERE pupil_id = ? ORDER BY app', pupil.id).map((p) => ({
      app: app.practiceApps?.get(p.app)?.name?.[lang] || app.practiceApps?.get(p.app)?.name?.en || p.app,
      summary: (() => { try { return JSON.parse(p.summary); } catch { return {}; } })(), updated: p.updated_at,
    })),
    goals: db.all('SELECT standard, level, task_title, marked_at FROM standard_marks WHERE pupil_id = ? ORDER BY marked_at', pupil.id).map((m) => {
      const info = standardInfo(db, pupil.school_id, m.standard);
      return { code: info.code, text: typeof info.text === 'object' ? info.text[lang] || info.text.en : info.text, level: m.level, task: m.task_title, date: m.marked_at };
    }),
    times: (() => {
      const rows = db.all('SELECT items, rate FROM times_attempts WHERE pupil_id = ? ORDER BY id DESC LIMIT 200', pupil.id);
      if (!rows.length) return null;
      const levels = masteryLevels(rows.slice(0, 120).flatMap((r) => JSON.parse(r.items || '[]')));
      const best = Math.max(0, ...rows.map((r) => r.rate || 0));
      return { games: rows.length, bestRate: best, known: Object.values(levels).filter((v) => v >= 2).length,
        tricky: Object.entries(levels).filter(([, v]) => v === -1).map(([k]) => k.replace('x', ' × ')) };
    })(),
  };
  zip.add('index.html', viewerHtml(data, lang));
  zip.add('data.json', JSON.stringify({ format: 'dyson-nestbox-hatch-pack', version: 1, ...data }, null, 2));
  zip.add('README.txt', 'Open index.html in any web browser to see this portfolio. data.json holds the same information in a machine-readable format (GDPR Art. 20).\n');
  zip.close();
  return out;
}

// Start the pack-then-delete flow for a pupil (year end or leaving mid-year).
export async function startLeaving(app, db, pupil, { days, demoFiles, packDir, sendEmail = true } = {}) {
  const school = db.get('SELECT * FROM schools WHERE id = ?', pupil.school_id);
  const keepDays = days ?? school.download_days;
  const expires = addDays(now(), keepDays);
  const parents = db.all("SELECT u.* FROM parent_links l JOIN users u ON u.id = l.parent_id WHERE l.pupil_id = ? AND u.status IN ('active','invited')", pupil.id);
  const langs = parents.map((p) => p.lang);
  const file = buildPack(app, db, pupil, langs[0] || school.default_lang, demoFiles, packDir);
  const tokens = [];
  for (const parent of parents) {
    const token = randomToken(32);
    db.run('INSERT INTO packs(school_id, pupil_id, parent_id, label, token_hash, path, expires_at, max_downloads) VALUES (?,?,?,?,?,?,?,?)',
      pupil.school_id, pupil.id, parent.id, pupilName(pupil), sha256(token), file, expires, school.max_downloads);
    tokens.push({ parent, token });
  }
  if (school.archive_copy || !parents.length) {
    const token = randomToken(32);
    db.run('INSERT INTO packs(school_id, pupil_id, parent_id, label, token_hash, path, expires_at, max_downloads) VALUES (?,?,?,?,?,?,?,?)',
      pupil.school_id, pupil.id, null, pupilName(pupil), sha256(token), file, expires, 5);
  }
  db.run("UPDATE users SET status = 'leaving', delete_after = ? WHERE id = ?", expires, pupil.id);
  db.run("DELETE FROM sessions WHERE user_id = ?", pupil.id);
  const date = new Date(expires).toISOString().slice(0, 10);
  for (const { parent, token } of sendEmail ? tokens : []) {
    if (!parent.email) continue;
    const mail = compose({
      lang: parent.lang, school: school.name, name: parent.first_name,
      subject: tr(parent.lang, 'pack_subject', { pupil: pupil.first_name }),
      lines: [tr(parent.lang, 'pack_body', { pupil: pupil.first_name }), tr(parent.lang, 'pack_deadline', { pupil: pupil.first_name, date })],
      button: { label: tr(parent.lang, 'pack_button'), url: `${app.cfg.baseUrl}/pack/${token}` },
    });
    await app.mailer.send({ to: parent.email, ...mail }).catch((e) => console.error('pack mail failed', e.message));
  }
  return { file, expires, parents: tokens.length };
}

// Delete everything about a pupil, files first.
export function erasePupil(app, db, pupilId) {
  const paths = db.all(`SELECT DISTINCT f.path FROM files f WHERE f.owner_id = ?
      OR f.id IN (SELECT pf.file_id FROM post_files pf JOIN posts p ON p.id = pf.post_id WHERE p.pupil_id = ?)
      OR f.id IN (SELECT fb.audio_file FROM feedback fb JOIN posts p ON p.id = fb.post_id WHERE p.pupil_id = ?)
      OR f.id IN (SELECT af.file_id FROM attempt_files af JOIN quiz_attempts a ON a.id = af.attempt_id WHERE a.pupil_id = ?)`, pupilId, pupilId, pupilId, pupilId).map((r) => r.path);
  db.tx(() => {
    db.run(`DELETE FROM files WHERE owner_id = ?
      OR id IN (SELECT pf.file_id FROM post_files pf JOIN posts p ON p.id = pf.post_id WHERE p.pupil_id = ?)
      OR id IN (SELECT fb.audio_file FROM feedback fb JOIN posts p ON p.id = fb.post_id WHERE p.pupil_id = ?)
      OR id IN (SELECT af.file_id FROM attempt_files af JOIN quiz_attempts a ON a.id = af.attempt_id WHERE a.pupil_id = ?)`, pupilId, pupilId, pupilId, pupilId);
    db.run("DELETE FROM users WHERE id = ? AND role = 'pupil'", pupilId);
  });
  return app.files.removePaths(paths);
}

export function eraseUser(app, db, userId) {
  const paths = db.all('SELECT path FROM files WHERE owner_id = ?', userId).map((r) => r.path);
  db.run('DELETE FROM files WHERE owner_id = ?', userId);
  db.run('DELETE FROM users WHERE id = ?', userId);
  return app.files.removePaths(paths);
}

// Year end for one school: packs for every pupil (unless carry-over is on), then
// messages and announcements are cleared.
export async function runYearEnd(app, db, school, { demoFiles, packDir, sendEmail = true } = {}) {
  let n = 0;
  if (!school.carry_over) {
    const pupils = db.all("SELECT * FROM users WHERE school_id = ? AND role = 'pupil' AND status = 'active'", school.id);
    for (const p of pupils) { await startLeaving(app, db, p, { demoFiles, packDir, sendEmail }); n++; }
  }
  db.run('DELETE FROM announcements WHERE school_id = ?', school.id);
  db.run('UPDATE schools SET year_state = ? WHERE id = ?', 'packs_sent', school.id);
  db.run('INSERT INTO deletion_log(school_id, summary) VALUES (?,?)', school.id, `Year end: ${n} Hatch packs created; announcements cleared.`);
  return n;
}

// Runs every hour: removes everything whose time is up.
export function sweep(app, db = app.db) {
  const t = now();
  const perSchool = new Map();
  const count = (sid, key, n = 1) => { if (!n) return; const m = perSchool.get(sid) || {}; m[key] = (m[key] || 0) + n; perSchool.set(sid, m); };

  for (const p of db.all("SELECT id, school_id FROM users WHERE role = 'pupil' AND status = 'leaving' AND delete_after IS NOT NULL AND delete_after <= ?", t)) {
    erasePupil(app, db, p.id); count(p.school_id, 'pupil records');
  }
  for (const pk of db.all('SELECT * FROM packs WHERE expires_at <= ?', t)) {
    const stillUsed = db.get('SELECT COUNT(*) AS n FROM packs WHERE path = ? AND id != ? AND expires_at > ?', pk.path, pk.id, t).n;
    if (!stillUsed) app.files.removePaths([pk.path]);
    db.run('DELETE FROM packs WHERE id = ?', pk.id); count(pk.school_id, 'Hatch pack links');
  }
  for (const s of db.all("SELECT id, school_id FROM users WHERE status = 'left' AND delete_after IS NOT NULL AND delete_after <= ?", t)) {
    eraseUser(app, db, s.id); count(s.school_id, 'staff accounts');
  }
  for (const p of db.all(`SELECT u.id, u.school_id FROM users u WHERE u.role = 'parent'
      AND NOT EXISTS (SELECT 1 FROM parent_links l WHERE l.parent_id = u.id)
      AND NOT EXISTS (SELECT 1 FROM packs k WHERE k.parent_id = u.id)
      AND u.created_at <= ?`, addDays(t, -14))) {
    eraseUser(app, db, p.id); count(p.school_id, 'parent accounts');
  }
  for (const s of db.all('SELECT * FROM schools')) {
    const cutoff = addDays(t, -s.message_retention_days);
    const r = db.run('DELETE FROM messages WHERE created_at <= ? AND thread_id IN (SELECT id FROM threads WHERE school_id = ?)', cutoff, s.id);
    count(s.id, 'messages', Number(r.changes));
    db.run('DELETE FROM threads WHERE school_id = ? AND NOT EXISTS (SELECT 1 FROM messages m WHERE m.thread_id = threads.id) AND created_at <= ?', s.id, cutoff);
    const a = db.run('DELETE FROM announcements WHERE school_id = ? AND created_at <= ?', s.id, cutoff);
    count(s.id, 'announcements', Number(a.changes));
    db.run("DELETE FROM concerns WHERE school_id = ? AND status = 'closed' AND created_at <= ?", s.id, addDays(t, -90));
  }
  // Orphaned files (for example a draft upload that was never posted) after 2 days.
  const orphans = db.all(`SELECT id, path, school_id FROM files f WHERE created_at <= ? AND purpose LIKE 'post_%'
      AND NOT EXISTS (SELECT 1 FROM post_files pf WHERE pf.file_id = f.id)`, addDays(t, -2));
  if (orphans.length) {
    app.files.removePaths(orphans.map((o) => o.path));
    for (const o of orphans) db.run('DELETE FROM files WHERE id = ?', o.id);
  }
  // Teacher recordings and pictures no longer used by any task or spelling list.
  const unused = db.all(`SELECT id, path FROM files f WHERE created_at <= ? AND purpose IN ('spelling_audio', 'instruction_audio', 'instruction_image')
      AND NOT EXISTS (SELECT 1 FROM spelling_words w WHERE w.audio_file = f.id)
      AND NOT EXISTS (SELECT 1 FROM assignments a WHERE a.audio_file = f.id OR a.image_file = f.id)`, addDays(t, -2))
    .concat(db.all(`SELECT id, path FROM files f WHERE created_at <= ? AND purpose IN ('template_audio', 'template_image')
      AND NOT EXISTS (SELECT 1 FROM library_items l WHERE l.audio_file = f.id OR l.image_file = f.id)`, addDays(t, -2)));
  if (unused.length) {
    app.files.removePaths(unused.map((o) => o.path));
    for (const o of unused) db.run('DELETE FROM files WHERE id = ?', o.id);
  }
  db.run('DELETE FROM sessions WHERE expires_at <= ?', t);
  db.run('DELETE FROM tokens WHERE expires_at <= ? OR (used = 1 AND expires_at <= ?)', addDays(t, -1), t);
  db.run('DELETE FROM outbox WHERE sent_at IS NOT NULL AND sent_at <= ?', addDays(t, -30));
  db.run('DELETE FROM audit WHERE created_at <= ?', addDays(t, -365));
  db.run('DELETE FROM deletion_log WHERE created_at <= ?', addDays(t, -730));
  // Emails written to the outbox folder (when no SMTP server is set) after 14 days.
  const ob = path.join(app.cfg.dataDir, 'outbox');
  if (fs.existsSync(ob)) {
    for (const f of fs.readdirSync(ob)) {
      const fp = path.join(ob, f);
      try { if (Date.now() - fs.statSync(fp).mtimeMs > 14 * 86400000) fs.unlinkSync(fp); } catch {}
    }
  }
  for (const [sid, m] of perSchool) {
    db.run('INSERT INTO deletion_log(school_id, summary) VALUES (?,?)', sid, 'Deleted: ' + Object.entries(m).map(([k, v]) => `${v} ${k}`).join(', '));
  }
  return Object.fromEntries(perSchool);
}

export async function sendReminders(app, db = app.db) {
  const t = Date.now();
  const due = db.all(`SELECT k.*, u.email, u.lang, u.first_name AS parent_name, s.name AS school_name FROM packs k
    JOIN users u ON u.id = k.parent_id JOIN schools s ON s.id = k.school_id
    WHERE k.downloads = 0 AND k.expires_at > ? AND ((k.reminded = 0 AND k.expires_at <= ?) OR (k.reminded = 1 AND k.expires_at <= ?))
      AND NOT EXISTS (SELECT 1 FROM packs o WHERE o.parent_id = k.parent_id AND o.pupil_id = k.pupil_id AND o.downloads > 0)`,
  new Date(t).toISOString(),
  new Date(t + 7 * 86400000).toISOString(), new Date(t + 86400000).toISOString());
  for (const k of due) {
    if (!k.email) continue;
    // Tokens are only stored hashed, so the reminder carries a fresh link; the old link keeps working.
    const token = randomToken(32);
    db.run('INSERT INTO packs(school_id, pupil_id, parent_id, label, token_hash, path, expires_at, max_downloads, reminded) VALUES (?,?,?,?,?,?,?,?,?)',
      k.school_id, k.pupil_id, k.parent_id, k.label, sha256(token), k.path, k.expires_at, k.max_downloads, k.reminded + 1);
    db.run('UPDATE packs SET reminded = 99 WHERE id = ?', k.id);
    const name = k.label.split(' ')[0];
    const mail = compose({
      lang: k.lang, school: k.school_name, name: k.parent_name,
      subject: tr(k.lang, 'reminder_subject', { pupil: name }),
      lines: [tr(k.lang, 'pack_deadline', { pupil: name, date: k.expires_at.slice(0, 10) })],
      button: { label: tr(k.lang, 'pack_button'), url: `${app.cfg.baseUrl}/pack/${token}` },
    });
    await app.mailer.send({ to: k.email, ...mail }).catch((e) => console.error('reminder failed', e.message));
  }
  return due.length;
}

// Encrypted database backup. Uploaded files should be backed up separately (see docs).
export function backup(app) {
  const dir = app.cfg.backupDir;
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const tmp = path.join(dir, `.tmp-${stamp}.sqlite`);
  app.db.exec(`VACUUM INTO '${tmp.replace(/'/g, "''")}'`);
  const enc = encrypt(app.cfg.secret, 'backup', fs.readFileSync(tmp));
  fs.unlinkSync(tmp);
  const out = path.join(dir, `nestbox-${stamp}.sqlite.enc`);
  fs.writeFileSync(out, enc, { mode: 0o600 });
  const cutoff = Date.now() - app.cfg.backupDays * 86400000;
  for (const f of fs.readdirSync(dir)) {
    if (!f.startsWith('nestbox-')) continue;
    const fp = path.join(dir, f);
    if (fs.statSync(fp).mtimeMs < cutoff) fs.unlinkSync(fp);
  }
  return out;
}
export function decryptBackup(cfg, file, out) {
  fs.writeFileSync(out, decrypt(cfg.secret, 'backup', fs.readFileSync(file)), { mode: 0o600 });
}
