# Dyson-Nestbox – DSGVO-Konformität

[English](compliance.md) · [Français](compliance.fr.md) · [Deutsch](compliance.de.md) · [Lëtzebuergesch](compliance.lb.md)

*Dyson-Nestbox 1.30.0 · Dezember 2026*

## Zusammenfassung

> **Eine Schule außerhalb der Europäischen Union** (1.38.0): Diese Seite behandelt die DSGVO. Wählen Sie Ihr Land unter **Verwaltung → Schuleinstellungen → Land** und lesen Sie [das Land Ihrer Schule](countries.md#deutsch) mit einer Checkliste für Gambia.

Dyson-Nestbox ist so gebaut, dass eine Schule die Datenschutz-Grundverordnung (DSGVO) und das luxemburgische Recht einhalten kann – aber die Software allein macht eine Schule nicht konform. Die Schule ist die Verantwortliche: Sie entscheidet, welche Funktionen sie nutzt, wozu und wie lange, und sie muss ihre eigenen Unterlagen erstellen und veröffentlichen.

Dieses Dokument erklärt Artikel für Artikel, wie Dyson-Nestbox jede Pflicht unterstützt, und listet genau auf, was jede Schule und jeder Betreiber tun muss. Es richtet sich an Schulleitungen, Datenschutzbeauftragte (DSB), Schul-Admins und an die Person, die den Server betreibt.

- **Was die Software für Sie tut:** Sie erhebt wenig, trennt die Daten jeder Schule, verschlüsselt Dateien, Sicherungen und sensible Angaben, fragt Familien um Einwilligung, wo sie nötig ist, löscht Daten selbstständig rechtzeitig, protokolliert Zugriffe und lässt externe Dienste freiwillig.
- **Was die Schule noch tun muss:** die Rechtsgrundlage wählen, das Verarbeitungsverzeichnis und die Datenschutz-Folgenabschätzung (DSFA) erstellen, den Datenschutzhinweis veröffentlichen, mit ihrem Betreiber einen Auftragsverarbeitungsvertrag schließen, Anfragen beantworten und Datenpannen melden.
- **Keine Rechtsberatung.** Dieses Dokument beschreibt die Software. Die/der DSB der Schule sollte die Rechtsgrundlage bestätigen und DSFA und Datenschutzhinweis freigeben, bevor echte Kinder Dyson-Nestbox nutzen.

## Wer verantwortlich ist

Jede Schule ist Verantwortliche für ihre eigenen Daten; wer ihren Server betreibt, ist Auftragsverarbeiter; die Software liefert die Werkzeuge.

| Beteiligte | Rolle nach DSGVO | Zuständig für |
| --- | --- | --- |
| Die Schule (oder ihr Träger) | Verantwortliche (Art. 4 Nr. 7, 24) | Funktionen und Rechtsgrundlage wählen; Datenschutzhinweis, Verarbeitungsverzeichnis, DSFA und Löschplan; Anfragen beantworten; Datenpannen melden; Personal schulen; eine/n DSB benennen |
| Wer den Server betreibt (die Schule selbst, ein IT-Dienstleister oder eine Person, die für die Schule hostet) | Auftragsverarbeiter (Art. 28), außer es ist die Schule selbst | Den Server sicher betreiben, mit unterschriebenem Auftragsverarbeitungsvertrag; nur auf Weisung der Schule handeln; bei Anfragen und Datenpannen helfen; die Daten am Ende löschen |
| Hosting-Firma, E-Mail-Anbieter | Unterauftragsverarbeiter | Im Auftragsverarbeitungsvertrag genannt und von der Schule genehmigt |
| Dyson-Nestbox (die Open-Source-Software) | Kein Auftragsverarbeiter, wenn die Schule ihren eigenen Server betreibt | Datenschutz durch Technikgestaltung: was erhoben, geschützt und gelöscht wird; Sicherheitsversionen; Vorlagen für die Unterlagen |
| Freiwillige externe Dienste (Push-Dienste, Anmeldung mit Google/Microsoft, YouTube-/Vimeo-Player, lod.lu) | Eigenständige Verantwortliche | Nur genutzt, wenn die Schule sie einschaltet; im Datenschutzhinweis genannt |

Ein Server kann mehrere Schulen enthalten. Jede bleibt eine eigene Verantwortliche: Jede Abfrage ist auf die Schule der anfragenden Person beschränkt, und jede Schule hat ihre eigenen Einstellungen, ihr Impressum und ihre Erklärung zur Barrierefreiheit.

## Die Grundsätze (Art. 5)

Die Software ist um die sechs Grundsätze der DSGVO gebaut; die Schule wendet sie durch ihre Entscheidungen an.

| Grundsatz | Wie Dyson-Nestbox ihn erfüllt | Die Schule |
| --- | --- | --- |
| Rechtmäßigkeit, Treu und Glauben, Transparenz (5 Abs. 1 lit. a) | Einwilligungsfragen, wo die Einwilligung die richtige Grundlage ist; eine aktuelle Seite, *Was Dyson-Nestbox speichert*, nennt jede Datenart, wozu und wie lange; ein Elternbrief in sechs Sprachen | Wählt und nennt die Rechtsgrundlage; veröffentlicht den Datenschutzhinweis |
| Zweckbindung (lit. b) | Jede Funktion hat einen genannten Zweck; nichts dient Werbung, Statistik oder Profiling | Nutzt die Funktionen nur für Unterricht, Kommunikation und Schulorganisation |
| Datenminimierung (lit. c) | Keine Geburtsdaten, Wohnadressen, Telefonnummern, Geschlecht, Staatsangehörigkeit, Profilfotos, Standorte, Gerätekennungen oder Statistiken; Kinder erscheinen mit Vornamen und Initiale; Standortangaben in Fotos werden entfernt; E-Mails enthalten keine Arbeiten von Kindern | Schaltet ungenutzte Funktionen aus (**Verwaltung → Funktionen**); trägt solche Daten nicht in Freitext ein |
| Richtigkeit (lit. d) | Namen und Verknüpfungen vom Personal änderbar; Import aus iSAMS, OneRoster oder CSV hält Klassen und Familien aktuell | Hält ihre Angaben aktuell |
| Speicherbegrenzung (lit. e) | Automatisches Löschen: Arbeiten der Kinder nach der Download-Frist zum Schuljahresende; Nachrichten nach der gewählten Anzahl Tage; Aktivitätsprotokoll nach 12 Monaten; Sicherungen nach 30 Tagen; Lob, Gesprächsnotizen, Raumbuchungen nach einem Jahr; und mehr (siehe Löschplan) | Stellt die Fristen in den Schuleinstellungen ein; beschließt den Löschplan |
| Integrität und Vertraulichkeit (lit. f) | Verschlüsselung, Zwei-Schritt-Anmeldung, Rechteprüfung bei jeder Anfrage, Aktivitätsprotokoll – siehe *Datenschutz durch Technik und Sicherheit* | Arbeitet die Server-Checkliste ab; schult das Personal |
| Rechenschaftspflicht (Abs. 2) | Aktivitätsprotokoll, datierte Einwilligungen, Löschprotokoll, Vorlagen für jedes Pflichtdokument | Erstellt und verwahrt die Unterlagen; kann sie der CNPD vorlegen |

## Rechtsgrundlage, Einwilligung und besondere Kategorien (Art. 6–9)

Die meisten Verarbeitungen beruhen auf dem Auftrag oder dem Vertrag der Schule; um Einwilligung wird nur gebeten, wo Familien eine echte Wahl haben.

- **Öffentliche Aufgabe (Art. 6 Abs. 1 lit. e)** – öffentliche Schulen, für Unterricht und schulische Kommunikation nach den luxemburgischen Schulgesetzen.
- **Vertrag und berechtigtes Interesse (Art. 6 Abs. 1 lit. b, f)** – Privat- und internationale Schulen, nach dem Aufnahmevertrag.
- **Einwilligung (Art. 6 Abs. 1 lit. a, 7)** – für Fotos und Videos, auf denen ein Kind zu sehen ist, Sprachaufnahmen, das Zeigen von Fotos eines Kindes an andere Familien, das Jahrbuch der Schule und (falls die Schule fragt) die Nutzung von Dyson-Nestbox überhaupt. Eltern beantworten jede Frage einzeln unter **Entscheidungen für {Kind}** oder auf einem Papierformular. Keine Antwort gilt als Nein. Jede Antwort wird mit Datum, Person und dem angezeigten Text gespeichert. Der Widerruf braucht zwei Klicks; schon geteilte Arbeiten werden wieder verborgen, bis eine Lehrkraft sie prüft.
- **Einwilligung des Kindes selbst (Art. 8)** – nicht verwendet: Die Eltern antworten. Luxemburg hat das Alter von 16 Jahren für Dienste der Informationsgesellschaft beibehalten.
- **Besondere Kategorien (Art. 9)** – Förderpläne können sonderpädagogischen Förderbedarf, eine Behinderung oder Gesundheitsdaten zeigen, Kinderschutzmeldungen ebenfalls. Beide sind verschlüsselt, nur für das Personal zugänglich, das sie braucht, und jedes Öffnen wird protokolliert. Die/der DSB der Schule wählt die Grundlage nach Art. 9 (zum Beispiel Art. 9 Abs. 2 lit. g mit den Schul- und Inklusionsgesetzen oder die ausdrückliche Einwilligung der Eltern, Art. 9 Abs. 2 lit. a).
  - *Beispiel für eine Schule in Luxemburg (1.34.1), vom Datenschutzbeauftragten der Schule zu bestätigen:* Art. 9 Abs. 2 Buchst. g DSGVO (erhebliches öffentliches Interesse), auf Grundlage des geänderten Gesetzes vom 6. Februar 2009 über die Organisation der Grundschule (*enseignement fondamental*) und des Gesetzes vom 20. Juli 2018 zur Schaffung der Kompetenzzentren für spezialisierte Psychopädagogik zugunsten der schulischen Inklusion, die den Schulen die Förderung von Kindern mit besonderem Förderbedarf übertragen; mit den oben genannten Garantien (Verschlüsselung, begrenzter und protokollierter Zugriff, Löschung mit dem Kind). Geht ein Plan über diese Aufgabe hinaus, holen Sie stattdessen die ausdrückliche Einwilligung der Eltern ein (Art. 9 Abs. 2 Buchst. a).
- **Gemeinsame elterliche Sorge (luxemburgisches Zivilgesetzbuch, Art. 372-1)** – antworten die Eltern unterschiedlich, gilt Nein; das Zeigen von Fotos an andere Familien und das Jahrbuch brauchen jeden sorgeberechtigten Elternteil.

## Transparenz und Rechte der betroffenen Personen (Art. 12–22)

Jedes Recht lässt sich mit den Werkzeugen in Dyson-Nestbox ausüben; die Schule antwortet innerhalb eines Monats (Art. 12 Abs. 3).

| Recht | So funktioniert es in Dyson-Nestbox |
| --- | --- |
| Information (Art. 12–14) | Vorlagen für den Datenschutzhinweis auf Englisch, Französisch, Deutsch, Luxemburgisch und Portugiesisch; die Seite *Was Dyson-Nestbox speichert* unten auf jeder Seite; ein Elternbrief in sechs Sprachen (**Verwaltung → Elternbrief**); für Kinder **🔒 Meine Privatsphäre** in kurzen Sätzen, die vorgelesen werden können |
| Auskunft (Art. 15) | Familien sehen jederzeit alle freigegebenen Arbeiten, Rückmeldungen und Angaben zu ihrem Kind; Admins laden einen vollständigen Export eines Kindes herunter (**Verwaltung → Daten und Schuljahresende**); Förderpläne und Gesprächszusammenfassungen werden mit der Familie geteilt, wenn die Schule es entscheidet |
| Berichtigung (Art. 16) | Personal und Admins korrigieren Namen, Klassen und Verknüpfungen; jede Person ändert ihren eigenen Namen, ihre Sprache und Einstellungen |
| Löschung (Art. 17) | Admins löschen ein Kind oder ein Konto mit allen Arbeiten und Dateien; das Löschprotokoll behält nur Zahlen; verschlüsselte Sicherungen laufen nach 30 Tagen ab, gelöschte Daten verschwinden also auch dort |
| Einschränkung (Art. 18) | Die Entscheidung einer Familie verbirgt Fotos und Aufnahmen eines Kindes sofort vor anderen; ein Admin kann ein Kind als „verlässt die Schule“ markieren – dann endet seine Anmeldung, und die Download-Frist der Familie vor dem Löschen beginnt |
| Datenübertragbarkeit (Art. 20) | Das **Hatch-Paket**: ein Zip mit dem ganzen Nest eines Kindes in offenen Formaten, zum Schuljahresende oder beim Weggang an die Familie gesendet |
| Widerspruch (Art. 21) | Von der Schule bearbeitet; Einwilligungsfragen und Funktionsschalter erlauben, eine Verarbeitung für ein Kind oder für alle zu beenden |
| Widerruf der Einwilligung (Art. 7 Abs. 3) | Unter **Entscheidungen für {Kind}**, so einfach wie die Erteilung |
| Automatisierte Entscheidungen (Art. 22) | Keine: Dyson-Nestbox bewertet, reiht oder profiliert Kinder nicht automatisch und hat keine Ranglisten |
| Beschwerde (Art. 77) | Datenschutzhinweis und Datenschutzseite nennen die CNPD (cnpd.public.lu) |

## Datenschutz durch Technik und Sicherheit (Art. 25, 32)

Die sichere Wahl ist überall voreingestellt, und die folgenden Sicherheitsmaßnahmen sind eingebaut, nicht freiwillig.

### Voreinstellungen (Art. 25)

- Lehrkräfte geben Arbeiten frei, bevor Familien sie sehen; andere Familien sehen Fotos eines Kindes nur mit Zustimmung jedes Elternteils.
- Kinder können sich keine Nachrichten schicken; sie werden gewarnt, wenn sie etwas eintippen, das wie eine Telefonnummer, E-Mail oder Adresse aussieht.
- Freiwillige Funktionen (Videogespräche, YouTube-/Vimeo-Links, Push-Benachrichtigungen, externe Anmeldung, Übersetzung und andere) kann die Schule einzeln ausschalten.
- YouTube und Vimeo laden erst, wenn ein Kind auf Abspielen drückt, über den datenschutzfreundlichen Player von YouTube, nachdem eine Lehrkraft den Ausschnitt angesehen und bestätigt hat.
- Keine Werbung, keine Statistik, kein Tracking, keine externen Schriften oder Skripte; nur zwei notwendige Cookies.

### Sicherheit (Art. 32)

| Bereich | Maßnahme |
| --- | --- |
| Anmeldung | Passwörter mit scrypt gehasht; Bilder und PINs der Kinder gehasht, mit Begrenzung und Sperre; dieselbe Antwort bei unbekanntem Konto, falschem Passwort oder gesperrtem Konto |
| Zwei-Schritt-Anmeldung | Auf jeder Seite Pflicht für Admins, Kinderschutzbeauftragte, Verantwortliche für Förderpläne und Personal, das alle Klassen sieht – und für das gesamte Personal, wenn die Schule es wählt; jeder Code gilt nur einmal; Änderungen brauchen das Passwort und einen aktuellen Code |
| Sitzungen | Zufällige Schlüssel, nur gehasht gespeichert, in HttpOnly-Cookies; Admin-Sitzungen enden nach 2 Stunden ohne Nutzung; eine Passwortänderung meldet alle anderen Sitzungen ab |
| IT-Administratoren (1.30.0) | Ein Konto als *IT-Administrator* sieht nur Zustand, Serverstatus und Problemmeldungen – keine Klassen, Schüler, Familien oder Nachrichten – und braucht die Zwei-Schritt-Anmeldung. Problemmeldungen und Serverwarnungen gehen nur an das IT-Team, also an weniger Personen (Art. 5(1)(c), 25(2)) |
| Schulkonten für das Personal (1.30.0) | Die Schule kann vorschreiben, dass sich das Personal nur mit dem Microsoft- oder Google-Konto der Schule anmeldet: Wer die Schule verlässt, verliert mit dem Schulkonto auch den Zugang. Eltern behalten E-Mail und Passwort, Schüler ihre Bilder oder PIN |
| Rechte | Bei jeder Anfrage auf dem Server geprüft: Personal sieht seine Klassen, Eltern ihre Kinder, Kinder ihr eigenes Nest |
| Verschlüsselung gespeicherter Daten | Jede hochgeladene Datei, jede Sicherung, Förderpläne, Kinderschutzmeldungen und Gesprächsnotizen: AES-256-GCM |
| Verschlüsselung bei der Übertragung | HTTPS mit HSTS; Videogespräche von Gerät zu Gerät verschlüsselt |
| Metadaten | Standort und andere Metadaten aus JPEG-, PNG- und WebP-Fotos entfernt, und alles, was ein Handy hinter dem Bild anhängt (etwa das Video eines „Bewegungsfotos“), abgeschnitten; ein Foto, das sich nicht sauber lesen lässt, wird abgelehnt statt gespeichert; Videos und Aufnahmen ohne Metadaten neu kodiert und gelöscht, wenn das misslingt |
| Prüfungen | Automatische Tests bei jeder Änderung, darunter Fuzz-Tests, die die Entfernung von Foto-Metadaten, Importe und Verschlüsselung mit zufälligen und beschädigten Dateien prüfen; Scans von Code, Geheimnissen und Container auf dem GitHub-Spiegel |
| Live-Stunden | Bild und Ton gehen verschlüsselt (WebRTC) zwischen den Browsern, nie über den Server oder auf ihn; jedes Kind verbindet sich nur mit der Lehrkraft, sodass die Kinder nur sehen, wen die Lehrkraft präsentieren lässt, nie einander; Mikrofone aus, bis die Lehrkraft es erlaubt; die Kamera wählt das Kind jedes Mal selbst; nichts wird aufgezeichnet; die Anwesenheitsliste wird 90 Tage aufbewahrt; ein optionales Relais verbirgt die IP-Adressen der Kinder |
| Verfügbarkeit | **Admin → Serverstatus** zeigt Prozessor, Arbeitsspeicher, Festplatte, Netzwerk und Antwortzeit (nur Zahlen, keine personenbezogenen Daten) und schickt den Admins eine E-Mail, bevor die Festplatte voll ist oder wenn der Server überlastet bleibt (Art. 32 Abs. 1 lit. b) |
| Web-Schutz | Strenge Content-Security-Policy, keine Einbettung in fremde Seiten, kein Referrer, Schutz vor seitenübergreifenden Anfragen |
| Nachvollziehbarkeit | Aktivitätsprotokoll für ein Jahr: Anmeldungen mit externen Konten, geänderte Einstellungen, jedes Öffnen eines Förderplans oder der Meldungsliste, Lesen von Nachrichten durch Admins |
| Belastbarkeit | Nächtliche verschlüsselte Sicherungen von Datenbank und Dateien, ein Wiederherstellungstest unter **Verwaltung → Zustand**, signierte Versionen, die vor jedem Update geprüft werden |

## Auftragsverarbeiter, externe Dienste und Übermittlungen (Art. 28, 44–49)

Personenbezogene Daten verlassen den Server der Schule nur zu ihrem Betreiber und ihrem E-Mail-Anbieter; jede andere externe Verbindung ist freiwillig, offengelegt oder enthält keine personenbezogenen Daten.

| Dienst | Wann | Was er erhält | Wo | Grundlage |
| --- | --- | --- | --- | --- |
| Hosting (zum Beispiel Scaleway) | Immer, wenn die Schule nicht selbst hostet | Alles auf dem Server, Dateien verschlüsselt | EU | Auftragsverarbeitungsvertrag (Art. 28) |
| E-Mail-Anbieter (SMTP) | Hinweise, Anmeldelinks, Einladungen | Name, E-Mail-Adresse, ein kurzer Hinweis und ein Link – nie Arbeiten von Kindern | Einen EU-Anbieter wählen | Auftragsverarbeitungsvertrag |
| Push-Dienste (Apple, Google, Mozilla, Microsoft) | Nur wenn eine Person Benachrichtigungen einschaltet | Ein leeres Signal und eine Geräteadresse | USA/EU | EU-US-Datenschutzrahmen (Art. 45) |
| Anmeldung des Personals mit Google oder Microsoft | Nur wenn die Schule sie einschaltet | Eine Anmeldung des Personals, keine Daten von Kindern | USA/EU | EU-US-Datenschutzrahmen |
| YouTube- und Vimeo-Player | Nur wenn ein Kind ein geprüftes Video abspielt | Die IP-Adresse des Geräts | USA | EU-US-Datenschutzrahmen |
| lod.lu | Wenn die Luxemburgisch-App eine Aufnahme abspielt | Die IP-Adresse des Geräts | Luxemburg | – |
| Buchkataloge (Open Library, BnF, DNB, Google Books) | Wenn eine Bibliothekarin oder ein Bibliothekar eine ISBN sucht | Nur die ISBN, vom Server | EU/USA | Keine personenbezogenen Daten |
| GitHub (Dateien des African Storybook, 1.43.0) | Wenn eine Lehrkraft ein Buch des African Storybook hinzufügt | Nur die Anfrage nach den Dateien einer Geschichte, vom Server | USA | Keine personenbezogenen Daten |
| Codeberg | Update-Prüfung durch den Server | Die IP-Adresse des Servers | EU | Keine personenbezogenen Daten |

Der EU-US-Datenschutzrahmen ist gültig: Das Gericht der EU hat ihn am 3. September 2025 bestätigt (Rechtssache T-553/23), ein Rechtsmittel ist beim Gerichtshof anhängig (Rechtssache C-703/25 P). Fällt er, schaltet die Schule Push-Benachrichtigungen und YouTube-/Vimeo-Videos unter **Verwaltung → Funktionen** aus und entfernt die Anmeldung mit Google/Microsoft in den Schuleinstellungen – dann gehen keine Daten mehr in die USA.

## Verzeichnis, DSFA, Datenpannen und DSB (Art. 30, 33–35, 37)

Für jedes Dokument gibt es eine Vorlage; gültig wird sie erst, wenn die Schule sie ausgefüllt und ihre/ihr DSB sie freigegeben hat.

- **Verarbeitungsverzeichnis (Art. 30):** [record-of-processing.md](record-of-processing.md) nennt jede Datenkategorie, jeden Zweck, Empfänger, jede Speicherfrist und Sicherheitsmaßnahme, passend zur Software.
- **DSFA (Art. 35):** erforderlich, weil die Daten Kinder betreffen und besondere Kategorien enthalten können. [dpia.md](dpia.md) bewertet 41 Risiken mit Schutzmaßnahmen und Restrisiko; die Schule ergänzt ihren Kontext, die Stellungnahme der/des DSB und eine jährliche Überprüfung. Eine vorherige Konsultation der CNPD (Art. 36) ist normalerweise nicht nötig, wenn die Restrisiken gering bleiben.
- **Datenpannen (Art. 33–34):** [breach-procedure.md](breach-procedure.md) regelt die Meldung an die CNPD binnen 72 Stunden und wann Familien informiert werden. Aktivitätsprotokoll, Anmeldewarnungen und die Zustandsseite helfen herauszufinden, was geschehen ist.
- **Datenschutzbeauftragte/r (Art. 37):** Pflicht für öffentliche Stellen; für eine Privatschule empfohlen, weil sie Kinderdaten und Förderpläne verarbeitet. Die Kontaktdaten stehen im Datenschutzhinweis.
- **Löschplan (Art. 5 Abs. 1 lit. e):** [retention.md](retention.md) nennt jede Frist, die die Software anwendet, und die, die die Schule festlegt.

## Besonderheiten in Luxemburg

Sechs luxemburgische Regeln kommen zur DSGVO hinzu, und Dyson-Nestbox hat für jede eine Funktion oder Vorlage.

| Regel | Was sie verlangt | In Dyson-Nestbox |
| --- | --- | --- |
| Gesetz vom 1. August 2018 (CNPD-Gesetz) | Die CNPD überwacht; Beschwerden und Meldungen von Datenpannen gehen an sie | Genannt im Datenschutzhinweis, im Verfahren bei Datenpannen und auf der Datenschutzseite |
| Schul- und Inklusionsgesetze | Die Rechtsgrundlage für den Unterricht öffentlicher Schulen und für Förderpläne | Von der/dem DSB in den Vorlagen einzutragen |
| Zivilgesetzbuch, Art. 372-1 | Beide Eltern bei Entscheidungen, die nicht alltäglich sind | Unterschiedliche Antworten gelten als Nein; Teilen mit anderen Familien und das Jahrbuch brauchen jeden Elternteil |
| ePrivacy (Gesetz vom 30. Mai 2005) | Einwilligung für nicht notwendige Cookies und Speicherung | Nur zwei notwendige Cookies; kein Tracking |
| Gesetz vom 28. Mai 2019 über Barrierefreiheit | Öffentliche Schulen veröffentlichen eine Erklärung zur Barrierefreiheit (EN 301 549) mit Kontakt und Durchsetzungsverfahren | **Verwaltung → Schuleinstellungen → ♿ Erklärung zur Barrierefreiheit**, in sechs Sprachen |
| Geändertes Gesetz vom 14. August 2000 über den elektronischen Geschäftsverkehr (Richtlinie 2000/31/EG, Art. 5) | Angeben, wer die Website veröffentlicht und hostet | **Verwaltung → Schuleinstellungen → ⚖️ Impressum**; eine Schule nennt sich immer selbst |

Familien in Luxemburg sprechen viele Sprachen: Die Oberfläche gibt es auf Englisch, Französisch, Deutsch, Luxemburgisch, Portugiesisch und Italienisch, die Vorlage für den Datenschutzhinweis in all diesen außer Italienisch.

## Was jede Schule tun muss

Vor dem Einsatz mit echten Kindern zusammen mit der/dem DSB erledigen und jedes Schuljahr überprüfen.

### Unterlagen

- [ ] **Rechtsgrundlage** gewählt und schriftlich festgehalten (öffentliche Aufgabe oder Vertrag und berechtigtes Interesse; Grundlage nach Art. 9 für Förderpläne).
- [ ] **Datenschutzhinweis** aus [privacy-notice.de.md](privacy-notice.de.md) ausgefüllt (jede Klammer), in den Sprachen der Familien veröffentlicht und unter **Verwaltung → Schuleinstellungen → Link zum Datenschutzhinweis** verlinkt.
- [ ] **Verarbeitungsverzeichnis** ausgefüllt und aktuell gehalten.
- [ ] **DSFA** ausgefüllt, mit Stellungnahme und Unterschrift der/des DSB.
- [ ] **Auftragsverarbeitungsvertrag** mit dem Betreiber des Servers unterschrieben, mit Hosting-Firma und E-Mail-Anbieter.
- [ ] **Löschplan** beschlossen, mit den in den Schuleinstellungen gewählten Fristen.
- [ ] **Verfahren bei Datenpannen** mit Namen und Telefonnummern: wer entscheidet, wer an die CNPD meldet.
- [ ] **Nutzungsbedingungen** und für Familien ohne App das **Papierformular** für die Entscheidungen der Eltern.

### In Dyson-Nestbox

- [ ] **Zwei-Schritt-Anmeldung** für jeden Admin, jede/n Kinderschutzbeauftragte/n und jede/n Verantwortliche/n für Förderpläne eingeschaltet (**Verwaltung → Schuleinstellungen → 🔐 Zwei-Schritt-Anmeldung** zeigt, wer fehlt); **Gesamtes Personal** in Betracht ziehen.
- [ ] [Freiwillig] Konten als **IT-Administrator** für die Personen, die die Plattform betreuen (**Verwaltung → Personal**), damit Problemmeldungen und Serverwarnungen nur an sie gehen; und, wenn die Schule Microsoft 365 oder Google Workspace nutzt, **Verwaltung → Schuleinstellungen → 🏫 Wie sich das Personal anmeldet** auf das Schulkonto stellen.
- [ ] **Schuleinstellungen:** Name, *Betrieben von*, Kontakt-E-Mail für Datenschutzfragen, Löschfristen, Abmeldung der Kinder bei Inaktivität, Klassen-QR-Codes auf das Netz der Schule beschränkt.
- [ ] **Funktionen:** alles ausschalten, was die Schule nicht nutzt, vor allem Funktionen mit externen Diensten.
- [ ] **Live-Stunden** [falls genutzt]: Datenschutzhinweise und Verarbeitungsverzeichnis ergänzt; Familien informiert, dass die Kamera freiwillig ist und nichts aufgezeichnet wird; Personal gebeten, sich so zu setzen, dass nichts Privates zu sehen ist, und bei allem, was in einem Zuhause zu sehen oder zu hören ist, das Kinderschutzverfahren zu befolgen.
- [ ] **Kinderschutzbeauftragte** benannt; jede Meldung vor dem Abschließen in die Kinderschutzakte der Schule übernommen.
- [ ] **Richtlinie zu Inhalten und Kinderschutz** ([content-policy.md](content-policy.md#deutsch)) von jedem Admin und allen Kinderschutzbeauftragten gelesen: was bei illegalen Inhalten zu tun ist – Polizei rufen, Konto pausieren, nichts löschen und den Inhalt nie kopieren oder weiterleiten.
- [ ] **Impressum** geprüft und (öffentliche Schulen) **Erklärung zur Barrierefreiheit** veröffentlicht.
- [ ] **Entscheidungen der Eltern** mit der/dem DSB durchgesehen; **Elternbrief** in den Sprachen der Familien versendet.
- [ ] **Personal informiert**, wie es mit Daten umgeht: Arbeiten freigeben, bevor Familien sie sehen; keine ärztlichen Berichte in Plänen oder Formularen; kurze, sachliche Gesprächsnotizen; keine personenbezogenen Daten in Aufgabentiteln.

### Jedes Jahr

- [ ] DSFA, Datenschutzhinweis und Erklärung zur Barrierefreiheit überprüfen.
- [ ] Aktivitätsprotokoll prüfen und wer Admin-, Kinderschutz- oder Förderplanrechte hat.
- [ ] Schuljahresende durchführen: Familien erhalten ihre Hatch-Pakete, die Daten von Kindern, die die Schule verlassen, werden automatisch gelöscht.

## Was der Betreiber tun muss

Wer den Server betreibt, ist für alles rund um die Software zuständig; [hardening.md](../security/hardening.md) enthält die vollständige Checkliste.

- [ ] **Auftragsverarbeitungsvertrag** mit jeder Schule unterschrieben, bevor echte Daten hineinkommen; Unterauftragsverarbeiter aufgelistet und genehmigt.
- [ ] **Hosting in der EU** mit verschlüsselten Datenträgern für den Datenordner und die Sicherungen.
- [ ] **E-Mail-Anbieter in der EU** mit unterschriebenen Bedingungen zur Auftragsverarbeitung; SPF, DKIM und DMARC für die Absenderdomain.
- [ ] **Nur HTTPS**; Firewall nur für 80 und 443 offen; SSH nur mit Schlüssel, keine Root-Anmeldung.
- [ ] **Einstellungsdatei** `/etc/dyson-nestbox.env` nur für root lesbar (`chmod 600`); `TRUST_PROXY=true` hinter Caddy; Angaben für das Impressum ausgefüllt.
- [ ] **ffmpeg** installiert (Verwaltung → Zustand prüft es), damit Metadaten von Fotos und Videos immer entfernt werden.
- [ ] **Sicherungen** außerhalb des Servers kopiert und jedes Trimester ein **Wiederherstellungstest**.
- [ ] **Updates**: Dyson-Nestbox-Versionen innerhalb einer Woche, Sicherheitsversionen innerhalb von 48 Stunden; das Betriebssystem automatisch. Versionen sind signiert und werden vor der Installation geprüft.
- [ ] **Demo** auf Schulservern ausgeschaltet (`DEMO_ENABLED=false`).
- [ ] **Protokolle** höchstens 14 Tage aufbewahrt; IP-Adressen sind bereits gekürzt.
- [ ] **Der Schule helfen** bei Anfragen und Datenpannen und am Vertragsende alles löschen, Sicherungen eingeschlossen, innerhalb von 30 Tagen.
- [ ] **Aufbewahren, was ein Beweis sein kann,** wenn die Schule oder die Polizei es verlangt, und nur auf deren schriftliche Anfrage in die Dateien der Kinder sehen ([content-policy.md](content-policy.md#deutsch), Abschnitt 6).
- [ ] [Luxemburg] Den kostenlosen, anonymen **Light Cybercheck** des Luxembourg House of Cybersecurity (<https://cybercheck.lu/assessments/light>) einmal im Jahr für die eigene Organisation durchführen und seine Maßnahmenliste umsetzen.

## Unterlagen und wo sie zu finden sind

Alle Unterlagen liegen in den Ordnern `docs/legal/` und `docs/security/` des Quellcodes, und jeder Server zeigt sie unter **So funktioniert Dyson-Nestbox** (`/docs/`).

| Unterlage | Datei | Sprachen |
| --- | --- | --- |
| Dieses Dokument zur Konformität | [compliance.de.md](compliance.de.md) | EN, FR, DE, LB |
| Vorlage Datenschutzhinweis | [privacy-notice.de.md](privacy-notice.de.md) | EN, FR, DE, LB, PT |
| Verarbeitungsverzeichnis | [record-of-processing.md](record-of-processing.md) | EN |
| DSFA | [dpia.md](dpia.md) | EN |
| Auftragsverarbeitungsvertrag | [processor-agreement.md](processor-agreement.md) | EN |
| Löschplan | [retention.md](retention.md) | EN |
| Verfahren bei Datenpannen | [breach-procedure.md](breach-procedure.md) | EN |
| Richtlinie zu Inhalten und Kinderschutz | [content-policy.md](content-policy.md#deutsch) | EN, FR, DE, LB |
| Entscheidungen der Eltern (Papierformular) | [image-consent.md](image-consent.md) | EN, FR, DE, LB |
| Nutzungsbedingungen; Daten löschen; Datenschutz der App | [terms.md](terms.md), [delete-your-data.md](delete-your-data.md), [android-app-privacy.md](android-app-privacy.md) | EN, FR, DE, LB |
| Bedrohungsmodell; Härtungs-Checkliste | [threat-model.md](../security/threat-model.md), [hardening.md](../security/hardening.md) | EN |
| Was Dyson-Nestbox speichert | Die Seite *Was Dyson-Nestbox speichert* auf jedem Server | Sechs Sprachen |

Die internen Unterlagen (Verarbeitungsverzeichnis, DSFA, Auftragsverarbeitungsvertrag, Löschplan, Verfahren bei Datenpannen) bleiben auf Englisch für DSB und Betreiber; Schulen können sie bei Bedarf übersetzen. Alles, was Familien und Kinder lesen, gibt es auf Englisch, Französisch, Deutsch und Luxemburgisch.
