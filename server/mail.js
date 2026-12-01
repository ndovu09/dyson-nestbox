// Email: a small SMTP client (STARTTLS or TLS, AUTH PLAIN) and the email texts in
// English, French, German and Luxembourgish. Emails never contain pupil work, only a link.
// Without SMTP settings, emails are written to data/outbox as .eml files instead.
// SPDX-License-Identifier: EUPL-1.2
import net from 'node:net';
import tls from 'node:tls';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const T = {
  en: {
    hello: 'Hello {name},',
    invite_subject: 'Your Dyson Nestbox account at {school}',
    invite_body: 'You have been invited to Dyson Nestbox at {school}. Use this link to set up your account. It works for 7 days.',
    invite_button: 'Set up my account',
    magic_subject: 'Sign in to Dyson Nestbox',
    magic_body: 'Use this link to sign in. It works once and expires in 15 minutes.',
    magic_button: 'Sign in',
    ignore: 'If you did not ask for this, you can ignore this email.',
    notify_subject: 'New in Dyson Nestbox ({school})',
    notify_intro: 'Here is what is new:',
    notify_button: 'Open Dyson Nestbox',
    n_work: '{pupil} has new work in their nest.',
    n_message: 'New message from {from}.',
    n_announcement: 'New announcement: {title}',
    n_returned: 'A piece of work was sent back to {pupil} to improve.',
    pack_subject: "{pupil}'s Hatch pack is ready",
    pack_body: "The school year has ended. {pupil}'s work from Dyson Nestbox is ready to download as a Hatch pack. It opens in any web browser, even offline.",
    pack_deadline: "Please download it before {date}. After that date, {pupil}'s work is deleted from Dyson Nestbox for good.",
    pack_button: 'Download the Hatch pack',
    reminder_subject: "Reminder: download {pupil}'s Hatch pack",
    concern_subject: 'A concern has been reported in Dyson Nestbox',
    concern_body: 'A member of the school community has reported a concern. Please sign in to read it.',
    footer: 'Sent by Dyson Nestbox for {school}. Change your email settings in the app.',
  },
  fr: {
    hello: 'Bonjour {name},',
    invite_subject: 'Votre compte Dyson Nestbox à {school}',
    invite_body: 'Vous avez été invité(e) sur Dyson Nestbox à {school}. Utilisez ce lien pour créer votre compte. Il est valable 7 jours.',
    invite_button: 'Créer mon compte',
    magic_subject: 'Connexion à Dyson Nestbox',
    magic_body: 'Utilisez ce lien pour vous connecter. Il ne fonctionne qu’une fois et expire dans 15 minutes.',
    magic_button: 'Se connecter',
    ignore: 'Si vous n’avez rien demandé, vous pouvez ignorer cet e-mail.',
    notify_subject: 'Nouveautés sur Dyson Nestbox ({school})',
    notify_intro: 'Voici les nouveautés :',
    notify_button: 'Ouvrir Dyson Nestbox',
    n_work: '{pupil} a un nouveau travail dans son nid.',
    n_message: 'Nouveau message de {from}.',
    n_announcement: 'Nouvelle annonce : {title}',
    n_returned: 'Un travail a été renvoyé à {pupil} pour être amélioré.',
    pack_subject: 'Le Hatch pack de {pupil} est prêt',
    pack_body: 'L’année scolaire est terminée. Les travaux de {pupil} sur Dyson Nestbox sont prêts à être téléchargés sous forme de Hatch pack. Il s’ouvre dans n’importe quel navigateur, même hors ligne.',
    pack_deadline: 'Veuillez le télécharger avant le {date}. Après cette date, les travaux de {pupil} seront définitivement supprimés de Dyson Nestbox.',
    pack_button: 'Télécharger le Hatch pack',
    reminder_subject: 'Rappel : téléchargez le Hatch pack de {pupil}',
    concern_subject: 'Une préoccupation a été signalée sur Dyson Nestbox',
    concern_body: 'Un membre de la communauté scolaire a signalé une préoccupation. Veuillez vous connecter pour la lire.',
    footer: 'Envoyé par Dyson Nestbox pour {school}. Modifiez vos préférences e-mail dans l’application.',
  },
  de: {
    hello: 'Hallo {name},',
    invite_subject: 'Ihr Dyson-Nestbox-Konto bei {school}',
    invite_body: 'Sie wurden zu Dyson Nestbox bei {school} eingeladen. Richten Sie Ihr Konto über diesen Link ein. Er ist 7 Tage gültig.',
    invite_button: 'Konto einrichten',
    magic_subject: 'Bei Dyson Nestbox anmelden',
    magic_body: 'Melden Sie sich über diesen Link an. Er funktioniert einmal und läuft nach 15 Minuten ab.',
    magic_button: 'Anmelden',
    ignore: 'Wenn Sie das nicht angefordert haben, können Sie diese E-Mail ignorieren.',
    notify_subject: 'Neu in Dyson Nestbox ({school})',
    notify_intro: 'Das ist neu:',
    notify_button: 'Dyson Nestbox öffnen',
    n_work: '{pupil} hat eine neue Arbeit im Nest.',
    n_message: 'Neue Nachricht von {from}.',
    n_announcement: 'Neue Mitteilung: {title}',
    n_returned: 'Eine Arbeit wurde zur Überarbeitung an {pupil} zurückgegeben.',
    pack_subject: 'Das Hatch-Paket von {pupil} ist bereit',
    pack_body: 'Das Schuljahr ist zu Ende. Die Arbeiten von {pupil} aus Dyson Nestbox stehen als Hatch-Paket zum Herunterladen bereit. Es öffnet sich in jedem Browser, auch offline.',
    pack_deadline: 'Bitte laden Sie es vor dem {date} herunter. Danach werden die Arbeiten von {pupil} endgültig aus Dyson Nestbox gelöscht.',
    pack_button: 'Hatch-Paket herunterladen',
    reminder_subject: 'Erinnerung: Hatch-Paket von {pupil} herunterladen',
    concern_subject: 'In Dyson Nestbox wurde eine Sorge gemeldet',
    concern_body: 'Ein Mitglied der Schulgemeinschaft hat eine Sorge gemeldet. Bitte melden Sie sich an, um sie zu lesen.',
    footer: 'Gesendet von Dyson Nestbox für {school}. E-Mail-Einstellungen ändern Sie in der App.',
  },
  lb: {
    hello: 'Moien {name},',
    invite_subject: 'Äre Dyson-Nestbox-Kont bei {school}',
    invite_body: 'Dir sidd op Dyson Nestbox vun {school} invitéiert ginn. Riicht Äre Kont iwwer dëse Link an. E bleift 7 Deeg gëlteg.',
    invite_button: 'Mäi Kont ariichten',
    magic_subject: 'Bei Dyson Nestbox umellen',
    magic_body: 'Mellt Iech iwwer dëse Link un. E funktionéiert eemol a leeft no 15 Minutten of.',
    magic_button: 'Umellen',
    ignore: 'Wann Dir dat net ugefrot hutt, kënnt Dir dës E-Mail ignoréieren.',
    notify_subject: 'Nei op Dyson Nestbox ({school})',
    notify_intro: 'Dat ass nei:',
    notify_button: 'Dyson Nestbox opmaachen',
    n_work: '{pupil} huet eng nei Aarbecht am Nascht.',
    n_message: 'Nei Noriicht vun {from}.',
    n_announcement: 'Nei Matdeelung: {title}',
    n_returned: 'Eng Aarbecht gouf un {pupil} zeréckgeschéckt, fir se ze verbesseren.',
    pack_subject: 'Den Hatch-Pak fir {pupil} ass prett',
    pack_body: "D'Schouljoer ass eriwwer. D'Aarbechte vun {pupil} op Dyson Nestbox sinn als Hatch-Pak prett zum Eroflueden. E geet an all Browser op, och offline.",
    pack_deadline: "Lued en w.e.g. virum {date} erof. Duerno ginn d'Aarbechte vun {pupil} definitiv vun Dyson Nestbox geläscht.",
    pack_button: 'Hatch-Pak eroflueden',
    reminder_subject: 'Erënnerung: Hatch-Pak fir {pupil} eroflueden',
    concern_subject: 'Op Dyson Nestbox gouf eng Suerg gemellt',
    concern_body: 'E Member vun der Schoulgemeinschaft huet eng Suerg gemellt. Mellt Iech w.e.g. un, fir se ze liesen.',
    footer: "Geschéckt vun Dyson Nestbox fir {school}. D'E-Mail-Astellunge kënnt Dir an der App änneren.",
  },
};

export function tr(lang, key, vars = {}) {
  const s = (T[lang] && T[lang][key]) || T.en[key] || key;
  return s.replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? ''));
}

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Build a simple, accessible email. lines = paragraphs; button = {label, url}
export function compose({ lang, school, name, subject, lines, button }) {
  const hello = name ? tr(lang, 'hello', { name }) : '';
  const footer = tr(lang, 'footer', { school });
  const text = [hello, '', ...lines.flatMap((l) => [l, '']), button ? `${button.label}: ${button.url}` : '', '', '—', footer].join('\n');
  const html = `<!doctype html><html lang="${lang}"><body style="margin:0;background:#FFF4DE;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#3B2414">
<div style="max-width:560px;margin:0 auto;padding:24px">
<p style="font-size:20px;font-weight:700;margin:0 0 16px">🐔 Dyson Nestbox</p>
<div style="background:#fff;border-radius:12px;padding:24px;font-size:16px;line-height:1.5">
${hello ? `<p>${esc(hello)}</p>` : ''}${lines.map((l) => `<p>${esc(l)}</p>`).join('')}
${button ? `<p style="margin:24px 0"><a href="${esc(button.url)}" style="background:#7E4828;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:600">${esc(button.label)}</a></p>` : ''}
</div><p style="font-size:13px;color:#7a6250;margin-top:16px">${esc(footer)}</p></div></body></html>`;
  return { subject, text, html };
}

function encodeHeader(s) {
  return /^[\x20-\x7e]*$/.test(s) ? s : `=?UTF-8?B?${Buffer.from(s).toString('base64')}?=`;
}
function addressOnly(a) { const m = /<([^>]+)>/.exec(a); return m ? m[1] : a; }

export function buildMime({ from, to, subject, text, html }) {
  const boundary = 'nb' + crypto.randomBytes(12).toString('hex');
  const domain = addressOnly(from).split('@')[1] || 'localhost';
  const fromHeader = /</.test(from) ? from.replace(/^(.*?)\s*</, (m, n) => `${encodeHeader(n.trim())} <`) : from;
  const b64 = (s) => Buffer.from(s).toString('base64').replace(/.{76}/g, '$&\r\n');
  return [
    `From: ${fromHeader}`, `To: ${to}`, `Subject: ${encodeHeader(subject)}`, `Date: ${new Date().toUTCString()}`,
    `Message-ID: <${crypto.randomBytes(16).toString('hex')}@${domain}>`, 'MIME-Version: 1.0', 'Auto-Submitted: auto-generated',
    `Content-Type: multipart/alternative; boundary="${boundary}"`, '',
    `--${boundary}`, 'Content-Type: text/plain; charset=utf-8', 'Content-Transfer-Encoding: base64', '', b64(text),
    `--${boundary}`, 'Content-Type: text/html; charset=utf-8', 'Content-Transfer-Encoding: base64', '', b64(html),
    `--${boundary}--`, '',
  ].join('\r\n');
}

function smtpSession(smtp, from, to, mime) {
  return new Promise((resolve, reject) => {
    let sock = smtp.secure === 'tls'
      ? tls.connect({ host: smtp.host, port: smtp.port, servername: smtp.host })
      : net.connect(smtp.port, smtp.host);
    let buf = '';
    let waiter = null;
    const timer = setTimeout(() => { sock.destroy(); reject(new Error('smtp_timeout')); }, 60000);
    const onData = (d) => {
      buf += d.toString('utf8');
      const lines = buf.split('\r\n');
      for (let i = 0; i < lines.length - 1; i++) {
        if (/^\d{3} /.test(lines[i])) {
          const resp = lines.slice(0, i + 1).join('\n');
          buf = lines.slice(i + 1).join('\r\n');
          const w = waiter; waiter = null;
          if (w) w(resp);
          return;
        }
      }
    };
    const read = () => new Promise((r) => { waiter = r; });
    const cmd = async (line, expect) => {
      if (line !== null) sock.write(line + '\r\n');
      const resp = await read();
      if (!expect.test(resp)) throw new Error('smtp: ' + resp.slice(0, 200));
      return resp;
    };
    sock.on('data', onData);
    sock.on('error', (e) => { clearTimeout(timer); reject(e); });
    (async () => {
      await cmd(null, /^220/);
      const helo = 'nestbox.local';
      let ehlo = await cmd(`EHLO ${helo}`, /^250/);
      if (smtp.secure === 'starttls') {
        await cmd('STARTTLS', /^220/);
        sock.removeListener('data', onData);
        sock = tls.connect({ socket: sock, servername: smtp.host });
        sock.on('data', onData);
        await new Promise((r, j) => { sock.once('secureConnect', r); sock.once('error', j); });
        ehlo = await cmd(`EHLO ${helo}`, /^250/);
      }
      if (smtp.user) {
        const plain = Buffer.from(`\0${smtp.user}\0${smtp.pass}`).toString('base64');
        await cmd(`AUTH PLAIN ${plain}`, /^235/);
      }
      await cmd(`MAIL FROM:<${addressOnly(from)}>`, /^250/);
      await cmd(`RCPT TO:<${addressOnly(to)}>`, /^25[01]/);
      await cmd('DATA', /^354/);
      const body = mime.replace(/\r\n\./g, '\r\n..');
      await cmd(body + '\r\n.', /^250/);
      sock.write('QUIT\r\n');
      clearTimeout(timer);
      sock.end();
      resolve(true);
    })().catch((e) => { clearTimeout(timer); sock.destroy(); reject(e); });
  });
}

export class Mailer {
  constructor(cfg) {
    this.cfg = cfg;
    this.outbox = path.join(cfg.dataDir, 'outbox');
    this.sent = []; // last few messages, for tests and the admin "email check" page
  }
  async send({ to, subject, text, html }) {
    const from = this.cfg.smtp?.from || this.cfg.mailFrom;
    const mime = buildMime({ from, to, subject, text, html });
    this.sent.push({ to, subject, text, at: new Date().toISOString() });
    if (this.sent.length > 50) this.sent.shift();
    if (!this.cfg.smtp) {
      fs.mkdirSync(this.outbox, { recursive: true, mode: 0o700 });
      fs.writeFileSync(path.join(this.outbox, `${Date.now()}-${crypto.randomBytes(4).toString('hex')}.eml`), mime, { mode: 0o600 });
      return 'written_to_outbox';
    }
    await smtpSession(this.cfg.smtp, from, to, mime);
    return 'sent';
  }
}
