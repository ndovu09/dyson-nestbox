// Dyson Nestbox server entry point.
// SPDX-FileCopyrightText: 2026 The Dyson Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import http from 'node:http';
import { loadConfig } from './config.js';
import { createApp } from './app.js';
import { startJobs } from './jobs.js';
import { randomToken, sha256 } from './security.js';

const cfg = loadConfig();
const app = createApp(cfg);

// First run: print a one-time setup code, so nobody else can claim the new server.
if (!app.db.get('SELECT 1 AS x FROM users LIMIT 1')) {
  const token = process.env.SETUP_TOKEN || randomToken(9);
  app.db.meta('setup_token_hash', sha256(token));
  console.log('\n  🐔 Dyson Nestbox is not set up yet.');
  console.log(`  Open ${cfg.baseUrl}/#/setup and enter this setup code: ${token}\n`);
}

const server = http.createServer(app.handle);
server.requestTimeout = 15 * 60 * 1000; // large video uploads on slow school Wi-Fi
server.headersTimeout = 60 * 1000;
server.listen(cfg.port, cfg.host, () => {
  console.log(`Dyson Nestbox listening on ${cfg.host}:${cfg.port} (${cfg.baseUrl})`);
  if (!cfg.smtp) console.log('No SMTP server set: emails are saved in data/outbox instead of being sent.');
});
if (cfg.jobsEnabled) startJobs(app);
app.monitor.start(); // 1.29.0: server status – samples every 10 seconds (server/monitor.js)
// 1.28.2: uploads that were still being processed when the server stopped
setTimeout(() => { app.files.resumeProcessing(app.db).catch((e) => console.error('resume processing', e.message)); }, 3000).unref();

const stop = () => { app.monitor.stop(); server.close(() => { app.db.close(); process.exit(0); }); setTimeout(() => process.exit(0), 5000).unref(); };
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
