<!-- translated from admin.en.md, sha256 87436ed3ee54 -->
# Dyson-Nestbox: Anleitung für Schul-Admins
<!-- subtitle: Die Schule einrichten, den Betrieb sichern und häufige Probleme lösen -->

> Konto schützen → Schuleinstellungen → Personen hinzufügen → Familien informieren → Zustand prüfen → Wöchentliche Kontrollen → Schuljahresende

## 1. Der erste Tag

1. Melden Sie sich an und wählen Sie in **Einstellungen** **Zwei-Schritt-Anmeldung einschalten**. Die Admin-Seiten verlangen das.
2. **Admin → Schuleinstellungen**: Name, „Betrieben von“, Kontakt-E-Mail, Standardsprache, Land, Link zur Datenschutzerklärung, letzter Schultag, Aufbewahrungsfristen und die Schulnetze, in denen Klassen-QR-Codes funktionieren.
3. **Admin → Funktionen**: Schalten Sie aus, was Ihre Schule nicht nutzt. Es wird nichts gelöscht.
4. **Admin → Personal**: Fügen Sie das Personal mit seiner Rolle hinzu. Kreuzen Sie **Kinderschutzbeauftragte(r)** und **Bibliothekar/in** bei den richtigen Personen an. Wählen Sie die Rolle **IT-Administrator** für die Person, die Dyson-Nestbox betreut: Sie sieht nur Zustand und Serverstatus, und nur sie erhält Problemmeldungen und Serverwarnungen.
5. Fügen Sie **Kinder** und **Eltern** einzeln hinzu oder mit **Import und iSAMS** (CSV, iSAMS, OneRoster). Sie sehen immer zuerst eine Vorschau.
6. Wenn das Personal Microsoft- oder Google-Konten der Schule hat: **Admin → Schuleinstellungen → Wie sich das Personal anmeldet → Personal muss das Konto der Schule verwenden**. Eltern behalten E-Mail und Passwort, Kinder ihre Bilder oder PIN.

## 2. Bevor die Kinder anfangen

1. Drucken Sie den **Elternbrief** in den Sprachen der Familien. Die Eltern beantworten die **Entscheidungen der Eltern** in der App oder auf dem Papierformular.
2. **Admin → Schuleinstellungen → E-Mail**: Schicken Sie sich eine Test-E-Mail.
3. **Admin → Zustand**: Alles sollte grün sein, und **Jetzt einen Wiederherstellungstest starten** sollte zeigen, dass es funktioniert.
4. Füllen Sie das Verarbeitungsverzeichnis und die DSFA aus (Vorlagen in der Dokumentation). Wenn jemand anderes den Server betreibt, schließen Sie mit ihm einen Vertrag nach Art. 28.

## 3. Jede Woche

- **Admin → Zustand**: E-Mail, Sicherungen, Speicherplatz, Updates, Lesebücher und Problemmeldungen.
- Achten Sie darauf, dass der Sicherungsordner an einen anderen Ort kopiert wird.
- Lesen Sie die **Problemmeldungen**, und das **Aktivitätsprotokoll**, wenn etwas seltsam aussieht.

## 4. Updates

**Admin → Updates** zeigt Ihnen eine neue Version: Installieren Sie sie dort oder auf dem Server mit `deploy/update.sh vX.Y.Z`. Es werden nur Versionen installiert, die mit dem Schlüssel des Projekts signiert sind. Die Dokumentation und diese Anleitungen auf Ihrem Server passen immer zur installierten Version.

## 5. Während des Jahres

- Neue Kinder, Abgänge (**Abgang: Hatch-Paket senden**) und Änderungen beim Personal.
- Eine Familie möchte ihre Daten: Öffnen Sie das Kind und wählen Sie **Eine Kopie herunterladen (Auskunftsersuchen)**.
- Jemanden sofort aussperren, ohne etwas zu löschen (1.35.3): die Person öffnen und **Dieses Konto pausieren** wählen. Wenn ein Inhalt gegen das Gesetz verstoßen kann: Polizei rufen, Konto pausieren, nichts löschen.
- Lesebücher: Einmal unter **Bücher → Startliste** **Startbücher herunterladen** wählen.

**Neues Schuljahr (1.24.0):** **Admin → Klassen → Klassen ins neue Schuljahr versetzen** versetzt alle Klassen in einem Schritt, mit neuen Lehrkräften; Kinder, die wiederholen oder gehen, lassen sich einzeln wählen, und zuerst kommt eine Zusammenfassung. Drucken Sie danach die neuen QR-Karten der Klassen. **Vertretungen** gibt eine Klasse bis zu einem Datum einer Vertretung.

**Räume und Ausstattung (1.26.0):** Unter **Räume → Verwalten** wählen Admins die Raumverwaltung, die Räume und Ausstattung anlegt (Foto, Beschreibung oder nur ein Name), Stunden und Schließtage festlegt und Anfragen freigibt. **Räume → Nutzung** zeigt die vollsten Räume, Tage und Stunden und wie oft Personal abgewiesen wurde. Buchungen werden ein Jahr nach dem Tag gelöscht.

**1.27.0:** Unter **Fortbildungen → Verwalten → Verantwortliche** wählen Admins die Verantwortlichen für Fortbildungen und Förderpläne. Unter **Räume → Verwalten** wählen Sie die Hausmeister. Die Worte der Schule für Lob legen Sie im Tab Lob einer Klasse fest. Bevor Sie Förderpläne nutzen, nehmen Sie sie in die Datenschutzhinweise und das Verarbeitungsverzeichnis auf und prüfen die Rechtsgrundlage mit Ihrer bzw. Ihrem DSB.

**Serverstatus und Live-Stunden (1.29.0):** **Admin → Serverstatus** zeigt Prozessor, Arbeitsspeicher, Speicherplatz, Netzwerk und wie schnell Dyson-Nestbox antwortet, für die letzte Stunde oder die letzten 24 Stunden – behalten Sie ihn bei Elternabenden und Live-Stunden im Blick. Admins bekommen eine E-Mail, wenn die Festplatte fast voll ist oder der Server überlastet bleibt. Live-Stunden nutzen denselben STUN/TURN-Server wie Videogespräche; schalten Sie sie unter **Admin → Funktionen** aus, wenn die Schule sie nicht möchte. Nehmen Sie sie vor der ersten Stunde in die Datenschutzhinweise und das Verarbeitungsverzeichnis auf.

## 6. Schuljahresende

**Admin → Daten und Schuljahresende**: Am gewählten Datum werden die Hatch-Pakete erstellt, und jede Familie bekommt einen privaten Link per E-Mail. Wenn der Link abläuft, werden die Daten gelöscht. Stellen Sie danach das Datum fürs nächste Jahr ein und passen Sie die Klassen an.

## Wenn etwas nicht klappt

| Wenn … | Versuchen Sie das |
|---|---|
| E-Mails kommen nicht an | **Schuleinstellungen → E-Mail**: Schicken Sie eine Test-E-Mail und lesen Sie den angezeigten Grund. Prüfen Sie die SMTP-Einstellungen und die SPF- und DKIM-Einträge der Domain. |
| Ein Admin hat das Telefon mit seiner Zwei-Schritt-Anmeldung verloren | Ein anderer Admin wählt unter Personal **Zwei-Schritt-Anmeldung zurücksetzen**, oder der Serverbetreiber führt `server/cli.js reset-admin-2fa name@schule.lu` aus. |
| Jemand hat sein Passwort vergessen | Er nutzt **Passwort vergessen?** auf der Anmeldeseite, oder Sie wählen **Link zum Zurücksetzen senden** unter Personal oder Eltern. Ein Elternteil ohne E-Mail-Adresse: **Anmeldebrief** unter Eltern (1.39.0). |
| Eine Lehrkraft sieht eine Klasse nicht | **Admin → Personal**: Geben Sie ihr die Klasse oder kreuzen Sie **Sieht alle Klassen** an. |
| Ein Elternteil sieht kein Kind | **Admin → Eltern**: Verknüpfen Sie den Elternteil mit dem Kind und prüfen Sie, ob er das Sorgerecht hat. |
| Ein Update wird abgelehnt | Die Version ist nicht signiert, oder der Schlüssel fehlt auf dem Server. Lesen Sie die Meldung von `update.sh`; die Anleitung zu Updates erklärt, was zu tun ist. |
| Die Festplatte ist fast voll | **Admin → Zustand** zeigt den freien Platz. Bewahren Sie Daten kürzer auf, löschen Sie alte Videos oder geben Sie dem Server eine größere Festplatte. |
| Der Wiederherstellungstest schlägt fehl | Handeln Sie sofort: Lesen Sie den Grund unter **Admin → Zustand** und prüfen Sie die Sicherungseinstellungen mit dem Serverbetreiber. |
| Videoanrufe verbinden sich nicht zwischen Netzen | Prüfen Sie die TURN-Einstellungen und öffnen Sie UDP und TCP 3478 sowie UDP 49160–49200 (TCP 5349 für TURN über TLS) in jeder Firewall. |
| Getrennte Eltern: einer soll die Gespräche des anderen nicht sehen, oder nur einer bezahlt | **Admin → Kinder → das Kind → Eltern**: **getrennt – Gespräche getrennt halten** ankreuzen und wer **die Rechnungen der Schule erhält**. |
| Eine Funktion fehlt bei allen | **Admin → Funktionen**: Sie ist vielleicht ausgeschaltet. |
| Die Website öffnet sich nicht | Auf dem Server: `systemctl status nestbox` und `systemctl status caddy`. `journalctl -u nestbox -n 50` zeigt die letzten Fehler. |
| Der Server ist bei Elternabenden oder Live-Stunden langsam | **Admin → Serverstatus**: Bleiben Prozessor oder Antwortzeit hoch, wählen Sie einen größeren Server; ist das Netzwerk hoch, leitet der TURN-Server viel Video weiter – geben Sie ihm eine eigene Maschine oder mehr Bandbreite. |
