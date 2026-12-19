// Staff screens: classes, approvals, pupils and sign-in cards, tasks, quizzes,
// videos and concerns.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { h, t, api, get, post, state, go, toast, fieldError, field, formData, busy, modal, confirmBox, fmtDate, fmtTime, upload, query, featureOn, errorText, schoolLangs, langName } from '../core.js';
import { qrSvg } from '../qr.js';
import { postCard, addWork, newAnnouncement, howLink, nextStepsCard, bookDialog, tryAsPupil, previewButtons, yearbookConfirm } from './common.js';
import { readingTab, readingChart } from './reading.js';
import { accessForm } from '../access.js';
import { audioRecorder, pickFile, imageToJpeg } from '../media.js';
import { spellingTab } from './spelling.js';
import { videosTab } from './videos.js';
import { timesTab } from './times.js';
import { standardsPicker, markbookTab } from './markbook.js';
import { saveToLibrary } from './library.js';
import { practiceTab, practiceApps } from './practice.js';
import { consentBadges, classConsentTab, pupilConsentModal } from './consent.js';
import { groupSections } from '../checks.js';

// The staff home page: "Today" (1.12.0). What needs attention in four numbers, the work waiting
// for approval (approve right here), the tasks due soon with how many have handed in, then the classes.
// Layout inspired by the Trellis teacher dashboard by Aleksandar Gjorgjiev
// (https://github.com/Pen-Tester-ORG/SafeTrellis) – written for Dyson-Nestbox, no code copied.
export async function dashboard(main) {
  const me = state.me;
  const classes = me.classes || [];
  const [pending, today, shared, famComments] = await Promise.all([
    get('/api/posts?status=pending&limit=100'),
    get('/api/teacher/today').catch(() => null),
    get('/api/shared?count=1').catch(() => ({ count: 0 })),
    get('/api/comments/pending?count=1').catch(() => ({ count: 0 }))]);
  const hour = new Date().getHours();
  main.append(h('div', { class: 'page-head' },
    h('p', { class: 'eyebrow' }, me.user.role === 'admin' ? t('School workspace') : t('Teacher workspace'), ' · ', fmtDate(new Date().toISOString(), { weekday: 'long', day: 'numeric', month: 'long' })),
    h('h1', { class: 'display' }, hour < 12 ? t('Good morning, {name}', { name: me.user.firstName }) : hour < 18 ? t('Hello {name}', { name: me.user.firstName }) : t('Good evening, {name}', { name: me.user.firstName })),
    h('p', { class: 'lead muted' }, pending.posts.length ? t('Here is what needs your attention today.') : t('Nothing is waiting for you. Enjoy your class!'))));
  const cb = (await import('./cover.js')).coverBanner(); if (cb) main.append(cb); // 1.24.0
  if (famComments.count) main.append(h('p', { class: 'notice' }, '💬 ', t('{n} comment(s) from families are waiting in “To approve”.', { n: famComments.count })));
  if (shared.count) main.append(h('a', { class: 'notice link-notice', href: '#/shared' }, '👥 ', t('Colleagues have shared {n} piece(s) of work with you.', { n: shared.count })));
  if (today) {
    const firstPending = pending.posts[0];
    const tile = (ico, label, n, sub, href, tone = '') => h(href ? 'a' : 'div', { class: 'stat-tile' + (tone ? ' ' + tone : ''), href: href || null },
      h('div', { class: 'row between' }, h('span', { class: 'stat-label' }, label), h('span', { class: 'stat-ico', 'aria-hidden': 'true' }, ico)),
      h('strong', { class: 'stat-num' }, String(n)), h('span', { class: 'small muted' }, sub));
    main.append(h('div', { class: 'stat-tiles' },
      tile('🥚', t('To approve'), today.stats.toApprove, t('Work waiting for you'), firstPending ? `#/class/${firstPending.classId}/approvals` : null, today.stats.toApprove ? 'attention' : ''),
      tile('👧', t('Pupils'), today.stats.pupils, t('In {n} classes', { n: classes.length })),
      tile('📝', t('Open tasks'), today.stats.openTasks, t('Not yet due')),
      tile('🪺', t('Work this week'), today.stats.workThisWeek, t('Added in the last 7 days'))));
    // Needs your review: approve right here, or open the class.
    const review = h('section', { class: 'card stack small-gap' },
      h('div', { class: 'row between wrap' }, h('div', null, h('h2', null, t('Needs your review')), h('p', { class: 'small muted' }, t('Approve here, or open the work to give feedback.'))),
        firstPending ? h('a', { class: 'small', href: `#/class/${firstPending.classId}/approvals` }, t('All to approve'), ' →') : null),
      pending.posts.length ? h('ul', { class: 'plain review-list' }, pending.posts.slice(0, 5).map((p) => {
        const ok = h('button', { class: 'btn small', type: 'button', title: t('Approve') }, '✓ ', t('Approve'));
        const li = h('li', { class: 'review-row' },
          h('span', { class: 'avatar big-avatar', 'aria-hidden': 'true' }, p.pupil.avatar),
          h('div', { class: 'grow' }, h('strong', null, p.assignment || (p.body ? p.body.slice(0, 60) : t('Work'))),
            h('div', { class: 'small muted' }, p.pupil.name, ' · ', (classes.find((c) => c.id === p.classId) || {}).name || '', ' · ', fmtTime(p.createdAt))),
          p.consent?.length ? h('span', { class: 'pill warn' }, t('Check first')) : ok,
          h('a', { class: 'icon-btn', href: `#/class/${p.classId}/approvals`, 'aria-label': t('Open') }, '›'));
        ok.addEventListener('click', busy(ok, async () => { await post(`/api/posts/${p.id}/approve`, {}); li.classList.add('done'); ok.replaceWith(h('span', { class: 'pill ok' }, '✓ ', t('Approved'))); }));
        return li;
      })) : h('div', { class: 'empty' }, t('Nothing waiting. 🎉'), ' ', classes[0] ? h('a', { href: `#/class/${classes[0].id}/tasks` }, t('Set a new task')) : null));
    const dueCard = h('section', { class: 'card stack small-gap' },
      h('div', null, h('h2', null, t('Due soon')), h('p', { class: 'small muted' }, t('Tasks due in the next two weeks, and how many have handed in.'))),
      today.due.length ? h('ul', { class: 'plain due-list' }, today.due.map((d) => {
        const days = Math.round((Date.parse(d.due) - Date.parse(new Date().toISOString().slice(0, 10))) / 86400000);
        const bar = h('div', { class: 'progress' }, h('div', { class: 'progress-fill' }));
        bar.firstChild.style.width = (d.total ? Math.round((d.done / d.total) * 100) : 0) + '%';
        return h('li', { class: 'due-row' },
          h('div', { class: 'row between wrap' }, h('a', { href: `#/task-overview/${d.id}` }, h('strong', null, d.title)),
            h('span', { class: 'pill' + (days <= 1 ? ' warn' : '') }, days <= 0 ? t('Due today') : days === 1 ? t('Due tomorrow') : t('Due {date}', { date: fmtDate(d.due) }))),
          h('div', { class: 'small muted' }, d.className), bar, h('div', { class: 'small muted right' }, t('{n} of {m} handed in', { n: d.done, m: d.total })));
      })) : h('div', { class: 'empty' }, t('No tasks due in the next two weeks.'), ' ', classes[0] ? h('a', { href: `#/class/${classes[0].id}/tasks` }, t('Set a new task')) : null));
    main.append(h('div', { class: 'today-grid' }, review, dueCard));
  } else if (pending.posts.length) main.append(h('a', { class: 'notice link-notice', href: classes[0] ? `#/class/${pending.posts[0].classId}/approvals` : '#/' }, '🥚 ', t('{n} pieces of work are waiting for you to look at.', { n: pending.posts.length })));
  main.append(h('h2', { class: 'section-title' }, t('Your classes')));
  if (!classes.length) main.append(h('div', { class: 'empty' }, me.user.role === 'admin' ? [t('No classes yet.'), ' ', h('a', { href: '#/admin/classes' }, t('Create a class'))] : t('You are not in any classes yet. Ask your school admin.')));
  main.append(h('div', { class: 'card-grid' }, classes.map((c) => {
    const n = pending.posts.filter((p) => p.classId === c.id).length;
    return h('a', { class: 'card class-card', href: `#/class/${c.id}` }, h('span', { class: 'class-icon' }, '🪺'), h('strong', null, c.name), c.yearGroup ? h('span', { class: 'small muted' }, t('Year {y}', { y: c.yearGroup })) : null, n ? h('span', { class: 'pill warn' }, '● ', t('{n} to approve', { n })) : null);
  })));
}

// Tab labels start with an emoji; it is shown to pupils' playful look only (hidden in the formal look).
const tabLabel = (label) => { const m = /^(\S+)\s(.*)$/u.exec(label); return m && /\p{Extended_Pictographic}/u.test(m[1]) ? [h('span', { class: 'tab-ico', 'aria-hidden': 'true' }, m[1]), ' ', m[2]] : [label]; };
// 1.16.2: sections of features the school switched off are left out
const FEATURE_OF_TAB = { plans: 'plans', seating: 'seating', praise: 'praise', spelling: 'spelling', times: 'times', reading: 'reading', books: 'books', vocab: 'vocab', quizzes: 'quizzes', videos: 'videos', practice: 'practice', homereading: 'home_reading', forms: 'forms' };
const TABS = (hasApps) => [['approvals', '🥚 ' + t('To approve')], ['nest', '🪺 ' + t('Class nest')], ['pupils', '👧 ' + t('Pupils')], ['praise', '⭐ ' + t('Praise')], ['seating', '🪑 ' + t('Seating')], ['plans', '🧩 ' + t('Learning plans')], ['tasks', '📝 ' + t('Tasks')], ['spelling', '🐝 ' + t('Spelling')], ['times', '✖️ ' + t('Times tables')], ['reading', '📖 ' + t('Reading aloud')], ['books', '📚 ' + t('Books')], ['homereading', '🏡 ' + t('Home reading')], ['forms', '📋 ' + t('Forms')], ['markbook', '📒 ' + t('Mark book')], ['vocab', '🗣️ ' + t('Vocabulary')], ['quizzes', '❓ ' + t('Quizzes')], ['videos', '🎬 ' + t('Videos')], hasApps ? ['practice', '🎮 ' + t('Practice')] : null, ['consent', '🛡️ ' + t('Parents’ choices')], ['settings', '⚙️ ' + t('Class settings')]].filter(Boolean).filter(([k]) => !FEATURE_OF_TAB[k] || featureOn(FEATURE_OF_TAB[k]));

// 1.35.1 (an outside tester's suggestion): the sections are sorted into five groups – a row of groups, then the
// sections of the group that is open – instead of twenty links in a row, which were hard to scan on a phone.
// Which section is in which group: CLASS_GROUPS in checks.js. A group's own link leads to its first section.
const GROUP_NAMES = () => ({ work: t('Work'), class: t('Class'), activities: t('Activities'), reading: t('Reading'), families: t('Families') });
function classNav(id, tab, tabs, pending) {
  const label = new Map(tabs);
  const names = GROUP_NAMES();
  const groups = groupSections(tabs.map(([k]) => k), tab);
  const cur = groups.find((g) => g.on);
  const waiting = (show) => (show && pending ? h('span', { class: 'badge' }, pending) : null);
  return h('nav', { class: 'class-nav', 'aria-label': t('Class sections') },
    // the number waiting for approval shows on the group while another group is open, and on the section itself
    h('div', { class: 'tabs' }, groups.map((g) => h('a', { href: `#/class/${id}/${g.keys[0]}`, class: 'tab' + (g.on ? ' on' : ''), 'aria-current': g.on ? 'true' : null },
      names[g.id], waiting(!g.on && g.keys.includes('approvals'))))),
    cur ? h('div', { class: 'subtabs', role: 'group', 'aria-label': names[cur.id] }, cur.keys.map((k) => h('a', { href: `#/class/${id}/${k}`, class: 'chip' + (k === tab ? ' on' : ''), 'aria-current': k === tab ? 'page' : null },
      ...tabLabel(label.get(k)), waiting(k === 'approvals')))) : null);
}

export async function classPage(main, { id, tab = 'approvals' }) {
  const [d, apps] = await Promise.all([get(`/api/classes/${id}`), practiceApps()]);
  const c = d.class;
  const reload = () => go(`/class/${id}/${tab}?t=${Date.now()}`);
  main.append(
    h('div', { class: 'row between wrap' }, h('h1', null, '🪺 ', c.name),
      h('div', { class: 'row wrap' },
        h('a', { class: 'btn ghost', href: `#/class/${id}/cards` }, '🔳 ', t('Class QR and sign-in cards')),
        h('a', { class: 'btn ghost', href: `#/live/${id}` }, '📺 ', t('Live class practice')),
        featureOn('live') ? h('a', { class: 'btn ghost', href: `#/live-lessons/${id}` }, '📡 ', t('Live lessons')) : null, // 1.29.0: home learning
        state.me?.pupilView ? previewButtons(Number(id)) : null,
        featureOn('toolkit') ? h('a', { class: 'btn ghost', href: `#/toolkit?class=${id}` }, '🧰 ', t('Toolkit')) : null,
        featureOn('class_wall') ? h('a', { class: 'btn ghost', href: `#/wall?class=${id}` }, '🧱 ', t('Class wall')) : null,
        featureOn('yearbook') ? h('a', { class: 'btn ghost', href: `#/yearbook/${id}` }, '📚 ', t('Yearbook')) : null,
        featureOn('news') ? h('button', { class: 'btn ghost', type: 'button', onclick: () => newAnnouncement(id) }, '📣 ', t('Announce')) : null)),
    classNav(id, tab, TABS(apps.length > 0), d.pending));
  const body = h('div', { class: 'stack' });
  main.append(body);
  if (tab === 'approvals' || tab === 'nest') {
    const { posts } = await get(`/api/posts?classId=${id}${tab === 'approvals' ? '&status=pending' : ''}`);
    if (!posts.length) body.append(h('div', { class: 'empty' }, tab === 'approvals' ? t('Nothing waiting. 🎉') : t('No work yet.')));
    if (tab === 'approvals' && posts.length > 1) {
      const all = h('button', { class: 'btn primary', type: 'button' }, '✓ ', t('Approve all ({n})', { n: posts.length }));
      all.addEventListener('click', busy(all, async () => {
        if (!(await confirmBox(t('Approve all {n} pieces of work? Work that needs a check of the families’ choices stays here for you to look at.', { n: posts.length })))) return;
        const r = await post('/api/posts/approve-all', { classId: id });
        toast(r.needCheck ? t('{n} approved. {m} need your check first.', { n: r.approved, m: r.needCheck }) : t('{n} approved.', { n: r.approved }));
        reload();
      }));
      body.append(h('div', { class: 'row end' }, all));
    }
    body.append(posts.map((p) => postCard(p, { staff: true, onChange: reload })));
    if (tab === 'approvals') {
      // 1.8.0: comments from families wait here until a teacher has read them.
      const { comments } = await get('/api/comments/pending').catch(() => ({ comments: [] }));
      const mine = comments.filter((c) => String(c.post.classId) === String(id));
      if (mine.length) {
        const allC = h('button', { class: 'btn small', type: 'button' }, '✓ ', t('Approve all comments ({n})', { n: mine.length }));
        allC.addEventListener('click', busy(allC, async () => { const r = await post('/api/comments/approve-all', { classId: id }); toast(t('{n} approved.', { n: r.approved })); reload(); }));
        body.append(h('div', { class: 'row between wrap' }, h('h2', null, '💬 ', t('Comments to check')), mine.length > 1 ? allC : null),
          h('p', { class: 'small muted' }, t('The child and the rest of the family see a comment once you approve it.')),
          mine.map((c) => h('div', { class: 'card stack small-gap' },
            h('p', { class: 'small' }, h('strong', null, c.from), c.byPupil ? ' (' + t('classmate') + ')' : '', ' → ', c.pupil, ' · ', c.post.assignment || t('Work'), ' · ', fmtTime(c.at)),
            h('p', { class: 'family-comment' }, c.body),
            h('div', { class: 'row' },
              h('button', { class: 'btn primary small', type: 'button', onclick: async () => { await post(`/api/comments/${c.id}/approve`, {}); reload(); } }, '✓ ', t('Approve')),
              h('button', { class: 'btn ghost small danger-text', type: 'button', onclick: async () => { await api('DELETE', `/api/comments/${c.id}`); reload(); } }, '🗑 ', t('Delete'))))));
      }
    }
  }
  if (tab === 'pupils') {
    body.append(h('p', { class: 'small muted' }, t('Tap a pupil to see their nest or add work for them.')),
      h('div', { class: 'name-grid' }, d.pupils.map((p) => h('a', { class: 'name-btn' + (p.sample ? ' sample-row' : ''), href: `#/pupil/${p.id}?class=${id}`, title: p.sample ? t('The sample pupil of the pupil view. Not counted in results.') : null },
        h('span', { class: 'avatar' }, p.avatar), h('span', null, p.name),
        p.pending ? h('span', { class: 'badge' }, p.pending) : null, p.locked ? h('span', { class: 'tag' }, '🔒') : null,
        p.sample ? null : consentBadges(p.consent)))));
  }
  if (tab === 'praise') await (await import('./seating.js')).praiseTab(body, id); // 1.27.0
  if (tab === 'seating') await (await import('./seating.js')).seatingTab(body, id);
  if (tab === 'plans') await (await import('./plans.js')).plansTab(body, id);
  if (tab === 'tasks') await tasksTab(body, id, d);
  if (tab === 'spelling') await spellingTab(body, id);
  if (tab === 'times') await timesTab(body, id);
  if (tab === 'reading') await readingTab(body, id);
  if (tab === 'books') await (await import('./books.js')).booksTab(body, id);
  if (tab === 'markbook') await markbookTab(body, id);
  if (tab === 'homereading') await (await import('./homereading.js')).classTab(body, id); // 1.24.0
  if (tab === 'forms') { go(`/forms?class=${id}`); return; } // 1.24.0
  if (tab === 'practice') await practiceTab(body, id);
  if (tab === 'vocab') await (await import('./vocab.js')).vocabTab(body, id);
  if (tab === 'quizzes') await quizzesTab(body, id);
  if (tab === 'videos') await videosTab(body, id);
  if (tab === 'consent') await classConsentTab(body, id);
  if (tab === 'settings') {
    const mode = h('select', null, [['picture', t('3 pictures')], ['pin', t('4-number PIN')], ['none', t('No password (youngest pupils, school devices only)')]].map(([v, l]) => h('option', { value: v, selected: c.signInMode === v }, l)));
    const appr = h('input', { type: 'checkbox', checked: c.approvalRequired });
    const save = h('button', { class: 'btn primary', type: 'button' }, t('Save'));
    save.addEventListener('click', busy(save, async () => { await api('PATCH', `/api/classes/${id}`, { signInMode: mode.value, approvalRequired: appr.checked }); toast(t('Saved.')); reload(); }));
    body.append(h('div', { class: 'card stack' },
      field(t('How pupils sign in'), mode),
      h('label', { class: 'check' }, appr, ' ', t('I approve work before families can see it')),
      h('p', { class: 'small muted' }, t('Staff in this class: {names}', { names: d.staff.map((s) => s.name).join(', ') })), save),
      ['admin', 'teacher'].includes(state.me.user.role) ? h('div', { class: 'card row between wrap' }, h('div', null, h('strong', null, '🧑‍🏫 ', t('Class cover')), h('p', { class: 'small muted' }, t('Away for a day or a few weeks? Give the class to a colleague or a supply teacher until a date – it ends by itself.'))), h('a', { class: 'btn ghost', href: `#/cover?class=${id}` }, t('Give cover'))) : null);
  }
}

async function tasksTab(body, classId, d) {
  const { assignments } = await get(`/api/assignments?classId=${classId}`);
  body.append(h('div', { class: 'row end wrap' }, h('a', { class: 'btn ghost', href: `#/library?kind=task&class=${classId}` }, '📚 ', t('From the library')), h('a', { class: 'btn primary', href: `#/task-edit/new?class=${classId}` }, '＋ ', t('New task'))));
  if (!assignments.length) body.append(h('div', { class: 'empty' }, t('No tasks yet.')));
  const today = new Date().toLocaleDateString('sv');
  // Planned copies of a repeating task (1.7.0): show the next one, and fold the rest away.
  const planned = assignments.filter((a) => a.availableFrom && a.availableFrom > today);
  const current = assignments.filter((a) => !(a.availableFrom && a.availableFrom > today));
  const bySeries = new Map();
  for (const a of planned.sort((x, y) => x.availableFrom.localeCompare(y.availableFrom))) {
    const k = a.seriesKey || 'single:' + a.id;
    if (!bySeries.has(k)) bySeries.set(k, []);
    bySeries.get(k).push(a);
  }
  const del = async (a) => {
    if (a.seriesKey) {
      const choice = await new Promise((resolve) => {
        const close = modal(t('Delete task'), [h('p', null, t('This task is one of a series (repeats or several classes).')),
          h('div', { class: 'row wrap end' },
            h('button', { class: 'btn ghost', type: 'button', onclick: () => { close(); resolve(null); } }, t('Cancel')),
            h('button', { class: 'btn', type: 'button', onclick: () => { close(); resolve('one'); } }, t('Only this one')),
            h('button', { class: 'btn danger', type: 'button', onclick: () => { close(); resolve('later'); } }, t('This one and all later ones')))]);
      });
      if (!choice) return;
      const r = await api('DELETE', `/api/assignments/${a.id}${choice === 'later' ? '?series=later' : ''}`);
      toast(t('{n} task(s) deleted.', { n: r.deleted }));
    } else {
      if (!(await confirmBox(t('Delete this task? Pupils’ work stays in their nests.'), { danger: true, ok: t('Delete') }))) return;
      await api('DELETE', `/api/assignments/${a.id}`);
    }
    go(`/class/${classId}/tasks?t=${Date.now()}`);
  };
  const row = (a, extra) => h('div', { class: 'card row between wrap task-row' + (a.availableFrom && a.availableFrom > today ? ' planned' : '') },
    h('div', null, h('strong', null, a.title),
      h('div', { class: 'small muted' },
        a.availableFrom && a.availableFrom > today ? h('span', { class: 'planned-tag' }, '🗓 ', t('Pupils see it from {date}', { date: fmtDate(a.availableFrom) }), ' · ') : null,
        a.seriesKey ? '🔁 · ' : '',
        a.dueDate ? t('Due {date}', { date: fmtDate(a.dueDate) }) + ' · ' : '', t('{n} of {m} pupils have added work', { n: a.submissions, m: a.pupilIds.length || d.pupils.length })),
      extra || null),
    h('div', { class: 'row' }, h('a', { class: 'btn ghost small', href: `#/task-overview/${a.id}` }, '📋 ', t('Overview')),
      a.standards?.length ? h('a', { class: 'btn ghost small', href: `#/task-marks/${a.id}?class=${classId}` }, '📏 ', t('Mark standards ({n})', { n: a.standards.length })) : null,
      h('a', { class: 'btn ghost small', href: `#/task-edit/${a.id}?class=${classId}` }, t('Edit')),
      h('button', { class: 'btn ghost small', type: 'button', title: t('Save to library'), 'aria-label': t('Save to library'), onclick: () => saveToLibrary('task', a.id, a.title) }, '📚'),
      h('button', { class: 'btn ghost small', type: 'button', 'aria-label': t('Delete'), onclick: () => del(a) }, '🗑')));
  if (bySeries.size) {
    body.append(h('h3', null, '🗓 ', t('Planned')));
    for (const list of bySeries.values()) {
      const rest = list.slice(1);
      const more = rest.length ? h('details', { class: 'small' }, h('summary', null, t('{n} more planned, until {date}', { n: rest.length, date: fmtDate(rest[rest.length - 1].availableFrom) })),
        h('ul', null, rest.map((a) => h('li', null, fmtDate(a.availableFrom), ' ', h('a', { href: `#/task-edit/${a.id}?class=${classId}` }, t('Edit')), ' · ', h('button', { class: 'linklike', type: 'button', onclick: () => del(a) }, t('Delete')))))) : null;
      body.append(row(list[0], more));
    }
    if (current.length) body.append(h('h3', null, t('Set now')));
  }
  body.append(current.map((a) => row(a)));
}

export async function taskEdit(main, { id }) {
  const classId = query().class;
  const isNew = id === 'new';
  let a = null;
  if (!isNew) a = (await get(`/api/assignments?classId=${classId}`)).assignments.find((x) => String(x.id) === id);
  const cls = await get(`/api/classes/${classId}`);
  if (!isNew) main.append(tryAsPupil(classId, `/task/${id}`));
  const title = h('input', { name: 'title', required: true, maxlength: 200, value: a?.title || '' });
  // 1.44.0: the school's content languages, and any language the task already has
  const TL = { ...schoolLangs(), ...Object.fromEntries(Object.keys({ ...(a?.instructions || {}), ...(a?.ican || {}) }).map((l) => [l, langName(l)])) };
  let langTab = TL[state.lang] ? state.lang : Object.keys(TL)[0];
  const ins = Object.fromEntries(Object.keys(TL).map((l) => [l, h('textarea', { rows: 5, maxlength: 5000, lang: l, value: a?.instructions?.[l] || '', 'aria-label': t('Instructions') + ' – ' + TL[l] })]));
  // 1.8.0: "I can…" in the same languages, shown with the language buttons
  const ican = Object.fromEntries(Object.keys(TL).map((l) => [l, h('input', { type: 'text', maxlength: 200, lang: l, value: a?.ican?.[l] || '', placeholder: t('for example: add two numbers up to 20'), 'aria-label': t('I can…') + ' – ' + TL[l] })]));
  const icanWrap = h('div');
  const insWrap = h('div');
  const langBtns = h('div', { class: 'row wrap' });
  const showLang = () => {
    langBtns.replaceChildren(...Object.entries(TL).map(([l, n]) => h('button', { type: 'button', class: 'chip' + (l === langTab ? ' on' : ''), onclick: () => { langTab = l; showLang(); } }, n, ins[l].value || ican[l].value ? ' ✓' : '')));
    insWrap.replaceChildren(ins[langTab]);
    icanWrap.replaceChildren(h('label', { class: 'row small-gap' }, h('span', null, '🎯 ', t('I can…'), ` (${TL[langTab]})`), ican[langTab]));
  };
  Object.values(ins).forEach((x) => x.addEventListener('input', () => showLang()));
  Object.values(ican).forEach((x) => x.addEventListener('change', () => showLang()));
  showLang();
  const due = h('input', { type: 'date', value: a?.dueDate || '' });
  // 1.7.0: show from a later day, repeat, and (new tasks) set the same task for other classes.
  const todayDay = new Date().toLocaleDateString('sv');
  const showFrom = h('input', { type: 'date', min: todayDay, value: a?.availableFrom || '' });
  const every = h('select', { 'aria-label': t('Repeat') }, [['', t('Does not repeat')], ['day', t('Every day')], ['weekday', t('Every school day (Monday to Friday)')], ['week', t('Every week')], ['month', t('Every month')]].map(([v, l]) => h('option', { value: v }, l)));
  const until = h('input', { type: 'date', min: todayDay });
  const untilField = field(t('Repeat until'), until, t('A copy of the task appears on each day. Pupils see each one from its day; you can change or delete any of them.'));
  untilField.classList.add('hidden');
  every.addEventListener('change', () => untilField.classList.toggle('hidden', !every.value));
  const otherClasses = (state.me.classes || []).filter((c) => String(c.id) !== String(classId));
  const alsoPick = h('div', { class: 'row wrap' }, otherClasses.map((c) => h('label', { class: 'chip' }, h('input', { type: 'checkbox', value: c.id }), ' ', c.name)));
  const link = h('input', { type: 'url', placeholder: 'https://', value: a?.linkUrl || '' });
  const rec = audioRecorder({ maxSeconds: 180 });
  let imageBlob = null;
  const imgPrev = h('div');
  const imgBtn = h('button', { class: 'btn ghost', type: 'button' }, '🖼 ', t('Add a picture'));
  const worksheet = h('input', { type: 'checkbox', checked: !!a?.worksheet });
  const worksheetField = h('label', { class: 'check' + (a?.image ? '' : ' hidden') }, worksheet, ' 📝 ', t('Pupils work on this picture (a worksheet): they can draw, write labels and explain their thinking out loud'));
  imgBtn.addEventListener('click', async () => { const f = await pickFile('image/*'); if (!f) return; imageBlob = await imageToJpeg(f, 2000, 0.9); imgPrev.replaceChildren(h('img', { src: URL.createObjectURL(imageBlob), class: 'post-img', alt: '' })); worksheetField.classList.remove('hidden'); });
  const everyone = h('input', { type: 'checkbox', checked: !a?.pupilIds?.length });
  const pick = h('div', { class: 'row wrap' + (a?.pupilIds?.length ? '' : ' hidden') }, cls.pupils.map((p) => h('label', { class: 'chip' }, h('input', { type: 'checkbox', value: p.id, checked: a?.pupilIds?.includes(p.id) }), ' ', p.avatar, ' ', p.name)));
  everyone.addEventListener('change', () => pick.classList.toggle('hidden', everyone.checked));
  const stdPick = standardsPicker(a?.standards || []);
  const off = h('input', { type: 'checkbox', checked: !!a?.offScreen });
  const offMin = h('input', { type: 'number', min: 0, max: 120, value: a?.offMinutes || '', class: 'narrow-input', 'aria-label': t('Minutes') });
  const save = h('button', { class: 'btn primary big', type: 'button' }, isNew ? t('Create task') : t('Save task'));
  save.addEventListener('click', busy(save, async () => {
    if (!title.value.trim()) { fieldError(title, t('Please add a title.')); return; }
    rec.stop(); await new Promise((r) => setTimeout(r, 300));
    const audio = rec.getBlob();
    const body = {
      classId: Number(classId), title: title.value, dueDate: due.value || null, linkUrl: link.value || '',
      instructions: Object.fromEntries(Object.entries(ins).map(([l, x]) => [l, x.value])),
      pupilIds: everyone.checked ? [] : [...pick.querySelectorAll('input:checked')].map((x) => Number(x.value)),
      standards: stdPick.value(),
      offScreen: off.checked, offMinutes: Number(offMin.value) || 0,
      availableFrom: showFrom.value || null,
      worksheet: worksheet.checked,
      ican: Object.fromEntries(Object.entries(ican).map(([l, x]) => [l, x.value])),
    };
    if (isNew) {
      body.alsoClassIds = [...alsoPick.querySelectorAll('input:checked')].map((x) => Number(x.value));
      if (every.value) {
        if (!until.value) { fieldError(until, t('Please choose an end date for the repeats.')); return; }
        body.repeat = { every: every.value, start: showFrom.value || todayDay, until: until.value };
      }
    }
    if (audio) body.audioFileId = (await upload('instruction_audio', audio, 'instructions')).id;
    if (imageBlob) body.imageFileId = (await upload('instruction_image', imageBlob, 'image.jpg')).id;
    const r = isNew ? await post('/api/assignments', body) : await api('PUT', `/api/assignments/${id}`, body);
    toast(r.created > 1 ? t('{n} tasks created.', { n: r.created }) : t('Task saved.'));
    go(`/class/${classId}/tasks`);
  }));
  main.append(h('a', { class: 'btn ghost', href: `#/class/${classId}/tasks` }, '← ', cls.class.name),
    h('h1', null, isNew ? t('New task') : t('Edit task')),
    h('div', { class: 'card stack' },
      field(t('Title'), title),
      h('div', { class: 'field' }, h('label', null, t('Instructions')), h('p', { class: 'small muted' }, t('Write them in as many languages as you like. Pupils see their own language, or the first one you wrote.')), langBtns, insWrap),
      h('div', { class: 'field' }, h('label', null, t('Spoken instructions (best for young pupils)')), rec.el, a?.audio ? h('p', { class: 'small muted' }, t('A recording is already saved. Record again to replace it.')) : null),
      h('div', { class: 'field' }, imgBtn, imgPrev, a?.image && !imageBlob ? h('img', { src: a.image, class: 'post-img small-img', alt: '' }) : null, worksheetField,
        h('p', { class: 'small muted' }, t('A worksheet in a PDF? Save the page as a picture (or take a photo of it) and add that.'))),
      h('div', { class: 'field' }, h('p', { class: 'small muted' }, t('Optional: what pupils should be able to do. They say how it went (😀 🙂 🤔) when they hand in their work.')), icanWrap),
      field(t('Due date (optional)'), due),
      field(t('Pupils see it from (optional)'), showFrom, t('Leave empty to show it straight away.')),
      isNew ? h('div', { class: 'field' }, h('label', null, '🔁 ', t('Repeat')), every, untilField) : (a?.seriesKey ? h('p', { class: 'small muted' }, '🔁 ', t('This is one task of a series. Changes here apply to this one only.')) : null),
      isNew && otherClasses.length ? h('div', { class: 'field' }, h('label', null, t('Also set it for these classes')), h('p', { class: 'small muted' }, t('Each class gets its own copy, with the whole class. Choosing pupils below applies to this class only.')), alsoPick) : null,
      field(t('Link to an activity (optional)'), link, t('For example one of the school’s learning websites.')),
      h('div', { class: 'field' }, h('label', { class: 'check' }, off, ' 🌳 ', t('This task is done away from the screen')),
        h('p', { class: 'small muted' }, t('Pupils see a calm “put the tablet down” page while they work, then add a photo when they are back.'), ' ', howLink('guides/teacher.md#tasks-away-from-the-screen')),
        h('label', { class: 'row' }, t('About'), ' ', offMin, ' ', t('minutes (optional)'))),
      h('div', { class: 'field' }, h('label', null, '📏 ', t('Curriculum standards (optional)')), h('p', { class: 'small muted' }, t('You can then mark each pupil against them in the mark book.')), stdPick.el),
      h('div', { class: 'field' }, h('label', { class: 'check' }, everyone, ' ', t('Whole class')), pick),
      save));
}

async function quizzesTab(body, classId) {
  const { quizzes } = await get(`/api/quizzes?classId=${classId}`);
  body.append(h('div', { class: 'row end wrap' }, h('a', { class: 'btn ghost', href: `#/library?kind=quiz&class=${classId}` }, '📚 ', t('From the library')), h('a', { class: 'btn primary', href: `#/quiz-edit/new?class=${classId}` }, '＋ ', t('New quiz'))));
  if (!quizzes.length) body.append(h('div', { class: 'empty' }, t('No quizzes yet.')));
  body.append(quizzes.map((q) => h('div', { class: 'card row between' },
    h('div', null, h('strong', null, q.title), h('div', { class: 'small muted' }, t('{n} questions', { n: q.questions }), ' · ', t('{n} tries so far', { n: q.attempts }))),
    h('div', { class: 'row' }, h('a', { class: 'btn ghost small', href: `#/quiz-results/${q.id}?class=${classId}` }, t('Results')), h('a', { class: 'btn ghost small', href: `#/quiz-edit/${q.id}?class=${classId}` }, t('Edit')),
      h('button', { class: 'btn ghost small', type: 'button', title: t('Save to library'), 'aria-label': t('Save to library'), onclick: () => saveToLibrary('quiz', q.id, q.title) }, '📚'),
      h('button', { class: 'btn ghost small', type: 'button', onclick: async () => { if (await confirmBox(t('Delete this quiz and all its results?'), { danger: true, ok: t('Delete') })) { await api('DELETE', `/api/quizzes/${q.id}`); go(`/class/${classId}/quizzes?t=${Date.now()}`); } } }, '🗑')))));
}

const QTYPES = () => ({ choice: t('One right answer'), multi: t('Several right answers'), truefalse: t('True or false'), short: t('Type the answer'), order: t('Put in order'), match: t('Match pairs'), voice: t('Spoken answer (you listen later)') });
export async function quizEdit(main, { id }) {
  const classId = query().class;
  const isNew = id === 'new';
  const existing = isNew ? null : (await get(`/api/quizzes/${id}`)).quiz;
  if (!isNew) main.append(tryAsPupil(classId, `/quiz/${id}`));
  const questions = existing ? existing.questions : [{ type: 'choice', prompt: '', options: ['', ''], answer: 0, points: 1 }];
  const title = h('input', { required: true, maxlength: 200, value: existing?.title || '' });
  const attempts = h('input', { type: 'number', min: 1, max: 10, value: existing?.maxAttempts || 3 });
  const list = h('div', { class: 'stack' });
  const paint = () => list.replaceChildren(...questions.map((q, i) => questionEditor(q, i, questions, paint)));
  paint();
  const addQ = h('button', { class: 'btn ghost', type: 'button', onclick: () => { questions.push({ type: 'choice', prompt: '', options: ['', ''], answer: 0, points: 1 }); paint(); } }, '＋ ', t('Add a question'));
  const save = h('button', { class: 'btn primary big', type: 'button' }, t('Save quiz'));
  save.addEventListener('click', busy(save, async () => {
    const body = { classId: Number(classId), title: title.value, maxAttempts: Number(attempts.value), questions };
    if (isNew) await post('/api/quizzes', body); else await api('PUT', `/api/quizzes/${id}`, body);
    toast(t('Quiz saved.')); go(`/class/${classId}/quizzes`);
  }));
  main.append(h('a', { class: 'btn ghost', href: `#/class/${classId}/quizzes` }, '← ', t('Quizzes')), h('h1', null, isNew ? t('New quiz') : t('Edit quiz')),
    h('div', { class: 'card stack' }, field(t('Title'), title), field(t('Tries allowed'), attempts)), list, addQ,
    h('p', { class: 'small muted' }, t('Quizzes have no leaderboards. Pupils only see their own score.')), save);
}
function questionEditor(q, i, all, repaint) {
  const card = h('div', { class: 'card stack small-gap' });
  const type = h('select', { 'aria-label': t('Kind') }, Object.entries(QTYPES()).map(([k, l]) => h('option', { value: k, selected: q.type === k }, l)));
  type.addEventListener('change', () => {
    const nt = type.value;
    Object.keys(q).forEach((k) => { if (!['prompt', 'points'].includes(k)) delete q[k]; });
    q.type = nt;
    if (nt === 'choice') Object.assign(q, { options: ['', ''], answer: 0 });
    if (nt === 'multi') Object.assign(q, { options: ['', ''], answer: [] });
    if (nt === 'truefalse') q.answer = true;
    if (nt === 'short') q.answer = [''];
    if (nt === 'order') q.options = ['', '', ''];
    if (nt === 'match') q.pairs = [['', ''], ['', '']];
    repaint();
  });
  const prompt = h('input', { value: q.prompt, maxlength: 500, placeholder: t('Question'), 'aria-label': t('Question') });
  prompt.addEventListener('input', () => { q.prompt = prompt.value; });
  const inner = h('div', { class: 'stack small-gap' });
  const optList = (key, withAnswer) => {
    q[key].forEach((o, k) => {
      const inp = h('input', { value: o, maxlength: 200, placeholder: t('Answer {n}', { n: k + 1 }), 'aria-label': t('Answer {n}', { n: k + 1 }) });
      inp.addEventListener('input', () => { q[key][k] = inp.value; });
      let mark = null;
      if (withAnswer === 'one') { mark = h('input', { type: 'radio', class: 'q-mark', name: 'q' + i, checked: q.answer === k, 'aria-label': t('Right answer') }); mark.addEventListener('change', () => { q.answer = k; }); }
      if (withAnswer === 'many') { mark = h('input', { type: 'checkbox', class: 'q-mark', checked: (q.answer || []).includes(k), 'aria-label': t('Right answer') }); mark.addEventListener('change', () => { const s = new Set(q.answer || []); mark.checked ? s.add(k) : s.delete(k); q.answer = [...s]; }); }
      inner.append(h('div', { class: 'row' }, mark, inp, h('button', { class: 'icon-btn', type: 'button', 'aria-label': t('Remove'), onclick: () => { q[key].splice(k, 1); repaint(); } }, '✕')));
    });
    inner.append(h('button', { class: 'linklike small', type: 'button', onclick: () => { q[key].push(''); repaint(); } }, '＋ ', t('Add')));
  };
  if (q.type === 'choice') { inner.append(h('p', { class: 'small muted' }, t('Tick the right answer. Emoji work well for young pupils.'))); optList('options', 'one'); }
  if (q.type === 'multi') { inner.append(h('p', { class: 'small muted' }, t('Tick all the right answers.'))); optList('options', 'many'); }
  if (q.type === 'order') { inner.append(h('p', { class: 'small muted' }, t('Write them in the right order. Pupils see them shuffled.'))); optList('options'); }
  if (q.type === 'short') { inner.append(h('p', { class: 'small muted' }, t('Accepted answers. Capitals and accents (ë, é) are not checked.'))); optList('answer'); }
  if (q.type === 'truefalse') {
    const s = h('select', null, h('option', { value: 'true', selected: q.answer === true }, t('True')), h('option', { value: 'false', selected: q.answer === false }, t('False')));
    s.addEventListener('change', () => { q.answer = s.value === 'true'; });
    inner.append(field(t('Right answer'), s));
  }
  if (q.type === 'match') {
    q.pairs.forEach((p, k) => {
      const a = h('input', { value: p[0], placeholder: t('Left side'), 'aria-label': t('Left side') }); const b = h('input', { value: p[1], placeholder: t('Right side'), 'aria-label': t('Right side') });
      a.addEventListener('input', () => { q.pairs[k][0] = a.value; }); b.addEventListener('input', () => { q.pairs[k][1] = b.value; });
      inner.append(h('div', { class: 'row' }, a, '↔', b, h('button', { class: 'icon-btn', type: 'button', 'aria-label': t('Remove'), onclick: () => { q.pairs.splice(k, 1); repaint(); } }, '✕')));
    });
    inner.append(h('button', { class: 'linklike small', type: 'button', onclick: () => { q.pairs.push(['', '']); repaint(); } }, '＋ ', t('Add a pair')));
  }
  card.append(h('div', { class: 'row between' }, h('strong', null, t('Question {n}', { n: i + 1 })),
    h('button', { class: 'icon-btn', type: 'button', 'aria-label': t('Delete question'), onclick: () => { all.splice(i, 1); repaint(); } }, '🗑')), type, prompt, inner);
  return card;
}

export async function quizResults(main, { id }) {
  const classId = query().class;
  const d = await get(`/api/quizzes/${id}/results`);
  main.append(h('div', { class: 'row between wrap' }, h('a', { class: 'btn ghost', href: `#/class/${classId}/quizzes` }, '← ', t('Quizzes')), tryAsPupil(classId, `/quiz/${id}`)), h('h1', null, d.title),
    d.attempts.length ? h('div', { class: 'table-wrap' }, h('table', { class: 'table' },
      h('thead', null, h('tr', null, h('th', null, t('Pupil')), h('th', null, t('Score')), h('th', null, t('When')), h('th', null, t('Spoken answers')))),
      h('tbody', null, d.attempts.map((a) => h('tr', { class: a.sample ? 'sample-row' : null }, h('td', null, a.avatar, ' ', a.pupil, a.sample ? h('span', { class: 'small muted' }, ' · ', t('sample, not counted')) : null), h('td', null, `${a.score} / ${a.max}`), h('td', null, fmtTime(a.at)),
        h('td', null, a.voice.map((v) => h('audio', { src: v.url, controls: true, preload: 'none' })))))))) : h('div', { class: 'empty' }, t('No tries yet.')));
}

export async function cards(main, { id }) {
  const [cls, d] = await Promise.all([get(`/api/classes/${id}`), get(`/api/classes/${id}/cards`)]);
  const reset = h('button', { class: 'btn ghost no-print', type: 'button' }, '↻ ', t('Make a new class code'));
  reset.addEventListener('click', async () => {
    if (await confirmBox(t('The old class QR code will stop working straight away. Continue?'), { ok: t('Make a new code') })) { await post(`/api/classes/${id}/qr-reset`); go(`/class/${id}/cards?t=${Date.now()}`); }
  });
  main.append(
    h('div', { class: 'row between wrap no-print' }, h('a', { class: 'btn ghost', href: `#/class/${id}/pupils` }, '← ', cls.class.name),
      h('div', { class: 'row' }, reset, h('button', { class: 'btn primary', type: 'button', onclick: () => window.print() }, '🖨 ', t('Print')))),
    h('section', { class: 'print-page class-qr' },
      h('h1', null, '🪺 ', cls.class.name),
      h('div', { class: 'qr-box big' }, qrSvg(cls.class.qrUrl, { size: 320, label: t('Class QR code') })),
      h('p', { class: 'big-text' }, t('Scan me, then tap your name!')),
      h('p', { class: 'small muted' }, t('This code has no names in it. Make a new one if it gets shared outside school.'))),
    h('h2', { class: 'no-print' }, t('Sign-in cards')),
    h('p', { class: 'small muted no-print' }, t('Each card shows a pupil’s pictures (or PIN) and a personal QR code for signing in at home. Send the cards home in a sealed envelope.')),
    h('div', { class: 'card-sheet' }, d.cards.map((c) => h('div', { class: 'signin-card' },
      h('div', { class: 'row between' }, h('strong', null, c.avatar, ' ', c.name), h('span', { class: 'small' }, d.className)),
      h('div', { class: 'row between' },
        h('div', { class: 'secret' }, d.mode === 'pin' ? h('span', { class: 'pin-print' }, c.pin) : d.mode === 'picture' ? (c.pictures || []).map((p) => h('span', { class: 'pic-print' }, d.pictures[p])) : t('No password')),
        h('div', { class: 'qr-box small' }, qrSvg(c.homeUrl, { size: 96, label: t('Home sign-in QR code') }))),
      h('div', { class: 'row no-print' }, h('button', { class: 'linklike small', type: 'button', onclick: async () => {
        if (await confirmBox(t('Give {name} new pictures and a new home code?', { name: c.name }))) { await post(`/api/classes/${id}/pupils/${c.id}/reset-secret`, { newHomeCode: true }); go(`/class/${id}/cards?t=${Date.now()}`); }
      } }, '↻ ', t('New pictures')))))));
}

export async function pupilPage(main, { id }) {
  const classId = query().class;
  const [{ posts }, cls, rd] = await Promise.all([get(`/api/posts?pupilId=${id}`), classId ? get(`/api/classes/${classId}`).catch(() => null) : null, get(`/api/reading/pupil/${id}`).catch(() => null)]);
  const info = cls?.pupils.find((p) => String(p.id) === String(id));
  const name = info?.name || posts[0]?.pupil.name || rd?.pupil.name || '';
  const reload = () => go(`/pupil/${id}?class=${classId}&t=${Date.now()}`);
  const area = h('div');
  main.append(h('a', { class: 'btn ghost', href: `#/class/${classId}/pupils` }, '← ', t('Pupils')),
    h('div', { class: 'row between wrap' }, h('h1', null, info?.avatar || '', ' ', name || t('Pupil')),
      h('div', { class: 'row wrap' },
        h('button', { class: 'btn primary', type: 'button', onclick: () => { area.replaceChildren(); addWork(area, { pupilId: Number(id), title: t('Add work for this pupil'), onDone: reload }); area.scrollIntoView(); } }, '📷 ', t('Add work for this pupil')),
        h('a', { class: 'btn ghost', href: `#/show/${id}?class=${classId}` }, '⭐ ', t('Show my nest')),
        h('a', { class: 'btn ghost', href: `#/report/${id}?class=${classId}` }, '📒 ', t('Report notes')),
        featureOn('journal') ? h('button', { class: 'btn ghost', type: 'button', onclick: () => bookDialog(Number(id), name || t('Pupil')) }, '📖 ', t('Printable journal')) : null,
        h('button', { class: 'btn ghost', type: 'button', onclick: () => pupilConsentModal(Number(id), reload) }, '🛡️ ', t('Parents’ choices'), ' ', consentBadges(info?.consent)),
        h('button', { class: 'btn ghost', type: 'button', onclick: async () => { await post(`/api/classes/${classId}/pupils/${id}/unlock`); toast(t('Unlocked.')); } }, '🔓 ', t('Unlock sign-in')))),
    area);
  if (info) {
    const saved = h('span', { class: 'small muted', 'aria-live': 'polite' });
    main.append(h('details', { class: 'card' }, h('summary', null, '👓 ', t('Reading and seeing settings'), Object.keys(info.access || {}).length ? ' ✓' : ''),
      h('p', { class: 'small muted' }, t('Used whenever {name} signs in, on any tablet.', { name: info.firstName }), ' ', howLink('guides/accessibility.md')),
      accessForm(info.access || {}, async (a) => { await api('PUT', `/api/classes/${classId}/pupils/${id}/access`, { access: a }); saved.textContent = t('Saved.'); }, { pupil: true }), saved));
  }
  if (rd?.series.length) main.append(h('details', { class: 'card' }, h('summary', null, '📖 ', t('Reading aloud')), readingChart(rd.series)));
  const steps = await nextStepsCard(Number(id));
  if (steps) main.append(steps);
  main.append(posts.length ? h('div', { class: 'stack' }, posts.map((p) => postCard(p, { staff: true, showPupil: false, onChange: reload }))) : h('div', { class: 'empty' }, t('No work yet.')));
}

export async function concerns(main) {
  const { concerns: list } = await get('/api/admin/concerns');
  main.append(h('h1', null, '⚑ ', t('Concerns')), h('p', { class: 'small muted' }, t('Closed concerns are deleted 90 days after they were closed. Put every concern into the school’s child-protection record before closing it. Each time this page is opened, it is noted in the activity log.')));
  if (!list.length) return main.append(h('div', { class: 'empty' }, t('No concerns reported.')));
  main.append(list.map((c) => h('div', { class: 'card stack small-gap' + (c.status === 'open' ? ' open-concern' : '') },
    h('div', { class: 'row between' }, h('strong', null, c.pupil || t('No pupil named')), h('span', { class: 'tag' }, c.status === 'open' ? t('Open ##status') : t('Closed'))),
    h('div', { class: 'small muted' }, t('From {who}', { who: c.reporter }), ' · ', fmtTime(c.at)),
    h('p', { class: 'pre' }, c.body),
    // 1.28.2: download for the school's own child-protection record; closing reminds the lead to keep that record
    h('div', { class: 'row wrap' },
      h('a', { class: 'btn ghost small', href: `/api/admin/concerns/${c.id}/download`, download: `concern-${c.id}.txt` }, '⬇️ ', t('Download for the safeguarding record')),
      h('button', { class: 'btn ghost small', type: 'button', onclick: async () => {
        if (c.status === 'open' && !(await confirmBox(t('Before closing: put this concern into the school’s child-protection record (download it first if you need to). Closed concerns are deleted from Dyson-Nestbox after 90 days.'), { ok: t('Mark as dealt with') }))) return;
        await api('PATCH', `/api/admin/concerns/${c.id}`, { status: c.status === 'open' ? 'closed' : 'open' }); go('/concerns?t=' + Date.now());
      } }, c.status === 'open' ? t('Mark as dealt with') : t('Reopen'))))));
}


// ---- Task overview (1.9.0): who has handed in, who has not, and how pupils rated themselves ----------
export async function taskOverview(main, { id }) {
  const d = await get(`/api/assignments/${id}/overview`);
  const { task, pupils, counts, reflection } = d;
  const back = h('div', { class: 'row between wrap' }, h('a', { class: 'btn ghost', href: `#/class/${task.classId}/tasks` }, '← ', t('Tasks')), tryAsPupil(task.classId, `/task/${id}`));
  const pct = (n) => (counts.total ? Math.round((n / counts.total) * 100) : 0);
  main.append(back, h('h1', null, '📋 ', task.title),
    task.dueDate ? h('p', { class: 'small muted' }, t('Due {date}', { date: fmtDate(task.dueDate) }), task.overdue ? ' · ⏰ ' + t('overdue') : '') : null,
    h('div', { class: 'stat-row' },
      h('div', { class: 'stat' }, h('strong', null, String(counts.done + counts.pending)), h('span', null, t('handed in'))),
      h('div', { class: 'stat' }, h('strong', null, String(counts.pending)), h('span', null, t('waiting for approval'))),
      h('div', { class: 'stat' + (counts.missing ? ' warn' : '') }, h('strong', null, String(counts.missing)), h('span', null, t('not yet'))),
      counts.returned ? h('div', { class: 'stat' }, h('strong', null, String(counts.returned)), h('span', null, t('sent back'))) : null),
    h('div', { class: 'progress-bar', role: 'img', 'aria-label': t('{n}% handed in', { n: pct(counts.done + counts.pending) }) }, h('div', { class: 'progress-fill' })));
  main.lastChild.firstChild.style.width = pct(counts.done + counts.pending) + '%';

  // Who is missing – with one tap to remind their families
  const missing = pupils.filter((p) => p.state === 'missing' || p.state === 'returned');
  const box = h('div', { class: 'card stack small-gap' }, h('h2', null, '🔎 ', t('Not handed in yet')));
  if (!missing.length) box.append(h('p', null, '🎉 ', t('Everyone has handed in.')));
  else {
    const today = Date.now();
    const canNudge = missing.filter((p) => p.hasParent && !(p.nudgedAt && today - Date.parse(p.nudgedAt) < 20 * 3600000));
    box.append(h('ul', { class: 'plain-list' }, missing.map((p) => h('li', null, p.avatar, ' ', p.name,
      p.state === 'returned' ? h('span', { class: 'small muted' }, ' · ', t('sent back')) : null,
      !p.hasParent ? h('span', { class: 'small muted' }, ' · ', t('no parent account')) : p.nudgedAt ? h('span', { class: 'small muted' }, ' · ', t('reminded {when}', { when: fmtTime(p.nudgedAt) })) : null))));
    if (canNudge.length) {
      const nudge = h('button', { class: 'btn primary', type: 'button' }, '🔔 ', t('Remind their families ({n})', { n: canNudge.length }));
      nudge.addEventListener('click', busy(nudge, async () => {
        if (!(await confirmBox(t('Send a short reminder to the families of {n} pupils? They get it with their usual email updates.', { n: canNudge.length })))) return;
        const r = await post(`/api/assignments/${id}/nudge`, { pupilIds: canNudge.map((p) => p.id) });
        toast(t('{n} families reminded.', { n: r.sent })); go(`/task-overview/${id}?t=${Date.now()}`);
      }));
      box.append(nudge, h('p', { class: 'small muted' }, t('At most one reminder a day per child. Families without an account cannot be reminded.')));
    }
  }
  main.append(box);

  // "I can…" – how pupils rated themselves
  const icanText = task.ican?.[state.lang] || task.ican?.en || Object.values(task.ican || {})[0] || '';
  const rated = reflection.yes + reflection.nearly + reflection.notYet;
  const group = (v) => pupils.filter((p) => p.reflection === v).map((p) => p.name).join(', ') || '–';
  main.append(h('div', { class: 'card stack small-gap' }, h('h2', null, '🎯 ', icanText ? t('I can {what}', { what: icanText }) : t('How pupils rated themselves')),
    rated ? h('div', { class: 'reflect-summary' },
      [[2, '😀', t('Yes, I can'), reflection.yes], [1, '🙂', t('Nearly'), reflection.nearly], [0, '🤔', t('Not yet'), reflection.notYet]].map(([v, icon, label, n]) =>
        h('div', { class: 'reflect-col' }, h('div', { class: 'reflect-big' }, icon, ' ', String(n)), h('div', { class: 'small strong' }, label), h('div', { class: 'small muted' }, group(v)))))
      : h('p', { class: 'small muted' }, icanText ? t('No ratings yet.') : t('Add an “I can…” to the task to let pupils rate themselves.')),
    reflection.none ? h('p', { class: 'small muted' }, t('{n} pupils handed in without rating themselves.', { n: reflection.none })) : null,
    h('div', { class: 'row wrap' }, h('a', { class: 'btn ghost', href: `#/class/${task.classId}/markbook` }, '📒 ', t('Mark book')),
      h('a', { class: 'btn ghost', href: `#/class/${task.classId}/approvals` }, '🥚 ', t('To approve')))));
}

// ---- School yearbook (1.18.0) ------------------------------------------------------------
// Work chosen with "📚 For the yearbook", in full quality where the school kept a copy. Only children whose
// families agreed are included; the choice is checked again at every download.
export async function yearbookPage(main, { classId }) {
  const d = await get(`/api/yearbook?classId=${classId}`);
  const ok = d.items.filter((i) => i.allowed);
  const mb = (n) => `${Math.max(0.1, n / 1048576).toFixed(1)} MB`;
  main.append(
    h('a', { class: 'btn ghost', href: `#/class/${classId}` }, '← ', d.class.name),
    h('h1', null, '📚 ', t('Yearbook'), ' – ', d.class.name),
    h('p', { class: 'small muted' }, t('Choose work with “📚 For the yearbook” on any approved photo or video. Only children whose families agreed to the yearbook can be chosen; files are in full quality when the school kept a copy.')),
    ok.length ? h('div', { class: 'row wrap' }, h('button', { class: 'btn primary', type: 'button', onclick: async () => { const c = await yearbookConfirm(); if (c) location.href = `/api/yearbook/download?classId=${classId}&confirmed=1${c.neutral ? '&neutral=1' : ''}`; } }, '⬇️ ', t('Download all ({n})', { n: ok.length })),
      h('span', { class: 'small muted' }, t('Use these files only for the yearbook, and delete them when it is printed.'))) : null,
    d.items.length ? h('div', { class: 'yearbook-grid' }, d.items.map((i) => h('div', { class: 'card stack small-gap' + (i.allowed ? '' : ' sample-row') },
      h('div', { class: 'row between' }, h('strong', null, i.avatar, ' ', i.pupil), h('span', { class: 'small muted' }, fmtDate(i.at))),
      i.title ? h('div', null, i.title) : null,
      h('div', { class: 'yearbook-thumbs' }, i.files.map((f) => f.mime.startsWith('image/') ? h('img', { src: f.url, alt: '', loading: 'lazy' }) : h('video', { src: f.url, preload: 'metadata', muted: true, playsinline: true }))),
      i.allowed ? h('div', { class: 'row wrap small-gap' }, i.files.map((f, n) => h('a', { class: 'btn small', href: `/api/yearbook/files/${f.id}`, download: '' },
        '⬇️ ', i.files.length > 1 ? `${n + 1} · ` : '', f.full ? t('Full quality') : t('Normal quality'), ` (${mb(f.size)})`)))
        : h('p', { class: 'small' }, '⚠️ ', t('The family has not (or no longer) agreed to the yearbook. This is not downloaded.')))))
      : h('div', { class: 'empty' }, t('Nothing chosen for the yearbook yet.')));
}
