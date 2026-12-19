# Dyson-Nestbox – Konformitéit mat der DSGVO

[English](compliance.md) · [Français](compliance.fr.md) · [Deutsch](compliance.de.md) · [Lëtzebuergesch](compliance.lb.md)

*Dyson-Nestbox 1.30.0 · Dezember 2026 · Dës Iwwersetzung muss nach vun engem Mammesproochler nogekuckt ginn.*

## Resumé

> **Eng Schoul baussent der Europäescher Unioun** (1.38.0): Dës Säit geet iwwer d’DSGVO. Wielt Äert Land ënner **Administratioun → Astellunge vun der Schoul → Land** a liest [d’Land vun Ärer Schoul](countries.md#letzebuergesch) mat enger Checklëscht fir Gambia.

Dyson-Nestbox ass sou gebaut, datt eng Schoul d’Dateschutz-Grondveruerdnung (DSGVO) an d’lëtzebuergescht Recht respektéiere kann – mee d’Software eleng mécht eng Schoul net konform. D’Schoul ass de Responsabelen: si decidéiert, wéi eng Funktiounen se benotzt, firwat a wéi laang, a si muss hir eege Dokumenter opstellen a publizéieren.

Dëst Dokument erkläert Artikel fir Artikel, wéi Dyson-Nestbox bei all Flicht hëlleft, a weist genee, wat all Schoul an all Bedreiwer maache muss. Et riicht sech un d’Schoulleedung, d’Dateschutzbeoptragten (DSB), d’Administrateure vun der Schoul an un déi Persoun, déi de Server bedreift.

- **Wat d’Software fir Iech mécht:** si sammelt wéineg, hält d’Donnéeë vun all Schoul getrennt, verschlësselt Fichieren, Sécherungen a sensibel Informatiounen, freet d’Famillen no hirem Accord, wou et néideg ass, läscht Donnéeën eleng zur Zäit, protokolléiert den Zougrëff a léisst extern Servicer fräiwëlleg.
- **Wat d’Schoul nach maache muss:** d’juristesch Basis wielen, de Register vun de Veraarbechtungen an d’Dateschutz-Folgenofschätzung (DSFA) opstellen, d’Dateschutzerklärung publizéieren, mat hirem Bedreiwer e Kontrakt iwwer d’Optragsveraarbechtung ënnerschreiwen, op Ufroe äntweren an Datepanne mellen.
- **Keng juristesch Berodung.** Dëst Dokument beschreift d’Software. Den DSB vun der Schoul soll d’juristesch Basis confirméieren an d’DSFA an d’Dateschutzerklärung fräiginn, ier richteg Kanner Dyson-Nestbox benotzen.

## Wien responsabel ass

All Schoul ass responsabel fir hir eege Donnéeën; wien hire Server bedreift, ass Optragsveraarbechter; d’Software liwwert d’Geschir.

| Wien | Roll no der DSGVO | Zoustänneg fir |
| --- | --- | --- |
| D’Schoul (oder hiren Dréier) | Responsabelen (Art. 4 Nr. 7, 24) | Funktiounen an d’juristesch Basis wielen; Dateschutzerklärung, Register, DSFA a Plang fir d’Läschen; op Ufroen äntweren; Datepanne mellen; d’Personal forméieren; en DSB nennen |
| Wien de Server bedreift (d’Schoul selwer, en IT-Prestataire oder eng Persoun, déi fir d’Schoul hostt) | Optragsveraarbechter (Art. 28), ausser et ass d’Schoul selwer | De Server sécher bedreiwen, mat engem ënnerschriwwene Kontrakt; nëmmen op Uweisung vun der Schoul handelen; bei Ufroen an Datepannen hëllefen; d’Donnéeën um Enn läschen |
| Hosting-Firma, E-Mail-Fournisseur | Ënneroptragsveraarbechter | Am Kontrakt genannt a vun der Schoul accordéiert |
| Dyson-Nestbox (d’Open-Source-Software) | Keen Optragsveraarbechter, wann d’Schoul hiren eegene Server bedreift | Dateschutz duerch Technik: wat gesammelt, geschützt a geläscht gëtt; Sécherheetsversiounen; Modeller fir d’Dokumenter |
| Fräiwëlleg extern Servicer (Push-Servicer, Umeldung mat Google/Microsoft, YouTube-/Vimeo-Player, lod.lu) | Onofhängeg Responsabel | Nëmme benotzt, wann d’Schoul se aschalt; an der Dateschutzerklärung genannt |

E Server kann e puer Schoulen hunn. All Schoul bleift e separate Responsabelen: all Ufro ass op d’Schoul vun der Persoun limitéiert, déi freet, an all Schoul huet hir eegen Astellungen, hiert Impressum an hir Deklaratioun iwwer d’Accessibilitéit.

## D’Prinzipien (Art. 5)

D’Software ass ronderëm déi sechs Prinzipie vun der DSGVO gebaut; d’Schoul setzt se duerch hir Choixen ëm.

| Prinzip | Wéi Dyson-Nestbox et respektéiert | D’Schoul |
| --- | --- | --- |
| Rechtméissegkeet, Éierlechkeet, Transparenz (5 Abs. 1 lit. a) | Froen no dem Accord, wou den Accord déi richteg Basis ass; eng aktuell Säit, *Wat Dyson-Nestbox späichert*, weist all Zort vun Donnéeën, firwat a wéi laang; en Elterebréif a sechs Sproochen | Wielt a seet d’juristesch Basis; publizéiert d’Dateschutzerklärung |
| Zweckbindung (lit. b) | All Funktioun huet ee genannten Zweck; näischt déngt fir Reklamm, Statistiken oder Profiling | Benotzt d’Funktiounen nëmme fir Unterrecht, Kommunikatioun a Schoulorganisatioun |
| Donnéeë minimiséieren (lit. c) | Keng Gebuertsdatumer, Adressen, Telefonsnummeren, Geschlecht, Nationalitéit, Profilfotoen, Standuerter, Apparatserkennungen oder Statistiken; Kanner gesäit een mam Virnumm an der Initial; de Standuert gëtt aus Fotoen ewechgeholl; E-Mailen enthalen keng Aarbechte vu Kanner | Schalt Funktiounen aus, déi se net benotzt (**Administratioun → Funktiounen**); schreift esou Donnéeën net a fräien Text |
| Richtegkeet (lit. d) | Nimm a Verbindunge kann d’Personal änneren; Import aus iSAMS, OneRoster oder CSV hält Klassen a Famillen aktuell | Hält hir Donnéeën aktuell |
| Späicherdauer limitéieren (lit. e) | Automatescht Läschen: Aarbechte vun de Kanner no der Downloadfrist um Enn vum Schouljoer; Messagen no der gewielter Zuel vun Deeg; Aktivitéitsprotokoll no 12 Méint; Sécherungen no 30 Deeg; Lob, Notizen zu Gespréicher, Reservatioune vu Säll no engem Joer; an nach méi (kuckt de Plang fir d’Läschen) | Stellt d’Delaien an den Astellunge vun der Schoul an; hëlt de Plang fir d’Läschen un |
| Integritéit a Vertraulechkeet (lit. f) | Verschlësselung, Umeldung an zwee Schrëtt, Rechter bei all Ufro gepréift, Aktivitéitsprotokoll – kuckt *Dateschutz duerch Technik a Sécherheet* | Schafft d’Checklëscht fir de Server of; forméiert d’Personal |
| Rechenschaftsflicht (Abs. 2) | Aktivitéitsprotokoll, datéiert Accorden, Protokoll vum Läschen, Modeller fir all néidegt Dokument | Stellt d’Dokumenter op an hält se; ka se der CNPD weisen |

## Juristesch Basis, Accord a speziell Kategorien (Art. 6–9)

Déi meescht Veraarbechtunge baséieren op der Missioun oder dem Kontrakt vun der Schoul; no engem Accord gëtt nëmme gefrot, wou Famillen e richtege Choix hunn.

- **Ëffentlech Missioun (Art. 6 Abs. 1 lit. e)** – ëffentlech Schoulen, fir den Unterrecht an d’Kommunikatioun no de lëtzebuergesche Schoulgesetzer.
- **Kontrakt a berechtegt Interessi (Art. 6 Abs. 1 lit. b, f)** – privat an international Schoulen, no dem Aschreiwungskontrakt.
- **Accord (Art. 6 Abs. 1 lit. a, 7)** – fir Fotoen a Videoen, op deenen e Kand ze gesinn ass, Stëmmopnamen, Fotoe vun engem Kand un aner Famillen ze weisen, de Joresbuch vun der Schoul an (wann d’Schoul freet) iwwerhaapt Dyson-Nestbox ze benotzen. D’Elteren äntweren op all Fro eenzel ënner **Choix fir {Kand}** oder op engem Pabeierformulaire. Keng Äntwert heescht nee. All Äntwert gëtt mat Datum, Persoun an dem gewisenen Text gespäichert. Den Accord zréckzezéien brauch zwee Klicken; Aarbechten, déi schonn gedeelt goufen, ginn nees verstoppt, bis eng Léierpersoun se nokuckt.
- **Accord vum Kand selwer (Art. 8)** – net benotzt: d’Elteren äntweren. Lëtzebuerg huet d’Alter vu 16 Joer fir Servicer vun der Informatiounsgesellschaft behalen.
- **Speziell Kategorien (Art. 9)** – Léierpläng kënne speziell schoulesch Besoinen, en Handicap oder Gesondheetsdonnéeë weisen, Kannerschutzmeldungen och. Allebéid si verschlësselt, nëmme fir dat Personal zougänglech, dat se brauch, an all Opmaache gëtt protokolléiert. Den DSB vun der Schoul wielt d’Basis no Art. 9 (zum Beispill Art. 9 Abs. 2 lit. g mat de Gesetzer iwwer d’Schoul an d’Inklusioun, oder den explizitten Accord vun den Elteren, Art. 9 Abs. 2 lit. a).
  - *Beispill fir eng Schoul zu Lëtzebuerg (1.34.1), vum Dateschutzbeoptragte vun der Schoul ze confirméieren:* Art. 9 Abs. 2 Buchst. g DSGVO (wichtegt ëffentlecht Interessi), op Basis vum geännerte Gesetz vum 6. Februar 2009 iwwer d’Organisatioun vum *enseignement fondamental* a vum Gesetz vum 20. Juli 2018 iwwer d’Schafe vun de Kompetenzzenteren fir spezialiséiert Psychopädagogik zugonschte vun der schoulescher Inklusioun, déi de Schoulen d’Ënnerstëtzung vu Kanner mat spezifesche Besoinen iwwerdroen; mat de Garantien hei uewen (Verschlësselung, limitéierten a protokolléierten Zougrëff, Läsche mam Kand). Geet e Plang iwwer dës Missioun eraus, frot amplaz d’explizitt Averständnes vun den Elteren (Art. 9 Abs. 2 Buchst. a).
- **Gemeinsam elterlech Autoritéit (lëtzebuergesche Code civil, Art. 372-1)** – wann d’Elteren ënnerschiddlech äntweren, ass et nee; Fotoe mat anere Famillen ze deelen an de Joresbuch brauchen all Elterendeel mat elterlecher Autoritéit.

## Transparenz an d’Rechter vun de Leit (Art. 12–22)

All Recht ka mat de Geschir an Dyson-Nestbox ausgeüübt ginn; d’Schoul äntwert bannent engem Mount (Art. 12 Abs. 3).

| Recht | Wéi et an Dyson-Nestbox funktionéiert |
| --- | --- |
| Informatioun (Art. 12–14) | Modeller fir d’Dateschutzerklärung op Englesch, Franséisch, Däitsch, Lëtzebuergesch a Portugisesch; d’Säit *Wat Dyson-Nestbox späichert* ënnen op all Säit; en Elterebréif a sechs Sproochen (**Administratioun → Elterebréif**); fir Kanner **🔒 Meng Privatsphär** a kuerze Sätz, déi virgelies kënne ginn |
| Zougang (Art. 15) | Famillen gesinn ëmmer all fräigi Aarbechten, Feedback an Informatiounen iwwer hiert Kand; Administrateure lueden e komplette Export vun engem Kand erof (**Administratioun → Donnéeën a Schouljoresenn**); Léierpläng a Resuméë vu Gespréicher ginn mat der Famill gedeelt, wann d’Schoul et decidéiert |
| Korrektur (Art. 16) | Personal an Administrateure korrigéieren Nimm, Klassen a Verbindungen; jidderee ännert säin eegenen Numm, seng Sprooch an Astellungen |
| Läschen (Art. 17) | Administrateure läschen e Kand oder e Kont mat allen Aarbechten a Fichieren; de Protokoll vum Läschen hält nëmmen Zuelen; verschlësselt Sécherunge lafen no 30 Deeg of, geläscht Donnéeë verschwannen also och do |
| Aschränkung (Art. 18) | De Choix vun enger Famill verstoppt Fotoen an Opname vun engem Kand direkt virun aneren; en Administrateur kann e Kand als „verléisst d’Schoul“ markéieren – da kann et sech net méi umellen, an d’Downloadfrist vun der Famill virum Läsche fänkt un |
| Portabilitéit (Art. 20) | De **Hatch-Pak**: en Zip mam ganzen Nascht vun engem Kand an oppene Formater, um Enn vum Schouljoer oder beim Fortgoen un d’Famill geschéckt |
| Widdersproch (Art. 21) | Vun der Schoul behandelt; d’Froen no dem Accord an d’Schalter fir d’Funktioune loossen eng Veraarbechtung fir ee Kand oder fir jiddereen ophalen |
| Accord zréckzéien (Art. 7 Abs. 3) | Ënner **Choix fir {Kand}**, sou einfach wéi en ginn gouf |
| Automatesch Decisiounen (Art. 22) | Keng: Dyson-Nestbox bewäert, klasséiert oder profiléiert Kanner net automatesch an huet keng Ranglëschten |
| Reklamatioun (Art. 77) | D’Dateschutzerklärung an d’Dateschutzsäit nennen d’CNPD (cnpd.public.lu) |

## Dateschutz duerch Technik a Sécherheet (Art. 25, 32)

De séchere Choix ass iwwerall virastallt, an d’Sécherheetsmesuren hei ënnendrënner sinn agebaut, net fräiwëlleg.

### Virastellungen (Art. 25)

- Léierpersoune ginn Aarbechte fräi, ier Famillen se gesinn; aner Famillen gesinn d’Fotoe vun engem Kand nëmme mam Accord vun all Elterendeel.
- Kanner kënne sech keng Messagë schécken; si ginn gewarnt, wa se eppes tippen, wat no enger Telefonsnummer, E-Mail oder Adress ausgesäit.
- Fräiwëlleg Funktiounen (Videogespréicher, YouTube-/Vimeo-Linken, Push-Notifikatiounen, extern Umeldung, Iwwersetzung an aner) kann d’Schoul eenzel ausschalten.
- YouTube a Vimeo lueden eréischt, wann e Kand op Ofspillen dréckt, iwwer de Player vu YouTube mat méi Dateschutz, nodeems eng Léierpersoun den Extrait gekuckt a confirméiert huet.
- Keng Reklamm, keng Statistiken, keen Tracking, keng extern Schrëften oder Scripten; nëmmen zwee néideg Cookien.

### Sécherheet (Art. 32)

| Beräich | Mesure |
| --- | --- |
| Umeldung | Passwierder mat scrypt gehasht; Biller a PINe vun de Kanner gehasht, limitéiert a mat Spär; déiselwecht Äntwert fir en onbekannte Kont, e falscht Passwuert oder e gespaarte Kont |
| Umeldung an zwee Schrëtt | Op all Säit Flicht fir Administrateuren, Responsabel fir de Kannerschutz, Responsabel fir d’Léierpläng a Personal dat all Klasse gesäit – an dat ganzt Personal, wann d’Schoul dat wielt; all Code gëllt nëmmen eemol; Ännerunge brauchen d’Passwuert an en aktuelle Code |
| Sessiounen | Zoufälleg Schlësselen, nëmme gehasht gespäichert, an HttpOnly-Cookien; Sessioune vun Administrateuren hale no 2 Stonnen ouni Benotzung op; e neit Passwuert mellt all aner Sessiounen of |
| IT-Administrateuren (1.30.0) | E Kont als *IT-Administrateur* gesäit nëmmen Zoustand, Serverstatus a Problemmeldungen – keng Klassen, Schüler, Famillen oder Messagen – a brauch d’Umeldung an zwee Schrëtt. Problemmeldungen a Serverwarnunge ginn nëmmen un d’IT-Team, also u manner Leit (Art. 5(1)(c), 25(2)) |
| Schoulkonte fir d’Personal (1.30.0) | D’Schoul ka virschreiwen, datt d’Personal sech nëmme mam Microsoft- oder Google-Kont vun der Schoul umellt: wien d’Schoul verléisst, verléiert mam Schoulkont och den Zougang. Elteren behalen E-Mail a Passwuert, Schüler hir Biller oder PIN |
| Rechter | Bei all Ufro um Server gepréift: Personal gesäit seng Klassen, Elteren hir Kanner, Kanner hiert eegent Nascht |
| Verschlësselung vu gespäicherten Donnéeën | All eropgeluede Fichier, all Sécherung, Léierpläng, Kannerschutzmeldungen an Notizen zu Gespréicher: AES-256-GCM |
| Verschlësselung beim Iwwerdroen | HTTPS mat HSTS; Videogespréicher vun Apparat zu Apparat verschlësselt |
| Metadonnéeën | Standuert an aner Metadonnéeën aus JPEG-, PNG- a WebP-Fotoen ewechgeholl, an alles, wat en Handy hannert d’Bild hänkt (zum Beispill de Video vun enger „Beweegungsfoto“), ofgeschnidden; eng Foto, déi net propper gelies ka ginn, gëtt refuséiert amplaz gespäichert; Videoen an Opnamen ouni Metadonnéeën nei kodéiert a geläscht, wann dat net geet |
| Kontrollen | Automatesch Tester bei all Ännerung, dorënner Fuzz-Tester, déi d’Ewechhuele vu Foto-Metadonnéeën, Importer a Verschlësselung mat zoufällegen a futtisse Fichieren testen; Scane vu Code, Geheimnisser a Container um GitHub-Spigel |
| Live-Stonnen | Bild an Toun ginn verschlësselt (WebRTC) tëscht de Browseren, ni iwwer de Server oder op hien; all Kand verbënnt sech nëmme mat der Léierpersoun, sou datt d’Kanner nëmme gesinn, wien d’Léierpersoun presentéiere léisst, ni sech géigesäiteg; Mikroen aus, bis d’Léierpersoun et erlaabt; d’Kamera wielt d’Kand all Kéier selwer; näischt gëtt opgeholl; d’Presenzlëscht gëtt 90 Deeg opgehalen; en optionale Relais verstoppt d’IP-Adresse vun de Kanner |
| Disponibilitéit | **Admin → Serverstatus** weist Prozessor, Aarbechtsspäicher, Disk, Netzwierk an Äntwertzäit (nëmmen Zuelen, keng perséinlech Donnéeën) a schéckt den Admins eng E-Mail, ier d’Disk voll ass oder wann de Server iwwerlaascht bleift (Art. 32 (1) b)) |
| Web-Schutz | Strikt Content-Security-Policy, keen Abannen an aner Säiten, kee Referrer, Schutz géint Ufroe vun anere Säiten |
| Nofollegbarkeet | Aktivitéitsprotokoll fir ee Joer: Umeldunge mat externe Konten, geännert Astellungen, all Opmaache vun engem Léierplang oder der Lëscht vun de Meldungen, Liese vu Messagen duerch Administrateuren |
| Widderstandsfäegkeet | All Nuecht verschlësselt Sécherunge vun der Datebank an de Fichieren, en Test fir d’Restauratioun ënner **Administratioun → Zoustand**, ënnerschriwwe Versiounen, déi virun all Update gepréift ginn |

## Optragsveraarbechter, extern Servicer an Transferten (Art. 28, 44–49)

Perséinlech Donnéeë verloossen de Server vun der Schoul nëmmen a Richtung vun hirem Bedreiwer an hirem E-Mail-Fournisseur; all aner extern Verbindung ass fräiwëlleg, gesot oder enthält keng perséinlech Donnéeën.

| Service | Wéini | Wat e kritt | Wou | Basis |
| --- | --- | --- | --- | --- |
| Hosting (zum Beispill Scaleway) | Ëmmer, wann d’Schoul net selwer hostt | Alles um Server, Fichieren verschlësselt | EU | Kontrakt iwwer d’Optragsveraarbechtung (Art. 28) |
| E-Mail-Fournisseur (SMTP) | Hiweiser, Umeldelinken, Invitatiounen | Numm, E-Mail-Adress, e kuerzen Hiweis an e Link – ni Aarbechte vu Kanner | En EU-Fournisseur wielen | Kontrakt iwwer d’Optragsveraarbechtung |
| Push-Servicer (Apple, Google, Mozilla, Microsoft) | Nëmmen, wann eng Persoun Notifikatiounen aschalt | En eidelt Signal an eng Apparatsadress | USA/EU | Dateschutzkader EU–USA (Art. 45) |
| Umeldung vum Personal mat Google oder Microsoft | Nëmmen, wann d’Schoul se aschalt | Eng Umeldung vum Personal, keng Donnéeë vu Kanner | USA/EU | Dateschutzkader EU–USA |
| YouTube- a Vimeo-Player | Nëmmen, wann e Kand e gepréifte Video ofspillt | D’IP-Adress vum Apparat | USA | Dateschutzkader EU–USA |
| lod.lu | Wann d’Lëtzebuergesch-App eng Opnam ofspillt | D’IP-Adress vum Apparat | Lëtzebuerg | – |
| Bicherkatalogen (Open Library, BnF, DNB, Google Books) | Wann e Bibliothekar eng ISBN sicht | Nëmmen d’ISBN, vum Server aus | EU/USA | Keng perséinlech Donnéeën |
| GitHub (Fichiere vum African Storybook, 1.43.0) | Wann en Enseignant e Buch vum African Storybook derbäisetzt | Nëmmen d’Ufro no de Fichiere vun enger Geschicht, vum Server aus | USA | Keng perséinlech Donnéeën |
| Codeberg | Server kuckt no Updates | D’IP-Adress vum Server | EU | Keng perséinlech Donnéeën |

De Dateschutzkader EU–USA ass gëlteg: d’Geriicht vun der EU huet en den 3. September 2025 confirméiert (Affär T-553/23), an e Recours läit beim Geriichtshaff (Affär C-703/25 P). Wann e fält, schalt d’Schoul Push-Notifikatiounen a YouTube-/Vimeo-Videoen ënner **Administratioun → Funktiounen** aus an hëlt d’Umeldung mat Google/Microsoft an den Astellunge vun der Schoul ewech – da ginn keng Donnéeë méi an d’USA.

## Register, DSFA, Datepannen an DSB (Art. 30, 33–35, 37)

Fir all Dokument gëtt et e Modell; e gëtt eréischt gëlteg, wann d’Schoul en ausgefëllt an hiren DSB en fräiginn huet.

- **Register vun de Veraarbechtungen (Art. 30):** [record-of-processing.md](record-of-processing.md) nennt all Kategorie vun Donnéeën, all Zweck, Empfänger, Späicherdauer a Sécherheetsmesure, passend zur Software.
- **DSFA (Art. 35):** néideg, well d’Donnéeë Kanner betreffen a speziell Kategorien enthale kënnen. [dpia.md](dpia.md) bewäert 41 Risike mat hire Mesuren an dem Rescht-Risiko; d’Schoul setzt hire Kontext derbäi, d’Meenung vum DSB an eng jäerlech Iwwerpréiwung. Eng Konsultatioun vun der CNPD am Viraus (Art. 36) ass normalerweis net néideg, wann d’Rescht-Risike kleng bleiwen.
- **Datepannen (Art. 33–34):** [breach-procedure.md](breach-procedure.md) regelt d’Meldung un d’CNPD bannent 72 Stonnen a wéini d’Famillen informéiert ginn. Aktivitéitsprotokoll, Warnunge bei der Umeldung an d’Säit Zoustand hëllefen erauszefannen, wat geschitt ass.
- **Dateschutzbeoptragten (Art. 37):** Flicht fir ëffentlech Organismen; fir eng privat Schoul recommandéiert, well se Donnéeë vu Kanner a Léierpläng veraarbecht. Seng Kontaktdonnéeë stinn an der Dateschutzerklärung.
- **Plang fir d’Läschen (Art. 5 Abs. 1 lit. e):** [retention.md](retention.md) nennt all Delai, deen d’Software applizéiert, an déi, déi d’Schoul festleet.

## Lëtzebuerger Besonneschkeeten

Sechs lëtzebuergesch Reegele kommen zur DSGVO derbäi, an Dyson-Nestbox huet fir all eng eng Funktioun oder e Modell.

| Reegel | Wat se verlaangt | An Dyson-Nestbox |
| --- | --- | --- |
| Gesetz vum 1. August 2018 (CNPD-Gesetz) | D’CNPD kontrolléiert; Reklamatiounen a Meldunge vun Datepanne ginn un hir | Genannt an der Dateschutzerklärung, der Prozedur bei Datepannen an op der Dateschutzsäit |
| Gesetzer iwwer d’Schoul an d’schoulesch Inklusioun | D’juristesch Basis fir den Unterrecht an den ëffentleche Schoulen a fir d’Léierpläng | Vum DSB an de Modeller anzedroen |
| Code civil, Art. 372-1 | Allebéid Elteren fir Decisiounen, déi net alldeeglech sinn | Ënnerschiddlech Äntwerten heeschen nee; d’Deele mat anere Famillen an de Joresbuch brauchen all Elterendeel |
| ePrivacy (Gesetz vum 30. Mee 2005) | Accord fir Cookien a Späicherung, déi net néideg sinn | Nëmmen zwee néideg Cookien; keen Tracking |
| Gesetz vum 28. Mee 2019 iwwer d’Accessibilitéit | Ëffentlech Schoule publizéieren eng Deklaratioun iwwer d’Accessibilitéit (EN 301 549) mat engem Kontakt an der Prozedur | **Administratioun → Astellunge vun der Schoul → ♿ Deklaratioun iwwer d’Accessibilitéit**, a sechs Sproochen |
| Geännert Gesetz vum 14. August 2000 iwwer den elektronesche Commerce (Direktiv 2000/31/EG, Art. 5) | Soen, wien d’Websäit publizéiert an hostt | **Administratioun → Astellunge vun der Schoul → ⚖️ Impressum**; eng Schoul nennt sech ëmmer selwer |

Famillen zu Lëtzebuerg schwätze vill Sproochen: d’Uewerfläch gëtt et op Englesch, Franséisch, Däitsch, Lëtzebuergesch, Portugisesch an Italienesch, an de Modell fir d’Dateschutzerklärung an all dëse Sproochen ausser Italienesch.

## Wat all Schoul maache muss

Ier richteg Kanner Dyson-Nestbox benotzen, mam DSB vun der Schoul erleedegen, an all Schouljoer nees kucken.

### Dokumenter

- [ ] **Juristesch Basis** gewielt an opgeschriwwen (ëffentlech Missioun, oder Kontrakt a berechtegt Interessi; Basis no Art. 9 fir d’Léierpläng).
- [ ] **Dateschutzerklärung** aus [privacy-notice.lb.md](privacy-notice.lb.md) ausgefëllt (all Klammer), an de Sprooche vun de Famillen publizéiert an ënner **Administratioun → Astellunge vun der Schoul → Link op d’Dateschutzerklärung** verlinkt.
- [ ] **Register vun de Veraarbechtungen** ausgefëllt an aktuell gehalen.
- [ ] **DSFA** ausgefëllt, mat der Meenung an der Ënnerschrëft vum DSB.
- [ ] **Kontrakt iwwer d’Optragsveraarbechtung** mat deem ënnerschriwwen, deen de Server bedreift, mat Hosting-Firma an E-Mail-Fournisseur.
- [ ] **Plang fir d’Läschen** ugeholl, mat den Delaien, déi an den Astellunge vun der Schoul gewielt goufen.
- [ ] **Prozedur bei Datepannen** mat Nimm an Telefonsnummeren: wien decidéiert, wien un d’CNPD mellt.
- [ ] **Benotzungskonditiounen** a fir Famillen ouni App de **Pabeierformulaire** fir de Choix vun den Elteren.

### An Dyson-Nestbox

- [ ] **Umeldung an zwee Schrëtt** fir all Administrateur, all Responsabele fir de Kannerschutz an all Responsabele fir d’Léierpläng ageschalt (**Administratioun → Astellunge vun der Schoul → 🔐 Umeldung an zwee Schrëtt** weist, wien nach feelt); **Dat ganzt Personal** iwwerleeën.
- [ ] [Fräiwëlleg] Konte als **IT-Administrateur** fir déi Leit, déi sech ëm d’Plattform këmmeren (**Administratioun → Personal**), fir datt Problemmeldungen a Serverwarnungen nëmmen un si ginn; a, wann d’Schoul Microsoft 365 oder Google Workspace benotzt, **Administratioun → Astellunge vun der Schoul → 🏫 Wéi d’Personal sech umellt** op de Schoulkont stellen.
- [ ] **Astellunge vun der Schoul:** Numm, *Bedriwwe vun*, Kontakt-E-Mail fir Froen iwwer Donnéeën, Delaie fir d’Läschen, Ofmelle vun de Kanner bei Inaktivitéit, QR-Coden vun de Klassen op d’Netz vun der Schoul limitéiert.
- [ ] **Funktiounen:** alles ausschalten, wat d’Schoul net benotzt, virun allem Funktioune mat externe Servicer.
- [ ] **Live-Stonnen** [wa se benotzt ginn]: Dateschutzinformatioun a Verzeechnes vun de Veraarbechtungen ergänzt; Famillje gesot, datt d’Kamera fräiwëlleg ass an näischt opgeholl gëtt; Personal gefrot, sech sou ze setzen, datt näischt Privates ze gesinn ass, a bei allem, wat een an engem Doheem gesäit oder héiert, d’Kannerschutzprozedur ze befollegen.
- [ ] **Responsabel fir de Kannerschutz** genannt; all Meldung an d’Kannerschutzakt vun der Schoul iwwerholl, ier se ofgeschloss gëtt.
- [ ] **Richtlinn fir Inhalter a Kannerschutz** ([content-policy.md](content-policy.md#letzebuergesch)) vun all Admin an all Responsabele fir de Kannerschutz gelies: wat bei illegalen Inhalter ze maachen ass – d’Police ruffen, de Kont pauséieren, näischt läschen, an den Inhalt ni kopéieren oder weiderschécken.
- [ ] **Impressum** nogekuckt an (ëffentlech Schoulen) **Deklaratioun iwwer d’Accessibilitéit** publizéiert.
- [ ] **Choix vun den Elteren** mam DSB nogekuckt; **Elterebréif** an de Sprooche vun de Famillen geschéckt.
- [ ] **Personal informéiert**, wéi et mat Donnéeën ëmgeet: Aarbechte fräiginn, ier Famillen se gesinn; keng medezinesch Rapporten a Pläng oder Formulairen; kuerz, sachlech Notizen zu Gespréicher; keng perséinlech Donnéeën an Titele vun Aufgaben.

### All Joer

- [ ] DSFA, Dateschutzerklärung an Deklaratioun iwwer d’Accessibilitéit nees kucken.
- [ ] Aktivitéitsprotokoll kucken a wien Rechter als Administrateur, fir de Kannerschutz oder fir d’Léierpläng huet.
- [ ] Schouljoresenn maachen: d’Famillen kréien hir Hatch-Paken, an d’Donnéeë vu Kanner, déi d’Schoul verloossen, ginn automatesch geläscht.

## Wat de Bedreiwer maache muss

Wien de Server bedreift, ass fir alles ronderëm d’Software zoustänneg; [hardening.md](../security/hardening.md) huet déi komplett Checklëscht.

- [ ] **Kontrakt iwwer d’Optragsveraarbechtung** mat all Schoul ënnerschriwwen, ier richteg Donnéeën dra kommen; Ënneroptragsveraarbechter opgelëscht an accordéiert.
- [ ] **Hosting an der EU** mat verschlësselten Disken fir den Dossier mat den Donnéeën an d’Sécherungen.
- [ ] **E-Mail-Fournisseur an der EU** mat ënnerschriwwene Konditioune fir d’Optragsveraarbechtung; SPF, DKIM an DMARC op der Domain, vun där geschéckt gëtt.
- [ ] **Nëmmen HTTPS**; Firewall nëmme fir 80 an 443 op; SSH nëmme mat Schlëssel, keng Umeldung als root.
- [ ] **Astellungsfichier** `/etc/dyson-nestbox.env` nëmme fir root liesbar (`chmod 600`); `TRUST_PROXY=true` hannert Caddy; d’Linne fir d’Impressum ausgefëllt.
- [ ] **ffmpeg** installéiert (Administratioun → Zoustand préift et), sou datt d’Metadonnéeë vu Fotoen a Videoen ëmmer ewechgeholl ginn.
- [ ] **Sécherungen** ausserhalb vum Server kopéiert, an all Trimester en **Test fir d’Restauratioun**.
- [ ] **Updates**: Versioune vun Dyson-Nestbox bannent enger Woch, Sécherheetsversioune bannent 48 Stonnen; de Betribssystem automatesch. D’Versioune sinn ënnerschriwwen a ginn virun der Installatioun gepréift.
- [ ] **Demo** op de Serveren vun de Schoulen ausgeschalt (`DEMO_ENABLED=false`).
- [ ] **Protokoller** héchstens 14 Deeg gehalen; IP-Adresse si schonn ofgekierzt.
- [ ] **Der Schoul hëllefen** bei Ufroen an Datepannen, an um Enn vum Kontrakt alles läschen, Sécherungen inklusiv, bannent 30 Deeg.
- [ ] **Ophalen, wat e Beweis ka sinn,** wann d’Schoul oder d’Police et freet, an nëmmen op hir schrëftlech Ufro an d’Fichiere vun de Kanner kucken ([content-policy.md](content-policy.md#letzebuergesch), Abschnitt 6).
- [ ] [Lëtzebuerg] De gratis, anonyme **Light Cybercheck** vum Luxembourg House of Cybersecurity (<https://cybercheck.lu/assessments/light>) eemol am Joer fir déi eegen Organisatioun maachen, a seng Lëscht vu Moossnamen ëmsetzen.

## Dokumenter a wou een se fënnt

All Dokumenter leien an den Dossieren `docs/legal/` an `docs/security/` vum Quellcode, an all Server weist se ënner **Wéi Dyson-Nestbox funktionéiert** (`/docs/`).

| Dokument | Fichier | Sproochen |
| --- | --- | --- |
| Dëst Dokument iwwer d’Konformitéit | [compliance.lb.md](compliance.lb.md) | EN, FR, DE, LB |
| Modell fir d’Dateschutzerklärung | [privacy-notice.lb.md](privacy-notice.lb.md) | EN, FR, DE, LB, PT |
| Register vun de Veraarbechtungen | [record-of-processing.md](record-of-processing.md) | EN |
| DSFA | [dpia.md](dpia.md) | EN |
| Kontrakt iwwer d’Optragsveraarbechtung | [processor-agreement.md](processor-agreement.md) | EN |
| Plang fir d’Läschen | [retention.md](retention.md) | EN |
| Prozedur bei Datepannen | [breach-procedure.md](breach-procedure.md) | EN |
| Richtlinn fir Inhalter a Kannerschutz | [content-policy.md](content-policy.md#letzebuergesch) | EN, FR, DE, LB |
| Choix vun den Elteren (Pabeierformulaire) | [image-consent.md](image-consent.md) | EN, FR, DE, LB |
| Benotzungskonditiounen; Donnéeë läschen; Dateschutz vun der App | [terms.md](terms.md), [delete-your-data.md](delete-your-data.md), [android-app-privacy.md](android-app-privacy.md) | EN, FR, DE, LB |
| Bedrohungsmodell; Checklëscht fir d’Sécherheet vum Server | [threat-model.md](../security/threat-model.md), [hardening.md](../security/hardening.md) | EN |
| Wat Dyson-Nestbox späichert | D’Säit *Wat Dyson-Nestbox späichert* op all Server | Sechs Sproochen |

Déi intern Dokumenter (Register, DSFA, Kontrakt, Plang fir d’Läschen, Prozedur bei Datepannen) bleiwen op Englesch fir den DSB an de Bedreiwer; Schoule kënne se iwwersetzen, wann néideg. Alles, wat Famillen a Kanner liesen, gëtt et op Englesch, Franséisch, Däitsch a Lëtzebuergesch.
