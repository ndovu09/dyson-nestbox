<!-- translated from risks.md, sha256 7cb82785ce96 -->
# Gefährdungsbeurteilungen {#risk-assessments}

*Neu in Version 1.40.0.* Das Personal schreibt eine Gefährdungsbeurteilung für ein Gerät oder eine Aktivität. Sie durchläuft die **Freigabekette** Ihrer Schule, zum Beispiel Sicherheitsbeauftragte → Schulleitung. Alle lesen die freigegebene Fassung, zum Beispiel über ein QR-Etikett am Gerät, und bestätigen, dass sie sie gelesen haben. Bevor eine Beurteilung abläuft, werden die Verfasserin oder der Verfasser und die Sicherheitsbeauftragten benachrichtigt, damit sie sie ändern und erneuern.

## Eine schreiben {#writing-one}

**⚠️ Gefährdungsbeurteilungen → Neue Gefährdungsbeurteilung.** Alle Mitarbeitenden können eine schreiben.

- **Gerät und Verantwortung:** der Name, der Raum, die verantwortliche Person und was das Personal können muss, bevor es das Gerät benutzt.
- **Wer es benutzen darf:** nur Erwachsene, Kinder unter direkter Aufsicht oder Kinder allein ab einem festgelegten Alter.
- **Gefährdungen und Schutzmaßnahmen:** Fügen Sie jede Gefährdung hinzu und was dagegen getan wird, eine Maßnahme pro Zeile. **Eine häufige Gefährdung hinzufügen…** bietet neun übliche Werkstattgefährdungen mit Maßnahmen als Ausgangspunkt.
- **Bewertung:** Schweregrad (A, 1 bis 5) × Wahrscheinlichkeit (B, 1 bis 5) = Risikobewertung (C), mit den geltenden Schutzmaßnahmen.

| Bewertung | Bedeutung |
|---|---|
| 16–25 | **Stopp!** Nicht beginnen, bis das Risiko beherrscht ist. Die Seite zeigt STOPP – nicht benutzen. |
| 10–15 | Hohes Risiko: sofort handeln. |
| 6–9 | Mittleres Risiko: Maßnahmen verschärfen. |
| 3–5 | Geringes Risiko. |
| 1–2 | Minimales Risiko. |

- **Notfallmaßnahmen, Hinweise und Überprüfung:** der Notausschalter, Verschütten und Verbrennungen, Erste Hilfe und wie oft überprüft wird (alle 6 Monate, jedes Jahr oder alle 2 Jahre).

**Als Entwurf speichern** behält sie für Sie. **Speichern und zur Freigabe senden** schickt sie durch die Kette. Fehlt etwas, nennt die Seite es.

## Freigabe {#approval}

In jedem Schritt öffnet eine der benannten Personen die Beurteilung und tippt auf **✅ Freigeben** oder **↩ Mit Kommentar zurückschicken**. Sie bekommt eine E-Mail, wenn sie an der Reihe ist, und die Liste zeigt **Wartet auf Ihre Freigabe**.

- Zurückgeschickt: Die Verfasserin oder der Verfasser sieht den Kommentar, ändert den Text und sendet ihn erneut.
- Solange sie wartet, kann man sie **zurücknehmen**, um sie zu ändern.
- Nach dem letzten Schritt ist sie **Freigegeben** und gilt. Die Verfasserin oder der Verfasser wird benachrichtigt.
- **Eine Änderung nach der Freigabe** erzeugt eine Arbeitsfassung. Die freigegebene Fassung gilt weiter, bis die Arbeitsfassung die Kette durchlaufen hat.
- Wer eine Beurteilung geschrieben hat, gibt sie nicht selbst frei, wenn für den Schritt jemand anderes benannt ist.

## Lesen und bestätigen {#reading-and-confirming}

Kinder, Eltern und Personal sehen nur freigegebene Beurteilungen. **Ich habe diese Gefährdungsbeurteilung gelesen und verstanden und halte die Schutzmaßnahmen ein** speichert die Person und das Datum für diese Fassung. Eine neue Fassung wird erneut bestätigt. Wer eine Beurteilung betreut, sieht **Wer sie gelesen hat** und kann die Liste herunterladen.

**🏷 QR-Etikett** druckt ein Etikett für das Gerät. Das Scannen öffnet die Beurteilung. Man meldet sich zuerst an, außer der Admin hat das Lesen ohne Anmeldung erlaubt.

## Bevor sie abläuft {#before-it-runs-out}

Die Verfasserin oder der Verfasser und die Sicherheitsbeauftragten bekommen einen Hinweis **30 Tage vorher, 7 Tage vorher und am Tag** der fälligen Überprüfung. Die Liste zeigt **Läuft bald ab: prüfen und erneuern**.

- **🔁 Nichts hat sich geändert: erneuern** gibt demselben Text das heutige Datum und ein neues Überprüfungsdatum und schickt ihn erneut durch die Kette.
- **✏️ Bearbeiten** ändert sie zuerst.
- Bis die neue Fassung freigegeben ist, gilt die alte weiter, und die Seite sagt, dass die Überprüfung überfällig ist.

## Für Admins: die Freigabekette {#for-admins-the-approval-chain}

**Gefährdungsbeurteilungen → ⚙ Freigabekette.**

- Eine neue Schule beginnt mit **Sicherheitsbeauftragte → Schulleitung**, ohne benannte Personen. Bis Sie Personen benennen, gibt ein Admin jeden Schritt frei.
- Für jeden Schritt: sein Name, die Personen, die freigeben dürfen (eine genügt), und ob sie **Sicherheitsbeauftragte** sind. Sicherheitsbeauftragte werden benachrichtigt, wenn eine Beurteilung bald abläuft, und können jede Beurteilung ändern und erneuern.
- Schritte hinzufügen, entfernen und umordnen. Ohne Schritte gilt eine Beurteilung, sobald sie gesendet wird.
- Bereits gesendete Beurteilungen behalten die Kette, mit der sie gesendet wurden.
- **Lesen ohne Anmeldung** ist zunächst aus. Eingeschaltet liest jede Person, die ein Etikett scannt, den freigegebenen Text. Entwürfe, der Verlauf und die Liste der Leserinnen und Leser werden nie gezeigt. Der freigegebene Text enthält die **verantwortliche Person** so, wie Sie sie eingetragen haben: Eine Funktion („Fachleitung Naturwissenschaften“) genügt; seit 1.47.0 wird dieses Feld nicht mehr mit Ihrem Namen vorbelegt.
- **Importieren** übernimmt die gespeicherten Dateien (.json) des früheren Werkzeugs für Gefährdungsbeurteilungen. Jede behält ihren Link, ihre Daten und ihre Bewertungen. Die früheren Unterschriftenlisten werden nicht importiert.
- **Verwaltung → Funktionen** schaltet Gefährdungsbeurteilungen aus. Es wird nichts gelöscht.

## Was aufbewahrt wird {#what-is-kept}

Die Beurteilungen, wer jeden Schritt wann freigegeben hat und wer das Lesen welcher Fassung bestätigt hat. Es wird keine IP-Adresse gespeichert. Ein Admin kann eine Beurteilung mit ihrem Verlauf löschen; eine archivierte Beurteilung bleibt erhalten, wird aber nicht mehr gezeigt.
