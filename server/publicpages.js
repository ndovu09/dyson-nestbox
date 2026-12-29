// Two public pages that can be read without JavaScript (1.37.0): /privacy and /legal.
//
// The app's own pages (#/privacy, #/legal) are drawn by the browser. A screen reader in a text browser, a search
// engine or an outside checker such as Dyson-Roost reads the page the server sends, and that was empty. These two
// pages say the same things in plain HTML: who the controller is, where the legal basis is written down, how long
// things are kept, people's rights and the authority to complain to; and the legal notice of the installation.
// They load the app's two style sheets and nothing else: no script, no outside file.
//
// The words are here, not in web/i18n, because the server writes them (like the e-mails in mail.js). The legal
// notice labels are the same as in the app's page.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { legalFor } from './legal.js';
import { countryOf } from './countries.js';

export const PAGE_LANGS = ['en', 'fr', 'de', 'lb', 'pt', 'it'];
const T = {
  "en": {
    "legal": "Legal notice",
    "publisher": "Publisher",
    "director": "Director of publication",
    "contact_label": "Contact",
    "host": "Host",
    "school": "School and data controller",
    "anonymous": "This service is published on a non-professional basis. As the law allows, the publisher’s identity has been given to the host and is not shown here.",
    "software": "Software: Dyson-Nestbox, free software under the European Union Public Licence (EUPL-1.2).",
    "stores": "What Dyson-Nestbox stores",
    "no_legal": "This installation has no legal notice.",
    "h_tracking": "No tracking",
    "tracking": "No adverts, no analytics, no third-party scripts, fonts or trackers. Only one cookie is used, to keep you signed in.",
    "h_rights": "Your rights",
    "title": "Privacy notice",
    "lead": "How {school} uses personal data in Dyson-Nestbox, in short.",
    "h_controller": "Who is responsible",
    "controller": "{operator} is the controller of the personal data in this service.",
    "contact": "Contact: {email}",
    "h_basis": "Why the data may be used",
    "basis": "The legal basis for each use{ref} is set out in the school’s own privacy notice.",
    "basis_link": "Read the school’s privacy notice",
    "basis_ask": "Ask the school for it.",
    "consent": "Photos, videos and voice recordings of a child are used only with the parents’ consent. Parents can withdraw it at any time in Dyson-Nestbox.",
    "h_kept": "How long data is kept",
    "kept_intro": "Every item has a deletion date.",
    "kept_messages": "Messages are deleted after {n} days.",
    "kept_staff": "A member of staff’s account is deleted {n} days after they leave.",
    "kept_work": "A pupil’s work is kept until the end-of-year download link expires, then deleted.",
    "kept_log": "The activity log is deleted after 12 months.",
    "kept_backups": "Encrypted backups are kept for {n} days.",
    "kept_more": "The full list, item by item:",
    "rights": "You have the right of access to your data, to rectification and to erasure{more}. Write to the school.",
    "complain": "You can also complain to the data protection supervisory authority{who}.",
    "open_app": "Open Dyson-Nestbox",
    "gdpr": "GDPR",
    "ref_art": " ({law} Art. {n})",
    "more_art": ", and the other rights in {law} articles 15 to 21",
    "who_named": ": {name}",
    "who_regional": " of your federal state",
    "who_country": " of your country",
    "ref_law": " ({law})",
    "more_law": ", and the other rights that the {law} gives you"
  },
  "fr": {
    "legal": "Mentions légales",
    "publisher": "Éditeur",
    "director": "Directeur de la publication",
    "contact_label": "Contact",
    "host": "Hébergeur",
    "school": "École et responsable du traitement",
    "anonymous": "Ce service est édité à titre non professionnel. Comme la loi le permet, l’identité de l’éditeur a été communiquée à l’hébergeur et n’est pas indiquée ici.",
    "software": "Logiciel : Dyson-Nestbox, logiciel libre sous Licence publique de l’Union européenne (EUPL-1.2).",
    "stores": "Ce que Dyson-Nestbox enregistre",
    "no_legal": "Cette installation n’a pas de mentions légales.",
    "h_tracking": "Aucun suivi",
    "tracking": "Pas de publicité, pas de statistiques, pas de scripts, polices ou traceurs de tiers. Un seul cookie est utilisé, pour rester connecté.",
    "h_rights": "Vos droits",
    "title": "Avis de confidentialité",
    "lead": "Comment {school} utilise les données personnelles dans Dyson-Nestbox, en bref.",
    "h_controller": "Qui est responsable",
    "controller": "{operator} est le responsable du traitement des données personnelles de ce service.",
    "contact": "Contact : {email}",
    "h_basis": "Pourquoi les données peuvent être utilisées",
    "basis": "La base légale de chaque utilisation{ref} figure dans l’avis de confidentialité de l’école.",
    "basis_link": "Lire l’avis de confidentialité de l’école",
    "basis_ask": "Demandez-le à l’école.",
    "consent": "Les photos, les vidéos et les enregistrements de la voix d’un enfant ne sont utilisés qu’avec le consentement des parents. Les parents peuvent le retirer à tout moment dans Dyson-Nestbox.",
    "h_kept": "Durée de conservation",
    "kept_intro": "Chaque élément a une date de suppression.",
    "kept_messages": "Les messages sont supprimés après {n} jours.",
    "kept_staff": "Le compte d’un membre du personnel est supprimé {n} jours après son départ.",
    "kept_work": "Le travail d’un élève est conservé jusqu’à l’expiration du lien de téléchargement de fin d’année, puis supprimé.",
    "kept_log": "Le journal d’activité est supprimé après 12 mois.",
    "kept_backups": "Les sauvegardes chiffrées sont conservées {n} jours.",
    "kept_more": "La liste complète, élément par élément :",
    "rights": "Vous avez le droit d’accès à vos données, le droit de rectification et le droit à l’effacement{more}. Écrivez à l’école.",
    "complain": "Vous pouvez aussi introduire une réclamation auprès de l’autorité de contrôle de la protection des données{who}.",
    "open_app": "Ouvrir Dyson-Nestbox",
    "gdpr": "RGPD",
    "ref_art": " ({law} art. {n})",
    "more_art": ", ainsi que les autres droits des articles 15 à 21 du {law}",
    "who_named": " : {name}",
    "who_regional": " de votre Land",
    "who_country": " de votre pays",
    "ref_law": " ({law})",
    "more_law": ", ainsi que les autres droits que vous donne la loi ({law})"
  },
  "de": {
    "legal": "Impressum",
    "publisher": "Herausgeber",
    "director": "Verantwortlich für den Inhalt",
    "contact_label": "Kontakt",
    "host": "Hoster",
    "school": "Schule und Verantwortlicher für die Datenverarbeitung",
    "anonymous": "Dieser Dienst wird nicht beruflich veröffentlicht. Wie gesetzlich erlaubt, wurde die Identität des Herausgebers dem Hoster mitgeteilt und wird hier nicht angezeigt.",
    "software": "Software: Dyson-Nestbox, freie Software unter der Open-Source-Lizenz der Europäischen Union (EUPL-1.2).",
    "stores": "Was Dyson-Nestbox speichert",
    "no_legal": "Für diese Installation gibt es kein Impressum.",
    "h_tracking": "Kein Tracking",
    "tracking": "Keine Werbung, keine Statistiken, keine Skripte, Schriften oder Tracker von Dritten. Es wird nur ein Cookie verwendet, damit Sie angemeldet bleiben.",
    "h_rights": "Ihre Rechte",
    "title": "Datenschutzhinweis",
    "lead": "Wie {school} personenbezogene Daten in Dyson-Nestbox verwendet, in Kürze.",
    "h_controller": "Wer verantwortlich ist",
    "controller": "{operator} ist der Verantwortliche für die personenbezogenen Daten in diesem Dienst.",
    "contact": "Kontakt: {email}",
    "h_basis": "Warum die Daten verwendet werden dürfen",
    "basis": "Die Rechtsgrundlage für jede Verwendung{ref} steht im Datenschutzhinweis der Schule.",
    "basis_link": "Den Datenschutzhinweis der Schule lesen",
    "basis_ask": "Fragen Sie die Schule danach.",
    "consent": "Fotos, Videos und Stimmaufnahmen eines Kindes werden nur mit Einwilligung der Eltern verwendet. Die Eltern können sie jederzeit in Dyson-Nestbox widerrufen.",
    "h_kept": "Wie lange Daten aufbewahrt werden",
    "kept_intro": "Für jeden Eintrag gibt es ein Löschdatum.",
    "kept_messages": "Nachrichten werden nach {n} Tagen gelöscht.",
    "kept_staff": "Das Konto eines Mitglieds des Personals wird {n} Tage nach dem Ausscheiden gelöscht.",
    "kept_work": "Die Arbeiten eines Kindes werden aufbewahrt, bis der Download-Link zum Schuljahresende abläuft, und dann gelöscht.",
    "kept_log": "Das Aktivitätsprotokoll wird nach 12 Monaten gelöscht.",
    "kept_backups": "Verschlüsselte Sicherungen werden {n} Tage aufbewahrt.",
    "kept_more": "Die vollständige Liste, Eintrag für Eintrag:",
    "rights": "Sie haben das Recht auf Auskunft über Ihre Daten, auf Berichtigung und auf Löschung{more}. Schreiben Sie an die Schule.",
    "complain": "Sie können auch eine Beschwerde einreichen bei der Aufsichtsbehörde für den Datenschutz{who}.",
    "open_app": "Dyson-Nestbox öffnen",
    "gdpr": "DSGVO",
    "ref_art": " ({law} Art. {n})",
    "more_art": " sowie die weiteren Rechte nach den Artikeln 15 bis 21 {law}",
    "who_named": ": {name}",
    "who_regional": " Ihres Bundeslandes",
    "who_country": " Ihres Landes",
    "ref_law": " ({law})",
    "more_law": " sowie die weiteren Rechte nach dem Gesetz ({law})"
  },
  "lb": {
    "legal": "Impressum",
    "publisher": "Editeur",
    "director": "Verantwortlech fir den Inhalt",
    "contact_label": "Kontakt",
    "host": "Hébergeur",
    "school": "Schoul a Responsabel fir d’Dateveraarbechtung",
    "anonymous": "Dëse Service gëtt net beruflech publizéiert. Wéi d’Gesetz et erlaabt, gouf d’Identitéit vum Editeur dem Hébergeur matgedeelt a gëtt hei net gewisen.",
    "software": "Software: Dyson-Nestbox, fräi Software ënner der Open-Source-Lizenz vun der Europäescher Unioun (EUPL-1.2).",
    "stores": "Wat Dyson-Nestbox späichert",
    "no_legal": "Fir dës Installatioun gëtt et keen Impressum.",
    "h_tracking": "Keen Tracking",
    "tracking": "Keng Reklammen, keng Statistiken, keng Scripten, Schrëften oder Trackere vun Drëtten. Et gëtt nëmmen ee Cookie benotzt, fir datt Dir ugemellt bleift.",
    "h_rights": "Är Rechter",
    "title": "Dateschutzerklärung",
    "lead": "Wéi {school} perséinlech Donnéeën an Dyson-Nestbox benotzt, kuerz gesot.",
    "h_controller": "Wien responsabel ass",
    "controller": "{operator} ass de Responsabele fir d’Veraarbechtung vun de perséinlechen Donnéeën an dësem Service.",
    "contact": "Kontakt: {email}",
    "h_basis": "Firwat d’Donnéeë benotzt dierfe ginn",
    "basis": "D’Rechtsgrondlag fir all Notzung{ref} steet an der Dateschutzerklärung vun der Schoul.",
    "basis_link": "D’Dateschutzerklärung vun der Schoul liesen",
    "basis_ask": "Frot d’Schoul dono.",
    "consent": "Fotoen, Videoen a Stëmmopname vun engem Kand ginn nëmme mam Accord vun den Eltere benotzt. D’Eltere kënnen en zu all Moment an Dyson-Nestbox zeréckzéien.",
    "h_kept": "Wéi laang Donnéeë gehale ginn",
    "kept_intro": "Fir all Element gëtt et en Datum, op deem et geläscht gëtt.",
    "kept_messages": "Messagë ginn no {n} Deeg geläscht.",
    "kept_staff": "De Kont vun engem Member vum Personal gëtt {n} Deeg nom Depart geläscht.",
    "kept_work": "D’Aarbechte vun engem Kand gi gehalen, bis den Download-Link vum Enn vum Schouljoer ofleeft, an da geläscht.",
    "kept_log": "Den Aktivitéitsprotokoll gëtt no 12 Méint geläscht.",
    "kept_backups": "Verschlësselt Sécherunge gi {n} Deeg gehalen.",
    "kept_more": "Déi ganz Lëscht, Element fir Element:",
    "rights": "Dir hutt d’Recht op Zougang zu Ären Donnéeën, op Berichtegung an op Läschung{more}. Schreift der Schoul.",
    "complain": "Dir kënnt och eng Plainte maachen bei der Kontrollautoritéit fir den Dateschutz{who}.",
    "open_app": "Dyson-Nestbox opmaachen",
    "gdpr": "RGPD",
    "ref_art": " ({law} Art. {n})",
    "more_art": ", an déi aner Rechter aus den Artikelen 15 bis 21 vum {law}",
    "who_named": ": {name}",
    "who_regional": " vun Ärem Bundesland",
    "who_country": " vun Ärem Land",
    "ref_law": " ({law})",
    "more_law": ", an déi aner Rechter aus dem Gesetz ({law})"
  },
  "pt": {
    "legal": "Informação legal",
    "publisher": "Editor",
    "director": "Diretor da publicação",
    "contact_label": "Contacto",
    "host": "Alojamento",
    "school": "Escola e responsável pelo tratamento",
    "anonymous": "Este serviço é publicado a título não profissional. Como a lei permite, a identidade do editor foi comunicada ao alojamento e não é mostrada aqui.",
    "software": "Software: Dyson-Nestbox, software livre sob a Licença Pública da União Europeia (EUPL-1.2).",
    "stores": "O que o Dyson-Nestbox guarda",
    "no_legal": "Esta instalação não tem informação legal.",
    "h_tracking": "Sem acompanhamento",
    "tracking": "Sem publicidade, sem estatísticas, sem scripts, tipos de letra ou rastreadores de terceiros. É usado um único cookie, para manter a sessão iniciada.",
    "h_rights": "Os seus direitos",
    "title": "Aviso de privacidade",
    "lead": "Como {school} utiliza os dados pessoais no Dyson-Nestbox, em resumo.",
    "h_controller": "Quem é responsável",
    "controller": "{operator} é o responsável pelo tratamento dos dados pessoais deste serviço.",
    "contact": "Contacto: {email}",
    "h_basis": "Porque é que os dados podem ser utilizados",
    "basis": "A base legal de cada utilização{ref} consta do aviso de privacidade da escola.",
    "basis_link": "Ler o aviso de privacidade da escola",
    "basis_ask": "Peça-o à escola.",
    "consent": "As fotografias, os vídeos e as gravações da voz de uma criança só são utilizados com o consentimento dos pais. Os pais podem retirá-lo a qualquer momento no Dyson-Nestbox.",
    "h_kept": "Durante quanto tempo os dados são guardados",
    "kept_intro": "Cada elemento tem uma data de eliminação.",
    "kept_messages": "As mensagens são eliminadas após {n} dias.",
    "kept_staff": "A conta de um membro do pessoal é eliminada {n} dias após a sua saída.",
    "kept_work": "O trabalho de um aluno é guardado até expirar a ligação de transferência do fim do ano, e depois eliminado.",
    "kept_log": "O registo de atividade é eliminado após 12 meses.",
    "kept_backups": "As cópias de segurança cifradas são guardadas durante {n} dias.",
    "kept_more": "A lista completa, elemento a elemento:",
    "rights": "Tem o direito de acesso aos seus dados, de retificação e de apagamento{more}. Escreva à escola.",
    "complain": "Pode também apresentar reclamação à autoridade de controlo da proteção de dados{who}.",
    "open_app": "Abrir o Dyson-Nestbox",
    "gdpr": "RGPD",
    "ref_art": " ({law} art. {n})",
    "more_art": ", e os outros direitos dos artigos 15 a 21 do {law}",
    "who_named": ": {name}",
    "who_regional": " do seu estado federado",
    "who_country": " do seu país",
    "ref_law": " ({law})",
    "more_law": ", e os outros direitos previstos na lei ({law})"
  },
  "it": {
    "legal": "Note legali",
    "publisher": "Editore",
    "director": "Direttore della pubblicazione",
    "contact_label": "Contatto",
    "host": "Hosting",
    "school": "Scuola e titolare del trattamento",
    "anonymous": "Questo servizio è pubblicato a titolo non professionale. Come consente la legge, l’identità dell’editore è stata comunicata all’hosting e non è mostrata qui.",
    "software": "Software: Dyson-Nestbox, software libero con licenza pubblica dell’Unione europea (EUPL-1.2).",
    "stores": "Cosa conserva Dyson-Nestbox",
    "no_legal": "Questa installazione non ha note legali.",
    "h_tracking": "Nessun tracciamento",
    "tracking": "Niente pubblicità, statistiche, script, caratteri o tracciatori di terzi. Si usa un solo cookie, per mantenerti connesso.",
    "h_rights": "I tuoi diritti",
    "title": "Informativa sulla privacy",
    "lead": "Come {school} usa i dati personali in Dyson-Nestbox, in breve.",
    "h_controller": "Chi è responsabile",
    "controller": "{operator} è il titolare del trattamento dei dati personali di questo servizio.",
    "contact": "Contatto: {email}",
    "h_basis": "Perché i dati possono essere usati",
    "basis": "La base giuridica di ogni uso{ref} è indicata nell’informativa sulla privacy della scuola.",
    "basis_link": "Leggi l’informativa sulla privacy della scuola",
    "basis_ask": "Chiedila alla scuola.",
    "consent": "Le foto, i video e le registrazioni della voce di un bambino sono usati solo con il consenso dei genitori. I genitori possono ritirarlo in qualsiasi momento in Dyson-Nestbox.",
    "h_kept": "Per quanto tempo sono conservati i dati",
    "kept_intro": "Ogni elemento ha una data di cancellazione.",
    "kept_messages": "I messaggi vengono cancellati dopo {n} giorni.",
    "kept_staff": "L’account di un membro del personale viene cancellato {n} giorni dopo che ha lasciato la scuola.",
    "kept_work": "I lavori di un alunno sono conservati fino alla scadenza del link di download di fine anno, poi cancellati.",
    "kept_log": "Il registro delle attività viene cancellato dopo 12 mesi.",
    "kept_backups": "I backup cifrati sono conservati per {n} giorni.",
    "kept_more": "L’elenco completo, elemento per elemento:",
    "rights": "Hai il diritto di accesso ai tuoi dati, di rettifica e di cancellazione{more}. Scrivi alla scuola.",
    "complain": "Puoi anche presentare reclamo all’autorità di controllo per la protezione dei dati{who}.",
    "open_app": "Apri Dyson-Nestbox",
    "gdpr": "GDPR",
    "ref_art": " ({law} art. {n})",
    "more_art": ", e gli altri diritti degli articoli da 15 a 21 del {law}",
    "who_named": ": {name}",
    "who_regional": " del tuo Land",
    "who_country": " del tuo paese",
    "ref_law": " ({law})",
    "more_law": ", e gli altri diritti previsti dalla legge ({law})"
  }
};

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fill = (s, vars = {}) => s.replace(/\{(\w+)\}/g, (_, k) => esc(vars[k] ?? ''));
/** The language of a public page: the one asked for, else the school's, else English. */
export const pageLang = (asked, school) => (PAGE_LANGS.includes(asked) ? asked : PAGE_LANGS.includes(school?.default_lang) ? school.default_lang : 'en');
const safeUrl = (u) => { try { const x = new URL(String(u)); return x.protocol === 'https:' ? x.href : ''; } catch { return ''; } };
const safeMail = (m) => (/^[^\s<>"@]+@[^\s<>"@]+\.[^\s<>"@]+$/.test(String(m || '')) ? String(m) : '');

function page(lang, title, body, other, extra = '') {
  const langs = PAGE_LANGS.map((l) => (l === lang ? `<strong>${l.toUpperCase()}</strong>` : `<a href="?lang=${l}${extra}" lang="${l}" hreflang="${l}">${l.toUpperCase()}</a>`)).join(' · ');
  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)} – Dyson-Nestbox</title>
<link rel="stylesheet" href="/css/app.css">
<link rel="stylesheet" href="/css/styles.css">
</head>
<body>
<main class="stack narrow">
<p class="small muted">${langs}</p>
${body}
<p class="small"><a href="${other.href}${extra}">${esc(other.label)}</a> · <a href="/">${esc(T[lang].open_app)}</a></p>
</main>
</body>
</html>
`;
}

/** 1.38.0: the three sentences that depend on the school's country (server/countries.js): where the law names the
 *  legal basis, which rights it gives, and who to complain to. Nothing is named for "another country". */
export function countryWords(L, c) {
  const law = c.law.gdpr && c.law.name === 'GDPR' ? L.gdpr : c.law.name;
  const put = (t, vars) => t.replace(/\{(\w+)\}/g, (_, k) => esc(vars[k] ?? ''));
  // The GDPR's article numbers are the same wherever it applies. Another law is named without section numbers:
  // the page must not quote a number that a later amendment has moved.
  const ref = c.law.gdpr ? put(L.ref_art, { law, n: 6 }) : law ? put(L.ref_law, { law }) : '';
  const more = c.law.gdpr ? put(L.more_art, { law }) : law ? put(L.more_law, { law }) : '';
  const a = c.authority || {};
  const who = a.name ? put(L.who_named, { name: a.site ? `${a.name} (${a.site})` : a.name }) : a.regional ? esc(L.who_regional) : esc(L.who_country);
  return { basis: esc(L.basis).replace('{ref}', ref), rights: esc(L.rights).replace('{more}', more), complain: esc(L.complain).replace('{who}', who) };
}

/** /privacy: the short privacy notice of one school, as a page any reader or checker can read. */
export function privacyPage(cfg, school, lang, extra = '') {
  const L = T[lang] || T.en;
  const name = school?.name || 'Dyson-Nestbox';
  const operator = school?.operator || name;
  const mail = safeMail(school?.contact_email);
  const notice = safeUrl(school?.privacy_url);
  const li = (s) => `<li>${s}</li>`;
  const W = countryWords(L, countryOf(cfg, school));
  const body = `<h1>${esc(L.title)}</h1>
<p class="lead">${fill(L.lead, { school: name })}</p>
<h2>${esc(L.h_controller)}</h2>
<p>${fill(L.controller, { operator })}${mail ? ' ' + L.contact.replace('{email}', `<a href="mailto:${esc(mail)}">${esc(mail)}</a>`) : ''}</p>
<h2>${esc(L.h_basis)}</h2>
<p>${W.basis} ${notice ? `<a href="${esc(notice)}" rel="noopener noreferrer">${esc(L.basis_link)}</a>` : esc(L.basis_ask)}</p>
<p>${esc(L.consent)}</p>
<h2>${esc(L.h_kept)}</h2>
<p>${esc(L.kept_intro)}</p>
<ul>
${[fill(L.kept_messages, { n: school?.message_retention_days ?? 365 }), fill(L.kept_staff, { n: school?.staff_grace_days ?? 30 }), esc(L.kept_work), esc(L.kept_log), fill(L.kept_backups, { n: cfg.backupDays })].map(li).join('\n')}
</ul>
<p>${esc(L.kept_more)} <a href="/#/privacy">${esc(L.stores)}</a></p>
<h2>${esc(L.h_rights)}</h2>
<p>${W.rights}</p>
<p>${W.complain}</p>
<h2>${esc(L.h_tracking)}</h2>
<p>${esc(L.tracking)}</p>`;
  return page(lang, L.title, body, { href: `/legal?lang=${lang}`, label: L.legal }, extra);
}

/** /legal: the legal notice of the installation (the school's own details where its admin gave them), or null when there is none. */
export function legalPage(cfg, school, lang, extra = '') {
  const L = T[lang] || T.en;
  const N = legalFor(cfg, school);
  // 1.49.0: some hosts publish no phone number (their legal notice gives a registration number and a contact page):
  // the phone sign is shown only before something that reads as a phone number.
  const hostContact = (v) => (v ? (/^[+(\d][\d\s().\/-]*$/.test(v) ? '☎ ' + v : v) : '');
  if (!N.hostName) return null;
  const mail = safeMail(N.email || school?.contact_email);
  const row = (label, ...v) => (v.some(Boolean) ? `<p><strong>${esc(label)}</strong><br>${v.filter(Boolean).map(esc).join('<br>')}</p>` : '');
  const body = `<h1>${esc(L.legal)}</h1>
<p class="small muted">${esc(cfg.baseUrl)}</p>
${N.publisher ? row(L.publisher, N.publisher, N.address, N.phone ? '☎ ' + N.phone : '') + row(L.director, N.director) : `<p>${esc(L.anonymous)}</p>`}
${mail ? `<p><strong>${esc(L.contact_label)}</strong><br><a href="mailto:${esc(mail)}">${esc(mail)}</a></p>` : ''}
${row(L.host, N.hostName, N.hostAddress, hostContact(N.hostPhone))}
${school?.operator ? row(L.school, school.name, school.operator !== school.name ? school.operator : '') : ''}
<p class="small">${esc(L.software)}</p>`;
  return page(lang, L.legal, body, { href: `/privacy?lang=${lang}`, label: L.title }, extra);
}

/** The same page when there is no legal notice: said plainly, with status 404. */
export function noLegalPage(lang, extra = '') {
  const L = T[lang] || T.en;
  return page(lang, L.legal, `<h1>${esc(L.legal)}</h1>\n<p>${esc(L.no_legal)}</p>`, { href: `/privacy?lang=${lang}`, label: L.title }, extra);
}
