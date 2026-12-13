<!-- translated from rooms.md, sha256 86e8834c9d35 -->
# Räume und Ausstattung

*Neu in Version 1.26.0.* Das Personal bucht die Räume und die Ausstattung der Schule – die Turnhalle, den Computerraum, den iPad-Wagen, die Bee-Bots – nach Stunden oder zu beliebigen Zeiten, einmal oder jede Woche. Die Raumverwaltung sieht eine **Nutzungskarte**: welche Räume und Geräte am gefragtesten sind, an welchen Tagen und in welchen Stunden, und wie oft jemand etwas wollte und es nicht bekam. Kinder und Familien sehen davon nichts.

Die Idee stammt aus Raumbuchungssystemen für Schulen wie Tes Room Booking. Dyson Nestbox hat keine Verbindung zu Tes und nutzt nichts von dessen Code.

## Buchen

**🚪 Räume** im Menü zeigt **heute**: alle Räume und Geräte an der Seite, die Stunden der Schule oben. Tippen Sie auf **＋** in einem freien Feld oder auf **＋ Buchen**:

- **Raum oder Ausstattung**, den **Tag** und eine **Stunde** – oder *Andere Zeiten …* für einen beliebigen Beginn und ein beliebiges Ende an diesem Tag.
- **Wie viele** (bei Ausstattung mit mehreren Stück: 12 der 24 iPads – eine andere Klasse kann die anderen 12 buchen).
- **Wofür**, die **Klasse** (eine Ihrer Klassen), eine **Notiz**.
- **Wiederholen**: jede Woche, alle zwei Wochen oder jeden Schultag, **bis** zu einem Datum (höchstens 80 Termine). Schließtage werden übersprungen und aufgelistet.
- **Mir am Vortag eine Erinnerung per E-Mail schicken.**

Ist es **schon belegt**, wird für diesen Tag nichts gebucht, und Dyson Nestbox schlägt bis zu drei freie Räume **derselben Art** vor (einen anderen Computerraum) – ein Tippen bucht einen davon. Eine Buchung, die freigegeben werden muss, hält den Raum, bis die Raumverwaltung entscheidet.

Tippen Sie auf eine Buchung, um zu sehen, wer sie gemacht hat. Ihre eigenen Buchungen können Sie ändern (wofür, Notiz, Erinnerung) oder **absagen** – einen Termin oder diesen und alle späteren der Reihe. **Meine Buchungen** listet alles, was ansteht. Tippen Sie auf den Namen eines Raums, um sein Foto, seine Beschreibung, seine Regeln und seine **Woche** zu sehen.

Ihre Buchungen stehen auch im Kalender Ihres Telefons, wenn Sie den privaten Kalenderlink nutzen (**📅 Kalender → Telefonkalender**); eine Buchung, die auf Freigabe wartet, beginnt mit *(?)*.

## Regeln für einen Raum oder ein Gerät

Die Raumverwaltung kann für jeden Raum und jedes Gerät festlegen:

- **Freigabe nötig** – Buchungen warten (⏳), bis die Raumverwaltung ja oder nein sagt. Die Raumverwaltung bekommt eine E-Mail; wer gefragt hat, bekommt eine mit der Antwort und dem Grund.
- **Höchstens so viele Wochen im Voraus.**
- **Stunden pro Woche je Person.**
- **Nur dieses Personal darf buchen** (den Naturwissenschafts-Wagen für das Naturwissenschafts-Team).

Für Raumverwaltung und Admins gelten die Grenzen nicht.

## Raumverwaltung

Admins bestimmen sie unter **🚪 Räume → Verwalten → Raumverwaltung**; Admins gehören immer dazu. Die Raumverwaltung:

- **legt Räume und Ausstattung an** – ein Name genügt; wenn Sie möchten, fügen Sie eine Art hinzu (Räume derselben Art werden vorgeschlagen, wenn einer belegt ist), ein Gebäude, Plätze, wie viele Stück es gibt, eine **Beschreibung** und ein **Foto**. Aus Fotos werden die Standortdaten entfernt, und nur das Personal kann sie öffnen. Nehmen Sie das Häkchen bei *Buchbar* weg, um etwas auszublenden, ohne seine Geschichte zu verlieren.
- legt **den Schultag** fest – die Stunden, nach denen das Personal bucht (Häkchen weg an einem Tag, an dem eine Stunde nicht stattfindet, etwa am Mittwochnachmittag). Ohne Stunden bucht das Personal nach Uhrzeit.
- trägt **Schließtage** ein – Ferien für die ganze Schule oder einen Raum, der gestrichen wird. Wiederholte Buchungen überspringen sie; wer an diesen Tagen schon gebucht hatte, bekommt eine E-Mail.
- sagt ja oder nein zu **Anfragen** und kann jede Buchung absagen (die Person bekommt eine E-Mail, mit Ihrer Nachricht, wenn Sie eine schreiben).

## Die Nutzungskarte

**🚪 Räume → Nutzung** (Raumverwaltung und Admins). Wählen Sie die Daten (zu Beginn die letzten 12 Wochen), Räume oder Ausstattung, und einen Raum oder alle zusammen.

- **Wann ist am meisten los?** – ein Feld für jeden Wochentag und jede Stunde. Je dunkler das Feld, desto mehr war diese Stunde an diesem Wochentag im gewählten Zeitraum gebucht (bei Ausstattung: wie viele Stück). In jedem Feld steht der Prozentsatz. **⚠ 3** heißt: Dreimal wollte jemand es zu dieser Zeit und bekam es nicht.
- **Am meisten genutzt** – jeder Raum und jedes Gerät mit dem Anteil der Schulzeit, in dem es gebucht war, den Stunden, der Zahl der Buchungen, wie oft jemand **abgewiesen** wurde, weil es belegt war, und wie viele Anfragen **nicht angenommen** wurden.
- **Nichts frei** – Zeiten, zu denen das Personal einen freien Raum einer Art suchte und alle belegt waren.
- **Tabelle (CSV)** mit denselben Zahlen.

Nutzen Sie sie, um zu sehen, wo sich eine Ausgabe lohnt: ein zweiter iPad-Wagen, ein weiterer Computerraum am Dienstagvormittag oder ein Raum, den niemand bucht.

## Mängel (1.27.0)

Etwas ist kaputt? **🔧 Mangel melden** (auf der Seite eines Raums oder unter **🚪 Räume → Mängel**): Wählen Sie den Raum oder das Gerät, sagen Sie, was nicht stimmt, fügen Sie ein Foto hinzu, wenn es hilft, und haken Sie **Außer Betrieb** an, wenn niemand es buchen soll – bei Ausstattung sagen Sie, wie viele Stück außer Betrieb sind (2 der 24 iPads). Räume außer Betrieb können nicht gebucht werden, und kaputte Geräte werden von der buchbaren Zahl abgezogen, bis der Mangel geschlossen ist.

**Hausmeister** (von den Admins unter **Verwalten → Raumverwaltung** bestimmt) und die Raumverwaltung bekommen eine E-Mail, sehen **Mängel**, wählen, wer repariert, setzen **Wird repariert**, **Repariert** oder **Ohne Reparatur geschlossen** und fügen Notizen hinzu. Wer den Mangel gemeldet hat, bekommt beim Schließen eine E-Mail mit den Notizen. Erledigt sich etwas von selbst, kann die meldende Person auf **Es funktioniert wieder** tippen. Geschlossene Mängel werden ein Jahr aufbewahrt.

## Was aufbewahrt wird

Die Buchung (Raum, Zeiten, wer, wofür, Klasse, Notiz) und, für die Nutzungskarte, die Zeiten, zu denen jemand abgewiesen wurde (der Raum und die Zeit, nicht wer). Beides wird **ein Jahr nach dem Tag** gelöscht. Die ganze Funktion ausschalten unter **Verwaltung → Funktionen → 🚪 Räume und Ausstattung**.
