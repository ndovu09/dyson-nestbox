// Safe videos (1.26.0; the library of class videos since 1.6.0).
//
// Three ways to give children a video without what usually comes after it (other videos, comments, adverts):
//  1. The school's own or licensed video files – kept on this server, nothing from anywhere else (the safest).
//  2. A YouTube or Vimeo link. Dyson-Nestbox asks YouTube or Vimeo whether the video exists and may be shown on
//     other sites (oEmbed), and keeps a copy of its title and picture. Children see only that picture until they
//     press play; then the privacy-enhanced player (youtube-nocookie.com, or Vimeo's player with do-not-track) is
//     loaded for the chosen part only, and Dyson-Nestbox closes it at the end of that part and shows the teacher's
//     questions. Dyson-Nestbox never covers, changes or blocks anything inside the player (that would break the
//     YouTube API terms) – so adverts chosen by the video's owner may still be shown. Use files for the youngest.
//  3. "I've watched all of this and it's suitable": a member of staff ticks this (who and when are kept). Until
//     then, children cannot see the video at all.
// 1.34.1: everyone sees a one-line notice on the picture before pressing play ("Pressing play connects to YouTube
// (Google). Adverts may appear."), and Admin → Features → "YouTube and Vimeo links" (video_links) can limit a
// school to its own files: then children see no link videos, and staff cannot add new ones (existing ones are
// kept, marked, and come back when the switch is turned on again).
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { fail, readJson } from '../http.js';
import { requireUser, requireStaff, requireClass, accessibleClass, pupilClassIds, staffClassIds, fullName, isStaff } from '../perms.js';
import { sniff } from '../files.js';
import { featureOn } from '../features.js';

const inList = (ids) => (ids.length ? `(${ids.map(() => '?').join(',')})` : '(NULL)');
const clip = (s, n) => String(s ?? '').trim().slice(0, n);
const OEMBED_HOSTS = { youtube: ['www.youtube.com'], vimeo: ['vimeo.com'] };
const PICTURE_HOSTS = { youtube: ['i.ytimg.com', 'img.youtube.com'], vimeo: ['i.vimeocdn.com'] };

/** Seconds from "90", "1:30", "1:02:03", "1m30s" or "90s" (null if empty, NaN if unreadable). */
export function seconds(v) {
  if (v === null || v === undefined || v === '') return null;
  if (typeof v === 'number') return Number.isFinite(v) && v >= 0 ? Math.floor(v) : NaN;
  const s = String(v).trim();
  if (/^\d+$/.test(s)) return Number(s);
  if (/^\d{1,2}(:\d{1,2}){1,2}$/.test(s)) return s.split(':').map(Number).reduce((a, b) => a * 60 + b, 0);
  const m = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/.exec(s);
  if (m && (m[1] || m[2] || m[3])) return Number(m[1] || 0) * 3600 + Number(m[2] || 0) * 60 + Number(m[3] || 0);
  return NaN;
}

/** What a link points to: { kind: 'youtube'|'vimeo', id, hash?, start? } or null. Only these two sites. */
export function parseVideoLink(text) {
  let u;
  try { u = new URL(String(text || '').trim()); } catch { return null; }
  if (!['https:', 'http:'].includes(u.protocol)) return null;
  const host = u.hostname.replace(/^(www\.|m\.)/, '');
  const start = seconds(u.searchParams.get('t') || u.searchParams.get('start') || (u.hash.match(/t=([\dhms]+)/) || [])[1] || '');
  const at = Number.isFinite(start) ? start : null;
  let id = null;
  if (host === 'youtu.be') id = u.pathname.slice(1).split('/')[0];
  else if (['youtube.com', 'youtube-nocookie.com', 'music.youtube.com'].includes(host)) {
    id = u.pathname === '/watch' ? u.searchParams.get('v') : (u.pathname.match(/^\/(?:embed|shorts|live|v)\/([^/?#]+)/) || [])[1];
  }
  if (id !== null) return /^[\w-]{11}$/.test(id || '') ? { kind: 'youtube', id, start: at } : null;
  if (host === 'vimeo.com' || host === 'player.vimeo.com') {
    const m = u.pathname.match(/^\/(?:video\/)?(\d{5,12})(?:\/([0-9a-f]{6,20}))?\/?$/);
    if (!m) return null;
    return { kind: 'vimeo', id: m[1], hash: m[2] || u.searchParams.get('h') || null, start: at };
  }
  return null;
}

/** The address of the privacy-enhanced player for a part of a video (what the browser loads after "play"). */
export function playerUrl(v, origin = '') {
  if (v.kind === 'youtube') {
    const q = new URLSearchParams({ autoplay: '1', rel: '0', modestbranding: '1', playsinline: '1', enablejsapi: '1', iv_load_policy: '3', cc_load_policy: '0' });
    if (v.start_s) q.set('start', String(v.start_s));
    if (v.end_s) q.set('end', String(v.end_s));
    if (origin) q.set('origin', origin);
    return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(v.source_id)}?${q}`;
  }
  if (v.kind === 'vimeo') {
    const q = new URLSearchParams({ autoplay: '1', dnt: '1', title: '0', byline: '0', portrait: '0', pip: '0', api: '1' });
    if (v.source_hash) q.set('h', v.source_hash);
    return `https://player.vimeo.com/video/${encodeURIComponent(v.source_id)}?${q}${v.start_s ? `#t=${v.start_s}s` : ''}`;
  }
  return null;
}

export function register(r, app) {
  /** Asks YouTube or Vimeo about a link: { kind, id, hash, title, channel, picture (Buffer) }. Errors are for staff. */
  async function lookUp(link) {
    const p = parseVideoLink(link);
    if (!p) fail(400, 'video_link_not_supported');
    const page = p.kind === 'youtube' ? `https://www.youtube.com/watch?v=${p.id}` : `https://vimeo.com/${p.id}${p.hash ? '/' + p.hash : ''}`;
    const api = p.kind === 'youtube' ? `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(page)}` : `https://vimeo.com/api/oembed.json?url=${encodeURIComponent(page)}`;
    let info;
    try { info = JSON.parse((await app.fetchUrl(api, 256 * 1024, OEMBED_HOSTS[p.kind])).toString('utf8')); } catch (e) {
      if (e.code === 'import_not_found') fail(404, 'video_not_found');
      if (/http_40[13]/.test(String(e.message))) fail(400, 'video_not_embeddable'); // private, or the owner does not allow other sites
      fail(502, 'video_check_failed');
    }
    if (!info || typeof info !== 'object' || !info.title) fail(502, 'video_check_failed');
    let picture = null;
    const pic = p.kind === 'youtube' ? `https://i.ytimg.com/vi/${p.id}/hqdefault.jpg` : String(info.thumbnail_url || '');
    try { picture = await app.fetchUrl(pic, 1024 * 1024, PICTURE_HOSTS[p.kind]); } catch { picture = null; }
    if (picture && !['image/jpeg', 'image/png', 'image/webp'].includes(sniff(picture))) picture = null;
    return { ...p, page, title: clip(info.title, 200), channel: clip(info.author_name, 120), duration: Number(info.duration) || null, picture };
  }

  const videoOut = (db, v, u) => {
    const checker = v.checked_by ? db.get('SELECT first_name, last_name FROM users WHERE id = ?', v.checked_by) : null;
    const staff = isStaff(u);
    const link = v.kind === 'youtube' || v.kind === 'vimeo';
    return {
      id: v.id, title: v.title, classId: v.class_id, kind: v.kind || 'file', subject: v.subject || '',
      url: link ? null : `/files/${v.file_id}`, picture: link ? `/files/${v.file_id}` : null, processing: !!v.processing, mime: link ? null : v.mime,
      start: v.start_s, end: v.end_s, questions: (() => { try { return JSON.parse(v.questions || '[]'); } catch { return []; } })(),
      player: link ? playerUrl(v, String(app.cfg.baseUrl || '').replace(/\/$/, '')) : null, channel: v.channel || '',
      createdAt: v.created_at,
      ...(staff ? {
        notes: v.notes || '', sourceUrl: v.source_url || '', checked: !!v.checked_at, checkedAt: v.checked_at, checkedBy: checker ? fullName(checker) : '',
        canEdit: v.class_id ? !!accessibleClass(db, u, v.class_id) : u.role === 'admin',
      } : {}),
    };
  };

  /** 1.34.1: may this school use YouTube and Vimeo links? (Admin → Features → video_links) */
  const linksOn = (db, u) => featureOn(db.get('SELECT features_off FROM schools WHERE id = ?', u.school_id), 'video_links');
  const isLink = (v) => v.kind === 'youtube' || v.kind === 'vimeo';

  r.get('/api/videos', (ctx) => {
    const u = requireUser(ctx, ['pupil', 'admin', 'teacher', 'support', 'specialist']);
    const ids = u.role === 'pupil' ? pupilClassIds(ctx.db, u.id) : staffClassIds(ctx.db, u);
    const rows = ctx.db.all(`SELECT v.*, f.processing, f.mime FROM videos v JOIN files f ON f.id = v.file_id WHERE v.school_id = ? AND (v.class_id IS NULL OR v.class_id IN ${inList(ids)})
      ${u.role === 'pupil' ? 'AND v.checked_at IS NOT NULL' : ''} ORDER BY v.id DESC`, u.school_id, ...ids);
    const links = linksOn(ctx.db, u);
    // School files only: children do not see link videos at all; staff see them marked, without a player.
    const shown = links || isStaff(u) ? rows : rows.filter((v) => !isLink(v));
    return { linksAllowed: links, videos: shown.map((v) => (links || !isLink(v) ? videoOut(ctx.db, v, u) : { ...videoOut(ctx.db, v, u), player: null, switchedOff: true })) };
  });

  /** Staff: "Check" – what a link is, before it is added (the picture comes back as a data: address). */
  r.post('/api/videos/check', async (ctx) => {
    const u = requireStaff(ctx);
    if (!linksOn(ctx.db, u)) fail(403, 'feature_off');
    if (!app.limiter.hit('videocheck:' + u.id, 60, 3600000)) fail(429, 'too_many_requests');
    const b = await readJson(ctx.req);
    const v = await lookUp(b.url);
    return { kind: v.kind, title: v.title, channel: v.channel, duration: v.duration, start: v.start,
      picture: v.picture ? `data:${sniff(v.picture)};base64,${v.picture.toString('base64')}` : null };
  });

  /** The parts of a video staff choose: clip, subject, notes, questions, and the tick. */
  const readParts = (b, old = {}) => {
    const start = b.start === undefined ? old.start_s ?? null : seconds(b.start);
    const end = b.end === undefined ? old.end_s ?? null : seconds(b.end);
    if (Number.isNaN(start) || Number.isNaN(end) || (start !== null && start > 6 * 3600) || (end !== null && (end > 12 * 3600 || end <= (start || 0)))) fail(400, 'bad_clip');
    const questions = b.questions === undefined ? (old.questions || '[]')
      : JSON.stringify((Array.isArray(b.questions) ? b.questions : String(b.questions || '').split('\n')).map((q) => clip(q, 200)).filter(Boolean).slice(0, 10));
    return {
      start_s: start || 0, end_s: end || null, subject: b.subject === undefined ? old.subject || '' : clip(b.subject, 60),
      notes: b.notes === undefined ? old.notes || '' : clip(b.notes, 2000), questions,
    };
  };

  r.post('/api/videos', async (ctx) => {
    const u = requireStaff(ctx);
    const b = await readJson(ctx.req);
    let classId = null;
    if (b.classId) classId = requireClass(ctx, b.classId).id;
    else if (u.role !== 'admin') fail(403, 'school_wide_admin_only');
    const parts = readParts(b);
    const checked = b.checked === true;
    let fileId, kind = 'file', source = {};
    let title = clip(b.title, 200);
    if (b.url) {
      if (!linksOn(ctx.db, u)) fail(403, 'feature_off');
      if (!app.limiter.hit('videocheck:' + u.id, 60, 3600000)) fail(429, 'too_many_requests');
      const v = await lookUp(b.url);
      if (!v.picture) fail(502, 'video_check_failed');
      fileId = (await app.files.save(ctx, { buffer: v.picture, purpose: 'video_picture', name: 'picture' })).id;
      kind = v.kind;
      source = { source_id: v.id, source_hash: v.hash, source_url: v.page, channel: v.channel };
      if (!title) title = v.title;
      if (b.start === undefined && v.start) parts.start_s = v.start;
    } else {
      const f = ctx.db.get("SELECT * FROM files WHERE id = ? AND owner_id = ? AND purpose = 'library_video'", String(b.fileId || ''), u.id);
      if (!f) fail(400, 'missing_fields');
      fileId = f.id;
    }
    if (!title) fail(400, 'missing_fields');
    const now = new Date().toISOString();
    const id = ctx.db.insert(`INSERT INTO videos(school_id, class_id, title, file_id, created_by, kind, source_id, source_hash, source_url, channel, start_s, end_s, subject, notes, questions, checked_by, checked_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`, u.school_id, classId, title, fileId, u.id, kind, source.source_id || '', source.source_hash || null, source.source_url || '', source.channel || '',
      parts.start_s, parts.end_s, parts.subject, parts.notes, parts.questions, checked ? u.id : null, checked ? now : null);
    app.audit(ctx, 'video_added', `${id} ${kind}${checked ? ' checked' : ''}`);
    return { id, checked };
  });

  const editable = (ctx) => {
    const u = requireStaff(ctx);
    const v = ctx.db.get('SELECT * FROM videos WHERE id = ? AND school_id = ?', Number(ctx.params.id), u.school_id);
    if (!v || (v.class_id ? !accessibleClass(ctx.db, u, v.class_id) : u.role !== 'admin')) fail(404, 'not_found');
    return { u, v };
  };
  /** Change a video. A new clip needs a new tick: what was watched is no longer what children see. */
  r.put('/api/videos/:id', async (ctx) => {
    const { u, v } = editable(ctx);
    const b = await readJson(ctx.req);
    let classId = v.class_id;
    if (b.classId !== undefined) {
      if (b.classId) classId = requireClass(ctx, b.classId).id;
      else if (u.role !== 'admin') fail(403, 'school_wide_admin_only');
      else classId = null;
    }
    const parts = readParts(b, v);
    const clipChanged = parts.start_s !== v.start_s || parts.end_s !== v.end_s;
    let checkedBy = v.checked_by, checkedAt = v.checked_at;
    if (b.checked === true) { checkedBy = u.id; checkedAt = new Date().toISOString(); } else if (b.checked === false || clipChanged) { checkedBy = null; checkedAt = null; }
    ctx.db.run('UPDATE videos SET title = ?, class_id = ?, start_s = ?, end_s = ?, subject = ?, notes = ?, questions = ?, checked_by = ?, checked_at = ? WHERE id = ?',
      clip(b.title ?? v.title, 200) || v.title, classId, parts.start_s, parts.end_s, parts.subject, parts.notes, parts.questions, checkedBy, checkedAt, v.id);
    if (checkedAt !== v.checked_at) app.audit(ctx, checkedAt ? 'video_checked' : 'video_unchecked', v.id);
    return { ok: true, checked: !!checkedAt };
  });
  r.del('/api/videos/:id', (ctx) => {
    const { v } = editable(ctx);
    const f = ctx.db.get('SELECT path FROM files WHERE id = ?', v.file_id);
    ctx.db.run('DELETE FROM files WHERE id = ?', v.file_id); // the video goes with its file (or its picture)
    app.files.removePaths([f?.path]);
    return { ok: true };
  });
}
