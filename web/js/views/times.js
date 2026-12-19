// Times tables: teachers choose tables for the class; pupils practise them in seven short
// games and race their own personal best (no leaderboards). Answers are checked on the
// server. Each question keeps only the fact, right or wrong, and how long it took.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { h, t, api, get, post, go, toast, field, busy, confirmBox, fmtDate, query, errorText, randomInt, coinFlip } from '../core.js';
import { tryAsPupil } from './common.js';
import { sendOrKeep } from '../kept.js';

// ---- Ranks (right answers a minute in Sprint or Hen race; same as the server) ----------
const RANKS = () => [
  ['egg', 0, '🥚', t('Egg')], ['chick', 8, '🐣', t('Chick')], ['chicken', 15, '🐥', t('Chicken')],
  ['hen', 25, '🐔', t('Hen')], ['rooster', 35, '🐓', t('Rooster')], ['golden', 50, '👑', t('Golden hen')],
];
export const rankInfo = (id) => RANKS().find((r) => r[0] === id) || RANKS()[0];
const rankFor = (rate) => RANKS().reduce((r, x) => (rate >= x[1] ? x : r), RANKS()[0]);
const rankBadge = (id) => { const r = rankInfo(id); return h('span', { class: 'tt-rank' }, h('span', { 'aria-hidden': 'true' }, r[2]), ' ', r[3]); };

const GAME_INFO = () => [
  ['sprint', '⏱️', t('Speedy sprint'), t('As many as you can in one minute.')],
  ['race', '🐔', t('Hen race'), t('Race the hen that runs at your best speed.')],
  ['nest', '🪺', t('Fill the nest'), t('No clock. Earn an egg for every right answer.')],
  ['pairs', '🃏', t('Matching pairs'), t('Find each question and its answer.')],
  ['missing', '🧩', t('Missing number'), t('Find the number that is hiding.')],
  ['truefalse', '✅', t('True or false?'), t('Is the sum right? Decide fast!')],
  ['check', '📝', t('Times check'), t('25 questions, 6 seconds each, answers at the end.')],
];

// ---- Helpers -----------------------------------------------------------------------
const rand = randomInt;
const pick = (a) => a[rand(a.length)];
function shuffle(a) {
  const x = a.slice();
  for (let i = x.length - 1; i > 0; i--) { const j = rand(i + 1); [x[i], x[j]] = [x[j], x[i]]; }
  return x;
}
const tablesText = (s) => s.tables.join(', ') + (s.division ? ' ' + t('(with division)') : '');
const setLabel = (s) => [s.weekOf ? t('Week of {date}', { date: fmtDate(s.weekOf) }) : null, s.dueDate ? t('Practise until {date}', { date: fmtDate(s.dueDate) }) : null].filter(Boolean).join(' · ');
function weekStart(d = new Date()) {
  const x = new Date(d); x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  return x.toISOString().slice(0, 10);
}
const addDaysIso = (iso, n) => { const x = new Date(iso + 'T12:00:00'); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); };

/** One question. op: x = multiply, d = divide, m = missing number. */
function makeQ(cfg, ops, last) {
  for (let k = 0; k < 8; k++) {
    const tb = pick(cfg.tables), f = 1 + rand(cfg.maxFactor), op = pick(ops), swap = coinFlip();
    const q = { t: tb, f, op, key: `${op}${tb}x${f}` };
    if (op === 'x') Object.assign(q, { text: swap ? `${f} × ${tb}` : `${tb} × ${f}`, answer: tb * f });
    else if (op === 'd') Object.assign(q, { text: `${tb * f} ÷ ${tb}`, answer: f });
    else Object.assign(q, { text: swap ? `? × ${tb} = ${tb * f}` : `${tb} × ? = ${tb * f}`, answer: f });
    if (q.key !== last || k === 7) return q;
  }
}
const opsFor = (cfg) => (cfg.division ? ['x', 'x', 'd'] : ['x']);

// ---- Sound (off unless the pupil turns it on; only a setting on this device) ----------
const soundOn = () => { try { return localStorage.getItem('nb_times_sound') === '1'; } catch { return false; } };
let actx;
function beep(ok) {
  if (!soundOn()) return;
  try {
    actx ||= new AudioContext();
    const o = actx.createOscillator(), g = actx.createGain(), now = actx.currentTime;
    o.type = 'triangle'; o.frequency.setValueAtTime(ok ? 660 : 200, now);
    if (ok) o.frequency.linearRampToValueAtTime(990, now + 0.1);
    g.gain.setValueAtTime(0.08, now); g.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
    o.connect(g).connect(actx.destination); o.start(now); o.stop(now + 0.2);
  } catch { /* no sound on this device */ }
}
function soundToggle() {
  const b = h('button', { class: 'btn ghost small', type: 'button', 'aria-pressed': String(soundOn()) });
  const draw = () => { b.textContent = soundOn() ? '🔊 ' + t('Sound on') : '🔇 ' + t('Sound off'); b.setAttribute('aria-pressed', String(soundOn())); };
  b.addEventListener('click', () => { try { localStorage.setItem('nb_times_sound', soundOn() ? '0' : '1'); } catch {} draw(); beep(true); });
  draw();
  return b;
}

// ---- Keyboard: one listener; each game sets the handler while it is on screen ---------
let keyHandler = null;
document.addEventListener('keydown', (e) => { if (keyHandler && !keyHandler(e)) keyHandler = null; });

/** A timer bar. Calls onEnd once when time runs out, unless stopped or off screen. */
function timerBar(seconds, onEnd) {
  const fill = h('div', { class: 'tt-timer-fill' });
  const label = h('span', { class: 'tt-timer-label' }, String(seconds));
  const el = h('div', { class: 'tt-timer', role: 'timer', 'aria-label': t('Time left') }, fill, label);
  const start = performance.now();
  let stopped = false;
  const iv = setInterval(() => {
    if (stopped || !el.isConnected) { clearInterval(iv); return; }
    const left = Math.max(0, seconds * 1000 - (performance.now() - start));
    fill.style.width = (left / (seconds * 10)) + '%';
    label.textContent = String(Math.ceil(left / 1000));
    el.classList.toggle('low', left < 10000 && seconds > 10);
    if (left <= 0) { clearInterval(iv); stopped = true; onEnd(); }
  }, 100);
  return { el, stop: () => { stopped = true; clearInterval(iv); } };
}

/** Shows a question with a big number pad. Calls answer(number|null) once. */
function askTyped(box, q, answer, { autoSubmit = true } = {}) {
  let typed = '', done = false;
  const len = String(q.answer).length;
  const shown = h('span', { class: 'tt-typed' });
  const qText = q.op === 'm' ? q.text.replace('?', '\u0000') : q.text + ' = \u0000';
  const [before, after] = qText.split('\u0000');
  const qEl = h('div', { class: 'tt-q', 'aria-live': 'polite' }, before, shown, after);
  const draw = () => { shown.textContent = typed || '?'; shown.classList.toggle('tt-blank', !typed); };
  const submit = () => { if (done || !typed) return; done = true; answer(Number(typed)); };
  const press = (k) => {
    if (done) return;
    if (k === 'back') typed = typed.slice(0, -1);
    else if (k === 'ok') return submit();
    else if (typed.length < 3) typed += k;
    draw();
    if (autoSubmit && typed.length >= len) submit();
  };
  const keys = ['7', '8', '9', '4', '5', '6', '1', '2', '3', 'back', '0', 'ok'];
  const pad = h('div', { class: 'tt-pad' }, keys.map((k) => h('button', {
    class: 'tt-key' + (k === 'ok' ? ' ok' : k === 'back' ? ' back' : ''), type: 'button',
    'aria-label': k === 'back' ? t('Delete') : k === 'ok' ? t('Check') : k,
    onpointerdown: (e) => { e.preventDefault(); press(k); },
    onclick: (e) => { if (e.detail === 0) press(k); }, // keyboard activation of the button
  }, k === 'back' ? '⌫' : k === 'ok' ? '✓' : k)));
  keyHandler = (e) => {
    if (!box.isConnected) return false;
    if (done) return true;
    if (e.target?.closest?.('button, input, select, textarea, a')) return true; // a focused control handles its own keys
    if (/^[0-9]$/.test(e.key)) { press(e.key); e.preventDefault(); } else if (e.key === 'Backspace') { press('back'); e.preventDefault(); } else if (e.key === 'Enter') { press('ok'); e.preventDefault(); }
    return true;
  };
  draw();
  box.replaceChildren(qEl, pad);
  return { qEl, isDone: () => done, close: () => { done = true; } };
}
function flash(el, ok) {
  el.classList.remove('tt-good', 'tt-bad');
  void el.offsetWidth;
  el.classList.add(ok ? 'tt-good' : 'tt-bad');
  beep(ok);
}

// ---- The games. Each calls finish(items) once; an item is {t, f, op, given, ms, …}. ----
const GAMES = {
  sprint(stage, g) {
    const items = [];
    let last, score = 0, over = false;
    const count = h('div', { class: 'tt-score', 'aria-live': 'polite' }, '0');
    const box = h('div', { class: 'tt-box' });
    const timer = timerBar(60, () => { over = true; keyHandler = null; g.finish(items); });
    stage.replaceChildren(h('div', { class: 'row between' }, timer.el, count), box);
    const next = () => {
      if (over) return;
      const q = makeQ(g.cfg, opsFor(g.cfg), last); last = q.key;
      const t0 = performance.now();
      const ask = askTyped(box, q, (given) => {
        const ok = given === q.answer;
        items.push({ t: q.t, f: q.f, op: q.op, given, ms: performance.now() - t0 });
        if (ok) { score++; count.textContent = String(score); }
        flash(box, ok);
        if (ok) next();
        else { ask.qEl.append(h('span', { class: 'tt-correction' }, ' → ', q.answer)); setTimeout(next, 700); }
      });
    };
    next();
  },

  race(stage, g) {
    const GOAL = 20, pace = Math.max(6, g.best || 10); // rival: right answers per minute
    const items = [];
    let last, score = 0, over = false;
    const me = h('span', { class: 'tt-runner me', 'aria-hidden': 'true' }, '🐔');
    const rival = h('span', { class: 'tt-runner rival', 'aria-hidden': 'true' }, '🐓');
    const status = h('p', { class: 'small muted center', 'aria-live': 'polite' }, t('First to {n} right answers wins.', { n: GOAL }));
    const track = h('div', { class: 'tt-track' },
      h('div', { class: 'tt-lane' }, h('span', { class: 'tt-lane-label' }, t('You ##pupil')), me, h('span', { class: 'tt-flag', 'aria-hidden': 'true' }, '🏁')),
      h('div', { class: 'tt-lane' }, h('span', { class: 'tt-lane-label' }, g.best ? t('Your best') : t('Practice hen')), rival, h('span', { class: 'tt-flag', 'aria-hidden': 'true' }, '🏁')));
    const box = h('div', { class: 'tt-box' });
    stage.replaceChildren(track, status, box);
    const start = performance.now();
    const end = (won) => {
      if (over) return;
      over = true; keyHandler = null;
      g.finish(items, { won });
    };
    const iv = setInterval(() => {
      if (over || !stage.isConnected) { clearInterval(iv); return; }
      const rv = Math.min(1, ((performance.now() - start) / 60000) * pace / GOAL);
      rival.style.setProperty('--p', rv);
      if (rv >= 1) { clearInterval(iv); end(false); }
    }, 100);
    const next = () => {
      if (over) return;
      const q = makeQ(g.cfg, opsFor(g.cfg), last); last = q.key;
      const t0 = performance.now();
      const ask = askTyped(box, q, (given) => {
        if (over) return;
        const ok = given === q.answer;
        items.push({ t: q.t, f: q.f, op: q.op, given, ms: performance.now() - t0 });
        flash(box, ok);
        if (ok) { score++; me.style.setProperty('--p', score / GOAL); }
        if (score >= GOAL) { clearInterval(iv); end(true); return; }
        if (ok) next();
        else { ask.qEl.append(h('span', { class: 'tt-correction' }, ' → ', q.answer)); setTimeout(next, 700); }
      });
    };
    next();
  },

  nest(stage, g) {
    const N = 15, items = [];
    let last;
    const queue = Array.from({ length: N }, () => { const q = makeQ(g.cfg, opsFor(g.cfg), last); last = q.key; return q; });
    const retried = new Set();
    const nest = h('div', { class: 'tt-nest', 'aria-live': 'polite' });
    const box = h('div', { class: 'tt-box calm' });
    stage.replaceChildren(h('p', { class: 'small muted center' }, t('Take your time. Any you miss come back at the end.')), nest, box);
    let eggs = 0;
    const drawNest = () => nest.replaceChildren(h('span', { class: 'tt-eggs' }, '🥚'.repeat(eggs) || ' '), h('span', { class: 'small muted' }, ` ${eggs} / ${N}`));
    drawNest();
    const next = () => {
      const q = queue.shift();
      if (!q) { keyHandler = null; g.finish(items); return; }
      const t0 = performance.now();
      const ask = askTyped(box, q, (given) => {
        const ok = given === q.answer;
        items.push({ t: q.t, f: q.f, op: q.op, given, ms: performance.now() - t0 });
        flash(box, ok);
        if (ok) { eggs = Math.min(N, eggs + 1); drawNest(); setTimeout(next, 350); return; }
        if (!retried.has(q.key)) { retried.add(q.key); queue.push(q); } else { eggs = Math.min(N, eggs + 1); drawNest(); }
        ask.qEl.append(h('span', { class: 'tt-correction' }, ' → ', q.answer));
        setTimeout(next, 1600);
      }, { autoSubmit: false });
    };
    next();
  },

  missing(stage, g) {
    const N = 12, items = [];
    let i = 0, last;
    const counter = h('div', { class: 'small muted center' });
    const box = h('div', { class: 'tt-box' });
    stage.replaceChildren(counter, box);
    const next = () => {
      if (i >= N) { keyHandler = null; g.finish(items); return; }
      counter.textContent = t('Question {n} of {m}', { n: i + 1, m: N });
      const q = makeQ(g.cfg, ['m'], last); last = q.key;
      const t0 = performance.now();
      const ask = askTyped(box, q, (given) => {
        const ok = given === q.answer;
        items.push({ t: q.t, f: q.f, op: 'm', given, ms: performance.now() - t0 });
        flash(box, ok);
        if (!ok) ask.qEl.append(h('span', { class: 'tt-correction' }, ' → ', q.answer));
        i++;
        setTimeout(next, ok ? 450 : 1300);
      });
    };
    next();
  },

  truefalse(stage, g) {
    const items = [];
    let over = false, score = 0, last;
    const count = h('div', { class: 'tt-score', 'aria-live': 'polite' }, '0');
    const box = h('div', { class: 'tt-box' });
    const timer = timerBar(45, () => { over = true; keyHandler = null; g.finish(items); });
    stage.replaceChildren(h('div', { class: 'row between' }, timer.el, count), box);
    const next = () => {
      if (over) return;
      const q = makeQ(g.cfg, ['x'], last); last = q.key;
      let shown = q.answer;
      if (coinFlip()) {
        const wrong = [q.answer + q.t, q.answer - q.t, q.answer + 1, q.answer - 1, q.answer + 10, q.answer - 10].filter((n) => n > 0 && n !== q.answer);
        shown = pick(wrong);
      }
      const t0 = performance.now();
      let done = false;
      const say = (given) => {
        if (done || over) return; done = true;
        const ok = (shown === q.answer) === given;
        items.push({ t: q.t, f: q.f, op: 'tf', shown, given, ms: performance.now() - t0 });
        if (ok) { score++; count.textContent = String(score); }
        flash(box, ok);
        setTimeout(next, ok ? 250 : 900);
        if (!ok) qEl.append(h('span', { class: 'tt-correction' }, ' ', shown === q.answer ? '✅' : `→ ${q.answer}`));
      };
      const qEl = h('div', { class: 'tt-q' }, `${q.text} = ${shown}`);
      box.replaceChildren(qEl, h('div', { class: 'tt-tf' },
        h('button', { class: 'tt-key ok big', type: 'button', onclick: () => say(true) }, '✓ ', t('True')),
        h('button', { class: 'tt-key no big', type: 'button', onclick: () => say(false) }, '✗ ', t('False'))));
      keyHandler = (e) => {
        if (!box.isConnected) return false;
        if (e.key === 'ArrowLeft') { say(true); e.preventDefault(); } else if (e.key === 'ArrowRight') { say(false); e.preventDefault(); }
        return true;
      };
    };
    next();
  },

  pairs(stage, g) {
    // Six facts with different answers, as question cards and answer cards.
    const facts = [], seen = new Set();
    for (let k = 0; facts.length < 6 && k < 400; k++) {
      const q = makeQ(g.cfg, ['x']);
      if (!seen.has(q.answer)) { seen.add(q.answer); facts.push(q); }
    }
    const cards = shuffle(facts.flatMap((q, i) => [{ i, kind: 'q', text: q.text }, { i, kind: 'a', text: String(q.answer) }]));
    const items = [], missed = new Set();
    let open = [], found = 0, lastFound = performance.now(), lock = false;
    const grid = h('div', { class: 'tt-pairs' });
    const status = h('p', { class: 'small muted center', 'aria-live': 'polite' }, t('Turn over two cards. Find a question and its answer.'));
    stage.replaceChildren(status, grid);
    const btns = cards.map((c) => {
      const b = h('button', { class: 'tt-card', type: 'button', 'aria-label': t('Hidden card') }, h('span', { class: 'tt-card-face' }, c.text));
      b.addEventListener('click', () => {
        if (lock || c.done || open.includes(c)) return;
        b.classList.add('up'); b.setAttribute('aria-label', c.text);
        open.push(c);
        if (open.length < 2) return;
        const [a, z] = open;
        if (a.i === z.i) {
          a.done = z.done = true; found++;
          const q = facts[a.i];
          items.push({ t: q.t, f: q.f, op: 'p', ok: !missed.has(a.i), ms: performance.now() - lastFound });
          lastFound = performance.now();
          btns.filter((x, k) => cards[k].done).forEach((x) => x.classList.add('done'));
          beep(true);
          status.textContent = t('{n} of {m} pairs found', { n: found, m: facts.length });
          open = [];
          if (found === facts.length) setTimeout(() => g.finish(items), 500);
        } else {
          for (const c2 of open) if (c2.kind === 'q') missed.add(c2.i);
          lock = true;
          setTimeout(() => {
            for (const c2 of open) { const bb = btns[cards.indexOf(c2)]; bb.classList.remove('up'); bb.setAttribute('aria-label', t('Hidden card')); }
            open = []; lock = false;
          }, 900);
        }
      });
      return b;
    });
    grid.append(...btns);
  },

  check(stage, g) {
    const N = 25, SECS = 6, items = [];
    let i = 0, last;
    const counter = h('div', { class: 'small muted center' });
    const box = h('div', { class: 'tt-box' });
    const tbox = h('div');
    stage.replaceChildren(counter, tbox, box);
    const next = () => {
      if (i >= N) { keyHandler = null; g.finish(items); return; }
      counter.textContent = t('Question {n} of {m}', { n: i + 1, m: N });
      const q = makeQ(g.cfg, ['x'], last); last = q.key;
      const t0 = performance.now();
      let ask;
      const done = (given) => {
        timer.stop(); ask?.close();
        items.push({ t: q.t, f: q.f, op: 'x', given, ms: performance.now() - t0 });
        i++;
        box.replaceChildren(h('div', { class: 'tt-q muted' }, '…'));
        setTimeout(next, 400);
      };
      const timer = timerBar(SECS, () => done(null));
      tbox.replaceChildren(timer.el);
      ask = askTyped(box, q, (given) => done(given), { autoSubmit: false });
    };
    next();
  },
};

// ---- Pupils: start page ---------------------------------------------------------------
export async function pupilHome(main) {
  const { sets, me } = await get('/api/times');
  const r = rankInfo(me.rank), nextR = RANKS().find((x) => x[1] > me.bestRate);
  main.append(h('h1', null, '✖️ ', t('Times tables')),
    h('div', { class: 'card row wrap tt-me' },
      h('span', { class: 'tt-rank-big', 'aria-hidden': 'true' }, r[2]),
      h('div', { class: 'grow' }, h('strong', { class: 'big-text' }, r[3]),
        h('div', { class: 'small' }, me.bestRate ? t('Your best: {n} right answers in a minute', { n: me.bestRate }) : t('Play Speedy sprint or Hen race to get your speed.')),
        nextR ? h('div', { class: 'small muted' }, t('{n} a minute to become: {rank}', { n: nextR[1], rank: nextR[2] + ' ' + nextR[3] })) : null),
      h('a', { class: 'btn ghost', href: '#/times-map' }, '🟩 ', t('My times map'))),
    sets.length ? h('h2', null, t('From your teacher')) : null,
    h('div', { class: 'stack' }, sets.map((s) => h('a', { class: 'card task-card', href: `#/times/${s.id}` },
      h('span', { class: 'task-icon' }, s.played ? '✅' : '✖️'),
      h('div', { class: 'grow' }, h('strong', { class: 'big-text' }, s.title),
        h('div', { class: 'small' }, t('Tables: {list}', { list: tablesText(s) })),
        h('div', { class: 'small muted' }, setLabel(s))),
      s.played ? null : h('span', { class: 'badge' }, t('New'))))),
    h('a', { class: 'card task-card', href: '#/times/free' }, h('span', { class: 'task-icon' }, '🎯'),
      h('div', { class: 'grow' }, h('strong', { class: 'big-text' }, t('Practise any table')), h('div', { class: 'small muted' }, t('Choose the tables you want to work on.')))));
}

function freeCfg() {
  const q = query();
  const tables = String(q.t || '').split(',').map(Number).filter((n) => n >= 1 && n <= 12);
  return { id: 'free', title: t('Practise any table'), tables, division: q.d === '1', maxFactor: 12 };
}
const freeQs = (cfg) => `?t=${cfg.tables.join(',')}&d=${cfg.division ? 1 : 0}`;

export async function pupilSet(main, { id }) {
  const free = id === 'free';
  const cfg = free ? freeCfg() : (await get(`/api/times/${id}`)).set;
  const tiles = h('div', { class: 'tile-grid' });
  const drawTiles = () => tiles.replaceChildren(...GAME_INFO().map(([g, icon, label, desc]) => (cfg.tables.length
    ? h('a', { class: 'tile', href: `#/times/${id}/${g}${free ? freeQs(cfg) : ''}`, title: desc }, h('span', { class: 'tile-icon' }, icon), h('span', { class: 'tile-label' }, label), h('span', { class: 'tile-desc small muted' }, desc))
    : h('span', { class: 'tile disabled', 'aria-disabled': 'true' }, h('span', { class: 'tile-icon' }, icon), h('span', { class: 'tile-label' }, label)))));
  main.append(h('a', { class: 'btn ghost', href: '#/times' }, '← ', t('Times tables')), h('h1', null, '✖️ ', cfg.title));
  if (free) {
    const chips = h('div', { class: 'tt-chips' });
    const div = h('input', { type: 'checkbox', checked: cfg.division });
    const sync = () => { history.replaceState(null, '', `#/times/free${freeQs(cfg)}`); drawTiles(); };
    const drawChips = () => chips.replaceChildren(...Array.from({ length: 12 }, (_, k) => k + 1).map((n) => h('button', {
      class: 'tt-chip' + (cfg.tables.includes(n) ? ' on' : ''), type: 'button', 'aria-pressed': String(cfg.tables.includes(n)),
      onclick: () => { cfg.tables = cfg.tables.includes(n) ? cfg.tables.filter((x) => x !== n) : [...cfg.tables, n].sort((a, b) => a - b); drawChips(); sync(); },
    }, '×', n)));
    div.addEventListener('change', () => { cfg.division = div.checked; sync(); });
    drawChips();
    main.append(h('div', { class: 'card stack' }, h('h2', null, t('Which tables?')), chips, h('label', { class: 'check' }, div, ' ', t('Division too'))));
  } else {
    main.append(h('p', { class: 'big-text' }, t('Tables: {list}', { list: tablesText(cfg) })), h('p', { class: 'muted' }, setLabel(cfg)));
  }
  drawTiles();
  main.append(h('div', { class: 'row between wrap' }, h('h2', null, t('Choose a game')), soundToggle()), tiles);
}

export async function pupilGame(main, { id, game }) {
  const free = id === 'free';
  const [cfg, mine] = await Promise.all([free ? freeCfg() : get(`/api/times/${id}`).then((r) => r.set), get('/api/times')]);
  const info = GAME_INFO().find((x) => x[0] === game);
  if (!info || !cfg.tables.length) return go(`/times/${id}${free ? freeQs(cfg) : ''}`);
  const back = `#/times/${id}${free ? freeQs(cfg) : ''}`;
  let best = mine.me.bestRate;
  const play = () => {
    const stage = h('div', { class: 'card stack tt-stage' });
    main.replaceChildren(h('div', { class: 'row between wrap' }, h('a', { class: 'btn ghost', href: back }, '← ', cfg.title), soundToggle()),
      h('h1', null, info[1], ' ', info[2]), stage);
    // A short countdown for the timed games, so nobody is caught out.
    const begin = () => GAMES[game](stage, { cfg, best, finish });
    if (['sprint', 'race', 'truefalse'].includes(game)) {
      let n = 3;
      const c = h('div', { class: 'tt-countdown', 'aria-live': 'assertive' }, String(n));
      stage.replaceChildren(h('p', { class: 'center muted' }, info[3]), c);
      const iv = setInterval(() => { if (!stage.isConnected) return clearInterval(iv); n--; if (n > 0) c.textContent = String(n); else { clearInterval(iv); begin(); } }, 800);
    } else begin();

    async function finish(items, extra = {}) {
      keyHandler = null;
      stage.replaceChildren(h('p', { class: 'center' }, t('Counting your eggs…')));
      try {
        const r = await sendOrKeep('/api/times/attempt', { setId: free ? null : cfg.id, tables: free ? cfg.tables : undefined, game, items });
        if (r.kept) throw Object.assign(new Error('kept'), { kept: true }); // 1.42.0: no connection – saved on this device, sent later
        if (r.personalBest) best = r.rate;
        stage.replaceWith(resultCard(r, game, items, extra, play, back));
      } catch (e) {
        const correct = items.filter((it) => (it.op === 'tf' ? (it.shown === it.t * it.f) === it.given : it.op === 'p' ? it.ok : it.given === (it.op === 'x' ? it.t * it.f : it.f))).length;
        stage.replaceChildren(e.kept ? h('p', { class: 'notice' }, '📤 ', t('No connection: your result is saved on this device and is sent when you are connected again.')) : h('p', { class: 'notice error' }, errorText(e)), h('p', null, t('You got {s} out of {m}!', { s: correct, m: items.length })),
          h('div', { class: 'row wrap center-row' }, h('button', { class: 'btn', type: 'button', onclick: play }, '🔁 ', t('Play again')), h('a', { class: 'btn primary', href: back }, t('Choose another game'))));
      }
    }
  };
  play();
}

function resultCard(r, game, items, extra, again, back) {
  const ratio = r.total ? r.correct / r.total : 0;
  const rankUp = r.rank !== r.rankBefore;
  const missed = game === 'check' ? items.filter((it) => it.given !== it.t * it.f) : [];
  return h('div', { class: 'card stack center tt-result' },
    rankUp ? h('div', { class: 'tt-rankup' }, h('span', { class: 'tt-rank-big', 'aria-hidden': 'true' }, rankInfo(r.rank)[2]), h('h2', null, t('New rank: {rank}!', { rank: rankInfo(r.rank)[3] }))) : null,
    game === 'race' ? h('h2', null, extra.won ? '🏆 ' + t('You won the race!') : t('So close! Try again to win the race.')) : null,
    h('div', { class: 'stars', 'aria-hidden': 'true' }, ratio >= 0.9 ? '🌟🌟🌟' : ratio >= 0.7 ? '🌟🌟' : '🌟'),
    game === 'pairs' ? h('h2', null, t('All pairs found!')) : h('h2', null, t('You got {s} out of {m}!', { s: r.correct, m: r.total })),
    r.rate !== null ? h('p', { class: 'big-text' }, t('Speed: {n} right answers a minute', { n: r.rate })) : null,
    r.personalBest ? h('p', { class: 'good big-text' }, '🎉 ', t('New personal best!')) : r.rate !== null && r.previousBest ? h('p', { class: 'muted' }, t('Your best is {n}. Keep going!', { n: r.previousBest })) : null,
    r.bestStreak >= 5 ? h('p', null, '🔥 ', t('Longest run of right answers: {n}', { n: r.bestStreak })) : null,
    missed.length ? h('div', { class: 'stack small-gap' }, h('p', null, t('Facts to practise:')), h('p', { class: 'tt-missed' }, [...new Map(missed.map((m) => [`${m.t}x${m.f}`, m])).values()].map((m) => h('span', { class: 'tag big-tag' }, `${m.t} × ${m.f} = ${m.t * m.f}`)))) : null,
    h('div', { class: 'row wrap center-row' }, h('button', { class: 'btn', type: 'button', onclick: again }, '🔁 ', t('Play again')), h('a', { class: 'btn primary', href: back }, t('Choose another game'))));
}

// ---- Heat maps ------------------------------------------------------------------------
const LEVELS = () => ({
  '-1': ['lv-bad', '!', t('Tricky')], 1: ['lv-1', '·', t('Practising')], 2: ['lv-2', '✓', t('Know it')], 3: ['lv-3', '★', t('Know it fast')],
});
function heatGrid(rows, cols, cell) {
  return h('div', { class: 'table-wrap' }, h('table', { class: 'tt-heat' },
    h('thead', null, h('tr', null, h('th', { scope: 'col' }, '×'), cols.map((c) => h('th', { scope: 'col' }, c)))),
    h('tbody', null, rows.map((a) => h('tr', null, h('th', { scope: 'row' }, a), cols.map((b) => {
      const [cls, mark, label] = cell(a, b);
      return h('td', { class: cls, title: `${a} × ${b} = ${a * b}: ${label}`, 'aria-label': `${a} × ${b}: ${label}` }, mark);
    }))))));
}
const legend = () => h('div', { class: 'tt-legend small' }, Object.values(LEVELS()).map(([cls, mark, label]) => h('span', null, h('span', { class: 'tt-swatch ' + cls }, mark), ' ', label)),
  h('span', null, h('span', { class: 'tt-swatch' }, ''), ' ', t('Not tried yet')));
const factKey = (a, b) => (a <= b ? `${a}x${b}` : `${b}x${a}`);
const range = (n) => Array.from({ length: n }, (_, k) => k + 1);

export async function pupilMap(main) {
  const d = await get('/api/times/me');
  const L = LEVELS();
  const known = Object.values(d.levels).filter((v) => v >= 2).length;
  main.append(h('a', { class: 'btn ghost', href: '#/times' }, '← ', t('Times tables')),
    h('h1', null, '🟩 ', t('My times map')),
    h('p', null, t('Each square is one fact. 3 × 4 and 4 × 3 count as the same fact. You know {n} facts well.', { n: known })),
    h('div', { class: 'card stack' }, heatGrid(range(12), range(12), (a, b) => {
      const lv = d.levels[factKey(a, b)];
      return lv === undefined ? ['', '', t('Not tried yet')] : L[lv];
    }), legend()));
}

const cellFromCounts = (c) => {
  if (!c) return ['', '', t('Not tried yet')];
  const n = c.r + c.w, acc = c.r / n, L = LEVELS();
  const lv = acc < 0.6 ? L['-1'] : acc >= 0.9 && n >= 3 ? L[3] : acc >= 0.75 ? L[2] : L[1];
  return [lv[0], lv[1], `${lv[2]} (${t('{r} right, {w} wrong', { r: c.r, w: c.w })})`];
};
function trickiest(cells, n = 6) {
  return Object.entries(cells).map(([k, c]) => ({ k, c, n: c.r + c.w, acc: c.r / (c.r + c.w) })).filter((x) => x.n >= 3 && x.acc < 0.75)
    .sort((a, b) => a.acc - b.acc || b.n - a.n).slice(0, n);
}

// ---- Teacher: class tab ----------------------------------------------------------------
export async function timesTab(body, classId) {
  const { sets } = await get(`/api/times?classId=${classId}`);
  body.append(h('div', { class: 'row between wrap' },
    h('a', { class: 'btn ghost', href: `#/times-class/${classId}` }, '🟩 ', t('Class times map')),
    h('a', { class: 'btn primary', href: `#/times-edit/new?class=${classId}` }, '＋ ', t('Set times tables'))));
  if (!sets.length) body.append(h('div', { class: 'empty' }, '✖️ ', t('No times tables set yet. Pupils can still practise any table.')));
  body.append(sets.map((s) => h('div', { class: 'card row between wrap' },
    h('div', null, h('strong', null, s.title),
      h('div', { class: 'small' }, t('Tables: {list}', { list: tablesText(s) }), ' · ', t('up to × {n}', { n: s.maxFactor })),
      h('div', { class: 'small muted' }, [setLabel(s), t('{n} pupils played', { n: s.players })].filter(Boolean).join(' · '))),
    h('div', { class: 'row' },
      h('a', { class: 'btn ghost small', href: `#/times-results/${s.id}?class=${classId}` }, t('Results')),
      h('a', { class: 'btn ghost small', href: `#/times-edit/${s.id}?class=${classId}` }, t('Edit')),
      h('button', { class: 'btn ghost small', type: 'button', 'aria-label': t('Delete'), onclick: async () => {
        if (await confirmBox(t('Delete these times tables? Pupils keep their practice results until the end of the year.'), { danger: true, ok: t('Delete') })) { await api('DELETE', `/api/times/${s.id}`); go(`/class/${classId}/times?t=${Date.now()}`); }
      } }, '🗑')))));
}

export async function timesEdit(main, { id }) {
  const classId = query().class;
  const isNew = id === 'new';
  const [cls, existing] = await Promise.all([get(`/api/classes/${classId}`), isNew ? null : get(`/api/times/${id}`).then((r) => r.set)]);
  if (!isNew) main.append(tryAsPupil(classId, `/times/${id}`));
  const thisWeek = weekStart();
  let tables = existing?.tables || [];
  const title = h('input', { required: true, maxlength: 120, value: existing?.title || '' });
  const autoTitle = () => { if (!title.dataset.edited) title.value = tables.length ? t('{list} times tables', { list: tables.join(', ') }) : ''; };
  title.addEventListener('input', () => { title.dataset.edited = '1'; });
  if (existing) title.dataset.edited = '1';
  const chips = h('div', { class: 'tt-chips' });
  const drawChips = () => chips.replaceChildren(...range(12).map((n) => h('button', {
    class: 'tt-chip' + (tables.includes(n) ? ' on' : ''), type: 'button', 'aria-pressed': String(tables.includes(n)),
    onclick: () => { tables = tables.includes(n) ? tables.filter((x) => x !== n) : [...tables, n].sort((a, b) => a - b); drawChips(); autoTitle(); },
  }, '×', n)));
  const division = h('input', { type: 'checkbox', checked: !!existing?.division });
  const maxF = h('select', null, [10, 12].map((n) => h('option', { value: n, selected: (existing?.maxFactor || 10) === n }, t('up to × {n}', { n }))));
  const weekOf = h('input', { type: 'date', value: existing ? existing.weekOf || '' : thisWeek });
  const dueDate = h('input', { type: 'date', value: existing ? existing.dueDate || '' : addDaysIso(thisWeek, 11) });
  const everyone = h('input', { type: 'checkbox', checked: !existing?.pupilIds?.length });
  const pickBox = h('div', { class: 'row wrap' + (existing?.pupilIds?.length ? '' : ' hidden') }, cls.pupils.map((p) => h('label', { class: 'chip' }, h('input', { type: 'checkbox', value: p.id, checked: existing?.pupilIds?.includes(p.id) }), ' ', p.avatar, ' ', p.name)));
  everyone.addEventListener('change', () => pickBox.classList.toggle('hidden', everyone.checked));
  const save = h('button', { class: 'btn primary big', type: 'button' }, isNew ? t('Set times tables') : t('Save'));
  save.addEventListener('click', busy(save, async () => {
    if (!tables.length) { toast(t('Please choose at least one table.'), 'error'); return; }
    if (!title.value.trim()) autoTitle();
    const body = { classId: Number(classId), title: title.value, tables, division: division.checked, maxFactor: Number(maxF.value), weekOf: weekOf.value || null, dueDate: dueDate.value || null,
      pupilIds: everyone.checked ? [] : [...pickBox.querySelectorAll('input:checked')].map((x) => Number(x.value)) };
    if (isNew) await post('/api/times', body); else await api('PUT', `/api/times/${id}`, body);
    toast(t('Times tables saved.'));
    go(`/class/${classId}/times`);
  }));
  drawChips();
  main.append(h('a', { class: 'btn ghost', href: `#/class/${classId}/times` }, '← ', cls.class.name),
    h('h1', null, '✖️ ', isNew ? t('Set times tables') : t('Edit times tables')),
    h('div', { class: 'card stack' },
      h('div', { class: 'field' }, h('label', null, t('Tables to practise')), chips),
      h('label', { class: 'check' }, division, ' ', t('Include division facts (for example 56 ÷ 7)')),
      field(t('Biggest number to multiply by'), maxF),
      field(t('Title'), title),
      h('div', { class: 'grid two' }, field(t('Week of'), weekOf), field(t('Practise until'), dueDate, t('Pupils see these tables until this day. They can always practise any table on their own.')))),
    h('div', { class: 'card stack' }, h('div', { class: 'field' }, h('label', { class: 'check' }, everyone, ' ', t('Whole class')), pickBox)),
    h('p', { class: 'small muted' }, t('There are no class leaderboards. Each pupil races their own best, so nobody is shown as last.')),
    save);
}

export async function timesResults(main, { id }) {
  const classId = query().class;
  const d = await get(`/api/times/${id}/results`);
  main.append(tryAsPupil(classId, `/times/${id}`));
  const s = d.set;
  const tricky = trickiest(d.cells);
  main.append(h('a', { class: 'btn ghost', href: `#/class/${classId}/times` }, '← ', t('Times tables')),
    h('h1', null, '✖️ ', s.title), h('p', { class: 'muted' }, t('Tables: {list}', { list: tablesText(s) }), ' · ', setLabel(s)),
    h('div', { class: 'card stack' }, h('h2', null, t('Class times map')),
      h('p', { class: 'small muted' }, t('All answers from this class for these tables. Hover or tap a square for the numbers.')),
      heatGrid(s.tables, range(s.maxFactor), (a, b) => cellFromCounts(d.cells[factKey(a, b)])), legend(),
      tricky.length ? h('p', null, h('strong', null, t('Trickiest facts:')), ' ', tricky.map((x) => x.k.replace('x', ' × ')).join(', ')) : null),
    h('div', { class: 'card stack' }, h('h2', null, t('Pupils')),
      h('div', { class: 'table-wrap' }, h('table', { class: 'table' },
        h('thead', null, h('tr', null, [t('Pupil'), t('Games played'), t('Questions'), t('Right'), t('Best speed'), t('Still tricky'), t('Last played')].map((x) => h('th', null, x)))),
        h('tbody', null, d.pupils.map((p) => h('tr', null,
          h('td', null, p.avatar, ' ', p.name), h('td', null, p.games), h('td', null, p.questions),
          h('td', null, p.accuracy === null ? '–' : p.accuracy + ' %'), h('td', null, p.bestRate ? `${p.bestRate} / ${t('min')}` : '–'),
          h('td', null, Object.entries(p.levels).filter(([, v]) => v === -1).map(([k]) => k.replace('x', '×')).join(', ') || '–'),
          h('td', null, p.last ? fmtDate(p.last) : '–'))))))));
}

export async function timesClass(main, { classId }) {
  const [cls, d] = await Promise.all([get(`/api/classes/${classId}`), get(`/api/times/class/${classId}`)]);
  const tricky = trickiest(d.cells, 8);
  main.append(h('a', { class: 'btn ghost', href: `#/class/${classId}/times` }, '← ', cls.class.name),
    h('h1', null, '🟩 ', t('Class times map')),
    h('p', { class: 'muted' }, t('All times tables practice in the last 30 days, including pupils practising on their own.')),
    h('div', { class: 'card stack' }, heatGrid(range(12), range(12), (a, b) => cellFromCounts(d.cells[factKey(a, b)])), legend(),
      tricky.length ? h('p', null, h('strong', null, t('Trickiest facts:')), ' ', tricky.map((x) => x.k.replace('x', ' × ')).join(', ')) : null),
    h('div', { class: 'card stack' }, h('h2', null, t('Pupils')),
      h('div', { class: 'table-wrap' }, h('table', { class: 'table' },
        h('thead', null, h('tr', null, [t('Pupil'), t('Rank'), t('Best speed'), t('Games (30 days)'), t('Right'), t('Last played')].map((x) => h('th', null, x)))),
        h('tbody', null, d.pupils.map((p) => h('tr', null,
          h('td', null, p.avatar, ' ', p.name), h('td', null, rankBadge(p.rank)), h('td', null, p.bestRate ? `${p.bestRate} / ${t('min')}` : '–'),
          h('td', null, p.games), h('td', null, p.accuracy === null ? '–' : p.accuracy + ' %'), h('td', null, p.last ? fmtDate(p.last) : '–'))))))));
}

// ---- Parents -----------------------------------------------------------------------------
export async function parentTimes(childId) {
  const d = await get(`/api/times?pupilId=${childId}`).catch(() => null);
  if (!d || (!d.sets.length && !d.child.games)) return null;
  return h('details', { class: 'card', open: true }, h('summary', null, '✖️ ', t('Times tables')),
    h('div', { class: 'stack small-gap' },
      d.child.games ? h('p', null, rankBadge(d.child.rank), d.child.bestRate ? ' · ' + t('Best: {n} right answers in a minute', { n: d.child.bestRate }) : '', ' · ', t('{n} games played', { n: d.child.games })) : null,
      d.sets.map((s) => h('div', null, h('strong', null, s.title), h('div', { class: 'small muted' }, t('Tables: {list}', { list: tablesText(s) }), setLabel(s) ? ' · ' + setLabel(s) : ''))),
      h('p', { class: 'small muted' }, t('A quick game at home: ask three facts from these tables, mixed up, and see how fast the answers come.'))));
}
