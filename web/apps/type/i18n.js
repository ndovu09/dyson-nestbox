// SPDX-FileCopyrightText: 2026 James Dyson (Dyson-Fereday Education)
// SPDX-License-Identifier: EUPL-1.2
// Dyson-Fereday Typing - interface text in English, French, German and Luxembourgish.
// Every key must exist in all four languages: run checkI18n() in the console to list gaps.
// Luxembourgish uses the ISO 639-1 code "lb" (older saved setting "lu" is converted).

const APP_VERSION = "6.1";
const LAST_UPDATED = "2026-11-25"; // change this date with every release

const MONTHS = {
  en: ["January","February","March","April","May","June","July","August","September","October","November","December"],
  fr: ["janvier","février","mars","avril","mai","juin","juillet","août","septembre","octobre","novembre","décembre"],
  de: ["Januar","Februar","März","April","Mai","Juni","Juli","August","September","Oktober","November","Dezember"],
  lb: ["Januar","Februar","Mäerz","Abrëll","Mee","Juni","Juli","August","September","Oktober","November","Dezember"]
};
function formatDate(iso, lang) {
  const [y, m, d] = String(iso).split("-").map(Number);
  if (!y || !m || !d) return String(iso);
  const months = MONTHS[lang] || MONTHS.en;
  const sep = (lang === "de" || lang === "lb") ? ". " : " ";
  return `${d}${sep}${months[m - 1]} ${y}`;
}

const i18n = {
  en: {
    appTitle: "Dyson-Fereday Typing", skip: "Skip to the levels",
    langLabel: "Language", layoutLabel: "Keyboard layout",
    soundOn: "🔊 Sound: ON", soundOff: "🔇 Sound: OFF", darkMode: "🌙 Dark Mode", dyslexia: "🔤 Easy-read font",
    ninjaOn: "🥷 Ninja Mode: ON", ninjaOff: "🥷 Ninja Mode: OFF",
    homeMenu: "🏠 Home Menu", chooseAdv: "Choose Your Adventure", trophiesBtn: "🏆 Trophies",
    avatarLocker: "🔓 Avatar Locker", streak: "Streak:", speedLabel: "Speed:", accLabel: "Accuracy:", targetSpeedLabel: "Goal:",
    prevBest: "Ghost = your previous best (or the boss)",
    diploma: "🏆 DIPLOMA OF TYPING 🏆", printCert: "🖨️ Print Certificate", nextLesson: "➡️ Next Lesson", homeMenuBtn: "🎮 Menu",
    namePlaceholder: "Name for printing", typingHero: "Typing Hero",
    privTitle: "🔒 Your Privacy", priv1: "1. No personal data: we never ask for your name, email or address.",
    priv2: "2. Your scores stay on this device. Nothing is sent to us.",
    priv3: "3. No AI, no adverts, no trackers, no cookies.",
    priv4: "4. You can delete everything with “Reset My Progress”.",
    parentNote: "👨‍👩‍👧 For Parents and Teachers",
    parentDesc: "Progress is kept only in this browser's storage. The site uses no artificial intelligence and loads nothing from other companies.",
    privLink: "Read the full privacy notice", a11yLink: "Accessibility statement",
    dashboard: "📈 Teacher Dashboard", privBtn: "Privacy", resetBtn: "🗑️ Reset My Progress",
    syncBtn: "💾 Save/Load Progress", installBtn: "📱 Install App",
    lastUpdated: "Last updated:", storyNote: "Story passages are in English, from public-domain books.",
    level: "Level", part: "Part", locked: "Locked - finish the level before to open it",
    theme_found: "Foundations", theme_alice: "Alice in Wonderland", theme_pan: "Peter Pan", theme_adv: "Advanced Camp",
    theme_tm: "The Time Machine", theme_sh: "Sherlock Holmes",
    boss: "BOSS", finalBoss: "FINAL BOSS",
    boss_29: "The Typist Master", boss_59: "Queen of Hearts", boss_89: "Captain Hook", boss_109: "The Clockwork Robot",
    theme_oz: "The Wizard of Oz", boss_249: "The Wicked Witch of the West", howToBtn: "▶️ How to play (video)", howToTitle: "▶️ How to use Dyson-Fereday Typing", howToIntro: "Watch Cemi the Cemani chicken show you how everything works. Subtitles are available in English, French, German and Luxembourgish (CC button).", videoFallback: "Your browser cannot play this video.", boss_154: "The Morlocks", boss_199: "Professor Moriarty",
    bossBattle: "BOSS BATTLE", bossTarget: "Target", bossDefeated: "👑 BOSS DEFEATED!", bossWon: "❌ The boss won! Try again!",
    bestKeys: "Best keys:", practiseKeys: "Practise:", starsNeed: "3 stars need {n} WPM on this level.",
    notSaved: "Result not saved - please type the passage yourself, without pasting.",
    assistiveTag: "(assistive input)",
    toastTitle: "Achievement Unlocked!", trophyTitle: "🏆 Trophy Cabinet", trophyDesc: "Unlock badges as you master touch typing!", closeCabinet: "Close",
    ach_first_step_t: "First Step", ach_first_step_d: "Complete Level 1",
    ach_speed_demon_t: "Speed Demon", ach_speed_demon_d: "Reach 30+ WPM on any level",
    ach_sniper_t: "Sniper", ach_sniper_d: "Finish a level with 100% accuracy",
    ach_on_fire_t: "Unstoppable", ach_on_fire_d: "Achieve a 20+ streak combo",
    ach_boss_slayer_t: "Boss Slayer", ach_boss_slayer_d: "Defeat a boss in battle",
    ach_star_collector_t: "Star Collector", ach_star_collector_d: "Collect 30 stars in total",
    ach_night_owl_t: "Night Owl", ach_night_owl_d: "Play a level in Dark Mode",
    ach_shadow_ninja_t: "Shadow Ninja", ach_shadow_ninja_d: "Play a level in Ninja Mode",
    av_auto: "Auto (story theme)", av_dog: "🐕 Dog Racer (10⭐)", av_car: "🏎️ Sports Car (30⭐)", av_rocket: "🚀 Rocketship (50⭐)",
    av_dragon: "🐉 Dragon (100⭐)", av_train: "🚂 Steam Train (150⭐)",
    syncTitle: "💾 Progress Code",
    syncDesc: "Moving to another computer? Make a progress code here, copy it, then paste it on the new computer. The code contains only your stars, trophies, times and scores.",
    syncPlaceholder: "Paste a progress code here...", genCode: "Make My Code", loadCode: "Load Progress",
    codeMade: "Your code is ready. Copy it and keep it somewhere safe.", codeLoaded: "Progress loaded. The page will now refresh.",
    codeInvalid: "That code doesn't work. Please check you copied all of it.", codeError: "Sorry, the code could not be made.",
    finishBtn: "🚪 Finish & clear this computer",
    finishDesc: "Your progress code is in the box above. Copy it first! Then press the button below to remove your progress from this computer.",
    finishConfirm: "Clear this computer now", finishDone: "Done. This computer no longer holds your progress.",
    confirmReset: "Delete all typing progress on this computer?",
    placementBtn: "🎯 Placement Test", placementTitle: "🎯 Placement Test",
    placementIntro: "Type this short passage at your normal speed. We will suggest where to start.",
    placementResult: "You typed {wpm} WPM with {acc}% accuracy. We suggest starting at level {lvl}.",
    startHere: "▶️ Start at level {lvl}",
    weakBtn: "🛠️ Practise My Weak Keys", weakTitle: "Weak keys practice: {keys}",
    weakNone: "Play a few levels first, then we can find your weak keys.",
    space: "SPACE", shift: "Shift", inputLabel: "Type the passage here", passageLabel: "Passage to type",
    teacherSettings: "Teacher settings (this computer only)",
    unlockAll: "Unlock all levels", assistive: "Allow assistive input (dictation, switch access). Results are marked.",
    // Dashboard
    dashTitle: "📊 Student Progress Dashboard", csvBtn: "⬇️ Download CSV for Excel", backBtn: "⬅️ Back to Game",
    guideTitle: "👨‍🏫 Teacher Guide",
    guide1t: "1. Privacy first:", guide1: "Nothing is stored online. Everything shown here comes from this browser on this computer.",
    guide2t: "2. Quick check:", guide2: "Look at the chart at the end of the lesson to see speed and accuracy over time.",
    guide3t: "3. Export:", guide3: "Download the CSV to keep a copy in your own grading folder.",
    chartTitle: "Typing speed over time (WPM)", historyTitle: "Detailed history",
    colDate: "Date", colLevel: "Level", colWpm: "Speed (WPM)", colAcc: "Accuracy", colNote: "Note",
    noHistory: "No results on this computer yet.", placementNote: "Placement test", weakNote: "Weak keys practice"
  },

  fr: {
    appTitle: "Dyson-Fereday Typing", skip: "Aller aux niveaux",
    langLabel: "Langue", layoutLabel: "Disposition du clavier",
    soundOn: "🔊 Son : ACTIVÉ", soundOff: "🔇 Son : DÉSACTIVÉ", darkMode: "🌙 Mode sombre", dyslexia: "🔤 Police facile à lire",
    ninjaOn: "🥷 Mode ninja : ACTIVÉ", ninjaOff: "🥷 Mode ninja : DÉSACTIVÉ",
    homeMenu: "🏠 Menu principal", chooseAdv: "Choisis ton aventure", trophiesBtn: "🏆 Trophées",
    avatarLocker: "🔓 Vestiaire d'avatars", streak: "Série :", speedLabel: "Vitesse :", accLabel: "Précision :", targetSpeedLabel: "Objectif :",
    prevBest: "Fantôme = ton meilleur score (ou le boss)",
    diploma: "🏆 DIPLÔME DE DACTYLOGRAPHIE 🏆", printCert: "🖨️ Imprimer le certificat", nextLesson: "➡️ Leçon suivante", homeMenuBtn: "🎮 Menu",
    namePlaceholder: "Nom pour l'impression", typingHero: "Héros du clavier",
    privTitle: "🔒 Ta vie privée", priv1: "1. Aucune donnée personnelle : nous ne demandons jamais ton nom, ton e-mail ou ton adresse.",
    priv2: "2. Tes scores restent sur cet appareil. Rien ne nous est envoyé.",
    priv3: "3. Pas d'IA, pas de publicité, pas de traceurs, pas de cookies.",
    priv4: "4. Tu peux tout effacer avec « Effacer ma progression ».",
    parentNote: "👨‍👩‍👧 Pour les parents et les enseignants",
    parentDesc: "La progression est conservée uniquement dans le stockage de ce navigateur. Le site n'utilise aucune intelligence artificielle et ne charge rien d'autres entreprises.",
    privLink: "Lire la politique de confidentialité complète", a11yLink: "Déclaration d'accessibilité",
    dashboard: "📈 Tableau de bord enseignant", privBtn: "Confidentialité", resetBtn: "🗑️ Effacer ma progression",
    syncBtn: "💾 Sauvegarder/Charger", installBtn: "📱 Installer l'app",
    lastUpdated: "Dernière mise à jour :", storyNote: "Les textes des histoires sont en anglais, tirés de livres du domaine public.",
    level: "Niveau", part: "Partie", locked: "Verrouillé - termine le niveau précédent pour l'ouvrir",
    theme_found: "Bases", theme_alice: "Alice au pays des merveilles", theme_pan: "Peter Pan", theme_adv: "Camp avancé",
    theme_tm: "La Machine à explorer le temps", theme_sh: "Sherlock Holmes",
    boss: "BOSS", finalBoss: "BOSS FINAL",
    boss_29: "Le Maître dactylo", boss_59: "La Reine de cœur", boss_89: "Capitaine Crochet", boss_109: "Le Robot mécanique",
    theme_oz: "Le Magicien d'Oz", boss_249: "La Méchante Sorcière de l'Ouest", howToBtn: "▶️ Comment jouer (vidéo)", howToTitle: "▶️ Comment utiliser Dyson-Fereday Typing", howToIntro: "Regarde Cemi, la poule Cemani, te montrer comment tout fonctionne. Sous-titres en anglais, français, allemand et luxembourgeois (bouton CC).", videoFallback: "Ton navigateur ne peut pas lire cette vidéo.", boss_154: "Les Morlocks", boss_199: "Professeur Moriarty",
    bossBattle: "COMBAT DE BOSS", bossTarget: "Objectif", bossDefeated: "👑 BOSS VAINCU !", bossWon: "❌ Le boss a gagné ! Réessaie !",
    bestKeys: "Meilleures touches :", practiseKeys: "À travailler :", starsNeed: "3 étoiles demandent {n} mots/min à ce niveau.",
    notSaved: "Résultat non enregistré - tape le texte toi-même, sans coller.",
    assistiveTag: "(saisie assistée)",
    toastTitle: "Succès débloqué !", trophyTitle: "🏆 Vitrine des trophées", trophyDesc: "Débloque des badges en maîtrisant la frappe à l'aveugle !", closeCabinet: "Fermer",
    ach_first_step_t: "Premier pas", ach_first_step_d: "Termine le niveau 1",
    ach_speed_demon_t: "Bolide", ach_speed_demon_d: "Atteins 30 mots/min ou plus",
    ach_sniper_t: "Tireur d'élite", ach_sniper_d: "Termine un niveau avec 100 % de précision",
    ach_on_fire_t: "Inarrêtable", ach_on_fire_d: "Fais une série de 20 ou plus",
    ach_boss_slayer_t: "Tueur de boss", ach_boss_slayer_d: "Bats un boss",
    ach_star_collector_t: "Collectionneur d'étoiles", ach_star_collector_d: "Gagne 30 étoiles au total",
    ach_night_owl_t: "Oiseau de nuit", ach_night_owl_d: "Joue un niveau en mode sombre",
    ach_shadow_ninja_t: "Ninja de l'ombre", ach_shadow_ninja_d: "Joue un niveau en mode ninja",
    av_auto: "Auto (thème de l'histoire)", av_dog: "🐕 Chien de course (10⭐)", av_car: "🏎️ Voiture de sport (30⭐)", av_rocket: "🚀 Fusée (50⭐)",
    av_dragon: "🐉 Dragon (100⭐)", av_train: "🚂 Train à vapeur (150⭐)",
    syncTitle: "💾 Code de progression",
    syncDesc: "Tu changes d'ordinateur ? Crée ici un code de progression, copie-le, puis colle-le sur le nouvel ordinateur. Le code contient seulement tes étoiles, trophées, temps et scores.",
    syncPlaceholder: "Colle un code de progression ici...", genCode: "Créer mon code", loadCode: "Charger la progression",
    codeMade: "Ton code est prêt. Copie-le et garde-le en lieu sûr.", codeLoaded: "Progression chargée. La page va se recharger.",
    codeInvalid: "Ce code ne fonctionne pas. Vérifie que tu l'as copié en entier.", codeError: "Désolé, le code n'a pas pu être créé.",
    finishBtn: "🚪 Terminer et vider cet ordinateur",
    finishDesc: "Ton code de progression est dans la case ci-dessus. Copie-le d'abord ! Ensuite, appuie sur le bouton ci-dessous pour retirer ta progression de cet ordinateur.",
    finishConfirm: "Vider cet ordinateur maintenant", finishDone: "C'est fait. Cet ordinateur ne garde plus ta progression.",
    confirmReset: "Effacer toute la progression de frappe sur cet ordinateur ?",
    placementBtn: "🎯 Test de niveau", placementTitle: "🎯 Test de niveau",
    placementIntro: "Tape ce court texte à ta vitesse normale. Nous te proposerons un niveau de départ.",
    placementResult: "Tu as tapé {wpm} mots/min avec {acc} % de précision. Nous te conseillons de commencer au niveau {lvl}.",
    startHere: "▶️ Commencer au niveau {lvl}",
    weakBtn: "🛠️ Travailler mes touches faibles", weakTitle: "Entraînement touches faibles : {keys}",
    weakNone: "Joue d'abord quelques niveaux, puis nous trouverons tes touches faibles.",
    space: "ESPACE", shift: "Maj", inputLabel: "Tape le texte ici", passageLabel: "Texte à taper",
    teacherSettings: "Réglages enseignant (cet ordinateur uniquement)",
    unlockAll: "Déverrouiller tous les niveaux", assistive: "Autoriser la saisie assistée (dictée, contacteur). Les résultats sont signalés.",
    dashTitle: "📊 Tableau de bord des progrès", csvBtn: "⬇️ Télécharger le CSV pour Excel", backBtn: "⬅️ Retour au jeu",
    guideTitle: "👨‍🏫 Guide de l'enseignant",
    guide1t: "1. Confidentialité d'abord :", guide1: "Rien n'est stocké en ligne. Tout ce qui s'affiche ici vient de ce navigateur, sur cet ordinateur.",
    guide2t: "2. Contrôle rapide :", guide2: "Regarde le graphique en fin de cours pour suivre la vitesse et la précision.",
    guide3t: "3. Export :", guide3: "Télécharge le CSV pour en garder une copie dans ton dossier de notes.",
    chartTitle: "Vitesse de frappe dans le temps (mots/min)", historyTitle: "Historique détaillé",
    colDate: "Date", colLevel: "Niveau", colWpm: "Vitesse (mots/min)", colAcc: "Précision", colNote: "Remarque",
    noHistory: "Aucun résultat sur cet ordinateur pour l'instant.", placementNote: "Test de niveau", weakNote: "Touches faibles"
  },

  de: {
    appTitle: "Dyson-Fereday Typing", skip: "Zu den Leveln springen",
    langLabel: "Sprache", layoutLabel: "Tastaturlayout",
    soundOn: "🔊 Ton: AN", soundOff: "🔇 Ton: AUS", darkMode: "🌙 Dunkelmodus", dyslexia: "🔤 Leicht lesbare Schrift",
    ninjaOn: "🥷 Ninja-Modus: AN", ninjaOff: "🥷 Ninja-Modus: AUS",
    homeMenu: "🏠 Hauptmenü", chooseAdv: "Wähle dein Abenteuer", trophiesBtn: "🏆 Trophäen",
    avatarLocker: "🔓 Avatar-Spind", streak: "Serie:", speedLabel: "Tempo:", accLabel: "Genauigkeit:", targetSpeedLabel: "Ziel:",
    prevBest: "Geist = deine bisherige Bestzeit (oder der Boss)",
    diploma: "🏆 TIPP-DIPLOM 🏆", printCert: "🖨️ Urkunde drucken", nextLesson: "➡️ Nächste Lektion", homeMenuBtn: "🎮 Menü",
    namePlaceholder: "Name für den Ausdruck", typingHero: "Tipp-Held",
    privTitle: "🔒 Deine Privatsphäre", priv1: "1. Keine persönlichen Daten: Wir fragen nie nach Name, E-Mail oder Adresse.",
    priv2: "2. Deine Ergebnisse bleiben auf diesem Gerät. Nichts wird an uns gesendet.",
    priv3: "3. Keine KI, keine Werbung, keine Tracker, keine Cookies.",
    priv4: "4. Mit „Fortschritt löschen“ kannst du alles entfernen.",
    parentNote: "👨‍👩‍👧 Für Eltern und Lehrkräfte",
    parentDesc: "Der Fortschritt wird nur im Speicher dieses Browsers gehalten. Die Seite nutzt keine künstliche Intelligenz und lädt nichts von anderen Firmen.",
    privLink: "Vollständige Datenschutzerklärung lesen", a11yLink: "Erklärung zur Barrierefreiheit",
    dashboard: "📈 Lehrer-Dashboard", privBtn: "Datenschutz", resetBtn: "🗑️ Fortschritt löschen",
    syncBtn: "💾 Speichern/Laden", installBtn: "📱 App installieren",
    lastUpdated: "Zuletzt aktualisiert:", storyNote: "Die Geschichten sind auf Englisch, aus gemeinfreien Büchern.",
    level: "Level", part: "Teil", locked: "Gesperrt - beende zuerst das Level davor",
    theme_found: "Grundlagen", theme_alice: "Alice im Wunderland", theme_pan: "Peter Pan", theme_adv: "Profi-Camp",
    theme_tm: "Die Zeitmaschine", theme_sh: "Sherlock Holmes",
    boss: "BOSS", finalBoss: "ENDBOSS",
    boss_29: "Der Tipp-Meister", boss_59: "Die Herzkönigin", boss_89: "Käpt'n Hook", boss_109: "Der Uhrwerk-Roboter",
    theme_oz: "Der Zauberer von Oz", boss_249: "Die Böse Hexe des Westens", howToBtn: "▶️ So wird gespielt (Video)", howToTitle: "▶️ So funktioniert Dyson-Fereday Typing", howToIntro: "Cemi, das Cemani-Huhn, zeigt dir, wie alles funktioniert. Untertitel gibt es auf Englisch, Französisch, Deutsch und Luxemburgisch (CC-Taste).", videoFallback: "Dein Browser kann dieses Video nicht abspielen.", boss_154: "Die Morlocks", boss_199: "Professor Moriarty",
    bossBattle: "BOSSKAMPF", bossTarget: "Ziel", bossDefeated: "👑 BOSS BESIEGT!", bossWon: "❌ Der Boss hat gewonnen! Versuch es noch einmal!",
    bestKeys: "Beste Tasten:", practiseKeys: "Üben:", starsNeed: "Für 3 Sterne brauchst du hier {n} WPM.",
    notSaved: "Ergebnis nicht gespeichert - bitte tippe den Text selbst, ohne Einfügen.",
    assistiveTag: "(unterstützte Eingabe)",
    toastTitle: "Erfolg freigeschaltet!", trophyTitle: "🏆 Trophäenschrank", trophyDesc: "Schalte Abzeichen frei, während du das Zehnfingersystem lernst!", closeCabinet: "Schließen",
    ach_first_step_t: "Erster Schritt", ach_first_step_d: "Schließe Level 1 ab",
    ach_speed_demon_t: "Blitzschnell", ach_speed_demon_d: "Erreiche 30+ WPM",
    ach_sniper_t: "Scharfschütze", ach_sniper_d: "Schließe ein Level mit 100 % Genauigkeit ab",
    ach_on_fire_t: "Unaufhaltsam", ach_on_fire_d: "Schaffe eine Serie von 20+",
    ach_boss_slayer_t: "Boss-Bezwinger", ach_boss_slayer_d: "Besiege einen Boss",
    ach_star_collector_t: "Sternensammler", ach_star_collector_d: "Sammle insgesamt 30 Sterne",
    ach_night_owl_t: "Nachteule", ach_night_owl_d: "Spiele ein Level im Dunkelmodus",
    ach_shadow_ninja_t: "Schatten-Ninja", ach_shadow_ninja_d: "Spiele ein Level im Ninja-Modus",
    av_auto: "Automatisch (Thema der Geschichte)", av_dog: "🐕 Rennhund (10⭐)", av_car: "🏎️ Sportwagen (30⭐)", av_rocket: "🚀 Rakete (50⭐)",
    av_dragon: "🐉 Drache (100⭐)", av_train: "🚂 Dampflok (150⭐)",
    syncTitle: "💾 Fortschritts-Code",
    syncDesc: "Du wechselst den Computer? Erstelle hier einen Fortschritts-Code, kopiere ihn und füge ihn am neuen Computer ein. Der Code enthält nur deine Sterne, Trophäen, Zeiten und Ergebnisse.",
    syncPlaceholder: "Fortschritts-Code hier einfügen...", genCode: "Meinen Code erstellen", loadCode: "Fortschritt laden",
    codeMade: "Dein Code ist fertig. Kopiere ihn und bewahre ihn sicher auf.", codeLoaded: "Fortschritt geladen. Die Seite wird neu geladen.",
    codeInvalid: "Dieser Code funktioniert nicht. Hast du ihn vollständig kopiert?", codeError: "Der Code konnte leider nicht erstellt werden.",
    finishBtn: "🚪 Fertig - diesen Computer leeren",
    finishDesc: "Dein Fortschritts-Code steht im Feld oben. Kopiere ihn zuerst! Drücke dann unten, um deinen Fortschritt von diesem Computer zu entfernen.",
    finishConfirm: "Diesen Computer jetzt leeren", finishDone: "Erledigt. Dieser Computer speichert deinen Fortschritt nicht mehr.",
    confirmReset: "Den gesamten Tipp-Fortschritt auf diesem Computer löschen?",
    placementBtn: "🎯 Einstufungstest", placementTitle: "🎯 Einstufungstest",
    placementIntro: "Tippe diesen kurzen Text in deinem normalen Tempo. Wir schlagen dir dann ein Start-Level vor.",
    placementResult: "Du hast {wpm} WPM mit {acc} % Genauigkeit getippt. Wir empfehlen, bei Level {lvl} zu beginnen.",
    startHere: "▶️ Bei Level {lvl} beginnen",
    weakBtn: "🛠️ Meine schwachen Tasten üben", weakTitle: "Schwache Tasten üben: {keys}",
    weakNone: "Spiele zuerst ein paar Level, dann finden wir deine schwachen Tasten.",
    space: "LEERTASTE", shift: "Umschalt", inputLabel: "Tippe den Text hier", passageLabel: "Text zum Abtippen",
    teacherSettings: "Einstellungen für Lehrkräfte (nur dieser Computer)",
    unlockAll: "Alle Level freischalten", assistive: "Unterstützte Eingabe erlauben (Diktat, Schaltersteuerung). Ergebnisse werden markiert.",
    dashTitle: "📊 Lernfortschritt-Dashboard", csvBtn: "⬇️ CSV für Excel herunterladen", backBtn: "⬅️ Zurück zum Spiel",
    guideTitle: "👨‍🏫 Leitfaden für Lehrkräfte",
    guide1t: "1. Datenschutz zuerst:", guide1: "Nichts wird online gespeichert. Alles hier stammt aus diesem Browser auf diesem Computer.",
    guide2t: "2. Schneller Überblick:", guide2: "Sieh dir am Ende der Stunde das Diagramm zu Tempo und Genauigkeit an.",
    guide3t: "3. Export:", guide3: "Lade die CSV-Datei herunter, um eine Kopie in deinem Bewertungsordner zu behalten.",
    chartTitle: "Tipptempo im Zeitverlauf (WPM)", historyTitle: "Detaillierter Verlauf",
    colDate: "Datum", colLevel: "Level", colWpm: "Tempo (WPM)", colAcc: "Genauigkeit", colNote: "Hinweis",
    noHistory: "Noch keine Ergebnisse auf diesem Computer.", placementNote: "Einstufungstest", weakNote: "Schwache Tasten"
  },

  lb: {
    appTitle: "Dyson-Fereday Typing", skip: "Direkt bei d'Level",
    langLabel: "Sprooch", layoutLabel: "Tastatur-Layout",
    soundOn: "🔊 Toun: UN", soundOff: "🔇 Toun: AUS", darkMode: "🌙 Donkele Modus", dyslexia: "🔤 Liicht liesbar Schrëft",
    ninjaOn: "🥷 Ninja-Modus: UN", ninjaOff: "🥷 Ninja-Modus: AUS",
    homeMenu: "🏠 Haaptmenü", chooseAdv: "Wiel däin Abenteuer", trophiesBtn: "🏆 Trophäen",
    avatarLocker: "🔓 Avatar-Schaf", streak: "Serie:", speedLabel: "Vitess:", accLabel: "Genauegkeet:", targetSpeedLabel: "Zil:",
    prevBest: "Geescht = däi beschte Resultat (oder de Boss)",
    diploma: "🏆 TIPP-DIPLOM 🏆", printCert: "🖨️ Zertifikat drécken", nextLesson: "➡️ Nächst Lektioun", homeMenuBtn: "🎮 Menü",
    namePlaceholder: "Numm fir ze drécken", typingHero: "Tipp-Held",
    privTitle: "🔒 Däi Dateschutz", priv1: "1. Keng perséinlech Donnéeën: mir froen ni no Numm, E-Mail oder Adress.",
    priv2: "2. Deng Resultater bleiwen op dësem Apparat. Näischt gëtt un eis geschéckt.",
    priv3: "3. Keng KI, keng Reklamm, keng Tracker, keng Cookien.",
    priv4: "4. Mat „Mäi Fortschrëtt läschen“ kanns de alles ewechmaachen.",
    parentNote: "👨‍👩‍👧 Fir Elteren an Enseignanten",
    parentDesc: "De Fortschrëtt gëtt just am Späicher vun dësem Browser gehalen. D'Säit benotzt keng kënschtlech Intelligenz a lued näischt vun anere Firmen.",
    privLink: "Ganz Dateschutzerklärung liesen", a11yLink: "Erklärung zur Accessibilitéit",
    dashboard: "📈 Dashboard fir Enseignanten", privBtn: "Dateschutz", resetBtn: "🗑️ Mäi Fortschrëtt läschen",
    syncBtn: "💾 Späicheren/Lueden", installBtn: "📱 App installéieren",
    lastUpdated: "Lescht Aktualiséierung:", storyNote: "D'Geschichten sinn op Englesch, aus Bicher, déi gemeinfräi sinn.",
    level: "Level", part: "Deel", locked: "Gespaart - maach fir d'éischt de Level virdrun fäerdeg",
    theme_found: "Grondlagen", theme_alice: "Alice am Wonnerland", theme_pan: "Peter Pan", theme_adv: "Profi-Camp",
    theme_tm: "D'Zäitmaschinn", theme_sh: "Sherlock Holmes",
    boss: "BOSS", finalBoss: "LESCHTEN BOSS",
    boss_29: "De Meeschter vum Tippen", boss_59: "D'Häerzkinnigin", boss_89: "Kapitän Hook", boss_109: "De Mechanik-Roboter",
    theme_oz: "De Zauberer vun Oz", boss_249: "Déi béis Hex vum Westen", howToBtn: "▶️ Wéi spillt een (Video)", howToTitle: "▶️ Wéi een Dyson-Fereday Typing benotzt", howToIntro: "Kuck, wéi de Cemi, d'Cemani-Hong, dir alles weist. Ënnertitelen op Englesch, Franséisch, Däitsch a Lëtzebuergesch (CC-Knäppchen).", videoFallback: "Däi Browser kann dëse Video net weisen.", boss_154: "D'Morlocken", boss_199: "Professer Moriarty",
    bossBattle: "BOSSKAMPF", bossTarget: "Zil", bossDefeated: "👑 BOSS BESIEGT!", bossWon: "❌ De Boss huet gewonnen! Probéier nach eng Kéier!",
    bestKeys: "Bescht Tasten:", practiseKeys: "Üben:", starsNeed: "Fir 3 Stären brauchs de hei {n} WPM.",
    notSaved: "Resultat net gespäichert - tipp den Text w.e.g. selwer, ouni anzefügen.",
    assistiveTag: "(ënnerstëtzt Agab)",
    toastTitle: "Erfolleg fräigeschalt!", trophyTitle: "🏆 Trophäeschaf", trophyDesc: "Schalt Badgen fräi, wärend s de d'Blannschreiwe léiers!", closeCabinet: "Zoumaachen",
    ach_first_step_t: "Éischte Schrëtt", ach_first_step_d: "Maach Level 1 fäerdeg",
    ach_speed_demon_t: "Blëtzschnell", ach_speed_demon_d: "Erreech 30+ WPM",
    ach_sniper_t: "Schaarfschëtz", ach_sniper_d: "Maach e Level mat 100 % Genauegkeet fäerdeg",
    ach_on_fire_t: "Net ze stoppen", ach_on_fire_d: "Maach eng Serie vun 20+",
    ach_boss_slayer_t: "Boss-Besieger", ach_boss_slayer_d: "Besieg e Boss",
    ach_star_collector_t: "Stäresammler", ach_star_collector_d: "Sammel am Ganzen 30 Stären",
    ach_night_owl_t: "Nuetsill", ach_night_owl_d: "Spill e Level am donkele Modus",
    ach_shadow_ninja_t: "Schiet-Ninja", ach_shadow_ninja_d: "Spill e Level am Ninja-Modus",
    av_auto: "Automatesch (Thema vun der Geschicht)", av_dog: "🐕 Rennhond (10⭐)", av_car: "🏎️ Sportsauto (30⭐)", av_rocket: "🚀 Rakéit (50⭐)",
    av_dragon: "🐉 Draach (100⭐)", av_train: "🚂 Dampzuch (150⭐)",
    syncTitle: "💾 Fortschrëtts-Code",
    syncDesc: "Wiessels de de Computer? Maach hei e Fortschrëtts-Code, kopéier en a füg en um neie Computer an. De Code huet just deng Stären, Trophäen, Zäiten a Resultater.",
    syncPlaceholder: "Fortschrëtts-Code hei afügen...", genCode: "Mäi Code maachen", loadCode: "Fortschrëtt lueden",
    codeMade: "Däi Code ass prett. Kopéier en a pass gutt drop op.", codeLoaded: "Fortschrëtt gelueden. D'Säit lued sech nei.",
    codeInvalid: "Dëse Code funktionéiert net. Hues de e ganz kopéiert?", codeError: "Den Code konnt leider net gemaach ginn.",
    finishBtn: "🚪 Fäerdeg - dëse Computer eidel maachen",
    finishDesc: "Däi Fortschrëtts-Code steet uewen am Feld. Kopéier en als éischt! Dréck dann ënnen, fir däi Fortschrëtt vun dësem Computer ewechzehuelen.",
    finishConfirm: "Dëse Computer elo eidel maachen", finishDone: "Gemaach. Dëse Computer späichert däi Fortschrëtt net méi.",
    confirmReset: "De ganzen Tipp-Fortschrëtt op dësem Computer läschen?",
    placementBtn: "🎯 Aschätzungstest", placementTitle: "🎯 Aschätzungstest",
    placementIntro: "Tipp dëse kuerzen Text an dengem normalen Tempo. Mir proposéieren dann, wou s de ufänke kanns.",
    placementResult: "Du hues {wpm} WPM mat {acc} % Genauegkeet getippt. Mir roden, bei Level {lvl} unzefänken.",
    startHere: "▶️ Bei Level {lvl} ufänken",
    weakBtn: "🛠️ Meng schwaach Tasten üben", weakTitle: "Schwaach Tasten üben: {keys}",
    weakNone: "Spill fir d'éischt e puer Level, da fanne mir deng schwaach Tasten.",
    space: "ESPACE", shift: "Shift", inputLabel: "Tipp den Text hei", passageLabel: "Text fir ofzetippen",
    teacherSettings: "Astellunge fir Enseignanten (just dëse Computer)",
    unlockAll: "All Level fräischalten", assistive: "Ënnerstëtzt Agab erlaben (Diktat, Schalter-Steierung). Resultater ginn markéiert.",
    dashTitle: "📊 Dashboard vum Fortschrëtt", csvBtn: "⬇️ CSV fir Excel eroflueden", backBtn: "⬅️ Zréck bei d'Spill",
    guideTitle: "👨‍🏫 Guide fir Enseignanten",
    guide1t: "1. Dateschutz als éischt:", guide1: "Näischt gëtt online gespäichert. Alles hei kënnt aus dësem Browser op dësem Computer.",
    guide2t: "2. Séieren Iwwerbléck:", guide2: "Kuck um Enn vun der Stonn d'Grafik mat Vitess a Genauegkeet.",
    guide3t: "3. Export:", guide3: "Lued d'CSV erof, fir eng Kopie an dengem Bewäertungsdossier ze halen.",
    chartTitle: "Tipp-Vitess mat der Zäit (WPM)", historyTitle: "Detailléiert Historique",
    colDate: "Datum", colLevel: "Level", colWpm: "Vitess (WPM)", colAcc: "Genauegkeet", colNote: "Notiz",
    noHistory: "Nach keng Resultater op dësem Computer.", placementNote: "Aschätzungstest", weakNote: "Schwaach Tasten"
  }
};

function getLang() {
  let lang = null;
  try { lang = localStorage.getItem("df_lang"); } catch (e) {}
  if (lang === "lu") { lang = "lb"; try { localStorage.setItem("df_lang", "lb"); } catch (e) {} }
  return i18n[lang] ? lang : "en";
}
function t(key, vars) {
  const dict = i18n[getLang()] || i18n.en;
  let s = dict[key] !== undefined ? dict[key] : (i18n.en[key] !== undefined ? i18n.en[key] : key);
  if (vars) for (const k in vars) s = s.split("{" + k + "}").join(vars[k]);
  return s;
}
const stripEmoji = (s) => String(s).replace(/[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}️‍]/gu, "").replace(/\s+/g, " ").trim();

// Apply text to every element with data-i18n (text), data-i18n-ph (placeholder), data-i18n-aria (aria-label).
function applyI18n(root) {
  const lang = getLang();
  document.documentElement.lang = lang;
  (root || document).querySelectorAll("[data-i18n]").forEach((el) => {
    el.textContent = t(el.dataset.i18n);
    if (el.tagName === "BUTTON" || el.tagName === "A") el.setAttribute("aria-label", stripEmoji(el.textContent));
  });
  (root || document).querySelectorAll("[data-i18n-ph]").forEach((el) => { el.placeholder = t(el.dataset.i18nPh); });
  (root || document).querySelectorAll("[data-i18n-aria]").forEach((el) => { el.setAttribute("aria-label", t(el.dataset.i18nAria)); });
  const lu = document.getElementById("last-updated");
  if (lu) { lu.textContent = `${t("lastUpdated")} ${formatDate(LAST_UPDATED, lang)}`; lu.setAttribute("datetime", LAST_UPDATED); }
}

function checkI18n() {
  const base = Object.keys(i18n.en);
  const report = {};
  for (const lang of Object.keys(i18n)) {
    const missing = base.filter((k) => !(k in i18n[lang]));
    const extra = Object.keys(i18n[lang]).filter((k) => !(k in i18n.en));
    if (missing.length || extra.length) report[lang] = { missing, extra };
  }
  return Object.keys(report).length ? report : "All languages complete";
}
