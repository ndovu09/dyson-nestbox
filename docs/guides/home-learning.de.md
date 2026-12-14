<!-- translated from home-learning.md, sha256 667db2c28e18 -->
# Lernen zu Hause: Live-Stunden (1.29.0)

An einem Schneetag, in einem Lockdown oder wann immer die Klasse nicht in die Schule kommen kann, können Sie die Klasse von Dyson-Nestbox aus online unterrichten. Es muss nichts installiert werden und es gibt keinen Dienst von außen: Alles läuft im Browser. Die Familien sind schon eingerichtet, und die Kinder melden sich an wie beim Lernen zu Hause.

**Kurz gesagt:** Sie sehen jedes Kind. Die Kinder sehen nur, wer präsentiert: Sie oder ein Kind, das Sie auswählen. Sie entscheiden, wer spricht, wer präsentiert und wer hinein darf. Nichts wird aufgezeichnet.

## Vor der ersten Stunde

- **Admin:** Live-Stunden nutzen denselben TURN-Server wie Videogespräche (`deploy/setup-turn.sh`). Seit 1.34.1 brauchen sie sein TURN-Relay, nicht STUN allein: Die Kinder verbinden sich dann über das Relay, sodass ihre Internetadresse zu Hause nie den Browser der Lehrkraft erreicht. Ohne ihn sagt die Klassenseite das. Die Funktion lässt sich unter **Verwaltung → Funktionen → Live-Stunden** ausschalten.
- **Admin:** Nehmen Sie die Live-Stunden in die Datenschutzhinweise und das Verarbeitungsverzeichnis der Schule auf (die Vorlagen in `docs/legal` enthalten sie schon), und erklären Sie den Familien, wie die Schule sie nutzt.
- **Die Kinder brauchen ihre Anmeldekarte für zu Hause.** Prüfen Sie, ob die Familien sie haben, oder drucken Sie neue Karten (**Klassen-QR-Code und Anmeldekarten**).
- **Sie brauchen einen Computer mit Kamera und eine gute Verbindung.** Ihr Computer schickt die Stunde an jedes Kind, darum ist eine Kabel- oder Glasfaserverbindung am besten. Schließen Sie andere Programme. Etwa 10 Mbit/s im Upload reichen für eine Klasse mit 25 Kindern; die Seite der Stunde zeigt, wie viel Sie senden.
- Probieren Sie es einmal mit einer Kollegin oder einem Kollegen aus: Sie nehmen über **Live-Stunden → Als Hilfe teilnehmen** teil.

## Eine Stunde beginnen

1. Öffnen Sie die Klasse und wählen Sie **📡 Live-Stunden**.
2. Geben Sie der Stunde einen Titel. Wählen Sie **Jetzt beginnen** oder eine Uhrzeit und **Für später planen**. Lassen Sie **Die Familien informieren** angehakt, damit die Eltern ihr Kind vorbereiten können. Eine geplante Stunde erscheint am Tag selbst auf den Seiten der Kinder und Eltern.
3. Wählen Sie **Mit Kamera beginnen** (oder **nur mit Ton**). Sie sind live. Die Kinder erscheinen im Raster, sobald sie hinzukommen.

Eine geplante Stunde kann 10 Minuten vor der Zeit beginnen. Pro Klasse kann immer nur eine Stunde laufen. Eine Stunde, die Sie vergessen zu beenden, endet von selbst eine Stunde nach der geplanten Dauer, sobald niemand mehr darin ist.

## Während der Stunde

| Sie möchten … | So geht’s |
|---|---|
| Folien, ein Dokument oder eine Website zeigen | **🖥 Bildschirm teilen** (wählen Sie ein Fenster oder einen Tab). **Teilen beenden** holt Ihre Kamera zurück. |
| Ein Kind antworten lassen | Auf seine Kachel klicken → **🎤 Sprechen lassen**. Alle hören es. **Nicht mehr sprechen lassen** schaltet es wieder stumm. |
| Ein Kind seine Arbeit zeigen lassen | Auf seine Kachel klicken → **📺 Präsentieren lassen**. Alle sehen seine Kamera und hören es. **🧑‍🏫 Ich präsentiere** holt es zurück. |
| Die Klasse beruhigen | **🔇 Alle stummschalten** |
| Sehen, wer sprechen möchte | Kacheln mit erhobener Hand haben einen gelben Rand und ✋. **Alle Hände senken** setzt sie zurück. |
| Ein Kind bitten, seine Kamera einzuschalten | Auf seine Kachel klicken → **Bitten, die Kamera einzuschalten**. Sie können sie nicht für das Kind einschalten. |
| Eine Kamera ausschalten, die etwas zeigt, was sie nicht sollte | Auf seine Kachel klicken → **Kamera ausschalten** |
| Nachzügler nicht mehr hereinlassen | **🔓 Für neue Kinder schließen**. Kinder, die schon in der Stunde waren, können nach einem Verbindungsabbruch wieder hinein. |
| Ein Kind herausnehmen | Auf seine Kachel klicken → **Aus der Stunde nehmen**. Es kann nicht zurück, außer Sie wählen **Wieder hereinlassen**. |
| Sehen, wer fehlt | **Noch nicht da** unter dem Raster listet die Kinder, die noch nicht dabei sind. |
| Beenden | **⏹ Stunde beenden**: Die Stunde endet für alle gleichzeitig. |

Eine andere Lehrkraft der Klasse kann auf der Klassenseite die **Stunde übernehmen**, zum Beispiel wenn Ihre Verbindung ausfällt. Die Kinder verbinden sich dann von selbst mit ihr.

## Was die Kinder sehen

- Eine rote Kachel **Live-Stunde jetzt – mach mit!** auf ihrer Startseite. Vor dem Beitreten wählen sie jedes Mal **mit meiner Kamera** oder **ohne meine Kamera** und sehen drei Regeln. Ihre Kamera sehen nur Sie. Die Mitschülerinnen und Mitschüler sehen nur, wer gerade präsentiert. Ihr Mikrofon ist aus, bis Sie sie sprechen lassen. Nichts wird aufgezeichnet.
- Die präsentierende Person groß, die eigene Kamera klein in der Ecke.
- **Hand hoch**, **🎤 Mikrofon** (nur wenn Sie sie sprechen lassen), **📷 Kamera an/aus** und **Verlassen**.

Die Kinder sehen nie das Zuhause der anderen Kinder, hören nie ein Kind, das Sie nicht sprechen lassen, und können nicht privat miteinander reden. Alles, was sie sehen und hören, schickt Ihr Computer.

## Nach der Stunde

**📋 Wer teilgenommen hat** auf der Karte der Stunde ist die Anwesenheitsliste: wer dabei war und wann das Kind zuerst und zuletzt gesehen wurde. Sie wird 90 Tage aufbewahrt und dann mit der Stunde gelöscht.

## Datenschutz und Sicherheit

- **Nichts wird aufgezeichnet**, nirgends. Bild und Ton gehen direkt und verschlüsselt (WebRTC) zwischen Ihrem Computer und dem Gerät jedes Kindes. Der Server der Schule leitet nur die kurzen Verbindungsnachrichten weiter und sieht oder speichert nie Bild oder Ton. Mit `MEETING_RELAY_ONLY=families` gehen die Verbindungen der Kinder über den eigenen TURN-Server der Schule, sodass auch Ihr Computer die IP-Adresse ihres Zuhauses nicht sieht.
- **Kamera freiwillig:** Ein Kind (oder seine Familie) entscheidet jedes Mal. Bestehen Sie nicht darauf; bitten Sie mit dem Knopf oder sprechen Sie mit der Familie.
- **Gespeichert:** die Stunde (Titel, Klasse, Zeiten, wer sie geleitet hat) und die Anwesenheitsliste, 90 Tage lang. Wird ein Kind herausgenommen, steht das im Aktivitätsprotokoll.
- **Ihr eigener Hintergrund:** Setzen Sie sich so, dass nichts Privates zu sehen ist, und schließen Sie andere Tabs, bevor Sie Ihren Bildschirm teilen.
- **Kinderschutz:** Sehen oder hören Sie bei einem Kind zu Hause etwas Besorgniserregendes, folgen Sie dem Kinderschutzverfahren der Schule wie im Unterricht (**Kinder schützen** in der Anleitung für Lehrkräfte).

## Für Admins: den Server beobachten

Live-Stunden und Elternabende sind die Zeiten, in denen die meisten Menschen Dyson-Nestbox gleichzeitig nutzen. **Verwaltung → Serverstatus** zeigt Prozessor, Arbeitsspeicher, Speicherplatz, Netzwerkverkehr, Antwortzeit und wie viele Menschen angemeldet, in Live-Stunden und in Videogesprächen sind. Sie können die letzte Stunde oder die letzten 24 Stunden ansehen, und die Seite aktualisiert sich alle 15 Sekunden. Admins bekommen eine E-Mail, wenn der Speicher fast voll ist oder der Server 10 Minuten lang überlastet bleibt. Die Seite erklärt, was in jedem Fall zu tun ist.

Während einer Live-Stunde hat der Server wenig zu tun: Das Video geht nicht über ihn. Die Ausnahme ist, wenn Ihr TURN-Server auf derselben Maschine läuft und das Video weiterleitet. Die Netzwerkzahlen zeigen das dann, und die Hinweise auf der Seite gelten.

## Wenn etwas schiefgeht

| Wenn … | Versuchen Sie das |
|---|---|
| Ein Kind bleibt bei „Verbinden …“ | Sein Netzwerk blockiert direkte Verbindungen. Prüfen Sie, ob der TURN-Server eingerichtet ist und seine Ports offen sind (UDP und TCP 3478, TLS 5349). Bitten Sie das Kind, ein anderes Netzwerk zu versuchen (einen Hotspot vom Telefon), um es zu bestätigen. |
| Das Bild der Kinder ruckelt | Zu viele Kinder für Ihren Upload. Bitten Sie die Kinder, die Kameras auszuschalten, teilen Sie keinen bewegten Bildschirm mehr oder nutzen Sie eine Kabelverbindung. |
| Niemand hört ein Kind, das Sie sprechen lassen | Sein 🎤-Knopf muss an sein. Sein Browser muss das Mikrofon erlauben. |
| Ihre Verbindung ist weg | Öffnen Sie die Stunde wieder (**Zur Stunde**): Alle verbinden sich neu. Oder eine Kollegin oder ein Kollege übernimmt. |
| Die Klassenseite hat keinen Knopf Live-Stunden | Der Admin hat die Funktion ausgeschaltet, oder es gibt noch keinen TURN-Relay-Server (STUN allein reicht seit 1.34.1 nicht mehr). |

Für Entwickler: siehe [Debugging](../developers/debugging.md), Abschnitt 6 (auf Englisch).
