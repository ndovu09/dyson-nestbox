<!-- translated from qr.md, sha256 53158c3c2da6 -->
# QR-Codes {#qr-codes}

*Neu in Version 1.41.0.* Das Personal erstellt QR-Codes für Links, WLAN, Kontakte und E-Mails, viele auf einmal aus einer Liste, und druckt sie auf Etikettenbögen oder mit einem Etikettendrucker. Öffnen Sie **🔳 QR-Codes** im Menü oder aus dem **Werkzeugkasten für die Klasse**.

Jeder Code entsteht auf Ihrem Gerät. Was Sie eingeben, wird nirgendwohin gesendet, und es wird kein fremder Dienst genutzt.

## Ein Code {#one-code}

Wählen Sie, was der Code enthält:

- **Link / Text:** eine Webadresse, ein Satz oder ein Raumname. Fehlt bei einer Adresse `https://`, bietet die Seite an, es zu ergänzen: Ohne zeigen viele Telefone nur den Text, statt die Seite zu öffnen.
- **WLAN:** der Netzwerkname, die Art der Verschlüsselung und das Passwort. Wer den Code scannt, ist im Netz: Nutzen Sie ihn für ein Gästenetz.
- **Kontakt:** Name, Organisation, Telefon, E-Mail und Website, gespeichert als Kontaktkarte.
- **E-Mail:** öffnet eine neue Nachricht mit Adresse, Betreff und Text.

Die Seite zeigt den Code und wie voll er ist. Danach:

- **SVG herunterladen (Vektor)** für den Druck in jeder Größe, oder **PNG herunterladen**.
- **Farben, Logo und Fehlerkorrektur:** Lassen Sie den Code dunkel auf hellem Grund. Die Seite warnt, wenn die Farben zu blass oder vertauscht sind. Ein Logo in der Mitte stellt die Fehlerkorrektur auf H.
- Kann der Browser selbst Codes lesen, liest die Seite den fertigen Code zurück und sagt es.

## Viele Codes aus einer Liste {#many-codes-from-a-list}

Öffnen Sie **Viele Codes** und schreiben Sie eine Zeile pro Code:

```
Raum 12 ; https://example.org/raum-12
Bibliothek ; https://example.org/bibliothek
```

- Der Teil vor `;` ist die **Beschriftung**, die neben den Code gedruckt wird. Der Teil danach ist der **Inhalt** des Codes.
- Eine Zeile ohne `;` ist nur eine Beschriftung. Der Code enthält dann das Muster aus dem Feld darunter; `{label}` steht für die Zeile und `{n}` für ihre Nummer. Beispiel: `https://example.org/raeume/{n}`.
- **Liste aus einer Klasse füllen** ergibt eine Zeile pro Kind, mit Vorname und Initiale. **Liste aus Räume füllen** ergibt eine Zeile pro Raum.
- Bis zu 500 Codes auf einmal.

Jeder kann einen gedruckten Code scannen. Schreiben Sie nichts Privates hinein: keine Passwörter und keine Notizen über ein Kind.

## Etikettenbögen (A4) {#sticker-sheets-a4}

Wählen Sie den Bogen nach der Größe eines Etiketts: 65, 24, 21, 14 oder 8 pro Bogen, Normalpapier zum Ausschneiden oder **Mein eigener Bogen…** mit eigenen Maßen in Millimetern.

1. Tippen Sie auf **Testseite drucken (nur Umrisse)** und drucken Sie sie auf Normalpapier.
2. Wählen Sie im Druckfenster **A4**, Skalierung **100 %** („tatsächliche Größe“) und **keine Ränder**.
3. Halten Sie die Testseite gegen das Licht an einen Etikettenbogen. Stimmen die Umrisse nicht, nutzen Sie **Nach rechts verschieben** und **Nach unten verschieben**, in Millimetern, und versuchen Sie es erneut.
4. Legen Sie einen Etikettenbogen ein und tippen Sie auf **Bogen drucken**.

**Beginnen bei Etikett Nummer** setzt einen angebrochenen Bogen fort. Für einen einzelnen Code füllt **Anzahl Etiketten mit diesem Code** den Bogen mit Kopien.

Bögen unterscheiden sich je nach Hersteller ein wenig: Testen Sie immer zuerst.

## Thermo-Etikettendrucker {#thermal-label-printers}

Wählen Sie unter **Thermo-Etikettendrucker** die Auflösung des Druckers (203 oder 300 dpi) und die bedruckbare Breite in Millimetern. Die Datei ist rein schwarz-weiß, und jedes Quadrat des Codes hat eine ganze Zahl von Druckerpunkten. Wäre der Code bei dieser Breite zu dicht zum Scannen, sagt die Seite es und gibt keine Datei aus: Nehmen Sie ein breiteres Etikett oder weniger Inhalt.

## Tipps {#tips}

- Testen Sie einen Code mit einem Telefon, bevor Sie viele drucken.
- Kürzerer Inhalt ergibt einen Code mit größeren Quadraten, der aus größerer Entfernung lesbar ist.
- Lassen Sie den weißen Rand um den Code: Scanner brauchen ihn.

## Für Admins {#for-admins}

**Verwaltung → Funktionen → QR-Codes** schaltet das Werkzeug aus. Es wird nichts gespeichert, also gibt es nichts zu löschen. Klassencodes, Briefe und die Etiketten der Gefährdungsbeurteilungen behalten ihre QR-Codes in jedem Fall.
