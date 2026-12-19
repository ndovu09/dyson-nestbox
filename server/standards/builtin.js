// Curriculum frameworks included with Dyson-Nestbox.
//
// The statements below are SHORT SUMMARIES written for Dyson-Nestbox, in four languages,
// so teachers can find and tag the right standard quickly. They are not the official text;
// each framework links to its official source. Codes marked "nb" were made up by Dyson
// Dyson-Nestbox where the framework has none. Schools can import the official wording (and
// other frameworks such as the ISTE Standards) as CSV – see docs/guides/curriculum.md.
//
// Licences: National Curriculum in England – Open Government Licence v3.0 (Crown copyright).
// CSTA K–12 Computer Science Standards (2017) – CC BY-NC-SA 4.0; the CSTA summaries in this
// file are adapted from them and are shared under the same licence (CC BY-NC-SA 4.0).
// Luxembourg plan d'études (SCRIPT/MENJE) – area names and levels only; see plandetudes.lu.
// The Gambia (1.44.0): grades and core subjects of the Lower Basic Learning Achievement Targets (LATs) of the Ministry
// of Basic and Secondary Education (MoBSE), from its LAT handbooks on edugambia.gm – grades and subjects only. The
// handbooks state no licence, so their wording is not included: schools import it as CSV from their own copy.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2 AND CC-BY-NC-SA-4.0

export const BANDS = {
  ks1: { en: 'Key stage 1 (ages 5–7)', fr: 'Key stage 1 (5–7 ans)', de: 'Key Stage 1 (5–7 Jahre)', lb: 'Key Stage 1 (5–7 Joer)' },
  ks2: { en: 'Key stage 2 (ages 7–11)', fr: 'Key stage 2 (7–11 ans)', de: 'Key Stage 2 (7–11 Jahre)', lb: 'Key Stage 2 (7–11 Joer)' },
  y2: { en: 'Year 2', fr: 'Year 2 (6–7 ans)', de: 'Year 2 (6–7 Jahre)', lb: 'Year 2 (6–7 Joer)' },
  y3: { en: 'Year 3', fr: 'Year 3 (7–8 ans)', de: 'Year 3 (7–8 Jahre)', lb: 'Year 3 (7–8 Joer)' },
  y4: { en: 'Year 4', fr: 'Year 4 (8–9 ans)', de: 'Year 4 (8–9 Jahre)', lb: 'Year 4 (8–9 Joer)' },
  '1a': { en: 'Level 1A (ages 5–7)', fr: 'Niveau 1A (5–7 ans)', de: 'Stufe 1A (5–7 Jahre)', lb: 'Stuf 1A (5–7 Joer)' },
  '1b': { en: 'Level 1B (ages 8–11)', fr: 'Niveau 1B (8–11 ans)', de: 'Stufe 1B (8–11 Jahre)', lb: 'Stuf 1B (8–11 Joer)' },
  c1: { en: 'Cycle 1 (ages 3–6)', fr: 'Cycle 1 (3–6 ans)', de: 'Zyklus 1 (3–6 Jahre)', lb: 'Cycle 1 (3–6 Joer)' },
  c2: { en: 'Cycle 2 (ages 6–8)', fr: 'Cycle 2 (6–8 ans)', de: 'Zyklus 2 (6–8 Jahre)', lb: 'Cycle 2 (6–8 Joer)' },
  c3: { en: 'Cycle 3 (ages 8–10)', fr: 'Cycle 3 (8–10 ans)', de: 'Zyklus 3 (8–10 Jahre)', lb: 'Cycle 3 (8–10 Joer)' },
  c4: { en: 'Cycle 4 (ages 10–12)', fr: 'Cycle 4 (10–12 ans)', de: 'Zyklus 4 (10–12 Jahre)', lb: 'Cycle 4 (10–12 Joer)' },
  c24: { en: 'Cycles 2–4', fr: 'Cycles 2 à 4', de: 'Zyklen 2–4', lb: 'Cyclen 2–4' },
  // 1.44.0: The Gambia, Lower Basic (grades 1–6)
  ...Object.fromEntries([1, 2, 3, 4, 5, 6].map((n) => [`gm${n}`, { en: `Grade ${n} (Lower Basic)`, fr: `Grade ${n} (Lower Basic)`, de: `Grade ${n} (Lower Basic)`, lb: `Grade ${n} (Lower Basic)` }])),
};

export const STRANDS = {
  comp: { en: 'Computing', fr: 'Informatique', de: 'Informatik', lb: 'Informatik' },
  md: { en: 'Mathematics – multiplication and division', fr: 'Mathématiques – multiplication et division', de: 'Mathematik – Multiplikation und Division', lb: 'Mathematik – Multiplikatioun an Divisioun' },
  lang: { en: 'Languages', fr: 'Langues étrangères', de: 'Fremdsprachen', lb: 'Friemsproochen' },
  CS: { en: 'Computing systems', fr: 'Systèmes informatiques', de: 'Computersysteme', lb: 'Computersystemer' },
  NI: { en: 'Networks and the internet', fr: 'Réseaux et internet', de: 'Netzwerke und Internet', lb: 'Netzwierker an Internet' },
  DA: { en: 'Data and analysis', fr: 'Données et analyse', de: 'Daten und Analyse', lb: 'Donnéeën an Analys' },
  AP: { en: 'Algorithms and programming', fr: 'Algorithmes et programmation', de: 'Algorithmen und Programmierung', lb: 'Algorithmen a Programméierung' },
  IC: { en: 'Impacts of computing', fr: 'Impacts de l’informatique', de: 'Auswirkungen der Informatik', lb: 'Auswierkunge vun der Informatik' },
  'lb-eo': { en: 'Luxembourgish – speaking', fr: 'Luxembourgeois – s’exprimer oralement', de: 'Luxemburgisch – Sprechen', lb: 'Lëtzebuergesch – Schwätzen' },
  'lb-co': { en: 'Luxembourgish – listening', fr: 'Luxembourgeois – comprendre l’oral', de: 'Luxemburgisch – Hörverstehen', lb: 'Lëtzebuergesch – Nolauschteren' },
  // Plan d'études 2026
  'pe-c1l': { en: 'Language and Luxembourgish (cycle 1)', fr: 'Langage, langue luxembourgeoise, éveil aux langues (cycle 1)', de: 'Sprache und Luxemburgisch (Zyklus 1)', lb: 'Sprooch a Lëtzebuergesch (Cycle 1)' },
  'pe-c1': { en: 'Other cycle 1 areas', fr: 'Autres domaines du cycle 1', de: 'Weitere Bereiche in Zyklus 1', lb: 'Aner Beräicher am Cycle 1' },
  'pe-lb': { en: 'Languages – Luxembourgish', fr: 'Langues – luxembourgeois', de: 'Sprachen – Luxemburgisch', lb: 'Sproochen – Lëtzebuergesch' },
  'pe-de': { en: 'Languages – German', fr: 'Langues – allemand', de: 'Sprachen – Deutsch', lb: 'Sproochen – Däitsch' },
  'pe-fr': { en: 'Languages – French', fr: 'Langues – français', de: 'Sprachen – Französisch', lb: 'Sproochen – Franséisch' },
  'pe-ma': { en: 'Mathematics', fr: 'Mathématiques', de: 'Mathematik', lb: 'Mathematik' },
  'pe-sc': { en: 'Science, people and nature', fr: 'Éveil aux sciences, sciences humaines et naturelles', de: 'Natur, Mensch und Technik (Sachunterricht)', lb: 'Wëssenschaften, Mënsch an Natur' },
  'pe-ar': { en: 'Arts and music', fr: 'Éveil à l’esthétique, à la création et à la culture, arts et musique', de: 'Ästhetik, Gestalten, Kultur, Kunst und Musik', lb: 'Ästhetik, Gestalten, Kultur, Konscht a Musek' },
  'pe-sp': { en: 'Movement, sport and health', fr: 'Expression corporelle, psychomotricité, sports et santé', de: 'Bewegung, Psychomotorik, Sport und Gesundheit', lb: 'Beweegung, Psychomotorik, Sport a Gesondheet' },
  'pe-vs': { en: 'Living together – Life and society', fr: 'Vie en commun et valeurs – Vie et société', de: 'Zusammenleben und Werte – Leben und Gesellschaft', lb: 'Zesummeliewen a Wäerter – Liewen a Gesellschaft' },
  // 1.44.0: The Gambia – core subjects of the Lower Basic LATs
  'gm-en': { en: 'English', fr: 'Anglais', de: 'Englisch', lb: 'Englesch' },
  'gm-ma': { en: 'Mathematics', fr: 'Mathématiques', de: 'Mathematik', lb: 'Mathematik' },
  'gm-is': { en: 'Integrated Studies', fr: 'Études intégrées (Integrated Studies)', de: 'Integrierte Studien (Integrated Studies)', lb: 'Integréiert Studien (Integrated Studies)' },
  'gm-sc': { en: 'Science', fr: 'Sciences', de: 'Naturwissenschaften', lb: 'Naturwëssenschaften' },
  'gm-ses': { en: 'Social and Environmental Studies', fr: 'Études sociales et environnementales', de: 'Sozial- und Umweltkunde', lb: 'Sozial- an Ëmweltkonscht' },
  'pe-tt': { en: 'Cross-curricular themes', fr: 'Thématiques transversales', de: 'Fächerübergreifende Themen', lb: 'Fächeriwwergräifend Themen' },
};

// [code, band, strand, en, fr, de, lb]
const NC = [
  ['COMP-KS1-1', 'ks1', 'comp', 'Knows what algorithms are, that programs on devices carry them out, and that programs follow exact, clear instructions.', 'Sait ce qu’est un algorithme, que les programmes des appareils les exécutent et qu’ils suivent des instructions précises et claires.', 'Weiß, was Algorithmen sind, dass Programme auf Geräten sie ausführen und dass Programme genauen, eindeutigen Anweisungen folgen.', 'Weess, wat Algorithmen sinn, datt Programmer op Apparater se ausféieren an datt Programmer genauen, kloren Instruktioune follegen.'],
  ['COMP-KS1-2', 'ks1', 'comp', 'Writes simple programs and finds and fixes mistakes in them.', 'Écrit des programmes simples, y trouve les erreurs et les corrige.', 'Schreibt einfache Programme und findet und behebt Fehler darin.', 'Schreift einfach Programmer a fënnt a verbessert Feeler dran.'],
  ['COMP-KS1-3', 'ks1', 'comp', 'Reasons logically to predict what a simple program will do.', 'Raisonne de façon logique pour prévoir ce que fera un programme simple.', 'Sagt mit logischem Denken voraus, was ein einfaches Programm tun wird.', 'Iwwerleet logesch, fir virauszesoen, wat en einfacht Programm mécht.'],
  ['COMP-KS1-4', 'ks1', 'comp', 'Uses technology on purpose to create, organise, save, change and find digital content.', 'Utilise la technologie à dessein pour créer, organiser, enregistrer, modifier et retrouver des contenus numériques.', 'Nutzt Technik gezielt, um digitale Inhalte zu erstellen, zu ordnen, zu speichern, zu verändern und wiederzufinden.', 'Benotzt Technik gezielt, fir digital Inhalter ze maachen, ze organiséieren, ze späicheren, z’änneren an erëmzefannen.'],
  ['COMP-KS1-5', 'ks1', 'comp', 'Recognises how information technology is used outside school.', 'Reconnaît comment les technologies de l’information sont utilisées en dehors de l’école.', 'Erkennt, wie Informationstechnik außerhalb der Schule genutzt wird.', 'Erkennt, wéi Informatiounstechnik ausserhalb vun der Schoul benotzt gëtt.'],
  ['COMP-KS1-6', 'ks1', 'comp', 'Uses technology safely and respectfully, keeps personal information private, and knows where to get help with worrying content or contact online.', 'Utilise la technologie de façon sûre et respectueuse, garde ses informations personnelles privées et sait où demander de l’aide face à un contenu ou un contact inquiétant en ligne.', 'Nutzt Technik sicher und respektvoll, hält persönliche Daten privat und weiß, wo es Hilfe bei beunruhigenden Inhalten oder Kontakten im Netz gibt.', 'Benotzt Technik sécher a respektvoll, hält perséinlech Informatioune privat a weess, wou et Hëllef gëtt bei beonrouegenden Inhalter oder Kontakter online.'],
  ['COMP-KS2-1', 'ks2', 'comp', 'Designs, writes and debugs programs with a clear goal, including controlling or simulating physical systems; breaks problems into smaller parts.', 'Conçoit, écrit et corrige des programmes ayant un objectif précis, y compris pour piloter ou simuler des systèmes physiques ; décompose les problèmes en parties plus petites.', 'Entwirft, schreibt und korrigiert Programme mit klarem Ziel, auch zum Steuern oder Simulieren physischer Systeme; zerlegt Probleme in kleinere Teile.', 'Entwerft, schreift a verbessert Programmer mat engem kloren Zil, och fir physesch Systemer ze steieren oder ze simuléieren; deelt Problemer a méi kleng Deeler op.'],
  ['COMP-KS2-2', 'ks2', 'comp', 'Uses sequence, selection and repetition in programs; works with variables and different kinds of input and output.', 'Utilise la séquence, la sélection et la répétition dans les programmes ; travaille avec des variables et différentes entrées et sorties.', 'Verwendet Abfolge, Verzweigung und Wiederholung in Programmen; arbeitet mit Variablen und verschiedenen Ein- und Ausgaben.', 'Benotzt Reiefolleg, Auswiel a Widderhuelung a Programmer; schafft mat Variabelen a verschiddenen Ein- an Ausgaben.'],
  ['COMP-KS2-3', 'ks2', 'comp', 'Explains how simple algorithms work using logical reasoning, and finds and corrects errors in algorithms and programs.', 'Explique par un raisonnement logique comment fonctionnent des algorithmes simples, et repère et corrige les erreurs dans les algorithmes et les programmes.', 'Erklärt mit logischem Denken, wie einfache Algorithmen funktionieren, und findet und behebt Fehler in Algorithmen und Programmen.', 'Erkläert mat logeschem Denken, wéi einfach Algorithme funktionéieren, a fënnt a verbessert Feeler an Algorithmen a Programmer.'],
  ['COMP-KS2-4', 'ks2', 'comp', 'Understands computer networks, including the internet, the services they offer such as the web, and how they help people communicate and work together.', 'Comprend les réseaux informatiques, dont internet, les services qu’ils offrent comme le web, et comment ils aident à communiquer et à collaborer.', 'Versteht Computernetzwerke einschließlich des Internets, ihre Dienste wie das Web und wie sie beim Kommunizieren und Zusammenarbeiten helfen.', 'Versteet Computernetzwierker, och den Internet, hir Servicer wéi de Web, a wéi se hëllefen ze kommunizéieren an zesummenzeschaffen.'],
  ['COMP-KS2-5', 'ks2', 'comp', 'Uses search tools well, understands how results are chosen and ranked, and judges digital content critically.', 'Utilise bien les outils de recherche, comprend comment les résultats sont choisis et classés, et juge les contenus numériques avec esprit critique.', 'Nutzt Suchwerkzeuge gut, versteht, wie Ergebnisse ausgewählt und gereiht werden, und beurteilt digitale Inhalte kritisch.', 'Benotzt Sichmaschinne gutt, versteet, wéi Resultater ausgewielt a gerankt ginn, a beurteelt digital Inhalter kritesch.'],
  ['COMP-KS2-6', 'ks2', 'comp', 'Chooses, uses and combines software and online services on different devices to make programs, systems and content for a goal, including collecting, analysing, evaluating and presenting data.', 'Choisit, utilise et combine des logiciels et services en ligne sur différents appareils pour réaliser des programmes, systèmes et contenus répondant à un objectif, y compris collecter, analyser, évaluer et présenter des données.', 'Wählt, nutzt und kombiniert Software und Online-Dienste auf verschiedenen Geräten, um Programme, Systeme und Inhalte für ein Ziel zu erstellen, einschließlich Daten sammeln, auswerten, bewerten und präsentieren.', 'Wielt, benotzt a kombinéiert Software an Online-Servicer op verschiddenen Apparater, fir Programmer, Systemer an Inhalter fir en Zil ze maachen, och Donnéeë sammelen, analyséieren, bewäerten a presentéieren.'],
  ['COMP-KS2-7', 'ks2', 'comp', 'Uses technology safely, respectfully and responsibly, recognises acceptable and unacceptable behaviour, and knows several ways to report concerns about content and contact.', 'Utilise la technologie de façon sûre, respectueuse et responsable, distingue les comportements acceptables et inacceptables et connaît plusieurs façons de signaler un contenu ou un contact inquiétant.', 'Nutzt Technik sicher, respektvoll und verantwortungsvoll, unterscheidet akzeptables von inakzeptablem Verhalten und kennt mehrere Wege, Bedenken zu Inhalten und Kontakten zu melden.', 'Benotzt Technik sécher, respektvoll a verantwortungsvoll, erkennt akzeptabelt an net akzeptabelt Verhalen a kennt e puer Weeër, fir Suergen iwwer Inhalter a Kontakter ze mellen.'],
  ['MA-Y2-MD', 'y2', 'md', 'Recalls and uses multiplication and division facts for the 2, 5 and 10 times tables, including recognising odd and even numbers.', 'Connaît et utilise les faits de multiplication et de division des tables de 2, 5 et 10, et reconnaît les nombres pairs et impairs.', 'Kann die Mal- und Geteilt-Aufgaben der 2er-, 5er- und 10er-Reihe abrufen und anwenden und erkennt gerade und ungerade Zahlen.', 'Kann d’Mol- a Gedeelt-Rechnunge vun den Tabelle vun 2, 5 an 10 ofruffen an uwenden an erkennt gerued an ongerued Zuelen.'],
  ['MA-Y3-MD', 'y3', 'md', 'Recalls and uses multiplication and division facts for the 3, 4 and 8 times tables.', 'Connaît et utilise les faits de multiplication et de division des tables de 3, 4 et 8.', 'Kann die Mal- und Geteilt-Aufgaben der 3er-, 4er- und 8er-Reihe abrufen und anwenden.', 'Kann d’Mol- a Gedeelt-Rechnunge vun den Tabelle vun 3, 4 an 8 ofruffen an uwenden.'],
  ['MA-Y4-MD', 'y4', 'md', 'Recalls multiplication and division facts for all times tables up to 12 × 12.', 'Connaît les faits de multiplication et de division de toutes les tables jusqu’à 12 × 12.', 'Kann die Mal- und Geteilt-Aufgaben aller Reihen bis 12 × 12 abrufen.', 'Kann d’Mol- a Gedeelt-Rechnunge vun allen Tabelle bis 12 × 12 ofruffen.'],
  ['LANG-KS2-1', 'ks2', 'lang', 'Listens carefully to the spoken language and shows understanding by joining in and responding.', 'Écoute attentivement la langue parlée et montre sa compréhension en participant et en réagissant.', 'Hört der gesprochenen Sprache aufmerksam zu und zeigt Verständnis durch Mitmachen und Reagieren.', 'Lauschtert der geschwater Sprooch opmierksam no a weist duerch Matmaachen an Äntweren, datt et se versteet.'],
  ['LANG-KS2-2', 'ks2', 'lang', 'Explores the sounds and patterns of the language through songs and rhymes, and links spelling, sound and meaning.', 'Explore les sons et les structures de la langue à travers chansons et comptines, et relie orthographe, son et sens.', 'Erkundet Klänge und Muster der Sprache mit Liedern und Reimen und verbindet Schreibung, Klang und Bedeutung.', 'Entdeckt Kläng a Mustere vun der Sprooch mat Lidder a Reimer a verbënnt Schreifweis, Klang a Bedeitung.'],
  ['LANG-KS2-3', 'ks2', 'lang', 'Takes part in conversations: asks and answers questions, gives opinions, responds to others and asks for help or clarification.', 'Participe à des conversations : pose des questions et y répond, donne son avis, réagit aux autres et demande de l’aide ou des précisions.', 'Nimmt an Gesprächen teil: stellt und beantwortet Fragen, äußert Meinungen, geht auf andere ein und bittet um Hilfe oder Erklärung.', 'Hëlt un Gespréicher deel: stellt a beäntwert Froen, seet seng Meenung, geet op anerer an a freet no Hëllef oder Erklärung.'],
  ['LANG-KS2-4', 'ks2', 'lang', 'Speaks in sentences using familiar words, phrases and basic structures.', 'Parle en phrases avec des mots, expressions et structures de base connus.', 'Spricht in Sätzen mit bekannten Wörtern, Wendungen und Grundstrukturen.', 'Schwätzt a Sätz mat bekannte Wierder, Ausdréck a Grondstrukturen.'],
  ['LANG-KS2-5', 'ks2', 'lang', 'Pronounces words and uses intonation accurately enough to be understood, including when reading aloud.', 'Prononce les mots et utilise l’intonation assez justement pour être compris, y compris en lisant à voix haute.', 'Spricht Wörter und Satzmelodie so genau aus, dass man verstanden wird, auch beim Vorlesen.', 'Seet Wierder a Sazmelodie sou genee aus, datt een et versteet, och beim Virliesen.'],
  ['LANG-KS2-6', 'ks2', 'lang', 'Presents ideas and information orally to different audiences.', 'Présente oralement des idées et des informations à différents publics.', 'Präsentiert Ideen und Informationen mündlich vor verschiedenen Zuhörern.', 'Presentéiert Iddien an Informatioune mëndlech virun ënnerschiddleche Leit.'],
  ['LANG-KS2-7', 'ks2', 'lang', 'Reads carefully and shows understanding of words, phrases and simple writing.', 'Lit attentivement et montre sa compréhension de mots, d’expressions et de textes simples.', 'Liest sorgfältig und zeigt Verständnis von Wörtern, Wendungen und einfachen Texten.', 'Liest gewëssenhaft a weist, datt et Wierder, Ausdréck an einfach Texter versteet.'],
  ['LANG-KS2-8', 'ks2', 'lang', 'Enjoys and understands stories, songs, poems and rhymes in the language.', 'Apprécie et comprend des histoires, chansons, poèmes et comptines dans la langue.', 'Hat Freude an Geschichten, Liedern, Gedichten und Reimen in der Sprache und versteht sie.', 'Huet Freed u Geschichten, Lidder, Gedichter a Reimer an der Sprooch a versteet se.'],
  ['LANG-KS2-9', 'ks2', 'lang', 'Builds vocabulary and works out new words, including with a dictionary.', 'Enrichit son vocabulaire et comprend des mots nouveaux, y compris à l’aide d’un dictionnaire.', 'Erweitert den Wortschatz und erschließt neue Wörter, auch mit dem Wörterbuch.', 'Erweidert säi Wuertschatz a fënnt nei Wierder eraus, och mam Dictionnaire.'],
  ['LANG-KS2-10', 'ks2', 'lang', 'Writes phrases from memory and adapts them to make new sentences that express ideas clearly.', 'Écrit des expressions de mémoire et les adapte pour former de nouvelles phrases exprimant clairement des idées.', 'Schreibt Wendungen aus dem Gedächtnis und wandelt sie zu neuen Sätzen ab, die Ideen klar ausdrücken.', 'Schreift Ausdréck aus dem Kapp an ännert se zu neie Sätz, déi Iddie kloer ausdrécken.'],
  ['LANG-KS2-11', 'ks2', 'lang', 'Describes people, places, things and actions orally and in writing.', 'Décrit des personnes, des lieux, des objets et des actions à l’oral et à l’écrit.', 'Beschreibt Personen, Orte, Dinge und Handlungen mündlich und schriftlich.', 'Beschreift Leit, Plazen, Saachen an Handlungen mëndlech a schrëftlech.'],
  ['LANG-KS2-12', 'ks2', 'lang', 'Understands the basic grammar of the language (for example gender, common verb forms, word order) and how it compares with English.', 'Comprend la grammaire de base de la langue (par exemple le genre, les formes verbales courantes, l’ordre des mots) et la compare à l’anglais.', 'Versteht die Grundgrammatik der Sprache (zum Beispiel Genus, häufige Verbformen, Wortstellung) und vergleicht sie mit dem Englischen.', 'Versteet d’Grondgrammatik vun der Sprooch (zum Beispill Geschlecht, heefeg Verbformen, Wuertstellung) a vergläicht se mam Engleschen.'],
];

const CSTA = [
  ['1A-CS-01', '1a', 'CS', 'Chooses and uses suitable software for different tasks, and knows people have different needs and preferences.', 'Choisit et utilise un logiciel adapté à différentes tâches, et sait que les utilisateurs ont des besoins et préférences différents.', 'Wählt passende Software für verschiedene Aufgaben und weiß, dass Menschen unterschiedliche Bedürfnisse und Vorlieben haben.', 'Wielt passend Software fir verschidden Aufgaben a weess, datt Leit ënnerschiddlech Besoinen a Virléiften hunn.'],
  ['1A-CS-02', '1a', 'CS', 'Names common hardware parts and describes what they do.', 'Nomme les composants matériels courants et décrit leur rôle.', 'Benennt gängige Hardware-Teile und beschreibt, was sie tun.', 'Nennt heefeg Hardware-Deeler a beschreift, wat se maachen.'],
  ['1A-CS-03', '1a', 'CS', 'Describes simple hardware and software problems with the right words.', 'Décrit des problèmes simples de matériel et de logiciel avec les bons mots.', 'Beschreibt einfache Hardware- und Softwareprobleme mit den richtigen Begriffen.', 'Beschreift einfach Hardware- a Softwareproblemer mat de richtege Wierder.'],
  ['1A-NI-04', '1a', 'NI', 'Explains why we use passwords and uses strong ones to protect devices and information.', 'Explique pourquoi on utilise des mots de passe et en utilise de solides pour protéger appareils et informations.', 'Erklärt, wozu Passwörter dienen, und nutzt starke Passwörter zum Schutz von Geräten und Daten.', 'Erkläert, firwat mir Passwierder benotzen, a benotzt staark, fir Apparater an Informatiounen ze schützen.'],
  ['1A-DA-05', '1a', 'DA', 'Saves, copies, finds, changes and deletes information on a device, and knows that this information is data.', 'Enregistre, copie, retrouve, modifie et supprime des informations sur un appareil, et sait que ce sont des données.', 'Speichert, kopiert, findet, ändert und löscht Informationen auf einem Gerät und weiß, dass dies Daten sind.', 'Späichert, kopéiert, fënnt, ännert a läscht Informatiounen op engem Apparat a weess, datt dat Donnéeë sinn.'],
  ['1A-DA-06', '1a', 'DA', 'Collects data and shows the same data in different visual ways.', 'Collecte des données et présente les mêmes données sous différentes formes visuelles.', 'Sammelt Daten und stellt dieselben Daten auf verschiedene Arten bildlich dar.', 'Sammelt Donnéeën a weist déiselwecht Donnéeën op verschidde Manéieren als Bild.'],
  ['1A-DA-07', '1a', 'DA', 'Spots patterns in charts and graphs and uses them to make predictions.', 'Repère des régularités dans des tableaux et graphiques et s’en sert pour faire des prévisions.', 'Erkennt Muster in Diagrammen und nutzt sie für Vorhersagen.', 'Erkennt Mustere an Diagrammer a benotzt se, fir Virhersoen ze maachen.'],
  ['1A-AP-08', '1a', 'AP', 'Writes and follows step-by-step instructions (algorithms) for everyday tasks.', 'Écrit et suit des instructions pas à pas (algorithmes) pour des tâches du quotidien.', 'Schreibt und befolgt Schritt-für-Schritt-Anleitungen (Algorithmen) für Alltagsaufgaben.', 'Schreift a befollegt Schrëtt-fir-Schrëtt-Uleedungen (Algorithmen) fir alldeeglech Aufgaben.'],
  ['1A-AP-09', '1a', 'AP', 'Uses numbers or symbols to stand for information, as programs do.', 'Utilise des nombres ou des symboles pour représenter des informations, comme le font les programmes.', 'Verwendet Zahlen oder Symbole als Stellvertreter für Informationen, wie es Programme tun.', 'Benotzt Zuelen oder Symboler fir Informatiounen duerzestellen, sou wéi Programmer et maachen.'],
  ['1A-AP-10', '1a', 'AP', 'Makes programs with sequences and simple loops to share an idea or solve a problem.', 'Crée des programmes avec des séquences et des boucles simples pour exprimer une idée ou résoudre un problème.', 'Erstellt Programme mit Abfolgen und einfachen Schleifen, um eine Idee auszudrücken oder ein Problem zu lösen.', 'Mécht Programmer mat Reiefollegen an einfache Schleefen, fir eng Iddi ze weisen oder e Problem ze léisen.'],
  ['1A-AP-11', '1a', 'AP', 'Breaks the steps for solving a problem into a precise sequence of instructions.', 'Décompose les étapes de résolution d’un problème en une suite précise d’instructions.', 'Zerlegt die Schritte zur Lösung eines Problems in eine genaue Abfolge von Anweisungen.', 'Deelt d’Schrëtt fir e Problem ze léisen an eng genee Reiefolleg vun Instruktiounen op.'],
  ['1A-AP-12', '1a', 'AP', 'Plans a program: the order of events, the goal and what should happen.', 'Planifie un programme : l’ordre des événements, l’objectif et le résultat attendu.', 'Plant ein Programm: Reihenfolge der Ereignisse, Ziel und erwartetes Ergebnis.', 'Plangt e Programm: d’Reiefolleg vun den Evenementer, d’Zil an dat erwaart Resultat.'],
  ['1A-AP-13', '1a', 'AP', 'Says whose ideas or work they used when making programs.', 'Indique à qui appartiennent les idées ou créations utilisées dans ses programmes.', 'Gibt an, wessen Ideen oder Werke im eigenen Programm verwendet wurden.', 'Seet, vu wiem d’Iddien oder Wierker sinn, déi et a sengen Programmer benotzt huet.'],
  ['1A-AP-14', '1a', 'AP', 'Finds and fixes mistakes in algorithms or programs with sequences and simple loops.', 'Trouve et corrige les erreurs dans des algorithmes ou programmes avec séquences et boucles simples.', 'Findet und behebt Fehler in Algorithmen oder Programmen mit Abfolgen und einfachen Schleifen.', 'Fënnt a verbessert Feeler an Algorithmen oder Programmer mat Reiefollegen an einfache Schleefen.'],
  ['1A-AP-15', '1a', 'AP', 'Explains, with the right words, the steps and choices made while building a program.', 'Explique avec les bons mots les étapes et les choix faits pendant la création d’un programme.', 'Erklärt mit den richtigen Begriffen die Schritte und Entscheidungen beim Erstellen eines Programms.', 'Erkläert mat de richtege Wierder d’Schrëtt an d’Entscheedungen beim Maache vun engem Programm.'],
  ['1A-IC-16', '1a', 'IC', 'Compares how people lived and worked before and after a new technology.', 'Compare la vie et le travail des gens avant et après une nouvelle technologie.', 'Vergleicht, wie Menschen vor und nach einer neuen Technik lebten und arbeiteten.', 'Vergläicht, wéi d’Leit virun an no enger neier Technik gelieft a geschafft hunn.'],
  ['1A-IC-17', '1a', 'IC', 'Is respectful and responsible when working with others online.', 'Se montre respectueux et responsable en travaillant avec d’autres en ligne.', 'Verhält sich respektvoll und verantwortungsvoll beim Online-Arbeiten mit anderen.', 'Ass respektvoll a verantwortungsvoll, wann et online mat aneren zesummeschafft.'],
  ['1A-IC-18', '1a', 'IC', 'Keeps sign-in details private and signs out of devices properly.', 'Garde ses identifiants privés et se déconnecte correctement des appareils.', 'Hält Anmeldedaten geheim und meldet sich ordentlich von Geräten ab.', 'Hält seng Umeldungsdonnéeë geheim a mellt sech richteg vun den Apparater of.'],
  ['1B-CS-01', '1b', 'CS', 'Describes how the inside and outside parts of a device work together as a system.', 'Décrit comment les parties internes et externes d’un appareil fonctionnent ensemble comme un système.', 'Beschreibt, wie innere und äußere Teile eines Geräts als System zusammenarbeiten.', 'Beschreift, wéi déi bannenzeg a baussenzeg Deeler vun engem Apparat als System zesummeschaffen.'],
  ['1B-CS-02', '1b', 'CS', 'Shows how hardware and software work together to do tasks.', 'Montre comment le matériel et le logiciel fonctionnent ensemble pour accomplir des tâches.', 'Zeigt, wie Hardware und Software zusammenarbeiten, um Aufgaben zu erledigen.', 'Weist, wéi Hardware a Software zesummeschaffen, fir Aufgaben ze erleedegen.'],
  ['1B-CS-03', '1b', 'CS', 'Uses common troubleshooting steps to find solutions to simple hardware and software problems.', 'Utilise des démarches de dépannage courantes pour résoudre des problèmes simples de matériel et de logiciel.', 'Findet mit gängigen Schritten der Fehlersuche Lösungen für einfache Hardware- und Softwareprobleme.', 'Fënnt mat heefege Schrëtt vun der Feelersich Léisunge fir einfach Hardware- a Softwareproblemer.'],
  ['1B-NI-04', '1b', 'NI', 'Shows how information is split into packets, sent across networks and put back together.', 'Montre comment l’information est découpée en paquets, envoyée sur les réseaux puis réassemblée.', 'Zeigt, wie Informationen in Pakete zerlegt, über Netzwerke gesendet und wieder zusammengesetzt werden.', 'Weist, wéi Informatiounen a Päck opgedeelt, iwwer Netzwierker geschéckt an erëm zesummegesat ginn.'],
  ['1B-NI-05', '1b', 'NI', 'Talks about real online security problems and how to protect personal information.', 'Discute de problèmes réels de cybersécurité et de la protection des informations personnelles.', 'Spricht über echte Probleme der IT-Sicherheit und darüber, wie man persönliche Daten schützt.', 'Schwätzt iwwer richteg Problemer vun der Cybersécherheet a wéi een perséinlech Informatioune schützt.'],
  ['1B-DA-06', '1b', 'DA', 'Organises data in a chart or picture to show relationships and back up a point.', 'Organise des données dans un graphique ou une image pour montrer des relations et appuyer une affirmation.', 'Ordnet Daten in einem Diagramm oder Bild, um Zusammenhänge zu zeigen und eine Aussage zu stützen.', 'Organiséiert Donnéeën an engem Diagramm oder Bild, fir Zesummenhäng ze weisen an eng Ausso z’ënnerstëtzen.'],
  ['1B-DA-07', '1b', 'DA', 'Uses data to suggest causes and effects, make predictions or share an idea.', 'Utilise des données pour proposer des causes et effets, faire des prévisions ou communiquer une idée.', 'Nutzt Daten, um Ursache und Wirkung aufzuzeigen, Vorhersagen zu treffen oder eine Idee zu vermitteln.', 'Benotzt Donnéeën, fir Ursaach a Wierkung virzeschloen, Virhersoen ze maachen oder eng Iddi ze deelen.'],
  ['1B-AP-08', '1b', 'AP', 'Compares and improves different algorithms for the same task and picks the most suitable one.', 'Compare et améliore plusieurs algorithmes pour une même tâche et choisit le plus adapté.', 'Vergleicht und verbessert verschiedene Algorithmen für dieselbe Aufgabe und wählt den passendsten.', 'Vergläicht a verbessert verschidden Algorithme fir déiselwecht Aufgab a wielt dee passendsten.'],
  ['1B-AP-09', '1b', 'AP', 'Makes programs that use variables to store and change data.', 'Crée des programmes qui utilisent des variables pour stocker et modifier des données.', 'Erstellt Programme, die Variablen zum Speichern und Ändern von Daten nutzen.', 'Mécht Programmer, déi Variabele benotzen, fir Donnéeën ze späicheren an z’änneren.'],
  ['1B-AP-10', '1b', 'AP', 'Makes programs that use sequences, events, loops and conditions.', 'Crée des programmes avec des séquences, des événements, des boucles et des conditions.', 'Erstellt Programme mit Abfolgen, Ereignissen, Schleifen und Bedingungen.', 'Mécht Programmer mat Reiefollegen, Evenementer, Schleefen a Konditiounen.'],
  ['1B-AP-11', '1b', 'AP', 'Breaks problems into smaller, manageable parts to make programming easier.', 'Décompose les problèmes en parties plus petites et gérables pour faciliter la programmation.', 'Zerlegt Probleme in kleinere, überschaubare Teile, um das Programmieren zu erleichtern.', 'Deelt Problemer a méi kleng, iwwersiichtlech Deeler op, fir d’Programméieren ze vereinfachen.'],
  ['1B-AP-12', '1b', 'AP', 'Changes or remixes parts of existing programs to make something new or add features.', 'Modifie ou remixe des parties de programmes existants pour créer quelque chose de nouveau ou ajouter des fonctions.', 'Verändert oder remixt Teile bestehender Programme, um Neues zu schaffen oder Funktionen hinzuzufügen.', 'Ännert oder remixt Deeler vu bestoende Programmer, fir eppes Neies ze maachen oder Funktiounen dobäizesetzen.'],
  ['1B-AP-13', '1b', 'AP', 'Plans and improves a program step by step, using other people’s views and users’ preferences.', 'Planifie et améliore un programme étape par étape en tenant compte de l’avis des autres et des préférences des utilisateurs.', 'Plant und verbessert ein Programm Schritt für Schritt mit den Meinungen anderer und den Wünschen der Nutzer.', 'Plangt a verbessert e Programm Schrëtt fir Schrëtt mat der Meenung vun aneren an de Wënsch vun de Benotzer.'],
  ['1B-AP-14', '1b', 'AP', 'Respects others’ rights to their work and credits them when making or remixing programs.', 'Respecte les droits des autres sur leur travail et les cite en créant ou remixant des programmes.', 'Achtet die Rechte anderer an ihren Werken und nennt sie beim Erstellen oder Remixen von Programmen.', 'Respektéiert d’Rechter vun aneren un hire Wierker a nennt se beim Maachen oder Remixe vu Programmer.'],
  ['1B-AP-15', '1b', 'AP', 'Tests a program or algorithm and fixes errors so it works as intended.', 'Teste un programme ou un algorithme et corrige les erreurs pour qu’il fonctionne comme prévu.', 'Testet ein Programm oder einen Algorithmus und behebt Fehler, damit er wie gewollt funktioniert.', 'Test e Programm oder en Algorithmus a verbessert Feeler, sou datt e funktionéiert wéi geplangt.'],
  ['1B-AP-16', '1b', 'AP', 'Takes different roles in a team, with the teacher’s guidance, when designing, building and reviewing programs.', 'Assume différents rôles en équipe, guidé par l’enseignant, pour concevoir, réaliser et revoir des programmes.', 'Übernimmt mit Hilfe der Lehrkraft verschiedene Rollen im Team beim Entwerfen, Bauen und Überprüfen von Programmen.', 'Iwwerhëlt mat Hëllef vun der Léierpersoun verschidde Rollen an der Equipe beim Entwerfen, Bauen an Iwwerpréiwe vu Programmer.'],
  ['1B-AP-17', '1b', 'AP', 'Explains choices made in a program through comments, presentations or demonstrations.', 'Explique les choix faits dans un programme par des commentaires, présentations ou démonstrations.', 'Erklärt Entscheidungen in einem Programm durch Kommentare, Präsentationen oder Vorführungen.', 'Erkläert Entscheedungen an engem Programm duerch Kommentarer, Presentatiounen oder Demonstratiounen.'],
  ['1B-IC-18', '1b', 'IC', 'Discusses technologies that changed the world and how they and culture influence each other.', 'Discute de technologies qui ont changé le monde et de leurs influences réciproques avec la culture.', 'Spricht über Techniken, die die Welt verändert haben, und wie sie und die Kultur sich gegenseitig beeinflussen.', 'Schwätzt iwwer Techniken, déi d’Welt verännert hunn, a wéi si an d’Kultur sech géigesäiteg beaflossen.'],
  ['1B-IC-19', '1b', 'IC', 'Suggests ways to make technology easier to use and more accessible for different people.', 'Propose des façons de rendre la technologie plus facile à utiliser et plus accessible à des personnes différentes.', 'Schlägt Wege vor, Technik für verschiedene Menschen leichter nutzbar und zugänglicher zu machen.', 'Proposéiert Weeër, fir Technik fir verschidde Leit méi einfach ze benotzen a méi zougänglech ze maachen.'],
  ['1B-IC-20', '1b', 'IC', 'Asks different people for their views to improve something they made with computers.', 'Recueille des points de vue variés pour améliorer une réalisation informatique.', 'Holt verschiedene Sichtweisen ein, um etwas mit dem Computer Gemachtes zu verbessern.', 'Freet verschidde Leit no hirer Meenung, fir eppes ze verbesseren, wat et mam Computer gemaach huet.'],
  ['1B-IC-21', '1b', 'IC', 'Uses free-to-use media (public domain or Creative Commons) and does not copy others’ work without permission.', 'Utilise des médias libres (domaine public ou Creative Commons) et ne copie pas le travail d’autrui sans permission.', 'Nutzt frei verwendbare Medien (gemeinfrei oder Creative Commons) und kopiert keine fremden Werke ohne Erlaubnis.', 'Benotzt fräi Medien (Domaine public oder Creative Commons) a kopéiert keng Wierker vun aneren ouni Erlaabnes.'],
];

const LU = [
  ['LB-EO-C2-1', 'c2', 'lb-eo', 'Uses everyday expressions in Luxembourgish.', 'Utilise des expressions courantes de la vie quotidienne en luxembourgeois.', 'Verwendet alltägliche Ausdrücke auf Luxemburgisch.', 'Benotzt alldeeglech Ausdréck op Lëtzebuergesch.'],
  ['LB-EO-C2-2', 'c2', 'lb-eo', 'Pronounces sounds and words clearly.', 'Articule clairement les sons et les mots.', 'Spricht Laute und Wörter deutlich aus.', 'Seet Lauter a Wierder däitlech aus.'],
  ['LB-EO-C2-3', 'c2', 'lb-eo', 'Makes simple sentences in the present tense.', 'Formule des phrases simples au présent.', 'Bildet einfache Sätze im Präsens.', 'Mécht einfach Sätz am Present.'],
  ['LB-EO-C2-4', 'c2', 'lb-eo', 'Takes part in short role plays about everyday situations.', 'Participe à de courts jeux de rôle sur des situations du quotidien.', 'Spielt in kurzen Rollenspielen zu Alltagssituationen mit.', 'Mécht a kuerze Rollespiller iwwer alldeeglech Situatiounen mat.'],
  ['LB-EO-C2-5', 'c2', 'lb-eo', 'Speaks freely in a few sentences in a conversation or a short presentation.', 'S’exprime librement en quelques phrases lors d’une conversation ou d’une courte présentation.', 'Spricht in einem Gespräch oder einer kurzen Präsentation frei in einigen Sätzen.', 'Schwätzt an engem Gespréich oder enger kuerzer Presentatioun fräi an e puer Sätz.'],
  ['LB-CO-C2-1', 'c2', 'lb-co', 'Understands everyday expressions.', 'Comprend des expressions courantes de la vie quotidienne.', 'Versteht alltägliche Ausdrücke.', 'Versteet alldeeglech Ausdréck.'],
  ['LB-CO-C2-2', 'c2', 'lb-co', 'Picks out information (characters, topic, place) from a video or audio clip.', 'Identifie des informations (personnages, thème, lieu) dans un support audio ou vidéo.', 'Entnimmt einem Audio- oder Videobeitrag Informationen (Figuren, Thema, Ort).', 'Fënnt Informatiounen (Personnagen, Thema, Plaz) an engem Audio- oder Videobäitrag.'],
  ['LB-EO-C3-1', 'c3', 'lb-eo', 'Uses precise vocabulary on a range of topics.', 'Utilise un vocabulaire précis sur des thèmes variés.', 'Verwendet einen genauen Wortschatz zu verschiedenen Themen.', 'Benotzt e genaue Wuertschatz zu verschiddenen Themen.'],
];

// Plan d'études 2026 (MENJE/SCRIPT): cycles 1–2 from 2026/27, cycles 3–4 from 2027/28.
// Each item is a domain's sub-domain for one cycle. The plan describes a common core level
// (niveau socle, SO) for the end of each cycle and an advanced level (niveau avancé, AV):
// in Dyson-Nestbox, "Met" means the core level is reached and "Exceeding" the advanced level.
// Only the official area names are used here; the descriptors themselves are on plandetudes.lu.
const PE_SUB = {
  EO: ['Speaking', 'S’exprimer oralement', 'Sich mündlich ausdrücken', 'Sech mëndlech ausdrécken'],
  CO: ['Understanding speech', 'Comprendre l’oral', 'Hörverstehen', 'Mëndlecht verstoen'],
  EE: ['Writing', 'S’exprimer par écrit', 'Sich schriftlich ausdrücken', 'Sech schrëftlech ausdrécken'],
  CE: ['Reading and understanding texts', 'Comprendre l’écrit', 'Leseverstehen', 'Liesen a verstoen'],
  PH: ['Phonological awareness', 'Conscience phonologique', 'Phonologische Bewusstheit', 'Phonologescht Bewosstsinn'],
  EL: ['Discovering languages', 'Éveil aux langues', 'Begegnung mit Sprachen', 'Sproochen entdecken'],
  PA: ['Getting ready to learn to read and write', 'Préparation aux langues d’alphabétisation', 'Vorbereitung auf die Alphabetisierungssprache', 'Virbereedung op d’Alphabetiséierungssprooch'],
  NO: ['Numbers and operations', 'Nombres et opérations', 'Zahlen und Operationen', 'Zuelen an Operatiounen'],
  GM: ['Quantities and measures', 'Grandeurs et mesures', 'Größen und Messen', 'Gréissten a Moossen'],
  EF: ['Space and shapes', 'Espaces et formes', 'Raum und Form', 'Raum a Formen'],
  DF: ['Data, frequency and probability', 'Données, fréquences et probabilités', 'Daten, Häufigkeit und Wahrscheinlichkeit', 'Donnéeën, Heefegkeet a Wahrscheinlechkeet'],
  RP: ['Problem solving and computational thinking', 'Résolution de problèmes et pensée computationnelle', 'Problemlösen und informatisches Denken', 'Problemer léisen an informatescht Denken'],
  NH: ['Nature and people', 'Nature et homme', 'Natur und Mensch', 'Natur a Mënsch'],
  TO: ['Technology and technical objects', 'Technologie et objets techniques', 'Technik und technische Gegenstände', 'Technik an technesch Géigestänn'],
  TE: ['Earth and space', 'Terre et espace', 'Erde und Weltraum', 'Äerd a Weltall'],
  TV: ['Time and change', 'Temps et évolution', 'Zeit und Entwicklung', 'Zäit an Entwécklung'],
  VI: ['2D and 3D visual work', 'Visualisation bi- et tridimensionnelle', 'Zwei- und dreidimensionales Gestalten', 'Zwee- an dräidimensionaalt Gestalten'],
  GX: ['Gesture, mime and movement', 'Geste, mimique, mouvement', 'Gestik, Mimik, Bewegung', 'Gesten, Mimik, Beweegung'],
  PM: ['Speech, music and sound', 'Parole, musique, son', 'Sprache, Musik, Klang', 'Sprooch, Musek, Toun'],
  AM: ['Basic movement skills', 'Activités motrices de base', 'Grundlegende Bewegungsformen', 'Basis-Beweegungen'],
  AQ: ['Basic movement in water', 'Activités motrices de base dans l’eau', 'Grundlegende Bewegung im Wasser', 'Basis-Beweegungen am Waasser'],
  CC: ['Cooperation, competition and contact games', 'Activités de coopération, de compétition et de confrontation', 'Kooperation, Wettkampf und Zweikampf', 'Kooperatioun, Concours a Confrontatioun'],
  CX: ['Creative movement and expression', 'Activités de création et d’expression corporelle', 'Gestalten und Darstellen mit dem Körper', 'Kreativ Beweegung an Ausdrock'],
  PS: ['Self-awareness', 'Perception de soi', 'Selbstwahrnehmung', 'Sech selwer wouerhuelen'],
  MV: ['Healthy living and well-being', 'Mode de vie sain et bien-être', 'Gesunde Lebensweise und Wohlbefinden', 'Gesond liewen a Wuelbefannen'],
  MO: ['Me', 'Moi', 'Ich', 'Ech'],
  MA: ['Me and others', 'Moi et les autres', 'Ich und die anderen', 'Ech an déi aner'],
  FV: ['Ways of life, world and society', 'Formes de vie, monde et société', 'Lebensformen, Welt und Gesellschaft', 'Liewensformen, Welt a Gesellschaft'],
  HN: ['People, nature and technology', 'L’humain, la nature et la technologie', 'Mensch, Natur und Technik', 'Mënsch, Natur an Technik'],
  CU: ['Cultures and communication', 'Cultures et communication', 'Kulturen und Kommunikation', 'Kulturen a Kommunikatioun'],
  GQ: ['Big questions', 'Grandes questions', 'Große Fragen', 'Grouss Froen'],
  RM: ['Logical and mathematical reasoning', 'Raisonnement logique et mathématique', 'Logisches und mathematisches Denken', 'Logescht a mathematescht Denken'],
  DM: ['Discovering the world with all the senses', 'Découverte du monde par tous les sens', 'Die Welt mit allen Sinnen entdecken', 'D’Welt mat allen Sënner entdecken'],
  PY: ['Movement, body expression and health', 'Psychomotricité, expression corporelle et santé', 'Psychomotorik, Körperausdruck und Gesundheit', 'Psychomotorik, Kierperausdrock a Gesondheet'],
  EC: ['Creative expression, aesthetics and culture', 'Expression créatrice, éveil à l’esthétique et à la culture', 'Kreativer Ausdruck, Ästhetik und Kultur', 'Kreativen Ausdrock, Ästhetik a Kultur'],
  VC: ['Living together and values', 'Vie en commun et valeurs', 'Zusammenleben und Werte', 'Zesummeliewen a Wäerter'],
};
const PE_THEMES = [
  ['Physical, mental and social-emotional health (including safety and road safety)', 'Éducation à la santé physique, mentale et socio-émotionnelle', 'Gesundheit: körperlich, seelisch und sozial-emotional (mit Sicherheit und Verkehr)', 'Gesondheet: kierperlech, mental a sozial-emotional (mat Sécherheet a Verkéier)'],
  ['Relationships and sex education', 'Éducation sexuelle et affective', 'Sexual- und Beziehungserziehung', 'Sexual- a Bezéiungserzéiung'],
  ['Sustainable development, environment and responsible consumption', 'Éducation au développement durable, à l’environnement et à la consommation responsable', 'Nachhaltige Entwicklung, Umwelt und verantwortungsvoller Konsum', 'Nohalteg Entwécklung, Ëmwelt a verantwortleche Konsum'],
  ['Media, digital technology and artificial intelligence', 'Éducation aux médias, au numérique et à l’intelligence artificielle', 'Medien, Digitales und künstliche Intelligenz', 'Medien, Digitales a kënschtlech Intelligenz'],
  ['Economy, money and life choices', 'Éducation à l’économie, aux finances et aux choix de vie', 'Wirtschaft, Finanzen und Lebensentscheidungen', 'Wirtschaft, Finanzen a Liewensentscheedungen'],
  ['Culture, arts and heritage', 'Éducation à la culture, aux arts et au patrimoine', 'Kultur, Kunst und Kulturerbe', 'Kultur, Konscht a Patrimoine'],
  ['Democratic citizenship and human rights', 'Éducation à la citoyenneté démocratique et aux droits humains', 'Demokratische Bürgerschaft und Menschenrechte', 'Demokratesch Biergerschaft a Mënscherechter'],
];
const PE_DOMAINS = [
  ['LB', 'pe-lb', ['EO', 'CO', 'EE', 'CE']], ['DE', 'pe-de', ['EO', 'CO', 'EE', 'CE']], ['FR', 'pe-fr', ['EO', 'CO', 'EE', 'CE']],
  ['MA', 'pe-ma', ['NO', 'GM', 'EF', 'DF', 'RP']], ['SC', 'pe-sc', ['NH', 'TO', 'TE', 'TV']], ['AR', 'pe-ar', ['VI', 'GX', 'PM']],
  ['SP', 'pe-sp', ['AM', 'AQ', 'CC', 'CX', 'PS', 'MV']], ['VS', 'pe-vs', ['MO', 'MA', 'FV', 'HN', 'CU', 'GQ']],
];
function planEtudes2026() {
  const level = (n) => [`end of cycle ${n}, core level (socle)`, `niveau socle de fin de cycle ${n}`, `Sockelniveau am Ende von Zyklus ${n}`, `Socle-Niveau um Enn vum Cycle ${n}`];
  const item = (code, band, strand, sub, n) => {
    const l = level(n);
    return { key: `lu-pe26:${code}`, framework: 'lu-pe26', code, band, strand, text: { en: `${sub[0]} – ${l[0]}`, fr: `${sub[1]} – ${l[1]}`, de: `${sub[2]} – ${l[2]}`, lb: `${sub[3]} – ${l[3]}` } };
  };
  const out = [];
  for (const c of ['EO', 'CO', 'PH', 'EL', 'PA']) out.push(item(`C1-LG-${c}`, 'c1', 'pe-c1l', PE_SUB[c], 1));
  for (const c of ['RM', 'DM', 'PY', 'EC', 'VC']) out.push(item(`C1-${c}`, 'c1', 'pe-c1', PE_SUB[c], 1));
  for (const n of [2, 3, 4]) {
    for (const [d, strand, subs] of PE_DOMAINS) for (const c of subs) out.push(item(`C${n}-${d}-${c}`, `c${n}`, strand, PE_SUB[c], n));
  }
  PE_THEMES.forEach(([en, fr, de, lb], i) => out.push({ key: `lu-pe26:T${i + 1}`, framework: 'lu-pe26', code: `T${i + 1}`, band: 'c24', strand: 'pe-tt', text: { en, fr, de, lb } }));
  return out;
}

/** The Gambia (1.44.0): one standard per grade and core subject – the subject's learning achievement targets for the grade. */
function gambiaLats() {
  const subjects = (n) => (n <= 4 ? ['EN', 'MA', 'IS'] : ['EN', 'MA', 'SC', 'SES']);
  const strand = { EN: 'gm-en', MA: 'gm-ma', IS: 'gm-is', SC: 'gm-sc', SES: 'gm-ses' };
  const out = [];
  for (const n of [1, 2, 3, 4, 5, 6]) {
    for (const s of subjects(n)) {
      const name = STRANDS[strand[s]];
      out.push({ key: `gm-lat:G${n}-${s}`, framework: 'gm-lat', code: `G${n}-${s}`, band: `gm${n}`, strand: strand[s], text: {
        en: `${name.en} – learning achievement targets for Grade ${n}`, fr: `${name.fr} – objectifs d’apprentissage (LATs) de la Grade ${n}`,
        de: `${name.de} – Lernziele (LATs) für Grade ${n}`, lb: `${name.lb} – Léierziler (LATs) fir d’Grade ${n}` } });
    }
  }
  return out;
}

const make = (key, rows) => rows.map(([code, band, strand, en, fr, de, lb]) => ({ key: `${key}:${code}`, framework: key, code, band, strand, text: { en, fr, de, lb } }));

export const BUILTIN_FRAMEWORKS = [
  {
    key: 'lu-pe26', builtin: true,
    name: { en: 'Luxembourg plan d’études 2026 (fundamental education)', fr: 'Plan d’études 2026 de l’enseignement fondamental (Luxembourg)', de: 'Luxemburger Lehrplan 2026 (plan d’études, Grundschule)', lb: 'Lëtzebuerger Plan d’études 2026 (Grondschoul)' },
    source: 'https://plandetudes.lu/', licence: 'Domains, sub-domains, cycles and levels from the plan d’études (MENJE/SCRIPT 2026); labels translated by Dyson-Nestbox. Met = core level (socle), Exceeding = advanced level.',
    standards: planEtudes2026(),
  },
  {
    key: 'lu-pe', builtin: true,
    name: { en: 'Luxembourg plan d’études – Luxembourgish (earlier version)', fr: 'Plan d’études – luxembourgeois (version antérieure)', de: 'Luxemburger Lehrplan – Luxemburgisch (frühere Fassung)', lb: 'Plan d’études – Lëtzebuergesch (fréier Versioun)' },
    source: 'https://www.script.lu/', licence: 'Summaries by Dyson-Nestbox; official text by SCRIPT/MENJE',
    standards: make('lu-pe', LU),
  },
  {
    key: 'en-nc', builtin: true,
    name: { en: 'National Curriculum in England', fr: 'National Curriculum (Angleterre)', de: 'National Curriculum (England)', lb: 'National Curriculum (England)' },
    source: 'https://www.gov.uk/government/collections/national-curriculum', licence: 'Open Government Licence v3.0',
    standards: make('en-nc', NC),
  },
  {
    key: 'gm-lat', builtin: true, country: 'GM', // on by default only for schools whose Country is The Gambia
    name: { en: 'The Gambia – Lower Basic Learning Achievement Targets (MoBSE)', fr: 'Gambie – Learning Achievement Targets, Lower Basic (MoBSE)', de: 'Gambia – Learning Achievement Targets, Lower Basic (MoBSE)', lb: 'Gambia – Learning Achievement Targets, Lower Basic (MoBSE)' },
    source: 'https://www.edugambia.gm/', licence: 'Grades and core subjects from the Lower Basic LAT handbooks of the Ministry of Basic and Secondary Education (MoBSE); the targets’ wording is not included – import it as CSV from your school’s copy.',
    standards: gambiaLats(),
  },
  {
    key: 'csta', builtin: true,
    name: { en: 'CSTA K–12 Computer Science Standards (2017)', fr: 'Standards CSTA K–12 en informatique (2017)', de: 'CSTA K–12 Informatik-Standards (2017)', lb: 'CSTA K–12 Informatik-Standarden (2017)' },
    source: 'https://csteachers.org/k12standards/', licence: 'CC BY-NC-SA 4.0',
    standards: make('csta', CSTA),
  },
];
export const BUILTIN_BY_KEY = new Map(BUILTIN_FRAMEWORKS.flatMap((f) => f.standards.map((s) => [s.key, s])));
