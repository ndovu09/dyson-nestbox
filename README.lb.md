<p align="center"><img src="web/icons/logo.svg" width="120" alt="Logo vun Dyson Nestbox: eng Hiem op hirem Nascht"></p>

<h1 align="center">Dyson Nestbox</h1>

<p align="center"><b>E séchert, privat Nascht fir d’Léiere vun de Kanner.</b><br>
Aufgaben, Portfolioen, Quizzer, sécher Videoen a Kommunikatioun mat den Elteren — selwer gehost, gratis an Open Source.</p>

<p align="center">
<a href="README.md">English</a> · <a href="README.fr.md">Français</a> · <a href="README.de.md">Deutsch</a> · <a href="README.lb.md">Lëtzebuergesch</a>
</p>

> ⚠️ Dës Iwwersetzung muss nach vun engem Mammesproochler nogekuckt ginn. Verbesserunge si wëllkomm!

---

Dyson Nestbox ass eng gratis Alternativ zu kommerziellen Klassen-Portfolio-Apps, gemaach fir Grondschoulen zu Lëtzebuerg an am Rescht vun der EU. Eng Schoul kann et op hirem eegene Server, engem Raspberry Pi oder engem klenge VPS an der EU lafe loossen. D’Donnéeë vun de Kanner bleiwen an der Schoul.

- **Keng extern Bibliothéiken.** Just Node.js 22 a JavaScript am Browser: näischt mat `npm install` ze installéieren, keng Liwwerketten ze kontrolléieren.
- **Keen Tracking.** Keng Reklammen, keng Statistiken, keng Schrëften, Scripten oder CDNe vun Drëtten. Een eenzege Cookie, fir ugemellt ze bleiwen.
- **Sou wéineg Donnéeë wéi méiglech.** Keen Gebuertsdatum, keng Adress, keng Telefonsnummer, keen Geschlecht, keng Nationalitéit, keng Profilfotoen. All Element huet en Datum, wou et geläscht gëtt.
- **Véier Sproochen** iwwerall: English, Français, Deutsch, Lëtzebuergesch — och an den E-Mailen an am Download um Enn vum Schouljoer.
- **Lizenz:** [EUPL-1.2](LICENSE), d’Open-Source-Lizenz vun der Europäescher Unioun.

## Wat et kann

| Fir | |
|---|---|
| **D’Kanner** | Si mellen sech un, andeems se de QR-Code vun der Klass scannen an op hiren Numm an op dräi Biller tippen (oder e PIN mat 4 Zuelen). Si setzen hir Aarbechten derbäi: Foto, Zeechnung, Stëmmopnam, Video, Text oder Fichier. Aufgabe mat geschwate Consignen a „Liest et mir vir“. Quizzer. Videoen, déi den Enseignant ausgesicht huet an déi um Enn ophalen — ouni Virschléi an ouni Autoplay. Wat offline gemaach gouf, gëtt geschéckt, soubal et nees Verbindung gëtt. |
| **D’Enseignanten** | Aufgabe mat Consignen a bis zu véier Sproochen, Stëmmnotiz, Bild an erlaabte Link. Si ginn d’Aarbechte fräi, ier d’Familljen se gesinn, ginn Feedback mat Text, Stëmm oder Stickeren, oder schécken eng Aarbecht zréck fir ze verbesseren. Quizzer (eng oder méi richteg Äntwerten, richteg/falsch, Äntwert schreiwen, Reiefolleg, Pairen, geschwat Äntwert), déi um Server korrigéiert ginn. QR-Poster an Umeldekaarten drécken. Messagen un d’Elteren an Neiegkeete vun der Klass. |
| **D’Elteren** | Gesinn nëmmen déi fräiginn Aarbechte vun hirem eegene Kand. Si kënne Léieren doheem derbäisetzen an den Enseignante vun hirem Kand schreiwen. Si kréien E-Mailen an hirer Sprooch — direkt, eemol den Dag oder eemol d’Woch —, an deenen ni Aarbechte stinn, just e Link. Um Enn vum Joer lueden se den **Hatch-Pak** erof. |
| **D’Administratioun** | Personal (Klassenenseignant, Fachenseignant, Betreiungspersonal, Administrateur) mat Zougang zu bestëmmten oder allen Klassen, Kanner an Elteren derbäisetzen. Import mat CSV, **iSAMS** oder **OneRoster**. Schouljoresenn, Delai fir den Download, roueg Stonnen, Reegele fir d’Fräigab, Delaie fir d’Läschen. Aktivitéits- a Läschprotokoll, Meldungen un de Responsabele fir de Kannerschutz, Export fir Ufroen op Zougang, verschlësselt Sécherungen. D’Umeldung an zwee Schrëtt ass fir Administrateuren obligatoresch. |

Ausserdeem: eng **PWA**, déi een installéiere kann (Chromebook, iPad, Android, Computer), Umeldung fir d’Personal mat Google Workspace oder Microsoft 365 (just fir d’Domain vun der Schoul), Login-Linken per E-Mail, Optioune fir d’Accessibilitéit an eng ëffentlech Säit **„Wat Dyson Nestbox späichert“**, déi direkt aus dem Code gemaach gëtt.

**Android-App:** Famillen a Personal installéieren déi offiziell App iwwer d’Säit **📱 Android-App** vun all Installatioun – mat automateschen Updates iwwer [Obtainium](https://github.com/ImranR98/Obtainium) oder als APK aus de [Codeberg-Versiounen](https://codeberg.org/ndovu09/dyson-nestbox/releases?q=Android+app). Ouni Google-Servicer.

## Demo

All Installatioun huet eng Demo (ausser mat `DEMO_ENABLED=false`). Wielt op der Umeldesäit **Enseignant**, **Elterendeel**, **Kand** oder **Administratioun**. Jidder Visiteur kritt seng eege Demo-Schoul am Späicher: näischt gëtt gespäichert, an no 30 Minutten ouni Aktivitéit ass alles ewech. D’Biller vum Demo-Kand sinn 🐔 🐮 🐶.

## Séier installéieren (Docker, automatesch HTTPS)

```bash
git clone https://codeberg.org/ndovu09/dyson-nestbox.git
cd dyson-nestbox
cp .env.example .env        # BASE_URL an NESTBOX_DOMAIN ausfëllen
docker compose up -d
docker compose logs nestbox # weist den eemolegen Installatiounscode
```

Maacht `https://är-domain/#/setup` op, gitt de Code an an erstellt d’Schoul an den éischten Administrateurskont. Méi detailléiert Uleedungen (systemd, Raspberry Pi, Synology, YunoHost, VPS zu Lëtzebuerg an a Frankräich, Schoulnetz ouni ëffentlech Domain, Sécherungen) stinn an [docs/install](docs/install/) (op Englesch).

## Déi éischt Schrëtt

1. **Umeldung an zwee Schrëtt** fir den Administrateurskont aschalten (Astellungen).
2. **Astellunge vun der Schoul:** leschten Dag vum Schouljoer, Standardsprooch, Link op d’Dateschutzerklärung, Kontakt-E-Mail.
3. **Leit derbäisetzen:** CSV, iSAMS/OneRoster oder een nom aneren.
4. **D’Enseignanten** drécken de QR-Code vun der Klass an d’Umeldekaarten a ginn d’Kaarten an enger zouener Enveloppe mat heem.
5. D’[juristesch Modeller](docs/legal/) upassen an d’[Dateschutzerklärung](docs/legal/privacy-notice.lb.md) publizéieren.

## Wat mat den Donnéeë geschitt

Um Enn vum Schouljoer (oder wann e Kand d’Schoul verléisst) gëtt alles aus sengem Nascht an en **Hatch-Pak** gepaakt: e ZIP-Fichier, deen een offline an all Browser opmaache kann, a véier Sproochen. All Elterendeel kritt e private Link per E-Mail (normalerweis 30 Deeg, mat enger limitéierter Zuel vun Downloads, an Erënnerungen 7 Deeg an 1 Dag virdrun). Wann de Link ofleeft, ginn de Kont, d’Aarbechten, d’Fichieren, d’Resultater an de Pak automatesch geläscht.

## Stand a bekannte Limitten (Versioun 0.1.0)

- D’Texter op **Lëtzebuergesch, Franséisch an Däitsch** musse vu Mammesproochler nogekuckt ginn, virun allem d’Lëtzebuergescht.
- **iSAMS, OneRoster, Google a Microsoft** si mat Beispilldonnéeë getest, nach net mat echte Systemer.
- D’App verschlësselt d’Fichieren net selwer: benotzt **Verschlësselung vun der Festplack** um Server.
- Déi agebaute Sécherunge maachen d’Datebank; séchert och den Dossier `files`.
- Nach keen onofhängegen Sécherheetsaudit.

## Matmaachen

Iddien, Iwwersetzungen, Feelermeldungen a Code si wëllkomm: kuckt [CONTRIBUTING.md](CONTRIBUTING.md). **Ni Donnéeë vu Kanner an en Issue oder e Screenshot setzen** — benotzt d’Demo. Sécherheetsproblemer: kuckt [SECURITY.md](SECURITY.md).

## Lizenz

Copyright © 2026 d’Contributeure vun Dyson Nestbox. Ënner der Lizenz [EUPL-1.2](LICENSE).
