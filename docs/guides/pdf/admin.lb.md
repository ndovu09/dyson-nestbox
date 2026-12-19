<!-- translated from admin.en.md, sha256 87436ed3ee54 -->
# Dyson-Nestbox: Guide fir d’Administrateure vun der Schoul
<!-- subtitle: D’Schoul ariichten, de Betrib sécheren an heefeg Problemer léisen -->

> Kont schützen → Astellunge vun der Schoul → Persounen derbäisetzen → Familljen informéieren → Zoustand kontrolléieren → Wöchentlech Kontrollen → Schouljoresenn

## 1. Den éischten Dag

1. Mellt Iech un a wielt an den **Astellungen** **Umeldung an zwee Schrëtt aschalten**. D’Admin-Säiten verlaangen dat.
2. **Admin → Astellunge vun der Schoul**: Numm, „Bedriwwe vun“, Kontakt-E-Mail, Standardsprooch, Land, Link op d’Dateschutzerklärung, leschte Schouldag, wéi laang Saache behale ginn, an d’Schoulnetzer, an deenen d’QR-Codë vun de Klasse funktionéieren.
3. **Admin → Funktiounen**: Schalt aus, wat Är Schoul net benotzt. Et gëtt näischt geläscht.
4. **Admin → Personal**: Setzt d’Personal mat senger Roll derbäi. Kräizt **Responsabel fir de Kannerschutz** a **Bibliothekär** bei de richtege Persounen un. Wielt d’Roll **IT-Administrateur** fir déi Persoun, déi sech ëm Dyson-Nestbox këmmert: si gesäit nëmmen Zoustand a Serverstatus, an nëmme si kritt Problemmeldungen a Serverwarnungen.
5. Setzt **Kanner** an **Elteren** een nom aneren derbäi, oder mat **Import an iSAMS** (CSV, iSAMS, OneRoster). Dir gesitt ëmmer fir d’éischt eng Virschau.
6. Wann d’Personal Microsoft- oder Google-Konte vun der Schoul huet: **Admin → Astellunge vun der Schoul → Wéi d’Personal sech umellt → D’Personal muss de Kont vun der Schoul benotzen**. Elteren behalen E-Mail a Passwuert, Kanner hir Biller oder PIN.

## 2. Ier d’Kanner ufänken

1. Dréckt den **Elterebréif** an de Sprooche vun de Familljen. D’Elteren äntweren op de **Choix vun den Elteren** an der App oder um Pabeierformulaire.
2. **Admin → Astellunge vun der Schoul → E-Mail**: Schéckt Iech eng Test-E-Mail.
3. **Admin → Zoustand**: Alles sollt gréng sinn, an **Elo en Test fir erëm hierzestelle starten** sollt weisen, datt et funktionéiert.
4. Fëllt de Register vun de Veraarbechtungen an d’DSFA aus (Virlagen an der Dokumentatioun). Wann een aneschters de Server bedreift, maacht mat him e Vertrag no Art. 28.

## 3. All Woch

- **Admin → Zoustand**: E-Mail, Sécherungen, Späicherplaz, Updates, Liesbicher a Problemmeldungen.
- Passt op, datt den Dossier mat de Sécherungen op eng aner Plaz kopéiert gëtt.
- Liest d’**Problemmeldungen**, an d’**Aktivitéitsprotokoll**, wann eppes komesch ausgesäit.

## 4. Updates

**Admin → Updates** weist Iech eng nei Versioun: Installéiert se do oder um Server mat `deploy/update.sh vX.Y.Z`. Et ginn nëmme Versiounen installéiert, déi mam Schlëssel vum Projet ënnerschriwwe sinn. D’Dokumentatioun an dës Guiden op Ärem Server passen ëmmer zu der installéierter Versioun.

## 5. Während dem Joer

- Nei Kanner, Kanner déi fortginn (**Fortgoen: Hatch-Pak schécken**) an Ännerunge beim Personal.
- Eng Famill wëll hir Donnéeën: Maacht d’Kand op a wielt **Eng Kopie eroflueden (Ufro op Zougang)**.
- Een direkt aussparen, ouni eppes ze läschen (1.35.3): d’Persoun opmaachen an **Dëse Kont pauséieren** wielen. Wann en Inhalt géint d’Gesetz ka sinn: d’Police ruffen, de Kont pauséieren, näischt läschen.
- Liesbicher: Eemol ënner **Bicher → Startlëscht** **Startbicher eroflueden** wielen.

**Neit Schouljoer (1.24.0):** **Admin → Klassen → Klassen an dat neit Schouljoer versetzen** versetzt all Klassen an engem Schratt, mat neie Léierpersounen; Kanner, déi d’Klass widderhuelen oder fortginn, kënnen eenzel gewielt ginn, an als éischt kënnt e Resumé. Dréckt duerno déi nei QR-Kaarte vun de Klassen. **Vertriedungen** gëtt eng Klass bis zu engem Datum engem Remplaçant.

**Säll a Material (1.26.0):** Ënner **Säll → Verwalten** wielen d’Admins d’Saalverwalter, déi Säll a Material uleeën (Foto, Beschreiwung oder just en Numm), d’Stonnen an d’zouen Deeg festleeën an d’Ufroen accordéieren. **Säll → Notzung** weist déi vollst Säll, Deeg a Stonnen, a wéi dacks d’Personal ewechgeschéckt gouf. D’Reservatioune ginn ee Joer nom Dag geläscht.

**1.27.0:** Ënner **Formatiounen → Verwalten → Responsabel** wielen d’Admins d’Responsabel fir Formatiounen a Léierpläng. Ënner **Säll → Verwalten** wielt Dir d’Concierge. D’Wierder vun der Schoul fir Lob leet Dir am Tab Lob vun enger Klass fest. Ier Dir Léierpläng benotzt, huelt se an d’Dateschutzerklärung an d’Verzeechnes vun de Veraarbechtungen op a préift d’Rechtsgrondlag mat Ärem DPO.

**Serverstatus a Live-Stonnen (1.29.0):** **Admin → Serverstatus** weist de Prozessor, den Aarbechtsspäicher, d’Späicherplaz, d’Netzwierk a wéi séier Dyson-Nestbox äntwert, fir déi lescht Stonn oder déi lescht 24 Stonnen – kuckt en während Elterenowender a Live-Stonnen. Admins kréien eng E-Mail, wann d’Disk bal voll ass oder de Server iwwerlaascht bleift. Live-Stonne benotzen deeselwechten STUN/TURN-Server wéi Videogespréicher; schalt se ënner **Admin → Funktiounen** aus, wann d’Schoul se net wëll. Huelt se virun der éischter Stonn an d’Dateschutzinformatioun an an d’Verzeechnes vun de Veraarbechtungen op.

## 6. Schouljoresenn

**Admin → Donnéeën a Schouljoresenn**: Um gewielten Datum ginn d’Hatch-Paken gemaach, an all Famill kritt e private Link per E-Mail. Wann de Link ofleeft, ginn d’Donnéeë geläscht. Stellt duerno den Datum fir dat nächst Joer an a passt d’Klassen un.

## Wann eppes net klappt

| Wann … | Probéiert dat |
|---|---|
| E-Maile kommen net un | **Astellunge vun der Schoul → E-Mail**: Schéckt en Test a liest de Grond, deen ugewise gëtt. Kontrolléiert d’SMTP-Astellungen an d’SPF- an DKIM-Andréi vum Domain. |
| En Administrateur huet den Telefon mat senger Umeldung an zwee Schrëtt verluer | En aneren Administrateur wielt ënner Personal **Umeldung an zwee Schrëtt zrécksetzen**, oder deen, deen de Server bedreift, féiert `server/cli.js reset-admin-2fa numm@schoul.lu` aus. |
| Een huet säi Passwuert vergiess | Hien benotzt **Passwuert vergiess?** op der Umeldesäit, oder Dir wielt **Link fir zréckzesetze schécken** ënner Personal oder Elteren. En Elterendeel ouni E-Mail-Adress: **Umeldebréif** ënner Elteren (1.39.0). |
| En Enseignant gesäit eng Klass net | **Admin → Personal**: Gitt him d’Klass oder kräizt **Gesäit all Klassen** un. |
| En Elterendeel gesäit kee Kand | **Admin → Elteren**: Verlinkt den Elterendeel mam Kand a kuckt no, ob hien d’elterlech Autoritéit huet. |
| En Update gëtt refuséiert | D’Versioun ass net ënnerschriwwen, oder de Schlëssel feelt um Server. Liest de Message vun `update.sh`; de Guide zu den Updates erkläert, wat ze maachen ass. |
| D’Disk ass bal voll | **Admin → Zoustand** weist déi fräi Plaz. Behaalt Donnéeë méi kuerz, läscht al Videoen oder gitt dem Server eng méi grouss Disk. |
| Den Test fir erëm hierzestelle feelt | Handelt direkt: Liest de Grond ënner **Admin → Zoustand** a kontrolléiert d’Astellunge vun de Sécherunge mat deem, deen de Server bedreift. |
| Videoappeller verbanne sech net tëscht Netzer | Kontrolléiert d’TURN-Astellungen a maacht UDP an TCP 3478 an UDP 49160–49200 (TCP 5349 fir TURN iwwer TLS) an all Firewall op. |
| Getrennt Elteren: deen een soll d’Gespréicher vum aneren net gesinn, oder just een bezilt | **Admin → Kanner → d’Kand → Elteren**: **getrennt – Gespréicher getrennt halen** ukräizen a wien **d’Rechnunge vun der Schoul kritt**. |
| Eng Funktioun feelt fir jiddereen | **Admin → Funktiounen**: Si ass vläicht ausgeschalt. |
| D’Websäit geet net op | Um Server: `systemctl status nestbox` an `systemctl status caddy`. `journalctl -u nestbox -n 50` weist déi lescht Feeler. |
| De Server ass lues während Elterenowender oder Live-Stonnen | **Admin → Serverstatus**: Bleiwen de Prozessor oder d’Äntwertzäit héich, wielt e méi grousse Server; ass d’Netzwierk héich, leet den TURN-Server vill Video weider – gitt him eng eege Maschinn oder méi Bandbreet. |
