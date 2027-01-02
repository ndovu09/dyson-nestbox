// Data lifecycle: Hatch packs, year end, timed deletion, reminders and backups.
//
// DEBUGGING: sweep() (hourly) deletes what has reached its retention period and returns counts per school;
// run it by hand with deploy/nestbox-cli.sh sweep to see what it would remove next.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import fs from 'node:fs';
import { sweepForms, KEEP_DAYS } from './routes/forms.js';
import { sweepHomeReading } from './routes/homereading.js';
import { sweepTranslations } from './routes/translate.js';
import { sweepRooms } from './routes/rooms.js';
import { sweepClubs } from './routes/clubs.js';
import { sweepPraise } from './routes/seating.js';
import path from 'node:path';
import { backupFiles } from './backup.js';
import { ZipWriter } from './zip.js';
import { now, addDays } from './db.js';
import { randomToken, sha256, encrypt, decrypt } from './security.js';
import { compose, tr } from './mail.js';
import { pupilName, cleanAccess } from './perms.js';
import { masteryLevels } from './routes/times.js';
import { standardInfo } from './routes/standards.js';
import { feedbackFileIds, parsePins } from './routes/work.js';
import { esc } from './markdown.js';
import { postIssues } from './consent.js';
import { sweepFullCopies } from './routes/yearbook.js';
import { forgetReserver } from './library/reserve.js';

const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'audio/webm': 'webm', 'audio/ogg': 'ogg', 'audio/mp4': 'm4a', 'audio/mpeg': 'mp3', 'audio/wav': 'wav', 'video/mp4': 'mp4', 'video/webm': 'webm', 'video/quicktime': 'mov', 'application/pdf': 'pdf', 'image/svg+xml': 'svg' };

const VIEWER_TEXT = {
  en: { title: 'My nest', work: 'Work', feedback: 'Feedback', quizzes: 'Quizzes', score: 'Score', task: 'Task', made: 'Made with Dyson-Nestbox', note: 'This pack belongs to your family. Nothing in it is online, so you can keep it safely on your own computer.', none: 'Nothing here yet.', spelling: 'Spelling', best: 'Best test', games: 'Games played', practice: 'Practice', updated: 'Last practised', times: 'Times tables', speed: 'Best speed (right answers a minute)', known: 'Facts known well', tricky: 'Still tricky', goals: 'Learning goals', proud: 'Proud of this', marks: 'Teacher’s marks', reading: 'Reading aloud', wpm: 'words read correctly a minute', book: 'Book of the year – open it and print it or save it as a PDF', proudest: 'My proudest work', allwork: 'All my work', listen: 'Recording in the media folder', year: 'School year', levels: ['Not yet', 'Working towards', 'Met', 'Exceeding'], ican: 'I can', reflect: ['Not yet', 'Nearly', 'Yes, I can'], nextStep: 'Next step', family: 'From my family', hearts: 'hearts from my family', recorded: 'Recording – listen to it in Dyson-Nestbox', range: 'Work from {from} to {to}', library: 'Books I borrowed from the school library' },
  fr: { title: 'Mon nid', work: 'Travaux', feedback: 'Commentaires', quizzes: 'Quiz', score: 'Score', task: 'Consigne', made: 'Créé avec Dyson-Nestbox', note: 'Ce pack appartient à votre famille. Rien n’est en ligne : vous pouvez le garder en sécurité sur votre ordinateur.', none: 'Rien pour l’instant.', spelling: 'Orthographe', best: 'Meilleur test', games: 'Jeux joués', practice: 'Entraînement', updated: 'Dernier entraînement', times: 'Tables de multiplication', speed: 'Meilleure vitesse (bonnes réponses par minute)', known: 'Calculs bien connus', tricky: 'Encore difficiles', goals: 'Objectifs d’apprentissage', proud: 'J’en suis fier', marks: 'Annotations de l’enseignant', reading: 'Lecture à voix haute', wpm: 'mots lus correctement par minute', book: 'Livre de l’année – à ouvrir puis imprimer ou enregistrer en PDF', proudest: 'Mes travaux préférés', allwork: 'Tous mes travaux', listen: 'Enregistrement dans le dossier media', year: 'Année scolaire', levels: ['Pas encore', 'En progrès', 'Atteint', 'Dépassé'], ican: 'Je sais', reflect: ['Pas encore', 'Presque', 'Oui, je sais'], nextStep: 'Prochaine étape', family: 'De ma famille', hearts: 'cœurs de ma famille', recorded: 'Enregistrement – à écouter dans Dyson-Nestbox', range: 'Travaux du {from} au {to}', library: 'Livres empruntés à la bibliothèque de l’école' },
  de: { title: 'Mein Nest', work: 'Arbeiten', feedback: 'Rückmeldungen', quizzes: 'Quiz', score: 'Punkte', task: 'Aufgabe', made: 'Erstellt mit Dyson-Nestbox', note: 'Dieses Paket gehört Ihrer Familie. Nichts davon ist online – Sie können es sicher auf Ihrem Computer aufbewahren.', none: 'Noch nichts hier.', spelling: 'Rechtschreibung', best: 'Bester Test', games: 'Gespielte Spiele', practice: 'Üben', updated: 'Zuletzt geübt', times: 'Einmaleins', speed: 'Beste Geschwindigkeit (richtige Antworten pro Minute)', known: 'Gut gekonnte Aufgaben', tricky: 'Noch schwierig', goals: 'Lernziele', proud: 'Darauf bin ich stolz', marks: 'Anmerkungen der Lehrkraft', reading: 'Vorlesen', wpm: 'richtig gelesene Wörter pro Minute', book: 'Jahresbuch – öffnen und drucken oder als PDF speichern', proudest: 'Meine liebsten Arbeiten', allwork: 'Alle meine Arbeiten', listen: 'Aufnahme im Ordner media', year: 'Schuljahr', levels: ['Noch nicht', 'Auf dem Weg', 'Erreicht', 'Übertroffen'], ican: 'Ich kann', reflect: ['Noch nicht', 'Fast', 'Ja, ich kann es'], nextStep: 'Nächster Schritt', family: 'Von meiner Familie', hearts: 'Herzen von meiner Familie', recorded: 'Aufnahme – in Dyson-Nestbox anhören', range: 'Arbeiten vom {from} bis {to}', library: 'Bücher aus der Schulbibliothek' },
  lb: { title: 'Mäin Nascht', work: 'Aarbechten', feedback: 'Feedback', quizzes: 'Quizzen', score: 'Punkten', task: 'Aufgab', made: 'Gemaach mat Dyson-Nestbox', note: 'Dëse Pak gehéiert Ärer Famill. Näischt dovun ass online – Dir kënnt en sécher op Ärem Computer halen.', none: 'Nach näischt hei.', spelling: 'Rechtschreiwung', best: 'Beschten Test', games: 'Gespillt Spiller', practice: 'Üben', updated: 'Fir d’lescht geüübt', times: 'Eemol-Eens', speed: 'Bescht Vitess (richteg Äntwerten an der Minutt)', known: 'Gutt gekonnt Rechnungen', tricky: 'Nach schwiereg', goals: 'Léierziler', proud: 'Do sinn ech stolz drop', marks: 'Notizen vum Enseignant', reading: 'Virliesen', wpm: 'richteg gelies Wierder an der Minutt', book: 'Joresbuch – opmaachen an drécken oder als PDF späicheren', proudest: 'Meng léifsten Aarbechten', allwork: 'All meng Aarbechten', listen: 'Opnam am Dossier media', year: 'Schouljoer', levels: ['Nach net', 'Um Wee', 'Erreecht', 'Iwwertraff'], ican: 'Ech kann', reflect: ['Nach net', 'Bal', 'Jo, ech kann et'], nextStep: 'Nächste Schrëtt', family: 'Vu menger Famill', hearts: 'Häerzer vu menger Famill', recorded: 'Opnam – an Dyson-Nestbox lauschteren', range: 'Aarbechten vum {from} bis {to}', library: 'Bicher aus der Schoulbibliothéik' },
  pt: { title: 'O meu ninho', work: 'Trabalhos', feedback: 'Comentários', quizzes: 'Questionários', score: 'Pontuação', task: 'Tarefa', made: 'Feito com o Dyson-Nestbox', note: 'Este pack pertence à sua família. Nada nele está online, por isso pode guardá-lo em segurança no seu próprio computador.', none: 'Ainda não há nada aqui.', spelling: 'Ortografia', best: 'Melhor teste', games: 'Jogos jogados', practice: 'Treino', updated: 'Treinado pela última vez', times: 'Tabuada', speed: 'Melhor velocidade (respostas certas por minuto)', known: 'Contas bem sabidas', tricky: 'Ainda difíceis', goals: 'Objetivos de aprendizagem', proud: 'Tenho orgulho disto', marks: 'Avaliação do professor', reading: 'Leitura em voz alta', wpm: 'palavras lidas corretamente por minuto', book: 'Livro do ano – abra-o e imprima-o ou guarde-o em PDF', proudest: 'Os trabalhos de que tenho mais orgulho', allwork: 'Todos os meus trabalhos', listen: 'Gravação na pasta media', year: 'Ano letivo', levels: ['Ainda não', 'Em progresso', 'Atingido', 'Superado'], ican: 'Eu sei', reflect: ['Ainda não', 'Quase', 'Sim, eu sei'], nextStep: 'Próximo passo', family: 'Da minha família', hearts: 'corações da minha família', recorded: 'Gravação – ouça-a no Dyson-Nestbox', range: 'Trabalhos de {from} a {to}', library: 'Livros que requisitei na biblioteca da escola' },
  it: { title: 'Il mio nido', work: 'Lavori', feedback: 'Commenti', quizzes: 'Quiz', score: 'Punteggio', task: 'Compito', made: 'Fatto con Dyson-Nestbox', note: 'Questo pack appartiene alla vostra famiglia. Niente qui è online, quindi potete conservarlo al sicuro sul vostro computer.', none: 'Ancora niente qui.', spelling: 'Ortografia', best: 'Miglior test', games: 'Partite giocate', practice: 'Esercizi', updated: 'Ultimo esercizio', times: 'Tabelline', speed: 'Velocità migliore (risposte giuste al minuto)', known: 'Tabelline sapute bene', tricky: 'Ancora difficili', goals: 'Obiettivi di apprendimento', proud: 'Ne sono fiero', marks: 'Valutazione dell’insegnante', reading: 'Lettura ad alta voce', wpm: 'parole lette correttamente al minuto', book: 'Libro dell’anno – aprilo e stampalo o salvalo in PDF', proudest: 'I lavori di cui sono più fiero', allwork: 'Tutti i miei lavori', listen: 'Registrazione nella cartella media', year: 'Anno scolastico', levels: ['Non ancora', 'In corso', 'Raggiunto', 'Superato'], ican: 'So', reflect: ['Non ancora', 'Quasi', 'Sì, lo so'], nextStep: 'Prossimo passo', family: 'Dalla mia famiglia', hearts: 'cuori dalla mia famiglia', recorded: 'Registrazione – ascoltala in Dyson-Nestbox', range: 'Lavori dal {from} al {to}', library: 'Libri presi in prestito dalla biblioteca della scuola' },
};

function viewerHtml(data, lang) {
  const json = JSON.stringify({ data, text: VIEWER_TEXT, lang }).replace(/</g, '\\u003c');
  return `<!doctype html>
<html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Dyson-Nestbox – ${data.pupil.replace(/[<>&"]/g, '')}</title>
<style>
body{margin:0;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;background:#FFF4DE;color:#3B2414}
header{background:#7E4828;color:#fff;padding:20px}header h1{margin:0;font-size:26px}header p{margin:4px 0 0;opacity:.9}
nav{display:flex;gap:6px;padding:10px 20px;background:#F3E3C3}nav button{border:0;background:#fff;border-radius:8px;padding:8px 12px;font-size:15px;cursor:pointer}nav button.on{background:#3B2414;color:#fff}
main{max-width:860px;margin:0 auto;padding:20px}.card{background:#fff;border-radius:14px;padding:16px;margin:0 0 16px;box-shadow:0 1px 2px rgba(0,0,0,.08)}
.meta{font-size:13px;color:#7a6250}.media img,.media video{max-width:100%;border-radius:10px;display:block;margin:8px 0}.media audio{width:100%;margin:8px 0}
.fb{background:#FFF4DE;border-radius:10px;padding:8px 12px;margin-top:8px}.note{font-size:14px;color:#7a6250}h2{font-size:20px}
.body{white-space:pre-wrap}footer{text-align:center;padding:20px;font-size:13px;color:#7a6250}
</style></head><body>
<header><h1 id="h"></h1><p id="sub"></p></header>
<nav id="langs"></nav>
<main id="m"></main><footer id="f"></footer>
<script type="application/json" id="d">${json}</script>
<script>
(function(){var all=JSON.parse(document.getElementById('d').textContent);var d=all.data,lang=all.lang;
function T(k){return (all.text[lang]||all.text.en)[k];}
function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e;}
function fmt(s){try{return new Date(s).toLocaleDateString(lang==='lb'?'lb-LU':lang,{year:'numeric',month:'long',day:'numeric'});}catch(e){return s;}}
function media(f){if(/^image/.test(f.mime)){var i=el('img');i.src=f.path;i.alt='';return i;}if(/^audio/.test(f.mime)){var a=el('audio');a.controls=true;a.src=f.path;return a;}if(/^video/.test(f.mime)){var v=el('video');v.controls=true;v.src=f.path;v.setAttribute('playsinline','');return v;}var l=el('a',null,f.name||f.path);l.href=f.path;return l;}
function render(){document.documentElement.lang=lang;document.getElementById('h').textContent=d.avatar+' '+d.pupil+' – '+T('title');document.getElementById('sub').textContent=d.school+' · '+d.classes.join(', ')+' · '+fmt(d.created);
var nav=document.getElementById('langs');nav.innerHTML='';['en','fr','de','lb','pt','it'].forEach(function(l){var b=el('button',l===lang?'on':'',l.toUpperCase());b.onclick=function(){lang=l;render();};nav.appendChild(b);});
var m=document.getElementById('m');m.innerHTML='';var n=el('p','note',T('note'));m.appendChild(n);
m.appendChild(el('h2',null,T('work')));if(!d.posts.length)m.appendChild(el('p',null,T('none')));
var bk=el('p','note');var bl=el('a',null,'📖 '+T('book'));bl.href='book.html';bk.appendChild(bl);m.insertBefore(bk,m.children[1]||null);
d.posts.forEach(function(p){var c=el('div','card');c.appendChild(el('div','meta',(p.starred?'⭐ '+T('proud')+' · ':'')+fmt(p.date)+(p.task?' · '+T('task')+': '+p.task:'')));if(p.body)c.appendChild(el('p','body',p.body));var md=el('div','media');p.files.forEach(function(f){md.appendChild(media(f));});c.appendChild(md);
if(p.ican||p.reflection!=null)c.appendChild(el('p',null,'🎯 '+(p.ican?T('ican')+' '+p.ican:'')+(p.reflection!=null?' – '+['🤔','🙂','😀'][p.reflection]+' '+T('reflect')[p.reflection]:'')));
(p.family||[]).forEach(function(x){var b=el('div','fb');b.appendChild(el('div','meta','💛 '+T('family')+' · '+x.from));b.appendChild(el('div',null,x.body));c.appendChild(b);});if(p.hearts)c.appendChild(el('div','meta','❤️ '+p.hearts+' '+T('hearts')));
p.feedback.forEach(function(f){var b=el('div','fb');b.appendChild(el('div','meta',(f.nextStep?'👣 '+T('nextStep'):T('feedback'))+' · '+f.from));if(f.sticker||f.body)b.appendChild(el('div',null,(f.sticker?f.sticker+' ':'')+(f.body||'')));if(f.audio)b.appendChild(media(f.audio));if(f.overlay){b.appendChild(el('div','meta',T('marks')));b.appendChild(media(f.overlay));}(f.pins||[]).forEach(function(n){b.appendChild(el('div',null,n.n+'. '+(n.text||'')));if(n.audio)b.appendChild(media(n.audio));});c.appendChild(b);});m.appendChild(c);});
if(d.reading&&d.reading.length){m.appendChild(el('h2',null,T('reading')));d.reading.forEach(function(r){var c=el('div','card');c.appendChild(el('strong',null,r.title));c.appendChild(el('div','meta',fmt(r.date)+(r.wcpm!=null?' · '+r.wcpm+' '+T('wpm'):'')));if(r.note)c.appendChild(el('p',null,r.note));if(r.audio)c.appendChild(media(r.audio));m.appendChild(c);});}
if(d.quizzes.length){m.appendChild(el('h2',null,T('quizzes')));d.quizzes.forEach(function(q){var c=el('div','card');c.appendChild(el('strong',null,q.title));c.appendChild(el('div','meta',fmt(q.date)+' · '+T('score')+': '+q.score+' / '+q.max));m.appendChild(c);});}
if(d.library&&d.library.length){m.appendChild(el('h2',null,T('library')));var lu=el('ul');var rv={};(d.reviews||[]).forEach(function(r){rv[r.title]=r;});d.library.forEach(function(b){var r=rv[b.title];lu.appendChild(el('li',null,b.title+(b.author?' – '+b.author:'')+' · '+fmt(b.borrowed)+(r?' · '+'★★★★★'.slice(0,r.stars)+(r.review?' “'+r.review+'”':''):'')));});m.appendChild(lu);}if(d.spelling&&d.spelling.length){m.appendChild(el('h2',null,T('spelling')));d.spelling.forEach(function(s){var c=el('div','card');c.appendChild(el('strong',null,s.title));c.appendChild(el('div','meta',(s.week?fmt(s.week)+' · ':'')+(s.best?T('best')+': '+s.best.score+' / '+s.best.max+' · ':'')+T('games')+': '+s.games));c.appendChild(el('p',null,s.words.join(' · ')));m.appendChild(c);});}
if(d.practice&&d.practice.length){m.appendChild(el('h2',null,T('practice')));d.practice.forEach(function(p){var c=el('div','card');c.appendChild(el('strong',null,p.app));var parts=[];for(var k in p.summary)parts.push(k+': '+p.summary[k]);if(parts.length)c.appendChild(el('p',null,parts.join(' · ')));c.appendChild(el('div','meta',T('updated')+': '+fmt(p.updated)));m.appendChild(c);});}
if(d.goals&&d.goals.length){m.appendChild(el('h2',null,T('goals')));var gc=el('div','card');d.goals.forEach(function(g){var p=el('p',null,(g.code?g.code+' – ':'')+g.text);p.appendChild(el('div','meta',T('levels')[g.level]+(g.task?' · '+g.task:'')+' · '+fmt(g.date)));gc.appendChild(p);});m.appendChild(gc);}
if(d.times){m.appendChild(el('h2',null,T('times')));var tc=el('div','card');tc.appendChild(el('div','meta',T('games')+': '+d.times.games+' · '+T('speed')+': '+d.times.bestRate+' · '+T('known')+': '+d.times.known));if(d.times.tricky.length)tc.appendChild(el('p',null,T('tricky')+': '+d.times.tricky.join(', ')));m.appendChild(tc);}
document.getElementById('f').textContent='🐔 '+T('made');}
render();})();
</script></body></html>`;
}

// The book of the year (1.0.0): one printable page per piece of work, proudest work first.
// Plain HTML with print styles, no scripts: open it and print, or "save as PDF".
export function bookHtml(d, lang) {
  const T = (k) => (VIEWER_TEXT[lang] || VIEWER_TEXT.en)[k];
  const LB_MONTHS = ['Januar', 'Februar', 'Mäerz', 'Abrëll', 'Mee', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
  const fmt = (iso) => {
    try {
      const d = new Date(String(iso).length === 10 ? iso + 'T12:00:00' : iso);
      if (lang === 'lb') return `${d.getDate()}. ${LB_MONTHS[d.getMonth()]} ${d.getFullYear()}`; // not every system knows Luxembourgish month names
      return d.toLocaleDateString({ fr: 'fr-LU', de: 'de-LU', pt: 'pt-PT', it: 'it-IT' }[lang] || 'en-GB', { year: 'numeric', month: 'long', day: 'numeric' });
    } catch { return iso; }
  };
  const pic = (f, marks) => {
    const overlay = marks.find((m) => m.target === f.path && m.overlay);
    const pins = marks.filter((m) => m.target === f.path).flatMap((m) => m.pins);
    return `<figure class="pic"><img src="${esc(f.path)}" alt="">${overlay ? `<img class="over" src="${esc(overlay.overlay.path)}" alt="">` : ''}${pins.map((n) => `<span class="pin" style="left:${n.x * 100}%;top:${n.y * 100}%">${n.n}</span>`).join('')}</figure>`;
  };
  const one = (p) => {
    const marks = p.feedback.filter((f) => f.target);
    const imgs = p.files.filter((f) => /^image\//.test(f.mime)).map((f) => pic(f, marks)).join('');
    const others = p.files.filter((f) => !/^image\//.test(f.mime)).map((f) => `<p class="small">${/^audio/.test(f.mime) ? '🎤' : /^video/.test(f.mime) ? '🎬' : '📄'} ${d.live ? esc(f.mime.startsWith('application/') ? f.name || '' : T('recorded')) : `${esc(T('listen'))}: ${esc(f.path)}`}</p>`).join('');
    const fb = p.feedback.map((f) => ({ next: f.nextStep, text: [f.sticker, f.body, ...f.pins.map((n) => n.text ? `${n.n}. ${n.text}` : '')].filter(Boolean).join(' ') })).filter((x) => x.text);
    const reflect = p.ican || p.reflection != null ? `<p class="reflect">🎯 ${p.ican ? esc(T('ican') + ' ' + p.ican) : ''}${p.reflection != null ? ` – ${['🤔', '🙂', '😀'][p.reflection]} ${esc(T('reflect')[p.reflection])}` : ''}</p>` : '';
    const family = (p.family || []).map((x) => `<p>💛 ${esc(x.body)} <span class="small">– ${esc(x.from)}</span></p>`).join('') + (p.hearts ? `<p class="small">❤️ ${p.hearts} ${esc(T('hearts'))}</p>` : '');
    return `<section class="page"><p class="meta">${p.starred ? '⭐ ' : ''}${esc(fmt(p.date))}${p.task ? ' · ' + esc(p.task) : ''}</p>${imgs}${p.body ? `<p class="body">${esc(p.body)}</p>` : ''}${others}${reflect}${fb.length ? `<div class="fb">${fb.map((x) => `<p>${x.next ? '👣 <strong>' + esc(T('nextStep')) + ':</strong>' : '💬'} ${esc(x.text)}</p>`).join('')}</div>` : ''}${family ? `<div class="fam">${family}</div>` : ''}</section>`;
  };
  const proud = d.posts.filter((p) => p.starred);
  return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><title>${esc(d.pupil)} – ${esc(T('title'))}</title>
<style>
@page{size:A4;margin:16mm}body{font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#3B2414;margin:0}
.cover{height:240mm;display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center;page-break-after:always}
.cover .av{font-size:96px}.cover h1{font-size:40px;margin:10px 0}.cover p{font-size:18px;margin:4px}
h2{font-size:26px;page-break-before:always;border-bottom:3px solid #F4A300;padding-bottom:6px}
.page{page-break-inside:avoid;break-inside:avoid;margin:0 0 14mm}.meta{color:#7a6250;font-size:14px}
.pic{position:relative;display:inline-block;margin:6px 0;max-width:100%;min-width:60%}.pic img{width:100%;height:auto;max-height:150mm;object-fit:contain;display:block;border-radius:8px}
.pic img.over{position:absolute;inset:0;width:100%;height:100%;max-height:none;border-radius:0}
.pin{position:absolute;transform:translate(-50%,-50%);background:#D7263D;color:#fff;border-radius:50%;width:22px;height:22px;font-size:13px;display:flex;align-items:center;justify-content:center;font-weight:700}
.body{white-space:pre-wrap;font-size:17px}.fb{background:#FFF4DE;border-radius:8px;padding:6px 12px}.small{font-size:13px;color:#7a6250}
.reflect{font-size:16px}.fam{border-left:4px solid #F4A300;padding:2px 12px;margin-top:6px}
.printbar{max-width:190mm;margin:10px auto;text-align:right;font-size:14px}@media print{.printbar{display:none}}
@media screen{body{background:#eee}.cover,.wrap{background:#fff;max-width:190mm;margin:10px auto;padding:16mm}.cover{height:auto;min-height:200mm}}
</style></head><body>
${d.live ? `<p class="printbar">🖨 Ctrl + P / ⌘ + P</p>` : ''}
<div class="cover"><div class="av">${esc(d.avatar)}</div><h1>${esc(d.pupil)}</h1><p>${esc(d.school)}</p><p>${esc(d.classes.join(', '))}</p><p class="small">${d.range ? esc(T('range').replace('{from}', fmt(d.range.from)).replace('{to}', fmt(d.range.to))) : `${esc(T('year'))} · ${esc(fmt(d.created))}`}</p></div>
<div class="wrap">${proud.length ? `<h2>⭐ ${esc(T('proudest'))}</h2>${proud.map(one).join('')}` : ''}
<h2>${esc(T('allwork'))}</h2>${d.posts.length ? d.posts.map(one).join('') : `<p>${esc(T('none'))}</p>`}
<p class="small">🐔 ${esc(T('made'))}</p></div>
</body></html>`;
}

/** One piece of work for the Hatch pack and the book (files go through addFile). */
function postData(db, p, lang, addFile) {
  const ican = (() => { try { const v = JSON.parse(p.ican || '{}'); return v[lang] || v.en || Object.values(v)[0] || ''; } catch { return ''; } })();
  return {
    date: p.created_at, kind: p.kind, body: p.body, task: p.task || '', starred: !!p.starred,
    files: db.all('SELECT file_id FROM post_files WHERE post_id = ? ORDER BY position', p.id).map((r) => addFile(r.file_id)).filter(Boolean),
    feedback: db.all('SELECT f.*, u.first_name, u.last_name FROM feedback f LEFT JOIN users u ON u.id = f.author_id WHERE f.post_id = ? ORDER BY f.created_at', p.id)
      .map((f) => ({ from: f.first_name ? `${f.first_name} ${f.last_name}`.trim() : '', body: f.body, sticker: f.sticker, audio: addFile(f.audio_file), nextStep: !!f.next_step,
        target: f.target_file ? addFile(f.target_file)?.path ?? null : null, overlay: addFile(f.overlay_file),
        pins: parsePins(f.pins).map((x, i) => ({ n: i + 1, x: x.x, y: x.y, text: x.text || '', audio: addFile(x.audio) })) })),
    // 1.8.0: "I can…" and the pupil's own rating; the family's hearts and approved comments
    ican, reflection: p.reflection ?? null,
    hearts: db.get('SELECT COUNT(*) AS n FROM post_hearts WHERE post_id = ?', p.id).n,
    family: db.all("SELECT c.body, u.first_name, u.last_name FROM post_comments c LEFT JOIN users u ON u.id = c.author_id WHERE c.post_id = ? AND c.status = 'approved' ORDER BY c.created_at", p.id)
      .map((c) => ({ body: c.body, from: c.first_name ? `${c.first_name} ${c.last_name || ''}`.trim() : '' })),
  };
}

/**
 * The book of the year at any time (1.8.0): the work the family can see, between two dates,
 * with pictures loaded from this server (/files/…) by the signed-in reader.
 */
export function liveBookHtml(db, pupil, lang, { from, to } = {}) {
  const school = db.get('SELECT * FROM schools WHERE id = ?', pupil.school_id);
  const classes = db.all('SELECT c.name FROM classes c JOIN class_pupils cp ON cp.class_id = c.id WHERE cp.pupil_id = ?', pupil.id).map((c) => c.name);
  const posts = db.all(`SELECT p.*, a.title AS task, a.ican FROM posts p LEFT JOIN assignments a ON a.id = p.assignment_id
    WHERE p.pupil_id = ? AND p.status = 'approved' AND p.staff_only = 0 AND substr(p.created_at, 1, 10) >= ? AND substr(p.created_at, 1, 10) <= ? ORDER BY p.created_at`, pupil.id, from || '0000', to || '9999')
    .filter((p) => !postIssues(db, school, p).length);
  const fileRef = (id) => {
    if (!id) return null;
    const f = db.get('SELECT id, mime, name FROM files WHERE id = ?', id);
    return f ? { path: `/files/${f.id}`, mime: f.mime, name: f.name } : null;
  };
  return bookHtml({ live: true, range: from || to ? { from: from || posts[0]?.created_at || now(), to: to || now() } : null,
    pupil: pupilName(pupil), avatar: pupil.avatar, school: school?.name || '', classes, created: now(), posts: posts.map((p) => postData(db, p, lang, fileRef)) }, lang);
}

// Build one Hatch pack ZIP for a pupil. Returns the file path.
export function buildPack(app, db, pupil, lang = 'en', demoFiles = null, packDir = null) {
  const school = db.get('SELECT * FROM schools WHERE id = ?', pupil.school_id);
  const classes = db.all('SELECT c.name FROM classes c JOIN class_pupils cp ON cp.class_id = c.id WHERE cp.pupil_id = ?', pupil.id).map((c) => c.name);
  const dir = packDir ?? path.join(app.cfg.dataDir, 'packs', String(pupil.school_id));
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  const out = path.join(dir, randomToken(18) + '.zip');
  const zip = new ZipWriter(out);
  const used = new Map();
  const addFile = (fileId) => {
    if (!fileId) return null;
    if (used.has(fileId)) return used.get(fileId);
    const f = db.get('SELECT * FROM files WHERE id = ?', fileId);
    if (!f) return null;
    const buf = app.files.readAll(f, demoFiles);
    if (!buf) return null;
    const name = `media/${String(used.size + 1).padStart(4, '0')}.${EXT[f.mime] || 'bin'}`;
    zip.add(name, buf, { compress: false });
    const entry = { path: name, mime: f.mime, name: f.name };
    used.set(fileId, entry);
    return entry;
  };
  // Group work showing classmates whose families did not agree to sharing stays out of the pack (1.2.0).
  const posts = db.all("SELECT p.*, a.title AS task, a.ican FROM posts p LEFT JOIN assignments a ON a.id = p.assignment_id WHERE p.pupil_id = ? AND p.status != 'returned' ORDER BY p.created_at", pupil.id)
    .filter((p) => !postIssues(db, school, p).some((k) => k.startsWith('share:')));
  const data = {
    pupil: pupilName(pupil), avatar: pupil.avatar, school: school?.name || '', classes, created: now(), readingSettings: cleanAccess(pupil.access),
    posts: posts.map((p) => postData(db, p, lang, addFile)),
    reading: db.all('SELECT a.*, p.title FROM reading_attempts a JOIN reading_passages p ON p.id = a.passage_id WHERE a.pupil_id = ? ORDER BY a.created_at', pupil.id)
      .map((r) => ({ title: r.title, date: r.created_at, wcpm: r.reviewed_at ? r.wcpm : null, note: r.note || '', audio: addFile(r.audio_file) })),
    quizzes: db.all('SELECT q.title, a.score, a.max, a.created_at FROM quiz_attempts a JOIN quizzes q ON q.id = a.quiz_id WHERE a.pupil_id = ? ORDER BY a.created_at', pupil.id)
      .map((q) => ({ title: q.title, score: q.score, max: q.max, date: q.created_at })),
    spelling: db.all('SELECT DISTINCT l.* FROM spelling_lists l JOIN spelling_attempts a ON a.list_id = l.id WHERE a.pupil_id = ? ORDER BY COALESCE(l.week_of, l.created_at)', pupil.id).map((l) => {
      const best = db.get("SELECT score, max FROM spelling_attempts WHERE list_id = ? AND pupil_id = ? AND mode = 'test' ORDER BY score * 1.0 / MAX(max, 1) DESC, id DESC LIMIT 1", l.id, pupil.id);
      return {
        title: l.title, week: l.week_of, best: best || null,
        games: db.get("SELECT COUNT(*) AS n FROM spelling_attempts WHERE list_id = ? AND pupil_id = ? AND mode != 'test'", l.id, pupil.id).n,
        words: db.all('SELECT word FROM spelling_words WHERE list_id = ? ORDER BY position', l.id).map((w) => w.word),
      };
    }),
    // 1.19.2: words the pupil picked out while reading, and the books they read
    words: db.all('SELECT word, lang, sentence, created_at FROM pupil_words WHERE pupil_id = ? ORDER BY lang, created_at', pupil.id).map((w) => ({ word: w.word, lang: w.lang, sentence: w.sentence, date: w.created_at })),
    books: db.all('SELECT b.title, p.page, p.pages, p.finished_at FROM book_progress p JOIN books b ON b.id = p.book_id WHERE p.pupil_id = ? ORDER BY p.updated_at', pupil.id)
      .map((x) => ({ title: x.title, page: x.page + 1, pages: x.pages, finished: x.finished_at })),
    // 1.20.0: books borrowed from the school library, and the pupil's reviews
    library: db.all(`SELECT t.title, t.author, l.issued_at, l.returned_at FROM lib_loans l JOIN lib_titles t ON t.id = l.title_id WHERE l.borrower_id = ? ORDER BY l.issued_at`, pupil.id)
      .map((x) => ({ title: x.title, author: x.author, borrowed: x.issued_at, returned: x.returned_at })),
    reviews: db.all('SELECT t.title, r.stars, r.body, r.status, r.created_at FROM lib_reviews r JOIN lib_titles t ON t.id = r.title_id WHERE r.user_id = ? ORDER BY r.created_at', pupil.id)
      .map((x) => ({ title: x.title, stars: x.stars, review: x.body, approved: x.status === 'approved', date: x.created_at })),
    practice: db.all('SELECT app, summary, updated_at FROM practice_progress WHERE pupil_id = ? ORDER BY app', pupil.id).map((p) => ({
      app: app.practiceApps?.get(p.app)?.name?.[lang] || app.practiceApps?.get(p.app)?.name?.en || p.app,
      summary: (() => { try { return JSON.parse(p.summary); } catch { return {}; } })(), updated: p.updated_at,
    })),
    // 1.11.0: French practice by skill and week by week (machine-readable, in data.json)
    vocab: app.vocabFor ? (({ skills, errors, known, weekly, checks }) => ({ skills, errors, known, weekly, checks }))(app.vocabFor(db, pupil.id, [])) : null,
    goals: db.all('SELECT standard, level, task_title, marked_at FROM standard_marks WHERE pupil_id = ? ORDER BY marked_at', pupil.id).map((m) => {
      const info = standardInfo(db, pupil.school_id, m.standard);
      return { code: info.code, text: typeof info.text === 'object' ? info.text[lang] || info.text.en : info.text, level: m.level, task: m.task_title, date: m.marked_at };
    }),
    // The parents' choices recorded for this child (dates and answers; no other parent's name).
    consent: db.all('SELECT created_at, source, answers, round FROM consent_records WHERE pupil_id = ? ORDER BY id', pupil.id)
      .map((r) => ({ date: r.created_at, source: r.source, round: r.round, answers: (() => { try { return JSON.parse(r.answers); } catch { return {}; } })() })),
    times: (() => {
      const rows = db.all('SELECT items, rate FROM times_attempts WHERE pupil_id = ? ORDER BY id DESC LIMIT 200', pupil.id);
      if (!rows.length) return null;
      const levels = masteryLevels(rows.slice(0, 120).flatMap((r) => JSON.parse(r.items || '[]')));
      const best = Math.max(0, ...rows.map((r) => r.rate || 0));
      return { games: rows.length, bestRate: best, known: Object.values(levels).filter((v) => v >= 2).length,
        tricky: Object.entries(levels).filter(([, v]) => v === -1).map(([k]) => k.replace('x', ' × ')) };
    })(),
  };
  zip.add('index.html', viewerHtml(data, lang));
  zip.add('book.html', bookHtml(data, lang));
  zip.add('data.json', JSON.stringify({ format: 'dyson-nestbox-hatch-pack', version: 1, ...data }, null, 2));
  zip.add('README.txt', 'Open index.html in any web browser to see this portfolio. book.html is a printable book of the year (print it, or choose "Save as PDF"). data.json holds the same information in a machine-readable format (GDPR Art. 20).\n');
  zip.close();
  app.files.seal(out); // 1.9.0: packs are kept encrypted until they are downloaded or expire
  return out;
}

// Start the pack-then-delete flow for a pupil (year end or leaving mid-year).
export async function startLeaving(app, db, pupil, { days, demoFiles, packDir, sendEmail = true } = {}) {
  const school = db.get('SELECT * FROM schools WHERE id = ?', pupil.school_id);
  const keepDays = days ?? school.download_days;
  const expires = addDays(now(), keepDays);
  const parents = db.all("SELECT u.* FROM parent_links l JOIN users u ON u.id = l.parent_id WHERE l.pupil_id = ? AND u.status IN ('active','invited')", pupil.id);
  const langs = parents.map((p) => p.lang);
  const file = buildPack(app, db, pupil, langs[0] || school.default_lang, demoFiles, packDir);
  const tokens = [];
  for (const parent of parents) {
    const token = randomToken(32);
    db.run('INSERT INTO packs(school_id, pupil_id, parent_id, label, token_hash, path, expires_at, max_downloads) VALUES (?,?,?,?,?,?,?,?)',
      pupil.school_id, pupil.id, parent.id, pupilName(pupil), sha256(token), file, expires, school.max_downloads);
    tokens.push({ parent, token });
  }
  if (school.archive_copy || !parents.length) {
    const token = randomToken(32);
    db.run('INSERT INTO packs(school_id, pupil_id, parent_id, label, token_hash, path, expires_at, max_downloads) VALUES (?,?,?,?,?,?,?,?)',
      pupil.school_id, pupil.id, null, pupilName(pupil), sha256(token), file, expires, 5);
  }
  db.run("UPDATE users SET status = 'leaving', delete_after = ? WHERE id = ?", expires, pupil.id);
  db.run("DELETE FROM sessions WHERE user_id = ?", pupil.id);
  const date = new Date(expires).toISOString().slice(0, 10);
  for (const { parent, token } of sendEmail ? tokens : []) {
    if (!parent.email) continue;
    const mail = compose({
      lang: parent.lang, school: school.name, name: parent.first_name,
      subject: tr(parent.lang, 'pack_subject', { pupil: pupil.first_name }),
      lines: [tr(parent.lang, 'pack_body', { pupil: pupil.first_name }), tr(parent.lang, 'pack_deadline', { pupil: pupil.first_name, date })],
      button: { label: tr(parent.lang, 'pack_button'), url: `${app.cfg.baseUrl}/pack/${token}` },
    });
    await app.mailer.send({ to: parent.email, ...mail, schoolId: pupil.school_id }).catch((e) => console.error('pack mail failed', e.message));
  }
  return { file, expires, parents: tokens.length };
}

// Delete everything about a pupil, files first.
export function erasePupil(app, db, pupilId) {
  // Teachers' pen layers and pinned voice notes on this pupil's work (1.0.0)
  const extra = db.all('SELECT fb.* FROM feedback fb JOIN posts p ON p.id = fb.post_id WHERE p.pupil_id = ?', pupilId).flatMap(feedbackFileIds);
  const extraPaths = extra.map((id) => db.get('SELECT path FROM files WHERE id = ?', id)?.path).filter(Boolean);
  const paths = extraPaths.concat(db.all(`SELECT DISTINCT f.path FROM files f WHERE f.owner_id = ?
      OR f.id IN (SELECT pf.file_id FROM post_files pf JOIN posts p ON p.id = pf.post_id WHERE p.pupil_id = ?)
      OR f.id IN (SELECT fb.audio_file FROM feedback fb JOIN posts p ON p.id = fb.post_id WHERE p.pupil_id = ?)
      OR f.id IN (SELECT af.file_id FROM attempt_files af JOIN quiz_attempts a ON a.id = af.attempt_id WHERE a.pupil_id = ?)`, pupilId, pupilId, pupilId, pupilId).map((r) => r.path));
  db.tx(() => {
    for (const id of extra) db.run('DELETE FROM files WHERE id = ?', id);
    db.run(`DELETE FROM files WHERE owner_id = ?
      OR id IN (SELECT pf.file_id FROM post_files pf JOIN posts p ON p.id = pf.post_id WHERE p.pupil_id = ?)
      OR id IN (SELECT fb.audio_file FROM feedback fb JOIN posts p ON p.id = fb.post_id WHERE p.pupil_id = ?)
      OR id IN (SELECT af.file_id FROM attempt_files af JOIN quiz_attempts a ON a.id = af.attempt_id WHERE a.pupil_id = ?)`, pupilId, pupilId, pupilId, pupilId);
    db.run('DELETE FROM spelling_lists WHERE words_of = ?', pupilId); // 1.19.2: the pupil's own "Words from my books" lists
    forgetReserver(db, pupilId); // 1.21.0: a book on the reserved pile for them goes to the next person
    db.run("DELETE FROM users WHERE id = ? AND role = 'pupil'", pupilId);
  });
  return app.files.removePaths(paths);
}

export function eraseUser(app, db, userId) {
  const paths = db.all('SELECT path FROM files WHERE owner_id = ?', userId).map((r) => r.path);
  db.run('DELETE FROM files WHERE owner_id = ?', userId);
  forgetReserver(db, userId);
  db.run('DELETE FROM users WHERE id = ?', userId);
  return app.files.removePaths(paths);
}

// Year end for one school: packs for every pupil (unless carry-over is on), then
// messages and announcements are cleared.
export async function runYearEnd(app, db, school, { demoFiles, packDir, sendEmail = true } = {}) {
  let n = 0;
  if (!school.carry_over) {
    const pupils = db.all("SELECT * FROM users WHERE school_id = ? AND role = 'pupil' AND status = 'active' AND is_sample = 0", school.id);
    for (const p of pupils) { await startLeaving(app, db, p, { demoFiles, packDir, sendEmail }); n++; }
  }
  db.run('DELETE FROM announcements WHERE school_id = ?', school.id);
  db.run('UPDATE schools SET year_state = ? WHERE id = ?', 'packs_sent', school.id);
  db.run('INSERT INTO deletion_log(school_id, summary) VALUES (?,?)', school.id, `Year end: ${n} Hatch packs created; announcements cleared.`);
  return n;
}

// Runs every hour: removes everything whose time is up.
export function sweep(app, db = app.db) {
  const t = now();
  const perSchool = new Map();
  const count = (sid, key, n = 1) => { if (!n) return; const m = perSchool.get(sid) || {}; m[key] = (m[key] || 0) + n; perSchool.set(sid, m); };

  for (const p of db.all("SELECT id, school_id FROM users WHERE role = 'pupil' AND status = 'leaving' AND delete_after IS NOT NULL AND delete_after <= ?", t)) {
    erasePupil(app, db, p.id); count(p.school_id, 'pupil records');
  }
  for (const pk of db.all('SELECT * FROM packs WHERE expires_at <= ?', t)) {
    const stillUsed = db.get('SELECT COUNT(*) AS n FROM packs WHERE path = ? AND id != ? AND expires_at > ?', pk.path, pk.id, t).n;
    if (!stillUsed) app.files.removePaths([pk.path]);
    db.run('DELETE FROM packs WHERE id = ?', pk.id); count(pk.school_id, 'Hatch pack links');
  }
  for (const s of db.all("SELECT id, school_id FROM users WHERE status = 'left' AND delete_after IS NOT NULL AND delete_after <= ?", t)) {
    eraseUser(app, db, s.id); count(s.school_id, 'staff accounts');
  }
  for (const p of db.all(`SELECT u.id, u.school_id FROM users u WHERE u.role = 'parent'
      AND NOT EXISTS (SELECT 1 FROM parent_links l WHERE l.parent_id = u.id)
      AND NOT EXISTS (SELECT 1 FROM packs k WHERE k.parent_id = u.id)
      AND u.created_at <= ?`, addDays(t, -14))) {
    eraseUser(app, db, p.id); count(p.school_id, 'parent accounts');
  }
  for (const s of db.all('SELECT * FROM schools')) {
    const cutoff = addDays(t, -s.message_retention_days);
    const r = db.run('DELETE FROM messages WHERE created_at <= ? AND thread_id IN (SELECT id FROM threads WHERE school_id = ?)', cutoff, s.id);
    count(s.id, 'messages', Number(r.changes));
    db.run('DELETE FROM threads WHERE school_id = ? AND NOT EXISTS (SELECT 1 FROM messages m WHERE m.thread_id = threads.id) AND created_at <= ?', s.id, cutoff);
    const a = db.run('DELETE FROM announcements WHERE school_id = ? AND created_at <= ?', s.id, cutoff);
    count(s.id, 'announcements', Number(a.changes));
    db.run("DELETE FROM concerns WHERE school_id = ? AND status = 'closed' AND COALESCE(closed_at, created_at) <= ?", s.id, addDays(t, -90)); // 1.28.2: from closing
    // 1.8.0: calendar events (with replies and sign-ups) 60 days after they end; meeting times after 30 days
    const ev = db.run('DELETE FROM events WHERE school_id = ? AND COALESCE(ends_at, starts_at) <= ?', s.id, addDays(t, -60));
    count(s.id, 'calendar events', Number(ev.changes));
    db.run('DELETE FROM meeting_slots WHERE school_id = ? AND starts_at <= ?', s.id, addDays(t, -30));
    db.run('DELETE FROM meeting_evenings WHERE school_id = ? AND day <= ?', s.id, addDays(t, -30)); // 1.14.0
    db.run('DELETE FROM meeting_waitlist WHERE school_id = ? AND created_at <= ?', s.id, addDays(t, -60));
    db.run('DELETE FROM meeting_notes WHERE school_id = ? AND met_at <= ?', s.id, addDays(t, -365)); // 1.15.0
    // 1.29.0: live lessons (home learning) and who joined them, 90 days after the lesson
    db.run("DELETE FROM live_lessons WHERE school_id = ? AND status IN ('ended','cancelled') AND COALESCE(ended_at, created_at) <= ?", s.id, addDays(t, -90));
    // 1.9.0: problem reports – 90 days after they are closed, at most one year
    db.run("DELETE FROM problem_reports WHERE school_id = ? AND ((status = 'closed' AND closed_at <= ?) OR created_at <= ?)", s.id, addDays(t, -90), addDays(t, -365));
  }
  db.run('DELETE FROM ideas WHERE created_at <= ?', addDays(t, -365)); // 1.50.0: ideas and feedback, after a year
  // 1.24.0: trip and activity forms 90 days after the day; home reading entries after a year; translations after 30 days
  for (const f of db.all('SELECT school_id, COUNT(*) AS n FROM forms WHERE COALESCE(ends_at, starts_at, deadline, created_at) <= ? GROUP BY school_id', addDays(t, -KEEP_DAYS).slice(0, 16))) count(f.school_id, 'trip and activity forms', f.n);
  sweepForms(db);
  sweepHomeReading(db);
  sweepTranslations(db);
  sweepRooms(db); // 1.26.0: room bookings and demand a year after the day
  sweepClubs(db); // 1.27.0: clubs a year after their last day
  sweepPraise(db); // 1.27.0: praise after a year
  // Calendar links nobody has used for 180 days
  db.run('DELETE FROM calendar_feeds WHERE COALESCE(last_used, created_at) <= ?', addDays(t, -180));
  // 1.29.1: screenshots for problem reports that were never sent, or whose report was deleted, after a day
  const shots = db.all("SELECT id, path FROM files f WHERE purpose = 'problem_shot' AND created_at <= ? AND NOT EXISTS (SELECT 1 FROM problem_reports p WHERE p.shot_file = f.id)", addDays(t, -1));
  if (shots.length) { app.files.removePaths(shots.map((o) => o.path)); for (const o of shots) db.run('DELETE FROM files WHERE id = ?', o.id); }
  // Orphaned files (for example a draft upload that was never posted) after 2 days; photos and recordings
  // captured in the phone apps (named capture-…) wait 7 days for their owner to add them to a nest (1.15.0).
  const orphans = db.all(`SELECT id, path, school_id FROM files f WHERE created_at <= ? AND purpose LIKE 'post_%'
      AND NOT EXISTS (SELECT 1 FROM post_files pf WHERE pf.file_id = f.id) AND (name NOT LIKE 'capture-%' OR created_at <= ?)`, addDays(t, -2), addDays(t, -7));
  if (orphans.length) {
    app.files.removePaths(orphans.map((o) => o.path));
    for (const o of orphans) db.run('DELETE FROM files WHERE id = ?', o.id);
  }
  // Teacher recordings and pictures no longer used by any task or spelling list.
  const unused = db.all(`SELECT id, path FROM files f WHERE created_at <= ? AND purpose IN ('spelling_audio', 'instruction_audio', 'instruction_image')
      AND NOT EXISTS (SELECT 1 FROM spelling_words w WHERE w.audio_file = f.id)
      AND NOT EXISTS (SELECT 1 FROM assignments a WHERE a.audio_file = f.id OR a.image_file = f.id)`, addDays(t, -2))
    .concat(db.all(`SELECT id, path FROM files f WHERE created_at <= ? AND purpose IN ('template_audio', 'template_image')
      AND NOT EXISTS (SELECT 1 FROM library_items l WHERE l.audio_file = f.id OR l.image_file = f.id)`, addDays(t, -2)))
    // 1.0.0: pen layers, voice notes and reading recordings that were never saved
    .concat(db.all(`SELECT id, path FROM files f WHERE created_at <= ? AND purpose IN ('annotation_image', 'feedback_audio')
      AND NOT EXISTS (SELECT 1 FROM feedback fb WHERE fb.audio_file = f.id OR fb.overlay_file = f.id OR fb.pins LIKE '%"' || f.id || '"%')`, addDays(t, -2)))
    .concat(db.all(`SELECT id, path FROM files f WHERE created_at <= ? AND purpose = 'reading_audio'
      AND NOT EXISTS (SELECT 1 FROM reading_attempts a WHERE a.audio_file = f.id)`, addDays(t, -2)))
    // 1.8.0: class story pictures whose news item was never posted or has been deleted
    .concat(db.all(`SELECT id, path FROM files f WHERE created_at <= ? AND purpose IN ('story_photo', 'story_video')
      AND NOT EXISTS (SELECT 1 FROM announcement_files af WHERE af.file_id = f.id)`, addDays(t, -2)))
    // 1.19.0: book pictures no page or cover uses (a page was deleted, or an upload never went into a book)
    .concat(db.all(`SELECT id, path FROM files f WHERE created_at <= ? AND purpose = 'book_image'
      AND NOT EXISTS (SELECT 1 FROM book_pages p WHERE p.image_file = f.id) AND NOT EXISTS (SELECT 1 FROM books b WHERE b.cover_file = f.id)
      AND NOT EXISTS (SELECT 1 FROM books b WHERE b.status = 'importing' AND b.school_id = f.school_id)`, addDays(t, -2)))
    // 1.20.0: library covers no title uses (the title was deleted, or a looked-up cover was not kept)
    .concat(db.all(`SELECT id, path FROM files f WHERE created_at <= ? AND purpose = 'library_cover'
      AND NOT EXISTS (SELECT 1 FROM lib_titles l WHERE l.cover_file = f.id)`, addDays(t, -2)));
  if (unused.length) {
    app.files.removePaths(unused.map((o) => o.path));
    for (const o of unused) db.run('DELETE FROM files WHERE id = ?', o.id);
  }
  sweepFullCopies(app, db); // 1.18.0: no full-quality copies without the family's yearbook choice
  db.run('DELETE FROM sessions WHERE expires_at <= ?', t);
  db.run('DELETE FROM tokens WHERE expires_at <= ? OR (used = 1 AND expires_at <= ?)', addDays(t, -1), t);
  db.run('DELETE FROM outbox WHERE sent_at IS NOT NULL AND sent_at <= ?', addDays(t, -30));
  // Phone-notification keys not used for 90 days (the phone was lost, reset or the app removed).
  db.run('DELETE FROM app_news_tokens WHERE COALESCE(last_used, created_at) <= ?', addDays(t, -90));
  db.run("DELETE FROM push_subs WHERE user_id IN (SELECT id FROM users WHERE status NOT IN ('active','leaving'))"); // 1.13.0
  db.run('DELETE FROM audit WHERE created_at <= ?', addDays(t, -365));
  db.run('DELETE FROM deletion_log WHERE created_at <= ?', addDays(t, -730));
  // Emails written to the outbox folder (when no SMTP server is set) after 14 days.
  const ob = path.join(app.cfg.dataDir, 'outbox');
  if (fs.existsSync(ob)) {
    for (const f of fs.readdirSync(ob)) {
      const fp = path.join(ob, f);
      try { if (Date.now() - fs.statSync(fp).mtimeMs > 14 * 86400000) fs.unlinkSync(fp); } catch {}
    }
  }
  for (const [sid, m] of perSchool) {
    db.run('INSERT INTO deletion_log(school_id, summary) VALUES (?,?)', sid, 'Deleted: ' + Object.entries(m).map(([k, v]) => `${v} ${k}`).join(', '));
  }
  return Object.fromEntries(perSchool);
}

export async function sendReminders(app, db = app.db) {
  const t = Date.now();
  const due = db.all(`SELECT k.*, u.email, u.lang, u.first_name AS parent_name, s.name AS school_name FROM packs k
    JOIN users u ON u.id = k.parent_id JOIN schools s ON s.id = k.school_id
    WHERE k.downloads = 0 AND k.expires_at > ? AND ((k.reminded = 0 AND k.expires_at <= ?) OR (k.reminded = 1 AND k.expires_at <= ?))
      AND NOT EXISTS (SELECT 1 FROM packs o WHERE o.parent_id = k.parent_id AND o.pupil_id = k.pupil_id AND o.downloads > 0)`,
  new Date(t).toISOString(),
  new Date(t + 7 * 86400000).toISOString(), new Date(t + 86400000).toISOString());
  for (const k of due) {
    if (!k.email) continue;
    // Tokens are only stored hashed, so the reminder carries a fresh link; the old link keeps working.
    const token = randomToken(32);
    db.run('INSERT INTO packs(school_id, pupil_id, parent_id, label, token_hash, path, expires_at, max_downloads, reminded) VALUES (?,?,?,?,?,?,?,?,?)',
      k.school_id, k.pupil_id, k.parent_id, k.label, sha256(token), k.path, k.expires_at, k.max_downloads, k.reminded + 1);
    db.run('UPDATE packs SET reminded = 99 WHERE id = ?', k.id);
    const name = k.label.split(' ')[0];
    const mail = compose({
      lang: k.lang, school: k.school_name, name: k.parent_name,
      subject: tr(k.lang, 'reminder_subject', { pupil: name }),
      lines: [tr(k.lang, 'pack_deadline', { pupil: name, date: k.expires_at.slice(0, 10) })],
      button: { label: tr(k.lang, 'pack_button'), url: `${app.cfg.baseUrl}/pack/${token}` },
    });
    await app.mailer.send({ to: k.email, ...mail, schoolId: k.school_id }).catch((e) => console.error('reminder failed', e.message));
  }
  return due.length;
}

// Encrypted database backup. Uploaded files should be backed up separately (see docs).
export function backup(app) {
  const dir = app.cfg.backupDir;
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const tmp = path.join(dir, `.tmp-${stamp}.sqlite`);
  app.db.exec(`VACUUM INTO '${tmp.replace(/'/g, "''")}'`);
  const enc = encrypt(app.cfg.secret, 'backup', fs.readFileSync(tmp));
  fs.unlinkSync(tmp);
  const out = path.join(dir, `nestbox-${stamp}.sqlite.enc`);
  fs.writeFileSync(out, enc, { mode: 0o600 });
  // 1.9.0: the uploaded files too (encrypted copies; only new and changed files are copied)
  let files = null;
  try { files = backupFiles(app); } catch (e) { files = { error: e.message }; }
  app.db.meta('backup:last', JSON.stringify({ at: new Date().toISOString(), file: path.basename(out), size: enc.length, files }));
  const cutoff = Date.now() - app.cfg.backupDays * 86400000;
  for (const f of fs.readdirSync(dir)) {
    if (!f.startsWith('nestbox-')) continue;
    const fp = path.join(dir, f);
    if (fs.statSync(fp).mtimeMs < cutoff) fs.unlinkSync(fp);
  }
  return out;
}
export function decryptBackup(cfg, file, out) {
  fs.writeFileSync(out, decrypt(cfg.secret, 'backup', fs.readFileSync(file)), { mode: 0o600 });
}
