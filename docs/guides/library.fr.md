<!-- translated from library.md, sha256 549852946dc9 -->
# La bibliothèque de l’école

*Nouveau dans la version 1.20.0 ; borne libre-service et réservations nouvelles dans la version 1.21.0.* La **Bibliothèque de l’école** prête les livres imprimés des rayons de l’école. Les bibliothécaires prêtent et reprennent les livres au comptoir, ajoutent des livres en scannant leur ISBN, impriment des étiquettes à code-barres, des cartes de bibliothèque et des listes de codes-barres par classe, et valident les avis des élèves. Les enfants peuvent aussi emprunter et rendre des livres eux-mêmes à une **borne libre-service** – un ordinateur de la bibliothèque qui ne peut rien faire d’autre. Les élèves voient les livres qu’ils ont et ceux qu’ils ont lus, **réservent** des livres et écrivent des avis. Les familles voient sur la page de leur enfant quels livres de la bibliothèque sont à la maison, lesquels sont réservés et lesquels l’enfant a déjà lus.

Elle est distincte des **Livres** (les livres de lecture que les élèves lisent à l’écran) et de la **Bibliothèque de tâches** (les tâches et quiz que les enseignants partagent).

## Qui peut faire quoi

| | Bibliothécaires (administrateurs, et personnel marqué comme bibliothécaire) | Autre personnel | Élèves | Familles |
|---|---|---|---|---|
| Parcourir les livres, lire les avis validés | ✓ | ✓ | ✓ (livres avec un exemplaire) | à partir des livres de leur enfant |
| Prêter et reprendre, ajouter et modifier des livres, imprimer étiquettes et cartes | ✓ | – | – | – |
| Valider les avis, importer et exporter, réglages | ✓ | – | – | – |
| Écrire un avis | ✓ (affiché tout de suite) | ✓ (validé d’abord) | ✓ (validé d’abord) | – |
| Réserver un livre | ✓ | ✓ | ✓ | voient ceux de leur enfant |
| Voir les prêts | ceux de tout le monde | – | les leurs | ceux de leur enfant |
| Lancer et arrêter la borne libre-service, voir l’historique d’un lecteur | ✓ | – | – | – |
| Utiliser la borne libre-service | – | – | ✓ (sans connexion) | – |

**Administration → Personnel → (un membre du personnel) → Bibliothécaire** fait de quelqu’un un bibliothécaire. Les administrateurs le sont toujours. **Administration → Fonctions → Bibliothèque de l’école** active ou désactive toute la bibliothèque.

## Pour commencer

1. **Paramètres** (Bibliothèque de l’école → ⚙️ Paramètres) : combien de jours un livre peut rester à la maison (14), combien de livres un élève peut avoir à la fois (2), combien de fois un prêt peut être prolongé, si les élèves peuvent prolonger eux-mêmes, combien de livres un élève peut réserver à la fois (3 ; 0 désactive les réservations), combien de jours un livre réservé attend sur la pile (7), si l’on demande aux familles de payer les livres perdus (et des frais de gestion), où les ISBN sont recherchés, et comment les nouvelles étiquettes sont numérotées (B00001, B00002 …).
2. **Faites entrer vos livres**, au choix :
   - **depuis votre ancien système** (Reading Cloud ou un autre) : voir *Importer* ci-dessous ;
   - **un par un** : Livres → **＋ Ajouter un livre**, scannez l’ISBN au dos du livre (ou tapez-le). Dyson-Nestbox cherche le livre et remplit le titre, l’auteur, l’éditeur, l’année, les pages, la description, le prix et la couverture. Vérifiez, choisissez combien d’exemplaires, et enregistrez. Un livre sans ISBN (ou qu’aucun catalogue ne connaît) se saisit à la main. Voir *Où les livres sont recherchés* ci-dessous.
3. **Étiquettes** : chaque exemplaire a besoin d’un code-barres. Si vos livres ont déjà des étiquettes de l’ancien système, scannez-les dans *Ou : codes-barres déjà sur les livres* (ou importez-les). Sinon, Dyson-Nestbox numérote les exemplaires et vous imprimez des **🏷️ Étiquettes** (Code 39, que lit tout scanner USB) à coller à l’intérieur de la couverture.
4. **Listes de codes-barres par classe ou cartes de bibliothèque** : 🧒 Lecteurs → choisissez une classe → **🖨️ Imprimer la liste de codes-barres de la classe** (une feuille par classe, le nom de chaque enfant à côté de son code-barres – gardez-les à la borne), ou Livres → **🪪 Cartes de bibliothèque** pour une carte par élève. Les deux montrent les mêmes codes-barres : un enfant peut utiliser l’un ou l’autre. En scanner un au comptoir ou à la borne choisit l’élève. Sans eux, les bibliothécaires peuvent taper le nom ou le choisir dans la liste de la classe au comptoir.

## Au comptoir

**Bibliothèque de l’école → 🛎️ Comptoir.** Un scanner de codes-barres USB fonctionne comme un clavier : cliquez une fois dans la case et scannez. Sur une tablette ou un téléphone, **📷 Caméra** lit les codes-barres avec la caméra (le lecteur du navigateur quand il y en a un, sinon le lecteur de Dyson-Nestbox pour les ISBN et ses propres étiquettes – il fonctionne aussi sur iPad).

**Prêter des livres :** scannez la carte de l’élève (ou tapez son nom, ou choisissez-le dans une classe), puis scannez chaque livre. Vous pouvez scanner l’étiquette du livre ou son ISBN : avec l’ISBN, c’est un exemplaire en rayon qui est prêté. Dyson-Nestbox prévient, et vous laisse continuer, quand un élève a déjà autant de livres que permis, quand un exemplaire est encore prêté à quelqu’un d’autre (il lui est d’abord repris), ou quand un exemplaire est marqué perdu ou abîmé. La date de retour suit les paramètres ; un samedi ou un dimanche passe au lundi. Changez-la pour un prêt avec *À rendre le*.

**Reprendre des livres :** appuyez sur **↩ Reprendre des livres** et scannez chaque livre. Les livres en retard sont signalés. **Personne suivante** vide le comptoir pour l’élève suivant.

## La borne libre-service

Les enfants font marcher la bibliothèque eux-mêmes, comme avec l’écran libre-service de Reading Cloud :

- **Pour rendre un livre**, ils le scannent. L’écran dit merci (et, gentiment, s’il était en retard).
- **Pour emprunter un livre**, ils scannent le livre, puis **leur nom sur la liste de codes-barres de la classe** (ou leur carte de bibliothèque). L’écran montre la date de retour. Un enfant peut aussi scanner d’abord son nom, puis les livres.
- **Un livre réservé** : si quelqu’un a réservé le livre – ou si l’exemplaire est sur la pile des réservations pour quelqu’un d’autre – il **n’est pas prêté**. L’écran dit *Ce livre est réservé – pose-le sur la pile des réservations*. Quand un livre rendu est attendu par quelqu’un, l’écran dit la même chose, pour qu’il aille directement sur la pile.
- **Cartes de bibliothèque** (1.25.0) : les numéros de carte sont aléatoires – « N », huit chiffres et un chiffre de contrôle –, pour que personne ne puisse deviner le numéro d’un camarade à la borne et emprunter à son nom. Les cartes faites avant la version 1.25.0 (« P00042 ») ont reçu de nouveaux numéros lors de la mise à jour du serveur : **réimprimez les cartes et les listes de codes-barres des classes**. Les numéros importés (par exemple depuis Reading Cloud) peuvent aussi être faciles à deviner : la page des cartes prévient et propose **🔀 Donner de nouveaux numéros à ces cartes**. La borne ne prête qu’à un nom scanné à cette borne juste avant, et ralentit après dix codes inconnus en une minute.
- Un enfant qui a déjà autant de livres que permis est invité à en rendre un d’abord ; un exemplaire marqué perdu, ou un code-barres que la bibliothèque ne connaît pas, va au bibliothécaire.

L’écran est grand, a des sons pour « c’est fait » et « regarde », et des boutons English, Français, Deutsch et Lëtzebuergesch. **📷 Caméra** fonctionne sur une tablette sans scanner. Quelques secondes après chaque scan (une demi-minute une fois un nom scanné), il revient au début, pour que l’enfant suivant ne voie pas les livres du précédent.

**La lancer le matin** (🖥️ Libre-service) :

1. Sur l’ordinateur de la bibliothèque, connectez-vous comme bibliothécaire et ouvrez **Bibliothèque de l’école → 🖥️ Libre-service**. **👀 L’essayer d’abord ici** montre la borne avec votre propre connexion, pour l’essayer.
2. Donnez un nom à l’ordinateur, choisissez un **code PIN** (4 à 8 chiffres) et combien de temps elle tourne (*jusqu’à ce soir*, ou pendant 5 jours), puis **Lancer la borne sur cet ordinateur**.
3. Votre connexion sur cet ordinateur se termine aussitôt. L’ordinateur n’a plus qu’un **laissez-passer de borne** : il peut prêter et reprendre des livres et montrer à un enfant ses propres livres quand il scanne son nom – rien d’autre. Il ne peut ouvrir aucune autre page de Dyson-Nestbox, aucun travail d’élève, aucun message, ni le catalogue ni les paramètres. Un élève qui trouve l’ordinateur ne peut aller nulle part.

**La fermer** : appuyez sur 🔒 et tapez le code PIN (5 erreurs la bloquent 10 minutes), ou appuyez sur **Arrêter** à côté d’elle sous *Bornes en marche* depuis l’ordinateur de n’importe quel bibliothécaire – utile si le code PIN est oublié. Elle s’arrête toute seule à minuit (ou après les jours choisis). Pour un ordinateur de bibliothèque qui ne doit montrer que la borne, ouvrez le navigateur en mode kiosque (par exemple Chrome avec `--kiosk`).

## Réservations

Un élève (ou un membre du personnel) ouvre un livre dans *Trouver un livre* et appuie sur **Réserver ce livre**. Il voit sa place dans la file sous *Livres que j’ai réservés*, et peut annuler.

- Si tous les exemplaires sont prêtés, le **prochain exemplaire rendu** – au comptoir ou à la borne – va sur la **pile des réservations** pour la première personne en attente. L’écran le dit, et la famille reçoit un e-mail : *un livre t’attend à la bibliothèque*.
- Si un exemplaire est en rayon, il apparaît dans **📥 Réservations → En attente** avec **En rayon – le mettre de côté** : sortez-le du rayon et appuyez sur le bouton. D’ici là, un enfant qui scanne cet exemplaire à la borne est invité à le poser sur la pile des réservations.
- Quand l’enfant emprunte le livre (en le scannant à la borne ou au comptoir), la réservation est terminée. Un livre qui n’est pas retiré dans les jours fixés va à la personne suivante en attente, ou retourne en rayon.
- Au comptoir, un bibliothécaire peut quand même prêter un livre réservé à quelqu’un d’autre après un avertissement ; la personne qui l’avait réservé repasse en attente.

**📥 Réservations** montre la pile (quel exemplaire, pour qui, depuis quand) et tous ceux qui attendent, avec **Annuler**.

## Les lecteurs et leur historique

**🧒 Lecteurs** liste les élèves d’une classe avec le nombre de livres qu’ils ont maintenant, qu’ils ont lus et qu’ils ont réservés, et imprime la liste de codes-barres de la classe. Cliquez sur un nom pour voir **tout ce que cet enfant a emprunté** (avec les dates), ses avis et ses réservations. Les familles voient la même chose pour leur propre enfant.

## Prêts, retards et rappels

**📅 Prêté** liste les livres en retard, tous les livres prêtés et les livres rendus, pour toute l’école ou une classe, avec **Prolonger** et **Reprendre**. **✉️ Rappeler aux familles** envoie aux familles des élèves en retard un court message dans leur langue avec leurs e-mails habituels (au plus une fois par jour pour chaque livre). **⬇ CSV** télécharge la liste.

Un exemplaire perdu : appuyez sur **📕 Perdu** à côté du prêt (ou **📕 Perdu ou abîmé** à côté de l’exemplaire sur la page du livre). Cela termine le prêt ; la famille le voit comme perdu. S’il réapparaît, scannez-le dans *Reprendre des livres* : il retourne en rayon.

## Livres perdus et abîmés : ce que paient les familles

*Nouveau dans la version 1.22.0.* Chaque livre peut avoir un **prix** (ce que coûte son remplacement) – saisi, importé (une colonne *Prix*, ou le prix dans une notice MARC), ou rempli par la recherche quand un catalogue donne un prix en euros. Dans **⚙️ Paramètres → Livres perdus et abîmés** :

- **Demander aux familles de payer un livre perdu pendant que leur enfant l’avait** – désactivé tant que vous ne l’activez pas. **Avant de l’activer, vérifiez les règles de votre école** (et, pour une école publique, celles de la commune ou du ministère) pour savoir si et combien on peut demander aux familles : Dyson-Nestbox ne fait qu’enregistrer et informer ; il n’encaisse pas d’argent.
- **Frais de gestion en plus** – les mêmes pour chaque livre perdu (par exemple 2,50 €) ; 0 pour aucun.
- **Prix pour les livres sans prix** – utilisé quand un livre n’a pas de prix.

Quand vous marquez un livre perdu, la fenêtre montre le prix, les frais et le total ; modifiez-les ou décochez *Demander à la famille de payer* pour ce livre. Pour un livre **abîmé**, vous choisissez à chaque fois (pas de frais sauf si vous en tapez). **💶 Livres perdus → ＋ Demander à une famille de payer** ajoute un montant à la main, par exemple pour un livre rendu abîmé.

- Les parents qui **reçoivent les factures de l’école** (Administration → l’élève → Parents ; si personne n’est coché, chaque parent qui exerce l’autorité parentale) reçoivent un e-mail dans leur langue et le voient sur la page de leur enfant, avec le détail du montant. **L’enfant ne le voit pas.**
- **Dyson-Nestbox n’encaisse pas d’argent.** L’école demande le paiement comme d’habitude ; sous **💶 Livres perdus**, vous marquez chaque montant **Payé** ou l’**annulez** (et *Annuler* une erreur). **⬇ CSV** liste tout pour la comptabilité de l’école.
- **Si le livre réapparaît** et est scanné au retour, un montant non payé est annulé automatiquement. S’il était déjà payé, le comptoir le signale, pour que vous puissiez rembourser.

## Avis

Les élèves (et le personnel) donnent de 1 à 5 étoiles et écrivent quelques mots sur la page d’un livre. **Personne d’autre ne voit un avis tant qu’un bibliothécaire ne l’a pas validé** (⭐ Avis → *À lire*). La vérification des mots signale les mots à regarder. Un petit mot revient au lecteur avec votre décision. Les avis validés montrent le prénom et l’année de l’élève – sauf si l’élève a coché *Ne pas montrer mon nom*, ou si la famille n’a pas accepté le partage des travaux de l’enfant ; on lit alors *Un lecteur de 3e année*. Un avis modifié retourne au bibliothécaire. Les avis d’un bibliothécaire sont affichés tout de suite.

## Ce que voient les élèves et les familles

- **Élèves :** la vignette **🏫 Bibliothèque de l’école** → *Mes livres* : les livres qu’ils ont maintenant avec la date de retour (et *Le garder plus longtemps* si c’est permis), *Livres que j’ai réservés* avec leur place dans la file (ou *Il t’attend à la bibliothèque*), les livres à commenter, les livres qu’ils ont lus, leurs avis et s’ils sont publiés, et leur carte de bibliothèque. *Trouver un livre* cherche dans la bibliothèque et réserve des livres.
- **Familles :** sur la page de leur enfant, **🏫 Livres de la bibliothèque** : les livres à la maison avec leurs dates de retour (ceux en retard sont signalés), les livres réservés, *Déjà lus*, et les avis de leur enfant. Un e-mail les prévient quand un livre réservé attend.

## Importer depuis un autre système (Reading Cloud et autres)

**⇄ Importer et exporter → Choisir un fichier.** Dyson-Nestbox lit :

- **des fichiers CSV ou Excel** avec n’importe quels noms de colonnes. Il devine quelle colonne est le titre, l’auteur, l’ISBN, le code-barres du livre (numéro d’inventaire), la cote, l’emplacement, etc., et montre sa proposition avec les premières lignes. Corrigez ce qui est faux, puis **Importer**. Les fichiers séparés par des virgules, des points-virgules ou des tabulations fonctionnent ; enregistrez en *CSV UTF-8* si les accents s’affichent mal.
- **des fichiers MARC 21** (`.mrc`) et **MARCXML**, avec les exemplaires dans les champs d’exemplaires (852 $p, 876 $p, 952 $p ou 949 $p). L’UNIMARC en MARCXchange est lu aussi.

Dans Reading Cloud ou votre ancien système, exportez le **catalogue avec les exemplaires (codes-barres)** – le rapport ou l’export qui a une ligne par exemplaire, ou un export MARC avec les exemplaires. La même page importe :

- **Livres prêtés actuellement** – l’emprunteur (nom, ou prénom et nom, ou numéro de carte), le code-barres du livre, la date de prêt et la date de retour. Les élèves sont retrouvés par leur nom (ajoutez la colonne de la classe si deux élèves ont le même nom).
- **Numéros de carte de bibliothèque** – prénom, nom et numéro de carte, pour que les cartes existantes continuent de fonctionner.

Rien ne change tant que vous n’appuyez pas sur Importer. Un livre déjà présent (même ISBN, ou même titre et même auteur) n’est pas ajouté deux fois : les nouveaux exemplaires vont vers lui, et seules ses informations vides sont remplies. Les lignes qui n’ont pas pu être utilisées sont listées avec la raison.

## Exporter

**Livres et exemplaires (CSV)** (une ligne par exemplaire, le format que la plupart des systèmes de bibliothèque importent), **MARC 21** et **MARCXML** (avec les exemplaires en 852), **Prêts**, **Avis**, **Cartes de bibliothèque**, ou **Tout (ZIP)**. Les prêts, les avis et les cartes contiennent des noms d’élèves : gardez ces fichiers en sûreté et supprimez-les quand vous n’en avez plus besoin. Chaque export est inscrit dans le journal d’activité.

## Où les livres sont recherchés

*1.22.0.* Quand vous scannez un ISBN, le serveur de l’école interroge en même temps tous les catalogues cochés dans les paramètres :

| Catalogue | Bon pour | Donne |
|---|---|---|
| **Open Library** (Internet Archive) | les livres dans toutes les langues | informations, couvertures, souvent une description |
| **Bibliothèque nationale de France** | les livres en français | informations exactes, la langue, parfois un résumé et un prix en euros |
| **Deutsche Nationalbibliothek** | les livres en allemand | informations exactes, un prix en euros |
| **Library of Congress** (nouveau) | les livres en anglais, surtout américains et beaucoup de livres britanniques pour enfants | informations exactes, souvent un court résumé |
| **Google Books** | tout | titre, auteur, éditeur, année et parfois un prix – depuis la version 1.25.0 ni ses descriptions ni ses couvertures, car les conditions de l’API de Google ne permettent pas d’en garder des copies. Les descriptions ou couvertures prises chez Google avant la version 1.25.0 peuvent être remplacées en modifiant le livre. |

Le premier catalogue (dans l’ordre ci-dessus) qui connaît une information la remplit. **La description** est la plus longue dans la langue du livre, pour qu’un vrai texte de présentation l’emporte sur une note d’une ligne. **Les couvertures** sont récupérées et la plus grande vraie image vient en premier (les images de remplacement sont écartées) ; le choix montre d’où vient chacune et sa taille. Vous pouvez toujours photographier la couverture à la place.

Les bibliothèques nationales donnent des informations exactes, mais rarement des couvertures ou des textes de présentation : ceux-ci appartiennent aux éditeurs et sont vendus par des bases commerciales (Nielsen, VLB, Electre). Le catalogue ouvert de la British Library est en cours de déménagement et n’a pas de service stable pour l’instant ; il pourra être ajouté quand il en aura un. Une **clé d’API Google Books** (gratuite chez Google) permet plus de recherches par jour : l’administrateur du serveur règle `GOOGLE_BOOKS_KEY` (voir la configuration) ; elle n’est jamais envoyée aux navigateurs.

## Vie privée

- Pour rechercher un ISBN, le **serveur** de l’école interroge les catalogues choisis dans les paramètres – Open Library, la Bibliothèque nationale de France, la Deutsche Nationalbibliothek, la Library of Congress et Google Books – en n’envoyant **que l’ISBN**. Aucun nom, aucun élève, aucune adresse d’appareil n’est envoyé. Les couvertures sont copiées sur le serveur de l’école, pour que les appareils des élèves ne chargent des images que depuis l’école. Décochez un catalogue dans les paramètres pour ne plus l’utiliser.
- Les prêts et les avis sont conservés tant que l’élève est à l’école et vont dans le **paquet Hatch** de fin d’année. Quand un élève part, ses avis et ses réservations sont supprimés (un livre sur la pile pour lui va à la personne suivante) et son nom est retiré de tout livre pas encore rendu, pour que le bibliothécaire puisse quand même retrouver l’exemplaire.
- Les **montants à payer** pour des livres perdus ou abîmés (1.22.0) contiennent l’enfant, le livre, les montants et s’ils ont été payés ; ils sont vus par les bibliothécaires et les parents qui reçoivent les factures de l’école, figurent dans l’export de la bibliothèque, et sont supprimés avec le compte de l’enfant – tenez la comptabilité de l’école en dehors de Dyson-Nestbox.
- Les **réservations** contiennent le livre, l’enfant et les dates ; celles qui sont terminées sont conservées comme les prêts, dans l’historique de l’enfant à la bibliothèque.
- **La borne libre-service** ne garde qu’un laissez-passer aléatoire dans un cookie sur cet ordinateur (le serveur en garde une empreinte, le nom de l’ordinateur, qui l’a lancée et quand elle a servi pour la dernière fois). Quand un enfant scanne son nom, elle montre son prénom, ses livres et les dates de retour – ce qu’un bibliothécaire au comptoir lui dirait – et revient au début en moins d’une demi-minute. Placez l’écran là où les autres enfants de la file ne peuvent pas lire par-dessus l’épaule. Le code PIN n’est conservé que sous forme d’empreinte.
- Le registre des traitements et les notices d’information sur la vie privée mentionnent la bibliothèque (voir [documents juridiques](../legal/README.md)).
