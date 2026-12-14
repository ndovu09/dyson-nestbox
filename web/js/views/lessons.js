// Home learning: live lessons (1.29.0). See server/routes/live.js for the whole picture.
//
// THE STAR: every pupil's browser connects only to the host's (the teacher running the lesson).
//  - The host receives each pupil's camera (small) and microphone, and shows all pupils in a grid.
//  - The host sends each pupil ONE picture – whoever presents: the host's camera or screen, or the picture of the
//    pupil the host chose (passed on from that pupil's connection) – and ONE sound: a mix made in the host's browser
//    (Web Audio) of the host's microphone and everyone the host lets speak, leaving out the pupil's own voice.
//  - So pupils never see each other's homes, only the presenter; and what anyone hears or sees is decided by the
//    host's browser. The server only relays the set-up messages and the lesson's state (who presents, who may speak).
// Nothing is recorded, anywhere.
//
// DEBUGGING (open the browser's console):
//  - Run localStorage.nestboxDebug = 'live' in the console to print every message and state change.
//  - chrome://webrtc-internals (Chrome) or about:webrtc (Firefox) shows each connection, its bit rate and why it failed.
//  - "Connecting…" that never ends: the STUN/TURN server is not reachable from that home – see deploy/setup-turn.sh.
//  - No sound from a pupil who may speak: their browser may have muted the microphone (their 🎤 button), or Chrome
//    has not started the host's audio yet – the host must have clicked on the page (the join button does that).
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { h, t, get, post, go, toast, errorText, confirmBox, fmtDate, fmtTime, busy, featureOn, modal, debugLog } from '../core.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const newSid = () => Array.from(crypto.getRandomValues(new Uint8Array(10)), (b) => 'abcdefghijklmnopqrstuvwxyz0123456789'[b % 36]).join('');
const dbg = (...a) => debugLog('live', ...a);
const two = (n) => String(n).padStart(2, '0');
const hm = (iso) => { const d = new Date(iso); return `${two(d.getHours())}:${two(d.getMinutes())}`; };
const localNow = (addMin = 0) => { const d = new Date(Date.now() + addMin * 60000); return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}T${two(d.getHours())}:${two(d.getMinutes())}`; };
const initials = (name) => String(name || '?').split(/\s+/).map((w) => w[0] || '').join('').slice(0, 2).toUpperCase();
const setBitrate = async (sender, bps) => {
  if (!sender) return;
  try {
    const p = sender.getParameters();
    if (!p.encodings || !p.encodings.length) p.encodings = [{}];
    p.encodings[0].maxBitrate = Math.round(bps);
    await sender.setParameters(p);
  } catch { /* not supported by this browser: it chooses itself */ }
};

let active = null; // the lesson on screen, so leaving the page always leaves the lesson

// ---- The class's live lessons: start one now, plan one, join, end, see who joined (staff) ----------------------
export async function classLessons(main, { id }) {
  const d = await get(`/api/live/class/${id}`);
  const list = h('div', { class: 'stack' });
  main.append(
    h('a', { class: 'back', href: `#/class/${id}` }, '← ', d.className),
    h('h1', null, '📡 ', t('Live lessons')),
    h('p', { class: 'muted' }, t('Teach your class online – for example on a snow day or during a lockdown. You see all your pupils; your pupils see whoever is presenting: you, or a pupil you choose. You decide who speaks and who presents. Nothing is recorded.')),
    d.network ? null : h('p', { class: 'notice warn' }, '⚠️ ', t('Live lessons need a TURN relay server, so pupils’ home internet addresses stay hidden. Ask your admin to set one up (the same one as for video meetings).')),
    d.network ? startCard(id) : null,
    list);
  const draw = (lessons) => {
    list.replaceChildren(
      lessons.length ? null : h('p', { class: 'muted' }, t('No live lessons yet.')),
      ...lessons.map((l) => lessonCard(id, l)));
  };
  draw(d.lessons);
}

function startCard(classId) {
  const title = h('input', { type: 'text', maxlength: 120, required: true, placeholder: t('For example: Maths – fractions'), 'aria-label': t('Title') });
  const minutes = h('select', { 'aria-label': t('Length') }, [20, 30, 45, 60, 90].map((m) => h('option', { value: m, selected: m === 45 }, t('{n} minutes', { n: m }))));
  const tell = h('input', { type: 'checkbox', checked: true });
  const when = h('input', { type: 'datetime-local', value: localNow(60), min: localNow(), 'aria-label': t('Date and time') });
  const go1 = h('button', { class: 'btn primary', type: 'button' }, '📡 ', t('Start now'));
  const plan = h('button', { class: 'btn ghost', type: 'button' }, '📅 ', t('Plan for later'));
  const create = (now) => async () => {
    if (!title.value.trim()) { title.focus(); return toast(t('Please give the lesson a title.'), 'error'); }
    try {
      const r = await post(`/api/live/class/${classId}`, { title: title.value, minutes: Number(minutes.value), now, startsAt: now ? undefined : when.value, tellFamilies: tell.checked });
      if (now) go(`/lesson/${r.lesson.id}`); else { toast(t('Planned. Families can see it on the day.')); go(`/live-lessons/${classId}`); }
    } catch (e) { toast(errorText(e), 'error'); }
  };
  go1.addEventListener('click', busy(go1, create(true)));
  plan.addEventListener('click', busy(plan, create(false)));
  return h('div', { class: 'card stack' },
    h('h2', null, t('New live lesson')),
    h('label', { class: 'field' }, h('span', null, t('Title')), title),
    h('div', { class: 'row wrap' }, h('label', { class: 'field' }, h('span', null, t('Length')), minutes), h('label', { class: 'field' }, h('span', null, t('When (to plan it)')), when)),
    h('label', { class: 'row' }, tell, ' ', t('Tell the families (by email or notification), so they can get their child ready')),
    h('div', { class: 'row wrap' }, go1, plan),
    h('p', { class: 'small muted' }, t('Pupils join from their own Dyson-Nestbox at home, with their home sign-in card. For the best picture, use a computer on a good connection: you send the lesson to every pupil.')));
}

function lessonCard(classId, l) {
  const when = l.startsAt ? `${fmtDate(l.startsAt)} ${l.startsAt.slice(11)}` : l.startedAt ? `${fmtDate(l.startedAt)} ${fmtTime(l.startedAt)}` : '';
  const state1 = { live: '🔴 ' + t('Live now'), planned: '📅 ' + t('Planned'), ended: '✓ ' + t('Ended'), cancelled: '✕ ' + t('Cancelled') }[l.status];
  const act = (label, fn, cls = 'btn small ghost') => { const b = h('button', { class: cls, type: 'button' }, label); b.addEventListener('click', busy(b, fn)); return b; };
  const buttons = [];
  if (l.status === 'live') {
    buttons.push(h('a', { class: 'btn small primary', href: `#/lesson/${l.id}` }, l.mine ? t('Go to the lesson') : t('Join as a helper')));
    if (!l.mine) buttons.push(act(t('Take over the lesson'), async () => { await post(`/api/live/${l.id}/take-over`); go(`/lesson/${l.id}`); }));
    buttons.push(act(t('End the lesson'), async () => { if (await confirmBox(t('End this lesson for everyone?'), { danger: true, ok: t('End') })) { await post(`/api/live/${l.id}/end`); go(`/live-lessons/${classId}`); } }));
  }
  if (l.status === 'planned') {
    buttons.push(act('📡 ' + t('Start'), async () => { try { await post(`/api/live/${l.id}/start`); go(`/lesson/${l.id}`); } catch (e) { toast(errorText(e), 'error'); } }, 'btn small primary'));
    buttons.push(act(t('Cancel'), async () => { if (await confirmBox(t('Cancel this planned lesson?'), { danger: true, ok: t('Cancel the lesson') })) { await post(`/api/live/${l.id}/end`); go(`/live-lessons/${classId}`); } }));
  }
  if (l.status === 'ended' || l.status === 'live') buttons.push(act('📋 ' + t('Who joined'), () => registerDialog(l)));
  return h('div', { class: 'card row between wrap' },
    h('div', null, h('strong', null, l.title), h('div', { class: 'small muted' }, state1, ' · ', when, ' · ', t('{n} minutes', { n: l.minutes }), l.teacher ? ' · ' + l.teacher : '', l.status !== 'planned' ? ' · ' + t('{n} pupils joined', { n: l.joined || 0 }) : '')),
    h('div', { class: 'row wrap' }, buttons));
}

async function registerDialog(l) {
  const d = await get(`/api/live/${l.id}/register`);
  const here = d.pupils.filter((p) => p.joined);
  modal(t('Who joined'), h('div', { class: 'stack small-gap' },
    h('p', null, t('{n} of {m} pupils joined.', { n: here.length, m: d.pupils.length })),
    h('table', { class: 'table' }, h('thead', null, h('tr', null, h('th', null, t('Pupil')), h('th', null, t('Joined')), h('th', null, t('Last seen')))),
      h('tbody', null, d.pupils.map((p) => h('tr', { class: p.joined ? '' : 'muted' }, h('td', null, p.name), h('td', null, p.joined ? fmtTime(p.joined) : '—'), h('td', null, p.lastSeen ? fmtTime(p.lastSeen) : '—'))))),
    h('p', { class: 'small muted' }, t('Kept for 90 days after the lesson, then deleted.'))));
}

// ---- For pupils' home page and families' feed -----------------------------------------------------------------
/** Lessons running now or planned today for this pupil or parent (empty when the school has switched them off). */
export async function myLessons() {
  if (!featureOn('live')) return [];
  try { return (await get('/api/live/mine')).lessons; } catch { return []; }
}
/** The big tile on a pupil's home page. */
export function pupilTile(lessons) {
  const l = lessons.find((x) => x.live) || lessons[0];
  if (!l) return null;
  return h('a', { class: 'tile tile-live' + (l.live ? ' on' : ''), href: l.live ? `#/lesson/${l.id}` : '#/' },
    h('span', { class: 'tile-icon', 'aria-hidden': 'true' }, l.live ? '🔴' : '📡'),
    h('span', { class: 'tile-label' }, l.live ? t('Live lesson now – join!') : t('Live lesson at {time}', { time: l.startsAt.slice(11) })),
    h('span', { class: 'small' }, l.title));
}
/** A notice on a family's feed. */
export function familyNotice(lessons) {
  if (!lessons.length) return null;
  return h('div', { class: 'notice live-notice stack small-gap' }, lessons.map((l) => h('p', null,
    l.live ? '🔴 ' : '📡 ',
    l.live ? t('Live lesson for {class} now: {title}.', { class: l.className, title: l.title }) : t('Live lesson for {class} today at {time}: {title}.', { class: l.className, title: l.title, time: l.startsAt.slice(11) }),
    ' ', t('Your child joins from their own Dyson-Nestbox, with their home sign-in card. Nothing is recorded.'))));
}

// ---- The lesson -----------------------------------------------------------------------------------------------
export async function lessonPage(main, { id }) {
  active?.stop();
  let info;
  try { info = await get(`/api/live/${id}`); } catch (e) { toast(errorText(e), 'error'); return go('/'); }
  if (info.status !== 'live') {
    main.append(h('h1', null, '📡 ', info.title), h('p', { class: 'notice' }, info.status === 'planned' ? t('This lesson has not started yet. It starts at {time}.', { time: (info.startsAt || '').slice(11) }) : t('This lesson has ended.')),
      h('a', { class: 'btn', href: '#/' }, t('Back')));
    return;
  }
  const lesson = info.role === 'host' ? new HostLesson(main, id, info) : new GuestLesson(main, id, info);
  active = lesson;
  lesson.lobby();
}

/** What host and guests share: the set-up messages, the long poll, the lesson's state. */
class Lesson {
  constructor(main, id, info) {
    Object.assign(this, { main, id, info, sid: newSid(), since: 0, stopped: false, stream: null, st: { speakers: [], hands: [], presenter: null, locked: false } });
    this.status = h('p', { class: 'meet-status', role: 'status', 'aria-live': 'polite' });
    this.onHash = () => { if (!location.hash.startsWith(`#/lesson/${id}`)) this.stop(); };
    window.addEventListener('hashchange', this.onHash);
  }
  say(text) { this.status.textContent = text; }
  send(kind, data = {}) {
    return post(`/api/live/${this.id}/signal`, { kind, sid: this.sid, data }).catch((e) => this.refused(e));
  }
  refused(e) {
    if (['live_removed', 'live_locked', 'live_full', 'live_not_running'].includes(e.code)) this.finish(errorText(e));
  }
  async getMedia(video, { width, height, fps }) {
    try {
      return await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: video ? { width: { ideal: width }, height: { ideal: height }, frameRate: { ideal: fps, max: fps }, facingMode: 'user' } : false });
    } catch {
      try { const s = await navigator.mediaDevices.getUserMedia({ audio: true }); if (video) toast(t('The camera could not be started, so you joined with sound only.')); return s; } catch { toast(t('The microphone could not be started. Check the permissions for this site.'), 'error'); return new MediaStream(); }
    }
  }
  async startPolling() {
    try { this.since = (await get(`/api/live/${this.id}/signal?since=-1&sid=${this.sid}`)).n; } catch { /* the poll below retries */ }
    (async () => {
      while (!this.stopped) {
        try {
          const r = await get(`/api/live/${this.id}/signal?since=${this.since}&sid=${this.sid}`);
          for (const m of r.msgs) {
            this.since = Math.max(this.since, m.n);
            dbg('←', m.kind, m.from || '', m.data?.cmd || '');
            if (m.kind === 'end') return this.finish(t('The lesson has ended. Thank you!'));
            if (m.kind === 'state') { this.st = m.data; this.onState(); continue; }
            await this.handle(m).catch((e) => dbg('handle failed', e));
          }
        } catch (e) {
          if (e.status === 404) return this.finish(t('This lesson is not available.'));
          await sleep(2000);
        }
      }
    })();
  }
  newPc(role) {
    return new RTCPeerConnection({ iceServers: this.info.iceServers || [], iceTransportPolicy: this.info.iceTransportPolicy === 'relay' ? 'relay' : 'all' });
  }
  finish(text) {
    if (this.stopped) return;
    this.stop();
    this.main.replaceChildren(h('h1', null, '📡 ', this.info.title), h('p', { class: 'notice' }, text), h('a', { class: 'btn primary', href: this.info.role === 'pupil' ? '#/' : `#/live-lessons/${this.info.classId}` }, t('Back')));
  }
  stop() {
    if (this.stopped) return;
    this.stopped = true;
    if (active === this) active = null;
    clearInterval(this.helloTimer); clearInterval(this.tick);
    window.removeEventListener('hashchange', this.onHash);
    post(`/api/live/${this.id}/signal`, { kind: 'bye', sid: this.sid }).catch(() => {});
    this.close?.();
    this.stream?.getTracks().forEach((tr) => tr.stop());
  }
}

// ---- The host: sees every pupil, decides everything ---------------------------------------------------------------
class HostLesson extends Lesson {
  lobby() {
    const withCam = h('button', { class: 'btn primary', type: 'button' }, '📹 ', t('Start with camera'));
    const noCam = h('button', { class: 'btn ghost', type: 'button' }, '🎙 ', t('Start with sound only'));
    this.lobbyCard = h('div', { class: 'card stack' },
      h('p', null, t('When you start, pupils who have joined see and hear you. You see every pupil who has their camera on.')),
      h('p', { class: 'small muted' }, t('Each pupil connects to your computer, which sends the lesson to all of them: use a computer on a good connection, and close other programs. The picture goes straight between the devices, is not recorded, and the school’s server never sees or stores it.')),
      h('div', { class: 'row wrap' }, withCam, noCam));
    withCam.addEventListener('click', () => this.join(true));
    noCam.addEventListener('click', () => this.join(false));
    this.main.append(h('p', { class: 'eyebrow' }, '📡 ', t('Live lesson'), ' · ', this.info.className), h('h1', null, this.info.title), this.status, this.lobbyCard);
  }

  async join(video) {
    this.lobbyCard.remove();
    this.say(t('Starting your camera and microphone…'));
    this.stream = await this.getMedia(video, { width: 640, height: 360, fps: 20 });
    if (this.stopped) return this.stream.getTracks().forEach((tr) => tr.stop());
    this.cam = this.stream.getVideoTracks()[0] || null;
    this.screen = null;
    this.peers = new Map(); // sid -> { sid, name, role, pc, tile, video, audioEl, src (audio node), dest, vSender, aSender, inVideo, connected }
    // Sound: the host's microphone goes into every pupil's mix; pupils who may speak go into everyone else's mix.
    this.ac = new AudioContext();
    this.ac.resume?.();
    this.mic = this.stream.getAudioTracks()[0] ? this.ac.createMediaStreamSource(new MediaStream([this.stream.getAudioTracks()[0]])) : null;
    this.build();
    await this.startPolling();
    this.send('hello');
    this.helloTimer = setInterval(() => { if (!this.stopped) this.send('hello'); }, 15000);
    this.tick = setInterval(() => this.refreshRegister(), 30000);
    this.refreshRegister();
    this.say(t('You are live. Pupils appear here as they join.'));
  }

  build() {
    this.self = h('video', { class: 'live-self', autoplay: true, playsinline: true, muted: true, 'aria-label': t('Your camera') });
    this.self.muted = true;
    this.self.srcObject = this.stream;
    this.stage = h('div', { class: 'live-presenter' }, this.self, this.presenterLabel = h('span', { class: 'meet-name' }, t('You are presenting')));
    this.grid = h('div', { class: 'live-grid', role: 'list', 'aria-label': t('Pupils') });
    this.counts = h('span', { class: 'pill' });
    this.missing = h('details', { class: 'card small' }, h('summary', null, t('Not here yet')), this.missingList = h('p', { class: 'small' }));
    this.removedBox = h('div', { class: 'stack small-gap' });
    const b = (label, fn, cls = 'btn ghost') => { const x = h('button', { class: cls, type: 'button' }, label); x.addEventListener('click', () => fn(x)); return x; };
    this.micBtn = b('🎙 ' + t('Mute me'), (x) => { const tr = this.stream.getAudioTracks()[0]; if (!tr) return; tr.enabled = !tr.enabled; x.replaceChildren(tr.enabled ? '🎙 ' + t('Mute me') : '🔇 ' + t('Unmute me')); x.setAttribute('aria-pressed', String(!tr.enabled)); });
    this.camBtn = b('📷 ' + t('Camera off'), (x) => { if (!this.cam) return toast(t('You started with sound only.')); this.cam.enabled = !this.cam.enabled; x.replaceChildren('📷 ' + (this.cam.enabled ? t('Camera off') : t('Camera on'))); });
    this.shareBtn = b('🖥 ' + t('Share my screen'), () => this.toggleScreen());
    this.meBtn = b('🧑‍🏫 ' + t('I present'), () => this.control('present', ''));
    const muteAll = b('🔇 ' + t('Mute everyone'), () => this.control('mute_all'));
    const hands = b('✋ ' + t('Lower all hands'), () => this.control('lower_all'));
    this.lockBtn = b('🔓 ' + t('Close to new pupils'), () => this.control('lock', '', { on: !this.st.locked }));
    const end = b('⏹ ' + t('End the lesson'), async () => {
      if (!(await confirmBox(t('End this lesson for everyone?'), { danger: true, ok: t('End') }))) return;
      await post(`/api/live/${this.id}/end`).catch(() => {});
      this.finish(t('The lesson has ended. Thank you!'));
    }, 'btn danger');
    if (!navigator.mediaDevices?.getDisplayMedia) this.shareBtn.disabled = true;
    this.main.append(
      h('div', { class: 'row between wrap' }, this.status, this.counts),
      h('div', { class: 'live-host' }, this.stage, h('div', { class: 'stack small-gap' }, this.grid, this.missing, this.removedBox)),
      h('div', { class: 'row wrap meet-controls' }, this.micBtn, this.camBtn, this.shareBtn, this.meBtn, muteAll, hands, this.lockBtn, end),
      h('p', { class: 'small muted' }, t('Click a pupil to let them speak or present, to ask them to turn on their camera, or to take them out of the lesson. Pupils only see whoever is presenting, never each other.')));
    this.drawCounts();
  }

  /** What the pupils see when the host presents: the screen while it is shared, otherwise the camera. */
  get hostPicture() { return this.screen || this.cam; }

  async toggleScreen() {
    if (this.screen) { this.screen.stop(); this.screen = null; this.afterScreen(); return; }
    try {
      const s = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: { ideal: 8, max: 15 } }, audio: false });
      this.screen = s.getVideoTracks()[0];
      this.screen.contentHint = 'detail'; // sharp text rather than smooth movement
      this.screen.addEventListener('ended', () => { this.screen = null; this.afterScreen(); });
      this.afterScreen();
      if (this.st.presenter) this.control('present', ''); // sharing the screen means the host presents
    } catch { /* the teacher cancelled */ }
  }
  afterScreen() {
    this.shareBtn.replaceChildren('🖥 ' + (this.screen ? t('Stop sharing') : t('Share my screen')));
    this.routeVideo();
    if (!this.st.presenter) this.self.srcObject = new MediaStream([this.hostPicture, ...this.stream.getAudioTracks()].filter(Boolean));
  }

  control(action, sid = '', extra = {}) {
    return post(`/api/live/${this.id}/control`, { action, sid, ...extra }).catch((e) => toast(errorText(e), 'error'));
  }

  // -- Connections: the host offers to everyone who says hello --------------------------------------------------
  async handle(m) {
    const d = m.data || {};
    if (m.kind === 'roster') { this.roster = d; this.drawCounts(); this.drawRemoved(); for (const p of d.people) { const x = this.peers.get(p.sid); if (x) { x.hand = p.hand; x.name = p.name; this.drawTile(x); } } this.drawMissing(); return; }
    if (m.kind === 'cmd' && d.cmd === 'not_host') { toast(t('A colleague has taken over the lesson.')); this.stop(); return go(`/lesson/${this.id}`); }
    if (m.kind === 'bye') return this.dropPeer(d.sid);
    if (m.kind === 'hello') {
      const p = this.peerFor(d);
      if (!p.connected && Date.now() - (p.offeredAt || 0) > 8000) await this.offer(p);
      return;
    }
    const p = this.peers.get(d.sid);
    if (!p?.pc) return;
    if (m.kind === 'answer') {
      await p.pc.setRemoteDescription(d.sdp).catch(() => {});
      for (const c of p.ice.splice(0)) await p.pc.addIceCandidate(c).catch(() => {});
    } else if (m.kind === 'ice' && d.c) {
      if (p.pc.remoteDescription) await p.pc.addIceCandidate(d.c).catch(() => {}); else p.ice.push(d.c);
    }
  }
  peerFor(d) {
    let p = this.peers.get(d.sid);
    if (!p) {
      p = { sid: d.sid, name: d.name || '', role: d.role, ice: [], hand: false };
      p.video = h('video', { autoplay: true, playsinline: true, muted: true });
      p.video.muted = true;
      p.tile = h('button', { class: 'live-tile', type: 'button', role: 'listitem' });
      p.tile.addEventListener('click', () => this.pupilMenu(p));
      this.peers.set(d.sid, p);
      this.grid.append(p.tile);
      this.drawTile(p);
      this.drawCounts();
    }
    return p;
  }
  async offer(p) {
    p.offeredAt = Date.now();
    p.pc?.close();
    p.connected = false; p.ice.length = 0; p.inVideo = null; p.src = null;
    const pc = this.newPc();
    p.pc = pc;
    p.dest = this.ac.createMediaStreamDestination(); // this pupil's own mix
    this.mic?.connect(p.dest);
    p.vSender = pc.addTransceiver(this.pictureFor(p) || 'video', { direction: 'sendrecv' }).sender;
    p.aSender = pc.addTransceiver(p.dest.stream.getAudioTracks()[0], { direction: 'sendrecv' }).sender;
    pc.ontrack = (e) => {
      if (e.track.kind === 'video') { p.inVideo = e.track; p.video.srcObject = new MediaStream([e.track]); p.video.play?.().catch(() => {}); this.drawTile(p); this.routeVideo(); }
      if (e.track.kind === 'audio') {
        // Chrome only lets Web Audio read a remote track that is also attached to a (muted) media element.
        p.audioEl = new Audio(); p.audioEl.muted = true; p.audioEl.srcObject = new MediaStream([e.track]); p.audioEl.play?.().catch(() => {});
        p.src = this.ac.createMediaStreamSource(new MediaStream([e.track]));
        this.routeAudio();
      }
    };
    pc.onicecandidate = (e) => { if (e.candidate) this.send('ice', { to: p.sid, c: e.candidate.toJSON() }); };
    pc.onconnectionstatechange = () => {
      if (pc !== p.pc) return;
      dbg('pc', p.sid, pc.connectionState);
      p.connected = pc.connectionState === 'connected';
      if (p.connected) this.tuneBitrates();
      if (pc.connectionState === 'failed') { p.offeredAt = 0; this.offer(p); }
      this.drawTile(p); this.drawCounts();
    };
    await pc.setLocalDescription(await pc.createOffer());
    this.send('offer', { to: p.sid, sdp: pc.localDescription.toJSON() });
  }
  dropPeer(sid) {
    const p = this.peers.get(sid);
    if (!p) return;
    p.pc?.close(); p.tile.remove(); p.audioEl?.pause();
    try { p.src?.disconnect(); p.dest?.disconnect(); } catch { /* already gone */ }
    this.peers.delete(sid);
    this.drawCounts();
    this.drawMissing();
  }

  // -- Routing: who sees and hears what (all decided here, in the host's browser) --------------------------------
  /** The picture one pupil receives: the presenter's – or, for the presenter, the host's camera. */
  pictureFor(p) {
    const pr = this.st.presenter && this.peers.get(this.st.presenter.sid);
    if (!pr) return this.hostPicture;
    return p.sid === pr.sid ? this.cam : pr.inVideo || this.hostPicture;
  }
  routeVideo() {
    if (!this.peers) return;
    for (const p of this.peers.values()) p.vSender?.replaceTrack(this.pictureFor(p) || null).catch(() => {});
    const pr = this.st.presenter && this.peers.get(this.st.presenter.sid);
    // On the host's big screen: the presenter (a pupil) or the host's own picture.
    this.self.srcObject = new MediaStream([pr?.inVideo || this.hostPicture].filter(Boolean));
    this.presenterLabel.textContent = pr ? t('{name} is presenting', { name: pr.name }) : t('You are presenting');
    this.meBtn.disabled = !pr;
  }
  routeAudio() {
    if (!this.peers) return;
    const speakers = new Set(this.st.speakers || []);
    for (const p of this.peers.values()) { try { p.src?.disconnect(); } catch { /* not connected */ } }
    for (const s of this.peers.values()) {
      if (!s.src || !speakers.has(s.sid)) continue; // only those the host lets speak are heard at all
      s.src.connect(this.ac.destination); // the host hears them
      for (const p of this.peers.values()) if (p !== s && p.dest) s.src.connect(p.dest); // everyone else too, never themselves
    }
  }
  /** The host sends one picture to each pupil: share the upload between them (about 10 Mbit/s in all). */
  tuneBitrates() {
    const n = Math.max(1, [...this.peers.values()].filter((p) => p.connected).length);
    const each = Math.min(900000, Math.max(200000, 10e6 / n));
    for (const p of this.peers.values()) setBitrate(p.vSender, each);
    this.upload = (each * n) / 1e6;
    this.drawCounts();
  }
  onState() {
    this.routeVideo();
    this.routeAudio();
    this.lockBtn.replaceChildren(this.st.locked ? '🔒 ' + t('Open to new pupils') : '🔓 ' + t('Close to new pupils'));
    for (const p of this.peers.values()) this.drawTile(p);
  }

  // -- The grid of pupils ---------------------------------------------------------------------------------------
  drawTile(p) {
    const speaks = (this.st.speakers || []).includes(p.sid), presents = this.st.presenter?.sid === p.sid, hand = (this.st.hands || []).includes(p.sid);
    const hasVideo = p.inVideo && p.inVideo.readyState === 'live' && !p.inVideo.muted;
    p.tile.className = 'live-tile' + (hand ? ' hand' : '') + (presents ? ' presenting' : '') + (p.connected ? '' : ' waiting');
    p.tile.replaceChildren(
      hasVideo ? p.video : h('span', { class: 'live-initials', 'aria-hidden': 'true' }, initials(p.name)),
      h('span', { class: 'live-tile-name' }, hand ? '✋ ' : '', speaks ? '🎤 ' : '', presents ? '📺 ' : '', p.name || '…', p.role === 'staff' ? ` (${t('staff')})` : ''),
      p.connected ? null : h('span', { class: 'live-tile-state' }, t('Connecting…')));
    p.tile.setAttribute('aria-label', [p.name, hand ? t('hand up') : '', speaks ? t('may speak') : '', presents ? t('presenting') : ''].filter(Boolean).join(', '));
    if (p.inVideo && !p.watched) { p.watched = true; p.inVideo.addEventListener('mute', () => this.drawTile(p)); p.inVideo.addEventListener('unmute', () => this.drawTile(p)); }
  }
  pupilMenu(p) {
    const speaks = (this.st.speakers || []).includes(p.sid), presents = this.st.presenter?.sid === p.sid, hand = (this.st.hands || []).includes(p.sid);
    // eslint-disable-next-line no-use-before-define
    const item = (label, fn) => { const b = h('button', { class: 'btn ghost', type: 'button' }, label); b.addEventListener('click', async () => { close(); await fn(); }); return b; };
    const box = h('div', { class: 'stack small-gap' },
      item(speaks ? '🔇 ' + t('Stop them speaking') : '🎤 ' + t('Let them speak'), () => this.control('speak', p.sid, { on: !speaks })),
      item(presents ? '🧑‍🏫 ' + t('Stop them presenting') : '📺 ' + t('Let them present'), () => this.control('present', presents ? '' : p.sid)),
      hand ? item('✋ ' + t('Lower their hand'), () => this.control('lower_hand', p.sid)) : null,
      item('📷 ' + t('Ask them to turn on their camera'), () => this.control('ask_camera', p.sid)),
      item('🚫 ' + t('Turn their camera off'), () => this.control('camera_off', p.sid)),
      item('🚪 ' + t('Take them out of the lesson'), async () => { if (await confirmBox(t('Take {name} out of this lesson? They cannot come back unless you let them.', { name: p.name }), { danger: true, ok: t('Take out') })) this.control('remove', p.sid); }));
    const close = modal(p.name, box);
  }
  drawCounts() {
    if (!this.counts) return;
    const here = this.peers ? [...this.peers.values()].filter((p) => p.role === 'pupil').length : 0;
    const total = this.info.pupilsInClass || 0;
    this.counts.textContent = t('{n} of {m} pupils here', { n: here, m: total }) + (this.upload ? ' · ' + t('sending about {n} Mbit/s', { n: this.upload.toFixed(1) }) : '');
  }
  drawRemoved() {
    const removed = this.roster?.removed || [];
    this.removedBox.replaceChildren(...removed.map((uid) => {
      const b = h('button', { class: 'btn small ghost', type: 'button' }, t('Let back in'));
      b.addEventListener('click', () => this.control('let_back', '', { uid }));
      return h('p', { class: 'small row between' }, '🚪 ', t('A pupil was taken out of the lesson'), ' ', b);
    }));
  }
  /** The class list comes from the register every 30 seconds; who is missing is worked out again whenever someone joins or leaves. */
  async refreshRegister() {
    try { this.classList = (await get(`/api/live/${this.id}/register`)).pupils.map((p) => p.name); } catch { /* try again in 30 seconds */ }
    this.drawMissing();
  }
  drawMissing() {
    if (!this.classList || !this.missingList) return;
    const here = new Set([...this.peers.values()].map((p) => p.name));
    const missing = this.classList.filter((n) => !here.has(n));
    this.missingList.textContent = missing.length ? missing.join(', ') : t('Everyone is here.');
    this.missing.querySelector('summary').textContent = t('Not here yet ({n})', { n: missing.length });
  }
  close() {
    for (const p of this.peers?.values() || []) { p.pc?.close(); p.audioEl?.pause(); }
    this.screen?.stop();
    this.ac?.close?.().catch?.(() => {});
  }
}

// ---- Pupils (and helpers): see the presenter, put a hand up, speak when the host allows -------------------------------
class GuestLesson extends Lesson {
  lobby() {
    const pupil = this.info.role === 'pupil';
    const withCam = h('button', { class: 'btn primary big', type: 'button' }, '📹 ', t('Join with my camera'));
    const noCam = h('button', { class: 'btn ghost big', type: 'button' }, '🎙 ', t('Join without my camera'));
    this.lobbyCard = h('div', { class: 'card stack live-lobby' },
      h('p', { class: 'big' }, pupil ? t('Your teacher is ready. Choose how you want to join.') : t('You join as a helper: you see whoever is presenting, and the teacher sees you.')),
      h('ul', { class: 'stack small-gap' },
        h('li', null, '👀 ', t('Your teacher can see you if your camera is on. Your classmates only see whoever is presenting.')),
        h('li', null, '🔇 ', t('Your microphone is off until your teacher lets you speak. Put your hand up ✋ to ask.')),
        h('li', null, '🚫 ', t('Nothing is recorded. Please do not record or take photos of the lesson.'))),
      h('div', { class: 'row wrap' }, withCam, noCam));
    withCam.addEventListener('click', () => this.join(true));
    noCam.addEventListener('click', () => this.join(false));
    this.main.append(h('p', { class: 'eyebrow' }, '📡 ', t('Live lesson'), ' · ', this.info.className), h('h1', null, this.info.title), this.status, this.lobbyCard);
  }

  async join(video) {
    this.lobbyCard.remove();
    this.say(t('Starting your camera and microphone…'));
    this.stream = await this.getMedia(video, { width: 320, height: 240, fps: 15 });
    if (this.stopped) return this.stream.getTracks().forEach((tr) => tr.stop());
    this.mic = this.stream.getAudioTracks()[0] || null;
    if (this.mic) this.mic.enabled = false; // off until the teacher lets this pupil speak
    this.cam = this.stream.getVideoTracks()[0] || null;
    this.build();
    await this.startPolling();
    this.send('hello');
    // Say hello again while not connected (the teacher may join later, or reconnect).
    this.helloTimer = setInterval(() => { if (!this.stopped && !this.connected) this.send('hello'); }, 6000);
    this.say(t('Waiting for your teacher…'));
  }

  build() {
    this.big = h('video', { class: 'live-big', autoplay: true, playsinline: true, 'aria-label': t('The lesson') });
    this.sound = h('audio', { autoplay: true });
    this.self = h('video', { class: 'live-self-small', autoplay: true, playsinline: true, muted: true, 'aria-label': t('Your camera') });
    this.self.muted = true;
    this.self.srcObject = this.stream;
    this.self.classList.toggle('hidden', !this.cam);
    this.who = h('span', { class: 'meet-name' });
    this.banner = h('p', { class: 'notice hidden', role: 'status' });
    const b = (label, fn, cls = 'btn ghost big') => { const x = h('button', { class: cls, type: 'button' }, label); x.addEventListener('click', () => fn(x)); return x; };
    this.handBtn = b('✋ ' + t('Put my hand up'), () => this.hand(!this.handUp));
    this.talkBtn = b('🔇 ' + t('Microphone off'), () => this.talk(!this.mic?.enabled));
    this.talkBtn.disabled = true;
    this.camBtn = b(this.cam ? '📷 ' + t('Camera off') : '📷 ' + t('Camera on'), () => this.camera(!(this.cam && this.cam.enabled)));
    const leave = b('🚪 ' + t('Leave'), () => this.finish(this.info.role === 'pupil' ? t('You have left the lesson.') : t('You have left the call.')), 'btn danger big');
    this.main.append(
      this.banner,
      h('div', { class: 'live-stage' }, this.big, this.who, this.self, this.sound),
      h('div', { class: 'row wrap meet-controls' }, this.handBtn, this.talkBtn, this.camBtn, leave));
  }

  async handle(m) {
    const d = m.data || {};
    if (m.kind === 'cmd') return this.command(d.cmd);
    if (m.kind === 'hello' && d.role === 'host') { this.connected = false; return this.send('hello'); } // the teacher (re)joined
    if (m.kind === 'bye' && d.sid === this.hostSid) { this.connected = false; return this.say(t('Your teacher’s connection was lost. Waiting for them to come back…')); }
    if (m.kind === 'offer') {
      this.hostSid = d.sid;
      this.pc?.close();
      const pc = this.newPc();
      this.pc = pc; this.ice = [];
      const inStream = new MediaStream();
      this.big.srcObject = inStream; this.sound.srcObject = inStream;
      pc.ontrack = (e) => { inStream.addTrack(e.track); this.big.play?.().catch(() => {}); this.sound.play?.().catch(() => {}); };
      pc.onicecandidate = (e) => { if (e.candidate) this.send('ice', { to: d.sid, c: e.candidate.toJSON() }); };
      pc.onconnectionstatechange = () => {
        if (pc !== this.pc) return;
        dbg('pc', pc.connectionState);
        this.connected = pc.connectionState === 'connected';
        if (this.connected) { this.say('✓ ' + t('You are in the lesson.')); this.tune(); }
        if (pc.connectionState === 'failed') { this.say(t('The connection was lost. Trying again…')); this.send('hello'); }
      };
      await pc.setRemoteDescription(d.sdp);
      for (const tr of pc.getTransceivers()) {
        const track = tr.receiver.track.kind === 'video' ? this.cam : this.mic;
        if (track) await tr.sender.replaceTrack(track);
        tr.direction = 'sendrecv';
      }
      this.vSender = pc.getTransceivers().find((x) => x.receiver.track.kind === 'video')?.sender;
      await pc.setLocalDescription(await pc.createAnswer());
      this.send('answer', { to: d.sid, sdp: pc.localDescription.toJSON() });
      for (const c of this.ice.splice(0)) await pc.addIceCandidate(c).catch(() => {});
      return;
    }
    if (m.kind === 'ice' && d.c && this.pc) {
      if (this.pc.remoteDescription) await this.pc.addIceCandidate(d.c).catch(() => {}); else this.ice.push(d.c);
    }
  }
  onState() {
    const mine = (this.st.speakers || []).includes(this.sid);
    const presenting = this.st.presenter?.sid === this.sid;
    this.handUp = (this.st.hands || []).includes(this.sid);
    this.handBtn.replaceChildren('✋ ' + (this.handUp ? t('Put my hand down') : t('Put my hand up')));
    this.handBtn.classList.toggle('on', this.handUp);
    this.talkBtn.disabled = !mine || !this.mic;
    if (!mine && this.mic?.enabled) this.talk(false);
    this.who.textContent = presenting ? t('You are presenting now') : this.st.presenter ? this.st.presenter.name : t('Your teacher');
    this.banner.classList.toggle('hidden', !mine && !presenting);
    this.banner.textContent = presenting ? '📺 ' + t('You are presenting: everyone in the lesson can see your camera and hear you.') : mine ? '🎤 ' + t('Your teacher has let you speak. Press the microphone button to talk.') : '';
    if (presenting !== this.wasPresenting) { this.wasPresenting = presenting; this.tune(); if (presenting && this.mic) this.talk(true); }
  }
  /** A better picture while presenting (everyone sees it); a small one otherwise (only the teacher sees it). */
  tune() {
    const presenting = this.st.presenter?.sid === this.sid;
    this.cam?.applyConstraints(presenting ? { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 20 } } : { width: { ideal: 320 }, height: { ideal: 240 }, frameRate: { ideal: 15 } }).catch(() => {});
    setBitrate(this.vSender, presenting ? 700000 : 150000);
  }
  command(cmd) {
    if (cmd === 'mute') this.talk(false);
    if (cmd === 'camera_off') { this.camera(false); toast(t('Your teacher turned your camera off.')); }
    if (cmd === 'ask_camera') toast('📷 ' + t('Your teacher asks you to turn your camera on.'));
    if (cmd === 'removed') this.finish(t('Your teacher has taken you out of this lesson.'));
    if (cmd === 'not_host') { this.stop(); go(`/lesson/${this.id}`); }
  }
  talk(on) {
    if (!this.mic) return;
    if (on && !(this.st.speakers || []).includes(this.sid)) return;
    this.mic.enabled = on;
    this.talkBtn.replaceChildren(on ? '🎤 ' + t('Microphone on') : '🔇 ' + t('Microphone off'));
    this.talkBtn.classList.toggle('on', on);
  }
  async camera(on) {
    if (on && !this.cam) {
      // Joined without a camera: start it now and send it on the existing connection.
      try { const s = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 320 }, height: { ideal: 240 }, frameRate: { ideal: 15 } } }); this.cam = s.getVideoTracks()[0]; this.stream.addTrack(this.cam); await this.vSender?.replaceTrack(this.cam); this.tune(); } catch { return toast(t('The camera could not be started.'), 'error'); }
    }
    if (this.cam) this.cam.enabled = on;
    this.self.classList.toggle('hidden', !on);
    this.camBtn.replaceChildren('📷 ' + (on ? t('Camera off') : t('Camera on')));
  }
  hand(up) {
    this.handUp = up;
    post(`/api/live/${this.id}/hand`, { sid: this.sid, up }).catch(() => {});
  }
  close() { this.pc?.close(); }
}
