// Email: a small SMTP client (STARTTLS or TLS, AUTH PLAIN) and the email texts in
// English, French, German and Luxembourgish. Emails never contain pupil work, only a link.
// Without SMTP settings, emails are written to data/outbox as .eml files instead.
//
// DEBUGGING: NESTBOX_DEBUG=mail logs each email sent (its subject and the result – never the address). Admin → Health
// shows the last emails and errors. Without SMTP settings, open the .eml files in DATA_DIR/outbox with any mail program.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { debug } from './debug.js';
import net from 'node:net';
import tls from 'node:tls';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export const T = {
  en: {
    n_pupil_locked: '{pupil} ({class}) tried the wrong sign-in pictures too often today and is locked until tomorrow. You can unlock them or give new pictures on the pupil’s page.',
    n_library_overdue: '{pupil} still has the library book “{title}”, which was due back on {date}. Please help {pupil} bring it back to school.',
    n_library_reserved_ready: 'The library book {pupil} reserved, “{title}”, is waiting at the school library. {pupil} can collect it there.',
    n_library_charge: 'The school library has recorded that {pupil} lost or damaged “{title}”. The school asks you to pay {amount}. It will tell you how to pay; if the book turns up, please bring it back.',
    n_form_new: '{teacher} asks you about “{title}” for {pupil}. Please answer on {pupil}’s page in Dyson-Nestbox by {date}.',
    n_form_new_open: '{teacher} asks you about “{title}” for {pupil}. Please answer on {pupil}’s page in Dyson-Nestbox.',
    n_form_reminder: 'A reminder: please answer “{title}” for {pupil} in Dyson-Nestbox. Answers are needed by {date}.',
    n_form_changed: 'The school changed “{title}” after you answered for {pupil}. Please read it again in Dyson-Nestbox and confirm your answer – until then it does not count.',
    n_cover_given: '{teacher} has given {who} cover for {class} from {from} to {to}. You can see or end it under Class cover.',
    n_room_request: '{teacher} would like to book {room} on {date}. You can say yes or no under Rooms → Requests.',
    n_room_approved: 'Your booking of {room} on {date} has been confirmed by {by}.{reason}',
    n_room_refused: 'Your booking of {room} on {date} was not accepted by {by}.{reason}',
    n_room_cancelled: 'Your booking of {room} on {date} was cancelled by {by}.{reason}',
    n_room_reminder: 'Reminder: you have booked {room} for {date} until {until}.',
    n_room_closed: '{room} is closed on the day of your booking ({date}).{reason} Please check whether you still need it, or book something else.',
    n_club_place: '{child} now has a place in {club}. If {child} no longer wants it, you can give it up under Clubs.',
    n_club_cancelled: '{club} does not take place on {date}.{note} Please make sure {child} is collected as usual.',
    n_club_absent: '{child} was marked absent from {club} today ({date}). If you did not expect this, please contact the school.',
    n_plan_review: 'The learning plan for {child} is due for review on {date}.',
    n_plan_shared: 'The school has shared {child}’s learning plan with you. You can read it, and add a comment, in Dyson-Nestbox.',
    n_plan_comment: 'A family has added a comment to the learning plan for {child}.',
    n_fault_reported: '{teacher} reported a fault in {room}:{out} “{text}”. See Rooms → Faults.',
    n_fault_fixed: 'The fault you reported in {room} (“{text}”) has been fixed by {by}.{reason}',
    n_fault_wont_fix: 'The fault you reported in {room} (“{text}”) was closed by {by} without a repair.{reason}',
    n_fault_assigned: '{by} asked you to look at a fault in {room}: “{text}”.',
    n_training_due: 'Staff training and policies: {n} to do soon or overdue – {list}. See Training in Dyson-Nestbox.',
    n_risk_to_approve: 'Risk assessment “{title}”: {by} has sent it for approval and it is waiting for you. See Risk assessments in Dyson-Nestbox.',
    n_risk_returned: 'Risk assessment “{title}”: {by} has sent it back to you with a comment. See Risk assessments in Dyson-Nestbox.',
    n_risk_approved: 'Risk assessment “{title}” has been approved and is now in force.',
    n_risk_due_30: 'Risk assessment “{title}” runs out on {date}, in 30 days or less. Check it and renew it under Risk assessments in Dyson-Nestbox.',
    n_risk_due_7: 'Risk assessment “{title}” runs out on {date}, within a week. Check it and renew it under Risk assessments in Dyson-Nestbox.',
    n_risk_overdue: 'Risk assessment “{title}” ran out on {date}. Check it and renew it now under Risk assessments in Dyson-Nestbox.',
    n_class_code_guessing: 'Several pupils in {class} reached the limit of wrong picture tries today. Someone may be guessing with a photo of the class QR code: please renew the class code (Class → Class QR and sign-in cards) and check whether the code is limited to the school network.',
    n_meeting_confirmed: 'Booked: your meeting with {from} about {pupil}, {date}{where}.',
    n_meeting_confirmed_video: 'Booked: your video meeting with {from} about {pupil}, {date}. On the day, open the calendar in Dyson-Nestbox a few minutes before and press “Join the video call”.',
    n_meeting_invite: '{from} has invited you to a video meeting about {pupil} at {date}. Open the calendar in Dyson-Nestbox a few minutes before and press “Join the video call”.',
    ics_attached: 'To add it to your calendar, open the attached file (meeting.ics).',
    n_meeting_summary: '{from} has sent you a short summary of your meeting on {date}. You can read it in the calendar.',
    n_evening_open: 'Parents’ evening “{title}” on {date}: you can book your meetings in the calendar from {opens}.',
    n_meeting_moved: 'Your meeting at {was} has been moved to {date} with {from}.',
    n_meeting_waitlist_free: 'A meeting time with {from} has become free ({date}). Book it in the calendar if it suits you.',
    n_meeting_teacher_changed: 'Your meeting at {date} will now be with {from}.',
    n_meeting_reminder_video: 'Tomorrow: your video meeting with {from} at {date}. Open the calendar in Dyson-Nestbox a few minutes before and press “Join the video call”.',
    push_body: '{n} new things in Dyson-Nestbox',
    push_body_one: '1 new thing in Dyson-Nestbox',
    push_body_none: 'Something new in Dyson-Nestbox',
    weekly_vocab: '{name} practised {n} French words this week. Ask about “{word}” at home!',
    hello: 'Hello {name},',
    invite_subject: 'Your Dyson-Nestbox account at {school}',
    invite_body: 'You have been invited to Dyson-Nestbox at {school}. Use this link to set up your account. It works for 7 days.',
    invite_button: 'Set up my account',
    magic_subject: 'Sign in to Dyson-Nestbox',
    magic_body: 'Use this link to sign in. It works once and expires in 15 minutes.',
    magic_button: 'Sign in',
    ignore: 'If you did not ask for this, you can ignore this email.',
    notify_subject: 'New in Dyson-Nestbox ({school})',
    notify_intro: 'Here is what is new:',
    notify_button: 'Open Dyson-Nestbox',
    n_work: '{pupil} has new work in their nest.',
    n_message: 'New message from {from}.',
    n_thread_added: '{from} added you to a conversation with a parent.',
    n_shared_work: '{from} shared a piece of work with you.',
    urgent_subject: 'Urgent message from a parent ({school})',
    urgent_body: '{from} has sent an urgent message about {pupil}. Please read it as soon as you can.',
    urgent_button: 'Read the message',
    n_announcement: 'New announcement: {title}',
    n_problem_report: '{name} reported a problem. See Admin → Health.',
    n_task_nudge: 'Reminder: {pupil} has not handed in “{task}” yet.',
    weekly_subject: 'This week at {school}',
    weekly_intro: 'Here is what happened in Dyson-Nestbox this week.',
    weekly_child: '{name}: {work} new pieces of work, {feedback} comments from the teacher, {steps} next steps.',
    weekly_best: 'Best work this week from {name}: “{title}”.',
    weekly_untitled: 'a piece of work',
    weekly_best_alt: 'Best work this week from {name}',
    weekly_picture_note: 'You chose to get a picture by email. You can turn this off under Settings → Email updates.',
    n_event: 'New in the calendar: {title} ({date})',
    n_event_changed: 'Calendar change: {title} ({date})',
    n_event_cancelled: 'Cancelled: {title} ({date})',
    n_event_reminder: 'Tomorrow: {title} ({date})',
    n_meetings_open: '{from} has opened parent meeting times for {date}. Book a time in the calendar.',
    n_meeting_booked: '{from} booked a meeting about {pupil} at {date}.',
    n_meeting_cancelled: 'The meeting at {date} has been cancelled ({from}).',
    n_meeting_reminder: 'Tomorrow: your meeting with {from} at {date}.',
    n_live_lesson: '{from} has started a live lesson for {class}: {title}. Your child can join now from their own Dyson-Nestbox, with their home sign-in card.',
    n_live_planned: '{from} has planned a live lesson for {class} on {date}: {title}. Your child joins from their own Dyson-Nestbox, with their home sign-in card.',
    n_server_alert_disk: 'The Dyson-Nestbox server is running out of disk space ({value}% free). Please look at Admin → Server status.',
    n_server_alert_cpu: 'The Dyson-Nestbox server has been very busy for 10 minutes (processor at {value}%). Please look at Admin → Server status.',
    n_server_alert_memory: 'The Dyson-Nestbox server is short of memory ({value}% in use). Please look at Admin → Server status.',
    n_returned: 'A piece of work was sent back to {pupil} to improve.',
    pack_subject: "{pupil}'s Hatch pack is ready",
    pack_body: "The school year has ended. {pupil}'s work from Dyson-Nestbox is ready to download as a Hatch pack. It opens in any web browser, even offline.",
    pack_deadline: "Please download it before {date}. After that date, {pupil}'s work is deleted from Dyson-Nestbox for good.",
    pack_button: 'Download the Hatch pack',
    reminder_subject: "Reminder: download {pupil}'s Hatch pack",
    concern_subject: 'A concern has been reported in Dyson-Nestbox',
    concern_body: 'A member of the school community has reported a concern. Please sign in to read it.',
    reset_subject: 'Reset your Dyson-Nestbox password',
    reset_body: 'Someone asked to reset the password for your Dyson-Nestbox account at {school}. Use this link to choose a new password. It works once and expires in 60 minutes.',
    reset_button: 'Choose a new password',
    reset_admin_body: 'An administrator at {school} has sent you a link to choose a new password for Dyson-Nestbox. It works once and expires in 60 minutes.',
    test_subject: 'Test email from Dyson-Nestbox',
    test_body: 'This is a test email from Dyson-Nestbox at {school}. If you can read it, email is working.',
    link_fallback: 'If the button does not work, copy this address into your browser:',
    footer: 'Sent by Dyson-Nestbox for {school}. Change your email settings in the app.',
  },
  fr: {
    n_pupil_locked: '{pupil} ({class}) s’est trompé trop souvent d’images de connexion aujourd’hui et est bloqué jusqu’à demain. Vous pouvez le débloquer ou lui donner de nouvelles images sur la page de l’élève.',
    n_library_overdue: '{pupil} a encore le livre de la bibliothèque « {title} », qui devait être rendu le {date}. Merci d’aider {pupil} à le rapporter à l’école.',
    n_library_reserved_ready: 'Le livre réservé par {pupil}, « {title} », l’attend à la bibliothèque de l’école. {pupil} peut aller le chercher.',
    n_library_charge: 'La bibliothèque de l’école a noté que {pupil} a perdu ou abîmé « {title} ». L’école vous demande de payer {amount}. Elle vous dira comment payer ; si le livre réapparaît, merci de le rapporter.',
    n_form_new: '{teacher} vous pose une question sur « {title} » pour {pupil}. Merci de répondre sur la page de {pupil} dans Dyson-Nestbox avant le {date}.',
    n_form_new_open: '{teacher} vous pose une question sur « {title} » pour {pupil}. Merci de répondre sur la page de {pupil} dans Dyson-Nestbox.',
    n_form_reminder: 'Petit rappel : merci de répondre à « {title} » pour {pupil} dans Dyson-Nestbox. Les réponses sont attendues avant le {date}.',
    n_form_changed: 'L’école a modifié « {title} » après votre réponse pour {pupil}. Merci de le relire dans Dyson-Nestbox et de confirmer votre réponse – d’ici là, elle ne compte pas.',
    n_cover_given: '{teacher} a confié à {who} un remplacement en {class} du {from} au {to}. Vous pouvez le voir ou y mettre fin sous Remplacements.',
    n_room_request: '{teacher} souhaite réserver {room} le {date}. Vous pouvez accepter ou refuser sous Salles → Demandes.',
    n_room_approved: 'Votre réservation de {room} le {date} a été confirmée par {by}.{reason}',
    n_room_refused: 'Votre réservation de {room} le {date} n’a pas été acceptée par {by}.{reason}',
    n_room_cancelled: 'Votre réservation de {room} le {date} a été annulée par {by}.{reason}',
    n_room_reminder: 'Rappel : vous avez réservé {room} le {date} jusqu’à {until}.',
    n_room_closed: '{room} est fermé(e) le jour de votre réservation ({date}).{reason} Vérifiez si vous en avez encore besoin ou réservez autre chose.',
    n_club_place: '{child} a maintenant une place à {club}. Si {child} n’en veut plus, vous pouvez y renoncer sous Clubs.',
    n_club_cancelled: '{club} n’a pas lieu le {date}.{note} Veillez à ce que {child} soit récupéré(e) comme d’habitude.',
    n_club_absent: '{child} a été noté(e) absent(e) à {club} aujourd’hui ({date}). Si vous ne vous y attendiez pas, contactez l’école.',
    n_plan_review: 'Le plan d’apprentissage de {child} doit être revu le {date}.',
    n_plan_shared: 'L’école a partagé avec vous le plan d’apprentissage de {child}. Vous pouvez le lire et ajouter un commentaire dans Dyson-Nestbox.',
    n_plan_comment: 'Une famille a ajouté un commentaire au plan d’apprentissage de {child}.',
    n_fault_reported: '{teacher} a signalé un problème dans {room} :{out} « {text} ». Voir Salles → Problèmes.',
    n_fault_fixed: 'Le problème que vous avez signalé dans {room} (« {text} ») a été réparé par {by}.{reason}',
    n_fault_wont_fix: 'Le problème que vous avez signalé dans {room} (« {text} ») a été clos par {by} sans réparation.{reason}',
    n_fault_assigned: '{by} vous demande de regarder un problème dans {room} : « {text} ».',
    n_training_due: 'Formations et règlements du personnel : {n} à faire bientôt ou en retard – {list}. Voir Formations dans Dyson-Nestbox.',
    n_risk_to_approve: 'Évaluation des risques « {title} » : {by} l’a envoyée pour validation et elle vous attend. Voir Évaluations des risques dans Dyson-Nestbox.',
    n_risk_returned: 'Évaluation des risques « {title} » : {by} vous l’a renvoyée avec un commentaire. Voir Évaluations des risques dans Dyson-Nestbox.',
    n_risk_approved: 'L’évaluation des risques « {title} » a été validée et s’applique désormais.',
    n_risk_due_30: 'L’évaluation des risques « {title} » expire le {date}, dans 30 jours au plus. Vérifiez-la et renouvelez-la sous Évaluations des risques dans Dyson-Nestbox.',
    n_risk_due_7: 'L’évaluation des risques « {title} » expire le {date}, dans moins d’une semaine. Vérifiez-la et renouvelez-la sous Évaluations des risques dans Dyson-Nestbox.',
    n_risk_overdue: 'L’évaluation des risques « {title} » a expiré le {date}. Vérifiez-la et renouvelez-la maintenant sous Évaluations des risques dans Dyson-Nestbox.',
    n_class_code_guessing: 'Plusieurs élèves de {class} ont atteint aujourd’hui la limite d’essais d’images erronés. Quelqu’un essaie peut-être de deviner avec une photo du code QR de la classe : renouvelez le code de la classe (Classe → Code QR de la classe et cartes de connexion) et vérifiez qu’il est limité au réseau de l’école.',
    n_meeting_confirmed: 'Réservé : votre rencontre avec {from} au sujet de {pupil}, le {date}{where}.',
    n_meeting_confirmed_video: 'Réservé : votre rencontre en vidéo avec {from} au sujet de {pupil}, le {date}. Le jour même, ouvrez le calendrier de Dyson-Nestbox quelques minutes avant et appuyez sur « Rejoindre l’appel vidéo ».',
    n_meeting_invite: '{from} vous invite à une rencontre en vidéo au sujet de {pupil} le {date}. Ouvrez le calendrier de Dyson-Nestbox quelques minutes avant et appuyez sur « Rejoindre l’appel vidéo ».',
    ics_attached: 'Pour l’ajouter à votre calendrier, ouvrez le fichier joint (meeting.ics).',
    n_meeting_summary: '{from} vous a envoyé un court résumé de votre rencontre du {date}. Vous pouvez le lire dans le calendrier.',
    n_evening_open: 'Soirée des parents « {title} » le {date} : vous pouvez réserver vos rencontres dans le calendrier à partir du {opens}.',
    n_meeting_moved: 'Votre rencontre du {was} est déplacée au {date} avec {from}.',
    n_meeting_waitlist_free: 'Un créneau avec {from} s’est libéré ({date}). Réservez-le dans le calendrier s’il vous convient.',
    n_meeting_teacher_changed: 'Votre rencontre du {date} aura désormais lieu avec {from}.',
    n_meeting_reminder_video: 'Demain : votre rencontre en vidéo avec {from} le {date}. Ouvrez le calendrier de Dyson-Nestbox quelques minutes avant et appuyez sur « Rejoindre l’appel vidéo ».',
    push_body: '{n} nouveautés sur Dyson-Nestbox',
    push_body_one: '1 nouveauté sur Dyson-Nestbox',
    push_body_none: 'Du nouveau sur Dyson-Nestbox',
    weekly_vocab: '{name} a pratiqué {n} mots de français cette semaine. Demandez-lui « {word} » à la maison !',
    hello: 'Bonjour {name},',
    invite_subject: 'Votre compte Dyson-Nestbox à {school}',
    invite_body: 'Vous avez été invité(e) sur Dyson-Nestbox à {school}. Utilisez ce lien pour créer votre compte. Il est valable 7 jours.',
    invite_button: 'Créer mon compte',
    magic_subject: 'Connexion à Dyson-Nestbox',
    magic_body: 'Utilisez ce lien pour vous connecter. Il ne fonctionne qu’une fois et expire dans 15 minutes.',
    magic_button: 'Se connecter',
    ignore: 'Si vous n’avez rien demandé, vous pouvez ignorer cet e-mail.',
    notify_subject: 'Nouveautés sur Dyson-Nestbox ({school})',
    notify_intro: 'Voici les nouveautés :',
    notify_button: 'Ouvrir Dyson-Nestbox',
    n_work: '{pupil} a un nouveau travail dans son nid.',
    n_message: 'Nouveau message de {from}.',
    n_thread_added: '{from} vous a ajouté à une conversation avec un parent.',
    n_shared_work: '{from} a partagé un travail avec vous.',
    urgent_subject: 'Message urgent d’un parent ({school})',
    urgent_body: '{from} a envoyé un message urgent au sujet de {pupil}. Merci de le lire dès que possible.',
    urgent_button: 'Lire le message',
    n_announcement: 'Nouvelle annonce : {title}',
    n_problem_report: '{name} a signalé un problème. Voir Admin → État.',
    n_task_nudge: 'Rappel : {pupil} n’a pas encore rendu « {task} ».',
    weekly_subject: 'Cette semaine à {school}',
    weekly_intro: 'Voici ce qui s’est passé dans Dyson-Nestbox cette semaine.',
    weekly_child: '{name} : {work} nouveaux travaux, {feedback} commentaires de l’enseignant, {steps} prochaines étapes.',
    weekly_best: 'Le plus beau travail de la semaine de {name} : « {title} ».',
    weekly_untitled: 'un travail',
    weekly_best_alt: 'Le plus beau travail de la semaine de {name}',
    weekly_picture_note: 'Vous avez choisi de recevoir une image par e-mail. Vous pouvez désactiver cela dans Réglages → Mises à jour par e-mail.',
    n_event: 'Nouveau dans le calendrier : {title} ({date})',
    n_event_changed: 'Changement dans le calendrier : {title} ({date})',
    n_event_cancelled: 'Annulé : {title} ({date})',
    n_event_reminder: 'Demain : {title} ({date})',
    n_meetings_open: '{from} propose des créneaux de rencontre avec les parents le {date}. Réservez un créneau dans le calendrier.',
    n_meeting_booked: '{from} a réservé une rencontre au sujet de {pupil} le {date}.',
    n_meeting_cancelled: 'La rencontre du {date} est annulée ({from}).',
    n_meeting_reminder: 'Demain : votre rencontre avec {from} le {date}.',
    n_live_lesson: '{from} a commencé un cours en direct pour {class} : {title}. Votre enfant peut le rejoindre maintenant depuis son propre Dyson-Nestbox, avec sa carte de connexion à la maison.',
    n_live_planned: '{from} a prévu un cours en direct pour {class} le {date} : {title}. Votre enfant le rejoint depuis son propre Dyson-Nestbox, avec sa carte de connexion à la maison.',
    n_server_alert_disk: 'Le serveur Dyson-Nestbox manque d’espace disque ({value} % libre). Veuillez consulter Admin → État du serveur.',
    n_server_alert_cpu: 'Le serveur Dyson-Nestbox est très chargé depuis 10 minutes (processeur à {value} %). Veuillez consulter Admin → État du serveur.',
    n_server_alert_memory: 'Le serveur Dyson-Nestbox manque de mémoire ({value} % utilisée). Veuillez consulter Admin → État du serveur.',
    n_returned: 'Un travail a été renvoyé à {pupil} pour être amélioré.',
    pack_subject: 'Le Hatch pack de {pupil} est prêt',
    pack_body: 'L’année scolaire est terminée. Les travaux de {pupil} sur Dyson-Nestbox sont prêts à être téléchargés sous forme de Hatch pack. Il s’ouvre dans n’importe quel navigateur, même hors ligne.',
    pack_deadline: 'Veuillez le télécharger avant le {date}. Après cette date, les travaux de {pupil} seront définitivement supprimés de Dyson-Nestbox.',
    pack_button: 'Télécharger le Hatch pack',
    reminder_subject: 'Rappel : téléchargez le Hatch pack de {pupil}',
    concern_subject: 'Une préoccupation a été signalée sur Dyson-Nestbox',
    concern_body: 'Un membre de la communauté scolaire a signalé une préoccupation. Veuillez vous connecter pour la lire.',
    reset_subject: 'Réinitialiser votre mot de passe Dyson-Nestbox',
    reset_body: 'Une réinitialisation du mot de passe de votre compte Dyson-Nestbox à {school} a été demandée. Utilisez ce lien pour choisir un nouveau mot de passe. Il ne fonctionne qu’une fois et expire dans 60 minutes.',
    reset_button: 'Choisir un nouveau mot de passe',
    reset_admin_body: 'Un administrateur de {school} vous a envoyé un lien pour choisir un nouveau mot de passe Dyson-Nestbox. Il ne fonctionne qu’une fois et expire dans 60 minutes.',
    test_subject: 'E-mail de test de Dyson-Nestbox',
    test_body: 'Ceci est un e-mail de test de Dyson-Nestbox à {school}. Si vous pouvez le lire, l’envoi d’e-mails fonctionne.',
    link_fallback: 'Si le bouton ne fonctionne pas, copiez cette adresse dans votre navigateur :',
    footer: 'Envoyé par Dyson-Nestbox pour {school}. Modifiez vos préférences e-mail dans l’application.',
  },
  de: {
    n_pupil_locked: '{pupil} ({class}) hat heute zu oft falsche Anmeldebilder gewählt und ist bis morgen gesperrt. Sie können das Kind auf seiner Seite entsperren oder ihm neue Bilder geben.',
    n_library_overdue: '{pupil} hat noch das Bibliotheksbuch „{title}“, das am {date} zurückgegeben werden sollte. Bitte helfen Sie {pupil}, es wieder in die Schule mitzubringen.',
    n_library_reserved_ready: 'Das Buch, das {pupil} reserviert hat, „{title}“, liegt in der Schulbibliothek bereit. {pupil} kann es dort abholen.',
    n_library_charge: 'Die Schulbibliothek hat vermerkt, dass {pupil} „{title}“ verloren oder beschädigt hat. Die Schule bittet Sie, {amount} zu bezahlen. Sie sagt Ihnen, wie; wenn das Buch wieder auftaucht, bringen Sie es bitte zurück.',
    n_form_new: '{teacher} hat eine Frage zu „{title}“ für {pupil}. Bitte antworten Sie auf der Seite von {pupil} in Dyson-Nestbox bis {date}.',
    n_form_new_open: '{teacher} hat eine Frage zu „{title}“ für {pupil}. Bitte antworten Sie auf der Seite von {pupil} in Dyson-Nestbox.',
    n_form_reminder: 'Eine Erinnerung: Bitte beantworten Sie „{title}“ für {pupil} in Dyson-Nestbox. Die Antworten werden bis {date} gebraucht.',
    n_form_changed: 'Die Schule hat „{title}“ geändert, nachdem Sie für {pupil} geantwortet haben. Bitte lesen Sie es in Dyson-Nestbox noch einmal und bestätigen Sie Ihre Antwort – bis dahin zählt sie nicht.',
    n_cover_given: '{teacher} hat {who} vom {from} bis {to} die Vertretung für {class} gegeben. Unter Vertretungen können Sie sie sehen oder beenden.',
    n_room_request: '{teacher} möchte {room} am {date} buchen. Unter Räume → Anfragen können Sie zusagen oder absagen.',
    n_room_approved: 'Ihre Buchung von {room} am {date} wurde von {by} bestätigt.{reason}',
    n_room_refused: 'Ihre Buchung von {room} am {date} wurde von {by} nicht angenommen.{reason}',
    n_room_cancelled: 'Ihre Buchung von {room} am {date} wurde von {by} storniert.{reason}',
    n_room_reminder: 'Erinnerung: Sie haben {room} am {date} bis {until} gebucht.',
    n_room_closed: '{room} ist am Tag Ihrer Buchung ({date}) geschlossen.{reason} Bitte prüfen Sie, ob Sie es noch brauchen, oder buchen Sie etwas anderes.',
    n_club_place: '{child} hat jetzt einen Platz in {club}. Wenn {child} ihn nicht mehr möchte, können Sie ihn unter AGs freigeben.',
    n_club_cancelled: '{club} findet am {date} nicht statt.{note} Bitte sorgen Sie dafür, dass {child} wie gewohnt abgeholt wird.',
    n_club_absent: '{child} wurde heute ({date}) bei {club} als abwesend eingetragen. Wenn Sie das nicht erwartet haben, wenden Sie sich bitte an die Schule.',
    n_plan_review: 'Der Förderplan von {child} soll am {date} überprüft werden.',
    n_plan_shared: 'Die Schule hat den Förderplan von {child} mit Ihnen geteilt. Sie können ihn in Dyson-Nestbox lesen und einen Kommentar hinzufügen.',
    n_plan_comment: 'Eine Familie hat einen Kommentar zum Förderplan von {child} hinzugefügt.',
    n_fault_reported: '{teacher} hat einen Mangel in {room} gemeldet:{out} „{text}“. Siehe Räume → Mängel.',
    n_fault_fixed: 'Der von Ihnen gemeldete Mangel in {room} („{text}“) wurde von {by} behoben.{reason}',
    n_fault_wont_fix: 'Der von Ihnen gemeldete Mangel in {room} („{text}“) wurde von {by} ohne Reparatur geschlossen.{reason}',
    n_fault_assigned: '{by} bittet Sie, sich einen Mangel in {room} anzusehen: „{text}“.',
    n_training_due: 'Fortbildungen und Regelungen für das Personal: {n} bald fällig oder überfällig – {list}. Siehe Fortbildungen in Dyson-Nestbox.',
    n_risk_to_approve: 'Gefährdungsbeurteilung „{title}“: {by} hat sie zur Freigabe geschickt, und sie wartet auf Sie. Siehe Gefährdungsbeurteilungen in Dyson-Nestbox.',
    n_risk_returned: 'Gefährdungsbeurteilung „{title}“: {by} hat sie mit einem Kommentar an Sie zurückgeschickt. Siehe Gefährdungsbeurteilungen in Dyson-Nestbox.',
    n_risk_approved: 'Die Gefährdungsbeurteilung „{title}“ wurde freigegeben und gilt jetzt.',
    n_risk_due_30: 'Die Gefährdungsbeurteilung „{title}“ läuft am {date} ab, in höchstens 30 Tagen. Prüfen und erneuern Sie sie unter Gefährdungsbeurteilungen in Dyson-Nestbox.',
    n_risk_due_7: 'Die Gefährdungsbeurteilung „{title}“ läuft am {date} ab, in weniger als einer Woche. Prüfen und erneuern Sie sie unter Gefährdungsbeurteilungen in Dyson-Nestbox.',
    n_risk_overdue: 'Die Gefährdungsbeurteilung „{title}“ ist am {date} abgelaufen. Prüfen und erneuern Sie sie jetzt unter Gefährdungsbeurteilungen in Dyson-Nestbox.',
    n_class_code_guessing: 'Mehrere Kinder der {class} haben heute die Grenze für falsche Bildversuche erreicht. Vielleicht versucht jemand, mit einem Foto des Klassen-QR-Codes zu raten: Bitte erneuern Sie den Klassencode (Klasse → Klassen-QR-Code und Anmeldekarten) und prüfen Sie, ob er auf das Schulnetz beschränkt ist.',
    n_meeting_confirmed: 'Gebucht: Ihr Gespräch mit {from} über {pupil}, {date}{where}.',
    n_meeting_confirmed_video: 'Gebucht: Ihr Videogespräch mit {from} über {pupil}, {date}. Öffnen Sie am Tag einige Minuten vorher den Kalender in Dyson-Nestbox und tippen Sie auf „Am Videogespräch teilnehmen“.',
    n_meeting_invite: '{from} lädt Sie zu einem Videogespräch über {pupil} am {date} ein. Öffnen Sie einige Minuten vorher den Kalender in Dyson-Nestbox und tippen Sie auf „Am Videogespräch teilnehmen“.',
    ics_attached: 'Um es Ihrem Kalender hinzuzufügen, öffnen Sie die angehängte Datei (meeting.ics).',
    n_meeting_summary: '{from} hat Ihnen eine kurze Zusammenfassung Ihres Gesprächs vom {date} geschickt. Sie finden sie im Kalender.',
    n_evening_open: 'Elternabend „{title}“ am {date}: Ab {opens} können Sie Ihre Gespräche im Kalender buchen.',
    n_meeting_moved: 'Ihr Gespräch am {was} wurde auf {date} mit {from} verlegt.',
    n_meeting_waitlist_free: 'Ein Termin bei {from} ist frei geworden ({date}). Buchen Sie ihn im Kalender, wenn er passt.',
    n_meeting_teacher_changed: 'Ihr Gespräch am {date} findet jetzt mit {from} statt.',
    n_meeting_reminder_video: 'Morgen: Ihr Videogespräch mit {from} am {date}. Öffnen Sie einige Minuten vorher den Kalender in Dyson-Nestbox und tippen Sie auf „Am Videogespräch teilnehmen“.',
    push_body: '{n} neue Dinge in Dyson-Nestbox',
    push_body_one: '1 neues Ding in Dyson-Nestbox',
    push_body_none: 'Etwas Neues in Dyson-Nestbox',
    weekly_vocab: '{name} hat diese Woche {n} französische Wörter geübt. Fragen Sie zu Hause nach „{word}“!',
    hello: 'Hallo {name},',
    invite_subject: 'Ihr Dyson-Nestbox-Konto bei {school}',
    invite_body: 'Sie wurden zu Dyson-Nestbox bei {school} eingeladen. Richten Sie Ihr Konto über diesen Link ein. Er ist 7 Tage gültig.',
    invite_button: 'Konto einrichten',
    magic_subject: 'Bei Dyson-Nestbox anmelden',
    magic_body: 'Melden Sie sich über diesen Link an. Er funktioniert einmal und läuft nach 15 Minuten ab.',
    magic_button: 'Anmelden',
    ignore: 'Wenn Sie das nicht angefordert haben, können Sie diese E-Mail ignorieren.',
    notify_subject: 'Neu in Dyson-Nestbox ({school})',
    notify_intro: 'Das ist neu:',
    notify_button: 'Dyson-Nestbox öffnen',
    n_work: '{pupil} hat eine neue Arbeit im Nest.',
    n_message: 'Neue Nachricht von {from}.',
    n_thread_added: '{from} hat Sie zu einem Gespräch mit Eltern hinzugefügt.',
    n_shared_work: '{from} hat eine Arbeit mit Ihnen geteilt.',
    urgent_subject: 'Dringende Nachricht von Eltern ({school})',
    urgent_body: '{from} hat eine dringende Nachricht zu {pupil} geschickt. Bitte lesen Sie sie so bald wie möglich.',
    urgent_button: 'Nachricht lesen',
    n_announcement: 'Neue Mitteilung: {title}',
    n_problem_report: '{name} hat ein Problem gemeldet. Siehe Admin → Zustand.',
    n_task_nudge: 'Erinnerung: {pupil} hat „{task}“ noch nicht abgegeben.',
    weekly_subject: 'Diese Woche an der {school}',
    weekly_intro: 'Das ist diese Woche in Dyson-Nestbox passiert.',
    weekly_child: '{name}: {work} neue Arbeiten, {feedback} Rückmeldungen der Lehrkraft, {steps} nächste Schritte.',
    weekly_best: 'Die beste Arbeit der Woche von {name}: „{title}“.',
    weekly_untitled: 'eine Arbeit',
    weekly_best_alt: 'Die beste Arbeit der Woche von {name}',
    weekly_picture_note: 'Sie haben gewählt, ein Bild per E-Mail zu bekommen. Sie können das unter Einstellungen → E-Mail-Benachrichtigungen abschalten.',
    n_event: 'Neu im Kalender: {title} ({date})',
    n_event_changed: 'Änderung im Kalender: {title} ({date})',
    n_event_cancelled: 'Abgesagt: {title} ({date})',
    n_event_reminder: 'Morgen: {title} ({date})',
    n_meetings_open: '{from} bietet Termine für Elterngespräche am {date} an. Buchen Sie einen Termin im Kalender.',
    n_meeting_booked: '{from} hat ein Gespräch über {pupil} am {date} gebucht.',
    n_meeting_cancelled: 'Das Gespräch am {date} wurde abgesagt ({from}).',
    n_meeting_reminder: 'Morgen: Ihr Gespräch mit {from} am {date}.',
    n_live_lesson: '{from} hat eine Live-Stunde für {class} begonnen: {title}. Ihr Kind kann jetzt über sein eigenes Dyson-Nestbox teilnehmen, mit seiner Anmeldekarte für zu Hause.',
    n_live_planned: '{from} hat eine Live-Stunde für {class} am {date} geplant: {title}. Ihr Kind nimmt über sein eigenes Dyson-Nestbox teil, mit seiner Anmeldekarte für zu Hause.',
    n_server_alert_disk: 'Auf dem Dyson-Nestbox-Server wird der Speicherplatz knapp ({value} % frei). Bitte sehen Sie unter Admin → Serverstatus nach.',
    n_server_alert_cpu: 'Der Dyson-Nestbox-Server ist seit 10 Minuten sehr ausgelastet (Prozessor bei {value} %). Bitte sehen Sie unter Admin → Serverstatus nach.',
    n_server_alert_memory: 'Dem Dyson-Nestbox-Server wird der Arbeitsspeicher knapp ({value} % belegt). Bitte sehen Sie unter Admin → Serverstatus nach.',
    n_returned: 'Eine Arbeit wurde zur Überarbeitung an {pupil} zurückgegeben.',
    pack_subject: 'Das Hatch-Paket von {pupil} ist bereit',
    pack_body: 'Das Schuljahr ist zu Ende. Die Arbeiten von {pupil} aus Dyson-Nestbox stehen als Hatch-Paket zum Herunterladen bereit. Es öffnet sich in jedem Browser, auch offline.',
    pack_deadline: 'Bitte laden Sie es vor dem {date} herunter. Danach werden die Arbeiten von {pupil} endgültig aus Dyson-Nestbox gelöscht.',
    pack_button: 'Hatch-Paket herunterladen',
    reminder_subject: 'Erinnerung: Hatch-Paket von {pupil} herunterladen',
    concern_subject: 'In Dyson-Nestbox wurde eine Sorge gemeldet',
    concern_body: 'Ein Mitglied der Schulgemeinschaft hat eine Sorge gemeldet. Bitte melden Sie sich an, um sie zu lesen.',
    reset_subject: 'Dyson-Nestbox-Passwort zurücksetzen',
    reset_body: 'Für Ihr Dyson-Nestbox-Konto bei {school} wurde das Zurücksetzen des Passworts angefordert. Wählen Sie über diesen Link ein neues Passwort. Er funktioniert einmal und läuft nach 60 Minuten ab.',
    reset_button: 'Neues Passwort wählen',
    reset_admin_body: 'Eine Admin-Person von {school} hat Ihnen einen Link geschickt, um ein neues Dyson-Nestbox-Passwort zu wählen. Er funktioniert einmal und läuft nach 60 Minuten ab.',
    test_subject: 'Test-E-Mail von Dyson-Nestbox',
    test_body: 'Dies ist eine Test-E-Mail von Dyson-Nestbox bei {school}. Wenn Sie sie lesen können, funktioniert der E-Mail-Versand.',
    link_fallback: 'Falls die Schaltfläche nicht funktioniert, kopieren Sie diese Adresse in Ihren Browser:',
    footer: 'Gesendet von Dyson-Nestbox für {school}. E-Mail-Einstellungen ändern Sie in der App.',
  },
  lb: {
    n_pupil_locked: '{pupil} ({class}) huet haut ze dacks déi falsch Umeldebiller gewielt an ass bis muer gespaart. Dir kënnt d’Kand op senger Säit entspären oder him nei Biller ginn.',
    n_library_overdue: '{pupil} huet nach d’Bibliothéiksbuch „{title}“, dat den {date} hätt missen zréckginn ginn. Hëlleft {pupil} w.e.g., et erëm mat an d’Schoul ze bréngen.',
    n_library_reserved_ready: 'D’Buch, dat {pupil} reservéiert huet, „{title}“, läit an der Schoulbibliothéik prett. {pupil} kann et do ofhuelen.',
    n_library_charge: 'D’Schoulbibliothéik huet notéiert, datt {pupil} „{title}“ verluer oder beschiedegt huet. D’Schoul freet Iech, {amount} ze bezuelen. Si seet Iech, wéi; wann d’Buch erëm optaucht, bréngt et w.e.g. zréck.',
    n_form_new: '{teacher} huet eng Fro zu „{title}“ fir {pupil}. Äntwert w.e.g. op der Säit vum {pupil} an Dyson-Nestbox bis den {date}.',
    n_form_new_open: '{teacher} huet eng Fro zu „{title}“ fir {pupil}. Äntwert w.e.g. op der Säit vum {pupil} an Dyson-Nestbox.',
    n_form_reminder: 'Eng Erënnerung: Äntwert w.e.g. op „{title}“ fir {pupil} an Dyson-Nestbox. D’Äntwerte gi bis den {date} gebraucht.',
    n_form_changed: 'D’Schoul huet „{title}“ geännert, nodeems Dir fir {pupil} geäntwert hutt. Liest et w.e.g. nach eng Kéier an Dyson-Nestbox a confirméiert Är Äntwert – bis dohin zielt se net.',
    n_cover_given: '{teacher} huet dem {who} vum {from} bis den {to} d’Vertriedung fir {class} ginn. Ënner Vertriedunge kënnt Dir se gesinn oder ophalen.',
    n_room_request: '{teacher} wëll {room} den {date} reservéieren. Ënner Säll → Ufroe kënnt Dir jo oder nee soen.',
    n_room_approved: 'Är Reservatioun vun {room} den {date} gouf vum {by} confirméiert.{reason}',
    n_room_refused: 'Är Reservatioun vun {room} den {date} gouf vum {by} net ugeholl.{reason}',
    n_room_cancelled: 'Är Reservatioun vun {room} den {date} gouf vum {by} annuléiert.{reason}',
    n_room_reminder: 'Erënnerung: Dir hutt {room} den {date} bis {until} reservéiert.',
    n_room_closed: '{room} ass um Dag vun Ärer Reservatioun ({date}) zou.{reason} Kuckt w.e.g., ob Dir et nach braucht, oder reservéiert eppes anescht.',
    n_club_place: '{child} huet elo eng Plaz an {club}. Wann {child} se net méi wëll, kënnt Dir se ënner Clubs fräiginn.',
    n_club_cancelled: '{club} fënnt den {date} net statt.{note} Suergt w.e.g. dofir, datt {child} wéi gewinnt ofgeholl gëtt.',
    n_club_absent: '{child} gouf haut ({date}) bei {club} als absent agedroen. Wann Dir dat net erwaart hutt, mellt Iech w.e.g. bei der Schoul.',
    n_plan_review: 'De Léierplang vu(n) {child} soll den {date} iwwerpréift ginn.',
    n_plan_shared: 'D’Schoul huet de Léierplang vu(n) {child} mat Iech gedeelt. Dir kënnt en an Dyson-Nestbox liesen an e Kommentar derbäisetzen.',
    n_plan_comment: 'Eng Famill huet e Kommentar zum Léierplang vu(n) {child} derbäigesat.',
    n_fault_reported: '{teacher} huet e Problem an {room} gemellt:{out} „{text}“. Kuckt ënner Säll → Problemer.',
    n_fault_fixed: 'De Problem, deen Dir an {room} gemellt hutt („{text}“), gouf vum {by} gefléckt.{reason}',
    n_fault_wont_fix: 'De Problem, deen Dir an {room} gemellt hutt („{text}“), gouf vum {by} ouni Reparatur zougemaach.{reason}',
    n_fault_assigned: '{by} freet Iech, e Problem an {room} ze kucken: „{text}“.',
    n_training_due: 'Formatiounen a Reegelen fir d’Personal: {n} geschwë fälleg oder iwwerfälleg – {list}. Kuckt ënner Formatiounen an Dyson-Nestbox.',
    n_risk_to_approve: 'Risikobewäertung „{title}“: {by} huet se fir d’Validatioun geschéckt, a si waart op Iech. Kuckt ënner Risikobewäertungen an Dyson-Nestbox.',
    n_risk_returned: 'Risikobewäertung „{title}“: {by} huet se mat engem Kommentar un Iech zréckgeschéckt. Kuckt ënner Risikobewäertungen an Dyson-Nestbox.',
    n_risk_approved: 'D’Risikobewäertung „{title}“ gouf validéiert a gëllt elo.',
    n_risk_due_30: 'D’Risikobewäertung „{title}“ leeft den {date} of, an héchstens 30 Deeg. Kontrolléiert an erneiert se ënner Risikobewäertungen an Dyson-Nestbox.',
    n_risk_due_7: 'D’Risikobewäertung „{title}“ leeft den {date} of, a manner wéi enger Woch. Kontrolléiert an erneiert se ënner Risikobewäertungen an Dyson-Nestbox.',
    n_risk_overdue: 'D’Risikobewäertung „{title}“ ass den {date} ofgelaf. Kontrolléiert an erneiert se elo ënner Risikobewäertungen an Dyson-Nestbox.',
    n_class_code_guessing: 'E puer Kanner aus der {class} hunn haut d’Limitt fir falsch Billerversich erreecht. Vläicht probéiert een, mat enger Foto vum QR-Code vun der Klass ze roden: erneiert w.e.g. de Code vun der Klass (Klass → QR-Code vun der Klass an Umeldekaarten) a kuckt, ob en op d’Schoulnetz limitéiert ass.',
    n_meeting_confirmed: 'Gebucht: Äert Gespréich mat {from} iwwer {pupil}, {date}{where}.',
    n_meeting_confirmed_video: 'Gebucht: Äert Videogespréich mat {from} iwwer {pupil}, {date}. Maacht um Dag e puer Minutten virdrun de Kalenner an Dyson-Nestbox op an tippt op „Beim Videogespréich matmaachen“.',
    n_meeting_invite: '{from} invitéiert Iech op e Videogespréich iwwer {pupil} den {date}. Maacht e puer Minutten virdrun de Kalenner an Dyson-Nestbox op an tippt op „Beim Videogespréich matmaachen“.',
    ics_attached: 'Fir et an Äre Kalenner ze setzen, maacht d’ugehaange Datei op (meeting.ics).',
    n_meeting_summary: '{from} huet Iech e kuerze Resumé vun Ärem Gespréich vum {date} geschéckt. Dir fannt en am Kalenner.',
    n_evening_open: 'Elterenowend „{title}“ den {date}: Vum {opens} un kënnt Dir Är Gespréicher am Kalenner reservéieren.',
    n_meeting_moved: 'Äert Gespréich den {was} gouf op den {date} mat {from} verluecht.',
    n_meeting_waitlist_free: 'En Termin bei {from} ass fräi ginn ({date}). Reservéiert en am Kalenner, wann e passt.',
    n_meeting_teacher_changed: 'Äert Gespréich den {date} ass elo mat {from}.',
    n_meeting_reminder_video: 'Muer: Äert Videogespréich mat {from} den {date}. Maacht e puer Minutten virdrun de Kalenner an Dyson-Nestbox op an tippt op „Beim Videogespréich matmaachen“.',
    push_body: '{n} nei Saachen op Dyson-Nestbox',
    push_body_one: '1 nei Saach op Dyson-Nestbox',
    push_body_none: 'Eppes Neies op Dyson-Nestbox',
    weekly_vocab: '{name} huet dës Woch {n} franséisch Wierder geüübt. Frot doheem no „{word}“!',
    hello: 'Moien {name},',
    invite_subject: 'Äre Dyson-Nestbox-Kont bei {school}',
    invite_body: 'Dir sidd op Dyson-Nestbox vun {school} invitéiert ginn. Riicht Äre Kont iwwer dëse Link an. E bleift 7 Deeg gëlteg.',
    invite_button: 'Mäi Kont ariichten',
    magic_subject: 'Bei Dyson-Nestbox umellen',
    magic_body: 'Mellt Iech iwwer dëse Link un. E funktionéiert eemol a leeft no 15 Minutten of.',
    magic_button: 'Umellen',
    ignore: 'Wann Dir dat net ugefrot hutt, kënnt Dir dës E-Mail ignoréieren.',
    notify_subject: 'Nei op Dyson-Nestbox ({school})',
    notify_intro: 'Dat ass nei:',
    notify_button: 'Dyson-Nestbox opmaachen',
    n_work: '{pupil} huet eng nei Aarbecht am Nascht.',
    n_message: 'Nei Noriicht vun {from}.',
    n_thread_added: '{from} huet Iech an e Gespréich mat Elteren derbäigesat.',
    n_shared_work: '{from} huet eng Aarbecht mat Iech gedeelt.',
    urgent_subject: 'Dréngend Noriicht vun Elteren ({school})',
    urgent_body: '{from} huet eng dréngend Noriicht iwwer {pupil} geschéckt. Liest se w.e.g. sou séier wéi méiglech.',
    urgent_button: 'Noriicht liesen',
    n_announcement: 'Nei Matdeelung: {title}',
    n_problem_report: '{name} huet e Problem gemellt. Kuckt Admin → Zoustand.',
    n_task_nudge: 'Erënnerung: {pupil} huet „{task}“ nach net ofginn.',
    weekly_subject: 'Dës Woch an der {school}',
    weekly_intro: 'Dat ass dës Woch an Dyson-Nestbox geschitt.',
    weekly_child: '{name}: {work} nei Aarbechten, {feedback} Kommentarer vun der Léierpersoun, {steps} nächst Schrëtt.',
    weekly_best: 'Déi bescht Aarbecht vun der Woch vum {name}: „{title}“.',
    weekly_untitled: 'eng Aarbecht',
    weekly_best_alt: 'Déi bescht Aarbecht vun der Woch vum {name}',
    weekly_picture_note: 'Dir hutt gewielt, e Bild per E-Mail ze kréien. Dir kënnt dat ënner Astellungen → E-Mail-Informatiounen ausschalten.',
    n_event: 'Nei am Kalenner: {title} ({date})',
    n_event_changed: 'Ännerung am Kalenner: {title} ({date})',
    n_event_cancelled: 'Ofgesot: {title} ({date})',
    n_event_reminder: 'Muer: {title} ({date})',
    n_meetings_open: '{from} bitt Rendez-vousen fir Elteregespréicher den {date} un. Reservéiert e Rendez-vous am Kalenner.',
    n_meeting_booked: '{from} huet e Gespréich iwwer {pupil} den {date} reservéiert.',
    n_meeting_cancelled: 'D’Gespréich den {date} ass ofgesot ({from}).',
    n_meeting_reminder: 'Muer: Äert Gespréich mat {from} den {date}.',
    n_live_lesson: '{from} huet eng Live-Stonn fir {class} ugefaangen: {title}. Äert Kand kann elo iwwer säin eegent Dyson-Nestbox matmaachen, mat senger Umeldekaart fir doheem.',
    n_live_planned: '{from} huet eng Live-Stonn fir {class} den {date} geplangt: {title}. Äert Kand mécht iwwer säin eegent Dyson-Nestbox mat, mat senger Umeldekaart fir doheem.',
    n_server_alert_disk: 'Um Dyson-Nestbox-Server gëtt d’Späicherplaz knapp ({value} % fräi). Kuckt w.e.g. ënner Admin → Serverstatus.',
    n_server_alert_cpu: 'Den Dyson-Nestbox-Server ass zënter 10 Minutte ganz staark beschäftegt (Prozessor op {value} %). Kuckt w.e.g. ënner Admin → Serverstatus.',
    n_server_alert_memory: 'Dem Dyson-Nestbox-Server gëtt den Aarbechtsspäicher knapp ({value} % am Gebrauch). Kuckt w.e.g. ënner Admin → Serverstatus.',
    n_returned: 'Eng Aarbecht gouf un {pupil} zeréckgeschéckt, fir se ze verbesseren.',
    pack_subject: 'Den Hatch-Pak fir {pupil} ass prett',
    pack_body: "D'Schouljoer ass eriwwer. D'Aarbechte vun {pupil} op Dyson-Nestbox sinn als Hatch-Pak prett zum Eroflueden. E geet an all Browser op, och offline.",
    pack_deadline: "Lued en w.e.g. virum {date} erof. Duerno ginn d'Aarbechte vun {pupil} definitiv vun Dyson-Nestbox geläscht.",
    pack_button: 'Hatch-Pak eroflueden',
    reminder_subject: 'Erënnerung: Hatch-Pak fir {pupil} eroflueden',
    concern_subject: 'Op Dyson-Nestbox gouf eng Suerg gemellt',
    concern_body: 'E Member vun der Schoulgemeinschaft huet eng Suerg gemellt. Mellt Iech w.e.g. un, fir se ze liesen.',
    reset_subject: 'Äert Dyson-Nestbox-Passwuert zrécksetzen',
    reset_body: 'Fir Äre Dyson-Nestbox-Kont bei {school} gouf gefrot, d’Passwuert zréckzesetzen. Wielt iwwer dëse Link en neit Passwuert. E funktionéiert eemol a leeft no 60 Minutten of.',
    reset_button: 'Neit Passwuert wielen',
    reset_admin_body: 'En Administrateur vun {school} huet Iech e Link geschéckt, fir en neit Dyson-Nestbox-Passwuert ze wielen. E funktionéiert eemol a leeft no 60 Minutten of.',
    test_subject: 'Test-E-Mail vun Dyson-Nestbox',
    test_body: 'Dëst ass eng Test-E-Mail vun Dyson-Nestbox bei {school}. Wann Dir se liese kënnt, funktionéiert den E-Mail-Versand.',
    link_fallback: 'Wann de Knäppchen net funktionéiert, kopéiert dës Adress an Äre Browser:',
    footer: "Geschéckt vun Dyson-Nestbox fir {school}. D'E-Mail-Astellunge kënnt Dir an der App änneren.",
  },
  pt: {
    n_pupil_locked: '{pupil} ({class}) escolheu as imagens de entrada erradas demasiadas vezes hoje e está bloqueado até amanhã. Pode desbloqueá-lo ou dar-lhe novas imagens na página do aluno.',
    n_library_overdue: '{pupil} ainda tem o livro da biblioteca «{title}», que devia ter sido devolvido a {date}. Ajude {pupil} a trazê-lo de volta para a escola, por favor.',
    n_library_reserved_ready: 'O livro que {pupil} reservou, «{title}», está à espera na biblioteca da escola. {pupil} pode ir buscá-lo.',
    n_library_charge: 'A biblioteca da escola registou que {pupil} perdeu ou danificou «{title}». A escola pede-lhe que pague {amount}. Dir-lhe-á como pagar; se o livro aparecer, traga-o de volta, por favor.',
    n_form_new: '{teacher} faz-lhe uma pergunta sobre «{title}» para {pupil}. Responda, por favor, na página de {pupil} no Dyson-Nestbox até {date}.',
    n_form_new_open: '{teacher} faz-lhe uma pergunta sobre «{title}» para {pupil}. Responda, por favor, na página de {pupil} no Dyson-Nestbox.',
    n_form_reminder: 'Um lembrete: responda, por favor, a «{title}» para {pupil} no Dyson-Nestbox. As respostas são precisas até {date}.',
    n_form_changed: 'A escola alterou «{title}» depois de ter respondido por {pupil}. Leia-o de novo no Dyson-Nestbox e confirme a sua resposta – até lá, ela não conta.',
    n_cover_given: '{teacher} entregou a {who} a substituição em {class} de {from} a {to}. Pode vê-la ou terminá-la em Substituições.',
    n_room_request: '{teacher} gostaria de reservar {room} em {date}. Pode aceitar ou recusar em Salas → Pedidos.',
    n_room_approved: 'A sua reserva de {room} em {date} foi confirmada por {by}.{reason}',
    n_room_refused: 'A sua reserva de {room} em {date} não foi aceite por {by}.{reason}',
    n_room_cancelled: 'A sua reserva de {room} em {date} foi cancelada por {by}.{reason}',
    n_room_reminder: 'Lembrete: reservou {room} em {date} até às {until}.',
    n_room_closed: '{room} está fechado(a) no dia da sua reserva ({date}).{reason} Verifique se ainda precisa ou reserve outra coisa.',
    n_club_place: '{child} tem agora um lugar em {club}. Se {child} já não o quiser, pode desistir em Clubes.',
    n_club_cancelled: '{club} não se realiza em {date}.{note} Certifique-se de que vão buscar {child} como habitualmente.',
    n_club_absent: '{child} foi marcado(a) como ausente de {club} hoje ({date}). Se não esperava isto, contacte a escola.',
    n_plan_review: 'O plano de aprendizagem de {child} deve ser revisto em {date}.',
    n_plan_shared: 'A escola partilhou consigo o plano de aprendizagem de {child}. Pode lê-lo e acrescentar um comentário no Dyson-Nestbox.',
    n_plan_comment: 'Uma família acrescentou um comentário ao plano de aprendizagem de {child}.',
    n_fault_reported: '{teacher} comunicou uma avaria em {room}:{out} “{text}”. Veja Salas → Avarias.',
    n_fault_fixed: 'A avaria que comunicou em {room} (“{text}”) foi reparada por {by}.{reason}',
    n_fault_wont_fix: 'A avaria que comunicou em {room} (“{text}”) foi fechada por {by} sem reparação.{reason}',
    n_fault_assigned: '{by} pediu-lhe que veja uma avaria em {room}: “{text}”.',
    n_training_due: 'Formações e regulamentos do pessoal: {n} a fazer em breve ou em atraso – {list}. Veja Formações no Dyson-Nestbox.',
    n_risk_to_approve: 'Avaliação de riscos «{title}»: {by} enviou-a para aprovação e está à sua espera. Veja Avaliações de riscos no Dyson-Nestbox.',
    n_risk_returned: 'Avaliação de riscos «{title}»: {by} devolveu-a com um comentário. Veja Avaliações de riscos no Dyson-Nestbox.',
    n_risk_approved: 'A avaliação de riscos «{title}» foi aprovada e está agora em vigor.',
    n_risk_due_30: 'A avaliação de riscos «{title}» expira em {date}, dentro de 30 dias ou menos. Verifique-a e renove-a em Avaliações de riscos no Dyson-Nestbox.',
    n_risk_due_7: 'A avaliação de riscos «{title}» expira em {date}, dentro de uma semana. Verifique-a e renove-a em Avaliações de riscos no Dyson-Nestbox.',
    n_risk_overdue: 'A avaliação de riscos «{title}» expirou em {date}. Verifique-a e renove-a agora em Avaliações de riscos no Dyson-Nestbox.',
    n_class_code_guessing: 'Vários alunos de {class} atingiram hoje o limite de tentativas erradas de imagens. Alguém pode estar a tentar adivinhar com uma fotografia do código QR da turma: renove o código da turma (Turma → Código QR da turma e cartões de entrada) e verifique se está limitado à rede da escola.',
    n_meeting_confirmed: 'Reservado: a sua reunião com {from} sobre {pupil}, {date}{where}.',
    n_meeting_confirmed_video: 'Reservado: a sua reunião por vídeo com {from} sobre {pupil}, {date}. No dia, abra o calendário do Dyson-Nestbox alguns minutos antes e toque em “Entrar na videochamada”.',
    n_meeting_invite: '{from} convidou-o para uma reunião por vídeo sobre {pupil} às {date}. Abra o calendário do Dyson-Nestbox alguns minutos antes e toque em “Entrar na videochamada”.',
    ics_attached: 'Para a adicionar ao seu calendário, abra o ficheiro anexo (meeting.ics).',
    n_meeting_summary: '{from} enviou-lhe um pequeno resumo da sua reunião de {date}. Pode lê-lo no calendário.',
    n_evening_open: 'Reunião de pais “{title}” no dia {date}: pode marcar as suas reuniões no calendário a partir de {opens}.',
    n_meeting_moved: 'A sua reunião de {was} passou para {date} com {from}.',
    n_meeting_waitlist_free: 'Ficou livre uma hora com {from} ({date}). Marque-a no calendário se lhe convier.',
    n_meeting_teacher_changed: 'A sua reunião de {date} passa a ser com {from}.',
    n_meeting_reminder_video: 'Amanhã: a sua reunião por vídeo com {from} às {date}. Abra o calendário do Dyson-Nestbox alguns minutos antes e toque em “Entrar na videochamada”.',
    push_body: '{n} novidades no Dyson-Nestbox',
    push_body_one: '1 novidade no Dyson-Nestbox',
    push_body_none: 'Há novidades no Dyson-Nestbox',
    weekly_vocab: '{name} praticou {n} palavras em francês esta semana. Pergunte por «{word}» em casa!',
    hello: 'Olá {name},',
    invite_subject: 'A sua conta Dyson-Nestbox em {school}',
    invite_body: 'Foi convidado para o Dyson-Nestbox em {school}. Use esta ligação para configurar a sua conta. Funciona durante 7 dias.',
    invite_button: 'Configurar a minha conta',
    magic_subject: 'Entrar no Dyson-Nestbox',
    magic_body: 'Use esta ligação para entrar. Funciona uma vez e expira em 15 minutos.',
    magic_button: 'Entrar',
    ignore: 'Se não pediu isto, pode ignorar este e-mail.',
    notify_subject: 'Novidades no Dyson-Nestbox ({school})',
    notify_intro: 'Eis as novidades:',
    notify_button: 'Abrir o Dyson-Nestbox',
    n_work: '{pupil} tem um novo trabalho no seu ninho.',
    n_message: 'Nova mensagem de {from}.',
    n_thread_added: '{from} adicionou-o a uma conversa com um encarregado de educação.',
    n_shared_work: '{from} partilhou um trabalho consigo.',
    urgent_subject: 'Mensagem urgente de um encarregado de educação ({school})',
    urgent_body: '{from} enviou uma mensagem urgente sobre {pupil}. Leia-a assim que puder.',
    urgent_button: 'Ler a mensagem',
    n_announcement: 'Novo anúncio: {title}',
    n_problem_report: '{name} comunicou um problema. Ver Administração → Estado.',
    n_task_nudge: 'Lembrete: {pupil} ainda não entregou “{task}”.',
    weekly_subject: 'Esta semana em {school}',
    weekly_intro: 'Eis o que aconteceu esta semana no Dyson-Nestbox.',
    weekly_child: '{name}: {work} novos trabalhos, {feedback} comentários do professor, {steps} próximos passos.',
    weekly_best: 'Melhor trabalho da semana de {name}: “{title}”.',
    weekly_untitled: 'um trabalho',
    weekly_best_alt: 'Melhor trabalho da semana de {name}',
    weekly_picture_note: 'Escolheu receber uma imagem por e-mail. Pode desativar isto em Definições → Informações por e-mail.',
    n_event: 'Novo no calendário: {title} ({date})',
    n_event_changed: 'Alteração no calendário: {title} ({date})',
    n_event_cancelled: 'Cancelado: {title} ({date})',
    n_event_reminder: 'Amanhã: {title} ({date})',
    n_meetings_open: '{from} abriu horários de reunião com os pais para {date}. Reserve um horário no calendário.',
    n_meeting_booked: '{from} reservou uma reunião sobre {pupil} a {date}.',
    n_meeting_cancelled: 'A reunião de {date} foi cancelada ({from}).',
    n_meeting_reminder: 'Amanhã: a sua reunião com {from} a {date}.',
    n_live_lesson: '{from} começou uma aula em direto para {class}: {title}. O seu filho pode juntar-se agora a partir do seu próprio Dyson-Nestbox, com o cartão de entrada em casa.',
    n_live_planned: '{from} planeou uma aula em direto para {class} a {date}: {title}. O seu filho junta-se a partir do seu próprio Dyson-Nestbox, com o cartão de entrada em casa.',
    n_server_alert_disk: 'O servidor Dyson-Nestbox está a ficar sem espaço em disco ({value} % livre). Veja Admin → Estado do servidor.',
    n_server_alert_cpu: 'O servidor Dyson-Nestbox está muito ocupado há 10 minutos (processador a {value} %). Veja Admin → Estado do servidor.',
    n_server_alert_memory: 'O servidor Dyson-Nestbox tem pouca memória ({value} % em uso). Veja Admin → Estado do servidor.',
    n_returned: 'Um trabalho foi devolvido a {pupil} para melhorar.',
    pack_subject: 'O Hatch pack de {pupil} está pronto',
    pack_body: 'O ano letivo terminou. Os trabalhos de {pupil} no Dyson-Nestbox estão prontos para descarregar como Hatch pack. Abre em qualquer navegador, mesmo sem internet.',
    pack_deadline: 'Descarregue-o antes de {date}. Depois dessa data, os trabalhos de {pupil} são apagados definitivamente do Dyson-Nestbox.',
    pack_button: 'Descarregar o Hatch pack',
    reminder_subject: 'Lembrete: descarregue o Hatch pack de {pupil}',
    concern_subject: 'Foi comunicada uma preocupação no Dyson-Nestbox',
    concern_body: 'Um membro da comunidade escolar comunicou uma preocupação. Entre para a ler.',
    reset_subject: 'Repor a sua palavra-passe do Dyson-Nestbox',
    reset_body: 'Alguém pediu para repor a palavra-passe da sua conta Dyson-Nestbox em {school}. Use esta ligação para escolher uma nova palavra-passe. Funciona uma vez e expira em 60 minutos.',
    reset_button: 'Escolher uma nova palavra-passe',
    reset_admin_body: 'Um administrador de {school} enviou-lhe uma ligação para escolher uma nova palavra-passe do Dyson-Nestbox. Funciona uma vez e expira em 60 minutos.',
    test_subject: 'E-mail de teste do Dyson-Nestbox',
    test_body: 'Este é um e-mail de teste do Dyson-Nestbox em {school}. Se o consegue ler, o e-mail funciona.',
    link_fallback: 'Se o botão não funcionar, copie este endereço para o seu navegador:',
    footer: 'Enviado pelo Dyson-Nestbox para {school}. Altere as definições de e-mail na aplicação.',
  },
  it: {
    n_pupil_locked: '{pupil} ({class}) ha scelto troppe volte le immagini di accesso sbagliate oggi ed è bloccato fino a domani. Potete sbloccarlo o dargli nuove immagini nella pagina dell’alunno.',
    n_library_overdue: '{pupil} ha ancora il libro della biblioteca «{title}», che doveva essere restituito il {date}. Aiutate {pupil} a riportarlo a scuola, per favore.',
    n_library_reserved_ready: 'Il libro prenotato da {pupil}, «{title}», aspetta nella biblioteca della scuola. {pupil} può andare a prenderlo.',
    n_library_charge: 'La biblioteca della scuola ha registrato che {pupil} ha perso o danneggiato «{title}». La scuola ti chiede di pagare {amount}. Ti dirà come pagare; se il libro salta fuori, riportalo per favore.',
    n_form_new: '{teacher} vi chiede qualcosa su «{title}» per {pupil}. Rispondete, per favore, nella pagina di {pupil} su Dyson-Nestbox entro il {date}.',
    n_form_new_open: '{teacher} vi chiede qualcosa su «{title}» per {pupil}. Rispondete, per favore, nella pagina di {pupil} su Dyson-Nestbox.',
    n_form_reminder: 'Un promemoria: rispondete, per favore, a «{title}» per {pupil} su Dyson-Nestbox. Le risposte servono entro il {date}.',
    n_form_changed: 'La scuola ha modificato «{title}» dopo la vostra risposta per {pupil}. Rileggetelo su Dyson-Nestbox e confermate la risposta – fino ad allora non conta.',
    n_cover_given: '{teacher} ha affidato a {who} la supplenza in {class} dal {from} al {to}. Potete vederla o terminarla in Supplenze.',
    n_room_request: '{teacher} vorrebbe prenotare {room} il {date}. Potete accettare o rifiutare in Aule → Richieste.',
    n_room_approved: 'La vostra prenotazione di {room} il {date} è stata confermata da {by}.{reason}',
    n_room_refused: 'La vostra prenotazione di {room} il {date} non è stata accettata da {by}.{reason}',
    n_room_cancelled: 'La vostra prenotazione di {room} il {date} è stata annullata da {by}.{reason}',
    n_room_reminder: 'Promemoria: avete prenotato {room} il {date} fino alle {until}.',
    n_room_closed: '{room} è chiuso/a il giorno della vostra prenotazione ({date}).{reason} Verificate se vi serve ancora o prenotate altro.',
    n_club_place: '{child} ha ora un posto in {club}. Se {child} non lo vuole più, potete rinunciarvi in Club.',
    n_club_cancelled: '{club} non si svolge il {date}.{note} Assicuratevi che {child} venga ritirato/a come al solito.',
    n_club_absent: '{child} è stato/a segnato/a assente da {club} oggi ({date}). Se non ve lo aspettavate, contattate la scuola.',
    n_plan_review: 'Il piano di apprendimento di {child} va rivisto il {date}.',
    n_plan_shared: 'La scuola ha condiviso con voi il piano di apprendimento di {child}. Potete leggerlo e aggiungere un commento in Dyson-Nestbox.',
    n_plan_comment: 'Una famiglia ha aggiunto un commento al piano di apprendimento di {child}.',
    n_fault_reported: '{teacher} ha segnalato un guasto in {room}:{out} «{text}». Vedete Aule → Guasti.',
    n_fault_fixed: 'Il guasto che avete segnalato in {room} («{text}») è stato riparato da {by}.{reason}',
    n_fault_wont_fix: 'Il guasto che avete segnalato in {room} («{text}») è stato chiuso da {by} senza riparazione.{reason}',
    n_fault_assigned: '{by} vi chiede di controllare un guasto in {room}: «{text}».',
    n_training_due: 'Formazione e regolamenti del personale: {n} da fare presto o in ritardo – {list}. Vedete Formazione in Dyson-Nestbox.',
    n_risk_to_approve: 'Valutazione dei rischi «{title}»: {by} l’ha inviata per l’approvazione ed è in attesa di te. Vedi Valutazioni dei rischi in Dyson-Nestbox.',
    n_risk_returned: 'Valutazione dei rischi «{title}»: {by} te l’ha rimandata con un commento. Vedi Valutazioni dei rischi in Dyson-Nestbox.',
    n_risk_approved: 'La valutazione dei rischi «{title}» è stata approvata ed è ora in vigore.',
    n_risk_due_30: 'La valutazione dei rischi «{title}» scade il {date}, entro 30 giorni. Controllala e rinnovala in Valutazioni dei rischi in Dyson-Nestbox.',
    n_risk_due_7: 'La valutazione dei rischi «{title}» scade il {date}, entro una settimana. Controllala e rinnovala in Valutazioni dei rischi in Dyson-Nestbox.',
    n_risk_overdue: 'La valutazione dei rischi «{title}» è scaduta il {date}. Controllala e rinnovala ora in Valutazioni dei rischi in Dyson-Nestbox.',
    n_class_code_guessing: 'Diversi alunni di {class} hanno raggiunto oggi il limite di tentativi sbagliati con le immagini. Qualcuno potrebbe provare a indovinare con una foto del codice QR della classe: rinnovate il codice della classe (Classe → Codice QR della classe e schede di accesso) e verificate che sia limitato alla rete della scuola.',
    n_meeting_confirmed: 'Prenotato: il vostro incontro con {from} su {pupil}, {date}{where}.',
    n_meeting_confirmed_video: 'Prenotato: il vostro incontro in video con {from} su {pupil}, {date}. Il giorno stesso, aprite il calendario di Dyson-Nestbox qualche minuto prima e toccate “Partecipa alla videochiamata”.',
    n_meeting_invite: '{from} vi ha invitato a un incontro in video su {pupil} il {date}. Aprite il calendario di Dyson-Nestbox qualche minuto prima e toccate “Partecipa alla videochiamata”.',
    ics_attached: 'Per aggiungerlo al vostro calendario, aprite il file allegato (meeting.ics).',
    n_meeting_summary: '{from} vi ha inviato un breve riassunto del vostro incontro del {date}. Potete leggerlo nel calendario.',
    n_evening_open: 'Colloqui con i genitori “{title}” il {date}: potete prenotare i vostri incontri nel calendario dal {opens}.',
    n_meeting_moved: 'Il vostro incontro del {was} è stato spostato al {date} con {from}.',
    n_meeting_waitlist_free: 'Si è liberato un orario con {from} ({date}). Prenotatelo nel calendario se vi va bene.',
    n_meeting_teacher_changed: 'Il vostro incontro del {date} sarà ora con {from}.',
    n_meeting_reminder_video: 'Domani: il vostro incontro in video con {from} il {date}. Aprite il calendario di Dyson-Nestbox qualche minuto prima e toccate “Partecipa alla videochiamata”.',
    push_body: '{n} novità su Dyson-Nestbox',
    push_body_one: '1 novità su Dyson-Nestbox',
    push_body_none: 'C’è qualcosa di nuovo su Dyson-Nestbox',
    weekly_vocab: '{name} ha esercitato {n} parole francesi questa settimana. Chiedi «{word}» a casa!',
    hello: 'Ciao {name},',
    invite_subject: 'Il tuo account Dyson-Nestbox presso {school}',
    invite_body: 'Sei stato invitato su Dyson-Nestbox presso {school}. Usa questo link per configurare il tuo account. Funziona per 7 giorni.',
    invite_button: 'Configura il mio account',
    magic_subject: 'Accedi a Dyson-Nestbox',
    magic_body: 'Usa questo link per accedere. Funziona una sola volta e scade dopo 15 minuti.',
    magic_button: 'Accedi',
    ignore: 'Se non l’hai richiesto tu, puoi ignorare questa email.',
    notify_subject: 'Novità su Dyson-Nestbox ({school})',
    notify_intro: 'Ecco le novità:',
    notify_button: 'Apri Dyson-Nestbox',
    n_work: '{pupil} ha un nuovo lavoro nel suo nido.',
    n_message: 'Nuovo messaggio da {from}.',
    n_thread_added: '{from} ti ha aggiunto a una conversazione con un genitore.',
    n_shared_work: '{from} ha condiviso un lavoro con te.',
    urgent_subject: 'Messaggio urgente da un genitore ({school})',
    urgent_body: '{from} ha inviato un messaggio urgente su {pupil}. Leggilo appena possibile.',
    urgent_button: 'Leggi il messaggio',
    n_announcement: 'Nuovo avviso: {title}',
    n_problem_report: '{name} ha segnalato un problema. Vedi Amministrazione → Stato.',
    n_task_nudge: 'Promemoria: {pupil} non ha ancora consegnato “{task}”.',
    weekly_subject: 'Questa settimana a {school}',
    weekly_intro: 'Ecco cosa è successo questa settimana su Dyson-Nestbox.',
    weekly_child: '{name}: {work} nuovi lavori, {feedback} commenti dell’insegnante, {steps} prossimi passi.',
    weekly_best: 'Il lavoro migliore della settimana di {name}: “{title}”.',
    weekly_untitled: 'un lavoro',
    weekly_best_alt: 'Il lavoro migliore della settimana di {name}',
    weekly_picture_note: 'Hai scelto di ricevere un’immagine via email. Puoi disattivarlo in Impostazioni → Aggiornamenti via email.',
    n_event: 'Nuovo nel calendario: {title} ({date})',
    n_event_changed: 'Modifica nel calendario: {title} ({date})',
    n_event_cancelled: 'Annullato: {title} ({date})',
    n_event_reminder: 'Domani: {title} ({date})',
    n_meetings_open: '{from} ha aperto degli orari per i colloqui con i genitori il {date}. Prenota un orario nel calendario.',
    n_meeting_booked: '{from} ha prenotato un colloquio su {pupil} il {date}.',
    n_meeting_cancelled: 'Il colloquio del {date} è stato annullato ({from}).',
    n_meeting_reminder: 'Domani: il tuo colloquio con {from} il {date}.',
    n_live_lesson: '{from} ha iniziato una lezione in diretta per {class}: {title}. Tuo figlio può partecipare ora dal proprio Dyson-Nestbox, con la sua tessera di accesso da casa.',
    n_live_planned: '{from} ha programmato una lezione in diretta per {class} il {date}: {title}. Tuo figlio partecipa dal proprio Dyson-Nestbox, con la sua tessera di accesso da casa.',
    n_server_alert_disk: 'Il server Dyson-Nestbox sta esaurendo lo spazio su disco ({value} % libero). Guarda Admin → Stato del server.',
    n_server_alert_cpu: 'Il server Dyson-Nestbox è molto occupato da 10 minuti (processore al {value} %). Guarda Admin → Stato del server.',
    n_server_alert_memory: 'Il server Dyson-Nestbox ha poca memoria ({value} % in uso). Guarda Admin → Stato del server.',
    n_returned: 'Un lavoro è stato restituito a {pupil} per migliorarlo.',
    pack_subject: 'L’Hatch pack di {pupil} è pronto',
    pack_body: 'L’anno scolastico è finito. I lavori di {pupil} su Dyson-Nestbox sono pronti da scaricare come Hatch pack. Si apre in qualsiasi browser, anche senza internet.',
    pack_deadline: 'Scaricalo prima del {date}. Dopo questa data, i lavori di {pupil} vengono cancellati definitivamente da Dyson-Nestbox.',
    pack_button: 'Scarica l’Hatch pack',
    reminder_subject: 'Promemoria: scarica l’Hatch pack di {pupil}',
    concern_subject: 'È stata segnalata una preoccupazione su Dyson-Nestbox',
    concern_body: 'Un membro della comunità scolastica ha segnalato una preoccupazione. Accedi per leggerla.',
    reset_subject: 'Reimposta la password di Dyson-Nestbox',
    reset_body: 'Qualcuno ha chiesto di reimpostare la password del tuo account Dyson-Nestbox presso {school}. Usa questo link per scegliere una nuova password. Funziona una sola volta e scade dopo 60 minuti.',
    reset_button: 'Scegli una nuova password',
    reset_admin_body: 'Un amministratore di {school} ti ha inviato un link per scegliere una nuova password di Dyson-Nestbox. Funziona una sola volta e scade dopo 60 minuti.',
    test_subject: 'Email di prova di Dyson-Nestbox',
    test_body: 'Questa è un’email di prova di Dyson-Nestbox presso {school}. Se riesci a leggerla, l’email funziona.',
    link_fallback: 'Se il pulsante non funziona, copia questo indirizzo nel tuo browser:',
    footer: 'Inviata da Dyson-Nestbox per {school}. Puoi cambiare le impostazioni delle email nell’app.',
  },
};

export function tr(lang, key, vars = {}) {
  const s = (T[lang] && T[lang][key]) || T.en[key] || key;
  // 1.22.0: an amount in euro cents is written the way the reader's language writes it (€12.50 / 12,50 €)
  if (vars.cents !== undefined && vars.amount === undefined) {
    const v = (Number(vars.cents) / 100).toFixed(2);
    vars = { ...vars, amount: lang === 'en' ? `€${v}` : `${v.replace('.', ',')} €` };
  }
  return s.replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? ''));
}

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Build a simple, accessible email that also looks right in Outlook and Gmail:
// table layout, inline styles, a real link under the button, and a plain-text part.
// lines = paragraphs; button = {label, url}
export function compose({ lang, school, name, subject, lines, button, image }) {
  const hello = name ? tr(lang, 'hello', { name }) : '';
  const footer = tr(lang, 'footer', { school });
  const text = [hello, '', ...lines.flatMap((l) => [l, '']), button ? `${button.label}:\n${button.url}` : '', '', '—', footer].join('\n');
  const p = (x, style = '') => `<p style="margin:0 0 14px;${style}">${esc(x)}</p>`;
  const html = `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="color-scheme" content="light"><title>${esc(subject)}</title></head>
<body style="margin:0;padding:0;background:#F4F1EC;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#2B2118">
<div style="display:none;max-height:0;overflow:hidden">${esc(lines[0] || subject)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F4F1EC"><tr><td align="center" style="padding:28px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px">
<tr><td style="padding:0 4px 14px;font-size:15px;color:#6B5B4E"><strong style="color:#5C3219;font-size:17px">Dyson-Nestbox</strong>&nbsp;·&nbsp;${esc(school || '')}</td></tr>
<tr><td style="background:#FFFFFF;border:1px solid #E6DED3;border-top:4px solid #7E4828;border-radius:8px;padding:28px 28px 16px;font-size:16px;line-height:1.55">
${hello ? p(hello) : ''}${lines.map((l) => p(l)).join('')}
${image ? `<p style="margin:0 0 14px"><img src="cid:${esc(image.cid)}" alt="${esc(image.alt || '')}" width="480" style="max-width:100%;height:auto;border-radius:8px;border:1px solid #E6DED3"></p>${image.note ? p(image.note, 'font-size:13px;color:#6B5B4E') : ''}` : ''}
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

export function buildMime({ from, to, subject, text, html, images = [], attachments = [] }) {
  const boundary = 'nb' + crypto.randomBytes(12).toString('hex');
  const related = 'nr' + crypto.randomBytes(12).toString('hex');
  const mixed = 'nm' + crypto.randomBytes(12).toString('hex');
  const domain = addressOnly(from).split('@')[1] || 'localhost';
  const fromHeader = /</.test(from) ? from.replace(/^(.*?)\s*</, (m, n) => `${encodeHeader(n.trim())} <`) : from;
  const b64 = (s) => Buffer.from(s).toString('base64').replace(/.{76}/g, '$&\r\n');
  return [
    `From: ${fromHeader}`, `To: ${to}`, `Subject: ${encodeHeader(subject)}`, `Date: ${new Date().toUTCString()}`,
    `Message-ID: <${crypto.randomBytes(16).toString('hex')}@${domain}>`, 'MIME-Version: 1.0', 'Auto-Submitted: auto-generated',
    // 1.16.0: files attached to the e-mail (a calendar file when a family books a meeting)
    ...(attachments.length ? [`Content-Type: multipart/mixed; boundary="${mixed}"`, '', `--${mixed}`] : []),
    ...(images.length ? [`Content-Type: multipart/related; boundary="${related}"`, '', `--${related}`] : []),
    `Content-Type: multipart/alternative; boundary="${boundary}"`, '',
    `--${boundary}`, 'Content-Type: text/plain; charset=utf-8', 'Content-Transfer-Encoding: base64', '', b64(text),
    `--${boundary}`, 'Content-Type: text/html; charset=utf-8', 'Content-Transfer-Encoding: base64', '', b64(html),
    `--${boundary}--`, '',
    // 1.9.0: pictures shown inside the email (the weekly summary, when a family chose it)
    ...images.flatMap((im) => [`--${related}`, `Content-Type: ${im.mime}`, 'Content-Transfer-Encoding: base64', `Content-ID: <${im.cid}>`, `Content-Disposition: inline; filename="${im.cid}.${im.mime.split('/')[1]}"`, '', b64(im.data)]),
    ...(images.length ? [`--${related}--`, ''] : []),
    ...attachments.flatMap((a) => [`--${mixed}`, `Content-Type: ${a.mime}; name="${a.filename}"`, 'Content-Transfer-Encoding: base64', `Content-Disposition: attachment; filename="${a.filename}"`, '', b64(a.data)]),
    ...(attachments.length ? [`--${mixed}--`, ''] : []),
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
  /** `schoolId` (1.35.2): which school the message belongs to, so the admin "email check" page shows a school only its own. */
  async send({ to, subject, text, html, images, attachments, schoolId = null }) {
    const from = this.cfg.smtp?.from || this.cfg.mailFrom;
    const mime = buildMime({ from, to, subject, text, html, images, attachments });
    const entry = { to, subject, text, images: (images || []).map((im) => im.cid), attachments: (attachments || []).map((a) => a.filename), at: new Date().toISOString(), status: 'sending', schoolId };
    this.sent.push(entry);
    if (this.sent.length > 50) this.sent.shift();
    if (!this.cfg.smtp) {
      fs.mkdirSync(this.outbox, { recursive: true, mode: 0o700 });
      fs.writeFileSync(path.join(this.outbox, `${Date.now()}-${crypto.randomBytes(4).toString('hex')}.eml`), mime, { mode: 0o600 });
      entry.status = 'outbox';
      debug('mail', 'written to outbox', JSON.stringify(subject).slice(0, 80));
      return 'written_to_outbox';
    }
    try {
      let helo = 'localhost';
      try { helo = new URL(this.cfg.baseUrl).hostname || helo; } catch {}
      await smtpSession({ ...this.cfg.smtp, helo }, from, to, mime);
      entry.status = 'sent';
      debug('mail', 'sent', JSON.stringify(subject).slice(0, 80));
      return 'sent';
    } catch (e) {
      entry.status = 'failed';
      debug('mail', 'failed', e.code || String(e.message || e).slice(0, 120));
      entry.error = String(e.message || e).replace(/AUTH \S+ \S+/g, 'AUTH …').slice(0, 300);
      throw e;
    }
  }
}
