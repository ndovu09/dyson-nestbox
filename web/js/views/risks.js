// Risk assessments (1.40.0): staff write one for a piece of equipment or an activity, it goes through the school's
// approval chain, everyone reads the approved version (from a QR label on the machine, for example) and confirms they
// have read it, and the people who look after it renew it before it runs out. The rules are in server/routes/risks.js.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { h, t, get, post, api, go, toast, field, modal, busy, confirmBox, fmtDate, state, errorText } from '../core.js';
import { howLink } from './common.js';
import { qrSvg } from '../qr.js';

const BAND = () => ({
  stop: ['bad', t('Stop!'), t('Do not start the activity until the risk is controlled or addressed.')],
  high: ['bad', t('High risk'), t('Take action straight away to control the risk.')],
  medium: ['warn', t('Medium risk'), t('Tighten up controls and aim to reduce the risk.')],
  low: ['ok', t('Low risk'), t('Keep action in mind.')],
  minimal: ['ok', t('Minimal risk'), t('Keep action in mind.')],
});
const RANGES = { stop: '16–25', high: '10–15', medium: '6–9', low: '3–5', minimal: '1–2' };
const SEV = () => [t('Minor injury, e.g. bruise or graze'), t('Will need medical attention'), t('Temporary disability / 3 days off sick'), t('Serious injury / long-term illness'), t('Death or permanent disability')];
const LIK = () => [t('Unlikely to happen'), t('Possible'), t('May happen'), t('Likely to happen'), t('Very likely to happen')];
const STATUS = () => ({ draft: ['', t('Draft')], review: ['warn', t('Waiting for approval')], approved: ['ok', t('Approved')], archived: ['', t('Archived')] });
const CYCLE = () => ({ '6m': t('Every 6 months'), '1y': t('Every year'), '2y': t('Every 2 years') });
const AGES = ['5', '7', '11', '14', '16', '18'];
const bandOf = (score) => (score >= 16 ? 'stop' : score >= 10 ? 'high' : score >= 6 ? 'medium' : score >= 3 ? 'low' : 'minimal');
const stepTitle = (s, i) => s.title || (s.key === 'safety' ? t('Safety officer') : s.key === 'head' ? t('Head teacher') : t('Step {n}', { n: i + 1 }));
const isStaffRole = () => ['admin', 'teacher', 'support', 'specialist'].includes(state.me?.user?.role);
const bandPill = (score) => { const [cls, label] = BAND()[bandOf(score)]; return h('span', { class: 'pill ' + cls }, score ? `${score} · ` : '', label); };
const days = (a, b) => Math.round((Date.parse(a + 'T12:00:00Z') - Date.parse(b + 'T12:00:00Z')) / 86400000);
/** The common hazards of a school workshop, each with control measures to start from. */
const COMMON = () => [
  [t('Electricity – shock or burns from damaged cables, plugs or equipment'), t('Check cables, plugs and casing before each use; if damaged, do not use it and report it.\nEquipment is PAT tested and in date.\nKeep liquids away from electrical equipment.\nSwitch off and unplug before cleaning or adjusting.')],
  [t('Moving parts – entanglement, crushing or cuts'), t('Guards and covers stay in place during use.\nTie back long hair; no loose clothing, lanyards or jewellery near moving parts.\nEmergency stop is tested before use.\nNever reach in while the machine is running.')],
  [t('Hot surfaces – burns (nozzles, heated beds, soldering irons, glue guns)'), t('Use stands and heat-resistant mats.\nLet parts cool before touching them or removing work.\nTell users which parts get hot.\nBurns: cool under cool running water for 20 minutes and get first aid.')],
  [t('Fumes, smoke and dust – harm from breathing them in'), t('Use extraction or good ventilation.\nOnly process approved materials (no PVC or unknown plastics).\nWear a dust mask where required; clean up dust with a vacuum, not a brush.')],
  [t('Sharp edges and cutting tools – cuts'), t('Use the right tool and a cutting mat; cut away from the body.\nStore blades safely and retract them after use.\nWear cut-resistant gloves where appropriate.')],
  [t('Eye injury – flying particles, splashes or intense light'), t('Wear safety glasses (EN 166) where required.\nKeep covers and shields closed.\nNever look into a laser or UV light source.')],
  [t('Fire – materials or equipment catching fire'), t('Never leave the equipment running unattended.\nA fire extinguisher and fire blanket are close by, and users know where they are.\nRemove waste and offcuts after use.')],
  [t('Lithium batteries – fire, overheating or swelling'), t('Charge only with the supplied charger, on a non-flammable surface, never unattended or overnight.\nTake damaged or swollen batteries out of use and dispose of them safely.\nStore batteries in a fire-resistant container.')],
  [t('Slips, trips and lifting – falls or strain'), t('Keep cables and walkways clear.\nTwo people lift heavy equipment; store heavy items low down.\nClean up spills straight away.')],
];

function header(extra) {
  return h('div', { class: 'row between wrap no-print' }, h('h1', null, '⚠️ ', t('Risk assessments')), isStaffRole() ? howLink('guides/risks.md') : null, extra || null);
}
const reviewLine = (doc, today) => {
  if (!doc?.reviewOn) return null;
  const left = days(doc.reviewOn, today);
  if (left < 0) return h('p', { class: 'notice urgent' }, '⏰ ', t('Review overdue by {n} days (due {date}). Check with the responsible member of staff before use.', { n: -left, date: fmtDate(doc.reviewOn) }));
  if (left === 0) return h('p', { class: 'notice' }, '⏰ ', t('Review due today.'));
  if (left <= 30) return h('p', { class: 'notice' }, '⏰ ', t('Review due in {n} days ({date}).', { n: left, date: fmtDate(doc.reviewOn) }));
  return null;
};

// ---- The list -------------------------------------------------------------------------------------------------------------
export async function list(main) {
  const d = await get('/api/risks');
  main.append(header(h('div', { class: 'row wrap' },
    d.canCreate ? h('a', { class: 'btn primary', href: '#/risks/new' }, '＋ ', t('New risk assessment')) : null,
    d.canManage ? h('a', { class: 'btn ghost', href: '#/risks/settings' }, '⚙ ', t('Approval chain')) : null)));
  if (!d.items.length) {
    main.append(h('div', { class: 'empty' }, d.canCreate ? t('No risk assessments yet. Write the first one, or ask an admin to import the ones you already have.') : t('No risk assessments to read at the moment.')));
    return;
  }
  const row = (i) => h('a', { class: 'list-item', href: `#/risks/${i.id}` },
    h('div', { class: 'grow' }, h('strong', null, i.title || t('(no title yet)')), h('div', { class: 'small muted' }, [i.location, i.responsible].filter(Boolean).join(' · '))),
    h('div', { class: 'row wrap end' },
      i.hasApproved || i.top ? bandPill(i.top) : null,
      i.status !== 'approved' ? h('span', { class: 'pill ' + STATUS()[i.status][0] }, STATUS()[i.status][1]) : null,
      i.state === 'overdue' ? h('span', { class: 'pill bad' }, t('Review overdue')) : i.state === 'due_soon' ? h('span', { class: 'pill warn' }, t('Runs out {date}', { date: fmtDate(i.reviewOn) })) : null,
      i.read ? h('span', { class: 'pill ok' }, '✓ ', t('Read')) : null));
  const waiting = d.items.filter((i) => i.waitingForMe);
  const due = d.items.filter((i) => i.canEdit && i.state !== 'ok' && i.status !== 'archived');
  if (waiting.length) main.append(h('section', { class: 'card stack' }, h('h2', null, '✍️ ', t('Waiting for your approval')), h('div', { class: 'list' }, waiting.map(row))));
  if (due.length) main.append(h('section', { class: 'card stack' }, h('h2', null, '⏰ ', t('Running out: check and renew')), h('div', { class: 'list' }, due.map(row))));
  const search = h('input', { type: 'search', placeholder: t('Search'), 'aria-label': t('Search') });
  const box = h('div', { class: 'list' });
  const paint = () => {
    const q = search.value.trim().toLowerCase();
    const rows = d.items.filter((i) => `${i.title} ${i.location} ${i.responsible}`.toLowerCase().includes(q));
    box.replaceChildren(...(rows.length ? rows.map(row) : [h('p', { class: 'muted' }, t('Nothing found.'))]));
  };
  search.addEventListener('input', paint);
  paint();
  main.append(h('section', { class: 'card stack' }, h('h2', null, t('All risk assessments')), d.items.length > 6 ? search : null, box));
}

// ---- Reading one ------------------------------------------------------------------------------------------------------------
function whoText(doc) {
  const age = (a) => (a ? t('{n} and older', { n: a }) : t('(minimum age not set)'));
  if (doc.use === 'supervised') return [h('strong', null, t('Pupils with direct supervision only')), ' ', t('Pupils aged {age} may use it only while a competent adult supervises them directly.', { age: age(doc.ageSupervised) })];
  if (doc.use === 'independent') return [h('strong', null, t('Pupils may use it on their own')), ' ', t('Pupils aged {age} may use it on their own after a safety briefing.', { age: age(doc.ageIndependent) }),
    doc.ageSupervised ? ' ' + t('Younger pupils aged {age} may use it with direct supervision.', { age: age(doc.ageSupervised) }) : ''];
  return [h('strong', null, t('Adults only – no pupil use')), ' ', t('Only staff or other adults may use or operate it.')];
}
/** The assessment as people read it and print it. */
function docView(doc, meta) {
  const top = (doc.hazards || []).reduce((m, x) => Math.max(m, x.sev * x.lik), 0);
  const item = (label, value) => h('div', { class: 'risk-item' }, h('dt', null, label), h('dd', null, value || h('span', { class: 'muted' }, t('Not recorded'))));
  return h('article', { class: 'risk-doc stack' },
    h('header', null, h('p', { class: 'eyebrow' }, t('Risk assessment'), meta.school ? ' · ' + meta.school : ''), h('h2', { class: 'risk-title' }, doc.title || t('(no title yet)')), h('p', null, bandPill(top))),
    top >= 16 ? h('p', { class: 'notice urgent', role: 'alert' }, '⛔ ', t('STOP – do not use: at least one hazard is rated 16 or more and must be controlled first.')) : null,
    meta.inForce ? reviewLine(doc, meta.today) : null,
    h('section', null, h('h3', null, t('Who may use this equipment?')), h('p', null, whoText(doc))),
    h('section', null, h('h3', null, t('Equipment and responsibility')),
      h('dl', { class: 'risk-grid' }, item(t('Location / room'), doc.location), item(t('Responsible member of staff'), doc.responsible), item(t('Staff competency required'), doc.competence),
        item(t('Assessment date'), doc.assessedOn ? fmtDate(doc.assessedOn) : ''), item(t('Next review date'), doc.reviewOn ? `${fmtDate(doc.reviewOn)} (${CYCLE()[doc.cycle] || ''})` : ''))),
    h('section', null, h('h3', null, t('Hazards and control measures')),
      !(doc.hazards || []).length ? h('p', { class: 'muted' }, t('No hazards recorded.')) : h('ol', { class: 'risk-hazards' }, doc.hazards.map((x) => h('li', { class: 'card' },
        h('p', null, h('strong', null, x.hazard)),
        h('ul', null, String(x.controls || '').split('\n').filter((l) => l.trim()).map((l) => h('li', null, l))),
        h('p', { class: 'small' }, t('Severity (A)'), `: ${x.sev} – ${SEV()[x.sev - 1]} × `, t('Likelihood (B)'), `: ${x.lik} – ${LIK()[x.lik - 1]} = `, bandPill(x.sev * x.lik))))),
      h('details', { class: 'small' }, h('summary', null, t('How risk is rated')),
        h('p', null, t('Severity (A) × Likelihood (B) = Risk rating (C), each from 1 to 5, with the control measures in place.')),
        h('ul', null, Object.entries(BAND()).map(([k, [, label, action]]) => h('li', null, h('strong', null, `${RANGES[k]}: ${label}`), ' – ', action))))),
    h('section', null, h('h3', null, t('Emergency arrangements')),
      h('dl', { class: 'risk-grid' }, item(t('Emergency shut-off'), doc.shutoff), item(t('Spills and burns – where to go, what to use'), doc.spills), item(t('First aid'), doc.firstAid))),
    doc.notes ? h('section', null, h('h3', null, t('Additional notes')), doc.notes.split(/\n{2,}/).map((p) => h('p', null, p))) : null,
    h('p', { class: 'notice small' }, t('If you spot a new hazard, damaged equipment or a way to make this safer, tell the responsible member of staff straight away. If you are worried about safety while using this equipment, stop at once.')),
    meta.version ? h('p', { class: 'small muted' }, t('Version {n}, approved {date}.', { n: meta.version, date: fmtDate(meta.approvedAt) })) : null);
}

function qrLabel(d, doc) {
  const box = h('div', { class: 'risk-label' }, qrSvg(d.url, { size: 180, label: t('Scan for the latest version') }),
    h('div', null, h('p', { class: 'eyebrow' }, t('Risk assessment')), h('p', null, h('strong', null, doc.title)), h('p', { class: 'small' }, doc.location), h('p', { class: 'small' }, t('Scan for the latest version')),
      doc.reviewOn ? h('p', { class: 'small' }, t('Next review date'), ': ', fmtDate(doc.reviewOn)) : null));
  const print = h('button', { class: 'btn primary', type: 'button' }, '🖨 ', t('Print the label'));
  print.addEventListener('click', () => { document.body.classList.add('print-risk-label'); window.print(); document.body.classList.remove('print-risk-label'); });
  modal(t('QR label for the equipment'), [box, h('p', { class: 'small muted no-print' }, t('Stick the label on the equipment. Scanning it opens this risk assessment; people sign in first, unless your school lets approved assessments be read without signing in.')), h('div', { class: 'row end no-print' }, print)]);
}

export async function view(main, { id }) {
  let d;
  const signedIn = !!state.me?.user;
  try { d = signedIn ? await get(`/api/risks/${encodeURIComponent(id)}`) : await get(`/api/public/risks/${encodeURIComponent(id)}`); } catch (e) {
    main.append(header(), h('div', { class: 'card stack center' },
      h('h2', null, signedIn ? t('This risk assessment was not found, or it is not approved yet.') : t('Sign in to read this risk assessment.')),
      h('a', { class: 'btn primary', href: signedIn ? '#/risks' : '#/login' }, signedIn ? t('All risk assessments') : t('Sign in'))));
    return;
  }
  const reload = () => go(`/risks/${d.id || id}?t=${Date.now()}`);
  const working = d.draft && d.status !== 'approved'; // the people who look after it see the working copy first
  let showApproved = !working;
  const doc = () => (showApproved ? d.approved : d.draft);
  const body = h('div');
  const act = (label, fn, cls = 'ghost') => { const b = h('button', { class: 'btn ' + cls, type: 'button' }, label); b.addEventListener('click', busy(b, fn)); return b; };
  const call = (path, bodyData) => async () => { await post(`/api/risks/${d.id}/${path}`, bodyData || {}); reload(); };
  const paint = () => {
    const tools = h('div', { class: 'row wrap no-print' });
    const notes = [];
    if (signedIn && d.draft) {
      if (working && d.approved) {
        notes.push(h('p', { class: 'notice' }, showApproved ? t('This is the version in force.') : t('This is the working copy. It replaces the version in force once the last step has approved it.'), ' ',
          h('button', { class: 'linklike', type: 'button', onclick: () => { showApproved = !showApproved; paint(); } }, showApproved ? t('Show the working copy') : t('Show the version in force'))));
      }
      if (d.status === 'draft' && d.history?.[0]?.kind === 'returned') notes.push(h('p', { class: 'notice urgent' }, '↩ ', t('Sent back by {name}:', { name: d.history[0].by }), ' ', d.history[0].note));
      if (d.status === 'draft' && d.problems?.length && d.canEdit) notes.push(h('p', { class: 'notice' }, t('Not complete yet. Open Edit to see what is missing.')));
      if (d.canEdit && d.status !== 'review' && d.status !== 'archived') tools.append(h('a', { class: 'btn ghost', href: `#/risks/${d.id}/edit` }, '✏️ ', t('Edit')));
      if (d.canEdit && d.status === 'draft' && !d.problems?.length) tools.append(act('📨 ' + t('Send for approval'), call('submit'), 'primary'));
      if (d.canEdit && d.status === 'review') tools.append(act('↩ ' + t('Take it back to change it'), call('withdraw')));
      if (d.canEdit && d.status === 'approved') tools.append(act('🔁 ' + t('Nothing has changed: renew'), async () => {
        if (await confirmBox(t('Renew “{title}” without changes? It gets today’s date and a new review date, and goes round the approval chain again. The version in force stays until then.', { title: d.approved.title }), { ok: t('Renew') })) { await post(`/api/risks/${d.id}/renew`, {}); reload(); }
      }));
      if (d.canApprove) {
        tools.append(act('✅ ' + t('Approve'), async () => {
          const note = h('textarea', { rows: 2, maxlength: 1000 });
          const ok = h('button', { class: 'btn primary', type: 'button' }, t('Approve'));
          const close = modal(t('Approve “{title}”', { title: d.draft.title }), [h('p', null, t('You confirm that you have read this risk assessment and that its control measures are right for this equipment.')), field(t('Comment (optional)'), note), h('div', { class: 'row end' }, ok)]);
          ok.addEventListener('click', busy(ok, async () => { await post(`/api/risks/${d.id}/approve`, { note: note.value }); close(); toast(t('Approved.')); reload(); }));
        }, 'primary'));
        tools.append(act('↩ ' + t('Send back with a comment'), async () => {
          const note = h('textarea', { rows: 3, maxlength: 1000, required: true });
          const ok = h('button', { class: 'btn primary', type: 'submit' }, t('Send back'));
          const f = h('form', { class: 'stack' }, field(t('What should be changed?'), note), h('div', { class: 'row end' }, ok));
          const close = modal(t('Send back “{title}”', { title: d.draft.title }), f);
          f.addEventListener('submit', busy(ok, async () => { await post(`/api/risks/${d.id}/return`, { note: note.value }); close(); reload(); }));
        }));
      }
      if (d.hasApproved && d.status !== 'archived') tools.append(act('🏷 ' + t('QR label'), async () => qrLabel(d, d.approved)));
      if (d.canEdit && d.hasApproved) tools.append(act('👥 ' + t('Who has read it ({n})', { n: d.acks || 0 }), async () => {
        const r = await get(`/api/risks/${d.id}/readers`);
        modal(t('Who has read it'), [r.readers.length ? h('ul', null, r.readers.map((x) => h('li', null, x.name, ' · ', fmtDate(x.at), x.current ? '' : ' · ' + t('an earlier version')))) : h('p', { class: 'muted' }, t('Nobody yet.')),
          h('a', { class: 'btn ghost small', href: `/api/risks/${d.id}/readers?format=csv`, download: '' }, '⬇ ', t('Download the list (CSV)'))]);
      }));
      if (d.canEdit && d.status !== 'archived' && d.status !== 'review') tools.append(act('🗄 ' + t('Archive'), async () => { if (await confirmBox(t('Archive “{title}”? It is no longer shown to pupils, parents and other staff. Nothing is deleted.', { title: doc().title }), { ok: t('Archive') })) { await post(`/api/risks/${d.id}/archive`, {}); go('/risks'); } }));
      if (d.canEdit && d.status === 'archived') tools.append(act(t('Bring back from the archive'), call('restore')));
      if (d.canEdit && (state.me.user.role === 'admin' || (!d.hasApproved && d.mine))) tools.append(act('🗑 ' + t('Delete'), async () => { if (await confirmBox(t('Delete “{title}” for good, with its history and the list of who has read it?', { title: doc().title }), { ok: t('Delete'), danger: true })) { await api('DELETE', `/api/risks/${d.id}`); go('/risks'); } }));
    }
    tools.append(h('button', { class: 'btn ghost', type: 'button', onclick: () => window.print() }, '🖨 ', t('Print or save as PDF')));
    const inForce = showApproved || !d.draft;
    const progress = signedIn && d.chain && d.status !== 'archived' ? h('section', { class: 'card stack no-print' }, h('h3', null, t('Approval')),
      h('p', null, h('span', { class: 'pill ' + STATUS()[d.status][0] }, STATUS()[d.status][1]), d.author ? ' · ' + t('Written by {name}', { name: d.author }) : ''),
      d.chain.length ? h('ol', { class: 'risk-chain' }, d.chain.map((s, i) => h('li', { class: s.current ? 'current' : '' }, s.done ? '✅ ' : s.current ? '⏳ ' : '○ ', h('strong', null, stepTitle(s, i)), ': ', s.people.join(', '),
        s.standIn ? ' ' + t('(an admin, because nobody is named for this step)') : '', s.current ? ' – ' + t('waiting') : '')))
        : h('p', { class: 'muted' }, t('This school has no approval steps: an assessment is in force as soon as it is sent.'))) : null;
    const history = signedIn && d.history?.length ? h('details', { class: 'card no-print' }, h('summary', null, t('History')), h('ul', { class: 'small' }, d.history.map((e) => h('li', null, fmtDate(e.at), ' · ', HISTORY()[e.kind] || e.kind, e.by ? ' · ' + e.by : '', e.note ? ` – “${e.note}”` : '')))) : null;
    const read = signedIn && d.hasApproved && inForce && d.status !== 'archived' ? h('section', { class: 'card stack no-print' }, h('h3', null, t('Read and understood')),
      d.read ? h('p', { class: 'notice ok' }, '✓ ', t('You have confirmed that you have read this version.'))
        : [h('p', null, t('Everyone who uses this equipment should confirm that they have read this risk assessment and will follow its control measures.')),
          act(t('I have read and understood this risk assessment and will follow the control measures.'), async () => { await post(`/api/risks/${d.id}/read`, {}); toast(t('Thank you. Your confirmation is recorded.')); reload(); }, 'primary')]) : null;
    body.replaceChildren(...notes, tools, docView(doc() || {}, { today: d.today, inForce, school: d.school, version: inForce && d.hasApproved ? d.version : 0, approvedAt: d.approvedAt }), read || '', progress || '', history || '');
  };
  paint();
  main.append(header(signedIn ? h('a', { class: 'btn ghost', href: '#/risks' }, '← ', t('All risk assessments')) : null), body);
}
const HISTORY = () => ({ created: t('Started'), submitted: t('Sent for approval'), step_approved: t('Step approved'), approved: t('Approved: in force'), returned: t('Sent back'), withdrawn: t('Taken back'), changed: t('Changed after approval'), renewed: t('Renewed without changes'), imported: t('Imported'), archived: t('Archived'), restored: t('Brought back from the archive') });

// ---- Writing one -----------------------------------------------------------------------------------------------------------
const PROBLEM = () => ({
  title: t('Enter the equipment name.'), location: t('Enter the location or room.'), responsible: t('Enter the responsible member of staff.'), hazards: t('Add at least one hazard.'),
  hazard_text: t('Describe every hazard and add its control measures.'), age: t('Choose the youngest age allowed.'), age_order: t('The age for supervised use cannot be higher than the age for using it alone.'),
  assessed_on: t('The assessment date cannot be in the future.'), review_on: t('The next review date must be after the assessment date.'),
});
export async function edit(main, { id }) {
  const d = id ? await get(`/api/risks/${id}`) : null;
  if (d && (!d.canEdit || d.status === 'review' || d.status === 'archived')) return go(`/risks/${id}`);
  const today = new Date().toISOString().slice(0, 10);
  const doc = d?.draft || { title: '', location: '', responsible: '', competence: '', use: 'adults', ageSupervised: '', ageIndependent: '', shutoff: '', spills: '', firstAid: '', notes: '', assessedOn: today, cycle: '1y', reviewOn: '', hazards: [] };
  const inp = (key, attrs = {}) => { const el = h('input', { value: doc[key] || '', maxlength: 200, ...attrs }); el.addEventListener('input', () => { doc[key] = el.value; }); return el; };
  const area = (key, rows, attrs = {}) => { const el = h('textarea', { rows, ...attrs }, doc[key] || ''); el.addEventListener('input', () => { doc[key] = el.value; }); return el; };
  const sel = (key, options, onchange) => { const el = h('select', null, options.map(([v, l]) => h('option', { value: v, selected: doc[key] === v }, l))); el.addEventListener('change', () => { doc[key] = el.value; onchange?.(); }); return el; };
  const ageOptions = (empty) => [['', empty], ...AGES.map((a) => [a, t('{n} and older', { n: a })])];

  const whoBox = h('div', { class: 'stack' });
  const paintWho = () => whoBox.replaceChildren(
    field(t('Who may use this equipment?'), sel('use', [['adults', t('Adults only – no pupil use')], ['supervised', t('Pupils with direct supervision only')], ['independent', t('Pupils may use it on their own')]], paintWho)),
    doc.use === 'independent' ? field(t('Youngest age allowed to use it alone'), sel('ageIndependent', ageOptions(t('Choose an age…')))) : '',
    doc.use !== 'adults' ? field(t('Youngest age allowed with direct supervision'), sel('ageSupervised', ageOptions(doc.use === 'independent' ? t('No younger supervised use') : t('Choose an age…')))) : '');
  paintWho();

  const review = inp('reviewOn', { type: 'date' });
  const addCycle = () => { if (!doc.assessedOn) return; const x = new Date(doc.assessedOn + 'T12:00:00Z'); x.setUTCMonth(x.getUTCMonth() + { '6m': 6, '1y': 12, '2y': 24 }[doc.cycle]); doc.reviewOn = x.toISOString().slice(0, 10); review.value = doc.reviewOn; };
  const assessed = inp('assessedOn', { type: 'date', max: today });
  assessed.addEventListener('change', addCycle);
  if (!doc.reviewOn) addCycle();

  const hz = h('div', { class: 'stack' });
  const paintHz = () => hz.replaceChildren(...(doc.hazards.length ? doc.hazards.map((x, i) => {
    const score = h('span');
    const upd = () => score.replaceChildren(t('Risk rating (C)'), ': ', bandPill(x.sev * x.lik));
    const text = h('input', { value: x.hazard, maxlength: 300, placeholder: t('What could cause harm, and how?') }); text.addEventListener('input', () => { x.hazard = text.value; });
    const controls = h('textarea', { rows: 3, maxlength: 3000, placeholder: t('What is done to reduce the risk? One measure per line.') }, x.controls); controls.addEventListener('input', () => { x.controls = controls.value; });
    const num = (key, labels) => { const el = h('select', null, labels.map((l, n) => h('option', { value: n + 1, selected: x[key] === n + 1 }, `${n + 1} – ${l}`))); el.addEventListener('change', () => { x[key] = Number(el.value); upd(); }); return el; };
    upd();
    return h('fieldset', { class: 'card stack' }, h('legend', null, t('Hazard {n}', { n: i + 1 })),
      field(t('Hazard {n}', { n: i + 1 }), text), field(t('Control measures for hazard {n}', { n: i + 1 }), controls),
      h('div', { class: 'row wrap' }, field(t('Severity (A)'), num('sev', SEV())), field(t('Likelihood (B)'), num('lik', LIK()))),
      h('div', { class: 'row between wrap' }, h('p', { 'aria-live': 'polite' }, score),
        h('button', { class: 'btn ghost small', type: 'button', onclick: async () => { if (await confirmBox(t('Remove hazard {n}?', { n: i + 1 }), { ok: t('Remove') })) { doc.hazards.splice(i, 1); paintHz(); } } }, '🗑 ', t('Remove'))));
  }) : [h('p', { class: 'muted' }, t('No hazards recorded.'))]));
  paintHz();
  const common = h('select', { 'aria-label': t('Add a common hazard…') }, h('option', { value: '' }, t('Add a common hazard…')), COMMON().map(([hazard], i) => h('option', { value: i }, hazard)));
  common.addEventListener('change', () => { if (common.value === '') return; const [hazard, controls] = COMMON()[Number(common.value)]; doc.hazards.push({ hazard, controls, sev: 3, lik: 2 }); common.value = ''; paintHz(); });

  const errors = h('div', { role: 'alert' });
  const save = async (send) => {
    errors.replaceChildren();
    let rid = id;
    if (!rid) rid = (await post('/api/risks', doc)).id;
    const r = await api('PUT', `/api/risks/${rid}`, doc);
    if (send && r.problems.length) {
      errors.replaceChildren(h('div', { class: 'notice urgent' }, h('p', null, t('Saved as a draft. Before it can be sent for approval:')), h('ul', null, [...new Set(r.problems)].map((p) => h('li', null, PROBLEM()[p] || p)))));
      errors.scrollIntoView({ block: 'center' });
      if (!id) history.replaceState(null, '', `#/risks/${rid}/edit`);
      id = rid;
      return;
    }
    if (send) { const s = await post(`/api/risks/${rid}/submit`, {}); toast(s.status === 'approved' ? t('Saved. It is in force.') : t('Sent for approval.')); } else toast(t('Saved as a draft.'));
    go(`/risks/${rid}`);
  };
  const draftBtn = h('button', { class: 'btn ghost', type: 'button' }, t('Save as a draft'));
  const sendBtn = h('button', { class: 'btn primary', type: 'button' }, '📨 ', t('Save and send for approval'));
  draftBtn.addEventListener('click', busy(draftBtn, async () => { if (!doc.title.trim()) { errors.replaceChildren(h('p', { class: 'notice urgent' }, PROBLEM().title)); return; } await save(false); }));
  sendBtn.addEventListener('click', busy(sendBtn, async () => { if (!doc.title.trim()) { errors.replaceChildren(h('p', { class: 'notice urgent' }, PROBLEM().title)); return; } await save(true); }));

  main.append(header(h('a', { class: 'btn ghost', href: id ? `#/risks/${id}` : '#/risks' }, '← ', t('Back'))),
    d?.hasApproved ? h('p', { class: 'notice' }, t('You are changing an approved risk assessment. The version in force stays as it is until your changes have been round the approval chain.')) : '',
    h('form', { class: 'stack', onsubmit: (e) => e.preventDefault() },
      h('section', { class: 'card stack' }, h('h2', null, t('Equipment and responsibility')),
        field(t('Equipment name'), inp('title', { placeholder: t('e.g. 3D printer'), required: true })), field(t('Location / room'), inp('location')),
        // 1.47.0: not filled in with your name – it can be public (QR label, reading without signing in)
        field(t('Responsible member of staff'), inp('responsible', { placeholder: t('e.g. Head of Science') }),
          t('Shown to anyone who scans the label if the school lets people read without signing in. A role is enough.')), field(t('Staff competency required'), inp('competence', { maxlength: 500 }))),
      h('section', { class: 'card stack' }, whoBox),
      h('section', { class: 'card stack' }, h('h2', null, t('Hazards and control measures')),
        h('p', { class: 'small muted' }, t('Rate each hazard with its control measures in place: Severity (A) × Likelihood (B) = Risk rating (C). A rating of 16 or more means the equipment must not be used.')),
        hz, h('div', { class: 'row wrap' }, h('button', { class: 'btn ghost', type: 'button', onclick: () => { doc.hazards.push({ hazard: '', controls: '', sev: 1, lik: 1 }); paintHz(); } }, '＋ ', t('Add hazard')), common)),
      h('section', { class: 'card stack' }, h('h2', null, t('Emergency arrangements')),
        field(t('Emergency shut-off'), inp('shutoff', { maxlength: 500 })), field(t('Spills and burns – where to go, what to use'), inp('spills', { maxlength: 500 })), field(t('First aid'), area('firstAid', 2, { maxlength: 1000 }))),
      h('section', { class: 'card stack' }, h('h2', null, t('Additional notes')), field(t('Additional notes'), area('notes', 3, { maxlength: 5000, placeholder: t('Local risks, quirks of this machine, or anything else users should know.') }))),
      h('section', { class: 'card stack' }, h('h2', null, t('Review')),
        h('div', { class: 'row wrap' }, field(t('Assessment date'), assessed), field(t('Review cycle'), sel('cycle', Object.entries(CYCLE()), addCycle)),
          field(t('Next review date'), review, t('Worked out from the assessment date and review cycle. You can change it.')))),
      errors, h('div', { class: 'row wrap end' }, draftBtn, sendBtn)));
}

// ---- Admin: the approval chain, reading without signing in, import ---------------------------------------------------------------
export async function settings(main) {
  const d = await get('/api/risk-settings');
  const chain = d.chain.map((s) => ({ ...s, userIds: [...s.userIds] }));
  const box = h('div', { class: 'stack' });
  const paint = () => box.replaceChildren(...(chain.length ? chain.map((s, i) => {
    const title = h('input', { value: s.title, maxlength: 80, placeholder: stepTitle({ key: s.key, title: '' }, i) }); title.addEventListener('input', () => { s.title = title.value; });
    const notify = h('input', { type: 'checkbox', checked: s.notify }); notify.addEventListener('change', () => { s.notify = notify.checked; });
    const move = (by) => h('button', { class: 'btn ghost small', type: 'button', disabled: i + by < 0 || i + by >= chain.length, 'aria-label': by < 0 ? t('Move step {n} up', { n: i + 1 }) : t('Move step {n} down', { n: i + 1 }), onclick: () => { chain.splice(i + by, 0, chain.splice(i, 1)[0]); paint(); } }, by < 0 ? '↑' : '↓');
    const none = h('p', { class: 'small muted', hidden: s.userIds.length > 0 }, t('Nobody is named: an admin approves this step.'));
    const people = d.staff.map((p) => {
      const c = h('input', { type: 'checkbox', checked: s.userIds.includes(p.id) });
      c.addEventListener('change', () => { s.userIds = c.checked ? [...s.userIds, p.id] : s.userIds.filter((x) => x !== p.id); none.hidden = s.userIds.length > 0; });
      return h('label', { class: 'chip' }, c, ' ', p.name);
    });
    return h('fieldset', { class: 'card stack' }, h('legend', null, t('Step {n}', { n: i + 1 }), ': ', stepTitle(s, i)),
      field(t('Name of this step'), title),
      h('div', { class: 'field', role: 'group', 'aria-label': t('Who approves at this step (any one of them)') }, h('span', { class: 'label' }, t('Who approves at this step (any one of them)')), h('div', { class: 'row wrap scroll-box' }, people)),
      none,
      h('label', { class: 'check' }, notify, ' ', t('These people are the safety officers: they are told when an assessment is about to run out, and they can change and renew every assessment.')),
      h('div', { class: 'row wrap end' }, move(-1), move(1), h('button', { class: 'btn ghost small', type: 'button', onclick: () => { chain.splice(i, 1); paint(); } }, '🗑 ', t('Remove this step'))));
  }) : [h('p', { class: 'notice' }, t('No steps: a risk assessment is in force as soon as its author sends it. Add a step if someone should check it first.'))]));
  paint();
  const pub = h('input', { type: 'checkbox', checked: d.publicRead });
  const saveBtn = h('button', { class: 'btn primary', type: 'button' }, t('Save'));
  saveBtn.addEventListener('click', busy(saveBtn, async () => { await api('PUT', '/api/risk-settings', { chain, publicRead: pub.checked }); toast(t('Saved.')); go(`/risks/settings?t=${Date.now()}`); }));

  const file = h('input', { type: 'file', accept: '.json,application/json', multiple: true });
  const asApproved = h('input', { type: 'checkbox', checked: true });
  const importBtn = h('button', { class: 'btn ghost', type: 'button' }, '⬆ ', t('Import'));
  importBtn.addEventListener('click', busy(importBtn, async () => {
    const docs = [];
    for (const f of [...file.files].slice(0, 200)) { try { const v = JSON.parse(await f.text()); if (v && typeof v === 'object' && !v.id) v.id = f.name.replace(/\.json$/i, ''); docs.push(v); } catch { /* not a saved assessment: counted as skipped by the server */ docs.push(null); } }
    if (!docs.length) { toast(t('Choose the files first.')); return; }
    const r = await post('/api/risks/import', { docs, as: asApproved.checked ? 'approved' : 'draft' });
    modal(t('Import'), [h('p', null, t('{a} imported, {s} skipped (already here, or not a saved risk assessment).', { a: r.added, s: r.skipped })),
      r.incomplete ? h('p', null, t('{n} are not complete and arrived as drafts: open them to see what is missing.', { n: r.incomplete })) : '', h('a', { class: 'btn primary', href: '#/risks' }, t('All risk assessments'))]);
  }));

  main.append(header(h('a', { class: 'btn ghost', href: '#/risks' }, '← ', t('All risk assessments'))),
    h('section', { class: 'card stack' }, h('h2', null, '⚙ ', t('Approval chain')),
      h('p', null, t('Any member of staff can write a risk assessment. Before it is in force it is approved at each step below, in this order. At each step one of the named people approves it or sends it back with a comment.')),
      h('p', { class: 'small muted' }, t('An author does not approve their own assessment when someone else is named for the step. A change after approval goes round the chain again; the approved version stays in force meanwhile. Assessments already sent keep the chain they were sent with.')),
      box, h('div', { class: 'row wrap' }, h('button', { class: 'btn ghost', type: 'button', onclick: () => { chain.push({ key: '', title: '', userIds: [], notify: false }); paint(); } }, '＋ ', t('Add a step')))),
    h('section', { class: 'card stack' }, h('h2', null, '🏷 ', t('QR labels and reading without signing in')),
      h('label', { class: 'check' }, pub, ' ', t('Approved risk assessments can be read without signing in')),
      h('p', { class: 'small muted' }, t('Off: a QR label opens the sign-in page first. On: anyone who scans a label reads the approved text, with the name of the responsible member of staff as you wrote it. Drafts, the history and the list of readers are never shown.'))),
    h('div', { class: 'row end' }, saveBtn),
    h('section', { class: 'card stack' }, h('h2', null, '⬆ ', t('Import from the earlier risk assessment tool')),
      h('p', null, t('Choose the saved files (.json) of your earlier risk assessments. Each keeps its link, its dates and its ratings. A file that is already here is skipped.')),
      field(t('Saved files'), file),
      h('label', { class: 'check' }, asApproved, ' ', t('They are in force today: import them as approved, with their own review dates')),
      h('p', { class: 'small muted' }, t('The earlier lists of who signed are not imported. People confirm again here, with their own account.')),
      h('div', { class: 'row end' }, importBtn)));
}
