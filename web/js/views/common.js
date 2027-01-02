// Shared screens and components: post cards, adding work, quiz player, video player,
// messages, settings and reporting a concern.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import {
  h, t, api, get, post, state, go, toast, errorText, field, formData, busy, modal, confirmBox, fmtDate, fmtTime,
  upload, uploadTo, UI_LANGS, setLang, personalInfoWarning, query, inApp, appCan, featureOn, guideUrl, passwordField, schoolLangs } from '../core.js';
import { unanswered } from '../checks.js';
import { practiceApps, clearPracticeStorage } from './practice.js';
import { pickFile, imageToJpeg, drawingPad, audioRecorder, progressBar, saveDraft } from '../media.js';
import { refreshOutbox, outboxBeforeSignOut } from '../outbox.js';
import { notificationsCard } from '../appnotify.js';
import { webPushCard, pushSignedOut } from '../webpush.js';
import { androidCard } from './android.js';
import { qrSvg } from '../qr.js';
import { refreshMe } from './public.js';
import { markedPicture, markUp, markFeedback } from '../annotate.js';
import { speakButton } from '../speak.js';
import { accessForm, applyAccess } from '../access.js';
import { issueNotice, withConsentCheck } from './consent.js';
import { translateButton } from '../translate.js';
import { dangerText } from '../country.js';
import { lowData, tapToLoad, lowDataCard } from '../lowdata.js';
import { keepAvailable, keepChoice, setKeepChoice, wipeKeptPages, removeAllKept, keptBooks } from '../kept.js';
import { keepMinutes } from '../offline-rules.js';

/** "ⓘ How this works" link to the built-in documentation of this version. */
export const howLink = (docPath, label) => h('a', { href: guideUrl(docPath), target: '_blank', rel: 'noopener', class: 'how-link' }, 'ⓘ ', label || t('How this works'));

export const isStaffRole = (r) => ['admin', 'teacher', 'support', 'specialist'].includes(r);

// ---- Media --------------------------------------------------------------------
export function mediaEl(f) {
  if (f.failed) return h('div', { class: 'notice small error' }, '⚠️ ', t('This recording or video could not be prepared, so it was deleted. Please add it again.')); // 1.28.2
  if (f.processing) return h('div', { class: 'notice small' }, '⏳ ', t('Getting this ready… refresh in a minute.'));
  // 1.42.0: in low-data mode a picture loads when it is tapped
  const img = () => h('img', { src: f.url, alt: '', loading: 'lazy', class: 'post-img' });
  if (f.mime.startsWith('image/')) return lowData() ? tapToLoad('🖼 ' + t('Show the picture'), f.size, img) : img();
  if (f.mime.startsWith('audio/') || (f.mime === 'video/webm' && f.kind === 'audio')) return h('audio', { src: f.url, controls: true, preload: 'none' });
  if (f.mime.startsWith('video/')) return safeVideo(f.url);
  return h('a', { href: f.url + '?download=1', class: 'btn ghost small' }, '📄 ', f.name || t('Open file'));
}

// A video player with no autoplay, no suggestions and no picture-in-picture.
// When the video ends it offers a way back, never another video.
export function safeVideo(url, { onBack } = {}) {
  const v = h('video', { src: url, controls: true, preload: lowData() ? 'none' : 'metadata', playsinline: true, disablepictureinpicture: true, disableremoteplayback: true, controlslist: 'nodownload noplaybackrate noremoteplayback', class: 'safe-video' });
  const end = h('div', { class: 'video-end hidden' },
    h('p', null, '🐣 ', t('Well done! That is the end of the video.')),
    h('div', { class: 'row' },
      h('button', { class: 'btn ghost', type: 'button', onclick: () => { end.classList.add('hidden'); v.currentTime = 0; v.play(); } }, '↺ ', t('Watch again')),
      onBack ? h('button', { class: 'btn primary', type: 'button', onclick: onBack }, t('Back to my tasks')) : null));
  v.addEventListener('ended', () => end.classList.remove('hidden'));
  v.addEventListener('contextmenu', (e) => e.preventDefault());
  return h('div', { class: 'video-wrap' }, v, end);
}

const STATUS = () => ({ pending: t('Waiting for teacher'), approved: t('In the nest'), returned: t('Sent back to improve') });

export function postCard(p, { onChange, showPupil = true, staff = false, parent = false, canStar = false, wall = false } = {}) {
  const card = h('article', { class: `card post status-${p.status}` + (p.starred ? ' starred' : '') });
  const marks = p.feedback.filter((f) => f.target);
  // Number the pinned notes on each picture 1, 2, 3… across all marks, so no number repeats.
  const counters = {};
  for (const m of marks) for (const pin of m.pins) pin.n = (counters[m.target] = (counters[m.target] || 0) + 1);
  const me = state.me?.user;
  const fb = h('div', { class: 'feedback-list' }, p.feedback.map((f) => h('div', { class: 'feedback' + (f.nextStep ? ' next-step' : '') },
    f.sticker ? h('span', { class: 'sticker' }, f.sticker) : f.nextStep ? h('span', { class: 'sticker' }, '👣') : null,
    h('div', null, f.nextStep ? h('div', { class: 'small strong' }, t('Next step')) : null, f.body ? h('p', null, f.body) : null, f.audio ? h('audio', { src: f.audio, controls: true, preload: 'none' }) : null,
      f.target ? markFeedback(f, { canDelete: staff && (f.authorId === me?.id || me?.role === 'admin'), onChange }) : null,
      h('div', { class: 'small muted' }, f.from, ' · ', fmtTime(f.at))))));
  let star = null;
  if ((canStar || staff) && p.status !== 'returned') {
    star = h('button', { class: 'star-btn' + (p.starred ? ' on' : ''), type: 'button', 'aria-pressed': String(!!p.starred), title: t('Proud of this'), 'aria-label': t('Proud of this') }, p.starred ? '⭐' : '☆');
    star.addEventListener('click', async () => {
      if (star.disabled) return;
      star.disabled = true;
      try {
        const r = await post(`/api/posts/${p.id}/star`, { on: !p.starred });
        p.starred = r.starred;
        star.textContent = p.starred ? '⭐' : '☆';
        star.classList.toggle('on', p.starred); star.setAttribute('aria-pressed', String(p.starred));
        card.classList.toggle('starred', p.starred);
        if (p.starred) toast(t('Starred! It will be shown first in “Show my nest”.'));
      } catch (e) { toast(e.code === 'too_many_stars' ? t('You can star up to {n} pieces of work. Take a star off another one first.', { n: e.data?.max || 30 }) : errorText(e), 'error'); }
      finally { star.disabled = false; }
    });
  } else if (p.starred) star = h('span', { class: 'star-btn on', title: t('Proud of this') }, '⭐');
  card.append(
    h('div', { class: 'post-head' }, star,
      showPupil ? h('span', { class: 'who' }, h('span', { class: 'avatar' }, p.pupil.avatar), ' ', p.pupil.name) : null,
      h('span', { class: 'small muted' }, fmtTime(p.createdAt)),
      p.kind === 'home' ? h('span', { class: 'tag' }, '🏠 ', t('From home')) : null,
      p.group ? h('span', { class: 'tag' }, '👫 ', Array.isArray(p.group) ? t('With {names}', { names: p.group.map((g) => g.name).join(', ') }) : t('Group work')) : null,
      p.staffOnly ? h('span', { class: 'tag' }, '🔒 ', t('Staff only')) : null,
      !parent ? h('span', { class: `tag st-${p.status}` }, STATUS()[p.status]) : null),
    staff ? issueNotice(p.consent) : null,
    p.assignment ? h('div', { class: 'small task-label' }, '📝 ', p.assignment) : null,
    p.title ? h('h3', { class: 'post-title' }, p.title) : null,
    p.body ? h('p', { class: 'post-body' }, p.body) : null,
    h('div', { class: 'post-media' }, p.files.map((f) => (f.mime.startsWith('image/') && !f.processing && !f.failed
      ? (lowData() ? tapToLoad('🖼 ' + t('Show the picture'), f.size, () => markedPicture(f, marks)) : markedPicture(f, marks)) // 1.42.0: low data – a picture loads when it is tapped
      : mediaEl(f)))),
    describeLine(p, { canEdit: staff || (canStar && me?.role === 'pupil') }),
    reflectionLine(p, { canChange: canStar && me?.role === 'pupil' }),
    fb,
    familyCorner(p, { parent, staff, onChange, wall }));
  // 1.12.0: pictures get their description as alternative text for screen readers
  if (p.altText) for (const img of card.querySelectorAll('.post-media img')) img.alt = p.altText;
  if (staff) card.append(staffActions(p, onChange));
  if (parent || staff) {
    card.append(h('div', { class: 'row end small-gap' }, h('button', { class: 'linklike small', type: 'button', onclick: () => reportConcern({ pupilId: p.pupil.id, postId: p.id }) }, '⚑ ', t('Report a concern'))));
  }
  return card;
}

// ---- Picture descriptions and transcripts (1.12.0) ---------------------------------------------
// So work can be followed with a screen reader: what a picture shows, and the words of a recording.
// Idea from Trellis by Aleksandar Gjorgjiev (https://github.com/Pen-Tester-ORG/SafeTrellis).
function describeLine(p, { canEdit }) {
  const hasPic = p.files.some((f) => f.mime.startsWith('image/'));
  const hasSound = p.files.some((f) => /^(audio|video)\//.test(f.mime));
  if (!hasPic && !hasSound) return null;
  const box = h('div', { class: 'describe' });
  const draw = () => box.replaceChildren(
    p.altText ? h('p', { class: 'small muted' }, h('span', { class: 'sr-hint' }, '🖼️ ', t('Picture description'), ': '), p.altText) : null,
    p.transcript ? h('details', { class: 'small' }, h('summary', null, '📝 ', t('Transcript')), h('p', { class: 'pre' }, p.transcript)) : null,
    canEdit ? h('button', { class: 'linklike small', type: 'button', onclick: edit }, '♿ ', p.altText || p.transcript ? t('Change the description') : t('Describe for screen readers')) : null);
  const edit = () => {
    const alt = h('textarea', { rows: 2, maxlength: 500 }, p.altText || '');
    const tr = h('textarea', { rows: 4, maxlength: 4000 }, p.transcript || '');
    const save = h('button', { class: 'btn primary', type: 'button' }, t('Save'));
    const close = modal(t('Describe for screen readers'), [
      h('p', { class: 'small muted' }, t('Some children and parents use a screen reader, which reads the page aloud. A short description lets them follow pictures and recordings too.')),
      hasPic ? field(t('What does the picture show?'), alt, t('One or two short sentences, e.g. “A drawing of a red tractor in a field, with the sun above.”')) : null,
      hasSound ? field(t('Transcript: the words in the recording or video'), tr) : null,
      h('div', { class: 'row end' }, save)]);
    save.addEventListener('click', busy(save, async () => {
      const r = await api('PUT', `/api/posts/${p.id}/describe`, { altText: hasPic ? alt.value : p.altText, transcript: hasSound ? tr.value : p.transcript });
      p.altText = r.altText; p.transcript = r.transcript; close(); toast(t('Saved.')); draw();
      const card = box.closest('.post');
      if (card) for (const img of card.querySelectorAll('.post-media img')) img.alt = p.altText || '';
    }));
  };
  draw();
  return box;
}

// ---- "I can…" (1.8.0) ------------------------------------------------------------
export const REFLECT = () => [[2, '😀', t('Yes, I can')], [1, '🙂', t('Nearly')], [0, '🤔', t('Not yet')]];
export function icanText(ican) {
  for (const l of [state.lang, ...Object.keys(schoolLangs()), ...Object.keys(ican || {})]) if (ican?.[l]) return ican[l]; // 1.44.0
  return '';
}
function reflectionLine(p, { canChange }) {
  const text = icanText(p.ican);
  if (!text && p.reflection === null) return null;
  const box = h('div', { class: 'reflection' });
  const draw = () => {
    const chosen = REFLECT().find((x) => x[0] === p.reflection);
    box.replaceChildren(h('span', { class: 'small' }, '🎯 ', text ? t('I can {what}', { what: text }) : t('How it went')),
      canChange ? reflectButtons(p.reflection, async (v) => { const r = await post(`/api/posts/${p.id}/reflection`, { value: v }); p.reflection = r.reflection; draw(); })
        : h('span', { class: 'reflect-chosen' }, chosen ? chosen[1] + ' ' + chosen[2] : '–'));
  };
  draw();
  return box;
}
export function reflectButtons(current, onPick) {
  return h('div', { class: 'reflect-row', role: 'group' }, REFLECT().map(([v, icon, label]) => {
    const b = h('button', { class: 'reflect-btn' + (current === v ? ' on' : ''), type: 'button', 'aria-pressed': String(current === v) }, h('span', { class: 'reflect-icon' }, icon), h('span', null, label));
    b.addEventListener('click', () => { [...b.parentNode.children].forEach((x) => { x.classList.remove('on'); x.setAttribute('aria-pressed', 'false'); }); b.classList.add('on'); b.setAttribute('aria-pressed', 'true'); onPick(v); });
    return b;
  }));
}

// ---- Family hearts and comments (1.8.0) -------------------------------------------
// Families heart and comment on their own child's work. Comments wait for a teacher; then the
// child and the rest of the family see them. Nobody outside the family sees them.
function familyCorner(p, { parent, staff, onChange, wall }) {
  if (p.status !== 'approved' || p.staffOnly) return null;
  if (parent && !featureOn('family_comments')) parent = false; // 1.16.2: switched off by the school
  const comments = p.comments || [];
  const pupilWall = wall && state.me?.user?.role === 'pupil' && p.pupil?.id !== state.me.user.id; // 1.9.0: classmates comment
  if (!parent && !pupilWall && !p.hearts && !comments.length) return null;
  const box = h('div', { class: 'family-corner' });
  const heart = parent
    ? h('button', { class: 'heart-btn' + (p.hearted ? ' on' : ''), type: 'button', 'aria-pressed': String(!!p.hearted), 'aria-label': t('Heart') }, p.hearted ? '❤️' : '🤍', ' ', String(p.hearts || 0))
    : p.hearts ? h('span', { class: 'heart-btn on', title: t('Hearts from the family') }, '❤️ ', String(p.hearts)) : null;
  if (parent) heart.addEventListener('click', busy(heart, async () => {
    const r = await post(`/api/posts/${p.id}/heart`, { on: !p.hearted });
    p.hearts = r.hearts; p.hearted = r.hearted;
    heart.replaceChildren(p.hearted ? '❤️' : '🤍', ' ', String(p.hearts)); heart.classList.toggle('on', p.hearted); heart.setAttribute('aria-pressed', String(p.hearted));
  }));
  const list = h('div', { class: 'stack small-gap' }, comments.map((c) => h('div', { class: 'family-comment' + (c.status === 'pending' ? ' pending' : '') },
    h('p', null, c.body), h('div', { class: 'small muted' }, c.from, ' · ', fmtTime(c.at), c.status === 'pending' ? [' · ', h('em', null, t('Waiting for the teacher'))] : null, ' ',
      staff && c.status === 'pending' ? h('button', { class: 'linklike small', type: 'button', onclick: async () => { await post(`/api/comments/${c.id}/approve`, {}); toast(t('Approved.')); onChange?.(); } }, '✓ ', t('Approve')) : null, ' ',
      staff || c.mine ? h('button', { class: 'linklike small danger-text', type: 'button', onclick: async () => { if (await confirmBox(t('Delete this comment?'), { danger: true, ok: t('Delete') })) { await api('DELETE', `/api/comments/${c.id}`); onChange?.(); } } }, t('Delete')) : null))));
  box.append(h('div', { class: 'row wrap small-gap' }, heart, comments.length ? h('span', { class: 'small muted' }, '💬 ', t('{n} comments', { n: comments.length })) : null), list);
  if (pupilWall) {
    // Kind sentence starters help young writers; the teacher reads every comment first.
    const input = h('input', { type: 'text', maxlength: 300, placeholder: t('Write something kind'), 'aria-label': t('Comment') });
    const starters = h('div', { class: 'row wrap small-gap' }, [['⭐', t('I like…')], ['💡', t('Next time you could…')], ['❓', t('I wonder…')]].map(([icon, s]) =>
      h('button', { class: 'chip', type: 'button', onclick: () => { input.value = s.replace(/…$/, ' '); input.focus(); } }, icon, ' ', s)));
    const send = h('button', { class: 'btn small primary', type: 'button' }, t('Send'));
    send.addEventListener('click', busy(send, async () => {
      if (input.value.trim().length < 3) return;
      const r = await post(`/api/posts/${p.id}/comments`, { body: input.value });
      list.append(h('div', { class: 'family-comment pending' }, h('p', null, r.comment.body), h('div', { class: 'small muted' }, t('Waiting for the teacher'))));
      input.value = '';
      toast(t('Sent! Your teacher reads it first.'));
    }));
    box.append(starters, h('div', { class: 'row small-gap' }, input, send));
  }
  if (parent) {
    const input = h('input', { type: 'text', maxlength: 500, placeholder: t('Write something kind for your child'), 'aria-label': t('Comment') });
    const send = h('button', { class: 'btn small', type: 'button' }, t('Send'));
    send.addEventListener('click', busy(send, async () => {
      if (!input.value.trim()) return;
      const r = await post(`/api/posts/${p.id}/comments`, { body: input.value });
      p.comments = [...comments, r.comment]; input.value = '';
      list.append(h('div', { class: 'family-comment pending' }, h('p', null, r.comment.body), h('div', { class: 'small muted' }, t('Waiting for the teacher'))));
      toast(t('Sent. Your child sees it once the teacher has looked at it.'));
    }));
    box.append(h('div', { class: 'row small-gap' }, input, send));
  }
  return box;
}

/** Class wall (1.9.0): work the teacher put up for the class. Pupils write kind comments. */
export async function wallPage(main) {
  const staff = isStaffRole(state.me.user.role);
  const classId = query().class || '';
  const { posts } = await get('/api/class-wall' + (staff && classId ? `?classId=${classId}` : ''));
  const reload = () => go(`/wall${classId ? '?class=' + classId : ''}${classId ? '&' : '?'}t=${Date.now()}`);
  main.append(h('h1', null, '🧱 ', t('Class wall')),
    h('p', { class: staff ? 'small muted' : 'big-text' }, staff ? t('Work you put on the class wall (📌 on a piece of work). Classmates can write kind comments; you approve each one under “To approve”.') : t('Look at your classmates’ work and write something kind!')),
    posts.length ? h('div', { class: 'stack' }, posts.map((p) => postCard(p, { staff, showPupil: true, wall: true, onChange: reload }))) : h('div', { class: 'empty' }, t('Nothing on the class wall yet.')));
}

/** The printable journal (1.8.0): choose a period and a language, then print or save as PDF. */
export function bookDialog(pupilId, name) {
  const today = new Date().toLocaleDateString('sv');
  const from = h('input', { type: 'date', max: today });
  const to = h('input', { type: 'date', max: today, value: today });
  const lang = h('select', null, Object.entries(UI_LANGS).map(([l, n]) => h('option', { value: l, selected: l === state.lang }, n)));
  const quick = (months) => { const d = new Date(); d.setMonth(d.getMonth() - months); from.value = d.toLocaleDateString('sv'); to.value = today; };
  const open = h('button', { class: 'btn primary', type: 'button' }, '📖 ', t('Open the journal'));
  const close = modal(t('Printable journal'), [
    h('p', null, t('A book of {name}’s work that the family can see, with feedback, next steps and “I can…”. Open it, then print it or save it as a PDF.', { name })),
    h('div', { class: 'row wrap' }, h('button', { class: 'chip', type: 'button', onclick: () => quick(1) }, t('Last month')), h('button', { class: 'chip', type: 'button', onclick: () => quick(3) }, t('Last 3 months')),
      h('button', { class: 'chip', type: 'button', onclick: () => { from.value = ''; to.value = today; } }, t('Everything this year'))),
    h('div', { class: 'row wrap' }, field(t('From'), from), field(t('Until'), to)), field(t('Language'), lang),
    inApp && !appCan('printPage') ? h('p', { class: 'small muted' }, t('To print, open Dyson-Nestbox in a web browser on a computer or tablet, or update the Android app.')) : null,
    h('div', { class: 'row end' }, open)]);
  open.addEventListener('click', () => {
    const q = new URLSearchParams({ lang: lang.value, ...(from.value ? { from: from.value } : {}), ...(to.value ? { to: to.value } : {}) });
    const url = `/api/pupils/${pupilId}/book?${q}`;
    close();
    if (appCan('printPage')) window.NestboxApp.printPage(url, `${t('Printable journal')} – ${name}`); // app 1.2.0: print or save as PDF
    else if (inApp) location.href = url;
    else window.open(url, '_blank', 'noopener');
  });
}

/** "Next steps" from the teacher for one child (pupil home, parent's child page, teacher). */
export async function nextStepsCard(pupilId, { big = false } = {}) {
  const { nextSteps } = await get(`/api/pupils/${pupilId}/next-steps`).catch(() => ({ nextSteps: [] }));
  if (!nextSteps.length) return null;
  return h('details', { class: 'card next-steps', open: big },
    h('summary', null, '👣 ', t('Next steps'), ' ', h('span', { class: 'small muted' }, `(${nextSteps.length})`)),
    h('ul', { class: big ? 'big-text' : '' }, nextSteps.map((n) => h('li', null, n.body, h('span', { class: 'small muted' }, ' · ', n.from, ', ', fmtDate(n.at))))));
}

const STICKERS = ['⭐', '🌟', '👏', '💡', '❤️', '🐣', '🏆', '🎨', '📚', '👍'];
function staffActions(p, onChange) {
  const wrap = h('div', { class: 'stack small-gap staff-actions' });
  const row = h('div', { class: 'row wrap' });
  if (p.status !== 'approved' || p.consent?.length) {
    // Work showing a child whose family has not agreed needs the teacher's confirmation (1.2.0).
    const a = h('button', { class: 'btn primary', type: 'button' }, '✓ ', p.status === 'approved' ? t('I have checked it') : t('Approve'));
    a.addEventListener('click', busy(a, async () => {
      const r = await withConsentCheck((extra) => post(`/api/posts/${p.id}/approve`, extra));
      if (r) { toast(t('Approved – families can now see it.')); onChange?.(); }
    }));
    row.append(a);
  }
  if (p.status === 'pending') {
    const r = h('button', { class: 'btn ghost', type: 'button' }, '↩ ', t('Send back'));
    r.addEventListener('click', () => {
      const note = h('textarea', { rows: 3, placeholder: t('What should they improve?') });
      const b = h('button', { class: 'btn primary', type: 'button' }, t('Send back'));
      const close = modal(t('Send back to improve'), [field(t('Note for the pupil (optional)'), note), b]);
      b.addEventListener('click', busy(b, async () => { await post(`/api/posts/${p.id}/return`, { note: note.value }); close(); onChange?.(); }));
    });
    row.append(r);
  }
  const fbBtn = h('button', { class: 'btn ghost', type: 'button' }, '💬 ', t('Feedback'));
  fbBtn.addEventListener('click', () => feedbackDialog(p, onChange));
  row.append(fbBtn);
  // One-tap stickers (1.9.0)
  const quick = h('span', { class: 'quick-stickers', role: 'group', 'aria-label': t('Send a sticker with one tap') }, ['⭐', '👏', '💡', '❤️'].map((s) => {
    const b = h('button', { class: 'sticker-btn small', type: 'button', title: t('Send a sticker with one tap') }, s);
    b.addEventListener('click', busy(b, async () => { await post(`/api/posts/${p.id}/feedback`, { body: '', sticker: s }); toast(t('Sticker sent.')); onChange?.(); }));
    return b;
  }));
  row.append(quick);
  if (p.status === 'approved' && !p.staffOnly) {
    const wall = h('button', { class: 'btn ghost', type: 'button', 'aria-pressed': String(!!p.classWall) }, p.classWall ? '📌 ' + t('Take off the class wall') : '📌 ' + t('Put on the class wall'));
    wall.addEventListener('click', busy(wall, async () => {
      try { await post(`/api/posts/${p.id}/wall`, { on: !p.classWall }); toast(p.classWall ? t('Taken off the class wall.') : t('On the class wall: classmates can see it and write a kind comment.')); onChange?.(); }
      catch (e) { if (e.code === 'wall_consent') toast(t('This family has not agreed to other families seeing the child’s work, so it cannot go on the class wall.'), 'error'); else throw e; }
    }));
    row.append(wall);
  }
  // 1.18.0: photos and videos can be chosen for the school yearbook (only with the family's yearbook choice).
  if (featureOn('yearbook') && p.status === 'approved' && !p.staffOnly && p.files.some((f) => /^(image|video)\//.test(f.mime))) {
    const yb = h('button', { class: 'btn ghost', type: 'button', 'aria-pressed': String(!!p.yearbook) }, p.yearbook ? '📚 ' + t('In the yearbook') : '📚 ' + t('For the yearbook'));
    yb.addEventListener('click', busy(yb, async () => {
      try {
        const r = await post(`/api/posts/${p.id}/yearbook`, { on: !p.yearbook });
        p.yearbook = r.yearbook;
        yb.textContent = p.yearbook ? '📚 ' + t('In the yearbook') : '📚 ' + t('For the yearbook');
        yb.setAttribute('aria-pressed', String(!!p.yearbook));
        toast(p.yearbook ? t('Chosen for the yearbook.') : t('Taken out of the yearbook.'));
      } catch (e) { if (e.code === 'yearbook_consent') toast(t('This family has not agreed to the yearbook, so this cannot go in it.'), 'error'); else throw e; }
    }));
    row.append(yb);
  }
  if (p.files.some((f) => f.mime.startsWith('image/'))) row.append(h('button', { class: 'btn ghost', type: 'button', onclick: () => markUp(p, onChange) }, '✏️ ', t('Mark up')));
  const more = h('button', { class: 'btn ghost', type: 'button' }, p.staffOnly ? '🔓 ' + t('Show to family') : '🔒 ' + t('Staff only'));
  more.addEventListener('click', busy(more, async () => { await api('PATCH', `/api/posts/${p.id}`, { staffOnly: !p.staffOnly }); onChange?.(); }));
  const del = h('button', { class: 'btn ghost danger-text', type: 'button' }, '🗑 ', t('Delete'));
  del.addEventListener('click', async () => { if (await confirmBox(t('Delete this work for good?'), { danger: true, ok: t('Delete') })) { await api('DELETE', `/api/posts/${p.id}`); onChange?.(); } });
  const share = h('button', { class: 'btn ghost', type: 'button', onclick: () => shareWithColleague(p) }, '👥 ', t('Show a colleague'));
  row.append(share, more, del);
  wrap.append(row);
  return wrap;
}

// Tag colleagues on a piece of work (1.7.0): they can look at it under "Shared with me", even if
// they do not teach the class. It is logged; the sharer or the colleague can remove it again.
async function shareWithColleague(p) {
  const [{ staff }, { shares }] = await Promise.all([get('/api/staff-list'), get(`/api/posts/${p.id}/shares`)]);
  const already = new Set(shares.map((x) => x.userId));
  const filter = h('input', { type: 'search', placeholder: t('Search for a name'), 'aria-label': t('Search for a name') });
  const boxes = staff.filter((x) => !already.has(x.id)).map((x) => h('label', { class: 'check share-pick' }, h('input', { type: 'checkbox', value: x.id }), ' ', x.name));
  filter.addEventListener('input', () => { const q = filter.value.toLowerCase(); boxes.forEach((b) => b.classList.toggle('hidden', !b.textContent.toLowerCase().includes(q))); });
  const note = h('textarea', { rows: 2, maxlength: 500, placeholder: t('For example: a lovely example of a story plan') });
  const ok = h('button', { class: 'btn primary', type: 'button' }, t('Share'));
  const current = h('ul', { class: 'small' }, shares.map((x) => h('li', null, x.name, ' – ', t('shared by {name}', { name: x.by }), ' ',
    h('button', { class: 'linklike small', type: 'button', onclick: async () => { await api('DELETE', `/api/posts/${p.id}/share/${x.userId}`); toast(t('Removed.')); close(); } }, t('Remove')))));
  const close = modal(t('Show a colleague'), [
    h('p', null, t('The colleagues you choose can see this piece of work (read only) under “Shared with me”, even if they do not teach this class. Only staff at this school. It is noted in the activity log.')),
    shares.length ? [h('h3', null, t('Already shared with')), current] : null,
    boxes.length ? [filter, h('div', { class: 'share-list' }, boxes)] : h('p', { class: 'muted' }, t('There is nobody else to add.')),
    field(t('Note (optional)'), note), h('div', { class: 'row end' }, ok)]);
  ok.addEventListener('click', busy(ok, async () => {
    const userIds = boxes.map((b) => b.querySelector('input')).filter((x) => x.checked).map((x) => Number(x.value));
    if (!userIds.length) { toast(t('Choose at least one colleague.'), 'error'); return; }
    await post(`/api/posts/${p.id}/share`, { userIds, note: note.value });
    close(); toast(t('Shared.'));
  }));
}

export async function sharedWithMe(main) {
  const { shared } = await get('/api/shared');
  main.append(h('h1', null, '👥 ', t('Shared with me')),
    h('p', { class: 'muted' }, t('Work colleagues have shown you. You can look at it here; it stays in the pupil’s nest.')));
  if (!shared.length) { main.append(h('div', { class: 'empty' }, t('Nothing has been shared with you yet.'))); return; }
  for (const x of shared) {
    main.append(h('div', { class: 'stack small-gap shared-item' },
      h('p', { class: 'small' }, h('strong', null, t('From {name}', { name: x.by })), x.className ? ' · ' + x.className : '', ' · ', fmtTime(x.at),
        ' ', h('button', { class: 'linklike small', type: 'button', onclick: async () => { await api('DELETE', `/api/posts/${x.post.id}/share/${state.me.user.id}`); go('/shared?t=' + Date.now()); } }, t('Remove from my list'))),
      x.note ? h('p', { class: 'notice' }, '💬 ', x.note) : null,
      postCard(x.post, { showPupil: true })));
  }
}

function feedbackDialog(p, onChange) {
  let sticker = '';
  const text = h('textarea', { rows: 3, placeholder: t('Write a comment') });
  const stickers = h('div', { class: 'row wrap' }, STICKERS.map((s) => {
    const b = h('button', { class: 'sticker-btn', type: 'button' }, s);
    b.addEventListener('click', () => { sticker = sticker === s ? '' : s; [...stickers.children].forEach((x) => x.classList.toggle('on', x.textContent === sticker)); });
    return b;
  }));
  const rec = audioRecorder({ maxSeconds: 120 });
  const nextStep = h('input', { type: 'checkbox' });
  const save = h('input', { type: 'checkbox' });
  const share = h('input', { type: 'checkbox' });
  const shareRow = h('label', { class: 'check hidden indent' }, share, ' 👥 ', t('Colleagues at this school may use it too'));
  save.addEventListener('change', () => shareRow.classList.toggle('hidden', !save.checked));
  const send = h('button', { class: 'btn primary', type: 'button' }, t('Send feedback'));
  // Comment bank (1.9.0): tap a saved comment to use it; filter when the list is long.
  let usedBank = null;
  const bankBox = h('div', { class: 'stack small-gap comment-bank' });
  get('/api/comment-bank').then(({ comments }) => {
    if (!comments.length) { bankBox.append(h('p', { class: 'small muted' }, '💾 ', t('Tick “Save to my comment bank” to reuse a comment with one tap next time.'))); return; }
    const filter = h('input', { type: 'search', placeholder: t('Find a saved comment'), 'aria-label': t('Find a saved comment') });
    const chips = h('div', { class: 'row wrap bank-chips' });
    const draw = () => {
      const q = filter.value.trim().toLowerCase();
      chips.replaceChildren(...comments.filter((c) => !q || c.body.toLowerCase().includes(q)).slice(0, 40).map((c) => {
        const b = h('button', { class: 'chip bank-chip', type: 'button', title: c.mine ? c.body : c.body + ' – ' + t('shared by a colleague') }, c.nextStep ? '👣 ' : '', c.mine ? '' : '👥 ', c.body.length > 60 ? c.body.slice(0, 57) + '…' : c.body);
        b.addEventListener('click', () => { text.value = c.body; nextStep.checked = c.nextStep; usedBank = c.id; text.focus(); });
        const del = c.mine ? h('button', { class: 'chip-x', type: 'button', 'aria-label': t('Remove from my comment bank'), onclick: async (e) => { e.stopPropagation(); await api('DELETE', `/api/comment-bank/${c.id}`); comments.splice(comments.indexOf(c), 1); draw(); } }, '×') : null;
        return h('span', { class: 'bank-item' }, b, del);
      }));
    };
    filter.addEventListener('input', draw);
    draw();
    bankBox.append(h('p', { class: 'small muted' }, '💾 ', t('My comment bank')), comments.length > 8 ? filter : null, chips);
  }).catch(() => {});
  const close = modal(t('Feedback'), [h('p', { class: 'small muted' }, t('Sticker')), stickers, bankBox, field(t('Comment'), text),
    h('label', { class: 'check' }, nextStep, ' 👣 ', t('This comment is a next step (it goes on the child’s “Next steps” list)')),
    h('label', { class: 'check' }, save, ' 💾 ', t('Save to my comment bank')), shareRow,
    h('p', { class: 'small muted' }, t('Or record your voice')), rec.el, send]);
  send.addEventListener('click', busy(send, async () => {
    rec.stop();
    let audioFileId;
    const blob = rec.getBlob();
    if (blob) audioFileId = (await upload('feedback_audio', blob, 'feedback')).id;
    if (nextStep.checked && !text.value.trim()) { toast(t('Write the next step in the comment box.'), 'error'); return; }
    await post(`/api/posts/${p.id}/feedback`, { body: text.value, sticker, audioFileId, nextStep: nextStep.checked });
    if (save.checked && text.value.trim()) await post('/api/comment-bank', { body: text.value, nextStep: nextStep.checked, shared: share.checked }).catch(() => {});
    if (usedBank) post(`/api/comment-bank/${usedBank}/used`, {}).catch(() => {});
    close(); toast(t('Feedback sent.')); onChange?.();
  }));
}

// ---- Adding work (pupils, staff on behalf of a pupil, parents from home) -----------
const KIND_INFO = () => [
  { kind: 'photo', icon: '📷', label: t('Photo') },
  { kind: 'drawing', icon: '🎨', label: t('Drawing') },
  { kind: 'audio', icon: '🎤', label: t('Voice') },
  { kind: 'video', icon: '🎬', label: t('Video') },
  { kind: 'text', icon: '✏️', label: t('Writing') },
  { kind: 'file', icon: '📄', label: t('File') },
];
export function addWork(main, { assignmentId = null, assignment = null, pupilId = null, onDone, title } = {}) {
  const area = h('div', { class: 'stack' });
  const worksheet = assignment?.worksheet && assignment.image;
  const chooser = () => {
    area.replaceChildren(
      h('h1', null, title || (assignment ? assignment.title : t('Add to my nest'))),
      groupNote(),
      consentNote(),
      worksheet ? h('button', { class: 'btn primary big worksheet-btn', type: 'button', onclick: () => capture({ kind: 'drawing', icon: '📝', label: t('Work on the worksheet'), worksheet: true }) }, '📝 ', t('Work on the worksheet')) : null,
      worksheet ? h('p', { class: 'small muted center' }, t('Or add your work another way:')) : null,
      h('div', { class: 'kind-grid' }, KIND_INFO().filter((k) => voiceOk() || !['audio', 'video'].includes(k.kind)).map((k) => h('button', { class: 'kind-btn', type: 'button', onclick: () => capture(k) }, h('span', { class: 'kind-icon' }, k.icon), h('span', null, k.label)))));
  };
  const partners = state.me?.user?.role === 'pupil' ? state.me.partners || [] : [];
  // 1.18.0: keep a full-quality copy for the yearbook? Pupils: only with their family's yearbook choice.
  const keepFull = () => featureOn('yearbook') && (state.me?.user?.role !== 'pupil' || !!state.me.consent?.yearbook);
  // Parents' choices (1.2.0): no recordings without the voice choice; a gentle reminder about photos.
  const pupilConsent = state.me?.user?.role === 'pupil' ? state.me.consent || {} : null;
  const voiceOk = () => !pupilConsent || pupilConsent.voice;
  const consentNote = () => (pupilConsent && !pupilConsent.photos ? h('p', { class: 'notice' }, '📷 ', t('Take photos of your work, not of people.')) : null);
  const groupNote = () => (partners.length ? h('p', { class: 'notice' }, '👫 ', t('This goes into the nests of {names}.', { names: [state.me.user.firstName, ...partners.map((x) => x.firstName)].join(', ') })) : null);
  const capture = async (k) => {
    const caption = h('textarea', { rows: k.kind === 'text' ? 6 : 2, placeholder: k.kind === 'text' ? t('Write here…') : t('Say something about your work (optional)'), maxlength: 5000 });
    const prog = progressBar();
    prog.el.classList.add('hidden');
    let getBlob = null, preview = null, purpose = null, name = '', thinking = null, reflection = null, videoEdit = null, fullBlob = null;
    const ican = state.me?.user?.role === 'pupil' ? icanText(assignment?.ican) : '';
    const reflect = ican ? h('div', { class: 'card stack small-gap reflect-ask' }, h('p', { class: 'big-text' }, '🎯 ', t('I can {what}', { what: ican })),
      h('p', { class: 'small muted' }, t('How did it go?')), reflectButtons(null, (v) => { reflection = v; })) : null;
    if (k.kind === 'photo') {
      const f = await pickFile('image/*', 'environment');
      if (!f) return;
      const blob = await imageToJpeg(f);
      getBlob = async () => blob; purpose = 'post_photo'; name = 'photo.jpg';
      // 1.18.0: a full-quality copy for the yearbook, only when the family agreed (the server checks again)
      if (keepFull()) fullBlob = () => imageToJpeg(f, 6000, 0.92).catch(() => null);
      preview = h('img', { src: URL.createObjectURL(blob), class: 'post-img', alt: '' });
    } else if (k.kind === 'video') {
      const f = await pickFile('video/*', 'environment');
      if (!f) return;
      if (f.size > 300 * 1024 * 1024) { toast(errorText({ code: 'too_large' }), 'error'); return; }
      getBlob = async () => f; purpose = 'post_video'; name = 'video';
      // 1.18.0: trim the start and end, and an optional title shown over the first seconds
      videoEdit = videoEditor(f);
      preview = videoEdit.el;
    } else if (k.kind === 'file') {
      const f = await pickFile('application/pdf,image/*');
      if (!f) return;
      if (f.type.startsWith('image/')) { const blob = await imageToJpeg(f); getBlob = async () => blob; name = 'image.jpg'; } else { getBlob = async () => f; name = f.name; }
      purpose = 'post_file';
      preview = h('p', null, '📄 ', f.name);
    } else if (k.kind === 'drawing') {
      const pad = drawingPad({ background: k.worksheet ? assignment.image : null });
      getBlob = () => pad.toBlob(); purpose = 'post_drawing'; name = k.worksheet ? 'worksheet.jpg' : 'drawing.png';
      preview = pad.el;
      // 1.8.0: explain your thinking out loud while working on the picture (needs the voice choice)
      if (voiceOk() && window.MediaRecorder) {
        thinking = audioRecorder({ maxSeconds: 180 });
        preview = h('div', { class: 'stack' }, pad.el,
          h('details', { class: 'card think-aloud', open: !!k.worksheet }, h('summary', null, '🎤 ', t('Explain your thinking (optional)')),
            h('p', { class: 'small muted' }, t('Record yourself saying how you worked it out.')), thinking.el));
      }
    } else if (k.kind === 'audio') {
      const rec = audioRecorder();
      getBlob = async () => { rec.stop(); await new Promise((r) => setTimeout(r, 300)); return rec.getBlob(); }; purpose = 'post_audio'; name = 'voice';
      preview = rec.el;
    }
    const send = h('button', { class: 'btn primary big', type: 'button' }, '🥚 ', t('Put it in my nest'));
    area.replaceChildren(
      h('button', { class: 'btn ghost', type: 'button', onclick: chooser }, '← ', t('Back')),
      h('h1', null, k.icon, ' ', k.label), groupNote(), preview, field(k.kind === 'text' ? t('Your writing') : t('Caption'), caption), reflect, prog.el, send);
    send.addEventListener('click', busy(send, async () => {
      const warn = personalInfoWarning(caption.value);
      if (warn && !(await confirmBox(warn + ' ' + t('Post anyway?'), { ok: t('Post anyway'), cancel: t('Change it') }))) return;
      const blob = getBlob ? await getBlob() : null;
      if (getBlob && !blob) { toast(t('Nothing recorded yet.'), 'error'); return; }
      if (!blob && !caption.value.trim()) { toast(t('Please write something first.'), 'error'); return; }
      if (thinking) { thinking.stop(); await new Promise((r) => setTimeout(r, 300)); }
      const voice = thinking?.getBlob() || null;
      const edits = videoEdit?.values() || null;
      const extra = edits ? { trimStart: edits.start, trimEnd: edits.end, title: edits.title, full: keepFull() ? 1 : 0 } : {};
      const body = { kind: k.kind, body: caption.value, assignmentId, pupilId, ...(edits?.title ? { title: edits.title } : {}), ...(reflection !== null ? { reflection } : {}) };
      try {
        const fileIds = [];
        if (blob) {
          prog.el.classList.remove('hidden');
          const up = await upload(purpose, blob, name, prog.set, extra);
          fileIds.push(up.id);
          if (fullBlob) { const big = await fullBlob(); if (big) await uploadTo(`/api/files/${up.id}/full`, big).catch(() => {}); }
        }
        if (voice) fileIds.push((await upload('post_audio', voice, 'thinking', prog.set)).id);
        const r = await withConsentCheck((extra) => post('/api/posts', { ...body, fileIds, ...extra }));
        if (!r) return;
        celebrate(r.post.status, r.copies);
        onDone?.(r.post);
      } catch (e) {
        if (e.code === 'offline' && state.me?.user) {
          await saveDraft({ userId: state.me.user.id, post: body, files: [...(blob ? [{ purpose, blob, name, extra }] : []), ...(voice ? [{ purpose: 'post_audio', blob: voice, name: 'thinking' }] : [])] });
          refreshOutbox();
          toast(t('You are offline. Your work is saved on this device and will be sent when you are back online.'));
          onDone?.(null);
          return;
        }
        throw e;
      }
    }));
  };
  chooser();
  main.append(area);
}
// ---- Video trimming and title (1.18.0) ----------------------------------------------
// The pupil chooses where the video starts and ends and can add a short title. Nothing is cut on the device:
// the server does it when it prepares the video, so the original never leaves its usual path.
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
export function videoEditor(file) {
  const video = h('video', { src: URL.createObjectURL(file), controls: true, playsinline: true, preload: 'metadata', class: 'safe-video' });
  let dur = 0, start = 0, end = 0;
  const startIn = h('input', { type: 'range', min: 0, max: 0, step: 0.1, value: 0, 'aria-label': t('Start') });
  const endIn = h('input', { type: 'range', min: 0, max: 0, step: 0.1, value: 0, 'aria-label': t('End') });
  const startLbl = h('output', null, '0:00'), endLbl = h('output', null, '0:00'), lenLbl = h('span', { class: 'small muted' });
  const title = h('input', { type: 'text', maxlength: 60, placeholder: t('For example: My volcano experiment'), autocomplete: 'off' });
  const titlePreview = h('div', { class: 'video-title-preview hidden', 'aria-hidden': 'true' });
  const paint = () => {
    startIn.value = start; endIn.value = end;
    startLbl.textContent = clock(start); endLbl.textContent = clock(end);
    lenLbl.textContent = t('Length: {time}', { time: clock(Math.max(0, end - start)) });
  };
  video.addEventListener('loadedmetadata', () => {
    dur = Number.isFinite(video.duration) ? video.duration : 0;
    end = dur; startIn.max = endIn.max = String(dur); paint();
  });
  startIn.addEventListener('input', () => { start = Math.min(Number(startIn.value), Math.max(0, end - 0.5)); video.currentTime = start; paint(); });
  endIn.addEventListener('input', () => { end = Math.max(Number(endIn.value), start + 0.5); video.currentTime = Math.max(start, end - 0.5); paint(); });
  // While playing, the preview keeps to the chosen part.
  video.addEventListener('timeupdate', () => {
    if (end && video.currentTime > end) { video.pause(); video.currentTime = start; }
    else if (video.currentTime < start - 0.3) video.currentTime = start;
    const showTitle = title.value.trim() && video.currentTime - start < 4;
    titlePreview.textContent = title.value.trim();
    titlePreview.classList.toggle('hidden', !showTitle);
  });
  title.addEventListener('input', () => { titlePreview.textContent = title.value.trim(); titlePreview.classList.toggle('hidden', !title.value.trim()); });
  const here = (which) => h('button', { class: 'btn small', type: 'button', onclick: () => {
    if (which === 'start') start = Math.min(video.currentTime, Math.max(0, end - 0.5)); else end = Math.max(video.currentTime, start + 0.5);
    paint();
  } }, which === 'start' ? '⏮ ' + t('Start here') : '⏭ ' + t('End here'));
  const el = h('div', { class: 'stack video-editor' },
    h('div', { class: 'video-wrap' }, video, titlePreview),
    h('details', { class: 'card stack small-gap', open: true }, h('summary', null, '✂️ ', t('Trim the video')),
      h('p', { class: 'small muted' }, t('Play the video and press “Start here” and “End here”, or move the sliders.')),
      h('div', { class: 'trim-row' }, h('label', null, t('Start'), ' ', startLbl), startIn, here('start')),
      h('div', { class: 'trim-row' }, h('label', null, t('End'), ' ', endLbl), endIn, here('end')),
      lenLbl),
    field('🏷️ ' + t('Title (optional)'), title, t('Shown over the first seconds of the video.')));
  return {
    el,
    values: () => ({ start: start > 0.05 ? Math.round(start * 10) / 10 : 0, end: dur && end < dur - 0.05 ? Math.round(end * 10) / 10 : 0, title: title.value.trim() }),
  };
}

function celebrate(status, copies = 0) {
  const msg = copies ? t('Sent to everyone’s nest!') : status === 'approved' ? t('Your work is in your nest!') : t('Sent! Your teacher will look at it soon.');
  const box = h('div', { class: 'celebrate', role: 'status' }, h('div', { class: 'egg' }, '🥚'), h('p', null, msg));
  document.body.appendChild(box);
  setTimeout(() => box.remove(), 2600);
}

// ---- Quiz player (pupils) -------------------------------------------------------
export async function quizPlayer(main, id) {
  const { quiz } = await get(`/api/quizzes/${id}`);
  if (!quiz.attemptsLeft) {
    main.append(h('div', { class: 'card stack center' }, h('h1', null, quiz.title), h('p', null, t('No tries left for this quiz.')), h('a', { class: 'btn primary', href: '#/quizzes' }, t('Back'))));
    return;
  }
  const answers = quiz.questions.map(() => null);
  const voice = {};
  let i = 0;
  const area = h('div', { class: 'stack quiz' });
  const show = () => {
    const q = quiz.questions[i];
    const body = h('div', { class: 'stack' });
    const setA = (v) => { answers[i] = v; };
    if (q.type === 'choice') body.append(h('div', { class: 'choice-grid' }, q.options.map((o, oi) => {
      const b = h('button', { class: 'choice' + (answers[i] === oi ? ' on' : ''), type: 'button' }, o);
      b.addEventListener('click', () => { setA(oi); [...b.parentNode.children].forEach((x) => x.classList.remove('on')); b.classList.add('on'); });
      return b;
    })));
    if (q.type === 'multi') body.append(h('p', { class: 'small muted' }, t('Choose all the right answers.')), h('div', { class: 'choice-grid' }, q.options.map((o, oi) => {
      const b = h('button', { class: 'choice' + ((answers[i] || []).includes(oi) ? ' on' : ''), type: 'button' }, o);
      b.addEventListener('click', () => { const cur = new Set(answers[i] || []); cur.has(oi) ? cur.delete(oi) : cur.add(oi); setA([...cur]); b.classList.toggle('on'); });
      return b;
    })));
    if (q.type === 'truefalse') body.append(h('div', { class: 'choice-grid' }, [[true, '👍 ' + t('True')], [false, '👎 ' + t('False')]].map(([v, label]) => {
      const b = h('button', { class: 'choice' + (answers[i] === v ? ' on' : ''), type: 'button' }, label);
      b.addEventListener('click', () => { setA(v); [...b.parentNode.children].forEach((x) => x.classList.remove('on')); b.classList.add('on'); });
      return b;
    })));
    if (q.type === 'short') {
      const inp = h('input', { class: 'big-input', value: answers[i] || '', autocomplete: 'off', autocapitalize: 'off' });
      inp.addEventListener('input', () => setA(inp.value));
      body.append(inp, h('div', { class: 'row wrap' }, ['ë', 'é', 'ä', 'è', 'ü', 'ö', 'ç'].map((c) => h('button', { class: 'chip', type: 'button', onclick: () => { inp.value += c; setA(inp.value); inp.focus(); } }, c))));
    }
    if (q.type === 'order') {
      const items = answers[i] ? answers[i].map((idv) => q.items.find((x) => x.id === idv)) : [...q.items];
      setA(items.map((x) => x.id));
      const list = h('ol', { class: 'order-list' });
      const paint = () => list.replaceChildren(...items.map((it, k) => h('li', null, h('span', null, it.text),
        h('span', null, h('button', { class: 'icon-btn', type: 'button', 'aria-label': t('Move up'), disabled: k === 0, onclick: () => { [items[k - 1], items[k]] = [items[k], items[k - 1]]; setA(items.map((x) => x.id)); paint(); } }, '▲'),
          h('button', { class: 'icon-btn', type: 'button', 'aria-label': t('Move down'), disabled: k === items.length - 1, onclick: () => { [items[k + 1], items[k]] = [items[k], items[k + 1]]; setA(items.map((x) => x.id)); paint(); } }, '▼')))));
      paint();
      body.append(list);
    }
    if (q.type === 'match') {
      const chosen = answers[i] ? [...answers[i]] : q.left.map(() => '');
      setA(chosen);
      body.append(h('div', { class: 'stack small-gap' }, q.left.map((l, li) => {
        const sel = h('select', { class: 'big-select' }, h('option', { value: '' }, '…'), q.right.map((r) => h('option', { value: r.id, selected: chosen[li] === r.id }, r.text)));
        sel.addEventListener('change', () => { chosen[li] = sel.value; setA([...chosen]); });
        return h('div', { class: 'match-row' }, h('strong', null, l), ' → ', sel);
      })));
    }
    if (q.type === 'voice' && state.me?.consent && !state.me.consent.voice) {
      body.append(h('p', { class: 'notice' }, '🎤 ', t('Recordings are not switched on for you. Ask your teacher.')));
    } else if (q.type === 'voice') {
      // 1.35.1: one recorder for each question, kept when the pupil comes back to it (a new one lost the recording)
      voice[i] = voice[i] || audioRecorder({ maxSeconds: 120 });
      body.append(voice[i].el);
    }
    const last = i === quiz.questions.length - 1;
    const next = h('button', { class: 'btn primary big', type: 'button' }, last ? t('Finish') : t('Next') + ' →');
    next.addEventListener('click', busy(next, async () => {
      voice[i]?.stop(); // a recording ends when the pupil leaves its question
      if (!last) { i++; show(); return; }
      // 1.35.1 (an outside tester's suggestion): a pupil could tap Next through every question and finish with
      // 0 out of 5. Before the quiz is handed in, say which questions have no answer yet and offer to go back.
      const canRecord = !(state.me?.consent && !state.me.consent.voice);
      const open = unanswered(quiz.questions, answers, { canRecord, recorded: (k) => !!voice[k]?.hasRecording() });
      if (open.length && !(await confirmBox(t('Questions without an answer yet: {list}. Finish anyway?', { list: open.map((k) => k + 1).join(', ') }),
        { ok: t('Finish anyway'), cancel: t('Back to the questions') }))) { i = open[0]; show(); return; }
      const voiceFiles = {};
      for (const [qi, rec] of Object.entries(voice)) {
        rec.stop(); await new Promise((r) => setTimeout(r, 300));
        const b = rec.getBlob();
        if (b) voiceFiles[qi] = (await upload('quiz_voice', b, 'answer')).id;
      }
      const res = await post(`/api/quizzes/${id}/attempt`, { answers, voiceFiles });
      area.replaceChildren(h('div', { class: 'card stack center' },
        h('div', { class: 'big-emoji' }, res.max && res.score === res.max ? '🏆' : res.score >= res.max / 2 ? '🌟' : '🐣'),
        h('h1', null, t('You got {s} out of {m}!', { s: res.score, m: res.max })),
        h('div', { class: 'row wrap center' }, res.results.map((r, k) => h('span', { class: 'chip' }, `${k + 1}: ${r === null ? '🎤' : r ? '✅' : '❌'}`))),
        res.attemptsLeft ? h('button', { class: 'btn ghost', type: 'button', onclick: () => go(`/quiz/${id}?again=${Date.now()}`) }, '↺ ', t('Try again')) : null,
        h('a', { class: 'btn primary', href: '#/quizzes' }, t('Back to quizzes'))));
    }));
    area.replaceChildren(
      h('div', { class: 'quiz-top' }, h('h1', null, quiz.title), h('span', { class: 'muted' }, `${i + 1} / ${quiz.questions.length}`)),
      h('div', { class: 'card stack' }, h('h2', { class: 'quiz-prompt' }, q.prompt), speakButton([q.prompt, ...(q.options || [])].join('. ')), body),
      h('div', { class: 'row between' }, i > 0 ? h('button', { class: 'btn ghost', type: 'button', onclick: () => { voice[i]?.stop(); i--; show(); } }, '← ', t('Back')) : h('span'), next));
  };
  show();
  main.append(area);
}

// ---- Messages (parents and staff) ----------------------------------------------
export async function messagesList(main) {
  const me = state.me.user;
  const { threads } = await get('/api/threads' + (me.role === 'admin' && query().all ? '?all=1' : ''));
  const newBtn = h('button', { class: 'btn primary', type: 'button', onclick: () => newMessage() }, '✉️ ', t('New message'));
  main.append(
    h('div', { class: 'row between' }, h('h1', null, t('Messages')), newBtn),
    isStaffRole(me.role) ? h('p', { class: 'small muted' }, t('Parents are asked to expect replies during school hours. You are not notified during quiet hours.')) : h('p', { class: 'small muted' }, t('Teachers usually reply during school hours.')),
    me.role === 'admin' ? h('p', { class: 'small' }, query().all ? h('a', { href: '#/messages' }, t('Show only my messages')) : h('a', { href: '#/messages?all=1' }, t('Show all school messages (read-only, logged)'))) : null,
    threads.length ? h('div', { class: 'list' }, threads.map((th) => h('a', { class: 'list-item' + (th.unread ? ' unread' : '') + (th.urgent && me.role !== 'parent' ? ' urgent' : ''), href: `#/messages/${th.id}` },
      h('span', { class: 'avatar' }, th.pupilAvatar),
      h('div', { class: 'grow' }, th.urgent ? h('span', { class: 'urgent-tag' }, '❗ ', t('Urgent')) : null, h('strong', null, me.role === 'parent' ? th.staff : th.parent), h('div', { class: 'small muted' }, t('About {name}', { name: th.pupil }), th.subject ? ' · ' + th.subject : ''),
        th.kept ? h('div', { class: 'small muted' }, '↪ ', t('Passed on to {who} · your copy', { who: th.kept.to })) : null,
        th.last ? h('div', { class: 'small' }, (th.last.mine ? t('You') + ': ' : '') + th.last.body) : null),
      h('div', { class: 'small muted' }, th.last ? fmtTime(th.last.at) : '', th.unread ? h('span', { class: 'badge' }, th.unread) : null))))
      : h('div', { class: 'empty' }, t('No messages yet.')));
}

async function newMessage() {
  const me = state.me.user;
  const c = await get('/api/messaging/contacts');
  const form = h('form', { class: 'stack' });
  const send = h('button', { class: 'btn primary', type: 'submit' }, t('Send'));
  const body = h('textarea', { name: 'body', rows: 5, required: true, maxlength: 5000 });
  const subject = h('input', { name: 'subject', maxlength: 200 });
  if (me.role === 'parent') {
    const child = h('select', { name: 'pupilId' }, c.children.map((k) => h('option', { value: k.id }, k.name)));
    const staffSel = h('select', { name: 'staffId' });
    const none = h('p', { class: 'notice hidden' }, t('Nobody at the school can receive messages about this child yet. Please contact the school office.'));
    const fill = () => {
      const k = c.children.find((x) => String(x.id) === child.value);
      const list = k?.staff || [];
      staffSel.replaceChildren(...list.map((s) => h('option', { value: s.id }, s.name)));
      none.classList.toggle('hidden', list.length > 0); send.disabled = !list.length;
    };
    child.addEventListener('change', fill);
    form.append(field(t('Child'), child), field(t('To'), staffSel), none);
    queueMicrotask(fill);
  } else {
    // Pupils without a parent account are listed last and marked, so an empty "To" list is explained (1.7.1).
    const sorted = [...c.pupils].sort((a, b) => (b.parents.length > 0) - (a.parents.length > 0));
    const pupil = h('select', { name: 'pupilId' }, sorted.map((p) => h('option', { value: p.id }, p.parents.length ? p.name : t('{name} – no parent account yet', { name: p.name }))));
    const parentSel = h('select', { name: 'parentId' });
    const none = h('p', { class: 'notice hidden' }, t('No parent or guardian is linked to this pupil yet, so there is nobody to send it to. An admin can add them under Admin → Parents.'));
    const fill = () => {
      const p = c.pupils.find((x) => String(x.id) === pupil.value);
      const list = p?.parents || [];
      parentSel.replaceChildren(...list.map((s) => h('option', { value: s.id }, s.name)));
      none.classList.toggle('hidden', list.length > 0); send.disabled = !list.length;
    };
    pupil.addEventListener('change', fill);
    form.append(field(t('About'), pupil), field(t('To'), parentSel), none);
    queueMicrotask(fill);
  }
  form.append(field(t('Subject'), subject), field(t('Message'), body), me.role === 'parent' ? urgentBox() : null, send);
  const close = modal(t('New message'), form);
  form.addEventListener('submit', busy(send, async () => {
    const v = formData(form);
    v.urgent = !!form.querySelector('input[name=urgent]')?.checked;
    const r = await post('/api/threads', v);
    close(); go(`/messages/${r.id}`);
  }));
}

// "This is urgent" for parents (1.7.0), with the reminder that emergencies need a phone call.
function urgentBox() {
  return h('div', { class: 'urgent-box stack small-gap' },
    h('label', { class: 'check' }, h('input', { type: 'checkbox', name: 'urgent' }), ' ❗ ', t('This is urgent')),
    h('p', { class: 'small muted' }, t('The teachers get an email straight away, also outside school hours. For an emergency, or anything about your child’s safety today, please phone the school.')));
}

const EVENT_TEXT = () => ({
  added: (e) => t('{by} added {who} to this conversation.', e),
  passed: (e) => t('{by} passed this conversation on to {who}.', e),
  left: (e) => t('{by} left this conversation.', e),
  urgent_done: (e) => t('{by} marked the urgent message as dealt with.', e),
});

export async function messageThread(main, { id }) {
  const d = await get(`/api/threads/${id}`);
  const me = state.me.user;
  const isParent = me.role === 'parent';
  const list = h('div', { class: 'chat' }, d.messages.map((m) => m.event
    ? h('p', { class: 'chat-event small muted' }, (EVENT_TEXT()[m.event] || (() => ''))(m), ' · ', fmtTime(m.at))
    : h('div', { class: 'bubble' + (m.mine ? ' mine' : '') + (m.urgent ? ' urgent' : '') },
      h('div', { class: 'small muted' }, m.urgent ? h('strong', { class: 'urgent-tag' }, '❗ ', t('Urgent'), ' · ') : null, m.from, ' · ', fmtTime(m.at)), h('p', null, m.body), m.mine ? null : translateButton({ kind: 'message', id: m.id }, m.body))));
  const input = h('textarea', { rows: 3, maxlength: 5000, placeholder: t('Write a reply…'), 'aria-label': t('Reply') });
  const urgent = isParent ? urgentBox() : null;
  const send = h('button', { class: 'btn primary', type: 'button' }, t('Send'));
  const reload = () => go(`/messages/${id}?t=${Date.now()}`);
  send.addEventListener('click', busy(send, async () => {
    if (!input.value.trim()) return;
    await post(`/api/threads/${id}/messages`, { body: input.value, urgent: !!urgent?.querySelector('input')?.checked });
    reload();
  }));
  // Staff in the conversation: add a colleague, pass it on, leave, close an urgent request.
  const tools = d.canManage ? h('div', { class: 'row wrap small-gap thread-tools' },
    h('button', { class: 'btn small ghost', type: 'button', onclick: () => colleaguePicker(d, false, reload) }, '➕ ', t('Add a colleague')),
    h('button', { class: 'btn small ghost', type: 'button', onclick: () => colleaguePicker(d, true, reload) }, '↪ ', t('Pass on to a colleague')),
    d.thread.staffList.length > 1 ? h('button', { class: 'btn small ghost', type: 'button', onclick: async () => {
      if (!(await confirmBox(t('Leave this conversation? You will no longer see it. The parent sees that you left.'), { ok: t('Leave') }))) return;
      await post(`/api/threads/${id}/leave`); go('/messages');
    } }, '🚪 ', t('Leave conversation')) : null,
    d.thread.urgent ? h('button', { class: 'btn small', type: 'button', onclick: async () => { await post(`/api/threads/${id}/urgent-done`); reload(); } }, '✓ ', t('Mark urgent message as dealt with')) : null) : null;
  main.append(
    h('a', { href: '#/messages', class: 'btn ghost' }, '← ', t('Messages')),
    h('h1', null, isParent ? d.thread.staff : d.thread.parent),
    h('p', { class: 'muted' }, t('About {name}', { name: d.thread.pupil }), d.thread.subject ? ' · ' + d.thread.subject : '',
      !isParent && d.thread.staffList.length > 1 ? [' · ', t('With {names}', { names: d.thread.staff })] : null),
    d.thread.urgent && !isParent ? h('p', { class: 'notice urgent' }, '❗ ', t('The parent marked this as urgent.')) : null,
    tools,
    list,
    d.kept ? keptNotice(d, id)
      : d.readOnly ? h('p', { class: 'notice' }, t('You are viewing this conversation as an admin. Your view is logged.')) : h('div', { class: 'stack small-gap' }, input, urgent, h('div', { class: 'row end' }, send)));
  list.lastChild?.scrollIntoView?.({ block: 'end' });
}

// 1.28.5: the read-only copy kept after passing a conversation on, and a way to delete it.
function keptNotice(d, id) {
  const del = h('button', { class: 'btn small ghost', type: 'button' }, '🗑 ', t('Delete my copy'));
  del.addEventListener('click', busy(del, async () => {
    if (!(await confirmBox(t('Delete your copy of this conversation? The conversation itself goes on with {who}.', { who: d.thread.kept.to }), { danger: true, ok: t('Delete') }))) return;
    await api('DELETE', `/api/threads/${id}/kept`);
    toast(t('Deleted.')); go('/messages');
  }));
  return h('div', { class: 'notice stack small-gap' },
    h('p', null, '↪ ', t('You passed this conversation on to {who} on {date}. This is your read-only copy of the messages up to then; you do not see new ones.', { who: d.thread.kept.to, date: fmtTime(d.thread.kept.at) })),
    h('div', { class: 'row' }, del));
}

async function colleaguePicker(d, leave, done) {
  const { colleagues } = await get('/api/messaging/colleagues');
  const inIt = new Set(d.thread.staffList.map((x) => x.id));
  const options = colleagues.filter((c) => !inIt.has(c.id));
  if (!options.length) return toast(t('There is nobody else to add.'));
  const sel = h('select', null, options.map((c) => h('option', { value: c.id }, c.name)));
  const ok = h('button', { class: 'btn primary', type: 'button' }, leave ? t('Pass on') : t('Add'));
  const close = modal(leave ? t('Pass on to a colleague') : t('Add a colleague'), [
    h('p', null, leave
      ? t('Your colleague takes over this conversation. They see all earlier messages. You keep a read-only copy of the messages up to now, but do not see new ones. The parent sees that it was passed on.')
      : t('Your colleague joins this conversation and sees all earlier messages. The parent sees who joined.')),
    field(t('Colleague'), sel), h('div', { class: 'row end' }, ok)]);
  ok.addEventListener('click', busy(ok, async () => {
    await post(`/api/threads/${d.thread.id}/staff`, { userId: Number(sel.value), leave });
    close(); toast(leave ? t('Passed on.') : t('Added.'));
    if (leave) go('/messages'); else done();
  }));
}

export async function announcements(main) {
  const me = state.me.user;
  const { announcements: list } = await get('/api/announcements');
  main.append(h('div', { class: 'row between' }, h('h1', null, t('News')),
    isStaffRole(me.role) ? h('button', { class: 'btn primary', type: 'button', onclick: () => newAnnouncement() }, '📣 ', t('New announcement')) : null));
  main.append(list.length ? h('div', { class: 'stack' }, list.map((a) => h('article', { class: 'card stack small-gap' + (a.kind === 'story' ? ' story' : ''), 'data-id': a.id },
    h('div', { class: 'row between' }, h('h2', null, a.kind === 'story' ? '📸 ' : '', a.title), a.canDelete ? h('button', { class: 'icon-btn', 'aria-label': t('Delete'), type: 'button', onclick: async () => { if (await confirmBox(t('Delete this announcement?'), { danger: true, ok: t('Delete') })) { await api('DELETE', `/api/announcements/${a.id}`); go('/news?t=' + Date.now()); } } }, '🗑') : null),
    h('div', { class: 'small muted' }, a.className || t('Whole school'), ' · ', a.author, ' · ', fmtTime(a.at)),
    a.body ? h('p', { class: 'pre' }, a.body) : null,
    a.body && !a.canDelete ? translateButton({ kind: 'news', id: a.id }, a.body) : null,
    storyPart(a),
    a.families !== undefined ? h('p', { class: 'small muted seen-by' }, '👀 ', t('Seen by {n} of {m} families', { n: a.seen, m: a.families })) : null))) : h('div', { class: 'empty' }, t('No news yet.')));
  // "Seen by" (1.9.0): families tell the school which news they have seen (staff only see a number).
  if (state.me.user.role === 'parent' && list.length && 'IntersectionObserver' in window) {
    const pending = new Set();
    let timer = null;
    const flush = () => { const ids = [...pending]; pending.clear(); if (ids.length) post('/api/announcements/seen', { ids }).catch(() => {}); };
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) { pending.add(Number(e.target.dataset.id)); io.unobserve(e.target); }
      clearTimeout(timer); timer = setTimeout(flush, 1500);
    }, { threshold: 0.5 });
    main.querySelectorAll('article[data-id]').forEach((el) => io.observe(el));
  }
}
function storyPart(a) {
  if (a.kind !== 'story') return null;
  const staff = isStaffRole(state.me.user.role);
  const out = [];
  if (a.hidden) out.push(h('p', { class: 'notice' }, '🛡️ ', staff ? t('The photos are hidden from families: a family has changed its choices for {names}. Delete this story or post it again without them.', { names: (a.blockedNames || []).join(', ') }) : t('The photos are not shown at the moment.')));
  if (a.files?.length) out.push(h('div', { class: 'story-media' + (a.hidden ? ' faded' : '') }, a.files.map((f) => mediaEl({ ...f, kind: f.mime.startsWith('video/') ? 'video' : 'photo' }))));
  // 1.23.1: a reminder for families (and staff see what families see)
  if (a.files?.length && !a.hidden && !a.noChildren && (staff || state.me.user.role === 'parent')) out.push(h('p', { class: 'small story-keep' }, '🔒 ', t("These photos show other people's children: please don't share them outside Dyson-Nestbox.")));
  if (staff) out.push(h('p', { class: 'small muted' }, '👀 ', a.noChildren ? t('No children can be seen.') : t('Children who can be seen: {names}', { names: (a.shownNames || []).join(', ') || '–' })));
  if (a.canHeart && featureOn('family_comments')) {
    const heart = h('button', { class: 'heart-btn' + (a.hearted ? ' on' : ''), type: 'button', 'aria-pressed': String(!!a.hearted), 'aria-label': t('Heart') }, a.hearted ? '❤️' : '🤍', ' ', String(a.hearts));
    heart.addEventListener('click', busy(heart, async () => {
      const r = await post(`/api/announcements/${a.id}/heart`, { on: !a.hearted });
      a.hearted = r.hearted; a.hearts = r.hearts;
      heart.replaceChildren(a.hearted ? '❤️' : '🤍', ' ', String(a.hearts)); heart.classList.toggle('on', a.hearted);
    }));
    out.push(h('div', { class: 'row' }, heart));
  } else if (a.hearts) out.push(h('p', { class: 'small muted' }, '❤️ ', t('{n} hearts from families', { n: a.hearts })));
  return out;
}
export function newAnnouncement(classId) {
  const me = state.me;
  const sel = h('select', { name: 'classId' }, me.user.role === 'admin' ? h('option', { value: '' }, t('Whole school')) : null, (me.classes || []).map((c) => h('option', { value: c.id, selected: String(c.id) === String(classId) }, c.name)));
  const form = h('form', { class: 'stack' }, field(t('For'), sel), field(t('Title'), h('input', { name: 'title', required: true, maxlength: 200 })), field(t('Message'), h('textarea', { name: 'body', rows: 5, maxlength: 5000 })));
  // 1.8.0: class story – photos and videos, and which children can be seen in them
  const media = [];
  const prev = h('div', { class: 'story-media' });
  const who = h('div', { class: 'stack small-gap hidden story-who' });
  const noKids = h('input', { type: 'checkbox' });
  let kidBoxes = [];
  const loadKids = async () => {
    kidBoxes = [];
    const cid = sel.value;
    if (!cid) { who.replaceChildren(h('label', { class: 'check' }, noKids, ' ', t('No child can be seen in these photos or videos')), h('p', { class: 'small muted' }, t('School-wide news: only photos where no child can be seen.'))); noKids.checked = true; noKids.disabled = true; return; }
    noKids.disabled = false;
    const { pupils } = await get(`/api/classes/${cid}`);
    kidBoxes = pupils.map((p) => {
      const ok = p.consent?.allowed?.photos && p.consent?.allowed?.share;
      return h('label', { class: 'chip' + (ok ? '' : ' disabled'), title: ok ? '' : t('This family has not agreed to photos that other families see') }, h('input', { type: 'checkbox', value: p.id, disabled: !ok }), ' ', p.avatar, ' ', p.name, ok ? '' : ' 🚫');
    });
    who.replaceChildren(h('p', { class: 'strong' }, '👀 ', t('Which children can be seen?')),
      h('p', { class: 'small muted' }, t('Tick every child who can be seen. Children marked 🚫 must not be in the photos: their family has not agreed to other families seeing them.')),
      h('div', { class: 'row wrap' }, kidBoxes), h('label', { class: 'check' }, noKids, ' ', t('No child can be seen (for example, a display or a model)')));
  };
  sel.addEventListener('change', () => { if (media.length) loadKids(); });
  const addMedia = h('button', { class: 'btn ghost', type: 'button' }, '📷 ', t('Add photos or videos'));
  addMedia.addEventListener('click', async () => {
    const f = await pickFile('image/*,video/*');
    if (!f) return;
    if (media.length >= 12) { toast(t('Up to 12 photos or videos.'), 'error'); return; }
    if (f.type.startsWith('video/')) {
      if (f.size > 300 * 1024 * 1024) { toast(errorText({ code: 'too_large' }), 'error'); return; }
      media.push({ blob: f, purpose: 'story_video', name: 'video' }); prev.append(h('video', { src: URL.createObjectURL(f), controls: true, class: 'safe-video' }));
    } else {
      const blob = await imageToJpeg(f);
      media.push({ blob, purpose: 'story_photo', name: 'photo.jpg' }); prev.append(h('img', { src: URL.createObjectURL(blob), class: 'post-img', alt: '' }));
    }
    if (media.length === 1) { who.classList.remove('hidden'); await loadKids(); }
  });
  const prog = progressBar(); prog.el.classList.add('hidden');
  const send = h('button', { class: 'btn primary', type: 'submit' }, t('Post announcement'));
  form.append(h('div', { class: 'field' }, addMedia, prev), who,
    h('p', { class: 'small muted' }, t('Families get an email in their own language saying there is news. The text itself stays in Dyson-Nestbox.')), prog.el, send);
  const close = modal(t('New announcement'), form);
  form.addEventListener('submit', busy(send, async () => {
    const d = formData(form);
    const pupilIds = kidBoxes.map((b) => b.querySelector('input')).filter((x) => x.checked).map((x) => Number(x.value));
    if (media.length && !pupilIds.length && !noKids.checked) { toast(t('Tick the children who can be seen, or “No child can be seen”.'), 'error'); return; }
    if (media.length && pupilIds.length && noKids.checked) { toast(t('You ticked children and “No child can be seen”. Please choose one.'), 'error'); return; }
    const fileIds = [];
    if (media.length) prog.el.classList.remove('hidden');
    for (const [i, m] of media.entries()) fileIds.push((await upload(m.purpose, m.blob, m.name, (f) => prog.set((i + f) / media.length))).id);
    try {
      await post('/api/announcements', { ...d, classId: d.classId || null, fileIds, pupilIds, noChildren: media.length ? noKids.checked : false });
    } catch (e) {
      if (e.code === 'story_consent') { toast(t('These families have not agreed: {names}. Untick them and use photos where they cannot be seen.', { names: (e.data?.names || []).join(', ') }), 'error'); return; }
      throw e;
    }
    close(); toast(t('Announcement posted.')); go('/news?t=' + Date.now());
  }));
}

// ---- Report a concern ------------------------------------------------------------
export function reportConcern({ pupilId, postId } = {}) {
  const body = h('textarea', { rows: 5, required: true, maxlength: 5000 });
  const send = h('button', { class: 'btn primary', type: 'button' }, t('Send to the safeguarding lead'));
  const close = modal(t('Report a concern'), [
    h('p', null, t('Your report goes straight to the school’s safeguarding lead.'), ' ', dangerText()),
    field(t('What happened?'), body), send]);
  send.addEventListener('click', busy(send, async () => {
    if (!body.value.trim()) return;
    await post('/api/concerns', { body: body.value, pupilId, postId });
    close(); toast(t('Thank you. Your concern has been sent.'));
  }));
}

// ---- Settings -----------------------------------------------------------------
// 1.42.0: low data, the data counter, and what this device keeps for times without a connection.
function dataCard() {
  const again = () => go('/settings?t=' + Date.now());
  const card = h('div', { class: 'card stack' },
    h('div', { class: 'row between wrap' }, h('h2', null, '📶 ', t('Data and offline')), state.me.user.role !== 'pupil' ? howLink('guides/low-data.md') : null), lowDataCard(again));
  const minutes = keepMinutes(state.me);
  if (minutes && keepAvailable()) {
    const box = h('input', { type: 'checkbox', checked: keepChoice() });
    box.addEventListener('change', async () => { await setKeepChoice(box.checked); toast(box.checked ? t('The pages you open from now on are kept on this device.') : t('Removed from this device.')); });
    card.append(h('h3', null, t('Reading without a connection')),
      h('label', { class: 'check' }, box, ' ', t('Keep the pages I open on this device, so that I can read them without a connection')),
      h('p', { class: 'small muted' }, (minutes >= 24 * 60
        ? t('A page can be read for {n} days after you last opened it.', { n: Math.round(minutes / 1440) })
        : t('A page can be read for {n} hours after you last opened it.', { n: Math.round(minutes / 60) })) + ' '
        + t('News, the calendar, your class or your child’s work and what there is to practise are kept. Messages, forms, plans and health information never are. Everything is removed when you sign out. Only switch this on on a device that is yours.')));
  }
  const books = h('p', { class: 'small' });
  const clear = h('button', { class: 'btn ghost small', type: 'button' }, '🗑 ', t('Remove everything kept on this device'));
  clear.addEventListener('click', async () => {
    if (!(await confirmBox(t('Remove the pages and books kept on this device? Work waiting to be sent stays.'), { ok: t('Remove') }))) return;
    await setKeepChoice(false); await removeAllKept();
    toast(t('Removed from this device.')); again();
  });
  keptBooks().then((list) => {
    if (list.length) books.append('📚 ', t('Books kept on this device: {n}.', { n: list.length }), ' ', h('a', { href: '#/kept-books' }, t('See them')));
    if (list.length || keepChoice()) card.append(books, h('div', null, clear));
  });
  return card;
}

export async function settings(main) {
  const me = state.me.user;
  const lang = h('select', { 'aria-label': t('Language') }, Object.entries(UI_LANGS).map(([c, n]) => h('option', { value: c, selected: c === me.lang }, n)));
  lang.addEventListener('change', async () => { await api('PUT', '/api/me', { lang: lang.value }); await setLang(lang.value); await refreshMe(); go('/settings?t=' + Date.now()); });
  const reading = accessForm(me.access || {}, async (a) => {
    me.access = a; applyAccess(a);
    await api('PUT', '/api/me', { access: a }).catch(() => {});
  }, { pupil: me.role === 'pupil' });
  main.append(h('h1', null, t('Settings')), h('div', { class: 'card stack' }, h('h2', null, t('Language')), lang),
    h('div', { class: 'card stack' }, h('h2', null, t('Accessibility: reading and seeing')), h('p', { class: 'small muted' }, t('Dyslexia font, easier spacing, larger text, higher contrast and less movement. Saved with your account, so they work on every device.'), ' ', howLink('guides/accessibility.md')), reading),
    notificationsCard() || (featureOn('web_push') ? webPushCard() : null) || '', androidCard() || '', dataCard());
  if (me.role !== 'pupil' && (state.me.feedbackEmail || state.me.feedbackBox)) {
    // 1.10.0: ideas and feedback go to the people who develop Dyson-Nestbox (FEEDBACK_EMAIL).
    // 1.50.0: on a server that saves ideas (FEEDBACK_EXPORT_TOKEN) the form sends them to the server, without a name.
    main.append(h('div', { class: 'card stack' }, h('h2', null, '💡 ', t('Ideas and feedback')),
      h('p', { class: 'small muted' }, state.me.feedbackBox
        ? t('Tell the people who develop Dyson-Nestbox what would make it better. Your message is saved without your name.')
        : t('Tell the people who develop Dyson-Nestbox what would make it better. It opens your own email program; you see everything before you send it.')),
      h('div', null, h('button', { class: 'btn', type: 'button', onclick: () => import('./health.js').then((m) => m.sendFeedback()) }, '✉️ ', t('Send an idea or feedback')))));
  }
  if (me.role !== 'pupil') {
    const digest = h('select', { 'aria-label': t('Email updates') }, [['instant', t('Straight away')], ['daily', t('Once a day')], ['weekly', t('Once a week (Friday)')], ['none', t('Never')]].map(([v, l]) => h('option', { value: v, selected: v === me.digest }, l)));
    digest.addEventListener('change', async () => { await api('PUT', '/api/me', { digest: digest.value }); toast(t('Saved.')); });
    const weekly = me.role === 'parent' ? (() => {
      // 1.9.0: Friday summary; a picture of the best work only if the family turns it on.
      const sum = h('input', { type: 'checkbox', checked: me.weeklySummary !== false });
      const pic = h('input', { type: 'checkbox', checked: !!me.weeklyPicture, disabled: me.weeklySummary === false });
      sum.addEventListener('change', async () => { await api('PUT', '/api/me', { weeklySummary: sum.checked }); me.weeklySummary = sum.checked; pic.disabled = !sum.checked; toast(t('Saved.')); });
      pic.addEventListener('change', async () => { await api('PUT', '/api/me', { weeklyPicture: pic.checked }); me.weeklyPicture = pic.checked; toast(t('Saved.')); });
      return [h('label', { class: 'check' }, sum, ' 📬 ', t('A short summary every Friday: how many pieces of work, feedback and next steps')),
        h('label', { class: 'check' }, pic, ' 🖼 ', t('Include a picture of the best work of the week')),
        h('p', { class: 'small muted' }, t('A picture in an email leaves Dyson-Nestbox and stays in your mailbox. Only turn this on if you are happy with that.'))];
    })() : null;
    main.append(h('div', { class: 'card stack' }, h('h2', null, t('Email updates')), h('p', { class: 'small muted' }, t('Emails never contain pupil work, only a link to sign in.')), digest, weekly));
  }
  if (me.role !== 'pupil' && !state.me.demo) {
    const cur = h('input', { type: 'password', autocomplete: 'current-password' });
    const nw = h('input', { type: 'password', autocomplete: 'new-password', minlength: 10 });
    const b = h('button', { class: 'btn primary', type: 'button' }, t('Change password'));
    b.addEventListener('click', busy(b, async () => { await post('/api/me/password', { current: cur.value, next: nw.value }); cur.value = nw.value = ''; toast(t('Password changed. Other devices have been signed out.')); }));
    main.append(h('div', { class: 'card stack' }, h('h2', null, t('Password')), passwordField(t('Current password'), cur), passwordField(t('New password'), nw, t('At least 10 characters.')), b));
    main.append(twoFactorCard(me));
  }
  const out = h('button', { class: 'btn ghost', type: 'button' }, t('Sign out'));
  out.addEventListener('click', busy(out, signOut));
  main.append(h('div', { class: 'card stack' }, h('h2', null, t('Privacy')), h('a', { href: '#/privacy' }, t('What Dyson-Nestbox stores')), out));
}
function twoFactorCard(me) {
  // 1.28.2: changing two-step sign-in asks for the password (and a current code when it is already on); people
  // whose role needs it cannot turn it off, only move it to a new phone.
  const required = !!state.me.twoStep?.required;
  const card = h('div', { class: 'card stack' }, h('h2', null, t('Two-step sign-in')));
  const pwField = () => { const i = h('input', { type: 'password', autocomplete: 'current-password' }); return [i, me.hasPassword ? passwordField(t('Current password'), i) : null]; };
  const codeField = () => { const i = h('input', { inputmode: 'numeric', maxlength: 7, autocomplete: 'one-time-code' }); return [i, field(t('Current code'), i)]; };
  function startSetup(body) {
    return async () => {
      const s = await post('/api/me/totp/setup', body());
      const code = h('input', { inputmode: 'numeric', maxlength: 7, autocomplete: 'one-time-code' });
      const ok = h('button', { class: 'btn primary', type: 'button' }, t('Confirm'));
      card.replaceChildren(h('h2', null, t('Two-step sign-in')), h('p', null, t('1. Scan this code with your authenticator app.')), h('div', { class: 'qr-box' }, qrSvg(s.uri, { size: 200, label: t('Authenticator QR code') })),
        h('p', { class: 'small' }, t('Or type this key:'), ' ', h('code', null, s.secret)), h('p', null, t('2. Enter the 6-digit code it shows.')), code, ok);
      code.focus();
      ok.addEventListener('click', busy(ok, async () => { await post('/api/me/totp/enable', { code: code.value }); await refreshMe(); toast(t('Two-step sign-in is on.')); go('/'); }));
    };
  }
  if (me.totpEnabled) {
    const [pw, pwBox] = pwField();
    const [code, codeBox] = codeField();
    const move = h('button', { class: 'btn', type: 'button' }, '📱 ', t('Move to a new phone'));
    move.addEventListener('click', busy(move, startSetup(() => ({ password: pw.value, code: code.value }))));
    const off = required ? null : h('button', { class: 'btn ghost', type: 'button' }, t('Turn off'));
    off?.addEventListener('click', busy(off, async () => { await post('/api/me/totp/disable', { password: pw.value, code: code.value }); await refreshMe(); go('/settings?t=' + Date.now()); }));
    card.append(h('p', null, '✅ ', t('Two-step sign-in is on.')),
      required ? h('p', { class: 'small muted' }, t('Your account needs two-step sign-in, so it cannot be turned off.')) : null,
      h('div', { class: 'stack small-gap' }, pwBox, codeBox, h('div', { class: 'row wrap' }, move, off)));
    return card;
  }
  const [pw, pwBox] = pwField();
  const start = h('button', { class: 'btn primary', type: 'button' }, t('Turn on two-step sign-in'));
  card.append(h('p', null, t('Use an authenticator app (for example Aegis, FreeOTP, Google or Microsoft Authenticator) to make your account much safer.')), pwBox, h('div', null, start));
  start.addEventListener('click', busy(start, startSetup(() => ({ password: pw.value }))));
  return card;
}

/** 1.28.2: the only page for someone who must use two-step sign-in and has not set it up (or not used it) yet. */
export async function twoStepPage(main) {
  if (!state.me) return go('/');
  const ts = state.me.twoStep || {};
  if (!state.me.mustSetupTotp) return go('/');
  const why = {
    admin: t('As an admin you can see all of the school’s data, so your account needs a second step when you sign in.'),
    role: t('Your account can see sensitive records about children (safeguarding concerns, learning plans or every class), so it needs a second step when you sign in.'),
    school: t('Your school asks every member of staff to use a second step when they sign in.'),
  }[ts.reason] || '';
  const out = h('button', { class: 'btn ghost', type: 'button' }, t('Sign out'));
  out.addEventListener('click', busy(out, signOut));
  main.append(h('h1', null, '🔐 ', t('Two-step sign-in')),
    h('div', { class: 'card stack' }, h('p', null, why),
      h('p', { class: 'small muted' }, t('You need an authenticator app on your phone, for example Aegis or FreeOTP (free and open source), Google Authenticator or Microsoft Authenticator. Each time you sign in, you type your password and the 6-digit code the app shows.'))));
  if (ts.enabled) {
    main.append(h('div', { class: 'card stack' }, h('p', null, t('You already use two-step sign-in. Please sign out and sign in again with your password and your code.')), h('div', null, out)));
    return;
  }
  main.append(twoFactorCard({ ...state.me.user, totpEnabled: false }), h('div', { class: 'card stack' }, h('div', null, out)));
}

// 1.16.5: staff see a class as a pupil does, through the class's sample pupil, and come back with one tap.
export async function enterPupilView(classId, { reset = false, then = '/', board = false, as = 'pupil' } = {}) {
  await post('/api/me/view', { as, classId, reset, name: t('Sample pupil'), familyName: t('Sample family') });
  clearPracticeStorage();
  state.practiceApps = null;
  try { board ? sessionStorage.setItem('nestbox.board', '1') : sessionStorage.removeItem('nestbox.board'); } catch {}
  await refreshMe();
  go(then);
}
/** 1.18.0: "Try it as a pupil" – opens the pupil view of the class straight on this task, quiz or list. */
export function tryAsPupil(classId, path) {
  if (!state.me?.pupilView || !classId) return null;
  const b = h('button', { class: 'btn ghost', type: 'button', title: t('See Dyson-Nestbox as a pupil of this class sees it, with a sample pupil. Families never see the sample pupil.') }, '🧒 ', t('Try it as a pupil'));
  b.addEventListener('click', busy(b, () => enterPupilView(Number(classId), { then: path })));
  return h('div', { class: 'row end try-pupil' }, b);
}
export async function leavePupilView() {
  try { if (document.fullscreenElement) await document.exitFullscreen(); sessionStorage.removeItem('nestbox.board'); } catch {}
  await post('/api/me/view', { as: 'staff' });
  clearPracticeStorage();
  state.practiceApps = null;
  await refreshMe();
  go('/');
}
/** 1.18.0: full screen first (browsers only allow it straight after a tap), then the pupil view. */
export async function boardPupilView(classId) {
  try { await document.documentElement.requestFullscreen?.(); } catch {}
  return enterPupilView(classId, { board: true });
}
/** The three ways in, for one class: as a pupil, as its family, or as a pupil on the board. */
export function previewButtons(classId, { small = false } = {}) {
  const cls = 'btn ' + (small ? 'small' : 'ghost');
  const mk = (label, fn, title) => {
    const b = h('button', { class: cls, type: 'button', title }, label);
    b.addEventListener('click', async () => { b.disabled = true; try { await fn(); } catch (e) { toast(errorText(e), 'error'); b.disabled = false; } });
    return b;
  };
  return [
    mk('🧒 ' + t('Pupil view'), () => enterPupilView(classId), t('See Dyson-Nestbox as a pupil of this class sees it, with a sample pupil. Families never see the sample pupil.')),
    mk('👪 ' + t('Family view'), () => enterPupilView(classId, { as: 'family' }), t('See what a family of this class sees, with the sample pupil’s sample family.')),
    mk('📺 ' + t('On the board'), () => boardPupilView(classId), t('The pupil view in full screen, to show the class how something works.')),
  ];
}
/** Staff: choose a class (if there are several) and open its pupil view. */
export function pupilViewDialog() {
  const classes = state.me?.classes || [];
  if (classes.length === 1) return enterPupilView(classes[0].id).catch((e) => toast(errorText(e), 'error'));
  modal(t('Pupil view'), h('div', { class: 'stack' },
    h('p', null, t('See Dyson-Nestbox as a pupil of this class sees it, with a sample pupil. Families never see the sample pupil.')),
    h('p', { class: 'small muted' }, t('Which class?')),
    h('div', { class: 'stack small-gap' }, classes.map((c) => h('div', { class: 'row between wrap card' }, h('strong', null, c.name), h('div', { class: 'row wrap' }, previewButtons(c.id, { small: true })))))));
}
/** Settings of the sample pupil (or family): language and reading settings, to try what a child will see. */
export function sampleSettings() {
  const lang = h('select', { 'aria-label': t('Language') }, Object.entries(UI_LANGS).map(([c, n]) => h('option', { value: c, selected: c === state.lang }, n)));
  lang.addEventListener('change', async () => { await api('PUT', '/api/me', { lang: lang.value }); await setLang(lang.value); await refreshMe(); go(location.hash.slice(1) || '/'); });
  const saved = h('span', { class: 'small muted', 'aria-live': 'polite' });
  const pupilSide = state.me?.user?.role === 'pupil';
  modal(t('Settings of the sample'), h('div', { class: 'stack' },
    field(t('Language'), lang),
    pupilSide ? h('div', { class: 'stack small-gap' }, h('strong', null, '👓 ', t('Reading and seeing settings')),
      accessForm(state.me.user.access || {}, async (a) => { await api('PUT', '/api/me', { access: a }); await refreshMe(); applyAccess(); saved.textContent = t('Saved.'); }, { pupil: true }), saved) : null));
}

export async function signOut() {
  // 1.16.5: in the pupil view (1.18.0: and the family view), "I'm finished" / sign out goes back to the staff account.
  if (state.me?.preview) { await leavePupilView().catch((e) => toast(errorText(e), 'error')); return; }
  // Work saved offline is sent first; anything still waiting stays on the device for next time (1.4.0).
  if (!(await outboxBeforeSignOut())) return;
  if (state.me?.user?.role === 'pupil') { await practiceApps().catch(() => {}); clearPracticeStorage(); }
  state.practiceApps = null;
  // In the Android app: this person's phone notifications stop, and their key is deleted on the server.
  let newsKey = '';
  try { newsKey = window.NestboxApp?.signedOut?.() || ''; } catch {}
  if (newsKey) await post('/api/app/news-token/delete', { token: newsKey }).catch(() => {});
  await pushSignedOut().catch(() => {}); // 1.13.0: this browser's notifications stop too
  try { window.NestboxApp?.setUser?.(''); } catch {} // 1.15.0: the app stops capturing for this person
  await post('/api/logout').catch(() => {});
  await wipeKeptPages(); // 1.42.0: pages kept for reading offline go with the session (kept books stay: they hold no personal data)
  state.me = null;
  try { sessionStorage.clear(); } catch {}
  go('/');
}

// 1.20.0: before yearbook files leave Dyson-Nestbox – only children whose families agreed may be recognisable,
// and file names can be neutral (class-0001.jpg) instead of children's names. Resolves to { neutral } or null.
export function yearbookConfirm() {
  return new Promise((resolve) => {
    const sure = h('input', { type: 'checkbox' });
    const neutral = h('input', { type: 'checkbox', checked: true });
    const go2 = h('button', { class: 'btn primary', type: 'button', disabled: true }, '⬇️ ', t('Download'));
    sure.addEventListener('change', () => { go2.disabled = !sure.checked; });
    let done = false;
    const close = modal(t('Before you download'), h('div', { class: 'stack' },
      h('p', null, t('Only children whose families agreed to the yearbook can be recognised in these photos. A photo can also show classmates, for example in the background: leave those photos out or crop them.')),
      h('label', { class: 'check' }, sure, ' ', t('I have checked: no other child can be recognised.')),
      h('label', { class: 'check' }, neutral, ' ', t('Neutral file names (class-0001.jpg) instead of children’s names')),
      h('p', { class: 'small muted' }, t('If a printer receives these files, the school needs a processing agreement with the printer (GDPR art. 28). A template is in the documentation: processor agreement, “Printers”.')),
      h('div', { class: 'row end' }, go2)), { onClose: () => { if (!done) resolve(null); } });
    go2.addEventListener('click', () => { done = true; close(); resolve({ neutral: neutral.checked }); });
  });
}
