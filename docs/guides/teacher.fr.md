<!-- translated from teacher.md, sha256 dd76e9130379 -->
# Guide pour les enseignants

## Lancer votre classe

1. Acceptez l’invitation reçue par e-mail et choisissez un mot de passe (ou utilisez *Se connecter avec Google/Microsoft* si votre école l’a mis en place).
2. Ouvrez votre classe et choisissez **🔳 Code QR de la classe et cartes de connexion**. Imprimez :
   - l’**affiche avec le code QR de la classe** – mettez-la au mur ou sur une carte près des tablettes ;
   - les **cartes de connexion** – une par élève, avec ses trois images (ou son code PIN) et un code QR personnel pour la maison. Envoyez-les à la maison dans une enveloppe fermée.
3. Montrez à la classe comment se connecter : ouvrir l’appareil photo ou l’application → scanner le code QR de la classe → toucher son prénom → toucher ses 3 images.
4. Quand un élève a terminé, il touche **👋 J’ai fini** pour que l’élève suivant puisse utiliser la tablette.

### Les élèves qui travaillent ensemble

Quand deux enfants ou plus font une tâche ensemble sur une tablette, ils touchent **👫 Vous travaillez ensemble ?** après avoir scanné le code QR de la classe, touchent tous leurs prénoms (jusqu’à quatre), puis chaque enfant touche ses trois images à son tour. L’en-tête montre alors tous leurs prénoms.

Tout ce qu’ils ajoutent va dans **le nid de chaque enfant**, sous forme de copie séparée marquée **👫 Avec …**. Chaque enfant garde sa copie même si un camarade quitte l’école, et chaque famille ne la voit que dans le nid de son propre enfant. Les parents voient **👫 Travail de groupe**, mais pas les prénoms des autres enfants.

- **Valider, renvoyer et donner un retour** sur une copie s’applique à tout le groupe : vous ne le faites qu’une fois. Les enregistrements de retour sont copiés aussi.
- **Les annotations au stylo et les notes épinglées** ne vont que sur la copie que vous annotez.
- **Les quiz, l’orthographe, les tables de multiplication, la lecture à voix haute et les applications d’entraînement** ne comptent que pour le premier enfant connecté, car ils mesurent l’apprentissage d’un seul enfant. Demandez aux élèves de les faire seuls.
- Si un enfant du groupe n’a pas l’accord pour que d’autres familles voient ses photos, les copies dans les nids des autres enfants vous attendent avec la mention **🛡️ À vérifier avant que les familles puissent le voir** (voir [Choix des parents](#parents-choices)).
- Toucher **👋 J’ai fini** déconnecte tout le groupe.

Si le code QR de la classe est un jour partagé hors de l’école, choisissez **Créer un nouveau code de classe** – l’ancien cesse aussitôt de fonctionner. Si d’autres connaissent les images d’un élève, ouvrez l’élève et choisissez **Nouvelles images**.

## Vue élève : voir votre classe comme un élève (1.17.0)

Ouvrez **Voir en tant que ▾** en haut de la page et choisissez **🧒 Élève** (avec plusieurs classes, choisissez-en une), ou appuyez sur **🧒 Vue élève** sur la page de votre classe. Vous devenez l’**élève test** de la classe (🧪) et voyez exactement ce que voient vos élèves : leurs tâches, quiz, orthographe, applications d’entraînement et leur propre nid. Tout ce qu’ajoute l’élève test va dans votre liste **À approuver** comme le travail de n’importe quel élève : vous pouvez donc essayer une tâche entière des deux côtés.

- **🏫 Retour à la vue personnel** dans la barre violette, ou **👋 J’ai fini**, vous ramène directement. Vous restez connecté. Le menu **Voir en tant que ▾** dans la barre violette passe à la vue famille de la même classe, à votre vue personnel, ou – si vos propres enfants sont à l’école – à la vue parent.
- **🧹 Recommencer** supprime tout ce qu’a fait l’élève test et vous en donne un vide.
- Pendant que vous êtes dans la vue élève, vous n’avez aucun pouvoir de membre du personnel.
- L’élève test n’a ni famille, ni images de connexion, ni carte. Les élèves ne le voient jamais sur le code QR de la classe, et il ne compte ni dans les chiffres de l’école ni en fin d’année. Chaque classe a le sien, partagé par tout son personnel.
- Les administrateurs peuvent l’utiliser pour n’importe quelle classe.
- **👪 Vue famille** (1.18.0) : voyez ce que voit une famille de la classe – les travaux approuvés de l’élève test, la vie de la classe, les nouvelles et le calendrier – en tant que famille test de l’élève test. Vous pouvez regarder, mais pas envoyer de messages ni réserver de rencontres. Passez d’une vue à l’autre avec **Voir en tant que ▾** dans la barre violette (**🧒 Élève** ou **🏡 Famille**).
- **📺 Au tableau** (1.18.0) : la vue élève en plein écran, avec seulement un petit bouton **Retour à la vue personnel** dans le coin, pour montrer à la classe comment rendre un travail.
- **🧒 Essayer comme un élève** (1.18.0) sur une tâche, un quiz, une liste d’orthographe ou une série de tables (dans son éditeur ou sa page de résultats) ouvre la vue élève directement dessus.
- **⚙️ Paramètres** dans la barre violette : la langue et les réglages de lecture de l’élève test (police pour la dyslexie, taille du texte, lecture à voix haute…), pour vérifier ce que verra un enfant en particulier.
- L’élève test est grisé dans **Élèves** et laissé de côté dans le carnet de notes, les notes pour le bulletin, les exports, les vues d’ensemble des tâches, l’orthographe, les tables de multiplication, le vocabulaire et les résultats d’entraînement. Les résultats des quiz montrent ses essais grisés, marqués « test, non compté ».

## Vidéos : couper et ajouter un titre (1.18.0)

Quand un élève (ou vous, ou une famille) ajoute une vidéo, il peut la **✂️ couper** – appuyer sur **Début ici** et **Fin ici** pendant la lecture, ou déplacer les curseurs – et ajouter un court **titre** qui s’affiche sur ses quatre premières secondes. Le serveur coupe la vidéo et dessine le titre en la préparant (il lui faut ffmpeg, dont la vidéo a déjà besoin). Le titre s’affiche aussi au-dessus de la vidéo dans le nid.

## L’album annuel de l’école (1.18.0)

Si votre école l’utilise (**Administration → Fonctions → Album annuel de l’école**), les familles reçoivent une question de plus : les photos et vidéos de leur enfant peuvent-elles être imprimées dans l’album annuel de l’école ? Chaque parent exerçant l’autorité parentale doit répondre oui. Alors seulement, Dyson-Nestbox garde une **copie en pleine qualité** des photos et vidéos où l’enfant est visible (normalement elles sont réduites).

- Sur n’importe quelle photo ou vidéo approuvée, appuyez sur **📚 Pour l’album annuel**. C’est refusé si la famille n’a pas accepté.
- L’administrateur de votre école prépare l’album sous **Administration → Album annuel**, à partir de tout ce que les enseignants ont choisi dans chaque classe.
- **📚 Album annuel** sur la page de la classe liste ce qui a été choisi. Téléchargez chaque fichier (en pleine qualité quand il y a une copie) ou **⬇️ Tout télécharger** en ZIP.
- Si une famille dit non plus tard, les copies en pleine qualité sont supprimées dans l’heure et le travail sort de la liste de l’album. Les téléchargements sont vérifiés à chaque fois par rapport au choix de la famille et notés dans le journal d’activité.
- N’utilisez les fichiers que pour l’album, et supprimez vos copies téléchargées une fois qu’il est imprimé.
- 1.20.0 : avant qu’un ZIP soit créé, vous confirmez que **seuls des enfants dont les familles ont accepté sont reconnaissables** – une photo peut montrer un camarade à l’arrière-plan : écartez-la ou recadrez-la – et vous pouvez choisir des **noms de fichiers neutres** (`wren-class-0001.jpg`) au lieu des prénoms des enfants. Si l’école envoie les fichiers à un imprimeur, il faut un court contrat avec l’imprimeur (modèle : [contrat de sous-traitance, « Printers »](../legal/processor-agreement.md)).

## La bibliothèque de l’école (1.20.0)

Si votre école prête des livres imprimés avec Dyson-Nestbox, **🏫 Bibliothèque de l’école** dans le menu permet à chaque membre du personnel de parcourir les livres. Les bibliothécaires (l’administrateur les désigne) prêtent et reprennent aussi les livres au comptoir, ajoutent des livres en scannant l’ISBN, impriment des étiquettes, des cartes de bibliothèque et des listes de codes-barres par classe, valident les avis des élèves, voient l’historique de lecture de chaque enfant, et lancent la **borne libre-service** où les enfants empruntent et rendent eux-mêmes les livres (1.21.0). Les élèves peuvent réserver des livres. 1.22.0 : les livres ont un prix, et on peut demander aux familles d’un enfant qui a perdu un livre de le payer (💶 Livres perdus). Voir le [guide de la bibliothèque de l’école](library.fr.md).

**🔤 Sons et lettres** (1.23.0) : choisissez la ou les langues et la série de votre classe, montrez les sons et les mots au tableau avec votre propre voix enregistrée, évaluez chaque enfant son par son, et voyez la classe par série ; les enfants s’entraînent avec de petits jeux en classe ou à la maison, et les résultats vont dans le carnet de notes. Voir le [guide Sons et lettres](phonics.fr.md).

**📖 Histoires décodables et fiches à imprimer** (1.24.0) : **Sons et lettres → Histoires** – de courts livres pour chaque série à lire au tableau ou sur les tablettes des enfants, et les vôtres (chaque mot est vérifié par rapport aux sons de la série pendant que vous écrivez) ; **Sons et lettres → Imprimer** – tapis de sons, cartes de sons, cartes de mots et cartes de mots-outils. Voir le [guide Sons et lettres](phonics.fr.md).

**🏡 Lecture à la maison** (1.24.0) : les familles (et les enfants) notent la lecture faite à la maison ; l’onglet **Lecture à la maison** de la classe montre chaque enfant, vous permet d’écrire un petit mot en retour et de lancer des **défis lecture** pour toute la classe. Voir [lecture à la maison](home-reading.fr.md).

**📋 Formulaires** (1.24.0) : interrogez les familles au sujet d’une sortie, d’une activité ou d’un club ; voyez qui a répondu, relancez les autres, enregistrez les coupons papier et imprimez la liste. Voir [formulaires de sorties et d’activités](forms.fr.md).

**1.27.0 :** **⚽ Clubs** avec places, liste d’attente et appel ([clubs](clubs.fr.md)) ; **🧩 Plans d’apprentissage** pour les enfants qui ont besoin d’un soutien supplémentaire ([plans d’apprentissage](plans.fr.md)) ; **🪑 Plan de classe** et **⭐ Félicitations** dans la classe – sans points ni classements ([plans de classe et félicitations](seating-praise.fr.md)) ; **🔧 Signaler un problème** dans Salles ; **🎓 Formations** – les règlements que vous avez lus et les formations que vous avez suivies ([formations](training.fr.md)).

**1.40.0 :** **⚠️ Évaluations des risques** ([évaluations des risques](risks.fr.md)) : rédigez-en une pour un équipement ou une activité, envoyez-la pour validation, imprimez son étiquette QR, et renouvelez-la quand vous êtes prévenu qu’elle va expirer.

**1.44.0 :** les tâches, les phrases « Je sais… », les listes d’orthographe, les textes de lecture et les livres peuvent être écrits dans **les langues choisies par votre école** (Administration → Paramètres → École) – pour une école gambienne, par exemple, en mandinka ou en wolof à côté de l’anglais. Une tâche en plusieurs langues montre aux élèves un bouton par langue. Les appareils ne savent pas lire la plupart de ces langues à voix haute : enregistrez les mots ou les consignes avec 🎙️.

**1.42.0 :** **📶 Peu de données et hors ligne** ([Peu de données et hors ligne](low-data.fr.md)). Sous **Paramètres → 📶 Données et hors ligne**, vous pouvez activer le mode économie de données (les images et les vidéos se chargent quand on les touche), et garder sur votre propre appareil les pages que vous ouvrez : votre tableau de bord, votre classe, les nouvelles et le calendrier peuvent alors être lus sans connexion pendant 12 heures. Les élèves peuvent garder sur un appareil des livres issus de collections publiques, et les résultats des exercices de tables de multiplication, d’orthographe et de sons et lettres sont envoyés plus tard quand la connexion tombe.

**1.41.0 :** **🔳 Codes QR** ([codes QR](qr.fr.md)) : créez un code pour un lien, le Wi-Fi, un contact ou un e-mail, ou plusieurs à la fois depuis une liste (un par salle, par élève, par casier), et imprimez-les sur des feuilles d’étiquettes A4 ou une imprimante d’étiquettes. Créés sur votre appareil : rien n’est envoyé nulle part.

**🚪 Salles** (1.26.0) : réservez la salle polyvalente, la salle informatique ou le chariot d’iPad par période, une fois ou chaque semaine ; voir [salles et matériel](rooms.fr.md).

**🧑‍🏫 Remplacements** (1.24.0) : absent pour un jour ou quelques semaines ? **Paramètres de la classe → Donner un remplacement** confie la classe à un collègue ou à un remplaçant jusqu’à une date – cela se termine tout seul. Voir [remplacements](cover.fr.md).

## Choix des parents {#parents-choices}

Les parents décident si leur enfant peut utiliser Dyson-Nestbox, si des photos et vidéos de leur enfant peuvent être conservées, si la voix de leur enfant peut être enregistrée, et si d’autres familles peuvent voir des photos de leur enfant. Dyson-Nestbox fait respecter leurs réponses. L’onglet **🛡️ Choix des parents** sur la page de votre classe les montre pour chaque élève :

✓ permis · ✕ pas permis · ⏳ pas encore de réponse · ⚠️ les parents ont répondu différemment · ½ en attente de l’autre parent. **Tout ce qui n’est pas ✓ compte comme non.**

- **⏳ sur le nom d’un élève :** aucun parent n’a encore accepté. L’enfant peut se connecter et regarder, mais rien de ce qu’il fait n’est enregistré. Relancez la famille, ou enregistrez son formulaire papier.
- **📷✕ :** les photos et vidéos de cet enfant vous attendent, même si votre classe n’a pas besoin de validation. Approuvez seulement si l’enfant **ne se voit pas** (une photo d’une maquette, d’une page, d’une plante…). Dyson-Nestbox vous demande de confirmer et garde votre confirmation.
- **🎤✕ :** l’enfant ne peut pas faire de notes vocales, de vidéos ni d’enregistrements de lecture.
- **👥✕ :** en travail de groupe, les copies dans les nids des camarades vous attendent ; approuvez seulement si cet enfant ne se voit pas.
- **À vérifier à cause des choix des parents :** quand un parent change d’avis, le travail déjà partagé est aussitôt caché aux familles et listé ici. Ouvrez le nid de l’élève et supprimez-le, ou choisissez **Je l’ai vérifié**. Les enregistrements de lecture d’un enfant sans accord pour la voix sont listés avec un bouton **Supprimer**.
- **Formulaires papier :** **Détails → Enregistrer un formulaire papier, une lettre ou un e-mail**. Notez qui l’a signé et gardez le papier.
- **Tout approuver** saute les travaux qui demandent une vérification.
- **Écoutez aussi l’enfant.** Même avec le oui des parents, ne prenez pas et ne partagez pas la photo d’un enfant qui ne le veut pas.

Plus de détails pour les administrateurs : [Choix des parents](../admin/consent.md) (en anglais).

## La page de votre classe

Les sections d’une classe sont rangées en cinq groupes (1.35.1). La première ligne montre les groupes ; la ligne du dessous montre les sections du groupe où vous êtes. Le nom d’un groupe ouvre sa première section. Le nombre de travaux qui vous attendent s’affiche sur **Travail** tant qu’un autre groupe est ouvert. Les sections que votre école a désactivées n’apparaissent pas.

| Groupe | Ses sections |
|---|---|
| **Travail** | 🥚 À approuver · 🪺 Nid de la classe · 📝 Tâches · 📒 Carnet de notes |
| **Classe** | 👧 Élèves · ⭐ Félicitations · 🪑 Plan de classe · 🧩 Plans d’apprentissage · ⚙️ Paramètres de la classe |
| **Activités** | 🐝 Orthographe · ✖️ Tables de multiplication · 🗣️ Vocabulaire · ❓ Quiz · 🎬 Vidéos · 🎮 Entraînement |
| **Lecture** | 📖 Lecture à voix haute · 📚 Livres · 🏡 Lecture à la maison |
| **Familles** | 🛡️ Choix des parents · 📋 Formulaires |

| Onglet | Ce que vous y faites |
|---|---|
| 🥚 **À approuver** | Les travaux qui vous attendent. **Approuver** (les familles peuvent les voir), **Renvoyer** avec une note sur ce qu’il faut améliorer, ou marquer **Personnel uniquement**. |
| 🪺 **Nid de la classe** | Tout ce qui a été approuvé dans la classe. |
| 👧 **Élèves** | Le nid de chaque élève. Ajoutez un travail pour un élève (par ex. une photo de sa maquette). |
| 📝 **Tâches** | Les devoirs. |
| 🐝 **Orthographe** · ✖️ **Tables de multiplication** | Listes d’orthographe de la semaine et entraînement aux tables. |
| 📖 **Lecture à voix haute** | Des textes que les élèves lisent à voix haute et enregistrent ; vous écoutez et évaluez. |
| 📒 **Carnet de notes** | Niveaux du programme, résultats et notes pour le bulletin. |
| ❓ **Quiz** | Quiz et résultats. |
| 🎬 **Vidéos** | Des vidéos sûres pour la classe. |
| ⚙️ **Paramètres de la classe** | Mode de connexion, validation, code de la classe. |

## Tâches

**Nouvelle tâche** : titre, consignes (écrivez-les dans autant de langues que vous voulez parmi l’anglais, le français, l’allemand et le luxembourgeois – chaque élève voit sa langue, ou la première que vous avez écrite), une **consigne enregistrée** facultative (idéale pour les jeunes élèves), une image, un lien vers un site autorisé, une date de remise, et toute la classe ou des élèves choisis.

Les élèves voient la tâche avec un bouton 🔊 *Lis-le-moi*, qui lit les consignes à voix haute en surlignant chaque mot. Il utilise les voix intégrées à la tablette ; beaucoup de tablettes n’ont pas de voix luxembourgeoise : pour le luxembourgeois (et pour les plus jeunes), enregistrez les consignes. Voir [Réglages de lecture et d’affichage](accessibility.fr.md).

### Plusieurs classes et tâches répétées

En créant une tâche, vous pouvez aussi :

- **La donner aussi à ces classes** : cochez vos autres classes et chacune reçoit sa propre copie (toute la classe). Le choix d’élèves précis ne s’applique qu’à la première classe.
- **Visible pour les élèves à partir du** : choisissez un jour plus tard ; jusque-là, les élèves et les parents ne la voient pas.
- **Répéter** : chaque jour, chaque jour d’école (du lundi au vendredi), chaque semaine ou chaque mois, **jusqu’à** une date de fin. Une copie est faite pour chaque jour et apparaît aux élèves ce jour-là ; si vous fixez une date de remise, chaque copie garde le même écart. Jusqu’à 200 copies en une fois.

Dans l’onglet **Tâches**, les copies prévues sont regroupées sous **🗓 Prévues** : vous voyez la prochaine, et *n autres prévues* replie le reste. Chaque copie peut être modifiée séparément. Quand vous en supprimez une, vous choisissez **Seulement celle-ci** ou **Celle-ci et toutes les suivantes** (dans chaque classe où elle a été donnée).

### Des fiches sur lesquelles les élèves travaillent directement

Ajoutez une image à une tâche (une fiche, une carte, un schéma, une droite numérique) et cochez **Les élèves travaillent sur cette image**. Les élèves ont alors un grand bouton **📝 Travailler sur la fiche** : l’image s’ouvre dans le carnet à dessin, et ils peuvent

- dessiner et colorier dessus, avec annulation ;
- utiliser **🔤 Étiquette** et toucher l’image pour y écrire un mot ou une phrase (par exemple les parties d’une plante) ;
- ouvrir **🎤 Explique ta réflexion** et s’enregistrer en disant comment ils ont trouvé (seulement si la famille a accepté les enregistrements de la voix).

L’image terminée et l’enregistrement vont ensemble dans leur nid, comme n’importe quel travail, et vous pouvez l’annoter comme d’habitude. Une fiche en PDF ? Enregistrez la page comme image, ou prenez-la en photo, et ajoutez-la. Les photos de fiches ne doivent jamais montrer un enfant.

### « Je sais… » et comment ça s’est passé

Sous les consignes, écrivez ce que les élèves doivent savoir faire (**🎯 Je sais…**, dans autant de langues que vous voulez, par exemple *additionner deux nombres jusqu’à 20*). Les élèves le voient sur la tâche, et quand ils rendent leur travail, ils disent comment ça s’est passé : **😀 Oui, je sais**, **🙂 Presque** ou **🤔 Pas encore**. Vous voyez leur réponse sur le travail ; ils peuvent la changer plus tard dans leur nid. C’est l’avis de l’élève, pas une note – mettez votre jugement dans le carnet de notes.

### Tâches loin de l’écran {#tasks-away-from-the-screen}

Cochez **Cette tâche se fait loin de l’écran** pour tout ce que les élèves font avec leurs mains, dehors ou en groupe : construire, trier, chercher des feuilles, une expérience. Ajoutez si vous voulez combien de minutes cela doit prendre. Les élèves voient alors **Commencer – pose la tablette**, qui affiche une page verte et calme avec une horloge pendant qu’ils travaillent, puis **Je suis de retour – ajouter une photo de mon travail** quand ils ont fini. Cela soutient l’objectif du ministère d’un bon équilibre entre le temps d’écran et les activités dans le monde réel.

## Retours

Sur n’importe quel travail : écrivez un commentaire, enregistrez une note vocale et/ou ajoutez un autocollant. Le retour est montré à l’élève et, une fois approuvé, à la famille. Utilisez **Renvoyer pour amélioration** quand vous voulez que l’élève réessaie.

### Annotations au stylo et notes sur le travail {#pen-marks-and-notes-on-work}

Sur un travail avec une image (la photo d’une fiche, un dessin, une page d’écriture), choisissez **✏️ Annoter** :

- dessinez sur l’image avec un stylo rouge, bleu, vert, orange ou noir (trois tailles, avec annulation) ;
- touchez **📍 Ajouter une note**, puis un endroit de l’image, pour y épingler une courte note écrite et/ou une note vocale.

Les élèves et les familles voient les annotations sur l’image et des épingles numérotées qu’ils touchent pour lire ou écouter chaque note. L’image de l’élève n’est jamais modifiée : les annotations sont enregistrées sur un calque transparent à part. Pour retirer les annotations, choisissez **Supprimer les annotations** en dessous, dans le retour.

### Prochaines étapes

Quand vous écrivez un retour, cochez **👣 Ce commentaire est une prochaine étape**. Il s’affiche en vert sur le travail et va dans la liste **Prochaines étapes** de l’enfant : en bas de l’écran d’accueil de l’élève, sur la page de la famille et sur la page de l’élève pour le personnel (les dix plus récentes). Il apparaît aussi dans le journal à imprimer et dans le livre de l’année.

### Cœurs et commentaires des familles

Les familles peuvent toucher **🤍** sur le travail de leur propre enfant et écrire un court commentaire bienveillant. Les cœurs ne sont qu’un compteur. **Les commentaires vous attendent** : ils apparaissent sous **🥚 À approuver** (*Commentaires des familles à vérifier*) et sur votre page d’accueil, et l’enfant – et le reste de la famille – ne voient un commentaire qu’une fois que vous l’avez approuvé. Supprimez tout ce qui ne convient pas à l’enfant. Aucune autre famille ne voit jamais le travail, les cœurs ou les commentaires d’un autre enfant.

## Journal à imprimer

Sur la page d’un élève, **📖 Journal à imprimer** fait un livre des travaux de cet enfant pour n’importe quelle période (le mois dernier, les 3 derniers mois, toute l’année ou vos propres dates), dans l’une des six langues : chaque travail avec ses images, retours, prochaines étapes, « Je sais… » et commentaires approuvés des familles, les travaux dont il est le plus fier d’abord. Il ne contient que ce que la famille peut voir : vous et les parents imprimez le même livre. Ouvrez-le, puis imprimez ou choisissez *Enregistrer en PDF*. Rien n’est conservé : il est refait à chaque fois.

## Œufs de fierté et Montrer mon nid {#proud-eggs-and-show-my-nest}

Les élèves touchent **☆** sur les travaux dont ils sont le plus fiers (jusqu’à 30). Vous pouvez mettre une étoile à la place des élèves trop jeunes pour le faire eux-mêmes. Les travaux étoilés :

- viennent en premier dans **⭐ Montrer mon nid**, un diaporama en plein écran pour les soirées des parents ou pour que les élèves présentent leurs apprentissages (ouvrez-le depuis la page de l’élève, ou les élèves depuis leur écran d’accueil ; balayez ou utilisez les flèches) ;
- sont montrés à côté de vos niveaux du programme dans les **notes pour le bulletin** ;
- ouvrent le **livre de l’année** à imprimer dans le paquet Hatch.

Rien n’est enregistré pendant le diaporama.

## Carnet de lecture à voix haute {#reading-aloud-log}

L’onglet **📖 Lecture à voix haute** permet aux élèves de s’enregistrer en lisant un court texte : vous entendez chaque enfant lire sans vous asseoir avec chacun.

1. **Nouveau texte à lire** : donnez-lui un titre, choisissez la langue et tapez ou collez le texte (seulement des textes que vous avez le droit de copier).
2. Les élèves ouvrent **📖 Lecture à voix haute** sur leur écran d’accueil, appuient sur le bouton rouge, lisent le texte à voix haute et envoient l’enregistrement. La durée de l’enregistrement est mesurée automatiquement.
3. Choisissez **🎧 Écouter et évaluer**. Écoutez l’enregistrement, touchez chaque mot que l’élève a mal lu (il devient rouge), vérifiez la durée et ajoutez si vous voulez une note pour l’élève, puis **Enregistrer**.

Dyson-Nestbox calcule alors les **mots lus correctement par minute**. La page de l’élève et les notes pour le bulletin montrent une courbe de ce chiffre sur l’année. Il n’y a pas de reconnaissance vocale ni de notation automatique : une personne écoute toujours. Les élèves voient que vous avez écouté et votre note, mais pas les chiffres. Les enregistrements vont dans le paquet Hatch et sont supprimés avec le reste du travail de l’élève.

## Livres de lecture (📚 Livres) {#reading-books-books}

Les élèves ont une **étagère** de livres à lire seuls, page par page, à l’école ou à la maison. Leur page est retenue : ils peuvent lire quelques pages, s’arrêter et reprendre plus tard sur n’importe quel appareil.

**D’où viennent les livres** – ouvrez **📚 Livres** dans le menu :

- **Liste de départ** (les 80 livres avec leurs dates : [reading-books.fr.md](reading-books.fr.md)) : 80 livres pour enfants libres de droits en France et au Luxembourg – 20 en anglais pour chacune des tranches 5–6, 7–8 et 9–10 ans (beaucoup d’albums illustrés, comme les contes de Beatrix Potter et de L. Leslie Brooke), plus 10 en français et 10 en allemand. Toutes les personnes qui les ont écrits, illustrés ou traduits sont mortes il y a plus de 70 ans. Ils ont été choisis pour des enfants ; les livres aux idées dépassées sur les personnes (par exemple *Struwwelpeter*, *Little Black Sambo*, *Doctor Dolittle*, *Peter Pan*) ne sont pas dans la liste, et quelques chapitres sont écartés de certains livres. Appuyez sur **＋ Ajouter à nos livres** et le livre arrive depuis le fichier des livres de départ sur le serveur de votre école, images comprises (1.20.0 : l’administrateur télécharge ce fichier une fois ; d’ici là, la liste le signale). Pour un seul livre, vous pouvez aussi appuyer sur **Téléverser le fichier à la place** : téléchargez vous-même le fichier « HTML (zip) » du livre sur gutenberg.org et déposez-le (jusqu’à 40 Mo). Un livre dont l’illustrateur est encore protégé (ou pas nommé) arrive en texte seulement. Un livre (*The Aesop for Children*) devient libre le 1er janvier 2027 et peut être ajouté à partir de cette date.
- **🌍 African Storybook** (1.43.0, [Livres de l’African Storybook](african-storybook.fr.md)) : 227 albums en anglais écrits et illustrés en Afrique, par niveau de lecture, libres d’utilisation dans tous les pays (CC BY). Chaque page a son image ; les crédits figurent à la dernière page.
- **Captain Sharko's Motley Flock** de James Dyson est fourni avec Dyson-Nestbox, avec ses propres images (les images et le texte du livre imprimé ; depuis la version 1.49.0, les deux peuvent être lus ici, mais pas copiés ailleurs).
- **Vos propres livres** : **＋ Créer un livre**, puis ajoutez des pages – des mots, une image (votre propre dessin ou photo, ou une image que vous avez le droit d’utiliser), ou les deux. Une ligne vide commence un nouveau paragraphe ; une ligne qui commence par `# ` est un titre. Déplacez les pages vers le haut ou le bas, ajoutez une page après une autre, ou supprimez-en une. Seule la personne qui a créé un livre, ou un administrateur, peut le modifier.

### La vérification des mots {#the-word-check}

Chaque page qui arrive ou qui est modifiée est vérifiée pour repérer les mots à regarder : des mots blessants ou dépassés pour désigner des personnes, des grossièretés, et des groupes de personnes que les vieux contes montrent souvent de façon peu aimable. La page est marquée 🚩 avec les mots surlignés. Lisez-la, puis changez les mots, supprimez la page, ou appuyez sur **👍 Garder tel quel** – un mot peut être sans danger dans sa phrase (« a savage storm »). Rien n’est changé ni caché automatiquement, et un passage blessant peut n’utiliser aucun de ces mots : parcourez donc un livre avant que les élèves le lisent. **✅ Rendre lisible pour les élèves** vous demande de confirmer s’il reste des pages marquées.

### Donner des livres à une classe, et voir où en sont les élèves

- **🎒 Donner à une classe** sur un livre, ou **＋ Donner un livre** dans l’onglet **📚 Livres** de la classe. Retirez un livre avec **✕ Retirer** – la page où en sont les élèves est gardée.
- L’onglet **📚 Livres** montre, pour chaque élève et chaque livre, la page où il en est (📖 4/12, avec une barre pour la page la plus avancée) ou ✅ quand il a fini. Le **📒 Carnet de notes** a une vue **📚 Livres**, la vue des résultats compte les livres terminés, le tableur téléchargé a *Livres terminés* et *Lit en ce moment*, et les notes pour le bulletin de chaque élève listent ses livres.
- **👀 Lire comme un élève** montre un livre exactement comme les élèves le voient, sans retenir de page.

### Ce que voient les élèves

**📚 Mes livres** sur leur écran d’accueil, avec une pastille pour les livres pas encore terminés. Chaque page de *Captain Sharko's Motley Flock* a une image. La liseuse montre une page à la fois avec son image (côte à côte sur un écran large), **A− / A+** pour réduire ou agrandir le texte (retenu sur cet ordinateur, cette tablette ou ce téléphone, dans le navigateur et dans l’application), **🔊 Écouter** pour entendre la page, et ◀ ▶ (ou balayer, ou les flèches) pour tourner les pages. La dernière page dit bravo et montre qui a fait le livre.

### Les mots que les élèves ne connaissent pas

En lisant, les élèves **touchent un mot qu’ils ne connaissent pas** : il est surligné, ils peuvent l’**🔊 Écouter**, et **＋ Ajouter à mes mots** le garde avec la phrase d’où il vient (avec un clavier, **📝** leur permet de le taper). Les mots sont gardés **par langue** : un élève qui lit en anglais et en français a une liste anglaise et une liste française.

- **📝 Mes mots** (depuis leur étagère) montre leurs mots par langue. **✓ Je le connais maintenant** retire un mot.
- Chaque langue devient aussi la **liste d’orthographe** de l’élève, *Mots de mes livres* (les 30 mots les plus récents, avec leurs phrases), qu’il travaille avec les jeux d’orthographe et teste comme vos listes. Seul cet élève la voit ; elle n’est pas sur votre page Orthographe.
- Vous voyez les mots de chaque élève, par langue, sous **📝 Mots à travailler** dans l’onglet **📚 Livres** de la classe et dans la vue **📚 Livres** du carnet de notes ; ils sont aussi dans le tableur téléchargé et dans les notes pour le bulletin.

Les noms gardent leur majuscule (Sharko) ; les autres mots sont enregistrés en minuscules, sauf en allemand et en luxembourgeois ; les mots français perdent *l’*, *d’* et autres (l’œuf → œuf). Si l’orthographe est désactivée, les mots sont quand même gardés, mais aucune liste d’orthographe n’est créée.

## Entraînement en classe entière {#live-class-practice}

**📺 Entraînement en classe entière** (en haut de la page de la classe) transforme le tableau de la classe en quiz pour toute la classe :

- **Tables de multiplication** : choisissez les tables et le nombre de questions, avec ou sans division ;
- **Orthographe** : chaque mot d’une liste est prononcé (votre propre enregistrement si vous en avez fait un, sinon la voix de l’appareil) et la classe l’écrit sur des ardoises ;
- **Quiz** : les questions d’un de vos quiz qui fonctionnent au tableau (une bonne réponse, vrai ou faux, réponse à taper, plusieurs réponses).

Montrez la question, laissez la classe répondre ensemble, appuyez sur **Montrer la réponse**, puis **On a trouvé** ou **Pas cette fois**. Il y a un seul score pour la classe, aucun nom, aucun appareil d’élève – et rien n’est enregistré.

## Cours en direct : apprendre à la maison (1.29.0)

Un jour de neige ou pendant un confinement, faites cours en ligne à votre classe : **📡 Cours en direct** sur la page de la classe. Vous voyez chaque élève ; les élèves ne voient que la personne qui présente (vous, ou un élève que vous choisissez) ; vous décidez qui parle et qui présente ; rien n’est enregistré ; **Qui a participé** est le registre de présence. Tout est dans le [guide de l’apprentissage à la maison](home-learning.fr.md).

## Orthographe de la semaine (onglet 🐝 Orthographe)

1. **Nouvelle liste d’orthographe** : un titre, la semaine, le jour du test et la langue des mots. Ajoutez les mots un par un ou collez-en plusieurs (un par ligne ; ajoutez une phrase d’exemple après un `|`, par exemple `parce que | Je suis resté dedans parce qu’il pleuvait.`). Jusqu’à 30 mots.
2. Appuyez sur 🎙️ à côté d’un mot pour **vous enregistrer en le disant**. Les élèves entendent votre voix. Sans enregistrement, l’appareil lit le mot à voix haute s’il a une voix pour cette langue – les voix luxembourgeoises sont rares : enregistrez donc les mots luxembourgeois.
3. Cochez **Les majuscules comptent** pour les listes où les majuscules sont importantes (par exemple les noms allemands). Les accents comptent toujours.
4. Choisissez toute la classe ou certains élèves.

Les élèves s’entraînent avec quatre jeux – **Regarde, cache, écris, vérifie**, **Écoute et écris**, **Remets dans l’ordre** et **Lettres manquantes** –, puis passent **le test**, corrigé sur le serveur. Le correcteur orthographique et la correction automatique sont désactivés dans les cases de réponse. **Résultats** montre combien de jeux chaque élève a faits, son meilleur et son dernier test (avec ses réponses exactes) et les **mots les plus difficiles** pour la classe. Les familles voient les mots sous « Mots d’orthographe à travailler à la maison ».

## Bibliothèque de tâches (📚 Bibliothèque)

N’importe quelle tâche ou quiz peut être gardé pour l’année suivante. Appuyez sur **📚** à côté dans l’onglet Tâches ou Quiz, ajoutez une matière et une année, et choisissez de **la partager avec tout le personnel** ou non. La bibliothèque garde une copie de tout sauf des travaux des élèves : consignes dans toutes les langues, enregistrement, image, lien, objectifs du programme, questions du quiz. Elle reste quand les classes sont supprimées en fin d’année ou quand l’enseignant qui l’a enregistrée part.

Dans **📚 Bibliothèque** (menu du haut, ou **Depuis la bibliothèque** dans les onglets Tâches et Quiz), cherchez ou filtrez par matière et par année, regardez un aperçu, et appuyez sur **Utiliser dans mes classes** pour ajouter une copie à une ou plusieurs classes à la fois. Chaque classe reçoit sa propre copie, que vous pouvez modifier librement.

## Exporter les évaluations (pour iSAMS ou un tableur)

**📤 Exporter pour iSAMS…** dans le carnet de notes (administrateurs : **Administration → Données → Exporter les évaluations**) ouvre la page d’export. Tout est inclus, sauf si vous réduisez :

1. **Classes :** une ou plusieurs. Cochez *Une feuille par classe* pour une feuille Excel séparée pour chacune.
2. **Que faut-il inclure :** objectifs du programme, quiz, tests d’orthographe, tables de multiplication, applications d’entraînement, et une période facultative.
3. **Matières et domaines :** par exemple seulement *Informatique*, ou seulement *Luxembourgeois – expression orale*.
4. **Tâches** et 5. **Élèves :** tous, ou seulement certains.
6. **Fichier :** trois choix tout prêts.
   - **Pour iSAMS :** Excel, une ligne par élève, l’*School ID* iSAMS d’abord, une colonne par objectif avec le dernier niveau.
   - **Carnet par tâche.**
   - **Une ligne par évaluation :** pour filtrer et faire des tableaux croisés.

   Vous pouvez changer les niveaux (mots, codes courts, 0–3 ou 1–4), les noms des colonnes et la langue.

**Aperçu** montre les premières lignes et signale les élèves sans School ID iSAMS. Les élèves importés depuis iSAMS l’ont ; les autres peuvent être rapprochés à la main dans iSAMS.

**Pour importer dans iSAMS :**
1. Ouvrez **Tracking → External data → Import External Data**.
2. Choisissez *Microsoft Excel Spreadsheet* et le fichier téléchargé.
3. Associez les colonnes à vos champs de suivi.
4. Donnez un nom et un code à l’import, vérifiez l’aperçu et importez.

Chaque export est inscrit dans le journal d’activité de l’administration. Le fichier contient les noms et les niveaux des élèves : conservez-le comme tout autre dossier d’élève.

## Objectifs du programme et carnet de notes (onglet 📒 Carnet de notes)

Quand vous créez ou modifiez une tâche, appuyez sur **＋ Ajouter des objectifs du programme** pour lier des objectifs du *plan d’études* luxembourgeois, du National Curriculum anglais ou des objectifs d’informatique de la CSTA (ou de tout référentiel importé par votre administrateur, comme l’ISTE). Dans l’onglet **Tâches**, **📏 Évaluer les objectifs** ouvre une grille : choisissez **Pas encore**, **En progrès**, **Atteint** ou **Dépassé** pour chaque élève ; c’est enregistré tout de suite, et **Vides → Atteint** remplit toute une colonne.

L’onglet **📒 Carnet de notes** montre les niveaux de chaque élève par tâche, et une deuxième vue avec les quiz, l’orthographe, les tables de multiplication, la dactylographie et les progrès en luxembourgeois. Téléchargez-le en tableur, ou touchez un nom pour les **notes pour le bulletin** que vous pouvez copier dans un bulletin ou imprimer. Détails : [guide du programme](curriculum.fr.md).

## Tables de multiplication (onglet ✖️ Tables de multiplication)

1. **Donner des tables** : touchez les tables à travailler (de 1 à 12, autant que vous voulez), cochez **Inclure les divisions** si vous voulez des questions comme 56 ÷ 7, et choisissez d’aller jusqu’à × 10 ou × 12. Le titre se remplit tout seul ; changez-le si vous voulez.
2. Choisissez la semaine, le jour jusqu’auquel les élèves voient ces tables, et toute la classe ou certains élèves.

Les élèves s’entraînent avec sept jeux :

| Jeu | Ce qui se passe |
|---|---|
| ⏱️ **Sprint rapide** | Autant de réponses que possible en une minute. Son score est sa vitesse. |
| 🐔 **Course de poules** | Course jusqu’à 20 bonnes réponses contre une poule qui court à la meilleure vitesse de l’élève lui-même. |
| 🪺 **Remplis le nid** | Pas de chronomètre. Un œuf par bonne réponse ; les erreurs reviennent à la fin. |
| 🃏 **Paires** | Jeu de mémoire : associer chaque carte question à sa carte réponse. |
| 🧩 **Nombre manquant** | 7 × ? = 56. |
| ✅ **Vrai ou faux ?** | 6 × 7 = 43, est-ce juste ? 45 secondes. |
| 📝 **Contrôle des tables** | 25 questions, 6 secondes chacune, pas de retour avant la fin – comme un contrôle officiel. |

Les réponses se tapent sur un grand pavé numérique (ou un clavier) et sont **vérifiées sur le serveur**. Les élèves gagnent un **rang** personnel selon leur meilleure vitesse – 🥚 Œuf, 🐣 Poussin, 🐥 Poulet, 🐔 Poule, 🐓 Coq, 👑 Poule d’or – et voient leur propre **carte des tables** : une grille de 12 × 12 qui montre les résultats qu’ils connaissent, connaissent vite, ou trouvent encore difficiles. Il n’y a **pas de classement de la classe** : chaque élève ne court que contre son propre record. Les élèves peuvent aussi **s’entraîner sur n’importe quelle table** seuls, à tout moment.

**Résultats** montre pour chaque élève les jeux faits, les questions répondues, le pourcentage de bonnes réponses, la meilleure vitesse et ses résultats difficiles, plus une **carte des tables de la classe** pour les tables choisies et les résultats les plus difficiles pour la classe. **Carte des tables de la classe** (sur l’onglet) montre tout l’entraînement des 30 derniers jours, y compris celui des élèves qui s’entraînent seuls. Supprimer une série garde les résultats des élèves jusqu’à la fin de l’année. Les familles voient les tables à travailler et le rang de leur enfant.

## Applications d’entraînement (onglet 🎮 Entraînement)

Si votre serveur a des applications d’entraînement (le jeu de dactylographie et *Moien, Hong!* sont inclus), les élèves les ouvrent depuis leur écran d’accueil. Leurs progrès sont enregistrés dans leur compte : ils les suivent sur n’importe quel appareil. L’onglet Entraînement montre pour chaque élève le niveau, les étoiles, la vitesse, les mots appris, etc., et la date du dernier entraînement.

### Bonjour, Pip ! – le français en images (1.10.0, beaucoup étendu en 1.11.0)

Environ 140 mots français de tous les jours et 40 phrases courtes en 12 thèmes, chaque mot avec une image et son article. **Vos propres listes de mots** apparaissent comme thèmes supplémentaires (aussi en allemand, en luxembourgeois ou en anglais). Sept jeux utilisent les mêmes mots :

| Jeu | Compétence | Ce que fait l’élève |
|---|---|---|
| 👂 Écoute et touche | Compréhension orale | Entend un mot, touche l’image |
| 📖 Lis et touche | Lecture | Lit un mot, touche l’image |
| 🃏 Les cartes | – | Dit le mot, vérifie, se note 😀 🙂 🤔 ; les mots reviennent après 1, 2, 4, 7 et 14 jours (non comptés dans les résultats) |
| ⌨️ Pluie de mots | Orthographe | Tape le mot avant qu’il touche le sol, avec des touches pour les accents |
| 🎤 Dis-le | Expression orale | Enregistre le mot ; **vous écoutez et évaluez** (seulement avec l’accord des parents pour les enregistrements de la voix) |
| 🧩 Les phrases | Phrases | Entend une phrase, touche ses mots dans l’ordre |
| 🎩 le ou la ? | Articles | Choisit l’article (der/die/das pour les listes allemandes) |

Les élèves sont invités à s’arrêter après environ 10 minutes – un peu chaque jour, c’est ce qui marche le mieux.

**Classe → 🗣️ Vocabulaire** propose :
- **📊 Résultats :** le pourcentage de bonnes réponses de chaque élève par compétence (100 dernières réponses), les mots connus (justes 3 jours différents), les types d’erreurs (accents, le/la, orthographe, trop lent), les progrès semaine après semaine, les résultats des contrôles et les mots à travailler.
- **🗺️ Carte des mots :** les élèves × les mots d’un thème ou d’une liste, ✓ ~ ✗ pour chacun, et toute la classe en bas – les plus bas sont les mots à réenseigner.
- **🎤 Expression orale :** les réponses orales à écouter ; touchez 😀 Bien dit, 🙂 Presque ou 🤔 Pas encore. Rien n’est noté automatiquement.
- **📝 Listes de mots :** un mot par ligne, par ex. `la fusée 🚀 / la fusee | La fusée décolle.` (article, mot, emoji ; d’autres orthographes acceptées après « / », une phrase après « | »). **Voix et images** permet d’enregistrer chaque mot et chaque phrase et d’ajouter une photo.
- **🎙️ Enregistrer les mots :** enregistrez une fois les mots intégrés pour toute l’école – une vraie voix au lieu de celle de l’appareil, qui fonctionne aussi sur les appareils sans voix française.
- **📋 Contrôles :** chaque mot une fois, sans aide, sans deuxième essai – utilisez le même thème au début de l’année et à chaque trimestre pour comparer équitablement les progrès.
- **⚙️ Paramètres :** les mots écrits (normal, toujours sous les images, ou **images et son seulement** pour les enfants qui ne savent pas encore lire), les **mots du jour** (une série quotidienne tirée d’un thème ou d’une liste), et l’**objectif du programme** dont chaque compétence est une trace.

**Dans le carnet de notes** (*Entraînement et résultats*), chaque compétence est une colonne, avec son objectif sous le titre ; le CSV les inclut. Les **notes pour le bulletin** montrent chaque compétence avec son objectif, les progrès semaine après semaine et les mots à travailler. C’est toujours vous qui fixez les niveaux du programme. Les familles reçoivent une ligne dans le résumé du vendredi (« a travaillé 8 mots de français – demandez-lui *la fusée* à la maison »). Les résultats font partie du paquet Hatch et sont supprimés avec les autres données de l’élève.

## Quiz

Types de questions : une bonne réponse, plusieurs bonnes réponses, vrai ou faux, réponse à taper (les majuscules et les accents ne sont pas vérifiés), remettre dans l’ordre, associer des paires, et réponse orale (vous écoutez plus tard). Les emoji font d’excellents choix de réponse pour les jeunes élèves. Les élèves ne voient que leur propre score – il n’y a pas de classement. Les réponses sont corrigées sur le serveur : les élèves ne peuvent pas les voir dans le navigateur.

## Vidéos

**🎬 Vidéos** dans la classe donne aux enfants une vidéo sans ce qui vient d’habitude avec – d’autres vidéos, des commentaires, des publicités.

- **Un fichier** (le vôtre, ou un que vous avez le droit de partager) est conservé sur le serveur de l’école. Rien ne vient d’ailleurs – le choix le plus sûr, surtout pour les plus jeunes.
- **Un lien YouTube ou Vimeo** : collez-le et appuyez sur **🔎 Vérifier**. Dyson-Nestbox demande à YouTube ou Vimeo, depuis le serveur de l’école, si la vidéo existe et peut être montrée sur d’autres sites, et garde une copie de son titre et de son image. Les enfants ne voient que cette image jusqu’à ce qu’ils appuient sur lecture. Ensuite, le lecteur respectueux de la vie privée (youtube-nocookie.com, ou celui de Vimeo avec « do not track ») ne lit **que la partie que vous avez choisie**, et Dyson-Nestbox le ferme dès que cette partie se termine, avant que quoi que ce soit d’autre soit proposé.

Dans les deux cas, choisissez où **commencer** et **arrêter** (minutes:secondes), une **matière**, des **notes pour le personnel** et des **questions** que les enfants voient à la fin (*Réfléchis à…*).

**La coche.** Les enfants ne peuvent pas voir une vidéo tant qu’un membre du personnel n’a pas coché **J’ai regardé tout cet extrait de la vidéo et il convient à cette classe.** – votre nom et l’heure sont gardés et affichés sur la vidéo. Un nouveau début ou une nouvelle fin demande une nouvelle coche. Un collègue peut ajouter une vidéo, et vous la cochez plus tard.

**Ce que Dyson-Nestbox ne peut pas faire avec YouTube ou Vimeo.** Il ne recouvre, ne modifie ni ne bloque jamais rien dans leur lecteur – les règles de YouTube pour les autres sites l’interdisent – : **des publicités choisies par le propriétaire de la vidéo peuvent donc encore apparaître**, et les boutons du lecteur (comme le logo YouTube) fonctionnent toujours. Regardez vous-même l’extrait, préférez des fichiers pour les plus jeunes, et utilisez des chaînes sans publicité quand c’est possible. N’ajoutez pas ici de vidéos montrant des élèves sans l’accord prévu par l’école.

## Les familles

- **📣 Annoncer** publie une nouvelle de la classe ; les parents reçoivent un e-mail disant qu’il y a une nouvelle (le texte reste dans Dyson-Nestbox).
- **📸 Vie de la classe :** ajoutez jusqu’à 12 photos ou vidéos à une annonce. Vous devez alors indiquer **quels enfants sont visibles**, ou cocher **Aucun enfant n’est visible** (un panneau, une maquette, seulement des mains). Les enfants marqués 🚫 ne peuvent pas être cochés : leur famille n’a pas accepté que d’autres familles les voient, ils ne doivent donc pas être sur les photos. Si une famille change ensuite ses choix, les photos sont aussitôt cachées à toutes les familles et vous voyez pourquoi ; supprimez la publication ou publiez-la à nouveau sans cet enfant. Les familles peuvent envoyer des ❤️ (un simple compteur). Les publications sont supprimées avec les autres nouvelles après la durée de conservation des messages de l’école.
- **📅 Calendrier :** voir [Calendrier et rencontres avec les parents](#calendar-and-parent-meetings).
- **Messages** : les parents peuvent écrire au personnel de la classe de leur enfant. Vous n’êtes pas averti pendant les heures calmes. Vous n’avez pas à répondre en dehors des heures de classe.
  - **➕ Ajouter un collègue** fait entrer un autre membre du personnel dans la conversation (par exemple la direction ou un enseignant spécialisé) ; il voit tous les messages précédents.
  - **↪ Transmettre à un collègue** passe la conversation quand elle est arrivée à la mauvaise personne : le collègue la reprend et vous la quittez. *(1.28.5)* Vous gardez une **copie en lecture seule** des messages jusqu’à la transmission, marquée *votre copie* dans vos messages – vous ne voyez pas les nouveaux, et vous pouvez **🗑 Supprimer ma copie** à tout moment. Si on vous la retransmet, vous êtes de nouveau dans la conversation. **🚪 Quitter la conversation** fonctionne tant que quelqu’un de l’école y reste.
  - Le parent voit toujours qui a rejoint la conversation, à qui elle a été transmise et qui l’a quittée.
  - **❗ Urgent** : les parents peuvent marquer un message comme urgent. Il passe en haut de votre liste, en rouge, et tous ceux de l’école qui sont dans la conversation reçoivent un e-mail tout de suite, même pendant les heures calmes (l’e-mail dit seulement qu’il y a un message urgent, pas ce qu’il dit). Répondre, ou **✓ Marquer le message urgent comme traité** (par exemple après un appel téléphonique), l’efface. Les administrateurs voient combien de messages urgents attendent dans la vue d’ensemble de l’administration. Il est rappelé aux parents de téléphoner à l’école en cas d’urgence.

## Photos et enregistrements pris hors ligne (1.15.0)

Dans l’application Android ou iPhone, **Menu → 📷 Capturer maintenant, ajouter plus tard** prend des photos et enregistre du son sans connexion – en sortie, dans la cour, dans la forêt. Ils restent dans l’application (pas dans les photos de votre téléphone) et sont envoyés à l’école quand vous êtes de nouveau en ligne, sous votre nom uniquement. Ouvrez ensuite **📥 Pris sur ce téléphone** dans Dyson-Nestbox (un bandeau vous le signale), choisissez l’élève, ajoutez quelques mots et **Ajouter au nid** – la vérification habituelle des choix des parents s’applique. Ce qui n’est pas ajouté dans les 7 jours est supprimé.

## Calendrier et rencontres avec les parents {#calendar-and-parent-meetings}

**📅 Calendrier** dans le menu liste ce qui arrive pour vos classes et pour toute l’école.

- **＋ Nouvel événement :** un événement de la classe (les administrateurs peuvent aussi ajouter des événements pour toute l’école), avec un jour, des horaires ou *Toute la journée*, un lieu et des détails. Cochez **Demander une réponse aux familles** pour obtenir *oui / non / peut-être* et le nombre de personnes. Sous **On cherche des volontaires**, ajoutez des tâches avec le nombre de volontaires nécessaire pour chacune (par exemple *Faire un gâteau – 4*) ; les familles s’inscrivent jusqu’à ce qu’une tâche soit complète. Les familles sont prévenues des événements nouveaux et modifiés (vous pouvez décocher), et celles qui viennent ou aident reçoivent un rappel la veille et un message en cas d’annulation. Vous voyez qui a répondu et qui aide ; les familles ne voient que les totaux.
- **🤝 Proposer des rencontres :** choisissez une classe, un jour, de–à, les minutes par rencontre et, si vous voulez, une pause et un lieu. Chaque famille réserve un créneau par enfant avec vous ; elle voit quels créneaux sont libres, jamais qui a réservé les autres. Vous recevez un message pour chaque réservation et chaque annulation, et vous recevez tous les deux un rappel la veille. Supprimez un créneau ou annulez une réservation depuis la liste (la famille est prévenue).
- **📲 Ajouter au calendrier de mon téléphone :** crée un lien privé auquel l’application de calendrier de votre téléphone peut s’abonner. Toute personne qui a le lien peut voir le calendrier de votre école : gardez-le pour vous ; créer un nouveau lien arrête l’ancien, et *Désactiver mon lien* le coupe. Chaque événement a aussi **Ajouter à mon calendrier** pour une seule entrée.

- **📹 Rencontres en vidéo (1.14.0) :** sous *Comment*, choisissez *Appel vidéo* ou *la famille choisit*. Les familles qui choisissent la vidéo ont un bouton **Rejoindre l’appel vidéo** ; vous avez **Démarrer l’appel vidéo** à côté de leur nom. L’appel s’ouvre 5 minutes avant l’heure et se termine à l’heure de fin réservée, avec une horloge dans le coin. Il passe directement entre votre appareil et le leur, dans le navigateur ou l’application ; il n’est pas enregistré et le serveur de l’école ne voit jamais l’image ni le son. (Votre école doit d’abord mettre en place un serveur STUN/TURN – l’option vidéo reste cachée jusque-là.)
- **📝 Notes de rencontre (1.15.0) :** les rencontres ne sont jamais enregistrées. À la place, chaque rencontre réservée a des **📝 Remarques** – dans l’appel vidéo, sur son écran de fin, dans votre liste de créneaux et dans la vue d’ensemble de la soirée des parents. *Mes notes* ne sont que pour le personnel qui enseigne à l’enfant. Le *Résumé pour la famille* est facultatif ; cochez **Envoyer le compte rendu à la famille maintenant** et la famille le reçoit par notification et par e-mail (restez bref : ce que vous avez convenu, ce qui se passe ensuite). Les notes sont supprimées après un an.
- **👥 Appels vidéo de groupe (1.16.0) :** jusqu’à 4 personnes – vous, les parents de l’enfant (chacun sur son propre téléphone ou ordinateur) et jusqu’à deux collègues. Sur la page de l’appel, ouvrez **👥 Inviter un collègue** (par exemple la direction, un enseignant d’appui ou un collègue qui sert d’interprète) ; il est prévenu et trouve **Rejoindre l’appel vidéo** dans son calendrier. Une cinquième personne ne peut pas entrer tant que quelqu’un n’est pas parti.
- **⏭ La rencontre suivante (1.16.0) :** quand un appel se termine (ou que vous le quittez), l’écran des notes montre votre rencontre suivante. **Enregistrer les notes et passer à l’appel suivant** enregistre d’abord vos notes. Cochez **Passer à l’appel suivant automatiquement** pour y être emmené 15 secondes après son ouverture (vos notes sont enregistrées d’abord ; **Rester ici** l’arrête). L’horloge vous prévient 2 minutes avant la fin, et l’appel se ferme à l’heure de fin réservée.
- **Pas de double réservation (1.16.0) :** une famille ne peut pas réserver deux enseignants à la même heure, et vous ne pouvez pas déplacer une réservation sur une heure où la famille rencontre déjà quelqu’un d’autre. Les familles qui réservent reçoivent un e-mail de confirmation avec un fichier de calendrier. Votre liste de créneaux et la vue d’ensemble de la soirée des parents se mettent à jour toutes seules toutes les 30 secondes.
- **Langue et remarques :** les familles peuvent indiquer dans quelle langue elles voudraient parler et de quoi elles voudraient parler. Vous voyez les deux à côté de leur réservation.
- **Liste d’attente :** quand tous vos créneaux sont pris, les familles peuvent s’inscrire sur votre liste d’attente. La première famille de la liste est prévenue dès qu’un créneau se libère.

### Soirées des parents (administrateurs)

**🌙 Planifier une soirée des parents** (administrateurs, dans le Calendrier) organise toute l’école d’un coup : le jour, les heures, les minutes par rencontre, une pause pour aller d’une salle à l’autre, en personne / en vidéo / au choix de la famille, l’ouverture et la fermeture des réservations, et qui participe. Les enseignants titulaires rencontrent les familles de leurs propres classes ; le personnel sans classe (la direction, la personne chargée des besoins particuliers…) peut être réservé par toutes les familles. Les familles sont prévenues.

- Les familles peuvent **✨ Réserver tous les enseignants de mon enfant** : Dyson-Nestbox trouve la suite de créneaux libres la plus courte, avec la pause entre eux.
- **📋 Vue d’ensemble** montre les créneaux, les réservations, les langues et les remarques de chaque enseignant. **Déplacer** une réservation sur un autre créneau libre, ou **🔁 Confier à un collègue** quand quelqu’un est malade : tous ses créneaux sont déplacés, et les familles sont prévenues. **🖨 Imprimer** donne à chaque enseignant son planning.
- Les enseignants voient **📋 Mon planning** pour leurs propres créneaux.

Les idées viennent de systèmes commerciaux de soirées des parents (réservation en ligne, plannings les plus courts calculés automatiquement, pauses, listes d’attente, rendez-vous vidéo dans le navigateur, remplacements) ; tout a été écrit pour Dyson-Nestbox.

Les événements sont supprimés 60 jours après leur fin, les créneaux de rencontre et les soirées des parents 30 jours après.

## Boîte à outils de la classe

**🧰 Boîte à outils** dans le menu (ou sur la page de la classe) est faite pour le tableau ou une tablette ; **⛶ Plein écran** l’affiche sur tout l’écran. Rien n’est enregistré ni envoyé.

- **⏱ Minuteur :** des boutons de 1 à 15 minutes ou votre propre durée, une barre qui se vide et un son doux à la fin.
- **🔊 Sonomètre :** montre le niveau sonore de la salle avec une barre et un visage (🙂 😐 🙉). Déplacez la ligne pour fixer le niveau trop bruyant. Il n’utilise le micro que pour mesurer le volume : rien n’est enregistré ni envoyé. *Arrêter* coupe le micro.
- **🎯 Tirage au sort :** tire un prénom de la classe (décochez les absents). Par défaut, chacun passe une fois avant que quelqu’un soit tiré de nouveau.
- **👥 Faiseur de groupes :** des groupes au hasard, par taille de groupe ou par nombre de groupes.

## Aujourd’hui (1.12.0)

Votre page d’accueil montre ce qui demande votre attention : combien de travaux attendent, vos élèves, les tâches en cours et le travail de la semaine ; **À regarder** (touchez **✓ Approuver** directement, ou › pour l’ouvrir – un travail marqué *À vérifier d’abord* demande un coup d’œil aux choix des familles) ; et **Bientôt à rendre** avec combien l’ont déjà rendu. Sur un téléphone, la barre du bas mène aux Classes, au Calendrier, aux Messages et à la Boîte à outils, et **Plus** contient le reste. Sous chaque image ou enregistrement, **♿ Décrire pour les lecteurs d’écran** ajoute une description et une transcription. (Idées venues de Trellis, d’Aleksandar Gjorgjiev.)

## Gagner du temps (1.9.0)

- **💾 Banque de commentaires :** dans la fenêtre de retour, cochez **Enregistrer dans mes commentaires** et le commentaire apparaît comme un bouton la fois suivante ; une touche le remplit (vous pouvez toujours le modifier). Ceux que vous utilisez le plus viennent en premier ; tapez pour filtrer. Cochez aussi **Les collègues de cette école peuvent aussi l’utiliser** pour le partager (les commentaires partagés affichent 👥). Supprimez l’un des vôtres avec ×.
- **Autocollants en une touche :** ⭐ 👏 💡 ❤️ sous chaque travail envoient tout de suite un autocollant comme retour.
- **Tout approuver :** sur *À approuver*, **✓ Tout approuver** approuve chaque travail qui ne demande pas de vérifier les choix des familles ; les autres restent pour que vous les regardiez un par un. Les commentaires des familles et des camarades ont leur propre **✓ Approuver tous les commentaires**.
- **📊 Vue d’ensemble d’une tâche :** *Vue d’ensemble* sur n’importe quelle tâche montre qui a rendu, qui vous attend et qui n’a pas encore rendu, avec une barre de progression. **Faire un rappel à leurs familles** envoie aux familles des enfants qui n’ont pas rendu un court rappel (seulement à celles qui ont un compte parent ; au plus une fois par jour par enfant et par tâche ; le message nomme la tâche et la date de remise, rien d’autre). Si la tâche a un « Je sais… », vous voyez comment la classe s’est évaluée (😀 🙂 🤔) à côté du carnet de notes.

## Mur de la classe (1.9.0)

**📌 Mettre sur le mur de la classe** sur un travail approuvé le montre à toute la classe sous **🧱 Mur de la classe** (sur la page de votre classe et sur l’écran d’accueil des élèves). Ce n’est possible que si la famille de l’enfant a accepté que *les autres familles puissent voir* le travail, et le travail quitte le mur tout seul si une famille change d’avis.

- Les camarades voient le travail, pas votre retour, l’auto-évaluation de l’enfant ni les cœurs de la famille.
- Les camarades peuvent écrire un commentaire bienveillant (ils ont des débuts de phrase comme *J’aime…*, *La prochaine fois, tu pourrais…*, *Je me demande…*). **Chaque commentaire vous attend** sous *À approuver* (marqué comme venant d’un élève) avant que quelqu’un d’autre le voie.
- **📌 Retirer du mur de la classe** l’enlève à nouveau.

## Montrer un travail à un collègue

Sur n’importe quel travail d’élève, **👥 Montrer à un collègue** vous permet de signaler un ou plusieurs membres du personnel de l’école – même ceux qui n’enseignent pas dans la classe –, par exemple pour partager un bon exemple. Ils le trouvent sous **Partagé avec moi** (un avis apparaît sur leur page d’accueil) et peuvent le regarder, rien de plus : ni approuver, ni donner de retour, ni supprimer. Ajoutez une note si vous voulez. Le partage est inscrit dans le journal d’activité, et vous ou votre collègue pouvez l’enlever à tout moment. Il disparaît avec le travail lui-même.
- Les e-mails ne contiennent jamais de travaux d’élèves, seulement un lien.

## Protéger les enfants

- Si quelque chose dans le travail ou le message d’un élève vous inquiète, utilisez **Signaler une inquiétude**. Cela va directement au responsable de la protection de l’enfance. Si un enfant est en danger immédiat, appelez le 112.
- Les élèves voient un avertissement doux s’ils tapent quelque chose qui ressemble à un numéro de téléphone, une adresse e-mail ou une adresse postale.
- Les données de localisation des photos sont retirées automatiquement.

## Réglages de lecture et d’affichage pour un élève

Sur la page d’un élève, ouvrez **👓 Réglages de lecture et d’affichage** pour choisir une police plus facile à lire, un texte plus grand, un contraste plus élevé, moins de mouvement, ou des consignes lues automatiquement à voix haute. Ils s’appliquent chaque fois que l’élève se connecte, sur n’importe quelle tablette. Voir [Réglages de lecture et d’affichage](accessibility.fr.md).
