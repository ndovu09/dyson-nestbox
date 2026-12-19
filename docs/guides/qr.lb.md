<!-- translated from qr.md, sha256 53158c3c2da6 -->
# QR-Coden {#qr-codes}

*Nei an der Versioun 1.41.0.* D’Personal mécht QR-Code fir Linken, WLAN, Kontakter an E-Mailen, vill op eemol aus enger Lëscht, an dréckt se op Blieder mat Etiketten oder mat engem Etikettendrécker. Maacht **🔳 QR-Coden** am Menü op, oder aus der **Geschiirkëscht fir d’Klass**.

All Code gëtt op Ärem Apparat gemaach. Wat Dir antippt, gëtt néierens higeschéckt, a kee frieme Service gëtt benotzt.

## Ee Code {#one-code}

Wielt, wat de Code enthält:

- **Link / Text:** eng Webadress, e Saz oder en Numm vun engem Sall. Wann enger Adress den `https://` feelt, bitt d’Säit un, en derbäizesetzen: Ouni weise vill Telefonen nëmmen den Text, amplaz d’Säit opzemaachen.
- **Wi-Fi:** den Numm vum Netz, d’Aart vu Verschlësselung an d’Passwuert. Wien de Code scannt, ass am Netz: Benotzt e fir e Gaaschtnetz.
- **Kontakt:** Numm, Organisatioun, Telefon, E-Mail a Websäit, als Kontaktkaart gespäichert.
- **E-Mail:** mécht en neie Message mat Adress, Sujet an Text op.

D’Säit weist de Code a wéi voll en ass. Duerno:

- **SVG eroflueden (Vektor)** fir an all Gréisst ze drécken, oder **PNG eroflueden**.
- **Faarwen, Logo a Feelerkorrektur:** Loosst de Code donkel op hellem Hannergrond. D’Säit warnt, wann d’Faarwen ze blatzeg oder vertosch sinn. E Logo an der Mëtt stellt d’Feelerkorrektur op H.
- Wann de Browser selwer Code liese kann, liest d’Säit de fäerdege Code zréck a seet et.

## Vill Coden aus enger Lëscht {#many-codes-from-a-list}

Maacht **Vill Coden** op a schreift eng Zeil pro Code:

```
Sall 12 ; https://example.org/sall-12
Bibliothéik ; https://example.org/bibliotheik
```

- Den Deel virum `;` ass d’**Beschrëftung**, déi nieft de Code gedréckt gëtt. Den Deel duerno ass dat, wat de Code **enthält**.
- Eng Zeil ouni `;` ass nëmmen eng Beschrëftung. De Code enthält dann d’Muster aus dem Feld drënner; `{label}` steet fir d’Zeil an `{n}` fir hir Nummer. Beispill: `https://example.org/sall/{n}`.
- **Lëscht aus enger Klass fëllen** gëtt eng Zeil pro Kand, mat Virnumm an Initial. **Lëscht aus Säll fëllen** gëtt eng Zeil pro Sall.
- Bis zu 500 Coden op eemol.

Jidderee kann e gedréckte Code scannen. Schreift näischt Privates dran: keng Passwierder a keng Notizen iwwer e Kand.

## Blieder mat Etiketten (A4) {#sticker-sheets-a4}

Wielt d’Blat no der Gréisst vun enger Etikett: 65, 24, 21, 14 oder 8 pro Blat, normaalt Pabeier fir auszeschneiden, oder **Mäin eegent Blat…** mat Ären eegene Moossen a Millimeter.

1. Dréckt op **Testsäit drécken (nëmmen Ëmrëss)** an dréckt se op normaalt Pabeier.
2. Wielt an der Dréckfënster **A4**, Gréisst **100 %** („tatsächlech Gréisst“) a **keng Ränner**.
3. Haalt d’Testsäit géint d’Luucht un e Blat Etiketten. Wann d’Ëmrëss net passen, benotzt **No riets réckelen** an **No ënne réckelen**, a Millimeter, a probéiert nach eng Kéier.
4. Leet e Blat Etiketten an den Drécker an dréckt op **Blat drécken**.

**Ufänke bei der Etikett Nummer** setzt e Blat fort, dat schonn ugefaangen ass. Fir een eenzele Code fëllt **Wéi vill Etikette mat dësem Code** d’Blat mat Kopien.

D’Blieder ënnerscheede sech e bëssen tëscht den Hiersteller: Test ëmmer fir d’éischt.

## Thermo-Etikettendrécker {#thermal-label-printers}

Wielt ënner **Thermo-Etikettendrécker** d’Opléisung vum Drécker (203 oder 300 dpi) an d’dréckbar Breet a Millimeter. De Fichier ass reng schwaarz-wäiss, an all Quadrat vum Code huet eng ganz Zuel vun Dréckerpunkten. Wann de Code bei där Breet ze dicht wier fir gescannt ze ginn, seet d’Säit et a gëtt kee Fichier: Huelt eng méi breet Etikett oder manner Inhalt.

## Tipps {#tips}

- Test ee Code mat engem Telefon, ier Dir vill dréckt.
- Méi kuerzen Inhalt gëtt e Code mat méi grousse Quadrater, dee vu méi wäitem ze liesen ass.
- Loosst de wäisse Rand ëm de Code: Scanner brauchen en.

## Fir Admins {#for-admins}

**Administratioun → Funktiounen → QR-Coden** schalt d’Tool aus. Näischt gëtt gespäichert, also gëtt et näischt ze läschen. Klassecoden, Bréiwer an d’Etikette vun de Risikobewäertunge behalen hir QR-Coden op alle Fall.
