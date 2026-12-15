// Server status (1.29.0): how busy the server is and how much room it has left, for the admins' "Server status"
// page – especially useful during parents' evenings and live lessons, when many people use Dyson-Nestbox at once.
//
// WHAT IS MEASURED (every 10 seconds, kept as one point per minute for 24 hours):
//  - CPU: the whole server (from os.cpus()) and Dyson-Nestbox's own process (process.cpuUsage()), in % of all cores
//  - memory: used by the whole server, and by Dyson-Nestbox (resident set size)
//  - disk: free space where the data folder is (fs.statfs); every 15 minutes also the size of the database,
//    the stored files and the backups
//  - network: bytes in and out per second of the whole server (Linux /proc/net/dev; video through a TURN server on
//    the same machine shows here)
//  - Dyson-Nestbox itself: requests per minute, server errors (500), the slowest request, how late the event loop runs
//    (a high value means Dyson-Nestbox is overloaded and pages feel slow), people signed in (last 5 minutes), people in
//    live lessons and in video meetings
// No personal data: only numbers. The history is kept in memory and saved to DATA_DIR/monitor.json every 10 minutes,
// so a restart keeps the day's graph.
//
// ALERTS: checkAlerts() (called every minute by jobs.js) emails the admins – at most once every 6 hours for each
// problem – when the disk is nearly full, or the CPU or memory has been very high for 10 minutes.
//
// DEBUGGING: NESTBOX_DEBUG=monitor logs every sample. Values of null mean "not available on this system"
// (for example network figures outside Linux).
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import { monitorEventLoopDelay } from 'node:perf_hooks';
import { queue } from './notify.js';
import { techContacts } from './perms.js';
import { debug } from './debug.js';

const SAMPLE_MS = 10000;
const SLOW_LOG_MS = 1000; // 1.35.0: requests and pauses this long are written to the log (journalctl -u nestbox | grep -E 'slow|busy')
const KEEP_MINUTES = 24 * 60;
const SIZES_MS = 15 * 60000;
const ALERT_EVERY_MS = 6 * 3600000;

/** Thresholds for "warn" and "bad"; the page and the alerts use the same ones. */
export const LIMITS = {
  cpu: { warn: 70, bad: 90 }, // % of all cores, average over 10 minutes
  memory: { warn: 85, bad: 95 }, // % of the server's memory in use
  diskFree: { warn: 20, bad: 10 }, // % free (also "bad" under 2 GB)
  loopDelay: { warn: 200, bad: 1000 }, // ms (99th percentile): how late Dyson-Nestbox answers because it is busy
};

const round = (x, d = 1) => (x == null || !Number.isFinite(x) ? null : Math.round(x * 10 ** d) / 10 ** d);
const avg = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);
const max = (a) => (a.length ? Math.max(...a) : null);

/** Size of a folder in bytes, walked without following links; stops after 200 000 entries to stay quick. */
export function folderSize(dir) {
  let total = 0, n = 0;
  const walk = (d) => {
    let list;
    try { list = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
    for (const e of list) {
      if (++n > 200000) return;
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.isFile()) { try { total += fs.statSync(p).size; } catch { /* removed meanwhile */ } }
    }
  };
  walk(dir);
  return total;
}

/** Bytes received and sent by all network cards except loopback (Linux only; null elsewhere). */
function netBytes() {
  try {
    const lines = fs.readFileSync('/proc/net/dev', 'utf8').split('\n').slice(2);
    let rx = 0, tx = 0;
    for (const l of lines) {
      const [name, rest] = l.split(':');
      if (!rest || name.trim() === 'lo') continue;
      const f = rest.trim().split(/\s+/).map(Number);
      rx += f[0]; tx += f[8];
    }
    return { rx, tx };
  } catch { return null; }
}

const cpuTimes = () => os.cpus().reduce((a, c) => { const t = c.times; a.idle += t.idle; a.total += t.user + t.nice + t.sys + t.idle + t.irq; return a; }, { idle: 0, total: 0 });

export class Monitor {
  constructor(app) {
    this.app = app;
    this.file = path.join(app.cfg.dataDir, 'monitor.json');
    this.minutes = []; // [{ t, cpu, cpuMax, proc, mem, procMem, diskFree, rx, tx, req, err, slow, loop, people, live, calls }]
    this.current = []; // samples of the minute in progress
    this.now = null; // the latest sample
    this.sizes = null; // { database, files, backups, at }
    this.reqs = { n: 0, err: 0, slow: 0, slowRoute: '' };
    this.started = Date.now();
    this.loop = monitorEventLoopDelay({ resolution: 20 });
    this.loop.enable();
    this.lastCpu = cpuTimes();
    this.lastProc = process.cpuUsage();
    this.lastNet = netBytes();
    this.lastAt = Date.now();
    try {
      const saved = JSON.parse(fs.readFileSync(this.file, 'utf8'));
      if (Array.isArray(saved.minutes)) this.minutes = saved.minutes.filter((m) => m.t > Date.now() - KEEP_MINUTES * 60000);
    } catch { /* first start, or an unreadable file: start a new history */ }
  }

  start() {
    this.timer = setInterval(() => this.sample(), SAMPLE_MS);
    this.timer.unref();
    this.saver = setInterval(() => this.save(), 10 * 60000);
    this.saver.unref();
    setTimeout(() => this.measureSizes(), 20000).unref();
    this.sizer = setInterval(() => this.measureSizes(), SIZES_MS);
    this.sizer.unref();
    return this;
  }
  stop() { clearInterval(this.timer); clearInterval(this.saver); clearInterval(this.sizer); this.loop.disable(); this.save(); }

  /** Called by app.handle after each request (long polls of calls and lessons are left out of the timing).
   *  1.35.0: `route` is the method and route pattern ("GET /api/classes/:id"), never the address with its ids or
   *  tokens; a request slower than SLOW_LOG_MS is written to the log, so a red Response card can be traced. */
  request(status, ms, longPoll = false, route = '') {
    this.reqs.n++;
    if (status >= 500) this.reqs.err++;
    if (longPoll) return;
    if (ms > this.reqs.slow) { this.reqs.slow = ms; this.reqs.slowRoute = route; }
    if (ms >= SLOW_LOG_MS) console.warn(`${new Date().toISOString()} slow request: ${route || '?'} took ${ms} ms`);
  }

  sample() {
    const at = Date.now();
    const secs = Math.max(0.001, (at - this.lastAt) / 1000);
    const c = cpuTimes();
    const dt = c.total - this.lastCpu.total;
    const cpu = dt > 0 ? 100 * (1 - (c.idle - this.lastCpu.idle) / dt) : null;
    const p = process.cpuUsage();
    const proc = 100 * ((p.user - this.lastProc.user) + (p.system - this.lastProc.system)) / 1e6 / secs / os.cpus().length;
    const net = netBytes();
    const rx = net && this.lastNet ? (net.rx - this.lastNet.rx) / secs : null;
    const tx = net && this.lastNet ? (net.tx - this.lastNet.tx) / secs : null;
    let diskFree = null, diskTotal = null;
    try { const s = fs.statfsSync(this.app.cfg.dataDir); diskFree = s.bavail * s.bsize; diskTotal = s.blocks * s.bsize; } catch { /* statfs needs Node 18.15+ */ }
    const loop = this.loop.percentile(99) / 1e6;
    this.loop.reset();
    // 1.35.0: when Dyson-Nestbox could not answer for a second or more, say so in the log with the slowest request
    // of these 10 seconds (the work that blocked it is usually that request, or a job if there was none).
    if (loop >= SLOW_LOG_MS) {
      console.warn(`${new Date(at).toISOString()} busy: answers were up to ${Math.round(loop)} ms late in the last ${Math.round(secs)} s; slowest request: ${this.reqs.slowRoute ? `${this.reqs.slowRoute} (${this.reqs.slow} ms)` : 'none – a background job'}`);
    }
    const live = this.app.liveStats?.() || { lessons: 0, people: 0 };
    const calls = this.app.meetingStats?.() || { calls: 0, people: 0 };
    let people = null;
    try { people = this.app.db.get('SELECT COUNT(DISTINCT user_id) AS n FROM sessions WHERE last_seen >= ?', new Date(at - 5 * 60000).toISOString()).n; } catch { /* database busy */ }
    this.now = {
      t: at, cpu: round(cpu), proc: round(proc), cores: os.cpus().length, load: os.loadavg().map((x) => round(x, 2)),
      mem: round(100 * (1 - os.freemem() / os.totalmem())), memTotal: os.totalmem(), procMem: process.memoryUsage().rss,
      diskFree, diskTotal, rx: rx == null ? null : Math.max(0, Math.round(rx)), tx: tx == null ? null : Math.max(0, Math.round(tx)),
      loop: round(loop), people, live, calls,
    };
    this.current.push({ ...this.now, req: this.reqs.n, err: this.reqs.err, slow: this.reqs.slow });
    this.reqs = { n: 0, err: 0, slow: 0, slowRoute: '' };
    this.lastCpu = c; this.lastProc = p; this.lastNet = net; this.lastAt = at;
    debug('monitor', { cpu: this.now.cpu, proc: this.now.proc, mem: this.now.mem, loop: this.now.loop, people, live: live.people, calls: calls.people });
    // Close the minute: one point per minute is enough for the graphs and keeps the history small.
    const minute = Math.floor(at / 60000) * 60000;
    if (this.current.length && Math.floor(this.current[0].t / 60000) * 60000 !== minute) {
      const done = this.current.filter((s) => s.t < minute);
      this.current = this.current.filter((s) => s.t >= minute);
      if (done.length) this.addMinute(done);
    }
  }
  addMinute(s) {
    const pick = (k) => s.map((x) => x[k]).filter((x) => x != null);
    this.minutes.push({
      t: Math.floor(s[0].t / 60000) * 60000, cpu: round(avg(pick('cpu'))), cpuMax: round(max(pick('cpu'))), proc: round(avg(pick('proc'))),
      mem: round(avg(pick('mem'))), procMem: max(pick('procMem')), diskFree: s.at(-1).diskFree, diskTotal: s.at(-1).diskTotal,
      rx: pick('rx').length ? Math.round(avg(pick('rx'))) : null, tx: pick('tx').length ? Math.round(avg(pick('tx'))) : null,
      req: pick('req').reduce((a, b) => a + b, 0), err: pick('err').reduce((a, b) => a + b, 0), slow: max(pick('slow')), loop: round(max(pick('loop'))),
      people: max(pick('people')), live: max(s.map((x) => x.live.people)), calls: max(s.map((x) => x.calls.people)),
    });
    if (this.minutes.length > KEEP_MINUTES) this.minutes.splice(0, this.minutes.length - KEEP_MINUTES);
  }
  measureSizes() {
    const { cfg } = this.app;
    const fileSize = (f) => { try { return fs.statSync(f).size; } catch { return 0; } };
    const dbFile = path.join(cfg.dataDir, 'nestbox.sqlite');
    this.sizes = {
      database: fileSize(dbFile) + fileSize(dbFile + '-wal'),
      files: folderSize(path.join(cfg.dataDir, 'files')),
      backups: folderSize(cfg.backupDir),
      at: new Date().toISOString(),
    };
    debug('monitor', 'sizes', this.sizes);
  }
  save() {
    try {
      const tmp = this.file + '.tmp';
      fs.writeFileSync(tmp, JSON.stringify({ minutes: this.minutes }), { mode: 0o600 });
      fs.renameSync(tmp, this.file);
    } catch (e) { debug('monitor', 'save failed', e.code || e.message); }
  }

  /** The state of each measure – 'ok', 'warn', 'bad' or 'unknown' – from the last 10 minutes. */
  status() {
    const last = this.minutes.slice(-10);
    const n = this.now;
    const cpu = avg(last.map((m) => m.cpu).filter((x) => x != null)) ?? n?.cpu;
    const mem = avg(last.map((m) => m.mem).filter((x) => x != null)) ?? n?.mem;
    const freePct = n?.diskTotal ? (100 * n.diskFree) / n.diskTotal : null;
    const loop = max(last.map((m) => m.loop).filter((x) => x != null)) ?? n?.loop;
    const level = (v, l, lowIsBad = false) => (v == null ? 'unknown' : lowIsBad ? (v < l.bad ? 'bad' : v < l.warn ? 'warn' : 'ok') : (v >= l.bad ? 'bad' : v >= l.warn ? 'warn' : 'ok'));
    return {
      cpu: { value: round(cpu), level: level(cpu, LIMITS.cpu) },
      memory: { value: round(mem), level: level(mem, LIMITS.memory) },
      disk: { value: round(freePct), level: n?.diskFree != null && n.diskFree < 2e9 ? 'bad' : level(freePct, LIMITS.diskFree, true) },
      loop: { value: round(loop), level: level(loop, LIMITS.loopDelay) },
    };
  }

  /** Emails the admins about a problem, at most once every 6 hours for each kind. Called every minute by jobs.js. */
  checkAlerts() {
    if (this.minutes.length < 10) return; // not enough history yet (just started)
    const db = this.app.db;
    const st = this.status();
    for (const [key, s] of Object.entries(st)) {
      if (s.level !== 'bad' || key === 'loop') continue;
      const mark = 'monitor:alert:' + key;
      const last = Date.parse(db.meta(mark) || 0) || 0;
      if (Date.now() - last < ALERT_EVERY_MS) continue;
      db.meta(mark, new Date().toISOString());
      // The people who look after the whole server: platform admins if there are any, otherwise each school's IT
      // admins (1.30.0) – or, in a school without any, its admins.
      let to = db.all("SELECT id, school_id FROM users WHERE role = 'platform' AND status = 'active'");
      if (!to.length) to = db.all('SELECT id FROM schools').flatMap((s) => techContacts(db, s.id).map((x) => ({ id: x.id, school_id: s.id })));
      for (const u of to) queue(db, u.school_id, u.id, 'server_alert_' + key, { value: String(s.value ?? '') });
      debug('monitor', 'alert', key, s.value, to.length);
    }
  }

  /** Everything the status page shows. */
  report() {
    return { now: this.now, minutes: this.minutes, sizes: this.sizes, status: this.status(), limits: LIMITS, startedAt: new Date(this.started).toISOString(), uptime: Math.round(process.uptime()), node: process.version, platform: `${os.type()} ${os.release()}`, cores: os.cpus().length };
  }
}
