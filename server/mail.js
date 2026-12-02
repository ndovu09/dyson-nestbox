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
    n_thread_added: '{from} added you to a conversation with a parent.',
    n_shared_work: '{from} shared a piece of work with you.',
    urgent_subject: 'Urgent message from a parent ({school})',
    urgent_body: '{from} has sent an urgent message about {pupil}. Please read it as soon as you can.',
    urgent_button: 'Read the message',
    n_announcement: 'New announcement: {title}',
    n_event: 'New in the calendar: {title} ({date})',
    n_event_changed: 'Calendar change: {title} ({date})',
    n_event_cancelled: 'Cancelled: {title} ({date})',
    n_event_reminder: 'Tomorrow: {title} ({date})',
    n_meetings_open: '{from} has opened parent meeting times for {date}. Book a time in the calendar.',
    n_meeting_booked: '{from} booked a meeting about {pupil} at {date}.',
    n_meeting_cancelled: 'The meeting at {date} has been cancelled ({from}).',
    n_meeting_reminder: 'Tomorrow: your meeting with {from} at {date}.',
    n_returned: 'A piece of work was sent back to {pupil} to improve.',
    pack_subject: "{pupil}'s Hatch pack is ready",
    pack_body: "The school year has ended. {pupil}'s work from Dyson Nestbox is ready to download as a Hatch pack. It opens in any web browser, even offline.",
    pack_deadline: "Please download it before {date}. After that date, {pupil}'s work is deleted from Dyson Nestbox for good.",
    pack_button: 'Download the Hatch pack',
    reminder_subject: "Reminder: download {pupil}'s Hatch pack",
    concern_subject: 'A concern has been reported in Dyson Nestbox',
    concern_body: 'A member of the school community has reported a concern. Please sign in to read it.',
    reset_subject: 'Reset your Dyson Nestbox password',
    reset_body: 'Someone asked to reset the password for your Dyson Nestbox account at {school}. Use this link to choose a new password. It works once and expires in 60 minutes.',
    reset_button: 'Choose a new password',
    reset_admin_body: 'An administrator at {school} has sent you a link to choose a new password for Dyson Nestbox. It works once and expires in 60 minutes.',
    test_subject: 'Test email from Dyson Nestbox',
    test_body: 'This is a test email from Dyson Nestbox at {school}. If you can read it, email is working.',
    link_fallback: 'If the button does not work, copy this address into your browser:',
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
    n_thread_added: '{from} vous a ajouté à une conversation avec un parent.',
    n_shared_work: '{from} a partagé un travail avec vous.',
    urgent_subject: 'Message urgent d’un parent ({school})',
    urgent_body: '{from} a envoyé un message urgent au sujet de {pupil}. Merci de le lire dès que possible.',
    urgent_button: 'Lire le message',
    n_announcement: 'Nouvelle annonce : {title}',
    n_event: 'Nouveau dans le calendrier : {title} ({date})',
    n_event_changed: 'Changement dans le calendrier : {title} ({date})',
    n_event_cancelled: 'Annulé : {title} ({date})',
    n_event_reminder: 'Demain : {title} ({date})',
    n_meetings_open: '{from} propose des créneaux de rencontre avec les parents le {date}. Réservez un créneau dans le calendrier.',
    n_meeting_booked: '{from} a réservé une rencontre au sujet de {pupil} le {date}.',
    n_meeting_cancelled: 'La rencontre du {date} est annulée ({from}).',
    n_meeting_reminder: 'Demain : votre rencontre avec {from} le {date}.',
    n_returned: 'Un travail a été renvoyé à {pupil} pour être amélioré.',
    pack_subject: 'Le Hatch pack de {pupil} est prêt',
    pack_body: 'L’année scolaire est terminée. Les travaux de {pupil} sur Dyson Nestbox sont prêts à être téléchargés sous forme de Hatch pack. Il s’ouvre dans n’importe quel navigateur, même hors ligne.',
    pack_deadline: 'Veuillez le télécharger avant le {date}. Après cette date, les travaux de {pupil} seront définitivement supprimés de Dyson Nestbox.',
    pack_button: 'Télécharger le Hatch pack',
    reminder_subject: 'Rappel : téléchargez le Hatch pack de {pupil}',
    concern_subject: 'Une préoccupation a été signalée sur Dyson Nestbox',
    concern_body: 'Un membre de la communauté scolaire a signalé une préoccupation. Veuillez vous connecter pour la lire.',
    reset_subject: 'Réinitialiser votre mot de passe Dyson Nestbox',
    reset_body: 'Une réinitialisation du mot de passe de votre compte Dyson Nestbox à {school} a été demandée. Utilisez ce lien pour choisir un nouveau mot de passe. Il ne fonctionne qu’une fois et expire dans 60 minutes.',
    reset_button: 'Choisir un nouveau mot de passe',
    reset_admin_body: 'Un administrateur de {school} vous a envoyé un lien pour choisir un nouveau mot de passe Dyson Nestbox. Il ne fonctionne qu’une fois et expire dans 60 minutes.',
    test_subject: 'E-mail de test de Dyson Nestbox',
    test_body: 'Ceci est un e-mail de test de Dyson Nestbox à {school}. Si vous pouvez le lire, l’envoi d’e-mails fonctionne.',
    link_fallback: 'Si le bouton ne fonctionne pas, copiez cette adresse dans votre navigateur :',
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
    n_thread_added: '{from} hat Sie zu einem Gespräch mit Eltern hinzugefügt.',
    n_shared_work: '{from} hat eine Arbeit mit Ihnen geteilt.',
    urgent_subject: 'Dringende Nachricht von Eltern ({school})',
    urgent_body: '{from} hat eine dringende Nachricht zu {pupil} geschickt. Bitte lesen Sie sie so bald wie möglich.',
    urgent_button: 'Nachricht lesen',
    n_announcement: 'Neue Mitteilung: {title}',
    n_event: 'Neu im Kalender: {title} ({date})',
    n_event_changed: 'Änderung im Kalender: {title} ({date})',
    n_event_cancelled: 'Abgesagt: {title} ({date})',
    n_event_reminder: 'Morgen: {title} ({date})',
    n_meetings_open: '{from} bietet Termine für Elterngespräche am {date} an. Buchen Sie einen Termin im Kalender.',
    n_meeting_booked: '{from} hat ein Gespräch über {pupil} am {date} gebucht.',
    n_meeting_cancelled: 'Das Gespräch am {date} wurde abgesagt ({from}).',
    n_meeting_reminder: 'Morgen: Ihr Gespräch mit {from} am {date}.',
    n_returned: 'Eine Arbeit wurde zur Überarbeitung an {pupil} zurückgegeben.',
    pack_subject: 'Das Hatch-Paket von {pupil} ist bereit',
    pack_body: 'Das Schuljahr ist zu Ende. Die Arbeiten von {pupil} aus Dyson Nestbox stehen als Hatch-Paket zum Herunterladen bereit. Es öffnet sich in jedem Browser, auch offline.',
    pack_deadline: 'Bitte laden Sie es vor dem {date} herunter. Danach werden die Arbeiten von {pupil} endgültig aus Dyson Nestbox gelöscht.',
    pack_button: 'Hatch-Paket herunterladen',
    reminder_subject: 'Erinnerung: Hatch-Paket von {pupil} herunterladen',
    concern_subject: 'In Dyson Nestbox wurde eine Sorge gemeldet',
    concern_body: 'Ein Mitglied der Schulgemeinschaft hat eine Sorge gemeldet. Bitte melden Sie sich an, um sie zu lesen.',
    reset_subject: 'Dyson-Nestbox-Passwort zurücksetzen',
    reset_body: 'Für Ihr Dyson-Nestbox-Konto bei {school} wurde das Zurücksetzen des Passworts angefordert. Wählen Sie über diesen Link ein neues Passwort. Er funktioniert einmal und läuft nach 60 Minuten ab.',
    reset_button: 'Neues Passwort wählen',
    reset_admin_body: 'Eine Admin-Person von {school} hat Ihnen einen Link geschickt, um ein neues Dyson-Nestbox-Passwort zu wählen. Er funktioniert einmal und läuft nach 60 Minuten ab.',
    test_subject: 'Test-E-Mail von Dyson Nestbox',
    test_body: 'Dies ist eine Test-E-Mail von Dyson Nestbox bei {school}. Wenn Sie sie lesen können, funktioniert der E-Mail-Versand.',
    link_fallback: 'Falls die Schaltfläche nicht funktioniert, kopieren Sie diese Adresse in Ihren Browser:',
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
    n_thread_added: '{from} huet Iech an e Gespréich mat Elteren derbäigesat.',
    n_shared_work: '{from} huet eng Aarbecht mat Iech gedeelt.',
    urgent_subject: 'Dréngend Noriicht vun Elteren ({school})',
    urgent_body: '{from} huet eng dréngend Noriicht iwwer {pupil} geschéckt. Liest se w.e.g. sou séier wéi méiglech.',
    urgent_button: 'Noriicht liesen',
    n_announcement: 'Nei Matdeelung: {title}',
    n_event: 'Nei am Kalenner: {title} ({date})',
    n_event_changed: 'Ännerung am Kalenner: {title} ({date})',
    n_event_cancelled: 'Ofgesot: {title} ({date})',
    n_event_reminder: 'Muer: {title} ({date})',
    n_meetings_open: '{from} bitt Rendez-vousen fir Elteregespréicher den {date} un. Reservéiert e Rendez-vous am Kalenner.',
    n_meeting_booked: '{from} huet e Gespréich iwwer {pupil} den {date} reservéiert.',
    n_meeting_cancelled: 'D’Gespréich den {date} ass ofgesot ({from}).',
    n_meeting_reminder: 'Muer: Äert Gespréich mat {from} den {date}.',
    n_returned: 'Eng Aarbecht gouf un {pupil} zeréckgeschéckt, fir se ze verbesseren.',
    pack_subject: 'Den Hatch-Pak fir {pupil} ass prett',
    pack_body: "D'Schouljoer ass eriwwer. D'Aarbechte vun {pupil} op Dyson Nestbox sinn als Hatch-Pak prett zum Eroflueden. E geet an all Browser op, och offline.",
    pack_deadline: "Lued en w.e.g. virum {date} erof. Duerno ginn d'Aarbechte vun {pupil} definitiv vun Dyson Nestbox geläscht.",
    pack_button: 'Hatch-Pak eroflueden',
    reminder_subject: 'Erënnerung: Hatch-Pak fir {pupil} eroflueden',
    concern_subject: 'Op Dyson Nestbox gouf eng Suerg gemellt',
    concern_body: 'E Member vun der Schoulgemeinschaft huet eng Suerg gemellt. Mellt Iech w.e.g. un, fir se ze liesen.',
    reset_subject: 'Äert Dyson-Nestbox-Passwuert zrécksetzen',
    reset_body: 'Fir Äre Dyson-Nestbox-Kont bei {school} gouf gefrot, d’Passwuert zréckzesetzen. Wielt iwwer dëse Link en neit Passwuert. E funktionéiert eemol a leeft no 60 Minutten of.',
    reset_button: 'Neit Passwuert wielen',
    reset_admin_body: 'En Administrateur vun {school} huet Iech e Link geschéckt, fir en neit Dyson-Nestbox-Passwuert ze wielen. E funktionéiert eemol a leeft no 60 Minutten of.',
    test_subject: 'Test-E-Mail vun Dyson Nestbox',
    test_body: 'Dëst ass eng Test-E-Mail vun Dyson Nestbox bei {school}. Wann Dir se liese kënnt, funktionéiert den E-Mail-Versand.',
    link_fallback: 'Wann de Knäppchen net funktionéiert, kopéiert dës Adress an Äre Browser:',
    footer: "Geschéckt vun Dyson Nestbox fir {school}. D'E-Mail-Astellunge kënnt Dir an der App änneren.",
  },
};

export function tr(lang, key, vars = {}) {
  const s = (T[lang] && T[lang][key]) || T.en[key] || key;
  return s.replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? ''));
}

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Build a simple, accessible email that also looks right in Outlook and Gmail:
// table layout, inline styles, a real link under the button, and a plain-text part.
// lines = paragraphs; button = {label, url}
export function compose({ lang, school, name, subject, lines, button }) {
  const hello = name ? tr(lang, 'hello', { name }) : '';
  const footer = tr(lang, 'footer', { school });
  const text = [hello, '', ...lines.flatMap((l) => [l, '']), button ? `${button.label}:\n${button.url}` : '', '', '—', footer].join('\n');
  const p = (x, style = '') => `<p style="margin:0 0 14px;${style}">${esc(x)}</p>`;
  const html = `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="color-scheme" content="light"><title>${esc(subject)}</title></head>
<body style="margin:0;padding:0;background:#F4F1EC;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#2B2118">
<div style="display:none;max-height:0;overflow:hidden">${esc(lines[0] || subject)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F4F1EC"><tr><td align="center" style="padding:28px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px">
<tr><td style="padding:0 4px 14px;font-size:15px;color:#6B5B4E"><strong style="color:#5C3219;font-size:17px">Dyson Nestbox</strong>&nbsp;·&nbsp;${esc(school || '')}</td></tr>
<tr><td style="background:#FFFFFF;border:1px solid #E6DED3;border-top:4px solid #7E4828;border-radius:8px;padding:28px 28px 16px;font-size:16px;line-height:1.55">
${hello ? p(hello) : ''}${lines.map((l) => p(l)).join('')}
${button ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:22px 0 18px"><tr><td style="background:#7E4828;border-radius:6px"><a href="${esc(button.url)}" style="display:inline-block;padding:12px 22px;color:#FFFFFF;text-decoration:none;font-weight:600;font-size:16px">${esc(button.label)}</a></td></tr></table>
${p(tr(lang, 'link_fallback'), 'font-size:13px;color:#6B5B4E')}<p style="margin:0 0 14px;font-size:13px;word-break:break-all"><a href="${esc(button.url)}" style="color:#5C3219">${esc(button.url)}</a></p>` : ''}
</td></tr>
<tr><td style="padding:14px 4px;font-size:12px;line-height:1.5;color:#7A6A5D">${esc(footer)}</td></tr>
</table></td></tr></table></body></html>`;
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
      const helo = smtp.helo || 'localhost';
      let ehlo = await cmd(`EHLO ${helo}`, /^250/);
      if (smtp.secure === 'starttls') {
        await cmd('STARTTLS', /^220/);
        sock.removeListener('data', onData);
        sock = tls.connect({ socket: sock, servername: smtp.host });
        sock.on('data', onData);
        sock.on('error', (e) => { clearTimeout(timer); reject(e); });
        await new Promise((r, j) => { sock.once('secureConnect', r); sock.once('error', j); });
        ehlo = await cmd(`EHLO ${helo}`, /^250/);
      }
      if (smtp.user) {
        // Use AUTH PLAIN where offered, otherwise AUTH LOGIN (for example Microsoft 365).
        const auth = (/^250[ -]AUTH[ =](.*)$/im.exec(ehlo)?.[1] || '').toUpperCase().split(/\s+/);
        if (auth.includes('PLAIN') || !auth.includes('LOGIN')) {
          await cmd(`AUTH PLAIN ${Buffer.from(`\0${smtp.user}\0${smtp.pass}`).toString('base64')}`, /^235/);
        } else {
          await cmd('AUTH LOGIN', /^334/);
          await cmd(Buffer.from(smtp.user).toString('base64'), /^334/);
          await cmd(Buffer.from(smtp.pass).toString('base64'), /^235/);
        }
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
    const entry = { to, subject, text, at: new Date().toISOString(), status: 'sending' };
    this.sent.push(entry);
    if (this.sent.length > 50) this.sent.shift();
    if (!this.cfg.smtp) {
      fs.mkdirSync(this.outbox, { recursive: true, mode: 0o700 });
      fs.writeFileSync(path.join(this.outbox, `${Date.now()}-${crypto.randomBytes(4).toString('hex')}.eml`), mime, { mode: 0o600 });
      entry.status = 'outbox';
      return 'written_to_outbox';
    }
    try {
      let helo = 'localhost';
      try { helo = new URL(this.cfg.baseUrl).hostname || helo; } catch {}
      await smtpSession({ ...this.cfg.smtp, helo }, from, to, mime);
      entry.status = 'sent';
      return 'sent';
    } catch (e) {
      entry.status = 'failed';
      entry.error = String(e.message || e).replace(/AUTH \S+ \S+/g, 'AUTH …').slice(0, 300);
      throw e;
    }
  }
}
