// Video meetings (1.14.0): a parent meeting as a video call in the browser, straight between the devices (WebRTC).
// The school's server only passes on the short set-up messages and never sees or stores the picture or sound.
// Nothing is recorded. The call opens 5 minutes before the booked time and ends at the booked end time.
// 1.16.0: a small group call – the teacher, the child's parents (each on their own device) and up to two colleagues
// the teacher invites, at most 4 people. Each pair of devices connects directly (of two people, the one with the
// smaller session id makes the offer). After the call the teacher sees their notes and the next meeting.
// See server/routes/meetings.js.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { h, t, get, post, api, go, toast, state, errorText } from '../core.js';
import { notesEditor } from './calendar.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const two = (n) => String(n).padStart(2, '0');
const hm = (iso) => { const d = new Date(iso); return `${two(d.getHours())}:${two(d.getMinutes())}`; };
const AUTO_NEXT = 'nestbox.meet.autoNext';
const autoNext = { get: () => { try { return localStorage.getItem(AUTO_NEXT) === '1'; } catch { return false; } }, set: (v) => { try { localStorage.setItem(AUTO_NEXT, v ? '1' : '0'); } catch {} } };

let active = null; // the call on screen, so leaving the page always hangs up

export async function meetPage(main, { id }) {
  active?.stop(true);
  let info;
  try { info = await get(`/api/meetings/slots/${id}/call`); } catch { toast(t('This video call is not available.'), 'error'); return go('/calendar'); }
  const skew = Date.parse(info.now) - Date.now();
  const now = () => Date.now() + skew;
  const opens = Date.parse(info.opensUtc), ends = Date.parse(info.endsUtc);
  const host = info.role === 'host';
  const mySid = Array.from(crypto.getRandomValues(new Uint8Array(10)), (b) => 'abcdefghijklmnopqrstuvwxyz0123456789'[b % 36]).join('');

  const status = h('p', { class: 'meet-status', role: 'status', 'aria-live': 'polite' });
  const clock = h('span', { class: 'pill meet-clock' });
  const grid = h('div', { class: 'meet-grid n0' });
  const waiting = h('div', { class: 'meet-wait' }, host ? t('Waiting for the family to join…') : t('Waiting for the others to join…'));
  const local = h('video', { class: 'meet-local', autoplay: true, playsinline: true, muted: true, 'aria-label': t('Your camera') });
  local.muted = true;
  const stage = h('div', { class: 'meet-stage hidden' }, waiting, grid, local);
  const micBtn = h('button', { class: 'btn ghost', type: 'button', 'aria-pressed': 'false' }, '🎙 ', t('Mute'));
  const camBtn = h('button', { class: 'btn ghost', type: 'button', 'aria-pressed': 'false' }, '📷 ', t('Camera off'));
  const leaveBtn = h('button', { class: 'btn danger', type: 'button' }, '📞 ', t('Leave'));
  const controls = h('div', { class: 'row wrap meet-controls hidden' }, micBtn, camBtn, leaveBtn);
  const joinVideo = h('button', { class: 'btn primary', type: 'button' }, '📹 ', t('Join with camera'));
  const joinAudio = h('button', { class: 'btn ghost', type: 'button' }, '🎙 ', t('Join with sound only'));
  const lobby = h('div', { class: 'card stack meet-lobby' },
    h('p', null, host ? t('When you join, the family sees and hears you as soon as they join too.') : t('When you join, the teacher sees and hears you as soon as they join too.')),
    h('p', { class: 'small muted' }, t('Up to {n} people can take part: the teacher, the child’s parents (each on their own device) and colleagues the teacher invites.', { n: info.maxPeople || 4 })),
    h('p', { class: 'small muted' }, t('The call goes straight between your device and theirs. It is not recorded, and the school’s server never sees or stores the picture or sound.')),
    h('div', { class: 'row wrap' }, joinVideo, joinAudio));

  main.append(
    h('div', { class: 'row between wrap' },
      h('div', null, h('p', { class: 'eyebrow' }, '📹 ', t('Video meeting')), h('h1', null, info.other), h('p', null, info.pupil ? `${info.pupil} · ` : '', `${hm(info.startUtc)}–${hm(info.endsUtc)}`, info.lang ? ' · ' + info.lang.toUpperCase() : '')),
      clock),
    host && info.note ? h('p', { class: 'notice' }, '💬 ', info.note) : null,
    status, lobby, stage, controls,
    host ? invitePart() : null,
    // 1.15.0: the teacher's notes, beside the call (the call itself is never recorded)
    host ? h('details', { class: 'card stack small-gap', open: true }, h('summary', null, h('strong', null, '📝 ', t('Notes'))), notesEditor(id)) : null);

  let stream = null, stopped = false, since = 0, helloTimer = null, warned = false;
  const peers = new Map(); // sid -> { sid, name, role, pc, video, tile, ice: [], connected, offeredAt }
  const send = (kind, data = {}) => post(`/api/meetings/slots/${id}/signal`, { kind, sid: mySid, data }).catch((e) => { if (e.code === 'call_full') full(); });
  const say = (text) => { status.textContent = text; };

  // ---- Clock: waiting, time left, the end ------------------------------------------------------------------
  const tick = setInterval(() => {
    const n = now();
    if (n < opens) {
      clock.textContent = t('Opens at {time}', { time: hm(info.opensUtc) });
      joinVideo.disabled = joinAudio.disabled = true;
      say(t('The call opens 5 minutes before your meeting, at {time}. You can keep this page open.', { time: hm(info.opensUtc) }));
    } else if (n < ends) {
      joinVideo.disabled = joinAudio.disabled = false;
      const left = Math.max(0, Math.round((ends - n) / 1000));
      clock.textContent = t('{time} left', { time: `${Math.floor(left / 60)}:${two(left % 60)}` });
      clock.classList.toggle('warn', left <= 120);
      if (left <= 120 && !warned && stream) { warned = true; toast(t('2 minutes left. The call ends at {time}.', { time: hm(info.endsUtc) })); }
      if (!stream && !status.textContent.startsWith('✓')) say(t('You can join now.'));
    } else {
      finish(t('The meeting time has ended. Thank you!'));
    }
  }, 1000);

  // ---- Media ---------------------------------------------------------------------------------------------
  async function join(withVideo) {
    lobby.classList.add('hidden');
    say(t('Starting your camera and microphone…'));
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true }, video: withVideo ? { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' } : false });
    } catch {
      try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); toast(t('The camera could not be started, so you joined with sound only.')); } catch { stream = new MediaStream(); toast(t('The microphone could not be started. Check the permissions for this site.'), 'error'); }
    }
    if (stopped) { stream.getTracks().forEach((tr) => tr.stop()); return; }
    local.srcObject = stream;
    local.classList.toggle('hidden', !stream.getVideoTracks().length);
    stage.classList.remove('hidden'); controls.classList.remove('hidden');
    camBtn.disabled = !stream.getVideoTracks().length;
    micBtn.disabled = !stream.getAudioTracks().length;
    updateStatus();
    try { since = (await get(`/api/meetings/slots/${id}/signal?since=-1&sid=${mySid}`)).n; } catch {}
    poll();
    send('hello');
    // Say hello again every few seconds while someone is missing (people join at different times).
    helloTimer = setInterval(() => { if (!stopped && (!peers.size || [...peers.values()].some((p) => !p.connected))) send('hello'); }, 6000);
  }
  joinVideo.addEventListener('click', () => join(true));
  joinAudio.addEventListener('click', () => join(false));
  micBtn.addEventListener('click', () => {
    const on = micBtn.getAttribute('aria-pressed') !== 'true';
    stream?.getAudioTracks().forEach((tr) => { tr.enabled = !on; });
    micBtn.setAttribute('aria-pressed', String(on)); micBtn.replaceChildren(on ? '🔇 ' : '🎙 ', on ? t('Unmute') : t('Mute'));
  });
  camBtn.addEventListener('click', () => {
    const off = camBtn.getAttribute('aria-pressed') !== 'true';
    stream?.getVideoTracks().forEach((tr) => { tr.enabled = !off; });
    camBtn.setAttribute('aria-pressed', String(off)); camBtn.replaceChildren('📷 ', off ? t('Camera on') : t('Camera off'));
  });
  leaveBtn.addEventListener('click', () => {
    send('bye');
    if (host) finish(t('You have left the call.')); else { stop(); go('/calendar'); }
  });

  // ---- The people in the call ------------------------------------------------------------------------------
  function layout() {
    grid.className = 'meet-grid n' + Math.min(peers.size, 3);
    waiting.classList.toggle('hidden', peers.size > 0);
  }
  function updateStatus() {
    const on = [...peers.values()].filter((p) => p.connected).map((p) => p.name);
    if (on.length) say('✓ ' + t('Connected with {names}', { names: on.join(', ') }));
    else if (peers.size) say(t('Connecting…'));
    else say(host ? t('Waiting for the family to join…') : t('Waiting for the others to join…'));
  }
  function peerFor(d) {
    let p = peers.get(d.sid);
    if (!p) {
      const video = h('video', { autoplay: true, playsinline: true, 'aria-label': t('Video of {name}', { name: d.name }) });
      const tile = h('div', { class: 'meet-tile' }, video, h('span', { class: 'meet-name' }, d.name));
      p = { sid: d.sid, name: d.name, role: d.role, video, tile, pc: null, ice: [], connected: false, offeredAt: 0 };
      peers.set(d.sid, p); grid.append(tile); layout();
    }
    return p;
  }
  function dropPeer(d) {
    const p = peers.get(d.sid);
    if (!p) return;
    p.pc?.close(); p.tile.remove(); peers.delete(d.sid); layout();
    updateStatus();
    toast(t('{name} has left the call.', { name: p.name }));
  }
  function newPc(p) {
    p.pc?.close();
    p.connected = false; p.ice.length = 0;
    const pc = new RTCPeerConnection({ iceServers: info.iceServers || [], iceTransportPolicy: info.iceTransportPolicy === 'relay' ? 'relay' : 'all' });
    const ms = new MediaStream();
    p.video.srcObject = ms;
    pc.ontrack = (e) => { ms.addTrack(e.track); p.video.play?.().catch(() => {}); };
    pc.onicecandidate = (e) => { if (e.candidate) send('ice', { to: p.sid, c: e.candidate.toJSON() }); };
    pc.onconnectionstatechange = () => {
      if (pc !== p.pc) return;
      if (pc.connectionState === 'connected') { p.connected = true; updateStatus(); }
      if (pc.connectionState === 'failed') {
        p.connected = false; say(t('The connection was lost. Trying again…'));
        if (mySid < p.sid) offerTo(p); else send('hello', { to: p.sid, reply: true });
      }
      if (pc.connectionState === 'disconnected') say(t('The connection is weak…'));
    };
    p.pc = pc;
    return pc;
  }
  function addMedia(pc) {
    for (const kind of ['audio', 'video']) {
      const tr = stream?.getTracks().find((x) => x.kind === kind);
      pc.addTransceiver(tr || kind, { direction: tr ? 'sendrecv' : 'recvonly', streams: tr ? [stream] : [] });
    }
  }
  async function offerTo(p) {
    if (stopped) return;
    p.offeredAt = Date.now();
    const pc = newPc(p);
    addMedia(pc);
    await pc.setLocalDescription(await pc.createOffer());
    send('offer', { to: p.sid, sdp: pc.localDescription.toJSON() });
    updateStatus();
  }
  async function handle(m) {
    const d = m.data || {};
    if (m.kind === 'end') return finish(t('The meeting has ended.'));
    if (m.kind === 'bye') return dropPeer(d);
    if (!d.sid || d.sid === mySid) return;
    if (m.kind === 'hello') {
      const p = peerFor(d);
      if (p.connected) return;
      if (mySid < d.sid) { if (Date.now() - p.offeredAt > 8000) await offerTo(p); } else if (!d.reply) send('hello', { to: d.sid, reply: true });
      return;
    }
    const p = m.kind === 'offer' ? peerFor(d) : peers.get(d.sid);
    if (!p) return;
    if (m.kind === 'offer') {
      const pc = newPc(p);
      await pc.setRemoteDescription(d.sdp);
      for (const tr of pc.getTransceivers()) {
        const track = stream?.getTracks().find((x) => x.kind === tr.receiver.track.kind);
        if (track) { await tr.sender.replaceTrack(track); tr.direction = 'sendrecv'; tr.sender.setStreams?.(stream); }
      }
      await pc.setLocalDescription(await pc.createAnswer());
      send('answer', { to: d.sid, sdp: pc.localDescription.toJSON() });
      for (const c of p.ice.splice(0)) await pc.addIceCandidate(c).catch(() => {});
      updateStatus();
    } else if (m.kind === 'answer' && p.pc) {
      await p.pc.setRemoteDescription(d.sdp).catch(() => {});
      for (const c of p.ice.splice(0)) await p.pc.addIceCandidate(c).catch(() => {});
    } else if (m.kind === 'ice' && d.c) {
      if (p.pc?.remoteDescription) await p.pc.addIceCandidate(d.c).catch(() => {}); else p.ice.push(d.c);
    }
  }
  async function poll() {
    while (!stopped) {
      try {
        const r = await get(`/api/meetings/slots/${id}/signal?since=${since}&sid=${mySid}`);
        for (const m of r.msgs) { since = Math.max(since, m.n); await handle(m).catch(() => {}); }
      } catch (e) {
        if (e.status === 404) return finish(t('This video call is not available.'));
        await sleep(2000);
      }
    }
  }
  function full() {
    stop();
    stage.classList.add('hidden'); controls.classList.add('hidden');
    say(t('This call already has {n} people. Please try again later.', { n: info.maxPeople || 4 }));
  }

  // ---- The teacher: invite colleagues (1.16.0) --------------------------------------------------------------
  function invitePart() {
    let guests = info.guests || [];
    const list = h('div', { class: 'row wrap' });
    const sel = h('select', { 'aria-label': t('Colleague') }, h('option', { value: '' }, t('Choose…')));
    const add = h('button', { class: 'btn ghost small', type: 'button' }, '＋ ', t('Invite'));
    const save = async (ids) => {
      try { guests = (await api('PUT', `/api/meetings/slots/${id}/guests`, { staffIds: ids })).guests; draw(); }
      catch (err) { toast(err.code === 'too_many' ? t('You can invite at most {n} colleagues.', { n: (info.maxPeople || 4) - 2 }) : errorText(err), 'error'); }
    };
    const draw = () => {
      list.replaceChildren(...(guests.length ? guests.map((g) => h('span', { class: 'tag' }, g.name, ' ', h('button', { class: 'icon-btn', type: 'button', 'aria-label': t('Remove {name}', { name: g.name }), onclick: () => save(guests.filter((x) => x.id !== g.id).map((x) => x.id)) }, '✕'))) : [h('span', { class: 'small muted' }, t('Nobody invited.'))]));
      add.disabled = guests.length >= (info.maxPeople || 4) - 2;
    };
    add.addEventListener('click', () => { const v = Number(sel.value); if (v && !guests.some((g) => g.id === v)) save([...guests.map((g) => g.id), v]); });
    get('/api/meetings/colleagues').then((r) => sel.append(...r.staff.map((x) => h('option', { value: x.id }, x.name)))).catch(() => {});
    draw();
    return h('details', { class: 'card stack small-gap no-print' }, h('summary', null, h('strong', null, '👥 ', t('Invite a colleague'))),
      h('p', { class: 'small muted' }, t('For example the head teacher, a support teacher or a colleague who interprets. They are told and can join from their calendar.')),
      list, h('div', { class: 'row wrap' }, sel, add));
  }

  // ---- The end: notes and the next meeting (teacher) -----------------------------------------------------------
  function finish(text) {
    if (stopped) return;
    stop();
    const notes = host ? notesEditor(id) : null;
    const nextBox = h('div', { class: 'stack small-gap' });
    main.replaceChildren(h('div', { class: 'card stack' }, h('h1', null, '👋 ', text),
      host ? h('p', null, t('Write your notes now, while you remember – and send the family a short summary if you wish.')) : null,
      notes, nextBox,
      h('div', { class: 'row wrap' },
        now() < ends ? h('button', { class: 'btn ghost', type: 'button', onclick: () => go(`/meet/${id}?t=${Date.now()}`) }, '↩ ', t('Join again')) : null,
        h('a', { class: 'btn ghost', href: '#/calendar' }, t('Back to the calendar')))));
    if (host) nextMeeting(nextBox, notes);
  }
  async function nextMeeting(box, notes) {
    let m;
    try { m = await get('/api/meetings'); } catch { return; }
    const me = state.me?.user?.id;
    const next = m.slots.filter((s) => s.staffId === me && !s.free && s.start > info.start && s.start.slice(0, 10) === info.start.slice(0, 10)).sort((a, b) => (a.start < b.start ? -1 : 1))[0];
    if (!next) { box.append(h('p', { class: 'muted' }, '✓ ', t('No more meetings today.'))); return; }
    const who = `${next.pupil || ''}${next.bookedBy ? ` (${next.bookedBy})` : ''}`;
    const video = !!next.call;
    const counter = h('p', { class: 'small', role: 'status', 'aria-live': 'polite' });
    const goNext = async () => { if (notes.dirty()) { try { await notes.save(); } catch { return; } } go(`/meet/${next.id}`); };
    const auto = h('input', { type: 'checkbox', checked: autoNext.get() ? true : null });
    let countdown = null;
    const card = h('div', { class: 'notice' }, h('div', { class: 'stack small-gap' },
      h('strong', null, '⏭ ', t('Next: {time} – {name}', { time: next.start.slice(11, 16), name: who })),
      h('span', { class: 'small' }, video ? '📹 ' + t('Video call') : '🏫 ' + t('In person') + (next.place ? ' · 📍 ' + next.place : '')),
      video ? h('div', { class: 'row wrap' }, h('button', { class: 'btn primary', type: 'button', onclick: goNext }, '📹 ', t('Save notes and go to the next call')),
        h('label', { class: 'check' }, auto, ' ', t('Go to the next call by itself'))) : null,
      counter));
    box.append(card);
    if (!video) return;
    auto.addEventListener('change', () => { autoNext.set(auto.checked); if (!auto.checked) { clearInterval(countdown); countdown = null; counter.textContent = ''; } else arm(); });
    // When the next call is open, count down 15 seconds (notes are saved first); "Stay here" stops it.
    const arm = () => {
      if (countdown || !auto.checked) return;
      let n = 15;
      countdown = setInterval(() => {
        if (!box.isConnected) { clearInterval(countdown); return; }
        if (Date.now() < Date.parse(next.call.opensUtc)) { counter.textContent = t('The next call opens at {time}.', { time: hm(next.call.opensUtc) }); return; }
        n -= 1;
        counter.replaceChildren(t('Opening the next call in {n} seconds…', { n: Math.max(0, n) }), ' ',
          h('button', { class: 'btn ghost small', type: 'button', onclick: () => { clearInterval(countdown); countdown = null; auto.checked = false; counter.textContent = ''; } }, t('Stay here')));
        if (n <= 0) { clearInterval(countdown); goNext(); }
      }, 1000);
    };
    arm();
  }
  function stop(silent) {
    if (stopped) return;
    stopped = true;
    if (silent && stream) send('bye');
    clearInterval(tick); clearInterval(helloTimer);
    for (const p of peers.values()) p.pc?.close();
    peers.clear();
    stream?.getTracks().forEach((tr) => tr.stop());
    window.removeEventListener('hashchange', onLeave);
  }
  const onLeave = () => { if (!location.hash.startsWith(`#/meet/${id}`)) stop(true); };
  window.addEventListener('hashchange', onLeave);
  window.addEventListener('pagehide', () => stop(true), { once: true });
  active = { stop };
}
