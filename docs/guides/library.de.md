<!-- translated from library.md, sha256 549852946dc9 -->
# Die Schulbibliothek

*Neu in Version 1.20.0; Selbstausleihe-Station und Reservierungen neu in Version 1.21.0.* Die **Schulbibliothek** verleiht die gedruckten Bücher aus den Regalen der Schule. Bibliothekarinnen und Bibliothekare verleihen Bücher an der Ausleihe und nehmen sie zurück, fügen Bücher hinzu, indem sie die ISBN scannen, drucken Strichcode-Etiketten, Leseausweise und Strichcode-Listen der Klassen und geben die Meinungen der Kinder frei. Die Kinder können Bücher auch selbst an einer **Selbstausleihe-Station** ausleihen und zurückgeben – einem Bibliothekscomputer, der sonst nichts kann. Die Kinder sehen die Bücher, die sie haben und gelesen haben, **reservieren** Bücher und schreiben Meinungen. Die Familien sehen auf der Seite ihres Kindes, welche Bibliotheksbücher zu Hause sind, welche reserviert sind und welche das Kind schon gelesen hat.

Sie ist getrennt von den **Büchern** (Lesebücher, die die Kinder am Bildschirm lesen) und von der **Aufgabenbibliothek** (Aufgaben und Quizze, die Lehrkräfte teilen).

## Wer was darf

| | Bibliothek (Admins und Personal, das als Bibliothekar·in markiert ist) | Anderes Personal | Kinder | Familien |
|---|---|---|---|---|
| Bücher durchsehen, freigegebene Meinungen lesen | ✓ | ✓ | ✓ (Bücher mit einem Exemplar) | aus den Büchern ihres Kindes |
| Verleihen und zurücknehmen, Bücher hinzufügen und bearbeiten, Etiketten und Ausweise drucken | ✓ | – | – | – |
| Meinungen freigeben, importieren und exportieren, Einstellungen | ✓ | – | – | – |
| Eine Meinung schreiben | ✓ (sofort sichtbar) | ✓ (erst freigegeben) | ✓ (erst freigegeben) | – |
| Ein Buch reservieren | ✓ | ✓ | ✓ | sehen die ihres Kindes |
| Ausleihen sehen | die aller | – | die eigenen | die ihres Kindes |
| Selbstausleihe-Station starten und beenden, die Geschichte einer Leserin oder eines Lesers sehen | ✓ | – | – | – |
| Die Selbstausleihe-Station nutzen | – | – | ✓ (ohne Anmeldung) | – |

**Verwaltung → Personal → (ein Mitglied des Personals) → Bibliothekar·in** macht jemanden zur Bibliothekarin oder zum Bibliothekar. Admins sind es immer. **Verwaltung → Funktionen → Schulbibliothek** schaltet die ganze Bibliothek ein und aus.

## Erste Schritte

1. **Einstellungen** (Schulbibliothek → ⚙️ Einstellungen): wie viele Tage ein Buch zu Hause bleiben darf (14), wie viele Bücher ein Kind gleichzeitig haben darf (2), wie oft eine Ausleihe verlängert werden darf, ob Kinder ihre Bücher selbst verlängern dürfen, wie viele Bücher ein Kind gleichzeitig reservieren darf (3; 0 schaltet Reservierungen aus), wie viele Tage ein reserviertes Buch auf dem Stapel wartet (7), ob Familien gebeten werden, verlorene Bücher zu bezahlen (und eine Bearbeitungsgebühr), wo ISBNs nachgeschlagen werden und wie neue Etiketten nummeriert werden (B00001, B00002 …).
2. **Bringen Sie Ihre Bücher ins System**, entweder:
   - **aus Ihrem alten System** (Reading Cloud oder ein anderes): siehe *Import* unten; oder
   - **einzeln**: Bücher → **＋ Buch hinzufügen**, scannen Sie die ISBN auf der Rückseite des Buchs (oder tippen Sie sie ein). Dyson-Nestbox schlägt das Buch nach und füllt Titel, Autor·in, Verlag, Jahr, Seiten, Beschreibung, Preis und Umschlag aus. Prüfen Sie die Angaben, wählen Sie die Zahl der Exemplare und speichern Sie. Ein Buch ohne ISBN (oder eines, das kein Katalog kennt) wird eingetippt. Siehe *Wo Bücher nachgeschlagen werden* unten.
3. **Etiketten**: Jedes Exemplar braucht einen Strichcode. Haben Ihre Bücher schon Etiketten aus dem alten System, scannen Sie sie unter *Oder: Strichcodes schon auf den Büchern* (oder importieren Sie sie). Sonst nummeriert Dyson-Nestbox die Exemplare, und Sie drucken **🏷️ Etiketten** (Code 39, den jeder USB-Scanner liest) und kleben sie innen in den Umschlag.
4. **Strichcode-Listen der Klassen oder Leseausweise**: 🧒 Leser:innen → eine Klasse wählen → **🖨️ Strichcode-Liste der Klasse drucken** (ein Blatt pro Klasse, der Name jedes Kindes neben seinem Strichcode – bewahren Sie sie an der Station auf), oder Bücher → **🪪 Leseausweise** für einen Ausweis pro Kind. Beide zeigen dieselben Strichcodes, ein Kind kann also das eine oder das andere nutzen. Wird einer an der Ausleihe oder der Station gescannt, ist das Kind gewählt. Ohne sie kann die Bibliothek an der Ausleihe den Namen eintippen oder aus der Klassenliste wählen.

## An der Ausleihe

**Schulbibliothek → 🛎️ Ausleihe.** Ein USB-Strichcode-Scanner funktioniert wie eine Tastatur: Einmal in das Feld klicken und scannen. Auf einem Tablet oder Telefon liest **📷 Kamera** Strichcodes mit der Kamera (mit dem Leser des Browsers, wo es einen gibt, sonst mit dem Leser von Dyson-Nestbox für ISBNs und die eigenen Etiketten – er funktioniert auch auf iPads).

**Bücher ausleihen:** Scannen Sie den Ausweis des Kindes (oder tippen Sie den Namen ein oder wählen Sie es aus einer Klasse), dann jedes Buch. Sie können das Etikett des Buchs oder seine ISBN scannen: Mit der ISBN wird ein Exemplar aus dem Regal ausgeliehen. Dyson-Nestbox warnt – und lässt Sie weitermachen –, wenn ein Kind schon so viele Bücher hat wie erlaubt, wenn ein Exemplar noch an jemand anderen ausgeliehen ist (es wird dort zuerst zurückgenommen) oder wenn ein Exemplar als verloren oder beschädigt markiert ist. Das Rückgabedatum ergibt sich aus den Einstellungen; ein Samstag oder Sonntag wird auf den Montag verschoben. Für eine einzelne Ausleihe ändern Sie es mit *Zurück bis*.

**Bücher zurücknehmen:** Tippen Sie auf **↩ Bücher zurücknehmen** und scannen Sie jedes Buch. Überfällige Bücher werden markiert. **Nächste Person** leert die Ausleihe für das nächste Kind.

## Die Selbstausleihe-Station

Die Kinder betreiben die Bibliothek selbst, wie mit dem Selbstausleihe-Bildschirm von Reading Cloud:

- **Um ein Buch zurückzugeben**, scannen sie es. Der Bildschirm bedankt sich (und sagt freundlich, wenn es zu spät war).
- **Um ein Buch auszuleihen**, scannen sie das Buch und dann **ihren Namen auf der Strichcode-Liste der Klasse** (oder ihren Leseausweis). Der Bildschirm zeigt das Rückgabedatum. Ein Kind kann auch zuerst seinen Namen und dann die Bücher scannen.
- **Ein reserviertes Buch**: Hat jemand das Buch reserviert – oder liegt das Exemplar für jemand anderen auf dem Reservierungsstapel –, wird es **nicht ausgeliehen**. Der Bildschirm sagt *Dieses Buch ist reserviert – leg es bitte auf den Reservierungsstapel*. Wartet jemand auf ein zurückgegebenes Buch, sagt der Bildschirm dasselbe, sodass es gleich auf den Stapel kommt.
- **Leseausweise** (1.25.0): Die Ausweisnummern sind zufällig – „N“, acht Ziffern und eine Prüfziffer –, damit niemand an der Station die Nummer eines anderen Kindes erraten und in dessen Namen ausleihen kann. Ausweise von vor Version 1.25.0 („P00042“) haben beim Update des Servers neue Nummern bekommen: **Drucken Sie die Ausweise und die Strichcode-Listen der Klassen neu**. Importierte Nummern (zum Beispiel aus Reading Cloud) können ebenfalls leicht zu erraten sein: Die Seite der Ausweise warnt und bietet **🔀 Diesen Karten neue Nummern geben** an. Die Station verleiht nur an einen Namen, der kurz vorher an dieser Station gescannt wurde, und wird nach zehn unbekannten Codes in einer Minute langsamer.
- Ein Kind, das schon so viele Bücher hat wie erlaubt, wird gebeten, zuerst eines zurückzubringen; ein als verloren markiertes Exemplar oder ein Strichcode, den die Bibliothek nicht kennt, geht an die Bibliothekarin oder den Bibliothekar.

Der Bildschirm ist groß, hat Töne für „fertig“ und „schau“ und Knöpfe für English, Français, Deutsch und Lëtzebuergesch. **📷 Kamera** funktioniert auf einem Tablet ohne Scanner. Einige Sekunden nach jedem Scan (eine halbe Minute, sobald ein Name gescannt ist) geht er zurück zum Anfang, damit das nächste Kind die Bücher des vorigen nicht sieht.

**Am Morgen starten** (🖥️ Selbstausleihe):

1. Melden Sie sich am Bibliothekscomputer als Bibliothekar·in an und öffnen Sie **Schulbibliothek → 🖥️ Selbstausleihe**. **👀 Zuerst hier ausprobieren** zeigt die Station mit Ihrer eigenen Anmeldung, zum Ausprobieren.
2. Geben Sie dem Computer einen Namen, wählen Sie eine **PIN** (4 bis 8 Ziffern) und wie lange die Station läuft (*bis heute Abend* oder 5 Tage), dann **Station auf diesem Computer starten**.
3. Ihre Anmeldung auf diesem Computer endet sofort. Der Computer hat jetzt nur noch einen **Stationsausweis**: Er kann Bücher verleihen und zurücknehmen und einem Kind seine eigenen Bücher zeigen, wenn es seinen Namen scannt – sonst nichts. Er kann keine andere Seite von Dyson-Nestbox öffnen, keine Arbeiten von Kindern, keine Nachrichten, nicht den Katalog und nicht die Einstellungen. Ein Kind, das den Computer findet, kommt nirgendwohin.

**Beenden**: Tippen Sie auf 🔒 und geben Sie die PIN ein (nach 5 Fehlversuchen ist sie 10 Minuten gesperrt), oder tippen Sie unter *Laufende Stationen* auf **Stopp** neben ihr, von jedem Bibliothekscomputer aus – nützlich, wenn die PIN vergessen wurde. Sie endet von selbst um Mitternacht (oder nach den gewählten Tagen). Für einen Bibliothekscomputer, der nur die Station zeigen soll, öffnen Sie den Browser im Kioskmodus (zum Beispiel Chrome mit `--kiosk`).

## Reservierungen

Ein Kind (oder ein Mitglied des Personals) öffnet ein Buch unter *Ein Buch finden* und tippt auf **Dieses Buch reservieren**. Es sieht seinen Platz in der Warteschlange unter *Von mir reservierte Bücher* und kann die Reservierung zurücknehmen.

- Sind alle Exemplare ausgeliehen, kommt das **nächste zurückgegebene Exemplar** – an der Ausleihe oder an der Station – auf den **Reservierungsstapel** für die erste wartende Person. Der Bildschirm sagt das, und die Familie bekommt eine E-Mail: *Ein Buch wartet in der Bibliothek*.
- Steht ein Exemplar im Regal, erscheint es unter **📥 Reservierungen → Ausstehend** mit **Im Regal – zur Seite legen**: Nehmen Sie es aus dem Regal und tippen Sie auf den Knopf. Bis dahin wird ein Kind, das dieses Exemplar an der Station scannt, gebeten, es auf den Reservierungsstapel zu legen.
- Leiht das Kind das Buch aus (an der Station oder an der Ausleihe gescannt), ist die Reservierung erledigt. Ein Buch, das nicht innerhalb der eingestellten Tage abgeholt wird, geht an die nächste wartende Person oder zurück ins Regal.
- An der Ausleihe kann die Bibliothek ein reserviertes Buch nach einer Warnung trotzdem an jemand anderen verleihen; wer es reserviert hatte, wartet dann wieder.

**📥 Reservierungen** zeigt den Stapel (welches Exemplar, für wen, seit wann) und alle Wartenden, mit **Abbrechen**.

## Leser:innen und ihre Geschichte

**🧒 Leser:innen** listet die Kinder einer Klasse mit der Zahl der Bücher, die sie jetzt haben, gelesen und reserviert haben, und druckt die Strichcode-Liste der Klasse. Klicken Sie auf einen Namen für **alles, was dieses Kind ausgeliehen hat** (mit Daten), seine Meinungen und seine Reservierungen. Familien sehen dasselbe für ihr eigenes Kind.

## Ausgeliehen, überfällige Bücher und Erinnerungen

**📅 Ausgeliehen** listet überfällige Bücher, alle ausgeliehenen Bücher und zurückgebrachte Bücher, für die ganze Schule oder eine Klasse, mit **Verlängern** und **Zurücknehmen**. **✉️ Familien erinnern** schickt den Familien von Kindern mit überfälligen Büchern eine kurze Nachricht in ihrer Sprache mit ihren üblichen E-Mails (höchstens einmal am Tag pro Buch). **⬇ CSV** lädt die Liste herunter.

Ein verlorenes Exemplar: Tippen Sie neben der Ausleihe auf **📕 Verloren** (oder neben dem Exemplar auf der Seite des Buchs auf **📕 Verloren oder beschädigt**). Das beendet die Ausleihe; die Familie sieht es als verloren. Taucht es wieder auf, scannen Sie es unter *Bücher zurücknehmen*: Es kommt zurück ins Regal.

## Verlorene und beschädigte Bücher: was Familien bezahlen

*Neu in Version 1.22.0.* Jedes Buch kann einen **Preis** haben (was es kostet, es zu ersetzen) – eingetippt, importiert (eine Spalte *Preis* oder der Preis in einem MARC-Datensatz) oder beim Nachschlagen ausgefüllt, wenn ein Katalog einen Preis in Euro angibt. Unter **⚙️ Einstellungen → Verlorene und beschädigte Bücher**:

- **Familien bitten, ein Buch zu bezahlen, das verloren ging, während ihr Kind es hatte** – aus, bis Sie es einschalten. **Prüfen Sie vor dem Einschalten die Regeln Ihrer Schule** (und bei einer öffentlichen Schule die der Gemeinde oder des Ministeriums), ob und wie viel von Familien verlangt werden darf: Dyson-Nestbox hält nur fest und informiert; es nimmt kein Geld ein.
- **Bearbeitungsgebühr zusätzlich** – für jedes verlorene Buch gleich (zum Beispiel 2,50 €); 0 für keine.
- **Preis für Bücher ohne Preis** – wird verwendet, wenn ein Buch keinen Preis hat.

Markieren Sie ein Buch als verloren, zeigt das Fenster Preis, Gebühr und Summe; ändern Sie sie oder nehmen Sie das Häkchen bei *Die Familie um Bezahlung bitten* für dieses eine Buch weg. Bei einem **beschädigten** Buch entscheiden Sie jedes Mal (keine Gebühr, außer Sie tippen eine ein). **💶 Verlorene Bücher → ＋ Eine Familie um Bezahlung bitten** fügt einen Betrag von Hand hinzu, zum Beispiel für ein beschädigt zurückgebrachtes Buch.

- Die Eltern, die **die Rechnungen der Schule bekommen** (Verwaltung → das Kind → Eltern; ist niemand angehakt, jeder Elternteil mit elterlicher Verantwortung), bekommen eine E-Mail in ihrer Sprache und sehen den Betrag auf der Seite ihres Kindes, mit seiner Zusammensetzung. **Das Kind sieht ihn nicht.**
- **Dyson-Nestbox nimmt kein Geld ein.** Die Schule bittet wie gewohnt um Zahlung; unter **💶 Verlorene Bücher** markieren Sie jeden Betrag als **Bezahlt** oder **erlassen** ihn (und machen einen Fehler mit *Rückgängig* ungeschehen). **⬇ CSV** listet alles für die Buchhaltung der Schule.
- **Taucht das Buch wieder auf** und wird es zurück gescannt, wird ein unbezahlter Betrag automatisch storniert. War er schon bezahlt, sagt die Ausleihe das, damit Sie das Geld zurückgeben können.

## Meinungen

Kinder (und Personal) vergeben 1 bis 5 Sterne und schreiben ein paar Worte auf die Seite eines Buchs. **Niemand sonst sieht eine Meinung, bevor die Bibliothek sie freigibt** (⭐ Meinungen → *Zu lesen*). Die Wortprüfung markiert Wörter, die man sich ansehen sollte. Eine kurze Notiz mit Ihrer Entscheidung geht an die Leserin oder den Leser zurück. Freigegebene Meinungen zeigen den Vornamen und das Schuljahr des Kindes – außer das Kind hat *Meinen Namen nicht zeigen* angehakt oder die Familie hat dem Teilen der Arbeiten ihres Kindes nicht zugestimmt; dann steht dort *Ein Kind aus dem 3. Schuljahr*. Eine geänderte Meinung geht zurück an die Bibliothek. Die eigenen Meinungen der Bibliothekarinnen und Bibliothekare werden sofort gezeigt.

## Was Kinder und Familien sehen

- **Kinder:** die Kachel **🏫 Schulbibliothek** → *Meine Bücher*: die Bücher, die sie jetzt haben, mit Rückgabedatum (und *Länger behalten*, wenn erlaubt), *Von mir reservierte Bücher* mit ihrem Platz in der Warteschlange (oder *Wartet in der Bibliothek auf dich*), Bücher zum Bewerten, die Bücher, die sie gelesen haben, ihre Meinungen und ob sie sichtbar sind, und ihr Leseausweis. *Ein Buch finden* durchsucht die Bibliothek und reserviert Bücher.
- **Familien:** auf der Seite ihres Kindes **🏫 Bücher aus der Bibliothek**: die Bücher zu Hause mit Rückgabedatum (überfällige sind markiert), reservierte Bücher, *Schon gelesen* und die Meinungen ihres Kindes. Eine E-Mail sagt ihnen, wenn ein reserviertes Buch wartet.

## Import aus einem anderen System (Reading Cloud und andere)

**⇄ Import und Export → Datei wählen.** Dyson-Nestbox liest:

- **CSV- oder Excel-Dateien** mit beliebigen Spaltennamen. Es rät, welche Spalte Titel, Autor·in, ISBN, Strichcode des Buchs (Zugangsnummer), Signatur, Standort usw. ist, und zeigt den Vorschlag mit den ersten Zeilen. Ändern Sie, was falsch ist, dann **Importieren**. Dateien mit Komma, Semikolon oder Tabulator als Trenner funktionieren; speichern Sie als *CSV UTF-8*, wenn Umlaute und Akzente falsch aussehen.
- **MARC-21-Dateien** (`.mrc`) und **MARCXML**, mit den Exemplaren in Bestandsfeldern (852 $p, 876 $p, 952 $p oder 949 $p). UNIMARC in MARCXchange wird auch gelesen.

Exportieren Sie in Reading Cloud oder Ihrem alten System den **Katalog mit Exemplaren (Strichcodes)** – den Bericht oder Export mit einer Zeile pro Exemplar oder einen MARC-Export mit Bestand. Dieselbe Seite importiert:

- **Zurzeit ausgeliehene Bücher** – wer ausgeliehen hat (Name oder Vor- und Nachname oder Ausweisnummer), Strichcode des Buchs, Ausleih- und Rückgabedatum. Die Kinder werden über den Namen zugeordnet (fügen Sie die Spalte der Klasse hinzu, wenn zwei Kinder gleich heißen).
- **Ausweisnummern** – Vorname, Nachname und Ausweisnummer, damit vorhandene Ausweise weiter funktionieren.

Nichts ändert sich, bevor Sie auf Importieren tippen. Ein Buch, das schon da ist (gleiche ISBN oder gleicher Titel und gleiche Autorschaft), wird nicht doppelt angelegt: Neue Exemplare kommen dazu, und nur seine leeren Angaben werden ausgefüllt. Zeilen, die nicht verwendet werden konnten, werden mit Grund aufgelistet.

## Export

**Bücher und Exemplare (CSV)** (eine Zeile pro Exemplar, das Format, das die meisten Bibliothekssysteme importieren), **MARC 21** und **MARCXML** (mit Bestand in 852), **Ausleihen**, **Meinungen**, **Leseausweise** oder **Alles (ZIP)**. Ausleihen, Meinungen und Ausweise enthalten Namen von Kindern: Bewahren Sie diese Dateien sicher auf und löschen Sie sie, wenn Sie sie nicht mehr brauchen. Jeder Export steht im Aktivitätsprotokoll.

## Wo Bücher nachgeschlagen werden

*1.22.0.* Scannen Sie eine ISBN, fragt der Server der Schule alle in den Einstellungen angehakten Kataloge gleichzeitig:

| Katalog | Gut für | Liefert |
|---|---|---|
| **Open Library** (Internet Archive) | Bücher in allen Sprachen | Angaben, Umschläge, oft eine Beschreibung |
| **Bibliothèque nationale de France** | französische Bücher | genaue Angaben, die Sprache, manchmal eine Zusammenfassung und einen Preis in Euro |
| **Deutsche Nationalbibliothek** | deutsche Bücher | genaue Angaben, einen Preis in Euro |
| **Library of Congress** (neu) | englische Bücher, besonders amerikanische und viele britische Kinderbücher | genaue Angaben, oft eine kurze Zusammenfassung |
| **Google Books** | alles | Titel, Autor·in, Verlag, Jahr und manchmal einen Preis – seit Version 1.25.0 weder Beschreibungen noch Umschläge, weil die API-Bedingungen von Google nicht erlauben, Kopien davon aufzubewahren. Beschreibungen oder Umschläge, die vor Version 1.25.0 von Google übernommen wurden, lassen sich durch Bearbeiten des Buchs ersetzen. |

Der erste Katalog (in der Reihenfolge oben), der eine Angabe kennt, füllt sie aus. **Die Beschreibung** ist die längste in der Sprache des Buchs, damit ein richtiger Klappentext eine einzeilige Notiz schlägt. **Die Umschläge** werden abgerufen, und das größte echte Bild kommt zuerst (Platzhalter fallen weg); die Auswahl zeigt, woher jedes kommt und wie groß es ist. Sie können stattdessen immer noch den Umschlag fotografieren.

Nationalbibliotheken liefern genaue Angaben, aber selten Umschläge oder Klappentexte: Die gehören den Verlagen und werden über Handelsdatenbanken verkauft (Nielsen, VLB, Electre). Der offene Katalog der British Library zieht gerade um und hat im Moment keinen stabilen Dienst; er kann hinzugefügt werden, sobald er einen hat. Ein **Google-Books-API-Schlüssel** (kostenlos bei Google) erlaubt mehr Abfragen pro Tag: Der Admin des Servers setzt `GOOGLE_BOOKS_KEY` (siehe Konfiguration); er wird nie an Browser geschickt.

## Datenschutz

- Um eine ISBN nachzuschlagen, fragt der **Server** der Schule die in den Einstellungen gewählten Kataloge – Open Library, die Bibliothèque nationale de France, die Deutsche Nationalbibliothek, die Library of Congress und Google Books – und schickt **nur die ISBN**. Kein Name, kein Kind, keine Adresse eines Geräts wird gesendet. Umschläge werden auf den Server der Schule kopiert, sodass die Geräte der Kinder Bilder nur von der Schule laden. Nehmen Sie das Häkchen bei einem Katalog in den Einstellungen weg, um ihn nicht mehr zu nutzen.
- Ausleihen und Meinungen werden aufbewahrt, solange das Kind an der Schule ist, und kommen ins **Hatch-Paket** am Schuljahresende. Verlässt ein Kind die Schule, werden seine Meinungen und Reservierungen gelöscht (ein Buch auf dem Stapel für das Kind geht an die nächste Person), und sein Name wird bei jedem noch nicht zurückgebrachten Buch entfernt, sodass die Bibliothek das Exemplar trotzdem findet.
- **Zu zahlende Beträge** für verlorene oder beschädigte Bücher (1.22.0) enthalten das Kind, das Buch, die Beträge und ob sie bezahlt wurden; sie werden von der Bibliothek und den Eltern gesehen, die die Rechnungen der Schule bekommen, stehen im Bibliotheksexport und werden mit dem Konto des Kindes gelöscht – führen Sie die Buchhaltung der Schule außerhalb von Dyson-Nestbox.
- **Reservierungen** enthalten das Buch, das Kind und die Daten; abgeschlossene werden wie Ausleihen als Teil der Bibliotheksgeschichte des Kindes aufbewahrt.
- **Die Selbstausleihe-Station** behält nur einen zufälligen Ausweis in einem Cookie auf diesem Computer (der Server speichert einen Hash davon, den Namen des Computers, wer sie gestartet hat und wann sie zuletzt genutzt wurde). Scannt ein Kind seinen Namen, zeigt sie seinen Vornamen, seine Bücher und die Rückgabedaten – was eine Bibliothekarin an der Ausleihe ihm sagen würde – und geht innerhalb einer halben Minute zurück zum Anfang. Stellen Sie den Bildschirm so auf, dass andere Kinder in der Schlange nicht über die Schulter mitlesen können. Die PIN wird nur als Hash gespeichert.
- Das Verarbeitungsverzeichnis und die Datenschutzhinweise führen die Bibliothek auf (siehe [Rechtliches](../legal/README.md)).
