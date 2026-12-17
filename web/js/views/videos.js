// Safe videos (1.26.0): the class video library for staff, and the player children use.
// A video is a file on this server, or a YouTube or Vimeo link the server has checked. Children only ever see a
// teacher-checked video. For a link they see a copied picture until they press play; then the privacy-enhanced player
// is loaded for the chosen part only, and closed at the end of it (nothing is ever drawn over the player itself).
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { h, t, api, get, post, go, toast, field, busy, modal, confirmBox, fmtDate, upload, featureOn } from '../core.js';
import { pickFile, progressBar } from '../media.js';

const mmss = (s) => (s === null || s === undefined || s === '' ? '' : `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`);
const ORIGINS = { youtube: 'https://www.youtube-nocookie.com', vimeo: 'https://player.vimeo.com' };

/** What children see when a video ends: well done, the teacher's questions, watch again, back. */
function endPanel(v, { again, onBack }) {
  return h('div', { class: 'video-end-panel card stack', role: 'status' },
    h('p', { class: 'big-text' }, '🐣 ', t('Well done! That is the end of the video.')),
    v.questions?.length ? h('div', { class: 'stack small-gap' }, h('strong', null, '💭 ', t('Think about…')), h('ol', { class: 'video-questions' }, v.questions.map((q) => h('li', null, q)))) : null,
    h('div', { class: 'row wrap' },
      h('button', { class: 'btn ghost', type: 'button', onclick: again }, '↺ ', t('Watch again')),
      onBack ? h('button', { class: 'btn primary', type: 'button', onclick: onBack }, t('Back to my tasks')) : null));
}

/** A file on this server, played between start and end. */
function filePlayer(v, opts) {
  const box = h('div', { class: 'stack' });
  const show = () => {
    const el = h('video', { src: v.url, controls: true, preload: 'metadata', playsinline: true, disablepictureinpicture: true, disableremoteplayback: true, controlslist: 'nodownload noplaybackrate noremoteplayback', class: 'safe-video' });
    const finish = () => { el.pause(); box.replaceChildren(endPanel(v, { again: show, onBack: opts.onBack })); };
    el.addEventListener('loadedmetadata', () => { if (v.start) el.currentTime = v.start; });
    el.addEventListener('timeupdate', () => {
      if (v.end && el.currentTime >= v.end) finish();
      else if (v.start && el.currentTime < v.start - 1) el.currentTime = v.start; // the part before was not checked
    });
    el.addEventListener('ended', finish);
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    box.replaceChildren(h('div', { class: 'video-wrap' }, el));
  };
  show();
  return box;
}

/**
 * A YouTube or Vimeo link: the copied picture and a play button. On play, the player is loaded for the chosen part.
 * Dyson-Nestbox listens to the player's own messages (no YouTube or Vimeo script runs on this page) and closes the player as
 * soon as the part ends, before anything is suggested. A "Finished" button below the player does the same.
 */
function linkPlayer(v, opts) {
  const box = h('div', { class: 'stack' });
  let stop = () => {};
  const poster = () => {
    stop();
    const img = h('img', { src: v.picture, alt: '' , class: 'video-poster-img' });
    // 1.34.1: everyone is told, on the picture itself, what pressing play does (ePrivacy art. 5(3)).
    const noteId = `video-note-${v.id}`;
    const note = h('span', { class: 'video-notice', id: noteId }, v.kind === 'vimeo' ? t('Pressing play connects to Vimeo. Adverts may appear.') : t('Pressing play connects to YouTube (Google). Adverts may appear.'));
    const play = h('button', { class: 'video-poster', type: 'button', 'aria-label': t('Play {title}', { title: v.title }), 'aria-describedby': noteId }, img, h('span', { class: 'video-play' }, '▶'), note);
    play.addEventListener('click', start);
    box.replaceChildren(play, opts.staff ? h('p', { class: 'small muted' }, '⚠ ', t('Plays from {site}. Adverts chosen by the video’s owner may still appear.', { site: v.kind === 'vimeo' ? 'Vimeo' : 'YouTube' })) : null);
  };
  const finish = () => { stop(); box.replaceChildren(endPanel(v, { again: start, onBack: opts.onBack })); };
  function start() {
    const origin = ORIGINS[v.kind];
    const frame = h('iframe', { src: v.player, title: v.title, allow: 'autoplay; encrypted-media; fullscreen', allowfullscreen: true, referrerpolicy: 'strict-origin-when-cross-origin', class: 'video-frame' });
    let timer = null, watched = 0;
    const onMsg = (e) => {
      if (e.origin !== origin || e.source !== frame.contentWindow) return;
      let d; try { d = typeof e.data === 'string' ? JSON.parse(e.data) : e.data; } catch { return; }
      if (!d || typeof d !== 'object') return;
      if (v.kind === 'youtube') {
        const info = d.info && typeof d.info === 'object' ? d.info : {};
        const state = d.event === 'onStateChange' ? d.info : info.playerState;
        if (typeof info.currentTime === 'number') watched = info.currentTime;
        if (state === 0 || (v.end && watched >= v.end - 0.3)) finish();
      } else {
        if (d.event === 'ready') for (const ev of ['timeupdate', 'ended']) frame.contentWindow.postMessage({ method: 'addEventListener', value: ev }, origin);
        if (d.event === 'timeupdate' && d.data) {
          watched = Number(d.data.seconds) || 0;
          if (v.end && watched >= v.end) { frame.contentWindow.postMessage({ method: 'pause' }, origin); finish(); }
        }
        if (d.event === 'ended') finish();
      }
    };
    window.addEventListener('message', onMsg);
    frame.addEventListener('load', () => {
      if (v.kind === 'youtube') {
        // Ask the player to tell this page what it is doing (the YouTube iframe protocol, without YouTube's script)
        const hello = () => frame.contentWindow?.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), origin);
        hello(); timer = setInterval(hello, 1000);
        setTimeout(() => clearInterval(timer), 10000);
      }
    });
    stop = () => { window.removeEventListener('message', onMsg); clearInterval(timer); frame.remove(); stop = () => {}; };
    // Leaving the page closes the player too
    window.addEventListener('hashchange', () => stop(), { once: true });
    box.replaceChildren(h('div', { class: 'video-frame-wrap' }, frame),
      h('div', { class: 'row between wrap' }, h('span', { class: 'small muted' }, v.end ? t('Plays {from} to {to}', { from: mmss(v.start || 0), to: mmss(v.end) }) : ''),
        h('button', { class: 'btn ghost', type: 'button', onclick: finish }, '⏹ ', t('Finished ##video'))));
  }
  poster();
  return box;
}

export const videoPlayer = (v, opts = {}) => (v.switchedOff
  // 1.34.1: the school allows its own files only (Admin → Features); staff still see the video, marked, without a player.
  ? h('p', { class: 'notice' }, t('YouTube and Vimeo links are switched off for this school (Admin → Features), so children do not see this video.'))
  : v.kind === 'youtube' || v.kind === 'vimeo' ? linkPlayer(v, opts) : filePlayer(v, opts));

// ---- Children ---------------------------------------------------------------------------------------------------------
export async function pupilVideos(main) {
  const { videos: list } = await get('/api/videos');
  main.append(h('h1', null, '🎬 ', t('Videos')));
  if (!list.length) return main.append(h('div', { class: 'empty big-text' }, t('Videos your teacher adds will appear here.')));
  main.append(h('div', { class: 'video-grid' }, list.map((v) => h('a', { class: 'card video-card', href: `#/video/${v.id}` },
    v.picture ? h('img', { src: v.picture, alt: '', class: 'video-thumb' }) : h('span', { class: 'task-icon' }, '▶️'),
    h('div', { class: 'stack small-gap' }, h('strong', null, v.title), v.subject ? h('span', { class: 'small muted' }, v.subject) : null)))));
}
export async function pupilVideo(main, { id }) {
  const { videos: list } = await get('/api/videos');
  const v = list.find((x) => String(x.id) === id);
  if (!v) return go('/videos');
  main.append(h('a', { class: 'btn ghost', href: '#/videos' }, '← ', t('Videos')), h('h1', null, v.title),
    v.processing ? h('p', { class: 'notice' }, t('This video is still being prepared. Try again in a minute.')) : videoPlayer(v, { onBack: () => go('/tasks') }));
}

// ---- Staff ------------------------------------------------------------------------------------------------------------
/** The parts staff choose for any video: title, clip, subject, notes, questions, and the tick. */
function partsForm(v = {}) {
  const els = {
    title: h('input', { maxlength: 200, value: v.title || '' }),
    start: h('input', { placeholder: '0:00', inputmode: 'numeric', value: mmss(v.start || '') , class: 'short' }),
    end: h('input', { placeholder: t('the end'), inputmode: 'numeric', value: mmss(v.end), class: 'short' }),
    subject: h('input', { maxlength: 60, value: v.subject || '', list: 'video-subjects' }),
    notes: h('textarea', { rows: 2, maxlength: 2000 }, v.notes || ''),
    questions: h('textarea', { rows: 3 }, (v.questions || []).join('\n')),
    checked: h('input', { type: 'checkbox' }),
  };
  els.checked.checked = !!v.checked;
  const subjects = h('datalist', { id: 'video-subjects' }, [t('Science'), t('Maths'), t('Languages'), t('History'), t('Geography'), t('Art'), t('Music'), t('Sport'), t('Wellbeing')].map((s) => h('option', { value: s })));
  const node = h('div', { class: 'stack' },
    field(t('Title'), els.title),
    h('div', { class: 'row wrap' }, field(t('Start at'), els.start, t('minutes:seconds')), field(t('Stop at'), els.end, t('Empty: the end of the video'))),
    field(t('Subject ##school'), els.subject), subjects,
    field(t('Notes for staff'), els.notes, t('Only staff see these.')),
    field(t('Questions for the end'), els.questions, t('One per line. Children see them when the video finishes.')),
    h('label', { class: 'check video-tick' }, els.checked, h('span', null, h('strong', null, t('I have watched all of this part of the video and it is suitable for this class.')),
      h('br'), h('span', { class: 'small muted' }, t('Children cannot see it until this is ticked. Your name and the time are kept.')))));
  const values = () => ({
    title: els.title.value.trim(), start: els.start.value.trim() || null, end: els.end.value.trim() || null, subject: els.subject.value.trim(),
    notes: els.notes.value, questions: els.questions.value.split('\n').map((q) => q.trim()).filter(Boolean), checked: els.checked.checked,
  });
  return { node, values, els };
}

export async function videosTab(body, classId) {
  const { videos } = await get('/api/videos');
  const mine = videos.filter((v) => !v.classId || String(v.classId) === String(classId));
  const reload = () => go(`/class/${classId}/videos?t=${Date.now()}`);

  // Adding: a link (checked with YouTube or Vimeo) or a file
  const url = h('input', { type: 'url', placeholder: 'https://www.youtube.com/watch?v=…', class: 'grow', 'aria-label': t('Video') + ' – YouTube, Vimeo' });
  const checkBtn = h('button', { class: 'btn', type: 'button' }, '🔎 ', t('Check'));
  const found = h('div', { class: 'video-found', hidden: true });
  const parts = partsForm();
  const prog = progressBar(); prog.el.hidden = true;
  const save = h('button', { class: 'btn primary', type: 'button' }, t('Add the video'));
  const fileBtn = h('button', { class: 'btn ghost', type: 'button' }, '⬆ ', t('Upload a video file instead'));
  const partsBox = h('div', { class: 'stack', hidden: true }, parts.node, save);
  let fileId = null, checkedUrl = '';
  checkBtn.addEventListener('click', busy(checkBtn, async () => {
    const d = await post('/api/videos/check', { url: url.value.trim() });
    checkedUrl = url.value.trim(); fileId = null;
    found.replaceChildren(d.picture ? h('img', { src: d.picture, alt: '', class: 'video-thumb big' }) : null,
      h('div', { class: 'stack small-gap' }, h('strong', null, d.title), d.channel ? h('span', { class: 'small muted' }, t('From: {name}', { name: d.channel })) : null,
        h('span', { class: 'pill ok' }, '✓ ', t('This video may be shown on other sites.')),
        h('span', { class: 'small muted' }, t('Children will see this picture until they press play. Adverts chosen by the video’s owner may still appear; for the youngest children, a file of your own is safer.'))));
    found.hidden = false;
    if (!parts.els.title.value) parts.els.title.value = d.title;
    if (d.start && !parts.els.start.value) parts.els.start.value = mmss(d.start);
    partsBox.hidden = false;
  }));
  fileBtn.addEventListener('click', busy(fileBtn, async () => {
    const f = await pickFile('video/*');
    if (!f) return;
    prog.el.hidden = false;
    const up = await upload('library_video', f, f.name, prog.set);
    fileId = up.id; checkedUrl = '';
    found.replaceChildren(h('span', { class: 'pill ok' }, '✓ ', t('Uploaded: {name}', { name: f.name })));
    found.hidden = false; partsBox.hidden = false;
    if (!parts.els.title.value) parts.els.title.value = f.name.replace(/\.[^.]+$/, '');
  }));
  save.addEventListener('click', busy(save, async () => {
    const p = parts.values();
    if (!fileId && !checkedUrl) { toast(t('Check a link or upload a file first.'), 'error'); return; }
    if (fileId && !p.title) { toast(t('Please add a title.'), 'error'); return; }
    const d = await post('/api/videos', { ...p, classId: Number(classId), ...(fileId ? { fileId } : { url: checkedUrl }) });
    toast(d.checked ? t('Video added.') : t('Video added. Children will see it once someone ticks that they watched it all.'));
    reload();
  }));
  const links = featureOn('video_links');
  if (!links) fileBtn.replaceChildren('⬆ ', t('Upload a video file'));
  body.append(h('div', { class: 'card stack' }, h('h2', null, t('Add a video')),
    links ? h('p', { class: 'small muted' }, t('Paste a YouTube or Vimeo link, or upload a file you are allowed to share. Choose the part to show and the questions to ask at the end. Children never see other videos or comments.'))
      : h('p', { class: 'small muted' }, t('Upload a video file you are allowed to share. Your school uses its own video files only, so YouTube and Vimeo links cannot be added (Admin → Features).')),
    links ? h('div', { class: 'row' }, url, checkBtn) : null, fileBtn, prog.el, found, partsBox));

  if (!mine.length) { body.append(h('div', { class: 'empty' }, t('No videos yet.'))); return; }
  body.append(h('div', { class: 'video-grid' }, mine.map((v) => {
    const card = h('div', { class: 'card stack small-gap' });
    const status = v.checked ? h('span', { class: 'pill ok' }, '✓ ', t('Checked by {name}, {date}', { name: v.checkedBy || '?', date: fmtDate(v.checkedAt) }))
      : h('span', { class: 'pill warn' }, '⚠ ', t('Not checked yet – children cannot see it'));
    const edit = () => {
      const f = partsForm(v);
      const ok = h('button', { class: 'btn primary', type: 'button' }, t('Save'));
      const close = modal(t('Change the video'), [f.node, h('p', { class: 'small muted' }, t('A new start or stop time needs a new tick.')), h('div', { class: 'row end' }, ok)], { wide: true });
      ok.addEventListener('click', busy(ok, async () => { await api('PUT', `/api/videos/${v.id}`, f.values()); close(); reload(); }));
    };
    card.append(h('div', { class: 'row between wrap' }, h('strong', null, v.title, v.classId ? '' : ' (' + t('whole school') + ')'), v.subject ? h('span', { class: 'pill' }, v.subject) : null),
      status,
      v.processing ? h('p', { class: 'small muted' }, '⏳ ', t('Being prepared…')) : videoPlayer(v, { staff: true }),
      h('div', { class: 'small muted' }, [v.kind !== 'file' ? `${v.kind === 'vimeo' ? 'Vimeo' : 'YouTube'}${v.channel ? ' · ' + v.channel : ''}` : t('File on this server'),
        v.start || v.end ? t('Plays {from} to {to}', { from: mmss(v.start || 0), to: v.end ? mmss(v.end) : t('the end') }) : ''].filter(Boolean).join(' · ')),
      v.notes ? h('p', { class: 'small' }, '📝 ', v.notes) : null,
      v.questions.length ? h('details', null, h('summary', { class: 'small' }, t('{n} questions at the end', { n: v.questions.length })), h('ol', { class: 'small' }, v.questions.map((q) => h('li', null, q)))) : null,
      v.canEdit ? h('div', { class: 'row wrap' },
        !v.checked ? h('button', { class: 'btn small primary', type: 'button', onclick: async () => {
          if (await confirmBox(t('I have watched all of this part of the video and it is suitable for this class.'), { ok: t('Yes, I watched it all') })) { await api('PUT', `/api/videos/${v.id}`, { checked: true }); reload(); }
        } }, '✓ ', t('Tick as watched')) : null,
        h('button', { class: 'btn small ghost', type: 'button', onclick: edit }, '✎ ', t('Change')),
        h('button', { class: 'linklike small danger-text', type: 'button', onclick: async () => { if (await confirmBox(t('Delete this video?'), { danger: true, ok: t('Delete') })) { await api('DELETE', `/api/videos/${v.id}`); reload(); } } }, '🗑 ', t('Delete'))) : null);
    return card;
  })));
}
