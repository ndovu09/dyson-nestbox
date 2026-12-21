<!-- translated from admin.md, sha256 27415e9dfa79 -->
# Anleitung für Schul-Admins

Sie betreuen das Dyson-Nestbox Ihrer Schule: Personen, Klassen, Einstellungen und das Schuljahresende. Admins können alle Daten der Schule sehen, deshalb muss Ihr Konto die **Zwei-Schritt-Anmeldung** nutzen. Seit Version 1.28.2 kann ein Admin, der sie nicht eingeschaltet hat, nichts anderes tun, bis er es getan hat, und Admin-Sitzungen enden nach 2 Stunden ohne Nutzung.

## 1. Ihr Konto schützen

1. Melden Sie sich an, öffnen Sie **⚙️ Einstellungen** und wählen Sie **Zwei-Schritt-Anmeldung einschalten**.
2. Scannen Sie den QR-Code mit einer Authenticator-App (Aegis, FreeOTP, Google Authenticator oder Microsoft Authenticator) und tippen Sie dann den 6-stelligen Code ein.
3. Die Verwaltungsseiten werden freigeschaltet. Verlieren Sie Ihr Telefon, kann ein anderer Admin unter *Personal* für Sie die **Zwei-Schritt-Anmeldung zurücksetzen**; der Betreiber des Servers kann auch `server/cli.js reset-admin-2fa sie@schule.lu` ausführen.
4. Auf ein neues Telefon umziehen: **Einstellungen → Zwei-Schritt-Anmeldung**, Passwort und einen aktuellen Code eintippen, dann **Auf ein neues Handy umziehen**. Das alte Telefon funktioniert weiter, bis der erste Code des neuen eingetippt ist.

### Wer die Zwei-Schritt-Anmeldung nutzen muss (1.28.2)

**Verwaltung → Schuleinstellungen → 🔐 Zwei-Schritt-Anmeldung.** Admins, **Kinderschutzbeauftragte**, **Verantwortliche für Förderpläne** und Personal, das **alle Klassen** sieht, müssen sie immer nutzen: Sie können die sensibelsten Daten über Kinder sehen. Bis sie sie einschalten, zeigt ihnen Dyson-Nestbox nur die Seite zum Einrichten. Sie können **Gesamtes Personal** wählen, um sie von allen zu verlangen. Die Karte listet, wer sie noch einschalten muss. Personal, das sich mit dem Google- oder Microsoft-Konto der Schule anmeldet, tippt den Code danach ein; per E-Mail geschickte Anmeldelinks ersetzen den Code nie.

## 2. Schuleinstellungen

**Verwaltung → Schuleinstellungen**

| Einstellung | Rat |
|---|---|
| Name der Schule, Betrieben von, Kontakt-E-Mail | „Betrieben von“ wird Familien vor der Anmeldung gezeigt, damit sie wissen, wer für ihre Daten verantwortlich ist. |
| Standardsprache | Für neue Konten ohne Sprache. Alle können ihre eigene Sprache ändern. |
| Land | (1.38.0) Luxemburg, Frankreich, Deutschland, Vereinigtes Königreich, Gambia oder „Ein anderes Land“. Die Datenschutzseiten, der Elternbrief und **Eine Sorge melden** nennen das Datenschutzgesetz, die Behörde und die Notrufnummern dieses Landes. Siehe [das Land Ihrer Schule](../legal/countries.md#deutsch). |
| Link zu den Datenschutzhinweisen | Link zu Ihren veröffentlichten Datenschutzhinweisen (Vorlage in `docs/legal/`). |
| Letzter Tag des Schuljahres | An diesem Tag werden die Hatch-Pakete erstellt und an die Eltern geschickt. |
| Tage zum Herunterladen / Downloads pro Link | Standard 30 Tage und 10 Downloads. Nach der Frist wird alles gelöscht. |
| Das Nest jedes Kindes ins nächste Schuljahr mitnehmen | Ein: Nester laufen weiter und werden erst gepackt, wenn ein Kind die Schule verlässt. Aus: Jedes Kind bekommt jedes Jahr ein Paket und beginnt leer. |
| Eine Archivkopie jedes Pakets für die Schule behalten | Nur wenn Ihre Schule einen rechtlichen Grund dafür hat. Sie wird trotzdem gelöscht, wenn der Link abläuft. |
| Neue Klassen: Lehrkräfte geben Arbeiten frei | Empfohlen. Nichts, was ein Kind hinzufügt, sehen Familien, bevor eine Lehrkraft es freigibt. |
| Ruhezeiten für das Personal | Das Personal bekommt in diesen Zeiten keine E-Mails; Eltern wird gesagt, dass Lehrkräfte während der Schulzeit antworten. |
| Nachrichten und Mitteilungen löschen nach / Konten von ausgeschiedenem Personal löschen nach | Aufbewahrungsfristen. Kürzer ist besser. |
| Erlaubte Websites für Links in Aufgaben | Lehrkräfte können nur auf diese Domains verlinken, z. B. `ndovu.org.uk, rtl.lu`. |
| Klassen-QR-Codes funktionieren nur in diesen Netzen | Die IP-Bereiche Ihrer Schule, damit Klassencodes nicht funktionieren, wenn sie außerhalb der Schule weitergegeben werden. Dringend empfohlen: Solange das Feld leer ist, zeigt die Einstellungsseite eine Warnung (1.28.2). |
| Kinder nach Inaktivität abmelden | Für gemeinsam genutzte Tablets. Üblich sind 15–30 Minuten. |
| Erinnerung an Bildschirmpausen für Kinder | Minuten Nutzung, nach denen Kinder zu einer kurzen Pause eingeladen werden (0 = aus). Siehe unten. |
| Google-Workspace-Domain / Microsoft-Entra-Mandanten-ID | Schaltet die Anmeldung des Personals mit diesen Konten ein (der Betreiber des Servers muss auch App-Schlüssel hinzufügen – siehe [Anmeldung des Personals](../admin/staff-sign-in.md), auf Englisch). |
| 🏫 Wie sich das Personal anmeldet (1.30.0) | *Das Personal darf das Konto der Schule oder E-Mail und Passwort nutzen* (wie bisher), oder *Das Personal muss das Microsoft- oder Google-Konto der Schule nutzen*: Dann kann das Personal, auch IT-Administratoren, kein Passwort, keinen per E-Mail geschickten Anmeldelink und kein Zurücksetzen des Passworts nutzen, und Einladungen öffnen sich mit den Microsoft-/Google-Knöpfen. Admins mit Zwei-Schritt-Anmeldung behalten ihr Passwort als Zugang. Eltern und Kinder sind nicht betroffen. Siehe [Anmeldung des Personals](../admin/staff-sign-in.md#requiring-the-schools-account-1300). |

### Name der Schule und Webadresse

Admins können **Name der Schule** und **Betrieben von** jederzeit unter **Verwaltung → Schuleinstellungen** ändern. Der neue Name erscheint sofort auf der Anmeldeseite, in E-Mails, Briefen und Hatch-Paketen.

Jede Schule hat außerdem eine kurze **Webadresse** (zum Beispiel `chicken-school`). Sie wird beim ersten Einrichten der Schule aus dem Namen gebildet und dient dazu, bei der Anmeldung die Schule zu wählen, wenn ein Server mehrere Schulen beherbergt, sowie in den Links **Mit Google / Microsoft anmelden**. Admins können sie **nicht** ändern, weil Links mit der alten Adresse sonst nicht mehr funktionieren würden. Das Umbenennen der Schule ändert sie nicht. Niemand sieht sie außer in diesen Links, eine alte Adresse schadet also nicht. Wollen Sie sie ändern, fragen Sie die Person, die den Server betreibt: Sie nutzt `school-address` (siehe [Kommandozeilen-Werkzeuge](../install/systemd.md#command-line-tools), auf Englisch).

### Logo und Farben

Oben in den **Schuleinstellungen**, unter **Logo und Farben**:

- **Schullogo** – laden Sie ein PNG-, JPEG- oder WebP-Bild hoch. Es erscheint in der oberen Leiste und auf der Anmeldeseite. Es wird vor dem Hochladen in Ihrem Browser als kleines PNG neu gezeichnet, was versteckte Daten wie den Standort entfernt. Das Logo sieht jeder, der die Seite öffnet; verwenden Sie also nie ein Foto von Kindern.
- **Farbschema** – wählen Sie ein fertiges Schema (Dyson-Nestbox, Ocean, Forest, Plum, Slate, Berry) oder Ihre eigene **Hauptfarbe** (obere Leiste und Knöpfe), **Hintergrundfarbe** (muss hell sein) und **Akzentfarbe** (Hinweise und Banner). Die Vorschau zeigt das Ergebnis vor dem Speichern. Die Textfarben werden automatisch angepasst, damit alles lesbar bleibt (WCAG-AA-Kontrast); Hintergründe, die für lesbaren Text zu dunkel sind, werden abgelehnt.
- **Auf Standard zurücksetzen** bringt das ursprüngliche Dyson-Nestbox-Aussehen zurück.

### Informationen auf der Startseite {#information-on-the-front-page}

Freiwillig. Unter **Schuleinstellungen → Informationen auf der Startseite** schreiben Sie einen kurzen Text über diese Installation für Familien und Personal, in so vielen der vier Sprachen, wie Sie möchten: wer sie betreibt, wo sie gehostet wird (zum Beispiel „ein Server in Frankreich, betrieben von unserer Schule“), an wen man sich bei Datenfragen wendet, Links zu Ihren eigenen Regelungen. Haken Sie **Auf der Startseite anzeigen** an. Alle Besucher sehen ihre eigene Sprache oder die erste Sprache, die Sie ausgefüllt haben.

Es ist reiner Text: Lassen Sie zwischen Absätzen eine Leerzeile; Webadressen (`https://…`) und E-Mail-Adressen werden zu Links. Andere Formatierungen sind nicht möglich, so kann darin nichts versteckt werden. Die Startseite zeigt außerdem immer Links zur eingebauten Dokumentation, zu *Was Dyson-Nestbox speichert*, zum Quellcode und zur Versionsnummer.

### Erinnerung an Bildschirmpausen {#screen-break-reminder}

Stellen Sie eine Zahl von Minuten ein (zum Beispiel 20), sehen Kinder, die Dyson-Nestbox so lange nutzen, eine ruhige Meldung über den ganzen Bildschirm, die sie einlädt, aufzustehen, sich zu strecken und aus dem Fenster zu schauen. Sie dauert eine Minute, dann machen sie dort weiter, wo sie waren. Fünf Minuten oder mehr weg vom Bildschirm zählen als Pause. Nichts wird gespeichert. Stellen Sie 0 ein, um sie auszuschalten.

## 3. Personen hinzufügen

Sie können Personen einzeln hinzufügen oder importieren.

- **Personal → Personal hinzufügen.** Wählen Sie die Rolle:
  - *Admin* – alles, auch Einstellungen und alle Daten.
  - *Klassenlehrkraft* – ihre Klassen; gibt Arbeiten frei, stellt Aufgaben, schreibt Eltern.
  - *Fachlehrkraft* – wie eine Klassenlehrkraft, für Fächer in mehreren Klassen.
  - *Unterstützendes Personal* – sieht und hilft in seinen Klassen; kann Eltern nicht schreiben, außer Sie haken *Darf Eltern schreiben* an.
  - *IT-Administrator* (1.30.0) – nur **Zustand**, **Serverstatus** und Problemmeldungen; keine Klassen, Kinder, Familien oder Nachrichten. Siehe [IT-Administratoren](#6k-it-admins-and-who-gets-problem-reports-1300).
  Haken Sie **Sieht alle Klassen** an oder wählen Sie Klassen. Haken Sie **Kinderschutzbeauftragte·r** für die Person an, die Meldungen über Sorgen bekommt. Sie bekommt eine Einladung per E-Mail in ihrer Sprache, 7 Tage gültig. Ist die E-Mail noch nicht eingerichtet, wird Ihnen der Einladungslink gezeigt, damit Sie ihn selbst weitergeben.
- **Kinder → Kind hinzufügen.** Vorname, Nachname, Klasse, Jahrgangsstufe. Das Kind bekommt automatisch drei Anmeldebilder und eine PIN. Die Eltern beantworten die [Entscheidungen der Eltern](../admin/consent.md) in der App; Sie oder die Lehrkraft können ein Papierformular eintragen. Auf der Seite des Kindes nehmen Sie das Häkchen bei **sorgeberechtigt** für einen verknüpften Elternteil weg, der es nicht ist; bei getrennten Eltern haken Sie an, wer **die Rechnungen der Schule erhält**, und **getrennt – Gespräche getrennt halten** ([getrennte Eltern](../admin/separated-parents.md), 1.22.0).
- **Eltern → Elternteil hinzufügen.** E-Mail, Sprache und die Kinder, mit denen der Elternteil verknüpft ist. Eltern sehen immer nur ihre eigenen Kinder.
  **Ein Elternteil ohne E-Mail-Adresse** (1.39.0): Lassen Sie E-Mail leer. Der Elternteil bekommt einen **Anmeldenamen** (zum Beispiel `awa.jallow.k7m`; 1.47.0: die drei zufälligen Zeichen am Ende verhindern, dass jemand ihn errät), und Sie drucken einen **Anmeldebrief** mit einem QR-Code und einem Code aus 16 Zeichen. Damit wählt der Elternteil sein Passwort selbst; der Code funktioniert einmal, 14 Tage lang. Übergeben Sie den Brief in einem verschlossenen Umschlag. Siehe [Eltern ohne E-Mail](../admin/parents-without-email.md).
- **Import und iSAMS** – siehe [Import](../admin/import.md) und [iSAMS](../admin/isams.md). Sie sehen immer eine Vorschau, bevor sich etwas ändert.

Kinder werden anderen mit Vornamen und Initiale gezeigt (z. B. „Mia M.“).

**Vergessene Passwörter.**
- Personal und Eltern können auf der Anmeldeseite **Passwort vergessen?** nutzen. Sie bekommen einen Link, der einmal und 60 Minuten lang funktioniert.
- Sie können auch die Person unter Personal oder Eltern öffnen und auf **🔑 Link zum Zurücksetzen senden** tippen. Für jemanden, der sein Konto noch nicht eingerichtet hat, nutzen Sie stattdessen **Einladung erneut senden**.
- **Ein Elternteil ohne E-Mail-Adresse** kann keinen Link per E-Mail bekommen. Öffnen Sie den Elternteil und tippen Sie auf **✉️ Anmeldebrief**: Sie drucken einen neuen Brief mit einem neuen Code (7 Tage gültig). Das alte Passwort gilt, bis der Elternteil ein neues wählt, und der Code eines früheren Briefs gilt nicht mehr.
- Nach dem Zurücksetzen ist die Person auf allen anderen Geräten abgemeldet. Die Zwei-Schritt-Anmeldung bleibt eingeschaltet.

**E-Mail prüfen.** **Schuleinstellungen → E-Mail** zeigt, ob die E-Mail eingerichtet ist, und lässt Sie sich selbst eine Test-E-Mail schicken. Dort stehen auch die letzten E-Mails und ob jede gesendet wurde, fehlschlug (mit Grund) oder stattdessen auf dem Server gespeichert wurde.

### Übungs-Apps

Das Tippspiel und *Moien, Hong!* (Luxemburgisch) sind enthalten und erscheinen für jedes Kind. *Moien, Hong!* spielt Aufnahmen von Muttersprachlern direkt von **lod.lu** ab, dem luxemburgischen Wörterbuch des Staates; das steht auf der öffentlichen Seite „Was Dyson-Nestbox speichert“. Möchte Ihre Schule nicht, dass die Geräte der Kinder lod.lu kontaktieren, bitten Sie den Betreiber des Servers, `"https://lod.lu"` aus `web/apps/luxembourgish/app.json` zu entfernen (die Spiele funktionieren dann ohne Ton). Erwähnen Sie es in Ihren Datenschutzhinweisen, wenn Sie es behalten. Siehe [Übungs-Apps](../developers/practice-apps.md) (auf Englisch).

### Funktionen: ausschalten, was Ihre Schule nicht nutzt (1.16.2)

**Verwaltung → Funktionen** listet alles, was sich ausschalten lässt, in vier Gruppen:

- **Familien und Kommunikation:** Neuigkeiten und Klassenleben, Nachrichten, Kalendertermine, Elterngespräche und Elternabende, Videoanrufe, Lernen zu Hause, Herzen und Kommentare von Familien, Benachrichtigungen im Browser, die Freitags-Zusammenfassung per E-Mail.
- **Lernen:** Quizze, Rechtschreibung der Woche, Einmaleins, Vorlesen, Wortschatz, Videos, alle Übungs-Apps, die Klassenpinnwand, gemeinsames Arbeiten an einem Tablet.
- **Übungs-Apps:** jede mitgelieferte App einzeln (Daten, Französisch, Luxemburgisch, Mathe, Tippen).
- **Werkzeuge für das Personal:** die gemeinsame Aufgabenbibliothek, das druckbare Journal, der Klassenwerkzeugkasten, Fotos und Aufnahmen aus den Telefon-Apps.

Nehmen Sie das Häkchen bei einer Funktion weg und tippen Sie auf **Speichern**: Sie verschwindet für die ganze Schule aus Menüs und Seiten, und auch der Server lehnt sie ab (ein alter Link einer Familie oder eine App zeigt „Ihre Schule hat das ausgeschaltet.“). Nichts wird gelöscht – haken Sie sie wieder an, und alles ist wie vorher. Änderungen werden im Aktivitätsprotokoll vermerkt.

Andere Schalter bleiben, wo sie waren: die Freigabe von Arbeiten, die Entscheidungen der Eltern und die Anmeldewege in den **Schuleinstellungen**, die Rahmen unter **Lehrplan**, und alles, was der Betreiber des Servers einstellt (E-Mail, Video-Relay, Links zur Android-App), in den Einstellungen des Servers.

## 4. Klassen

**Verwaltung → Klassen**, um Klassen anzulegen, Personal hinzuzufügen und zu wählen, wie sich die Kinder anmelden: 3 Bilder (Standard), eine 4-stellige PIN oder ohne Passwort (nur für die Jüngsten auf schuleigenen Geräten). Die Lehrkräfte können dann auf der Seite ihrer Klasse Anmeldekarten drucken.

## 4a. Lehrplan-Rahmen

**Schuladmin → Lehrplan** listet die Rahmen, die Lehrkräfte mit Aufgaben verknüpfen können: den luxemburgischen *plan d’études* (Deskriptoren für Luxemburgisch), das National Curriculum in England (Informatik, Einmaleins, Sprachen) und die Informatik-Standards der CSTA. Nehmen Sie das Häkchen bei denen weg, die Ihre Schule nicht nutzt. Um die **ISTE Standards**, den vollständigen *plan d’études* oder eigene Ziele hinzuzufügen, importieren Sie eine CSV-Datei – siehe die [Anleitung zum Lehrplan](curriculum.de.md).

### Kompetenzübersicht {#competence-overview}

**Verwaltung → Kompetenzübersicht** zeigt für jeden Lehrplan-Standard und jede Klasse den Anteil der Kinder, deren letzte Bewertung *Erreicht* oder *Übertroffen* ist, und wie viele Kinder bewertet wurden. Fahren Sie über ein Feld, um die genaue Zahl für jede Stufe zu sehen. Wählen Sie oben den Rahmen und den Zyklus. Es werden nur Zahlen gezeigt – nie Namen von Kindern –, damit die Schulleitung sehen kann, wo ein Zyklus Unterstützung braucht, ohne einzelne Kinder oder Lehrkräfte zu beobachten.

## 5. Meldungen (Kinderschutz)

Macht einer Person die Arbeit oder Nachricht eines Kindes Sorgen, nutzt sie **Eine Sorge melden**. Die Meldung geht per E-Mail an die Kinderschutzbeauftragten (die E-Mail sagt nur, dass es eine Sorge gibt, nie welche) und erscheint unter **Meldungen**.

- Meldungen werden **verschlüsselt** gespeichert, und nur Admins und Kinderschutzbeauftragte können sie öffnen. Jedes Öffnen der Liste und jeder Download wird im Aktivitätsprotokoll vermerkt (1.28.2).
- Dyson-Nestbox ist der Meldeweg, nicht die Kinderschutzakte der Schule. **Bevor Sie eine Meldung als erledigt markieren, nehmen Sie sie in die eigene Kinderschutzakte der Schule auf**: **⬇️ Für die Kinderschutzakte herunterladen** liefert eine Textdatei mit allem, was dazugehört. Geschlossene Meldungen werden 90 Tage nach dem Schließen aus Dyson-Nestbox gelöscht.
- **Jemanden sofort aussperren, ohne etwas zu löschen** (1.35.3): **Verwaltung → Personal**, **Kinder** oder **Eltern**, die Person öffnen, **⏸ Dieses Konto pausieren**. Die Person wird abgemeldet und kann sich nicht anmelden, bis Sie **▶️ Pausiertes Konto wieder öffnen** wählen. Nutzen Sie das, solange die Schule einer Sorge nachgeht: Wer ein Konto löscht, löscht auch, was die Schule oder die Polizei brauchen könnte.
- **Wenn ein Inhalt gegen das Gesetz verstoßen kann** – vor allem ein sexuelles Bild eines Kindes –, öffnen Sie ihn nicht noch einmal, kopieren Sie ihn nicht und leiten Sie ihn nicht weiter. Rufen Sie die Polizei (113 in Luxemburg), pausieren Sie das Konto und löschen Sie nichts. Die Schritte stehen in der [Richtlinie zu Inhalten und Kinderschutz](../legal/content-policy.md#deutsch).
- Im Notfall rufen Sie die 112 an.

## 6. Anfragen zu Daten

Familien können eine Kopie ihrer Daten verlangen (DSGVO Art. 15). Öffnen Sie das Kind, wählen Sie **Eine Kopie herunterladen (Auskunftsersuchen)** und geben Sie das ZIP sicher an die Familie. Berichtigungen: Bearbeiten Sie die Person. Löschung: **Löschen** bei der Person (das geschieht sofort und lässt sich nicht rückgängig machen) oder **Abgang: Hatch-Paket senden**, um der Familie zuerst ihre Kopie zu geben.

## 6a. Personal, das auch Eltern ist

Hat ein Mitglied des Personals ein eigenes Kind an der Schule, braucht es kein zweites Konto und keine zweite E-Mail-Adresse. Öffnen Sie die Person unter **Personal** und fügen Sie unter **Eigene Kinder an dieser Schule** ihre Kinder hinzu. Sie hat dann **👪 Elternteil** im Menü **Ansicht als ▾** oben (1.28.6; vorher ein eigener Knopf *Elternansicht*): In der Elternansicht sieht sie genau das, was andere Eltern sehen – die Nester ihrer Kinder, Neuigkeiten, Nachrichten als Elternteil, die zu beantwortenden Entscheidungen der Eltern – und keinen ihrer Zugänge als Personal. **Ansicht als ▾ → 🏫 Personal** bringt sie zurück; **🧒 Kind** öffnet von beiden aus die Kinderansicht einer Klasse. Sie steht auch unter **Eltern** und zählt bei den Entscheidungen als sorgeberechtigter Elternteil (das können Sie auf der Seite des Kindes ändern). Verlässt sie die Schule und wird ihr Personalkonto gelöscht, verknüpfen Sie die Kinder stattdessen mit einem Elternkonto.

## 6b. Elternbrief

**Verwaltung → Elternbrief** erstellt einen druckfertigen Brief für Familien, mit dem Logo der Schule und dem Logo von Dyson-Nestbox, auf Englisch, Französisch, Deutsch oder Luxemburgisch. Er wird aus den Einstellungen dieser Schule ausgefüllt und sagt deshalb immer, was Dyson-Nestbox hier wirklich tut:

- wo die Daten gespeichert sind (die Adresse dieses Servers, wer ihn betreibt und – wenn Sie es eintippen – wo der Server steht) und dass es keine Werbung, kein Tracking und keine Weitergabe an Firmen gibt; verschlüsselte Verbindungen und Sicherungen (mit der Aufbewahrungsdauer der Sicherungen);
- was gespeichert und was nie erhoben wird;
- wer was sieht (auch die Freigabe durch Lehrkräfte, wenn neue Klassen sie nutzen, und dass andere Familien die Fotos eines Kindes nur sehen, wenn jeder sorgeberechtigte Elternteil zugestimmt hat);
- die vier Fragen an die Eltern und die Regeln (keine Antwort = nein, das Nein eines Elternteils gilt);
- wie lange etwas aufbewahrt wird: der letzte Tag des Schuljahres und die Downloadfrist für das Hatch-Paket (oder, mit Weiterführung, bis das Kind die Schule verlässt) und die Löschfrist für Nachrichten;
- die Rechte der Eltern, die Kontakt-E-Mail für Datenfragen und die CNPD;
- wie man anfängt: die Adresse der Website mit QR-Code und die Android-App (Google Play, F-Droid, sobald gelistet, andere Wege).

Wählen Sie Sprache und Datum, fügen Sie hinzu, wer unterschreibt, und was Sie sonst brauchen, dann **Drucken oder als PDF speichern**. Ihre Ergänzungen werden nur auf diesem Computer gespeichert. Drucken Sie eine Fassung pro Sprache, die Ihre Familien brauchen. Daten und Fristen ändern Sie in den **Schuleinstellungen** – der Brief folgt.

## 6c. Kalender, Klassenleben und Kommentare von Familien (1.8.0)

- **Kalender:** Admins können **Termine für die ganze Schule** hinzufügen (unter *Für* die *ganze Schule* wählen); Lehrkräfte fügen Termine für ihre Klassen hinzu und bieten Zeiten für **Elterngespräche** an. Familien antworten, melden sich zum Helfen und buchen Gespräche unter **📅 Kalender**. Termine werden 60 Tage nach ihrem Ende gelöscht, Gesprächszeiten 30 Tage danach. Kalenderdateien und Telefonlinks nutzen die Zeitzone aus `SCHOOL_TIMEZONE` (Standard `Europe/Luxembourg`).
- **Private Kalenderlinks** für Telefone werden nur als Hash gespeichert, können von ihrem Besitzer jederzeit gestoppt werden und werden nach 180 Tagen ohne Nutzung gelöscht. In der Demo gibt es sie nicht.
- **Klassenleben:** Fotos und Videos in Neuigkeiten werden beim Veröffentlichen mit den Entscheidungen der Eltern abgeglichen (jedes gezeigte Kind braucht *Fotos* und *andere Familien dürfen sehen*) und sofort wieder ausgeblendet, wenn eine Familie es sich anders überlegt. Neuigkeiten der ganzen Schule dürfen nur Fotos haben, auf denen kein Kind zu erkennen ist. Bilder des Klassenlebens werden mit der Neuigkeit gelöscht.
- **Herzen und Kommentare von Familien** zur Arbeit eines Kindes sind nur für dessen eigene Eltern möglich; jeden Kommentar liest eine Lehrkraft, bevor das Kind ihn sieht. Sie gehören zu den Daten des Kindes (und zum Hatch-Paket) und werden mit ihnen gelöscht.
- Die Seite „Was Dyson-Nestbox speichert“ listet all das automatisch auf.

## 6d. Zustand der Schule und Problemmeldungen (1.9.0)

**Verwaltung → Zustand** zeigt an einer Stelle, ob es dem Server gut geht: freier Speicherplatz, gespeicherte Daten, ob hochgeladene Dateien verschlüsselt sind, die letzte Sicherung (Datenbank und Dateien), der letzte **Wiederherstellungstest**, die letzte gesendete oder fehlgeschlagene E-Mail, Hintergrundaufgaben, die Version (und die neueste Android-App) und offene Problemmeldungen. Alles mit ⛔ braucht jetzt Aufmerksamkeit.

- **Jetzt einen Wiederherstellungstest starten** – einmal und dann jedes Trimester (oder `deploy/nestbox-cli.sh restore-test` auf dem Server). Er öffnet die letzte Sicherung in einem temporären Ordner, prüft die Datenbank und eine Stichprobe der gesicherten Dateien und löscht die Kopie wieder. Eine Sicherung hilft nur, wenn sie sich wiederherstellen lässt.
- **Problemmeldungen:** Eltern und Personal können unten auf jeder Seite **🐞 Problem melden** nutzen. Die Meldung geht nur an das **IT-Team** der Schule (1.30.0 – siehe unten; Sie bekommen eine E-Mail, dass es eine gibt, nicht, was darin steht), mit den technischen Angaben, die der Person vor dem Senden gezeigt wurden: Version, Seite, Bildschirmgröße, Browser, Sprache und letzte Fehlermeldungen. *(1.29.1)* Personal und Eltern können einen **Screenshot** hinzufügen – auf einem Computer von der Seite aufgenommen oder mit den Tasten des Geräts gemacht – und einkreisen oder einzeichnen, was nicht stimmt; Privates schwärzen sie mit **⬛ Verdecken** und müssen anhaken, dass nichts Privates zu sehen ist. Klicken Sie auf das Bild, um es groß zu öffnen. Es wird verschlüsselt gespeichert, nur Admins und die meldende Person können es öffnen, und es wird mit der Meldung gelöscht. Nichts verlässt den Server der Schule. **Als gelöst markieren**, wenn es erledigt ist; gelöste Meldungen werden nach 90 Tagen gelöscht, alle Meldungen nach 12 Monaten.
- **Dieses Gerät prüfen** (`#/device-check`, verlinkt im Meldefenster) testet, ob ein Telefon oder Tablet alles kann, was Dyson-Nestbox braucht: Bildschirmhöhe, Pop-ups, Zeichnen, Sprachaufnahme, Hochladen, Kalender, Speicher und Arbeiten ohne Verbindung. Nichts wird gespeichert.

## 6i. Serverstatus (1.29.0)

**Verwaltung → Serverstatus** zeigt, wie ausgelastet der Server ist und wie viel Platz er noch hat: den Prozessor (der ganze Server und Dyson-Nestbox selbst), den Arbeitsspeicher, den freien Speicherplatz mit der Größe von Datenbank, Dateien und Sicherungen, den ein- und ausgehenden Netzwerkverkehr und die **Antwortverzögerung** (um wie viel später Dyson-Nestbox antwortet, weil es beschäftigt ist; unter 200 ms ist gut). Außerdem zeigt er, wie viele Menschen angemeldet, in Live-Stunden und in Videogesprächen sind. Die Grafiken umfassen die letzte Stunde oder die letzten 24 Stunden, aktualisieren sich alle 15 Sekunden und lassen sich als Tabelle lesen. Es werden nur Zahlen gezeigt, nie wer.

Behalten Sie ihn bei Elternabenden und Live-Stunden im Blick. Das IT-Team (1.30.0; alle Admins, wenn es keines gibt) bekommt eine E-Mail, wenn der Speicher fast voll ist oder Prozessor oder Arbeitsspeicher 10 Minuten lang sehr hoch bleiben, höchstens einmal alle 6 Stunden pro Problem. Die Seite listet, was in jedem Fall zu tun ist. Auf einem Server, den sich mehrere Schulen teilen, gehen die Warnungen an die Plattform-Admins.

## 6l. Ein Abzeichen für Ihren Server (1.37.0) {#6l-a-badge-for-your-server-1370}

Unter **Schuladmin → Updates** gibt es die Karte **Dyson-Roost-Abzeichen für diesen Server**. Dyson-Roost sieht sich Ihren Server einmal pro Woche von außen an – HTTPS und Sicherheitseinstellungen, den Datenschutzhinweis und das Impressum, die er zeigt, und ob Dyson-Nestbox aktuell ist – und gibt ihm eine Stufe, von „auf dem Weg“ bis Platin. Dyson-Roost stammt von denselben Personen wie Dyson-Nestbox und ist deshalb keine unabhängige Prüfung.

Es wird nichts geprüft, bevor Sie **Einschalten** wählen. Gesendet wird nur die Adresse des Servers, nie etwas über Kinder, Familien oder Personal. Die Stufe kann jeder sehen; die Einzelheiten öffnen sich nur mit **Ihrem privaten Link**, den Sie wie ein Passwort aufbewahren. **Ausschalten** entfernt den Server bei der nächsten Prüfung aus Dyson-Roost. Mehr dazu (auf Englisch): [ein Dyson-Roost-Abzeichen für Ihren Server](../admin/server-badge.md).

## 6k. IT-Administratoren und wer Problemmeldungen bekommt (1.30.0) {#6k-it-admins-and-who-gets-problem-reports-1300}

Wer Dyson-Nestbox betreut – eine Technikerin, der IT-Koordinator, eine externe Firma –, muss keine Kinder sehen. Geben Sie dieser Person die Rolle **IT-Administrator** (**Verwaltung → Personal → Personal hinzufügen → Rolle**):

- Sie sieht nur **Zustand**, **Serverstatus** und **Problemmeldungen** (mit Screenshots), kann per E-Mail auf eine Meldung antworten, sie als gelöst markieren oder löschen und den Wiederherstellungstest starten.
- Sie sieht keine Klassen, Kinder, Familien, Nachrichten, Meldungen über Sorgen, Einstellungen und kein Aktivitätsprotokoll; der Server lehnt alles andere ab, egal welche Seite sie versucht.
- Sie muss die Zwei-Schritt-Anmeldung nutzen, wie Admins.

**Problemmeldungen und Serverwarnungen gehen nur an das IT-Team:** die IT-Administratoren und jeden Admin, bei dem Sie auf seiner Personalseite **Erhält auch Problemmeldungen und Serverwarnungen (IT-Team)** anhaken. Ist niemand im IT-Team, gehen sie wie bisher an alle Admins. **Verwaltung → Zustand** zeigt oben, wer sie bekommt. Auf einem Server, den sich mehrere Schulen teilen, gehen Serverwarnungen weiterhin an die Plattform-Admins.

Um einen IT-Administrator zur Lehrkraft zu machen (oder umgekehrt), bearbeiten Sie die Person und ändern die Rolle: Klassen und Personalrechte werden gelöscht, wenn jemand IT-Administrator wird.

## 6j. Live-Stunden (1.29.0)

Lehrkräfte können eine Klasse von der Klassenseite aus online unterrichten (**📡 Live-Stunden**), zum Beispiel an einem Schneetag: siehe die [Anleitung zum Lernen zu Hause](home-learning.de.md). Live-Stunden brauchen denselben TURN-Server wie Videogespräche – seit 1.34.1 ein TURN-Relay, nicht STUN allein, damit die Internetadresse der Kinder zu Hause nie den Browser der Lehrkraft erreicht – und lassen sich unter **Funktionen** ausschalten. Prüfen Sie vor der ersten, dass die Datenschutzhinweise und das Verarbeitungsverzeichnis der Schule sie erwähnen (die Vorlagen in `docs/legal` tun das) und dass die Familien die Anmeldekarten für zu Hause ihrer Kinder haben.

## 6f. Jahrbuch der Schule (1.18.0)

**Verwaltung → Funktionen → 📚 Jahrbuch der Schule** (standardmäßig an). Ist es an, bekommen Familien eine fünfte Frage – Fotos und Videos ihres Kindes im gedruckten Jahrbuch der Schule –, der jeder sorgeberechtigte Elternteil zustimmen muss, wie beim Teilen mit anderen Familien. Bestehende Familien bekommen sie bei ihrer nächsten Anmeldung; ihre anderen Antworten bleiben. Kopien von Fotos und Videos in voller Qualität werden nur für Kinder mit diesem Ja aufbewahrt und innerhalb einer Stunde nach einem Nein gelöscht. Die Lehrkräfte wählen Arbeiten für das Jahrbuch aus und laden sie auf der Seite **📚 Jahrbuch** der Klasse herunter (siehe Anleitung für Lehrkräfte).

**Verwaltung → Jahrbuch** (1.18.1) ist der Ort, an dem das Jahrbuch zusammengestellt wird. Jede Klasse ist ein 📁 Ordner mit den Fotos und Videos, die ihre Lehrkräfte gewählt haben. Haken Sie an, was Sie möchten (**Alle auswählen** / **Keine auswählen** pro Klasse); Ihre Häkchen werden gespeichert, Sie können also über mehrere Tage wiederkommen. Tippen Sie dann auf **⬇️ {Klasse} exportieren** für eine Klasse (1.20.0: Sie bestätigen zuerst, dass nur Kinder zu erkennen sind, deren Familien zugestimmt haben – lassen Sie Fotos weg, auf denen ein anderes Kind zu sehen ist, oder schneiden Sie sie zu –, und können neutrale Dateinamen wie `wren-class-0001.jpg` wählen) – das ZIP heißt nach ihr, z. B. `yearbook-Wren-Class-2026-12-05.zip` – oder auf **⬇️ Alles Ausgewählte exportieren** für ein ZIP mit einem Ordner pro Klasse. Jeder Dateiname beginnt mit dem Namen der Klasse und dem des Kindes (`Wren Class - Mia M. - 3.jpg`). Die Dateien sind in voller Qualität, wo die Schule eine Kopie behalten hat; Kinder, deren Familien nicht (oder nicht mehr) zugestimmt haben, sind ausgegraut und werden nie exportiert. Sehr große Sammlungen (über 1,5 GB) werden aufgeteilt: Das README im ZIP listet weggelassene Dateien auf, die einzeln heruntergeladen werden können. Jeder Export wird im Aktivitätsprotokoll vermerkt. Macht Ihre Schule kein Jahrbuch, schalten Sie es aus: Dann werden Familien nicht gefragt und keine Kopien in voller Qualität aufbewahrt. Passen Sie Ihre Datenschutzhinweise und Ihr Papierformular an (beide Vorlagen in `docs/legal/` haben die neue Frage).

## 6g. Lesebücher (1.19.0)

**Verwaltung → Funktionen → 📚 Lesebücher** (standardmäßig an) schaltet das Bücherregal ein und aus. Lehrkräfte fügen Bücher aus der Startliste hinzu, erstellen eigene und geben sie Klassen (siehe Anleitung für Lehrkräfte). 1.20.0: Die 80 Bücher der Startliste kommen als **eine Datei**, die mit Dyson-Nestbox auf Codeberg veröffentlicht wird, sodass Ihr Server nie die Website des Projekts Gutenberg fragt (dessen Robot-Richtlinie Programme bittet, das nicht zu tun). Gehen Sie einmal auf **📚 Bücher → Startliste** und tippen Sie auf **⬇ Startbücher herunterladen** (einige hundert MB von `codeberg.org`; Sie können die Seite verlassen), oder **Datei hochladen**, wenn Ihr Server keinen Internetzugang hat. **Verwaltung → Zustand → Lesebücher** zeigt, ob sie da ist. Ein Buch hinzuzufügen dauert dann Sekunden. Das Personal kann weiterhin die Datei „HTML (zip)“ eines Buchs hochladen (bis 40 MB). Bücher von jemandem, der offiziell als *mort pour la France* gilt, würden bis 100 Jahre nach dem Tod warten (keines auf der Liste). Admins können jedes Buch ändern und löschen; Lehrkräfte können Bücher aus der Startliste und ihre eigenen ändern. *Captain Sharko's Motley Flock* gehört zu Dyson-Nestbox und kann vor den Kindern verborgen, aber nicht gelöscht werden. Was jedes Kind gelesen hat (Buch, Seite, wann beendet), wird wie andere Lerndaten aufbewahrt und gelöscht, wenn das Kind die Schule verlässt.

## 6h. Schulbibliothek (1.20.0)

**Verwaltung → Funktionen → 🏫 Schulbibliothek** (standardmäßig an) verleiht die gedruckten Bücher der Schule. Markieren Sie die Personen, die sie betreuen, unter **Verwaltung → Personal → (Name) → Bibliothekar/in (betreut die Schulbibliothek)**; Admins sind ohnehin Bibliothekare. Die Bibliothek nutzt **🏫 Schulbibliothek** im Menü: die Ausleihe, die Bücher, Ausleihen und Erinnerungen, freizugebende Meinungen, Import und Export (CSV, Excel, MARC – zum Beispiel aus Reading Cloud) und Einstellungen. 1.21.0: eine **🖥️ Selbstausleihe-Station** – ein Bibliothekscomputer, an dem Kinder Bücher zurückgeben und ausleihen, indem sie das Buch und dann ihren Namen auf einer gedruckten Strichcode-Liste der Klasse scannen; er kann sonst nichts und wird mit einer PIN geschlossen – und **Reservierungen** (ein reserviertes Buch wird an der Station nicht verliehen: Das Kind wird gebeten, es auf den Reservierungsstapel zu legen). 1.22.0: ISBNs werden auch bei der Library of Congress nachgeschlagen, mit der ausführlichsten Beschreibung und dem größten Umschlag; ein **Preis** für jedes Buch, und – wenn die Schule es einschaltet – Familien eines Kindes, das ein Buch verloren hat, werden gebeten, seinen Preis plus eine freiwillige Bearbeitungsgebühr zu bezahlen (Dyson-Nestbox hält es fest, die Schule zieht es ein). Alles steht in der [Anleitung zur Schulbibliothek](library.de.md).

**🔤 Laute und Buchstaben** (1.23.0, Verwaltung → Funktionen): Laute und Wörter auf Englisch, Französisch, Deutsch und Luxemburgisch, in der Klasse und zu Hause, mit Ergebnissen im Notenbuch – siehe die [Anleitung Laute und Buchstaben](phonics.de.md). ISBN-Abfragen schicken nur die ISBN, vom Server aus (Open Library, BnF, DNB, Google Books – jede lässt sich in den Einstellungen der Bibliothek ausschalten).

**⬆️ Klassen versetzen** (1.24.0, Verwaltung → Klassen): Alle Klassen gehen in einem Schritt ins neue Schuljahr – eine neue Klasse mit ihren neuen Lehrkräften oder dieselbe Klasse umbenannt; Kinder, die wiederholen, die Klasse wechseln oder gehen, lassen sich einzeln wählen; zuerst eine Übersicht. Siehe [Klassen versetzen](move-up.de.md).

**🧑‍🏫 Vertretungen** (1.24.0, Verwaltung → Klassen → Vertretungen): Geben Sie jede Klasse bis zu einem Datum einer Kollegin, einem Kollegen oder einer Vertretungskraft; der Zugang endet von selbst, und bei Vertretungskräften kann das Konto danach pausiert werden. Siehe [Vertretungen](cover.de.md).

**📋 Formulare für Ausflüge und Aktivitäten**, **🏡 Lesen zu Hause** und **🌐 Nachrichten übersetzen** (1.24.0, Verwaltung → Funktionen). Die Übersetzung braucht einen Übersetzungsdienst, den die Schule selbst betreibt – siehe [Übersetzung](../install/translation.md) (auf Englisch). Es ist maschinelle Übersetzung (ein System des maschinellen Lernens): Sagen Sie dem Personal und den Familien, die sie nutzen, dass sie Fehler machen kann und dass alles Wichtige zu prüfen ist – die KI-Verordnung der EU verlangt von Schulen, die solche Werkzeuge nutzen, dafür zu sorgen, dass das Personal sie versteht (KI-Kompetenz, Verordnung (EU) 2024/1689, Art. 4). Jede Übersetzung ist als solche gekennzeichnet.

**⚖️ Impressum** (1.28.1, Verwaltung → Schuleinstellungen): wer die Seite herausgibt und wer sie hostet, unten auf jeder Seite unter **Impressum** gezeigt. Die Einstellungen des Servers (`LEGAL_…` in der Einstellungsdatei) sind der Standard; wählen Sie **Eigener Hoster** und/oder **Eigener Herausgeber**, wenn die Angaben Ihrer Schule anders sind – zum Beispiel wenn ein Server mehrere Schulen betreibt oder sich das Hosting ändert. Eine Schule gibt immer ihren Namen, ihre Adresse, die verantwortliche Person für die Veröffentlichung (meist die Schulleitung) und eine Kontakt-E-Mail an (1.28.2: Eine Schule kann nicht anonym veröffentlichen; das ist nur für eine Privatperson auf dem Server vorgesehen). In Luxemburg ergeben sich diese Angaben aus der E-Commerce-Richtlinie in der Umsetzung durch das geänderte Gesetz vom 14. August 2000; in Frankreich aus dem LCEN. Änderungen werden im Aktivitätsprotokoll vermerkt.

**♿ Erklärung zur Barrierefreiheit** (1.28.2, Verwaltung → Schuleinstellungen): Staatliche Schulen in Luxemburg müssen eine veröffentlichen (Gesetz vom 28. Mai 2019 über die Barrierefreiheit der Websites und mobilen Anwendungen öffentlicher Stellen). Dyson-Nestbox schreibt die Standardteile in allen sechs Sprachen – die Verpflichtung, den Stand der Vereinbarkeit mit EN 301 549, was Dyson-Nestbox für die Barrierefreiheit tut, und das Durchsetzungsverfahren (SIP und Ombudsman). Sie wählen den Stand, das Datum und wie Sie geprüft haben (Selbstbewertung oder Dritte), geben eine Kontakt-E-Mail an und listen die gefundenen Probleme in so vielen Sprachen wie möglich auf. Haken Sie **Veröffentlichen** an, um unten auf jeder Seite **Erklärung zur Barrierefreiheit** zu zeigen. Prüfen Sie sie mindestens einmal im Jahr. Vorlage und Hinweise: [accessibilite.public.lu](https://accessibilite.public.lu/en/obligations.html).

**🖌️ Stile** (1.28.0, Verwaltung → Schuleinstellungen): Bieten Sie neben Ihren Farben Stile an – Ruhig, Kompakt, Verspielt, Heft, Klar (hoher Kontrast) und Nacht – und wählen Sie die Voreinstellung für Personal und Familien und für Kinder. Nichts ändert sich, bevor Sie wählen: Klassisch bleibt die Voreinstellung. Siehe [Stile](styles.de.md).

**1.27.0** (Verwaltung → Funktionen, alles standardmäßig an): **⚽ AGs** ([AGs](clubs.de.md)); **🧩 Förderpläne** – besonders schutzwürdige Daten: verschlüsselt, nur das Personal des Kindes, **Verantwortliche für Förderpläne** und Admins, jedes Öffnen protokolliert, mit der Familie nur bewusst geteilt ([Förderpläne](plans.de.md)); **⭐ Lob** in den eigenen Worten der Schule (unten im Reiter Lob einer Klasse einzustellen) und **🪑 Sitzpläne** ([Sitzpläne und Lob](seating-praise.de.md)); **🔧 Mängel** an Räumen und Ausstattung, mit **Hausmeistern**, die unter Räume → Verwalten bestimmt werden; **🎓 Fortbildungen und Regelungen** mit **Verantwortlichen für Fortbildungen** und wöchentlichen Erinnerungen ([Fortbildungen](training.de.md)). Verantwortliche für Fortbildungen und Förderpläne bestimmen Sie unter **🎓 Fortbildungen → Verwalten → Verantwortliche**. Bevor Sie Förderpläne nutzen, nehmen Sie sie in Ihre Datenschutzhinweise und Ihr Verarbeitungsverzeichnis auf (Vorlagen aktualisiert) und prüfen Sie die Rechtsgrundlage mit Ihrer Datenschutzbeauftragten.

**1.40.0:** **⚠️ Gefährdungsbeurteilungen** ([Gefährdungsbeurteilungen](risks.de.md)). Das Personal schreibt sie; Sie legen die **Freigabekette** unter **Gefährdungsbeurteilungen → ⚙ Freigabekette** fest (sie beginnt mit Sicherheitsbeauftragte → Schulleitung, und ein Admin gibt einen Schritt frei, bis Sie Personen benennen). Dort können Sie auch die Dateien des früheren Werkzeugs importieren und erlauben, dass freigegebene Beurteilungen ohne Anmeldung gelesen werden, für QR-Etiketten an Geräten.

**1.44.0:** **Sprachen der Inhalte der Schule** (**Verwaltung → Einstellungen → Schule**): Wählen Sie die Sprachen, in denen Lehrkräfte Aufgaben, „Ich kann …“-Sätze, Rechtschreiblisten, Lesetexte und Bücher schreiben – Englisch, Französisch, Deutsch, Luxemburgisch, Portugiesisch, Italienisch und die sieben Sprachen der gambischen „Learning in Language“-Politik (Jola, Mandinka, Manjak, Pulaar, Serer, Soninke, Wolof). Die Menüs bleiben in den sechs Sprachen der Oberfläche. Eine Schule, die nichts wählt, behält Englisch, Französisch, Deutsch und Luxemburgisch. Kinder sehen eine Aufgabe in ihrer eigenen Sprache, wenn es sie gibt, und können zu den anderen wechseln. Die meisten Geräte können die gambischen Sprachen nicht vorlesen; Lehrkräfte nehmen Wörter und Aufgaben deshalb selbst auf. Bücher des African Storybook gibt es auch auf Französisch und Portugiesisch, wenn die Schule diese Sprachen nutzt. Schulen, deren **Land** Gambia ist, bekommen unter **Schuladmin → Lehrplan** den Rahmen **Gambia – Learning Achievement Targets, Lower Basic** ([Lehrplan](curriculum.de.md#the-gambia-lower-basic-learning-achievement-targets)).

**1.43.0:** **🌍 African Storybook** ([Bücher des African Storybook](african-storybook.de.md)): Das Personal kann unter **📚 Bücher** 227 englische Bilderbücher aus dem African Storybook hinzufügen, in jedem Land. Der Server der Schule holt jedes Buch beim Hinzufügen von GitHub (nur die Anfrage nach den Dateien der Geschichte, keine personenbezogenen Daten) und prüft jede Datei; die Bilder werden dann auf Ihrem Server gespeichert. **Verwaltung → Funktionen → 📚 Lesebücher** schaltet Bücher wie bisher aus.

**1.42.0:** **📶 Wenig Daten und offline** ([Wenig Daten und offline](low-data.de.md)). **Verwaltung → Einstellungen → Schule → Datensparmodus auf allen Geräten** sorgt dafür, dass Bilder und Videos auf allen Geräten der Schule erst beim Antippen geladen werden; jede Person kann für ihr eigenes Gerät etwas anderes wählen. Eltern und Personal können die Seiten, die sie öffnen, auf ihrem eigenen Gerät behalten und ohne Verbindung lesen, und Leserinnen und Leser können Bücher aus öffentlichen Sammlungen behalten; **Verwaltung → Funktionen → 📴 Lesen ohne Verbindung** schaltet das aus. Nichts davon wird auf dem Server gespeichert.

**1.41.0:** **🔳 QR-Codes** ([QR-Codes](qr.de.md)) für das Personal: Links, WLAN, Kontakte und E-Mails, viele Codes aus einer Liste, A4-Etikettenbögen und Thermo-Etiketten. Das Werkzeug läuft auf dem Gerät und speichert nichts; **Verwaltung → Funktionen** schaltet es aus.

**🚪 Räume und Ausstattung** (1.26.0, Verwaltung → Funktionen, standardmäßig an): Das Personal bucht Räume und Ausstattung; bestimmen Sie unter **🚪 Räume → Verwalten** die **Raumverwaltung**, die Räume anlegt (mit Foto, Beschreibung oder nur einem Namen), die Stunden und Schließtage der Schule festlegt, Anfragen freigibt und die **Nutzungskarte** der gefragtesten Räume, Tage und Stunden sieht. Siehe [Räume und Ausstattung](rooms.de.md).

**🎬 Sichere Videos** (1.26.0): YouTube- und Vimeo-Links werden vom Server geprüft und spielen nur den gewählten Teil ab; jedes Video braucht das Häkchen „Ich habe es ganz angesehen“ eines Mitglieds des Personals, bevor Kinder es sehen (Videos, die schon vor Version 1.26.0 geteilt wurden, gelten als von der Person angehakt, die sie hinzugefügt hat). Die Seite darf nur youtube-nocookie.com und player.vimeo.com einbetten. Siehe Anleitung für Lehrkräfte.

**▶️ YouTube- und Vimeo-Links** (1.34.1, Verwaltung → Funktionen, standardmäßig an): Bevor ein Kind auf Abspielen drückt, steht auf dem Videobild *„Beim Abspielen wird eine Verbindung zu YouTube (Google) hergestellt. Es kann Werbung erscheinen.“* (oder Vimeo), denn das Abspielen lädt den Player dieser Website auf das Gerät des Kindes, die dort Daten speichern und vom Eigentümer des Videos gewählte Werbung zeigen kann. Schalten Sie dies aus, um **nur die eigenen Videodateien Ihrer Schule** zu nutzen: Kinder sehen dann keine YouTube- oder Vimeo-Videos, das Personal kann keine neuen Links hinzufügen, und bereits hinzugefügte Links bleiben gekennzeichnet erhalten, bis die Funktion wieder eingeschaltet wird. Für die jüngsten Klassen sind Dateien die sicherere Wahl.

**Vertretung** (1.25.0): Gibt eine Klassenlehrkraft eine Vertretung, bekommen die Admins der Schule eine E-Mail mit wer, welche Klasse und den Daten und können sie unter **Vertretungen** beenden.

**Einrichtung**: Seit Version 1.24.0 fragt der Einrichtungsassistent, wo Klassen-QR-Codes genutzt werden dürfen (nur im Netz der Schule oder überall), und schlägt das Netz vor, in dem der Computer ist. Dieselbe Einstellung steht unter Verwaltung → Schuleinstellungen.

## 6e. Kinderansicht (1.17.0)

Jedes Mitglied des Personals mit einer Klasse, Admins eingeschlossen, kann oben **Ansicht als ▾ → 🧒 Kind** wählen oder auf der Klassenseite auf **🧒 Kinderansicht** tippen (1.18.0: oder **👪 Familienansicht** oder **📺 An der Tafel**), um eine Klasse so zu sehen, wie ihre Kinder (oder Familien) sie sehen, über das **Testkind** der Klasse (🧪). Es hat keine Familie, keine Anmeldebilder und keine Karte, erscheint nie auf dem Klassen-QR-Code, unter **Kinder**, bei den Entscheidungen der Eltern oder in den Zählungen und wird von Importen und vom Schuljahresende ausgenommen. Es wird mit seiner Klasse gelöscht. Seine Arbeiten erscheinen in der Freigabeliste, im Notenbuch und im Klassennest, damit Lehrkräfte Aufgaben testen können; Familien sehen sie nie. Jeder Wechsel wird im Aktivitätsprotokoll vermerkt.

## 7. Das Schuljahresende

**Verwaltung → Daten und Schuljahresende**

- Am eingestellten Datum führt der Server das Schuljahresende nachts automatisch aus. Sie können auch **Schuljahresende jetzt ausführen** wählen und `YEAR END` eintippen.
- Die Arbeiten jedes Kindes werden in ein **Hatch-Paket** gepackt, ein ZIP, das sich in jedem Browser öffnet, auch ohne Verbindung, in allen sechs Sprachen.
- Jeder verknüpfte Elternteil bekommt einen privaten Link per E-Mail in seiner Sprache und Erinnerungen 7 Tage und 1 Tag vor Ablauf.
- Läuft der Link ab, werden Konto, Arbeiten, Dateien, Quizergebnisse und Paket des Kindes gelöscht. Das **Löschprotokoll** behält nur Zahlen, nie Namen.
- Mit Weiterführung werden nur Kinder gepackt, die die Schule verlassen. Markieren Sie ein Kind, das im Lauf des Jahres geht, mit **Abgang: Hatch-Paket senden**.
- Stellen Sie danach das Datum für das nächste Jahr ein, um neu zu beginnen.

## 8. Aktivitätsprotokoll und Sicherungen

Das **Aktivitätsprotokoll** zeigt 12 Monate lang, wer was getan hat (Anmeldungen, Änderungen, Exporte, Einsichtnahme in Nachrichten durch die Verwaltung). Sicherungen der Datenbank und der hochgeladenen Dateien sind verschlüsselt und werden so viele Tage aufbewahrt, wie der Betreiber des Servers gewählt hat; hochgeladene Dateien sind auch auf dem Server selbst verschlüsselt (1.9.0). Siehe [Sicherungen](../install/backups.md) (auf Englisch) und **Verwaltung → Zustand**.

## 9. Bevor Sie mit den Kindern beginnen – Prüfliste

Die vollständige Liste mit Begründungen steht in [DSGVO-Konformität](../legal/compliance.de.md).

- [ ] Zwei-Schritt-Anmeldung eingeschaltet für jeden Admin, jede Kinderschutzbeauftragte und jeden Verantwortlichen für Förderpläne (Verwaltung → Schuleinstellungen → Zwei-Schritt-Anmeldung zeigt, wer fehlt)
- [ ] Klassen-QR-Codes auf das Netz der Schule beschränkt
- [ ] Impressum und (staatliche Schulen) Erklärung zur Barrierefreiheit veröffentlicht
- [ ] Schuleinstellungen vollständig, Datenschutzhinweise veröffentlicht und verlinkt
- [ ] Verarbeitungsverzeichnis und Datenschutz-Folgenabschätzung ausgefüllt (Vorlagen in `docs/legal/`)
- [ ] Vertrag nach Artikel 28 unterschrieben, wenn jemand anderes den Server hostet
- [ ] Kinderschutzbeauftragte·r bestimmt
- [ ] E-Mail funktioniert (schicken Sie sich eine Einladung)
- [ ] Sicherungen getestet: **Verwaltung → Zustand → Jetzt einen Wiederherstellungstest starten** zeigt ✅, und der Sicherungsordner wird an einen anderen Ort kopiert
- [ ] Eltern informiert: **Verwaltung → Elternbrief** in den Sprachen der Familien gedruckt (und, wenn Sie Papier nutzen, das [Formular für die Entscheidungen der Eltern](../legal/image-consent.md)); Link zu den Datenschutzhinweisen in den Schuleinstellungen eingetragen
- [ ] **Verwaltung → Entscheidungen der Eltern** mit Ihrer Datenschutzbeauftragten geprüft (siehe [Entscheidungen der Eltern](../admin/consent.md))
