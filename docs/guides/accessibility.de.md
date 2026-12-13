<!-- translated from accessibility.md, sha256 bd81bde498b5 -->
# Einstellungen zum Lesen und Sehen

Jedes Konto kann wählen, wie Dyson-Nestbox aussieht und sich liest. Die Einstellungen werden mit dem Konto gespeichert, nicht auf dem Gerät: Ein Kind hat auf jedem gemeinsam genutzten Tablet dieselben Einstellungen, sobald es sich anmeldet.

## Dunkler Modus und Beschreibungen (1.12.0)

- **Farben:** *Einstellungen → Barrierefreiheit → Farben* – hell, dunkel oder wie Ihr Gerät. (Personal und Eltern; Kinder behalten das helle Aussehen.)
- **♿ Für Screenreader beschreiben:** Lehrkräfte (und das Kind, von dem es stammt) können hinzufügen, was ein Bild zeigt und was in einer Aufnahme gesagt wird. Screenreader lesen dann die Beschreibung statt „Bild“.
- **♿ Barrierefreiheits-Prüfung:** Admins finden sie unter *Verwaltung → Zustand*. Sie prüft die wichtigsten Seiten automatisch; die Bedienung mit Tastatur und Screenreader prüft weiterhin ein Mensch ([Prüfliste](../review/accessibility.md)).

Diese Ideen stammen aus Trellis von Aleksandar Gjorgjiev ([Danksagungen](../credits.md)).

## Die Einstellungen

| Einstellung | Was sie bewirkt |
|---|---|
| **Buchstaben: leichter lesbar** | Eine klare Schrift mit mehr Abstand zwischen Buchstaben und Wörtern, höheren Zeilen und ohne Kursivschrift. Hilft vielen Lesenden, auch Kindern mit Legasthenie. |
| **Buchstaben: Legasthenie-Schrift** (1.10.0) | Dieselben Abstände mit **OpenDyslexic**, einer Schrift mit schwereren Buchstabenunterkanten, die manche Menschen mit Legasthenie leichter lesen. Die Schrift kommt vom eigenen Server der Schule. (Hat der Betreiber des Servers OpenDyslexic noch nicht hinzugefügt – `scripts/get-fonts.sh` –, wird eine ähnliche runde Schrift, Comic Relief, verwendet.) Probieren Sie beide aus: Was hilft, ist bei jedem anders. |
| **Textgröße: groß / sehr groß** | Macht den ganzen Text größer. |
| **Höherer Kontrast** | Dunklerer Text und dunklere Rahmen. |
| **Weniger Bewegung** | Schaltet Animationen ab (folgt auch der Einstellung „Bewegung reduzieren“ des Geräts). |
| **Aufgaben automatisch vorlesen** (Kinder) | Öffnet ein Kind eine Aufgabe, wird die Anleitung sofort vorgelesen, und jedes Wort wird hervorgehoben. |

## Wer sie ändert

- **Personal und Eltern**: *Einstellungen → Barrierefreiheit: Lesen und Sehen*.
- **Kinder**: Ihre Lehrkraft stellt sie auf der Seite des Kindes ein (Klasse → Kinder → das Kind → *Einstellungen zum Lesen und Sehen*). Junge Kinder müssen keine Einstellungsseite finden.

## Lies es mir vor

Anleitungen zu Aufgaben und Quizfragen haben einen 🔊-Knopf, der den Text vorliest und jedes Wort hervorhebt, während es gesprochen wird, damit die Kinder mitlesen können.

- Er nutzt die Stimmen, die im Tablet oder Computer eingebaut sind. Der Text wird nirgendwohin gesendet.
- Viele Geräte haben **keine luxemburgische Stimme**. Der Knopf sagt das dann. Für Luxemburgisch (und für die jüngsten Kinder in jeder Sprache) sind die **gesprochenen Anleitungen** der Lehrkraft am besten: Nehmen Sie sie beim Anlegen der Aufgabe auf. Sie werden immer zuerst gezeigt.
- Stimmen hinzufügen: auf dem iPad unter *Einstellungen → Bedienungshilfen → Gesprochene Inhalte → Stimmen*; auf Chromebooks und unter Windows in den Spracheinstellungen des Systems.

## Bildschirmpausen

Schaltet die Schule die *Erinnerung an Bildschirmpausen* ein, sehen die Kinder nach der gewählten Zahl von Minuten eine ruhige Meldung über den ganzen Bildschirm, die vorschlägt, aufzustehen, sich zu strecken und aus dem Fenster zu schauen. Sie dauert eine Minute. Nichts wird gespeichert.

## Was wir bewusst weggelassen haben

**Spracheingabe** (Diktat) ist nicht eingebaut: Browser schicken die Aufnahme an Google oder Apple, um sie in Text umzuwandeln, und das ist für Kinderstimmen nicht akzeptabel. Die Kinder können stattdessen ihre Stimme aufnehmen; die Aufnahme bleibt auf dem Server der Schule.

## Stile (1.28.0)

Bietet Ihre Schule sie an, ändert **Einstellungen → Stil** das Aussehen: zum Beispiel **Klar** (hoher Kontrast, dicke Rahmen und die Schrift Atkinson Hyperlegible für Menschen mit Sehschwäche) oder **Nacht** (immer dunkel). Die Leseeinstellungen oben funktionieren mit jedem Stil. Siehe [Stile](styles.de.md).
