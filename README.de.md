<p align="center"><img src="web/icons/logo.svg" width="120" alt="Logo von Dyson Nestbox: eine Henne auf ihrem Nest"></p>

<h1 align="center">Dyson Nestbox</h1>

<p align="center"><b>Ein sicheres, privates Nest für das Lernen der Kinder.</b><br>
Aufgaben, Portfolios, Quiz, sichere Videos und Elternkommunikation — selbst gehostet, kostenlos und quelloffen.</p>

<p align="center">
<a href="README.md">English</a> · <a href="README.fr.md">Français</a> · <a href="README.de.md">Deutsch</a> · <a href="README.lb.md">Lëtzebuergesch</a>
</p>

---

Dyson Nestbox ist eine kostenlose Alternative zu kommerziellen Klassen-Portfolio-Apps, entwickelt für Grundschulen in Luxemburg und der übrigen EU. Eine Schule kann sie auf dem eigenen Server, einem Raspberry Pi oder einem kleinen in der EU gehosteten VPS betreiben. Die Daten der Kinder bleiben bei der Schule.

- **Keine externen Bibliotheken.** Reines Node.js 22 und Browser-JavaScript: nichts zu `npm install`en, keine Lieferkette zu prüfen.
- **Kein Tracking.** Keine Werbung, keine Statistiken, keine Schriften, Skripte oder CDNs von Dritten. Ein einziges Cookie für die Anmeldung.
- **Datensparsamkeit.** Kein Geburtsdatum, keine Adresse, keine Telefonnummer, kein Geschlecht, keine Staatsangehörigkeit, keine Profilfotos. Jeder Eintrag hat ein Löschdatum.
- **Vier Sprachen** überall: English, Français, Deutsch, Lëtzebuergesch — auch in E-Mails und im Download zum Schuljahresende.
- **Lizenz:** [EUPL-1.2](LICENSE), die Open-Source-Lizenz der Europäischen Union.

## Funktionen

| Für | |
|---|---|
| **Kinder** | Anmeldung durch Scannen des Klassen-QR-Codes, Tippen auf den eigenen Namen und drei Bilder (oder eine 4-stellige PIN). Arbeiten als Foto, Zeichnung, Sprachaufnahme, Video, Text oder Datei hinzufügen. Aufgaben mit gesprochener Anleitung und „Lies es mir vor“. Quiz. Von der Lehrkraft ausgewählte Videos, die am Ende stoppen — ohne Vorschläge oder Autoplay. Offline gespeicherte Arbeiten werden gesendet, sobald wieder Verbindung besteht. |
| **Lehrkräfte** | Aufgaben mit Anleitung in bis zu vier Sprachen, Sprachnotiz, Bild und erlaubtem Link. Arbeiten freigeben, bevor Familien sie sehen; Rückmeldung als Text, Sprachnotiz oder Sticker; zur Verbesserung zurückgeben. Quiz (eine oder mehrere richtige Antworten, wahr/falsch, Texteingabe, Reihenfolge, Paare, gesprochene Antwort) mit Auswertung auf dem Server. Klassen-QR-Poster und Anmeldekarten drucken. Nachrichten an Eltern und Klassenneuigkeiten. |
| **Eltern** | Sehen nur die freigegebenen Arbeiten des eigenen Kindes. Können Lernen von zu Hause hinzufügen und den Lehrkräften ihres Kindes schreiben. Erhalten E-Mails in ihrer Sprache — sofort, täglich oder wöchentlich —, die nie Arbeiten enthalten, nur einen Link. Laden das **Hatch-Paket** zum Schuljahresende herunter. |
| **Schulverwaltung** | Personal (Klassenlehrkraft, Fachlehrkraft, Betreuungspersonal, Admin) mit Zugriff auf bestimmte oder alle Klassen, Kinder und Eltern anlegen. Import per CSV, **iSAMS** oder **OneRoster**. Schuljahresende, Download-Frist, Ruhezeiten, Freigaberegeln, Aufbewahrungsfristen. Aktivitäts- und Löschprotokoll, Meldungen an die Kinderschutzbeauftragten, Export für Auskunftsersuchen, verschlüsselte Sicherungen. Zwei-Schritt-Anmeldung ist für Admins Pflicht. |

Außerdem: installierbare **PWA** (Chromebook, iPad, Android, Desktop), Anmeldung für Personal mit Google Workspace oder Microsoft 365 (auf die Domain der Schule beschränkt), Anmeldelinks per E-Mail, Barrierefreiheitsoptionen und eine öffentliche Seite **„Was Dyson Nestbox speichert“**, die direkt aus dem Code erzeugt wird.

**Android-App:** Familien und Personal installieren die offizielle App über die Seite **📱 Android-App** jeder Installation – mit automatischen Updates über [Obtainium](https://github.com/ImranR98/Obtainium) oder als APK aus den [Codeberg-Versionen](https://codeberg.org/ndovu09/dyson-nestbox/releases?q=Android+app). Ohne Google-Dienste.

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

Öffnen Sie `https://ihre-domain/#/setup`, geben Sie den Code ein und erstellen Sie die Schule und das erste Admin-Konto. Ausführliche Anleitungen (systemd, Raspberry Pi, Synology, YunoHost, VPS in Luxemburg und Frankreich, Schulnetz ohne öffentliche Domain, Sicherungen) finden Sie unter [docs/install](docs/install/) (auf Englisch).

## Erste Schritte

1. **Zwei-Schritt-Anmeldung** für das Admin-Konto einschalten (Einstellungen).
2. **Schuleinstellungen:** letzter Schultag, Standardsprache, Link zum Datenschutzhinweis, Kontakt-E-Mail.
3. **Personen hinzufügen:** CSV, iSAMS/OneRoster oder einzeln.
4. **Lehrkräfte** drucken Klassen-QR-Code und Anmeldekarten und geben die Karten im verschlossenen Umschlag mit nach Hause.
5. [Rechtliche Vorlagen](docs/legal/) anpassen und den [Datenschutzhinweis](docs/legal/privacy-notice.de.md) veröffentlichen.

## Lebenszyklus der Daten

Am Schuljahresende (oder wenn ein Kind die Schule verlässt) wird alles aus seinem Nest in ein **Hatch-Paket** gepackt: eine ZIP-Datei, die sich offline in jedem Browser öffnet, in vier Sprachen. Jeder Elternteil erhält einen privaten Link per E-Mail (standardmäßig 30 Tage, begrenzte Downloads, Erinnerungen 7 Tage und 1 Tag vorher). Wenn der Link abläuft, werden Konto, Arbeiten, Dateien, Ergebnisse und das Paket automatisch gelöscht.

## Stand und bekannte Einschränkungen (Version 0.1.0)

- Die Texte auf **Luxemburgisch, Französisch und Deutsch** müssen von Muttersprachlern geprüft werden, vor allem Luxemburgisch.
- **iSAMS, OneRoster, Google und Microsoft** sind mit Beispieldaten getestet, noch nicht mit echten Systemen.
- Dateien werden von der App nicht verschlüsselt gespeichert: Nutzen Sie **Festplattenverschlüsselung** auf dem Server.
- Die eingebauten Sicherungen umfassen die Datenbank; sichern Sie auch den Ordner `files`.
- Noch kein unabhängiges Sicherheitsaudit.

## Mitmachen

Ideen, Übersetzungen, Fehlerberichte und Code sind willkommen: siehe [CONTRIBUTING.md](CONTRIBUTING.md). **Niemals Daten von Kindern in Issues oder Screenshots** — nutzen Sie die Demo. Sicherheitslücken: siehe [SECURITY.md](SECURITY.md).

## Lizenz

Copyright © 2026 die Mitwirkenden von Dyson Nestbox. Lizenziert unter der [EUPL-1.2](LICENSE).
