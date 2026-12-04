// Video meetings (1.14.0): a parent meeting as a video call in the browser, straight between the teacher's and the
// family's devices (WebRTC). The school's server only passes on the short set-up messages and never sees or stores
// the picture or sound. Nothing is recorded. The call opens 5 minutes before the booked time and ends at the booked
// end time. See server/routes/meetings.js.
// SPDX-License-Identifier: EUPL-1.2
import { h, t, get, post, go, toast } from '../core.js';
import { notesEditor } from './calendar.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const two = (n) => String(n).padStart(2, '0');
const hm = (iso) => { const d = new Date(iso); return `${two(d.getHours())}:${two(d.getMinutes())}`; };

let active = null; // the call on screen, so leaving the page always hangs up

export async function meetPage(main, { id }) {
  active?.stop(true);
  let info;
  try { info = await get(`/api/meetings/slots/${id}/call`); } catch { toast(t('This video call is not available.'), 'error'); return go('/calendar'); }
  const skew = Date.parse(info.now) - Date.now();
  const now = () => Date.now() + skew;
  const opens = Date.parse(info.opensUtc), ends = Date.parse(info.endsUtc);
  const host = info.role === 'host';
  const mySid = Math.random().toString(36).slice(2, 10);

  const status = h('p', { class: 'meet-status', role: 'status', 'aria-live': 'polite' });
  const clock = h('span', { class: 'pill meet-clock' });
  const remote = h('video', { class: 'meet-remote', autoplay: true, playsinline: true, 'aria-label': t('Video of {name}', { name: info.other }) });
  const local = h('video', { class: 'meet-local', autoplay: true, playsinline: true, muted: true, 'aria-label': t('Your camera') });
  local.muted = true;
  const stage = h('div', { class: 'meet-stage hidden' }, remote, local);
  const micBtn = h('button', { class: 'btn ghost', type: 'button', 'aria-pressed': 'false' }, '🎙 ', t('Mute'));
  const camBtn = h('button', { class: 'btn ghost', type: 'button', 'aria-pressed': 'false' }, '📷 ', t('Camera off'));
  const leaveBtn = h('button', { class: 'btn danger', type: 'button' }, '📞 ', t('Leave'));
  const controls = h('div', { class: 'row wrap meet-controls hidden' }, micBtn, camBtn, leaveBtn);
  const joinVideo = h('button', { class: 'btn primary', type: 'button' }, '📹 ', t('Join with camera'));
  const joinAudio = h('button', { class: 'btn ghost', type: 'button' }, '🎙 ', t('Join with sound only'));
  const lobby = h('div', { class: 'card stack meet-lobby' },
    h('p', null, host ? t('When you join, the family sees and hears you as soon as they join too.') : t('When you join, the teacher sees and hears you as soon as they join too.')),
    h('p', { class: 'small muted' }, t('The call goes straight between your device and theirs. It is not recorded, and the school’s server never sees or stores the picture or sound.')),
    h('div', { class: 'row wrap' }, joinVideo, joinAudio));

  main.append(
    h('div', { class: 'row between wrap' },
      h('div', null, h('p', { class: 'eyebrow' }, '📹 ', t('Video meeting')), h('h1', null, info.other), h('p', null, info.pupil ? `${info.pupil} · ` : '', `${hm(info.startUtc)}–${hm(info.endsUtc)}`, info.lang ? ' · ' + info.lang.toUpperCase() : '')),
      clock),
    host && info.note ? h('p', { class: 'notice' }, '💬 ', info.note) : null,
    status, lobby, stage, controls,
    // 1.15.0: the teacher's notes, beside the call (the call itself is never recorded)
    host ? h('details', { class: 'card stack small-gap', open: true }, h('summary', null, h('strong', null, '📝 ', t('Notes'))), notesEditor(id)) : null);

  let stream = null, pc = null, stopped = false, since = 0, peerSid = null, offeredAt = 0, connected = false, helloTimer = null;
  const pendingIce = [];
  const send = (kind, data) => post(`/api/meetings/slots/${id}/signal`, { kind, data }).catch(() => {});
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
    local.srcObject = stream;
    local.classList.toggle('hidden', !stream.getVideoTracks().length);
    stage.classList.remove('hidden'); controls.classList.remove('hidden');
    camBtn.disabled = !stream.getVideoTracks().length;
    micBtn.disabled = !stream.getAudioTracks().length;
    say(host ? t('Waiting for the family to join…') : t('Waiting for the teacher to join…'));
    poll();
    send('hello', { sid: mySid });
    // The family says hello every few seconds until connected, in case the teacher joins later.
    helloTimer = setInterval(() => { if (!connected && !stopped) send('hello', { sid: mySid }); }, 5000);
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
  leaveBtn.addEventListener('click', () => { send('bye', { sid: mySid }); stop(); go('/calendar'); });

  // ---- The connection ----------------------------------------------------------------------------------
  function newPc() {
    pc?.close();
    connected = false;
    pendingIce.length = 0;
    const p = new RTCPeerConnection({ iceServers: info.iceServers || [] });
    const remoteStream = new MediaStream();
    remote.srcObject = remoteStream;
    p.ontrack = (e) => { remoteStream.addTrack(e.track); remote.play?.().catch(() => {}); };
    p.onicecandidate = (e) => { if (e.candidate && peerSid) send('ice', { sid: mySid, to: peerSid, c: e.candidate.toJSON() }); };
    p.onconnectionstatechange = () => {
      if (p !== pc) return;
      if (p.connectionState === 'connected') { connected = true; say('✓ ' + t('Connected')); }
      if (p.connectionState === 'failed') { connected = false; say(t('The connection was lost. Trying again…')); if (host) offerTo(peerSid); }
      if (p.connectionState === 'disconnected') say(t('The connection is weak…'));
    };
    pc = p;
    return p;
  }
  function addMedia(p) {
    for (const kind of ['audio', 'video']) {
      const tr = stream?.getTracks().find((x) => x.kind === kind);
      p.addTransceiver(tr || kind, { direction: tr ? 'sendrecv' : 'recvonly', streams: tr ? [stream] : [] });
    }
  }
  async function offerTo(sid) {
    if (!sid || stopped) return;
    peerSid = sid; offeredAt = Date.now();
    const p = newPc();
    addMedia(p);
    const offer = await p.createOffer();
    await p.setLocalDescription(offer);
    send('offer', { sid: mySid, to: sid, sdp: p.localDescription.toJSON() });
    say(t('Connecting…'));
  }
  async function handle(m) {
    const d = m.data || {};
    if (m.kind === 'end') return finish(t('The meeting has ended.'));
    if (m.kind === 'bye') { if (d.sid === peerSid) { pc?.close(); pc = null; connected = false; peerSid = null; say(host ? t('The family has left. They can join again until the end of the meeting.') : t('The teacher has left the call.')); } return; }
    if (m.kind === 'hello') {
      if (host && (d.sid !== peerSid || (!connected && Date.now() - offeredAt > 8000))) await offerTo(d.sid);
      if (!host && !connected) send('hello', { sid: mySid }); // the teacher has arrived: say hello back
      return;
    }
    if (d.to !== mySid) return; // from an older visit to this page
    if (m.kind === 'offer' && !host) {
      peerSid = d.sid;
      const p = newPc();
      await p.setRemoteDescription(d.sdp);
      for (const tr of p.getTransceivers()) {
        const track = stream?.getTracks().find((x) => x.kind === tr.receiver.track.kind);
        if (track) { await tr.sender.replaceTrack(track); tr.direction = 'sendrecv'; tr.sender.setStreams?.(stream); }
      }
      await p.setLocalDescription(await p.createAnswer());
      send('answer', { sid: mySid, to: d.sid, sdp: p.localDescription.toJSON() });
      for (const c of pendingIce.splice(0)) await p.addIceCandidate(c).catch(() => {});
      say(t('Connecting…'));
    } else if (m.kind === 'answer' && host && pc && d.sid === peerSid) {
      await pc.setRemoteDescription(d.sdp).catch(() => {});
      for (const c of pendingIce.splice(0)) await pc.addIceCandidate(c).catch(() => {});
    } else if (m.kind === 'ice' && d.sid === peerSid) {
      if (pc?.remoteDescription) await pc.addIceCandidate(d.c).catch(() => {}); else pendingIce.push(d.c);
    }
  }
  async function poll() {
    while (!stopped) {
      try {
        const r = await get(`/api/meetings/slots/${id}/signal?since=${since}`);
        for (const m of r.msgs) { since = Math.max(since, m.n); await handle(m).catch(() => {}); }
      } catch (e) {
        if (e.status === 404) return finish(t('This video call is not available.'));
        await sleep(2000);
      }
    }
  }

  function finish(text) {
    if (stopped) return;
    stop();
    main.replaceChildren(h('div', { class: 'card stack' }, h('h1', null, '👋 ', text),
      host ? h('p', null, t('Write your notes now, while you remember – and send the family a short summary if you wish.')) : null,
      host ? notesEditor(id) : null,
      h('a', { class: 'btn primary', href: '#/calendar' }, t('Back to the calendar'))));
  }
  function stop(silent) {
    if (stopped) return;
    stopped = true;
    if (silent && stream) send('bye', { sid: mySid });
    clearInterval(tick); clearInterval(helloTimer);
    pc?.close(); pc = null;
    stream?.getTracks().forEach((tr) => tr.stop());
    window.removeEventListener('hashchange', onLeave);
  }
  const onLeave = () => { if (!location.hash.startsWith(`#/meet/${id}`)) stop(true); };
  window.addEventListener('hashchange', onLeave);
  window.addEventListener('pagehide', () => stop(true), { once: true });
  active = { stop };
}
