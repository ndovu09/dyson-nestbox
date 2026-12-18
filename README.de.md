<p align="center"><img src="web/icons/logo.svg" width="120" alt="Logo von Dyson-Nestbox: eine Henne auf ihrem Nest"></p>

<h1 align="center">Dyson-Nestbox</h1>

<p align="center"><b>Ein sicheres, privates Nest für das Lernen der Kinder.</b><br>
Aufgaben, Portfolios, Quiz, sichere Videos und Elternkommunikation — selbst gehostet, kostenlos und quelloffen.</p>

<p align="center">
<a href="README.md">English</a> · <a href="README.fr.md">Français</a> · <a href="README.de.md">Deutsch</a> · <a href="README.lb.md">Lëtzebuergesch</a>
</p>

<p align="center"><a href="https://scorecard.dev/viewer/?uri=github.com/ndovu09/dyson-nestbox"><img src="https://api.scorecard.dev/projects/github.com/ndovu09/dyson-nestbox/badge" alt="OpenSSF Scorecard (Sicherheitsbewertung)"></a> <a href="https://www.bestpractices.dev/projects/18089"><img src="https://www.bestpractices.dev/projects/18089/badge" alt="OpenSSF Best Practices (bewährte Verfahren)"></a> <a href="https://www.bestpractices.dev/projects/18089/baseline-1"><img src="https://www.bestpractices.dev/projects/18089/baseline" alt="OpenSSF Baseline (Sicherheits-Grundanforderungen)"></a> <a href="https://api.reuse.software/info/github.com/ndovu09/dyson-nestbox"><img src="https://api.reuse.software/badge/github.com/ndovu09/dyson-nestbox" alt="REUSE-konform (Urheberrecht und Lizenz jeder Datei)"></a> <a href="docs/standard-for-public-code.md"><img src="docs/badges/standard-for-public-code-commitment.svg" alt="Standard for Public Code: Selbstverpflichtung (unsere eigene Einschätzung)"></a> <a href="https://roost.dyson-nestbox.fr/r/codeberg.org/ndovu09/dyson-nestbox"><img src="https://roost.dyson-nestbox.fr/badge/codeberg.org/ndovu09/dyson-nestbox.svg?lang=de" alt="Dyson-Roost-Abzeichen (das eigene Prüfwerkzeug des Projekts; zum Überprüfen des Ergebnisses öffnen)"></a></p>

---

Dyson-Nestbox ist eine kostenlose Alternative zu kommerziellen Klassen-Portfolio-Apps, entwickelt für Grundschulen in Luxemburg und der übrigen EU. Eine Schule kann sie auf dem eigenen Server, einem Raspberry Pi oder einem kleinen in der EU gehosteten VPS betreiben. Die Daten der Kinder bleiben bei der Schule.

- **Keine externen Bibliotheken.** Reines Node.js (24; ab 22.13 geht es auch) und Browser-JavaScript: nichts zu `npm install`en, keine Lieferkette zu prüfen.
- **Kein Tracking.** Keine Werbung, keine Statistiken, keine Schriften, Skripte oder CDNs von Dritten. Nur das Cookie für die Anmeldung (und eines für die Demo, wenn Sie sie ausprobieren).
- **Datensparsamkeit.** Kein Geburtsdatum, keine Adresse, keine Telefonnummer, kein Geschlecht, keine Staatsangehörigkeit, keine Profilfotos. Jeder Eintrag hat ein Löschdatum.
- **Sechs Sprachen.** English, Français, Deutsch und Lëtzebuergesch überall – Aufgaben, Übungs-Apps, Lehrplan und Anleitungen. Português und Italiano zusätzlich für die Oberfläche, E-Mails, Elternanleitungen, den Elternbrief und das Hatch-Paket.
- **Lizenz:** [EUPL-1.2](LICENSE), die Open-Source-Lizenz der Europäischen Union.

## Funktionen

| Für | |
|---|---|
| **Kinder** | Anmeldung durch Scannen des Klassen-QR-Codes, Tippen auf den eigenen Namen und drei Bilder (oder eine 4-stellige PIN). Arbeiten als Foto, Zeichnung, Sprachaufnahme, Video, Text oder Datei hinzufügen. Aufgaben mit gesprochener Anleitung und „Lies es mir vor“. Quiz. Von der Lehrkraft ausgewählte Videos, die am Ende stoppen — ohne Vorschläge oder Autoplay. Offline gespeicherte Arbeiten werden gesendet, sobald wieder Verbindung besteht. Wöchentliche **Rechtschreibung**, **Einmaleins**, Tastaturschreiben, **Luxemburgisch** (*Moien, Hong!*) und **Französisch** (*Bonjour, Pip !*), Diagramme und Datenbanken (*Dyson-Mills Data*), **Mathematik zum Anfassen** (*Number Nest*) und **Wortschatz**, mit Fortschritt im eigenen Konto. |
| **Lehrkräfte** | Aufgaben mit Anleitung in bis zu vier Sprachen, Sprachnotiz, Bild und erlaubtem Link. Arbeiten freigeben, bevor Familien sie sehen; Rückmeldung als Text, Sprachnotiz oder Sticker; zur Verbesserung zurückgeben. Quiz (eine oder mehrere richtige Antworten, wahr/falsch, Texteingabe, Reihenfolge, Paare, gesprochene Antwort) mit Auswertung auf dem Server. **Plan d’études 2026**, Notenbuch, Zeugnisnotizen und **iSAMS**-Export. Startseite mit allem, was Aufmerksamkeit braucht, Kommentarbank, Arbeitsblätter, **Klassenleben** und **Klassenwand**, **druckbares Tagebuch**, **Werkzeugkasten** für die Tafel. Klassen-QR-Poster und Anmeldekarten drucken. Nachrichten an Eltern (auch **dringende**), Klassenneuigkeiten, **Kalender** mit Rückmeldungen und Helferlisten, **Elterngespräche** vor Ort oder als **Videogespräch** mit bis zu 4 Personen (beide Eltern und eingeladene Kolleginnen und Kollegen), mit **privaten Notizen** und einer **Zusammenfassung** für die Familie – nie aufgezeichnet. |
| **Eltern** | Sehen nur die freigegebenen Arbeiten des eigenen Kindes. Können Lernen von zu Hause hinzufügen und den Lehrkräften ihres Kindes schreiben. Erhalten E-Mails in ihrer Sprache — sofort, täglich oder wöchentlich —, die nie Arbeiten enthalten, nur einen Link. Laden das **Hatch-Paket** zum Schuljahresende herunter. Buchen **Elterngespräche und Elternabende** (alle Lehrkräfte auf einmal, nie zwei zur selben Zeit, vor Ort oder per Video, Warteliste, Bestätigung per E-Mail mit Kalenderdatei) und lesen danach die Zusammenfassung. Senden Herzen und Kommentare, erhalten **Benachrichtigungen** auf dem Telefon oder im Browser. |
| **Schulverwaltung** | Personal (Klassenlehrkraft, Fachlehrkraft, Betreuungspersonal, Admin) mit Zugriff auf bestimmte oder alle Klassen, Kinder und Eltern anlegen. Import per CSV, **iSAMS** oder **OneRoster**. Schuljahresende, Download-Frist, Ruhezeiten, Freigaberegeln, Aufbewahrungsfristen. Aktivitäts- und Löschprotokoll, Meldungen an die Kinderschutzbeauftragten, Export für Auskunftsersuchen, **Entscheidungen der Eltern** (online oder auf Papier), **Elternabend** für die ganze Schule, Seite **Zustand**, verschlüsselte Dateien und nächtliche verschlüsselte Sicherungen mit **Wiederherstellungstest**, **Barrierefreiheitsprüfung**. Zwei-Schritt-Anmeldung ist für Admins Pflicht. |
| **Schulbibliothek** | Bibliothekarinnen und Bibliothekare leihen gedruckte Bücher an einer Ausleihtheke aus und nehmen sie zurück – mit einem USB-Barcodescanner oder der Kamera. Die gescannte ISBN füllt Titel, Autor und Umschlag aus; Bücher, die in keinem Katalog stehen, werden eingetippt. Leseausweise und Barcode-Etiketten zum Drucken. Kinder sehen ihre Bücher und schreiben Meinungen, die zuerst freigegeben werden; Eltern sehen, welche Bücher jedes Kind zu Hause hat und schon gelesen hat. Import und Export der ganzen Bibliothek als CSV, Excel, MARC 21 oder MARCXML (zum Beispiel aus Reading Cloud). |

Außerdem: installierbare **PWA** (Chromebook, iPad, Android, Desktop), Anmeldung für Personal mit Google Workspace oder Microsoft 365 (auf die Domain der Schule beschränkt), Anmeldelinks per E-Mail, Barrierefreiheitsoptionen und eine öffentliche Seite **„Was Dyson-Nestbox speichert“**, die direkt aus dem Code erzeugt wird.

**Android-App:** Familien und Personal installieren die offizielle App über die Seite **📱 Android-App** jeder Installation – mit automatischen Updates über [Obtainium](https://github.com/ImranR98/Obtainium) oder als APK aus den [Codeberg-Versionen](https://codeberg.org/ndovu09/dyson-nestbox/releases?q=Android+app). Ohne Google-Dienste.

**iPhone und iPad:** Dyson-Nestbox in Safari zum Home-Bildschirm hinzufügen und Benachrichtigungen einschalten. Eine native iOS-App (sechs Sprachen) liegt in `ios/` und wird auf GitHub gebaut, ohne Mac. Android-App 1.3.0 und iPhone-App können **Fotos und Aufnahmen ohne Verbindung** machen; sie werden an die Schule gesendet, sobald das Telefon wieder online ist.

## Demo

Jede Installation enthält eine Demo (außer bei `DEMO_ENABLED=false`). Wählen Sie auf der Anmeldeseite **Lehrkraft**, **Elternteil**, **Kind** oder **Admin**. Jede Person erhält eine eigene Demo-Schule im Arbeitsspeicher: Nichts wird gespeichert, alles verschwindet nach 30 Minuten Inaktivität. Die Bilder des Demo-Kindes sind 🐔 🐮 🐶.

## Schnelle Installation (Docker, automatisches HTTPS)

```bash
git clone https://codeberg.org/ndovu09/dyson-nestbox.git
cd dyson-nestbox
cp .env.example .env        # BASE_URL und NESTBOX_DOMAIN eintragen
docker compose up -d
docker compose logs nestbox # zeigt den einmaligen Einrichtungscode
```

Öffnen Sie `https://ihre-domain/#/setup`, geben Sie den Code ein und erstellen Sie die Schule und das erste Admin-Konto. **Neuer Server?** Folgen Sie der [vollständigen Installationsanleitung](docs/install/complete-guide.md) (auf Englisch): Schritt für Schritt vom leeren Server bis zur einsatzbereiten Schule. Weitere ausführliche Anleitungen (systemd, Raspberry Pi, Synology, YunoHost, VPS in Luxemburg und Frankreich, Schulnetz ohne öffentliche Domain, Sicherungen) finden Sie unter [docs/install](docs/install/) (auf Englisch). Zum vollständigen Entfernen, nachdem die Familien die Arbeiten ihrer Kinder erhalten haben: [Deinstallation](docs/install/uninstall.md) (auf Englisch).

## Erste Schritte

1. **Zwei-Schritt-Anmeldung** für das Admin-Konto einschalten (Einstellungen).
2. **Schuleinstellungen:** letzter Schultag, Standardsprache, Link zum Datenschutzhinweis, Kontakt-E-Mail.
3. **Personen hinzufügen:** CSV, iSAMS/OneRoster oder einzeln.
4. **Lehrkräfte** drucken Klassen-QR-Code und Anmeldekarten und geben die Karten im verschlossenen Umschlag mit nach Hause.
5. [Rechtliche Vorlagen](docs/legal/) anpassen und den [Datenschutzhinweis](docs/legal/privacy-notice.de.md) veröffentlichen.

## Lebenszyklus der Daten

Am Schuljahresende (oder wenn ein Kind die Schule verlässt) wird alles aus seinem Nest in ein **Hatch-Paket** gepackt: eine ZIP-Datei, die sich offline in jedem Browser öffnet, in sechs Sprachen. Jeder Elternteil erhält einen privaten Link per E-Mail (standardmäßig 30 Tage, begrenzte Downloads, Erinnerungen 7 Tage und 1 Tag vorher). Wenn der Link abläuft, werden Konto, Arbeiten, Dateien, Ergebnisse und das Paket automatisch gelöscht.

## Stand und bekannte Einschränkungen

Die aktuelle Version (siehe [Änderungsprotokoll](CHANGELOG.md)) ist mit einer automatischen Reihe von End-to-End-Tests (`npm test`, bei jeder Änderung) und im Browser getestet. Sie läuft auf einem Testserver, wurde aber noch nicht mit echten Kindern verwendet.

- Die **Übersetzungen** müssen von Muttersprachlern geprüft werden, vor allem Luxemburgisch (auch die Zahlwörter in Number Nest), aber auch Französisch, Deutsch, Portugiesisch und Italienisch.
- **Android-App 1.3.0** und **iPhone-App** wurden noch nicht kompiliert: Die ersten Builds brauchen eventuell kleine Korrekturen.
- **Videogespräche** brauchen einen eigenen STUN/TURN-Server (`deploy/setup-turn.sh`) und wurden erst in einem Netz getestet; höchstens 4 Personen.
- **iSAMS, OneRoster, Google und Microsoft** sind mit Beispieldaten getestet, noch nicht mit echten Systemen.
- Noch kein unabhängiges Sicherheitsaudit und kein Test durch Menschen, die Bildschirmleser nutzen.

## Mitmachen

Ideen, Übersetzungen, Fehlerberichte und Code sind willkommen: siehe [CONTRIBUTING.md](CONTRIBUTING.md). Fragen, Ideen und Fehler: die [Issues auf Codeberg](https://codeberg.org/ndovu09/dyson-nestbox/issues); vorgeschlagene und angenommene Änderungen: die [Pull Requests](https://codeberg.org/ndovu09/dyson-nestbox/pulls). **Niemals Daten von Kindern in Issues oder Screenshots** — nutzen Sie die Demo. Sicherheitslücken: siehe [SECURITY.md](SECURITY.md).

## Lizenz

Copyright © 2026 die Mitwirkenden von Dyson-Nestbox. Lizenziert unter der [EUPL-1.2](LICENSE).
