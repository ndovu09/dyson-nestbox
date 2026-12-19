// Classroom toolkit (1.8.0): timer, noise meter, random name picker and group maker, for the
// board or a tablet. Everything happens in this browser: nothing is stored or sent, and the
// noise meter only measures loudness (it records nothing).
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { h, t, get, state, toast, query, featureOn } from '../core.js';

const TOOLS = () => [['timer', '⏱', t('Timer')], ['noise', '🔊', t('Noise meter')], ['picker', '🎯', t('Name picker')], ['groups', '👥', t('Group maker')], ['maths', '🥝', t('Maths tools')], ['data', '📊', t('Data tools')]];
let cleanup = null;

export async function toolkitPage(main) {
  cleanup?.(); cleanup = null;
  const classes = state.me.classes || [];
  const classId = query().class || (classes[0] ? String(classes[0].id) : '');
  const tool = query().tool || 'timer';
  const pupils = classId ? (await get(`/api/classes/${classId}`).catch(() => ({ pupils: [] }))).pupils : [];
  const stage = h('div', { class: 'toolkit-stage' });
  const full = h('button', { class: 'btn ghost', type: 'button' }, '⛶ ', t('Full screen'));
  full.addEventListener('click', () => (document.fullscreenElement ? document.exitFullscreen() : stage.requestFullscreen?.().catch(() => {})));
  const pickClass = h('select', { 'aria-label': t('Class') }, classes.map((c) => h('option', { value: c.id, selected: String(c.id) === classId }, c.name)));
  pickClass.addEventListener('change', () => { location.hash = `#/toolkit?class=${pickClass.value}&tool=${tool}`; });
  main.append(
    h('div', { class: 'row between wrap' }, h('h1', null, '🧰 ', t('Classroom toolkit')), h('div', { class: 'row wrap' }, classes.length > 1 ? pickClass : null, full)),
    h('p', { class: 'small muted' }, t('For the board or a tablet. Nothing here is saved or sent; the noise meter only measures how loud it is and records nothing.')),
    h('nav', { class: 'tabs', 'aria-label': t('Tools') }, TOOLS().map(([k, icon, label]) => h('a', { class: 'tab' + (k === tool ? ' on' : ''), href: `#/toolkit?class=${classId}&tool=${k}`, 'aria-current': k === tool ? 'page' : null }, icon, ' ', label)),
      featureOn('qr') ? h('a', { class: 'tab', href: '#/qr' }, '🔳 ', t('QR codes')) : null), // 1.41.0: the QR code maker has its own page
    stage);
  const run = { timer: timerTool, noise: noiseTool, picker: pickerTool, groups: groupTool, maths: mathsTool, data: dataTool }[tool] || timerTool;
  cleanup = run(stage, pupils);
  // Stop the microphone and timers when leaving the page.
  const leave = () => { cleanup?.(); cleanup = null; window.removeEventListener('hashchange', leave); };
  window.addEventListener('hashchange', leave);
}

// ---- Timer ------------------------------------------------------------------------
function beep() {
  try {
    const ac = new (window.AudioContext || window.webkitAudioContext)();
    [0, 0.35, 0.7].forEach((at) => {
      const o = ac.createOscillator(), g = ac.createGain();
      o.frequency.value = 660; g.gain.setValueAtTime(0.0001, ac.currentTime + at);
      g.gain.exponentialRampToValueAtTime(0.3, ac.currentTime + at + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + at + 0.3);
      o.connect(g).connect(ac.destination); o.start(ac.currentTime + at); o.stop(ac.currentTime + at + 0.32);
    });
    setTimeout(() => ac.close(), 1500);
  } catch {}
}
function timerTool(stage) {
  let total = 5 * 60, left = total, endAt = 0, iv = null;
  const show = h('div', { class: 'tk-big', 'aria-live': 'off' });
  const bar = h('div', { class: 'tk-bar' }, h('div', { class: 'tk-bar-fill' }));
  const status = h('p', { class: 'center', role: 'status' });
  const fmt = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  const draw = () => {
    show.textContent = fmt(Math.max(0, Math.ceil(left)));
    bar.firstChild.style.width = (total ? Math.max(0, left / total) * 100 : 0) + '%';
    bar.classList.toggle('low', left <= Math.min(30, total / 5));
  };
  const stop = () => { clearInterval(iv); iv = null; startBtn.textContent = '▶ ' + t('Start'); };
  const tick = () => {
    left = (endAt - Date.now()) / 1000;
    if (left <= 0) { left = 0; stop(); draw(); stage.classList.add('tk-done'); status.textContent = '🔔 ' + t('Time is up!'); beep(); return; }
    draw();
  };
  const startBtn = h('button', { class: 'btn primary big', type: 'button' }, '▶ ', t('Start'));
  startBtn.addEventListener('click', () => {
    if (iv) { stop(); return; }
    if (left <= 0) left = total;
    stage.classList.remove('tk-done'); status.textContent = '';
    endAt = Date.now() + left * 1000; iv = setInterval(tick, 200); startBtn.textContent = '⏸ ' + t('Pause');
  });
  const set = (sec) => { stop(); total = left = sec; stage.classList.remove('tk-done'); status.textContent = ''; draw(); };
  const mins = h('input', { type: 'number', min: 0, max: 180, value: 5, class: 'narrow-input', 'aria-label': t('Minutes') });
  const secs = h('input', { type: 'number', min: 0, max: 59, value: 0, class: 'narrow-input', 'aria-label': t('Seconds') });
  const custom = () => set(Math.max(1, (Number(mins.value) || 0) * 60 + (Number(secs.value) || 0)));
  mins.addEventListener('change', custom); secs.addEventListener('change', custom);
  stage.append(h('div', { class: 'stack center tk-timer' }, show, bar,
    h('div', { class: 'row wrap center-row' }, [1, 2, 3, 5, 10, 15].map((m) => h('button', { class: 'chip', type: 'button', onclick: () => { mins.value = m; secs.value = 0; set(m * 60); } }, t('{n} min', { n: m })))),
    h('div', { class: 'row wrap center-row' }, mins, t('min'), secs, t('s')),
    h('div', { class: 'row wrap center-row' }, startBtn, h('button', { class: 'btn ghost big', type: 'button', onclick: () => set(total) }, '↺ ', t('Reset'))), status));
  draw();
  return () => clearInterval(iv);
}

// ---- Noise meter --------------------------------------------------------------------
function noiseTool(stage) {
  let stream = null, ac = null, raf = 0, limit = 60;
  const level = h('div', { class: 'tk-meter', role: 'meter', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-label': t('How loud it is') }, h('div', { class: 'tk-meter-fill' }), h('div', { class: 'tk-meter-line' }));
  const face = h('div', { class: 'tk-face', 'aria-hidden': 'true' }, '🤫');
  const label = h('p', { class: 'center big-text', role: 'status' }, t('Press start. The microphone measures how loud it is; nothing is recorded.'));
  const slider = h('input', { type: 'range', min: 20, max: 95, value: limit, 'aria-label': t('How loud is too loud') });
  slider.addEventListener('input', () => { limit = Number(slider.value); level.lastChild.style.left = limit + '%'; });
  level.lastChild.style.left = limit + '%';
  const stopMic = () => { cancelAnimationFrame(raf); stream?.getTracks().forEach((x) => x.stop()); ac?.close().catch(() => {}); stream = ac = null; btn.textContent = '🎙 ' + t('Start'); };
  const btn = h('button', { class: 'btn primary big', type: 'button' }, '🎙 ', t('Start'));
  let smooth = 0, loudSince = 0;
  btn.addEventListener('click', async () => {
    if (stream) { stopMic(); return; }
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); } catch { toast(t('Please allow the microphone to use the noise meter.'), 'error'); return; }
    ac = new (window.AudioContext || window.webkitAudioContext)();
    const an = ac.createAnalyser(); an.fftSize = 1024;
    ac.createMediaStreamSource(stream).connect(an);
    const buf = new Float32Array(an.fftSize);
    btn.textContent = '⏹ ' + t('Stop');
    const loop = () => {
      an.getFloatTimeDomainData(buf);
      let sum = 0; for (const v of buf) sum += v * v;
      const db = 20 * Math.log10(Math.sqrt(sum / buf.length) || 1e-8); // about -100 (silent) … 0 (very loud)
      const pct = Math.max(0, Math.min(100, (db + 70) * (100 / 60)));
      smooth = smooth * 0.85 + pct * 0.15;
      level.firstChild.style.width = smooth + '%';
      level.setAttribute('aria-valuenow', Math.round(smooth));
      const loud = smooth > limit, nearly = smooth > limit * 0.8;
      level.className = 'tk-meter ' + (loud ? 'red' : nearly ? 'amber' : 'green');
      if (loud) { loudSince ||= Date.now(); } else loudSince = 0;
      const tooLoud = loudSince && Date.now() - loudSince > 1500;
      face.textContent = tooLoud ? '🙉' : nearly ? '😐' : '🙂';
      label.textContent = tooLoud ? t('Too loud!') : nearly ? t('Getting loud…') : t('Lovely working voices.');
      raf = requestAnimationFrame(loop);
    };
    loop();
  });
  stage.append(h('div', { class: 'stack center tk-noise' }, face, level, label,
    h('label', { class: 'row wrap center-row' }, t('Quieter'), slider, t('Louder')), h('p', { class: 'small muted center' }, t('Move the line to set how loud is too loud.')), btn));
  return stopMic;
}

// ---- Names: present today, picked already ----------------------------------------------
function namesPanel(pupils) {
  const boxes = pupils.map((p) => h('label', { class: 'chip' }, h('input', { type: 'checkbox', checked: true, value: p.id }), ' ', p.avatar || '', ' ', p.firstName || p.name));
  return {
    el: pupils.length ? h('details', { class: 'card' }, h('summary', null, '✅ ', t('Who is here today'), ' ', h('span', { class: 'small muted' }, t('(untick anyone who is away)'))), h('div', { class: 'row wrap' }, boxes)) : h('p', { class: 'notice' }, t('Choose a class to use its first names, or type names below.')),
    present: () => pupils.filter((p, i) => boxes[i].querySelector('input').checked).map((p) => ({ name: p.firstName || p.name, avatar: p.avatar || '' })),
  };
}
function typedNames(area) {
  return area.value.split(/[\n,]/).map((x) => x.trim()).filter(Boolean).map((name) => ({ name, avatar: '' }));
}

function pickerTool(stage, pupils) {
  const panel = namesPanel(pupils);
  const extra = h('textarea', { rows: 2, placeholder: t('Or type names, one per line'), class: pupils.length ? 'hidden' : '' });
  const noRepeat = h('input', { type: 'checkbox', checked: true });
  const show = h('div', { class: 'tk-big tk-name', 'aria-live': 'polite' }, '❓');
  const picked = new Set();
  const doneList = h('p', { class: 'small muted center' });
  let anim = null;
  const pickBtn = h('button', { class: 'btn primary big', type: 'button' }, '🎯 ', t('Pick a name'));
  pickBtn.addEventListener('click', () => {
    const all = pupils.length ? panel.present() : typedNames(extra);
    let pool = noRepeat.checked ? all.filter((x) => !picked.has(x.name)) : all;
    if (!all.length) { toast(t('There are no names to pick from.'), 'error'); return; }
    if (!pool.length) { picked.clear(); pool = all; toast(t('Everyone has had a turn – starting again.')); }
    const winner = pool[crypto.getRandomValues(new Uint32Array(1))[0] % pool.length];
    let n = 0;
    clearInterval(anim);
    pickBtn.disabled = true;
    anim = setInterval(() => {
      const x = all[n++ % all.length];
      show.textContent = `${x.avatar} ${x.name}`.trim();
      if (n > 14) {
        clearInterval(anim); anim = null; pickBtn.disabled = false;
        show.textContent = `${winner.avatar} ${winner.name}`.trim();
        show.classList.remove('pop'); void show.offsetWidth; show.classList.add('pop');
        picked.add(winner.name);
        doneList.textContent = t('Picked so far: {names}', { names: [...picked].join(', ') });
      }
    }, 70);
  });
  stage.append(h('div', { class: 'stack center tk-picker' }, show, h('div', { class: 'row wrap center-row' }, pickBtn,
    h('button', { class: 'btn ghost', type: 'button', onclick: () => { picked.clear(); doneList.textContent = ''; show.textContent = '❓'; } }, '↺ ', t('Start again'))),
  h('label', { class: 'check center-row' }, noRepeat, ' ', t('Everyone gets a turn before anyone is picked again')), doneList), panel.el, extra);
  return () => clearInterval(anim);
}

function groupTool(stage, pupils) {
  const panel = namesPanel(pupils);
  const extra = h('textarea', { rows: 3, placeholder: t('Or type names, one per line'), class: pupils.length ? 'hidden' : '' });
  const mode = h('select', { 'aria-label': t('How to make groups') }, h('option', { value: 'size' }, t('Children in each group')), h('option', { value: 'count' }, t('Number of groups')));
  const n = h('input', { type: 'number', min: 1, max: 30, value: 4, class: 'narrow-input', 'aria-label': t('Number') });
  const out = h('div', { class: 'tk-groups' });
  const make = () => {
    const names = pupils.length ? panel.present() : typedNames(extra);
    if (!names.length) { toast(t('There are no names to put into groups.'), 'error'); return; }
    const arr = [...names];
    for (let i = arr.length - 1; i > 0; i--) { const j = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1); [arr[i], arr[j]] = [arr[j], arr[i]]; }
    const k = Math.max(1, Number(n.value) || 1);
    const groups = Math.max(1, Math.min(arr.length, mode.value === 'count' ? k : Math.round(arr.length / k)));
    const lists = Array.from({ length: groups }, () => []);
    arr.forEach((x, i) => lists[i % groups].push(x));
    out.replaceChildren(...lists.map((g, i) => h('div', { class: 'card tk-group' }, h('h3', null, t('Group {n}', { n: i + 1 })), h('ul', null, g.map((x) => h('li', null, `${x.avatar} ${x.name}`.trim()))))));
  };
  stage.append(h('div', { class: 'stack' }, h('div', { class: 'row wrap center-row' }, mode, n, h('button', { class: 'btn primary big', type: 'button', onclick: make }, '🔀 ', t('Make groups'))), out), panel.el, extra);
  return null;
}

// ---- Maths tools (1.13.0): Number Nest's manipulatives on the board ------------------------------
function mathsTool(stage) {
  stage.append(h('iframe', { class: 'toolkit-maths', src: `/apps/maths/index.html?lang=${encodeURIComponent(state.lang)}`, title: t('Maths tools'), allow: 'fullscreen' }));
  return null;
}

// 1.14.0: Dyson-Mills Data (charts, pictograms, branching databases) on the board. For teachers it keeps work in
// this browser only, as on its own website.
function dataTool(stage) {
  stage.append(h('iframe', { class: 'toolkit-maths', src: `/apps/data/index.html?lang=${encodeURIComponent(['en', 'fr', 'de', 'lb'].includes(state.lang) ? state.lang : 'en')}`, title: t('Data tools'), allow: 'fullscreen' }));
  return null;
}
