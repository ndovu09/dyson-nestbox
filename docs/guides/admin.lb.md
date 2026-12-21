<!-- translated from admin.md, sha256 27415e9dfa79 -->
# Guide fir d’Administrateure vun der Schoul

Dir këmmert Iech ëm den Dyson-Nestbox vun Ärer Schoul: d’Leit, d’Klassen, d’Astellungen an d’Enn vum Schouljoer. D’Admins kënnen all Donnéeë vun der Schoul gesinn, dofir muss Äre Kont d’**Umeldung an zwee Schrëtt** benotzen. Zënter der Versioun 1.28.2 kann en Admin, deen se net ugeschalt huet, näischt anescht maachen, bis en et gemaach huet, an Admin-Sessiounen hale no 2 Stonnen ouni Notzung op.

## 1. Äre Kont schützen

1. Mellt Iech un, maacht **⚙️ Astellungen** op a wielt **Umeldung an zwee Schrëtt aschalten**.
2. Scannt de QR-Code mat enger Authenticator-App (Aegis, FreeOTP, Google Authenticator oder Microsoft Authenticator), a tippt duerno de Code mat 6 Zifferen an.
3. D’Administratiounssäite ginn opgespaart. Wann Dir Ären Telefon verléiert, kann en aneren Admin ënner *Personal* fir Iech d’**Umeldung an zwee Schrëtt zrécksetzen**; deen, deen de Server bedreift, kann och `server/cli.js reset-admin-2fa dir@schoul.lu` lafe loossen.
4. Fir op en neien Telefon ze wiesselen: **Astellungen → Umeldung an zwee Schrëtt**, Äert Passwuert an en aktuelle Code antippen, duerno **Op en neien Handy wiesselen**. Den ale Telefon funktionéiert weider, bis den éischte Code vum neien agetippt ass.

### Wien d’Umeldung an zwee Schrëtt muss benotzen (1.28.2)

**Administratioun → Astellunge vun der Schoul → 🔐 Umeldung an zwee Schrëtt.** D’Admins, d’**Responsabel fir de Kannerschutz**, d’**Responsabel fir d’Léierpläng** an d’Personal, dat **all Klasse** gesäit, musse se ëmmer benotzen: si kënnen déi sensibelst Donnéeën iwwer d’Kanner gesinn. Bis se se uschalten, weist Dyson-Nestbox hinnen nëmmen d’Säit, fir se anzeriichten. Dir kënnt **Dat ganzt Personal** wielen, fir se vu jidderengem ze froen. D’Kaart weist, wien se nach muss uschalten. D’Personal, dat sech mam Google- oder Microsoft-Kont vun der Schoul umellt, tippt säi Code duerno an; Umeldelinken, déi per E-Mail geschéckt ginn, ersetzen de Code ni.

## 2. Astellunge vun der Schoul

**Administratioun → Astellunge vun der Schoul**

| Astellung | Rot |
|---|---|
| Numm vun der Schoul, Bedriwwe vun, Kontakt-E-Mail | „Bedriwwe vun“ gëtt de Famillen gewisen, ier se sech umellen, sou datt se wëssen, wien fir hir Donnéeë verantwortlech ass. |
| Standardsprooch | Fir nei Konten ouni Sprooch. Jiddereen kann seng eege Sprooch änneren. |
| Land | (1.38.0) Lëtzebuerg, Frankräich, Däitschland, Vereenegt Kinnekräich, Gambia oder „En anert Land“. D’Dateschutzsäiten, de Bréif un d’Elteren an **Eng Suerg mellen** nennen d’Dateschutzgesetz, d’Autoritéit an d’Noutruffnummere vun dësem Land. Kuckt [d’Land vun Ärer Schoul](../legal/countries.md#letzebuergesch). |
| Link op d’Informatiounen zum Dateschutz | Link op Är publizéiert Informatiounen (Modell an `docs/legal/`). |
| Leschten Dag vum Schouljoer | Un deem Dag ginn d’Hatch-Päck gemaach an un d’Elteren geschéckt. |
| Deeg fir erofzelueden / Downloads pro Link | Standard 30 Deeg an 10 Downloads. No der Frist gëtt alles geläscht. |
| D’Nascht vun all Kand an dat nächst Schouljoer mathuelen | Un: d’Näschter lafe weider a ginn eréischt gepaakt, wann e Kand d’Schoul verléisst. Aus: all Kand kritt all Joer e Pak a fänkt eidel un. |
| Eng Archivkopie vun all Pak fir d’Schoul behalen | Nëmmen, wann Är Schoul e juristesche Grond dofir huet. Se gëtt trotzdeem geläscht, wann de Link ofleeft. |
| Nei Klassen: d’Enseignante ginn d’Aarbechte fräi | Recommandéiert. Näischt, wat e Kand derbäisetzt, gesinn d’Famillen, ier en Enseignant et fräiginn huet. |
| Rouegstonne fir d’Personal | D’Personal kritt an dëse Stonne keng E-Mailen; den Elteren gëtt gesot, datt d’Enseignanten an de Schoulstonnen äntweren. |
| Messagen an Annoncë läschen no / Konte vu Personal, dat fort ass, läschen no | Opbewaarungsfristen. Méi kuerz ass besser. |
| Erlaabt Websäite fir d’Linken an den Aufgaben | D’Enseignante kënnen nëmmen op dës Domainen verlinken, z. B. `ndovu.org.uk, rtl.lu`. |
| D’QR-Codë vun de Klasse funktionéieren nëmmen an dësen Netzer | D’IP-Beräicher vun Ärer Schoul, sou datt d’Klassecodë net funktionéieren, wa se ausserhalb vun der Schoul weiderginn ginn. Staark recommandéiert: soulaang dat Feld eidel ass, weist d’Säit vun den Astellungen eng Warnung (1.28.2). |
| D’Kanner no Inaktivitéit ofmellen | Fir gedeelt Tabletten. 15–30 Minutten ass üblech. |
| Erënnerung un d’Schiermpaus fir d’Kanner | Minutten Notzung, no deenen d’Kanner op eng kuerz Paus invitéiert ginn (0 = aus). Kuckt hei drënner. |
| Google-Workspace-Domain / Microsoft-Entra-Tenant-ID | Schalt d’Umeldung vum Personal mat dëse Konten an (deen, deen de Server bedreift, muss och App-Schlësselen derbäisetzen – kuckt [Umeldung vum Personal](../admin/staff-sign-in.md), op Englesch). |
| 🏫 Wéi d’Personal sech umellt (1.30.0) | *D’Personal däerf de Kont vun der Schoul oder eng E-Mail an e Passwuert benotzen* (wéi virdrun), oder *D’Personal muss de Microsoft- oder Google-Kont vun der Schoul benotzen*: dann kann d’Personal, och d’IT-Administrateuren, kee Passwuert, keen Umeldelink per E-Mail a kee Passwuert-Zrécksetze méi benotzen, an d’Invitatioune maachen sech mat de Knäppercher Microsoft/Google op. Admins mat der Umeldung an zwee Schrëtt behalen hiert Passwuert als Zougang. Elteren a Kanner sinn net betraff. Kuckt [Umeldung vum Personal](../admin/staff-sign-in.md#requiring-the-schools-account-1300). |

### Numm vun der Schoul a Webadress

D’Admins kënnen de **Numm vun der Schoul** an **Bedriwwe vun** zu all Moment ënner **Administratioun → Astellunge vun der Schoul** änneren. Den neien Numm steet direkt op der Umeldesäit, an den E-Mailen, de Bréiwer an den Hatch-Päck.

All Schoul huet och eng kuerz **Webadress** (zum Beispill `chicken-school`). Se gëtt beim éischten Ariichte vun der Schoul aus dem Numm gemaach, a si déngt dozou, d’Schoul bei der Umeldung ze wielen, wann ee Server méi Schoulen huet, an an de Linken **Mat Google / Microsoft umellen**. D’Admins kënnen se **net** änneren, well Linken, déi déi al Adress benotzen, soss net méi géife funktionéieren. Wann d’Schoul ëmbenannt gëtt, ännert se sech net. Keen gesäit se, ausser an deene Linken, eng al Adress ass also kee Problem. Wann Dir se wëllt geännert hunn, frot deen, deen de Server bedreift: hie benotzt `school-address` (kuckt [Kommandozeil-Instrumenter](../install/systemd.md#command-line-tools), op Englesch).

### Logo a Faarwen

Uewen an den **Astellunge vun der Schoul**, ënner **Logo a Faarwen**:

- **Logo vun der Schoul** – luet e PNG-, JPEG- oder WebP-Bild erop. Et steet an der iewescht Leescht an op der Umeldesäit. Et gëtt an Ärem Browser als klengt PNG nei gezeechent, ier et eropgeluede gëtt, wat verstoppten Donnéeë wéi d’Plaz ewechhëlt. De Logo gesäit jiddereen, deen de Site opmécht, benotzt also ni e Foto vu Kanner.
- **Faarfschema** – wielt e fäerdegt Schema (Dyson-Nestbox, Ocean, Forest, Plum, Slate, Berry) oder Är eege **Haaptfaarf** (iewescht Leescht a Knäppercher), **Hannergrondfaarf** (muss hell sinn) an **Akzentfaarf** (Hiweiser a Banneren). D’Virschau weist d’Resultat, ier Dir späichert. D’Faarwe vum Text ginn automatesch ugepasst, sou datt alles liesbar bleift (WCAG-AA-Kontrast); Hannergrënn, déi ze däischter fir e liesbaren Text sinn, ginn refuséiert.
- **Op Standard zrécksetzen** bréngt deen ursprénglechen Dyson-Nestbox-Look zréck.

### Informatiounen op der Startsäit {#information-on-the-front-page}

Fräiwëlleg. Ënner **Astellunge vun der Schoul → Informatiounen op der Startsäit** schreift Dir e kuerzen Text iwwer dës Installatioun fir d’Famillen an d’Personal, a sou ville vun de véier Sprooche wéi Dir wëllt: wien se bedreift, wou se gehost ass (zum Beispill „e Server a Frankräich, deen eis Schoul bedreift“), u wien ee sech bei Froen zu den Donnéeë wennt, Linken op Är eege Reegelen. Kräizt **Op der Startsäit weisen** un. All Visiteur gesäit seng eege Sprooch, oder déi éischt Sprooch, déi Dir ausgefëllt hutt.

Et ass einfachen Text: loosst eng eidel Zeil tëscht den Abschnitter; Webadressen (`https://…`) an E-Mail-Adresse gi Linken. Soss keng Formatéierung ass méiglech, sou datt näischt dran ze verstoppen ass. D’Startsäit weist och ëmmer Linken op déi agebaut Dokumentatioun, op *Wat Dyson-Nestbox späichert*, op de Quellcode an d’Versiounsnummer.

### Erënnerung un d’Schiermpaus {#screen-break-reminder}

Wann Dir eng Zuel u Minutte festleet (zum Beispill 20), gesinn d’Kanner, déi Dyson-Nestbox esou laang benotzen, e rouege Message iwwer de ganze Schierm, deen se invitéiert opzestoen, sech ze strecken an duerch d’Fënster ze kucken. E bleift eng Minutt, duerno maache se do weider, wou se waren. Fënnef Minutten oder méi ewech vum Schierm ziele als Paus. Näischt gëtt gespäichert. Setzt 0, fir se auszeschalten.

## 3. Leit derbäisetzen

Dir kënnt d’Leit eent fir eent derbäisetzen, oder se importéieren.

- **Personal → Personal derbäisetzen.** Wielt d’Roll:
  - *Admin* – alles, och d’Astellungen an all Donnéeën.
  - *Klassenenseignant* – seng Klassen; gëtt Aarbechte fräi, gëtt Aufgaben, schreift den Elteren.
  - *Fachenseignant* – wéi e Klassenenseignant, fir Fächer a méi Klassen.
  - *Ënnerstëtzend Personal* – gesäit an hëlleft a senge Klassen; kann den Elteren net schreiwen, ausser Dir kräizt *Däerf den Elteren schreiwen* un.
  - *IT-Administrateur* (1.30.0) – nëmmen **Zoustand**, **Serverstatus** a Problemmeldungen; keng Klassen, Kanner, Famillen oder Messagen. Kuckt [IT-Administrateuren](#6k-it-admins-and-who-gets-problem-reports-1300).
  Kräizt **Gesäit all Klassen** un oder wielt Klassen. Kräizt **Responsabel fir de Kannerschutz** fir d’Persoun un, déi d’Meldunge vu Suerge kritt. Si kritt eng Invitatioun per E-Mail an hirer Sprooch, 7 Deeg gülteg. Ass d’E-Mail nach net ageriicht, gëtt Iech den Invitatiounslink gewisen, fir en selwer weiderzeginn.
- **Kanner → E Kand derbäisetzen.** Virnumm, Numm, Klass, Joergang. Et kritt automatesch dräi Umeldebiller an eng PIN. D’Elteren äntweren an der App op de [Choix vun den Elteren](../admin/consent.md); Dir oder den Enseignant kënnt e Pabeierformulaire androen. Op der Säit vum Kand huelt de Krop bei **huet déi elterlech Autoritéit** fir e verlinkten Elterendeel ewech, deen se net huet; fir getrennt Elteren kräizt un, wien **d’Rechnunge vun der Schoul kritt**, an **getrennt – Gespréicher getrennt halen** ([getrennt Elteren](../admin/separated-parents.md), 1.22.0).
- **Elteren → En Elterendeel derbäisetzen.** E-Mail, Sprooch an d’Kanner, mat deenen en verlinkt ass. D’Elteren gesinn ëmmer nëmmen hir eege Kanner.
  **En Elterendeel ouni E-Mail-Adress** (1.39.0): Loosst E-Mail eidel. Den Elterendeel kritt en **Umeldenumm** (zum Beispill `awa.jallow.k7m`; 1.47.0: déi dräi zoufälleg Zeechen um Enn verhënneren, datt een en erroden kann), an Dir dréckt en **Umeldebréif** mat engem QR-Code an engem Code aus 16 Zeechen. Domat wielt den Elterendeel säi Passwuert selwer; de Code funktionéiert eemol, 14 Deeg laang. Gitt de Bréif an enger zouener Enveloppe of. Kuckt [Elteren ouni E-Mail](../admin/parents-without-email.md).
- **Import an iSAMS** – kuckt [Import](../admin/import.md) an [iSAMS](../admin/isams.md). Dir gesitt ëmmer eng Virschau, ier sech eppes ännert.

D’Kanner ginn deenen aneren mat Virnumm an Initial gewisen (z. B. „Mia M.“).

**Vergiess Passwierder.**
- D’Personal an d’Elteren kënnen op der Umeldesäit **Passwuert vergiess?** benotzen. Si kréien e Link, deen eemol funktionéiert, 60 Minutte laang.
- Dir kënnt och d’Persoun ënner Personal oder Elteren opmaachen an op **🔑 Link fir zréckzesetze schécken** drécken. Fir een, deen säi Kont nach net ageriicht huet, benotzt amplaz **Invitatioun nach eng Kéier schécken**.
- **En Elterendeel ouni E-Mail-Adress** ka kee Link per E-Mail kréien. Maacht den Elterendeel op an dréckt op **✉️ Umeldebréif**: Dir dréckt en neie Bréif mat engem neie Code (7 Deeg gëlteg). Dat aalt Passwuert gëllt, bis den Elterendeel en neit wielt, an de Code vun engem fréiere Bréif gëllt net méi.
- Nom Zrécksetzen ass d’Persoun op all hiren aneren Apparater ofgemellt. D’Umeldung an zwee Schrëtt bleift un.

**D’E-Mail kontrolléieren.** **Astellunge vun der Schoul → E-Mail** weist, ob d’E-Mail ageriicht ass, a léisst Iech selwer eng Test-E-Mail schécken. Do stinn och déi lescht E-Mailen an ob all eenzel geschéckt gouf, feelgeschloen ass (mam Grond) oder amplaz um Server gespäichert gouf.

### Übungsappen

D’Tipp-Spill an *Moien, Hong!* (Lëtzebuergesch) sinn dobäi a stinn fir all Kand do. *Moien, Hong!* spillt Opname vu Mammesproochler direkt vu **lod.lu**, dem lëtzebuergesche Wierderbuch vum Staat; dat steet op der ëffentlecher Säit „Wat Dyson-Nestbox späichert“. Wann Är Schoul net wëllt, datt d’Apparater vun de Kanner lod.lu kontaktéieren, frot deen, deen de Server bedreift, `"https://lod.lu"` aus `web/apps/luxembourgish/app.json` ewechzehuelen (d’Spiller funktionéieren dann ouni Toun). Schreift et an Är Informatiounen zum Dateschutz, wann Dir et behaalt. Kuckt [Übungsappen](../developers/practice-apps.md) (op Englesch).

### Funktiounen: ausschalten, wat Är Schoul net benotzt (1.16.2)

**Administratioun → Funktiounen** weist alles, wat een ausschalte kann, a véier Gruppen:

- **Famillen a Kommunikatioun:** Neiegkeeten a Klasseliewen, Messagen, Terminer am Kalenner, Elteregespréicher an Elterenowender, Videoappellen, doheem léieren, Häerzer a Kommentarer vu Famillen, Notifikatiounen am Browser, de Resumé vum Freideg per E-Mail.
- **Léieren:** Quizzen, Rechtschreiwung vun der Woch, Eemol-Eens, virliesen, Vocabulaire, Videoen, all Übungsappen, d’Klassemauer, zesummen op engem Tablet schaffen.
- **Übungsappen:** all mataginn App eenzel (Donnéeën, Franséisch, Lëtzebuergesch, Mathé, Tippen).
- **Instrumenter fir d’Personal:** déi gedeelt Aufgabebibliothéik, de Journal fir ze drécken, d’Instrumentekëscht fir d’Klass, Fotoen an Opnamen aus den Telefons-Appen.

Huelt de Krop bei enger Funktioun ewech an dréckt op **Späicheren**: si verschwënnt fir d’ganz Schoul aus de Menüen an de Säiten, an och de Server refuséiert se (en ale Link vun enger Famill oder eng App weist „Är Schoul huet dat ausgeschalt.“). Näischt gëtt geläscht – kräizt se nees un, an alles ass erëm wéi virdrun. D’Ännerunge ginn am Aktivitéitsprotokoll festgehalen.

Aner Schalter bleiwen, wou se waren: d’Fräigi vun Aarbechten, de Choix vun den Elteren an d’Umeldeweeër an den **Astellunge vun der Schoul**, d’Referenzen ënner **Léierplang**, an alles, wat deen, deen de Server bedreift, astellt (E-Mail, Video-Relais, Linken op d’Android-App), an den Astellunge vum Server.

## 4. Klassen

**Administratioun → Klassen**, fir Klassen ze maachen, Personal derbäizesetzen an ze wielen, wéi d’Kanner sech umellen: 3 Biller (Standard), eng PIN mat 4 Zifferen, oder ouni Passwuert (nëmme fir déi Klengst op Apparater vun der Schoul). D’Enseignante kënnen dann op der Säit vun hirer Klass Umeldekaarten drécken.

## 4a. Referenze vum Léierplang

**Administrateur vun der Schoul → Léierplang** lëscht d’Referenzen op, déi d’Enseignanten un Aufgabe verbanne kënnen: de lëtzebuergesche *plan d’études* (Deskriptore fir Lëtzebuergesch), den National Curriculum an England (Informatik, Eemol-Eens, Sproochen) an d’Informatik-Standarde vun der CSTA. Huelt de Krop bei deenen ewech, déi Är Schoul net benotzt. Fir d’**ISTE Standards**, de komplette *plan d’études* oder eegen Ziler derbäizesetzen, importéiert e CSV-Fichier – kuckt de [Guide zum Léierplang](curriculum.lb.md).

### Kompetenziwwersiicht {#competence-overview}

**Administratioun → Kompetenziwwersiicht** weist fir all Léierplang-Standard an all Klass den Deel vun de Kanner, deenen hir lescht Bewäertung *Erreecht* oder *Iwwertraff* ass, a wéi vill Kanner bewäert goufen. Fuert iwwer e Feld, fir déi genee Zuel fir all Stuf ze gesinn. Wielt uewen d’Referenz an den Zyklus. Et gi just Zuele gewisen – ni d’Nimm vu Kanner –, sou datt d’Schoulleedung gesäit, wou en Zyklus Ënnerstëtzung brauch, ouni eenzel Kanner oder Enseignanten ze iwwerwaachen.

## 5. Meldungen (Kannerschutz)

Wann eng Aarbecht oder e Message vun engem Kand engem Suerge mécht, benotzt hien **Eng Suerg mellen**. D’Meldung geet per E-Mail un d’Responsabel fir de Kannerschutz (d’E-Mail seet just, datt et eng Suerg gëtt, ni wéi eng) a steet ënner **Meldungen**.

- D’Meldunge ginn **verschlësselt** gespäichert, an nëmmen d’Admins an d’Responsabel fir de Kannerschutz kënnen se opmaachen. All Kéier, wann d’Lëscht opgemaach gëtt, an all Download gëtt am Aktivitéitsprotokoll festgehalen (1.28.2).
- Dyson-Nestbox ass de Wee fir ze mellen, net d’Kannerschutzakt vun der Schoul. **Ier Dir eng Meldung als erleedegt markéiert, setzt se an déi eege Kannerschutzakt vun der Schoul**: **⬇️ Fir d’Kannerschutzakt eroflueden** gëtt en Textfichier mat allem, wat dozou gehéiert. Zougemaach Meldunge ginn 90 Deeg nom Zoumaachen aus Dyson-Nestbox geläscht.
- **Een direkt aussparen, ouni eppes ze läschen** (1.35.3): **Administratioun → Personal**, **Kanner** oder **Elteren**, d’Persoun opmaachen, **⏸ Dëse Kont pauséieren**. D’Persoun gëtt ofgemellt a ka sech net umellen, bis Dir **▶️ De pauséierte Kont nees opmaachen** wielt. Benotzt dat, soulaang d’Schoul enger Suerg nogeet: Wien e Kont läscht, läscht och dat, wat d’Schoul oder d’Police kéinte brauchen.
- **Wann en Inhalt géint d’Gesetz ka sinn** – virun allem e sexuellt Bild vun engem Kand –, maacht en net nach eng Kéier op, kopéiert en net a schéckt en net weider. Rufft d’Police (113 zu Lëtzebuerg), pauséiert de Kont a läscht näischt. D’Schrëtt stinn an der [Richtlinn fir Inhalter a Kannerschutz](../legal/content-policy.md#letzebuergesch).
- An engem Noutfall rufft d’112 un.

## 6. Ufroen zu den Donnéeën

D’Famillen kënnen eng Kopie vun hiren Donnéeë froen (DSGVO Art. 15). Maacht d’Kand op, wielt **Eng Kopie eroflueden (Ufro op Zougang)** a gitt de ZIP sécher un d’Famill. Korrekturen: ännert d’Persoun. Läschen: **Läschen** bei der Persoun (dat geschitt direkt a kann net réckgängeg gemaach ginn) oder **Fortgoen: Hatch-Pak schécken**, fir der Famill fir d’éischt hir Kopie ze ginn.

## 6a. Personal, dat och Elteren ass

Wann e Member vum Personal säin eegent Kand an der Schoul huet, brauch en keen zweete Kont a keng zweet E-Mail-Adress. Maacht en ënner **Personal** op, a setzt ënner **Eege Kanner an dëser Schoul** seng Kanner derbäi. Hien huet dann **👪 Elterendeel** am Menü **Usiicht als ▾** uewen (1.28.6; virdrun e separate Knäppchen *Elteren-Usiicht*): an der Elteren-Usiicht gesäit hie genee dat, wat aner Elteren gesinn – d’Näschter vu senge Kanner, d’Neiegkeeten, d’Messagen als Elterendeel, de Choix vun den Elteren, deen ze beäntweren ass – a keen vu sengen Zougäng als Personal. **Usiicht als ▾ → 🏫 Personal** bréngt en zréck; **🧒 Kand** mécht vun deem engen oder deem aneren aus d’Kanner-Usiicht vun enger Klass op. E steet och ënner **Elteren** an zielt fir de Choix als Elterendeel mat elterlecher Autoritéit (dat kënnt Dir op der Säit vum Kand änneren). Wann en d’Schoul verléisst a säi Personalkont geläscht gëtt, verlinkt d’Kanner amplaz mat engem Elterekont.

## 6b. Elterebréif

**Administratioun → Elterebréif** mécht e Bréif fir d’Famillen, fäerdeg fir ze drécken, mam Logo vun der Schoul an dem Logo vun Dyson-Nestbox, op Englesch, Franséisch, Däitsch oder Lëtzebuergesch. E gëtt aus den Astellunge vun dëser Schoul ausgefëllt a seet dofir ëmmer, wat Dyson-Nestbox hei wierklech mécht:

- wou d’Donnéeë gespäichert sinn (d’Adress vun dësem Server, wien en bedreift, an – wann Dir et antippt – wou de Server steet), an datt et keng Reklamm, keen Tracking a keen Deele mat Firmen gëtt; verschlësselt Verbindungen a Sécherungen (mat der Dauer vun de Sécherungen);
- wat gespäichert gëtt a wat ni gesammelt gëtt;
- wien wat gesäit (och d’Fräigi vun den Enseignanten, wann déi nei Klassen se benotzen, an datt aner Famillen d’Fotoe vun engem Kand nëmme gesinn, wann all Elterendeel mat elterlecher Autoritéit d’accord ass);
- déi véier Froen, déi den Elteren gestallt ginn, an d’Reegelen (keng Äntwert = nee, den Nee vun engem Elterendeel gëllt);
- wéi laang alles opgehale gëtt: de leschten Dag vum Schouljoer an d’Frist fir den Hatch-Pak erofzelueden (oder, mat Weiderféierung, bis d’Kand d’Schoul verléisst), an d’Frist, no där Messagë geläscht ginn;
- d’Rechter vun den Elteren, d’Kontakt-E-Mail fir Froen zu den Donnéeën, an d’CNPD;
- wéi een ufänkt: d’Adress vun der Websäit mat engem QR-Code, an d’Android-App (Google Play, F-Droid, soubal se do ass, aner Weeër).

Wielt d’Sprooch an den Datum, setzt derbäi, wien ënnerschreift, an alles, wat Dir soss braucht, duerno **Drécken oder als PDF späicheren**. Är Ergänzunge ginn nëmmen op dësem Computer gespäichert. Dréckt eng Versioun pro Sprooch, déi Är Famillen brauchen. D’Datumen an d’Fristen ännert Dir an den **Astellunge vun der Schoul** – de Bréif hält sech dorun.

## 6c. Kalenner, Klasseliewen a Kommentarer vu Famillen (1.8.0)

- **Kalenner:** d’Admins kënnen **Terminer fir déi ganz Schoul** derbäisetzen (wielt *Ganz Schoul* ënner *Fir*); d’Enseignante setzen Terminer fir hir Klassen derbäi a proposéieren Zäite fir **Elteregespréicher**. D’Famillen äntweren, mellen sech fir ze hëllefen a reservéieren Gespréicher am **📅 Kalenner**. D’Terminer ginn 60 Deeg no hirem Enn geläscht an d’Zäite fir d’Gespréicher 30 Deeg duerno. D’Kalennerfichieren an d’Telefonslinke benotzen d’Zäitzon aus `SCHOOL_TIMEZONE` (Standard `Europe/Luxembourg`).
- **Privat Kalennerlinke** fir Telefone ginn nëmmen als Hash gespäichert, kënne vun hirem Besëtzer zu all Moment gestoppt ginn a ginn no 180 Deeg ouni Notzung geläscht. An der Demo gëtt et se net.
- **Klasseliewen:** d’Fotoen an d’Videoen an den Neiegkeete gi beim Publizéieren mam Choix vun den Elteren ofgeglach (all Kand, dat ze gesinn ass, brauch *Fotoen* an *aner Famillen däerfe gesinn*), a ginn direkt nees verstoppt, wann eng Famill hir Meenung ännert. Neiegkeete vun der ganzer Schoul däerfen nëmme Fotoen hunn, op deenen kee Kand ze erkennen ass. D’Biller vum Klasseliewe gi mat der Neiegkeet geläscht.
- **Häerzer a Kommentarer vu Famillen** zu der Aarbecht vun engem Kand sinn nëmme fir déi eegen Elteren vun deem Kand méiglech; all Kommentar gëtt vun engem Enseignant gelies, ier d’Kand en gesäit. Si gehéieren zu den Donnéeë vum Kand (an zum Hatch-Pak) a gi mat hinne geläscht.
- D’Säit „Wat Dyson-Nestbox späichert“ lëscht dat alles automatesch op.

## 6d. Zoustand vun der Schoul a Problemmeldungen (1.9.0)

**Administratioun → Zoustand** weist op enger Plaz, ob et dem Server gutt geet: de fräie Späicherplaz, déi gespäichert Donnéeën, ob déi eropgeluede Fichiere verschlësselt sinn, déi lescht Sécherung (Datebank a Fichieren), de leschten **Test fir erëm hierzestellen**, déi lescht geschéckt oder feelgeschloen E-Mail, d’Aufgaben am Hannergrond, d’Versioun (an déi neist Android-App) an déi oppe Problemmeldungen. Alles mat ⛔ brauch elo Opmierksamkeet.

- **Elo en Test fir erëm hierzestelle starten**, eemol an duerno all Trimester (oder `deploy/nestbox-cli.sh restore-test` um Server). E mécht déi lescht Sécherung an engem temporären Dossier op, kontrolléiert d’Datebank an e puer vun de gesécherte Fichieren, a läscht d’Kopie erëm. Eng Sécherung hëlleft nëmmen, wann een se erëm hierstelle kann.
- **Problemmeldungen:** d’Elteren an d’Personal kënnen ënnen op all Säit **🐞 E Problem mellen** benotzen. D’Meldung geet nëmmen un d’**IT-Equipe** vun der Schoul (1.30.0 – kuckt hei drënner; Dir kritt eng E-Mail, datt et eng gëtt, net wat drasteet), mat den techneschen Informatiounen, déi der Persoun virum Schécke gewise goufen: Versioun, Säit, Gréisst vum Schierm, Browser, Sprooch a lescht Feelermeldungen. *(1.29.1)* D’Personal an d’Elteren kënnen e **Screenshot** derbäisetzen – op engem Computer vun der Säit gemaach, oder mat de Knäppercher vum Apparat – an ëmkreesen oder drop zeechnen, wat net an der Rei ass; si maachen alles Privates mat **⬛ Verdecken** schwaarz a mussen ukräizen, datt näischt Privates ze gesinn ass. Klickt op d’Bild, fir et grouss opzemaachen. Et gëtt verschlësselt gespäichert, nëmmen d’Admins an deen, deen et geschéckt huet, kënnen et opmaachen, an et gëtt mat der Meldung geläscht. Näischt verléisst de Server vun der Schoul. **Als geléist markéieren**, wann et erleedegt ass; geléist Meldunge ginn no 90 Deeg geläscht an all Meldungen no 12 Méint.
- **Dësen Apparat préiwen** (`#/device-check`, verlinkt an der Fënster fir ze mellen) test, ob en Telefon oder en Tablet alles ka, wat Dyson-Nestbox brauch: Héicht vum Schierm, Pop-ups, Zeechnen, Stëmmopnam, Eroplueden, Kalenner, Späicher a Schaffen ouni Verbindung. Näischt gëtt gespäichert.

## 6i. Serverstatus (1.29.0)

**Administratioun → Serverstatus** weist, wéi beschäftegt de Server ass a wéi vill Plaz en nach huet: de Prozessor (de ganze Server an Dyson-Nestbox selwer), d’Memoire, de fräie Späicherplaz mat der Gréisst vun der Datebank, de Fichieren an de Sécherungen, den Netzwierkverkéier eran an eraus, an d’**Äntwertverzögerung** (wéi vill méi spéit Dyson-Nestbox äntwert, well en beschäftegt ass; ënner 200 ms ass gutt). E weist och, wéi vill Leit ugemellt, a Live-Stonnen an a Videogespréicher sinn. D’Grafike weisen déi lescht Stonn oder déi lescht 24 Stonnen, aktualiséiere sech all 15 Sekonnen a kënnen als Tabell gelies ginn. Et gi just Zuele gewisen, ni wien.

Kuckt en wärend den Elterenowender an de Live-Stonnen. D’IT-Equipe (1.30.0; all d’Admins, wann et keng gëtt) kritt eng E-Mail, wann de Späicher bal voll ass oder de Prozessor oder d’Memoire 10 Minutte laang ganz héich bleiwen, héchstens eemol all 6 Stonne pro Problem. D’Säit lëscht op, wat an all Fall ze maachen ass. Op engem Server, deen e puer Schoulen deelen, ginn d’Warnungen un d’Admins vun der Plattform.

## 6l. E Badge fir Äre Server (1.37.0) {#6l-a-badge-for-your-server-1370}

Ënner **Administratioun vun der Schoul → Updates** gëtt et d’Kaart **Dyson-Roost-Badge fir dëse Server**. Dyson-Roost kuckt sech Äre Server eemol an der Woch vu baussen un – HTTPS a Sécherheetsastellungen, d’Dateschutzerklärung an d’Impressum, déi e weist, an ob Dyson-Nestbox um neiste Stand ass – a gëtt him e Niveau, vun „um Wee“ bis Platin. Dyson-Roost gëtt vun deene selwechte Leit gemaach wéi Dyson-Nestbox, et ass also keng onofhängeg Kontroll.

Et gëtt näischt kontrolléiert, ier Dir **Aschalten** wielt. Geschéckt gëtt nëmmen d’Adress vum Server, ni eppes iwwer Kanner, Familljen oder Personal. Den Niveau ka jidderee gesinn; d’Detailer ginn nëmme mat **Ärem private Link** op, deen Dir ewéi e Passwuert haalt. **Ausschalten** hëlt de Server bei der nächster Kontroll aus Dyson-Roost eraus. Méi dozou (op Englesch): [en Dyson-Roost-Badge fir Äre Server](../admin/server-badge.md).

## 6k. IT-Administrateuren a wien d’Problemmeldunge kritt (1.30.0) {#6k-it-admins-and-who-gets-problem-reports-1300}

Deen, deen sech ëm Dyson-Nestbox këmmert – en Techniker, den IT-Koordinateur, eng Firma vu baussen –, brauch keng Kanner ze gesinn. Gitt him d’Roll **IT-Administrateur** (**Administratioun → Personal → Personal derbäisetzen → Roll**):

- Hie gesäit nëmmen **Zoustand**, **Serverstatus** an d’**Problemmeldungen** (mat de Screenshots), ka per E-Mail op eng Meldung äntweren, se als geléist markéieren oder läschen, an den Test fir erëm hierzestelle starten.
- Hie gesäit keng Klassen, Kanner, Famillen, Messagen, Meldunge vu Suergen, Astellungen an net d’Aktivitéitsprotokoll; de Server refuséiert alles anescht, egal wéi eng Säit e probéiert.
- Hie muss d’Umeldung an zwee Schrëtt benotzen, wéi d’Admins.

**Problemmeldungen a Warnunge vum Server ginn nëmmen un d’IT-Equipe:** d’IT-Administrateuren, plus all Admin, bei deem Dir op senger Personalsäit **Kritt och Problemmeldungen a Serverwarnungen (IT-Team)** ukräizt. Ass keen an der IT-Equipe, gi se wéi virdrun un all d’Admins. **Administratioun → Zoustand** weist uewen, wien se kritt. Op engem Server, deen e puer Schoulen deelen, ginn d’Warnunge vum Server weiderhin un d’Admins vun der Plattform.

Fir aus engem IT-Administrateur en Enseignant ze maachen (oder ëmgekéiert), ännert d’Persoun an ännert d’Roll: d’Klassen an d’Rechter als Personal gi geläscht, wann een IT-Administrateur gëtt.

## 6j. Live-Stonnen (1.29.0)

D’Enseignante kënnen eng Klass vun der Klassesäit aus online ënnerriichten (**📡 Live-Stonnen**), zum Beispill un engem Schnéidag: kuckt de [Guide fir doheem ze léieren](home-learning.lb.md). D’Live-Stonne brauchen dee selwechten TURN-Server wéi d’Videogespréicher – zënter 1.34.1 en TURN-Relais, net STUN eleng, fir datt d’Internetadress vun doheem vun de Kanner ni bei de Browser vun der Enseignante ukënnt – a kënnen ënner **Funktiounen** ausgeschalt ginn. Kontrolléiert virun der éischter, ob d’Informatiounen zum Dateschutz an de Register vun de Veraarbechtunge vun der Schoul se ernimmen (d’Modeller an `docs/legal` maachen et), an ob d’Famillen d’Umeldekaarte fir doheem vun hire Kanner hunn.

## 6f. Joresbuch vun der Schoul (1.18.0)

**Administratioun → Funktiounen → 📚 Joresbuch vun der Schoul** (standardméisseg un). Wann et un ass, kréien d’Famillen eng fënneft Fro – Fotoen a Videoe vun hirem Kand am gedréckte Joresbuch vun der Schoul –, op déi all Elterendeel mat elterlecher Autoritéit mat jo muss äntweren, wéi beim Deele mat anere Famillen. Famillen, déi et schonn gëtt, kréien se bei hirer nächster Umeldung; hir aner Äntwerte bleiwen. Kopie vu Fotoen a Videoen a voller Qualitéit ginn nëmme fir Kanner mat deem Jo opgehalen, a bannent enger Stonn no engem Nee geläscht. D’Enseignante wielen Aarbechte fir d’Joresbuch aus a lueden se op der Säit **📚 Joresbuch** vun der Klass erof (kuckt de Guide fir d’Enseignanten).

**Administratioun → Joresbuch** (1.18.1) ass d’Plaz, wou d’Joresbuch zesummegestallt gëtt. All Klass ass en 📁 Dossier mat de Fotoen a Videoen, déi hir Enseignanten erausgesicht hunn. Kräizt déi un, déi Dir wëllt (**Alles auswielen** / **Näischt auswielen** pro Klass); Är Kräizer gi gespäichert, Dir kënnt also iwwer e puer Deeg zréckkommen. Dréckt duerno op **⬇️ {Klass} exportéieren** fir eng Klass (1.20.0: Dir bestätegt fir d’éischt, datt nëmme Kanner ze erkennen sinn, deenen hir Famillen d’accord sinn – loosst Fotoen ewech, op deenen e Klassekomerod ze gesinn ass, oder schneit se zou –, a kënnt neutral Fichiersnimm wéi `wren-class-0001.jpg` wielen) – de ZIP kritt hiren Numm, z. B. `yearbook-Wren-Class-2026-12-05.zip` – oder op **⬇️ Alles Erausgesichtes exportéieren** fir ee ZIP mat engem Dossier pro Klass. All Fichiersnumm fänkt mam Numm vun der Klass an dem vum Kand un (`Wren Class - Mia M. - 3.jpg`). D’Fichiere sinn a voller Qualitéit, wou d’Schoul eng Kopie behalen huet; Kanner, deenen hir Famillen net (oder net méi) d’accord sinn, si gro an ni exportéiert. Ganz grouss Sammlungen (iwwer 1,5 GB) ginn opgedeelt: de README am ZIP lëscht d’Fichieren op, déi ewechgelooss goufen an eenzel erofzelueden sinn. All Export gëtt am Aktivitéitsprotokoll festgehalen. Wann Är Schoul keen Joresbuch mécht, schalt et aus: da ginn d’Famillen net gefrot an et ginn keng Kopien a voller Qualitéit opgehalen. Passt Är Informatiounen zum Dateschutz an Äre Pabeierformulaire un (béid Modeller an `docs/legal/` hunn déi nei Fro).

## 6g. Liesbicher (1.19.0)

**Administratioun → Funktiounen → 📚 Liesbicher** (standardméisseg un) schalt d’Bicherregal an an aus. D’Enseignante setzen Bicher aus der Startlëscht derbäi, maachen hir eegen a ginn se de Klassen (kuckt de Guide fir d’Enseignanten). 1.20.0: déi 80 Bicher vun der Startlëscht komme mat **engem Fichier**, deen mat Dyson-Nestbox op Codeberg publizéiert gëtt, sou datt Äre Server ni de Site vum Projet Gutenberg freet (deem seng Reegele fir Roboter d’Programmer froen, et net ze maachen). Gitt eemol op **📚 Bicher → Startlëscht** an dréckt op **⬇ Startbicher eroflueden** (e puer honnert MB vu `codeberg.org`; Dir kënnt d’Säit verloossen), oder **Fichier eroplueden**, wann Äre Server keen Internet huet. **Administratioun → Zoustand → Liesbicher** weist, ob en do ass. E Buch derbäizesetzen dauert dann e puer Sekonnen. D’Personal ka weiderhin de Fichier „HTML (zip)“ vun engem Buch eroplueden (bis 40 MB). Bicher vun engem, deen offiziell als *mort pour la France* gëllt, géifen 100 Joer no sengem Doud waarden (keent op der Lëscht). D’Admins kënnen all Buch änneren a läschen; d’Enseignante kënnen d’Bicher aus der Startlëscht an hir eegen änneren. *Captain Sharko's Motley Flock* kënnt mat Dyson-Nestbox a ka virun de Kanner verstoppt, mee net geläscht ginn. Wat all Kand gelies huet (Buch, Säit, wéini fäerdeg), gëtt wéi aner Léierdonnéeën opgehalen a geläscht, wann d’Kand d’Schoul verléisst.

## 6h. Schoulbibliothéik (1.20.0)

**Administratioun → Funktiounen → 🏫 Schoulbibliothéik** (standardméisseg un) léint déi gedréckte Bicher vun der Schoul aus. Markéiert d’Leit, déi se féieren, ënner **Administratioun → Personal → (Numm) → Bibliothekär (këmmert sech ëm d’Schoulbibliothéik)**; d’Admins si souwisou Bibliothekären. D’Bibliothekäre benotzen **🏫 Schoulbibliothéik** am Menü: den Ausléin, d’Bicher, d’Ausléiungen an d’Erënnerungen, d’Meenunge fir fräizeginn, Import an Export (CSV, Excel, MARC – zum Beispill aus Reading Cloud) an d’Astellungen. 1.21.0: eng **🖥️ Selwerausléin-Statioun** – e Bibliothéikscomputer, wou d’Kanner Bicher zréckbréngen an ausléinen, andeems se d’Buch an duerno hiren Numm op enger gedréckter Barcode-Lëscht vun der Klass scannen; e ka soss näischt a gëtt mat enger PIN zougemaach – a **Reservéierungen** (e reservéiert Buch gëtt un der Statioun net ausgeléint: d’Kand gëtt gebieden, et op de Reservéierungskoup ze leeën). 1.22.0: d’ISBNe ginn och bei der Library of Congress gesicht, mat der komplettster Beschreiwung an dem gréissten Ëmschlag; e **Präis** fir all Buch, an – wann d’Schoul et uschalt – d’Famille vun engem Kand, dat e Buch verluer huet, gi gefrot, säi Präis plus eng fräiwëlleg Bearbechtungstax ze bezuelen (Dyson-Nestbox hält et fest, d’Schoul kasséiert et). Alles steet am [Guide fir d’Schoulbibliothéik](library.lb.md).

**🔤 Lauter a Buschtawen** (1.23.0, Administratioun → Funktiounen): Lauter a Wierder op Englesch, Franséisch, Däitsch a Lëtzebuergesch, an der Klass an doheem, mat de Resultater am Notebuch – kuckt de [Guide Lauter a Buschtawen](phonics.lb.md). D’Sich no ISBNe schéckt just d’ISBN, vum Server aus (Open Library, BnF, DNB, Google Books – all eenzel kann an den Astellunge vun der Bibliothéik ausgeschalt ginn).

**⬆️ Klassen versetzen** (1.24.0, Administratioun → Klassen): all d’Klasse ginn an engem Schrëtt an dat neit Schouljoer – eng nei Klass mat hiren neien Enseignanten, oder déi selwecht Klass ëmbenannt; Kanner, déi e Joer widderhuelen, d’Klass wiesselen oder fortginn, kënnen eent fir eent gewielt ginn; als éischt en Iwwerbléck. Kuckt [Klassen versetzen](move-up.lb.md).

**🧑‍🏫 Vertriedungen** (1.24.0, Administratioun → Klassen → Vertriedungen): gitt all Klass bis zu engem Datum engem Kolleg oder engem Remplaçant; den Zougang hält vum selwen op, a fir Remplaçante kann de Kont duerno pauséiert ginn. Kuckt [Vertriedungen](cover.lb.md).

**📋 Formulairen fir Ausflich an Aktivitéiten**, **🏡 Doheem liesen** an **🌐 Messagen iwwersetzen** (1.24.0, Administratioun → Funktiounen). D’Iwwersetzung brauch en Iwwersetzungsservice, deen d’Schoul selwer bedreift – kuckt [Iwwersetzung](../install/translation.md) (op Englesch). Et ass eng maschinell Iwwersetzung (e System vu Maschinne-Léieren): sot dem Personal an de Famillen, déi se benotzen, datt se Feeler maache kann an datt alles Wichteges ze kontrolléieren ass – d’EU-Verordnung iwwer d’KI freet vu Schoulen, déi esou Instrumenter benotzen, dofir ze suergen, datt d’Personal se versteet (KI-Kompetenz, Verordnung (EU) 2024/1689, Art. 4). All Iwwersetzung ass als esou eng markéiert.

**⚖️ Impressum** (1.28.1, Administratioun → Astellunge vun der Schoul): wien de Site publizéiert a wien en host, ënnen op all Säit ënner **Impressum** gewisen. D’Astellunge vum Server (`LEGAL_…` am Fichier mat den Astellungen) sinn de Standard; wielt **Eegenen Hébergeur** an/oder **Eegenen Editeur**, wann d’Informatioune vun Ärer Schoul anescht sinn – zum Beispill wann ee Server e puer Schoulen huet, oder d’Hosting ännert. Eng Schoul gëtt ëmmer hiren Numm, hir Adress, de Responsabele fir d’Publikatioun (meeschtens d’Schoulleedung) an eng Kontakt-E-Mail un (1.28.2: eng Schoul ka net anonym publizéieren; dat ass nëmme fir eng Privatpersoun, um Server). Zu Lëtzebuerg ergi sech dës Informatiounen aus der E-Commerce-Direktiv, esou wéi se duerch dat geännert Gesetz vum 14. August 2000 ëmgesat gëtt; a Frankräich aus dem LCEN. D’Ännerunge ginn am Aktivitéitsprotokoll festgehalen.

**♿ Deklaratioun iwwer d’Accessibilitéit** (1.28.2, Administratioun → Astellunge vun der Schoul): d’Staatsschoulen zu Lëtzebuerg musse se publizéieren (Gesetz vum 28. Mee 2019 iwwer d’Accessibilitéit vun de Websäiten an de mobillen Applikatioune vun den ëffentleche Stellen). Dyson-Nestbox schreift d’Standarddeeler an alle sechs Sproochen – d’Engagement, de Stand vun der Konformitéit mat der EN 301 549, wat Dyson-Nestbox fir d’Accessibilitéit mécht, an d’Prozedur fir se duerchzesetzen (SIP an den Ombudsman). Dir wielt de Stand, den Datum a wéi Dir kontrolléiert hutt (selwer oder eng Drëttpersoun), gitt eng Kontakt-E-Mail un a lëscht d’Problemer op, déi Dir fonnt hutt, an esou ville Sproochen wéi méiglech. Kräizt **Publizéieren** un, fir ënnen op all Säit **Deklaratioun iwwer d’Accessibilitéit** ze weisen. Kuckt se mindestens eemol am Joer duerch. Modell a Rotschléi: [accessibilite.public.lu](https://accessibilite.public.lu/en/obligations.html).

**🖌️ Stiler** (1.28.0, Administratioun → Astellunge vun der Schoul): bitt nieft Äre Faarwen Stiler un – Roueg, Kompakt, Verspillt, Heft, Kloer (héije Kontrast) an Nuecht – a wielt de Standard fir d’Personal an d’Famillen a fir d’Kanner. Näischt ännert sech, ier Dir wielt: Klassesch bleift de Standard. Kuckt [Stiler](styles.lb.md).

**1.27.0** (Administratioun → Funktiounen, alles standardméisseg un): **⚽ Clubs** ([Clubs](clubs.lb.md)); **🧩 Léierpläng** – sensibel Donnéeën: verschlësselt, nëmmen d’Personal vum Kand, d’**Responsabel fir d’Pläng** an d’Admins, all Opmaache festgehalen, mat der Famill nëmme bewosst gedeelt ([Léierpläng](plans.lb.md)); **⭐ Lob** an deenen eegene Wierder vun der Schoul (ënnen am Tab Lob vun enger Klass anzestellen) an **🪑 Sëtzpläng** ([Sëtzpläng a Lob](seating-praise.lb.md)); **🔧 Problemer** u Säll a Material, mat **Concierge**, déi ënner Säll → Verwalte gewielt ginn; **🎓 Formatiounen a Reegelen** mat **Responsabel fir d’Formatiounen** an Erënnerungen all Woch ([Formatiounen](training.lb.md)). D’Responsabel fir d’Formatiounen an d’Pläng wielt Dir ënner **🎓 Formatiounen → Verwalten → Responsabel**. Ier Dir d’Léierpläng benotzt, setzt se an Är Informatiounen zum Dateschutz an an Äre Register vun de Veraarbechtungen (Modeller aktualiséiert), a kontrolléiert d’juristesch Basis mat Ärem Dateschutzbeoptraagten.

**1.40.0:** **⚠️ Risikobewäertungen** ([Risikobewäertungen](risks.lb.md)). D’Personal schreift se; Dir leet d’**Validatiounsketten** ënner **Risikobewäertungen → ⚙ Validatiounsketten** fest (si fänkt mat Sécherheetsdelegéierten → Direktioun un, an en Admin validéiert e Schrëtt, bis Dir Persoune nennt). Do kënnt Dir och d’Fichiere vum fréieren Tool importéieren an erlaben, datt validéiert Bewäertungen ouni Umeldung gelies ginn, fir QR-Etiketten op den Apparater.

**1.44.0:** **Sprooche vun den Inhalter vun der Schoul** (**Administratioun → Astellungen → Schoul**): Wielt d’Sproochen, an deenen d’Enseignanten Aufgaben, „Ech kann …“-Sätz, Rechtschreiwlëschten, Liestexter a Bicher schreiwen – Englesch, Franséisch, Däitsch, Lëtzebuergesch, Portugisesch, Italienesch an déi siwe Sprooche vun der gambescher „Learning in Language“-Politik (Jola, Mandinka, Manjak, Pulaar, Serer, Soninke, Wolof). D’Menüe bleiwen an de sechs Sprooche vun der Uewerfläch. Eng Schoul, déi näischt wielt, behält Englesch, Franséisch, Däitsch a Lëtzebuergesch. D’Kanner gesinn eng Aufgab an hirer eegener Sprooch, wann et se gëtt, a kënnen op déi aner wiesselen. Déi meescht Apparater kënnen déi gambesch Sproochen net virliesen; d’Enseignante huelen Wierder an Aufgabe selwer op. Bicher vum African Storybook ginn et och op Franséisch a Portugisesch, wann d’Schoul dës Sprooche benotzt. Schoulen, deenen hiert **Land** Gambia ass, kréien ënner **Administrateur vun der Schoul → Léierplang** d’Referenz **Gambia – Learning Achievement Targets, Lower Basic** ([Léierplang](curriculum.lb.md#the-gambia-lower-basic-learning-achievement-targets)).

**1.43.0:** **🌍 African Storybook** ([Bicher vum African Storybook](african-storybook.lb.md)): D’Personal kann ënner **📚 Bicher** 227 englesch Billerbicher aus dem African Storybook derbäisetzen, an all Land. De Server vun der Schoul hëlt all Buch beim Derbäisetze vu GitHub (nëmmen d’Ufro no de Fichiere vun der Geschicht, keng perséinlech Donnéeën) a kontrolléiert all Fichier; d’Biller ginn dann op Ärem Server gespäichert. **Administratioun → Funktiounen → 📚 Liesbicher** schalt Bicher aus wéi virdrun.

**1.42.0:** **📶 Wéineg Daten an offline** ([Wéineg Daten an offline](low-data.lb.md)). **Administratioun → Astellungen → Schoul → Datespuermodus op allen Apparater** suergt dofir, datt Biller a Videoen op allen Apparater vun der Schoul eréischt beim Drop-Tippe geluede ginn; all Persoun ka fir hiren eegenen Apparat eppes anescht wielen. Elteren a Personal kënnen d’Säiten, déi si opmaachen, op hirem eegenen Apparat halen an ouni Verbindung liesen, a Lieser kënne Bicher aus ëffentleche Sammlungen halen; **Administratioun → Funktiounen → 📴 Liesen ouni Verbindung** schalt dat aus. Näischt dovunner gëtt um Server gespäichert.

**1.41.0:** **🔳 QR-Coden** ([QR-Coden](qr.lb.md)) fir d’Personal: Linken, Wi-Fi, Kontakter an E-Mailen, vill Coden aus enger Lëscht, A4-Blieder mat Etiketten an Thermo-Etiketten. D’Tool leeft um Apparat a späichert näischt; **Administratioun → Funktiounen** schalt et aus.

**🚪 Säll a Material** (1.26.0, Administratioun → Funktiounen, standardméisseg un): d’Personal reservéiert Säll a Material; wielt ënner **🚪 Säll → Verwalten** d’**Saalverwalter**, déi Säll derbäisetzen (mat engem Foto, enger Beschreiwung oder just engem Numm), d’Stonnen an déi zouen Deeg vun der Schoul festleeën, d’Ufroen akzeptéieren an d’**Notzungskaart** vun de Säll, Deeg a Stonne gesinn, déi am meeschte gefrot sinn. Kuckt [Säll a Material](rooms.lb.md).

**🎬 Sécher Videoen** (1.26.0): d’Linke vu YouTube a Vimeo gi vum Server kontrolléiert a spillen nëmmen dee gewielten Deel of; all Video brauch de Krop „Ech hunn en ganz gekuckt“ vun engem Member vum Personal, ier d’Kanner en gesinn (Videoen, déi scho virun der Versioun 1.26.0 gedeelt goufen, zielen als ugekräizt vun deem, deen se derbäigesat huet). D’Säit däerf nëmmen youtube-nocookie.com a player.vimeo.com abannen. Kuckt de Guide fir d’Enseignanten.

**▶️ YouTube- a Vimeo-Linken** (1.34.1, Administratioun → Funktiounen, standardméisseg un): Ier e Kand op Ofspille dréckt, steet um Videobild *„Beim Ofspille gëtt eng Verbindung mat YouTube (Google) gemaach. Et ka Reklamm erschéngen.“* (oder Vimeo), well d’Ofspillen de Player vun där Websäit op den Apparat vum Kand lued, déi do Donnéeë späichere a Reklamm weise kann, déi de Besëtzer vum Video gewielt huet. Schalt dat aus, fir **nëmmen déi eege Videodateie vun Ärer Schoul** ze benotzen: D’Kanner gesinn dann keng YouTube- oder Vimeo-Videoen, d’Personal kann keng nei Linken derbäisetzen, an déi Linken, déi schonn derbäi sinn, bleiwe markéiert, bis d’Funktioun nees ugeschalt gëtt. Fir déi jéngst Klassen si Dateien déi méi sécher Wiel.

**Vertriedung** (1.25.0): wann e Klassenenseignant eng Vertriedung gëtt, kréien d’Admins vun der Schoul eng E-Mail mat wien, wéi eng Klass an den Datumen, a kënnen se ënner **Vertriedungen** ophalen.

**Ariichten**: zënter der Versioun 1.24.0 freet den Assistent fir d’Ariichten, wou d’QR-Codë vun de Klasse benotzt däerfe ginn (nëmmen am Netz vun der Schoul, oder iwwerall), a proposéiert dat Netz, an deem de Computer ass. Déi selwecht Astellung steet ënner Administratioun → Astellunge vun der Schoul.

## 6e. Kanner-Usiicht (1.17.0)

All Member vum Personal mat enger Klass, d’Admins abegraff, ka uewen **Usiicht als ▾ → 🧒 Kand** wielen oder op der Klassesäit op **🧒 Kanner-Usiicht** drécken (1.18.0: oder **👪 Famillen-Usiicht**, oder **📺 Op der Tafel**), fir eng Klass ze gesinn, wéi hir Kanner (oder Famillen) se gesinn, iwwer d’**Testkand** vun der Klass (🧪). Et huet keng Famill, keng Umeldebiller a keng Kaart, steet ni um QR-Code vun der Klass, ënner **Kanner**, am Choix vun den Elteren oder an den Zuelen, a gëtt bei den Importer an um Enn vum Schouljoer ausgelooss. Et gëtt mat senger Klass geläscht. Seng Aarbechte stinn an der Lëscht fir fräizeginn, am Notebuch an am Nascht vun der Klass, sou datt d’Enseignanten Aufgabe teste kënnen; d’Famillen gesinn se ni. All Wiessel gëtt am Aktivitéitsprotokoll festgehalen.

## 7. D’Enn vum Schouljoer

**Administratioun → Donnéeën a Schouljoresenn**

- Um Datum, deen Dir festgeluecht hutt, mécht de Server de Schouljoresenn automatesch an der Nuecht. Dir kënnt och **Schouljoresenn elo ausféieren** wielen a `YEAR END` antippen.
- D’Aarbechte vun all Kand gi an en **Hatch-Pak** gepaakt, e ZIP, deen an all Browser opgeet, och ouni Verbindung, an alle sechs Sproochen.
- All verlinkten Elterendeel kritt e private Link per E-Mail an senger Sprooch, an Erënnerungen 7 Deeg an 1 Dag ier e ofleeft.
- Wann de Link ofleeft, ginn de Kont, d’Aarbechten, d’Fichieren, d’Quizresultater an de Pak vum Kand geläscht. De **Protokoll vun de Läschungen** behält just Zuelen, ni Nimm.
- Mat Weiderféierung ginn nëmmen d’Kanner gepaakt, déi fortginn. Markéiert e Kand, dat am Laf vum Joer fortgeet, mat **Fortgoen: Hatch-Pak schécken**.
- Leet duerno den Datum fir dat nächst Joer fest, fir nees unzefänken.

## 8. Aktivitéitsprotokoll a Sécherungen

Den **Aktivitéitsprotokoll** weist 12 Méint laang, wien wat gemaach huet (Umeldungen, Ännerungen, Exporter, Abléck vun der Administratioun an d’Messagen). D’Sécherunge vun der Datebank an de Fichieren, déi eropgeluede goufen, si verschlësselt a ginn esou vill Deeg opgehalen, wéi deen, deen de Server bedreift, gewielt huet; d’Fichiere sinn och um Server selwer verschlësselt (1.9.0). Kuckt [Sécherungen](../install/backups.md) (op Englesch) an **Administratioun → Zoustand**.

## 9. Ier Dir mat de Kanner ufänkt – Kontrolllëscht

Déi komplett Lëscht, mat de Grënn dofir, steet an der [DSGVO-Konformitéit](../legal/compliance.lb.md).

- [ ] Umeldung an zwee Schrëtt ugeschalt fir all Admin, all Responsabelen fir de Kannerschutz an all Responsabelen fir d’Léierpläng (Administratioun → Astellunge vun der Schoul → Umeldung an zwee Schrëtt weist, wien nach feelt)
- [ ] QR-Codë vun de Klassen op d’Netz vun der Schoul beschränkt
- [ ] Impressum an (Staatsschoulen) Deklaratioun iwwer d’Accessibilitéit publizéiert
- [ ] Astellunge vun der Schoul komplett, Informatiounen zum Dateschutz publizéiert a verlinkt
- [ ] Register vun de Veraarbechtungen an DPIA ausgefëllt (Modeller an `docs/legal/`)
- [ ] Kontrakt no Artikel 28 ënnerschriwwen, wann een anere de Server host
- [ ] Responsabelen fir de Kannerschutz bestëmmt
- [ ] D’E-Mail funktionéiert (schéckt Iech selwer eng Invitatioun)
- [ ] Sécherunge getest: **Administratioun → Zoustand → Elo en Test fir erëm hierzestelle starten** weist ✅, an den Dossier mat de Sécherunge gëtt op eng aner Plaz kopéiert
- [ ] Elteren informéiert: **Administratioun → Elterebréif** an de Sprooche vun de Famillen gedréckt (an, wann Dir Pabeier benotzt, de [Formulaire fir de Choix vun den Elteren](../legal/image-consent.md)); Link op d’Informatiounen zum Dateschutz an den Astellunge vun der Schoul agedroen
- [ ] **Administratioun → Choix vun den Elteren** mat Ärem Dateschutzbeoptraagte kontrolléiert (kuckt [Choix vun den Elteren](../admin/consent.md))
