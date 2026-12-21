# Dyson-Nestbox – the country of your school

*For school admins and data protection officers · by James Dyson · 19 December 2026 · since version 1.38.0*

[Français](#francais) · [Deutsch](#deutsch) · [Lëtzebuergesch](#letzebuergesch)

> **Not legal advice.** This page says which facts Dyson-Nestbox shows for each country and where each fact comes from. Laws and telephone numbers change. Check them for your school, and ask a lawyer of your country when you are unsure.

## 1. What the setting does

Dyson-Nestbox was written for schools in Luxembourg. Until 1.38.0 every server named the GDPR, the CNPD and 112, wherever it was.

Under **Admin → School settings → Country** each school now chooses its country. The setting changes four things:

- the **privacy page** `/privacy` and the page **What Dyson-Nestbox stores**: the data protection law and the authority to complain to;
- the **letter to parents**: the authority to complain to;
- **Report a concern**: the number to call when a child is in immediate danger, and the children's helpline;
- **consent** and the **accessibility statement**: the two references to Luxembourg law are shown only to schools in Luxembourg.

A school that changes nothing stays on Luxembourg. The person who runs the server can set another default for all its schools with `COUNTRY` (see [configuration](../install/configuration.md)).

## 2. The countries and the source of each fact

| Country | Law named | Authority | Danger now | Police | Children's helpline | Illegal content on the internet |
|---|---|---|---|---|---|---|
| Luxembourg `LU` | GDPR | CNPD (cnpd.public.lu) | 112 | 113 | Kanner-Jugendtelefon 116 111 | BEE SECURE Stopline |
| France `FR` | GDPR | CNIL (cnil.fr) | 112 | 17 | Allô enfance en danger 119 | Point de Contact |
| Germany `DE` | GDPR | the authority of the school's federal state | 112 | 110 | Nummer gegen Kummer 116 111 | jugendschutz.net |
| United Kingdom `GB` | UK GDPR | ICO (ico.org.uk) | 999 | 101 | Childline 0800 1111 | Internet Watch Foundation |
| The Gambia `GM` | Personal Data Protection and Privacy Act | Information Commission | no single number (1.47.0): police 117, ambulance 116, fire 118, and the nearest police station and health centre | 117 | Child Helpline Gambia 199 | INHOPE |
| Another country `XX` | none named | "of your country" | "the emergency services" | – | – | INHOPE |

Sources, read on 19 December 2026:

- **Luxembourg, France, Germany, United Kingdom:** the authorities' own sites (cnpd.public.lu, cnil.fr, ico.org.uk); the helplines' own sites (kjt.lu, allo119.gouv.fr, nummergegenkummer.de, childline.org.uk); the hotlines are members of INHOPE (stopline.bee-secure.lu, pointdecontact.net, jugendschutz.net, iwf.org.uk). Germany has one data protection authority for each federal state, so the page names none.
- **The Gambia, the law:** the National Assembly lists the Data Protection and Privacy Bill, 2024 as assented (https://assembly.gm/bills/364). Section 1 of the text gives the short title "Personal Data Protection and Privacy". The supervisor is the Information Commission, set up by the Access to Information Act, 2021.
- **The Gambia, emergency numbers:** police 117, ambulance 116, fire 118 (travel advice of Australia, https://www.smartraveller.gov.au/destinations/africa/gambia, and of Canada, https://travel.gc.ca/assistance/embassies-consulates/gambia-the). The United Kingdom's travel advice warns that these numbers do not work everywhere and that police and fire stations have their own numbers (https://www.gov.uk/foreign-travel-advice/the-gambia/getting-help). **Write the number of your nearest police station and health centre into your school's own procedure.**
- **The Gambia, Child Helpline 199:** https://findahelpline.com/countries/gm/topics/parenting and https://humantraffickinghotline.org/en/service-provider/child-helpline-gambia.

Dyson-Nestbox names the Gambian law without section numbers, because the numbering of the Act as published may differ from the bill.

## 3. A school in The Gambia: what to do

The section numbers below are those of the bill on the National Assembly's site. Check them against the Act as published, and ask the Information Commission when the Act came into force: the text gives no date.

- [ ] Choose **The Gambia** under Admin → School settings → Country.
- [ ] Write the school's privacy notice. Start from [the template](privacy-notice.md) and replace the references to the GDPR and the CNPD. Name the reason the law allows for each use (s. 5).
- [ ] A child is anyone under 18. Where a use rests on consent, ask a parent or guardian (s. 7). Dyson-Nestbox records each parent's answers under **Consent**.
- [ ] Keep a record of processing (s. 30). [The template](record-of-processing.md) fits; change the references.
- [ ] Before a use with a high risk, assess it (s. 31). [The template](dpia.md) fits; change the references.
- [ ] A breach: tell the Information Commission within 72 hours, and the people concerned without delay when the risk is high (ss. 32 and 33). [The procedure](breach-procedure.md) has the steps; replace the CNPD with the Information Commission.
- [ ] A State school is a public authority and needs a data protection officer (s. 34). Ask your ministry who that is.
- [ ] Where is the server? Data may leave The Gambia only with adequate protection (s. 37). We found no rule that data must stay in the country. Write down where the server is and why the protection is adequate, and sign [the agreement](processor-agreement.md) with whoever hosts it.
- [ ] People have the right to see, correct and delete their data and to object (ss. 9 to 15). They complain to the Information Commission (s. 40).
- [ ] Write the telephone numbers of your nearest police station and health centre into the school's child-protection procedure.
- [ ] Parents without an email address (1.39.0): add them without one and print a sign-in letter. See [parents without email](../admin/parents-without-email.md).

## 4. What the setting does not do

- It does not translate the legal templates in this folder. They are written for the GDPR.
- It does not change how long data is kept, or what is never stored. Those rules are the same everywhere.
- The accessibility statement names a law only for Luxembourg. A school elsewhere publishes the statement without one.
- The interface is in English, French, German, Luxembourgish, Portuguese and Italian. Mandinka, Wolof and Fula are not available yet.
- Accounts without an email address are for parents in every country, not only The Gambia: see [parents without email](../admin/parents-without-email.md).
- The United States is not in the list: it has no single data protection law or authority. Choose **Another country**.

## 5. Adding a country

Add a profile to `server/countries.js`, its name to `web/js/country.js` and the six translations, a row with a source for every fact to this page, and a line to `tests/countries.test.js`. Never guess a number.

---

<a id="francais"></a>

## Français

# Dyson-Nestbox – le pays de votre école

> **Ceci n’est pas un conseil juridique.** Cette page indique quels faits Dyson-Nestbox affiche pour chaque pays et d’où vient chaque fait. Les lois et les numéros changent. Vérifiez-les pour votre école et demandez à un juriste de votre pays en cas de doute.

### 1. À quoi sert le réglage

Dyson-Nestbox a été écrit pour les écoles du Luxembourg. Jusqu’à la version 1.38.0, chaque serveur nommait le RGPD, la CNPD et le 112, où qu’il soit.

Sous **Administration → Paramètres de l’école → Pays**, chaque école choisit maintenant son pays. Le réglage change quatre choses :

- la **page de confidentialité** `/privacy` et la page **Ce que Dyson-Nestbox enregistre** : la loi sur la protection des données et l’autorité auprès de laquelle réclamer ;
- la **lettre aux parents** : l’autorité auprès de laquelle réclamer ;
- **Signaler une inquiétude** : le numéro à appeler quand un enfant est en danger immédiat, et la ligne d’écoute pour enfants ;
- le **consentement** et la **déclaration d’accessibilité** : les deux références au droit luxembourgeois ne s’affichent que pour les écoles du Luxembourg.

Une école qui ne change rien reste sur le Luxembourg. La personne qui gère le serveur peut fixer un autre pays par défaut pour toutes ses écoles avec `COUNTRY` (voir [configuration](../install/configuration.md)).

### 2. Les pays

Le tableau et les sources de la partie anglaise valent pour toutes les langues : Luxembourg, France, Allemagne, Royaume-Uni, Gambie et « Un autre pays ». Pour l’Allemagne, la page ne nomme aucune autorité, car chaque Land a la sienne. Pour « Un autre pays », aucune loi, aucune autorité et aucun numéro ne sont nommés.

Pour la Gambie : la loi est le Personal Data Protection and Privacy Act, l’autorité est l’Information Commission, la police répond au 117, l’ambulance au 116, les pompiers au 118 et la Child Helpline Gambia au 199. Les conseils aux voyageurs du Royaume-Uni préviennent que ces numéros ne fonctionnent pas partout. **Inscrivez dans la procédure de l’école le numéro du poste de police et du centre de santé les plus proches.**

### 3. Une école en Gambie : que faire

Les numéros d’articles sont ceux du projet de loi publié par l’Assemblée nationale. Vérifiez-les dans la loi publiée et demandez à l’Information Commission depuis quand la loi s’applique : le texte ne donne pas de date.

- [ ] Choisissez **Gambie** sous Administration → Paramètres de l’école → Pays.
- [ ] Rédigez l’avis de confidentialité de l’école à partir du [modèle](privacy-notice.fr.md) et remplacez les références au RGPD et à la CNPD. Nommez la raison que la loi admet pour chaque utilisation (art. 5).
- [ ] Un enfant est toute personne de moins de 18 ans. Quand une utilisation repose sur le consentement, demandez-le à un parent ou tuteur (art. 7).
- [ ] Tenez un registre des traitements (art. 30) et évaluez d’abord toute utilisation à risque élevé (art. 31).
- [ ] Une violation de données : prévenez l’Information Commission dans les 72 heures, et les personnes concernées sans délai quand le risque est élevé (art. 32 et 33).
- [ ] Une école publique est une autorité publique et a besoin d’un délégué à la protection des données (art. 34). Demandez à votre ministère.
- [ ] Où est le serveur ? Les données ne quittent la Gambie qu’avec une protection adéquate (art. 37). Nous n’avons trouvé aucune règle qui oblige à garder les données dans le pays. Notez où est le serveur et signez [le contrat](processor-agreement.md) avec l’hébergeur.
- [ ] Les personnes peuvent consulter, corriger et supprimer leurs données et s’opposer (art. 9 à 15). Elles réclament auprès de l’Information Commission (art. 40).

### 4. Ce que le réglage ne fait pas

- Il ne traduit pas les modèles juridiques de ce dossier : ils sont écrits pour le RGPD.
- Il ne change ni les durées de conservation ni ce qui n’est jamais enregistré.
- La déclaration d’accessibilité ne nomme une loi que pour le Luxembourg.
- L’interface n’existe pas encore en mandingue, en wolof ni en peul.
- Les États-Unis ne sont pas dans la liste : choisissez **Un autre pays**.

---

<a id="deutsch"></a>

## Deutsch

# Dyson-Nestbox – das Land Ihrer Schule

> **Keine Rechtsberatung.** Diese Seite sagt, welche Angaben Dyson-Nestbox für jedes Land zeigt und woher jede Angabe stammt. Gesetze und Telefonnummern ändern sich. Prüfen Sie sie für Ihre Schule und fragen Sie im Zweifel eine Juristin oder einen Juristen Ihres Landes.

### 1. Was die Einstellung bewirkt

Dyson-Nestbox wurde für Schulen in Luxemburg geschrieben. Bis Version 1.38.0 nannte jeder Server die DSGVO, die CNPD und die 112, egal wo er stand.

Unter **Verwaltung → Schuleinstellungen → Land** wählt jede Schule jetzt ihr Land. Die Einstellung ändert vier Dinge:

- die **Datenschutzseite** `/privacy` und die Seite **Was Dyson-Nestbox speichert**: das Datenschutzgesetz und die Behörde für Beschwerden;
- den **Elternbrief**: die Behörde für Beschwerden;
- **Eine Sorge melden**: die Nummer, wenn ein Kind in unmittelbarer Gefahr ist, und das Kindertelefon;
- **Einwilligung** und **Erklärung zur Barrierefreiheit**: Die beiden Verweise auf luxemburgisches Recht sehen nur Schulen in Luxemburg.

Eine Schule, die nichts ändert, bleibt bei Luxemburg. Wer den Server betreibt, kann mit `COUNTRY` ein anderes Land für alle Schulen vorgeben (siehe [Konfiguration](../install/configuration.md)).

### 2. Die Länder

Die Tabelle und die Quellen im englischen Teil gelten für alle Sprachen: Luxemburg, Frankreich, Deutschland, Vereinigtes Königreich, Gambia und „Ein anderes Land“. Für Deutschland nennt die Seite keine Behörde, denn jedes Bundesland hat seine eigene. Für „Ein anderes Land“ werden kein Gesetz, keine Behörde und keine Nummer genannt.

Für Gambia: Das Gesetz ist der Personal Data Protection and Privacy Act, die Behörde ist die Information Commission, die Polizei hat die 117, der Rettungsdienst die 116, die Feuerwehr die 118 und die Child Helpline Gambia die 199. Die Reisehinweise des Vereinigten Königreichs warnen, dass diese Nummern nicht überall funktionieren. **Schreiben Sie die Nummern der nächsten Polizeistation und des nächsten Gesundheitszentrums in das Verfahren Ihrer Schule.**

### 3. Eine Schule in Gambia: was zu tun ist

Die Abschnittsnummern sind die des Gesetzentwurfs auf der Seite der Nationalversammlung. Prüfen Sie sie im veröffentlichten Gesetz und fragen Sie die Information Commission, seit wann das Gesetz gilt: Der Text nennt kein Datum.

- [ ] Wählen Sie **Gambia** unter Verwaltung → Schuleinstellungen → Land.
- [ ] Schreiben Sie den Datenschutzhinweis der Schule nach der [Vorlage](privacy-notice.de.md) und ersetzen Sie die Verweise auf DSGVO und CNPD. Nennen Sie für jede Verwendung den Grund, den das Gesetz zulässt (Abschnitt 5).
- [ ] Ein Kind ist jede Person unter 18 Jahren. Beruht eine Verwendung auf Einwilligung, fragen Sie einen Elternteil oder Vormund (Abschnitt 7).
- [ ] Führen Sie ein Verzeichnis der Verarbeitungen (Abschnitt 30) und bewerten Sie jede Verwendung mit hohem Risiko vorher (Abschnitt 31).
- [ ] Eine Datenpanne: Melden Sie sie der Information Commission binnen 72 Stunden und den Betroffenen unverzüglich, wenn das Risiko hoch ist (Abschnitte 32 und 33).
- [ ] Eine staatliche Schule ist eine Behörde und braucht eine Datenschutzbeauftragte oder einen Datenschutzbeauftragten (Abschnitt 34). Fragen Sie Ihr Ministerium.
- [ ] Wo steht der Server? Daten dürfen Gambia nur mit angemessenem Schutz verlassen (Abschnitt 37). Eine Pflicht, die Daten im Land zu halten, haben wir nicht gefunden. Notieren Sie den Standort und schließen Sie [den Vertrag](processor-agreement.md) mit dem Hoster.
- [ ] Menschen dürfen ihre Daten einsehen, berichtigen und löschen lassen und widersprechen (Abschnitte 9 bis 15). Beschwerden gehen an die Information Commission (Abschnitt 40).

### 4. Was die Einstellung nicht tut

- Sie übersetzt die Rechtsvorlagen in diesem Ordner nicht: Sie sind für die DSGVO geschrieben.
- Sie ändert weder die Speicherdauer noch das, was nie gespeichert wird.
- Die Erklärung zur Barrierefreiheit nennt nur für Luxemburg ein Gesetz.
- Die Oberfläche gibt es noch nicht auf Mandinka, Wolof oder Fula.
- Die USA stehen nicht in der Liste: Wählen Sie **Ein anderes Land**.

---

<a id="letzebuergesch"></a>

## Lëtzebuergesch

# Dyson-Nestbox – d’Land vun Ärer Schoul

> **Keng Rechtsberodung.** Dës Säit seet, wéi eng Informatiounen Dyson-Nestbox fir all Land weist a wou all Informatioun hierkënnt. Gesetzer an Telefonsnummeren änneren. Kontrolléiert se fir Är Schoul a frot am Zweiwel e Jurist aus Ärem Land.

### 1. Wat d’Astellung mécht

Dyson-Nestbox gouf fir Schoulen zu Lëtzebuerg geschriwwen. Bis d’Versioun 1.38.0 huet all Server d’DSGVO, d’CNPD an den 112 genannt, egal wou e stoung.

Ënner **Administratioun → Astellunge vun der Schoul → Land** wielt all Schoul elo hiert Land. D’Astellung ännert véier Saachen:

- d’**Dateschutzsäit** `/privacy` an d’Säit **Wat Dyson-Nestbox späichert**: d’Dateschutzgesetz an d’Autoritéit fir Plainten;
- de **Bréif un d’Elteren**: d’Autoritéit fir Plainten;
- **Eng Suerg mellen**: d’Nummer, wann e Kand an direkter Gefor ass, an den Telefon fir Kanner;
- d’**Averständnis** an d’**Deklaratioun iwwer d’Accessibilitéit**: Déi zwee Verweiser op Lëtzebuerger Recht gesinn nëmme Schoulen zu Lëtzebuerg.

Eng Schoul, déi näischt ännert, bleift bei Lëtzebuerg. Wien de Server bedreift, kann mat `COUNTRY` en anert Land fir all seng Schoule virginn (kuckt [Konfiguratioun](../install/configuration.md)).

### 2. D’Länner

D’Tabell an d’Quellen am engleschen Deel gëlle fir all Sproochen: Lëtzebuerg, Frankräich, Däitschland, Vereenegt Kinnekräich, Gambia an „En anert Land“. Fir Däitschland nennt d’Säit keng Autoritéit, well all Bundesland seng eegen huet. Fir „En anert Land“ gi kee Gesetz, keng Autoritéit a keng Nummer genannt.

Fir Gambia: D’Gesetz ass de Personal Data Protection and Privacy Act, d’Autoritéit ass d’Information Commission, d’Police huet den 117, d’Ambulanz den 116, d’Pompjeeën den 118 an d’Child Helpline Gambia den 199. D’Reesrotschléi vum Vereenegte Kinnekräich warnen, datt dës Nummeren net iwwerall fonctionéieren. **Schreift d’Nummere vun der nooster Policestatioun a vum noosten Gesondheetszentrum an d’Prozedur vun Ärer Schoul.**

### 3. Eng Schoul a Gambia: wat ze maachen ass

D’Abschnittsnummere sinn déi vum Gesetzesprojet op der Säit vun der Nationalversammlung. Kontrolléiert se am publizéierte Gesetz a frot d’Information Commission, zënter wéini d’Gesetz gëllt: Den Text nennt keen Datum.

- [ ] Wielt **Gambia** ënner Administratioun → Astellunge vun der Schoul → Land.
- [ ] Schreift d’Dateschutzerklärung vun der Schoul no der [Virlag](privacy-notice.lb.md) an ersetzt d’Verweiser op DSGVO an CNPD. Nennt fir all Notzung de Grond, deen d’Gesetz erlaabt (Abschnitt 5).
- [ ] E Kand ass all Persoun ënner 18 Joer. Wann eng Notzung op Averständnis berout, frot en Elterendeel oder Tuteur (Abschnitt 7).
- [ ] Féiert e Register vun de Veraarbechtungen (Abschnitt 30) a bewäert all Notzung mat héijem Risiko am Viraus (Abschnitt 31).
- [ ] Eng Dateverletzung: Mellt se der Information Commission bannent 72 Stonnen an de betraffene Leit direkt, wann de Risiko héich ass (Abschnitter 32 an 33).
- [ ] Eng Staatsschoul ass eng ëffentlech Autoritéit a brauch en Dateschutzbeoptraagten (Abschnitt 34). Frot Äre Ministère.
- [ ] Wou steet de Server? Donnéeën däerfe Gambia nëmme mat adequatem Schutz verloossen (Abschnitt 37). Eng Flicht, d’Donnéeën am Land ze halen, hu mir net fonnt. Notéiert, wou de Server steet, an ënnerschreift [de Kontrakt](processor-agreement.md) mam Hoster.
- [ ] D’Leit däerfen hir Donnéeë gesinn, korrigéieren a läsche loossen a widderspriechen (Abschnitter 9 bis 15). Plainte ginn un d’Information Commission (Abschnitt 40).

### 4. Wat d’Astellung net mécht

- Si iwwersetzt d’Rechtsvirlagen an dësem Dossier net: Si si fir d’DSGVO geschriwwen.
- Si ännert weder d’Späicherdauer nach dat, wat ni gespäichert gëtt.
- D’Deklaratioun iwwer d’Accessibilitéit nennt nëmme fir Lëtzebuerg e Gesetz.
- D’Interface gëtt et nach net op Mandinka, Wolof oder Fula.
- D’USA stinn net an der Lëscht: Wielt **En anert Land**.
