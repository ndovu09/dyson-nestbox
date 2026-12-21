<!-- translated from admin.md, sha256 27415e9dfa79 -->
# Guide pour les administrateurs de l’école

Vous vous occupez du Dyson-Nestbox de votre école : les personnes, les classes, les paramètres et la fin de l’année. Les administrateurs peuvent voir toutes les données de l’école : votre compte doit donc utiliser la **connexion en deux étapes**. Depuis la version 1.28.2, un administrateur qui ne l’a pas activée ne peut rien faire d’autre tant qu’il ne l’a pas fait, et les sessions d’administration se terminent après 2 heures sans utilisation.

## 1. Protéger votre compte

1. Connectez-vous, ouvrez **⚙️ Paramètres**, et choisissez **Activer la connexion en deux étapes**.
2. Scannez le code QR avec une application d’authentification (Aegis, FreeOTP, Google Authenticator ou Microsoft Authenticator), puis tapez le code à 6 chiffres.
3. Les pages d’administration se débloquent. Si vous perdez votre téléphone, un autre administrateur peut **Réinitialiser la connexion en deux étapes** pour vous dans *Personnel* ; l’exploitant du serveur peut aussi lancer `server/cli.js reset-admin-2fa vous@ecole.lu`.
4. Pour passer à un nouveau téléphone : **Paramètres → Connexion en deux étapes**, tapez votre mot de passe et un code actuel, puis **Passer à un nouveau téléphone**. L’ancien téléphone continue de fonctionner jusqu’à ce que le premier code du nouveau soit tapé.

### Qui doit utiliser la connexion en deux étapes (1.28.2)

**Administration → Paramètres de l’école → 🔐 Connexion en deux étapes.** Les administrateurs, les **responsables de la protection de l’enfance**, les **responsables des plans d’apprentissage** et le personnel qui voit **toutes les classes** doivent toujours l’utiliser : ils peuvent voir les dossiers les plus sensibles sur les enfants. Tant qu’ils ne l’ont pas activée, Dyson-Nestbox ne leur montre que la page pour la configurer. Vous pouvez choisir **Tout le personnel** pour la demander à tous. La carte liste qui doit encore l’activer. Le personnel qui se connecte avec le compte Google ou Microsoft de l’école tape son code ensuite ; les liens de connexion envoyés par e-mail ne remplacent jamais le code.

## 2. Paramètres de l’école

**Administration → Paramètres de l’école**

| Paramètre | Conseil |
|---|---|
| Nom de l’école, Géré par, E-mail de contact | « Géré par » est montré aux familles avant qu’elles se connectent, pour qu’elles sachent qui est responsable de leurs données. |
| Langue par défaut | Utilisée pour les nouveaux comptes sans langue. Chacun peut changer sa propre langue. |
| Pays | (1.38.0) Luxembourg, France, Allemagne, Royaume-Uni, Gambie ou « Un autre pays ». Les pages de confidentialité, la lettre aux parents et **Signaler une inquiétude** nomment la loi sur la protection des données, l’autorité et les numéros d’urgence de ce pays. Voir [le pays de votre école](../legal/countries.md#francais). |
| Lien vers la notice d’information sur la vie privée | Lien vers votre notice publiée (modèle dans `docs/legal/`). |
| Dernier jour de l’année scolaire | Ce jour-là, les paquets Hatch sont préparés et envoyés aux parents. |
| Jours pour télécharger / Téléchargements permis par lien | Par défaut 30 jours et 10 téléchargements. Après la date limite, tout est supprimé. |
| Garder le nid de chaque élève pour l’année suivante | Activé : les nids continuent et ne sont emballés que quand un élève part. Désactivé : chaque élève reçoit un paquet chaque année et recommence à vide. |
| Garder une copie de chaque paquet dans les archives de l’école | Seulement si votre école a une raison légale d’en garder une. Elle est quand même supprimée quand le lien expire. |
| Nouvelles classes : les enseignants valident les travaux | Recommandé. Rien de ce qu’ajoute un élève n’est vu par les familles avant qu’un enseignant le valide. |
| Heures calmes pour le personnel | Le personnel ne reçoit pas d’e-mails pendant ces heures ; les parents sont informés que les enseignants répondent pendant les heures de classe. |
| Supprimer les messages et annonces après / Supprimer les comptes du personnel parti après | Durées de conservation. Plus court, c’est mieux. |
| Sites autorisés pour les liens des tâches | Les enseignants ne peuvent mettre des liens que vers ces domaines, par ex. `ndovu.org.uk, rtl.lu`. |
| Les codes QR des classes ne marchent que sur ces réseaux | Les plages IP de votre école, pour que les codes de classe ne fonctionnent pas s’ils sont partagés hors de l’école. Fortement recommandé : tant que c’est vide, la page des paramètres affiche un avertissement (1.28.2). |
| Déconnecter les élèves après inactivité | Pour les tablettes partagées. 15 à 30 minutes, c’est courant. |
| Rappel de pause d’écran pour les élèves | Minutes d’utilisation après lesquelles les élèves sont invités à faire une petite pause (0 = désactivé). Voir ci-dessous. |
| Domaine Google Workspace / ID de locataire Microsoft Entra | Active la connexion du personnel avec ces comptes (l’exploitant du serveur doit aussi ajouter des clés d’application – voir [connexion du personnel](../admin/staff-sign-in.md), en anglais). |
| 🏫 Comment le personnel se connecte (1.30.0) | *Le personnel peut utiliser le compte de l’école ou un e-mail et un mot de passe* (comme avant), ou *Le personnel doit utiliser le compte Microsoft ou Google de l’école* : le personnel, y compris les administrateurs informatiques, ne peut alors plus utiliser de mot de passe, de lien de connexion par e-mail ni de réinitialisation de mot de passe, et les invitations s’ouvrent avec les boutons Microsoft/Google. Les administrateurs avec la connexion en deux étapes gardent leur mot de passe comme accès. Les parents et les élèves ne sont pas concernés. Voir [connexion du personnel](../admin/staff-sign-in.md#requiring-the-schools-account-1300). |

### Nom de l’école et adresse web

Les administrateurs peuvent changer le **Nom de l’école** et **Géré par** à tout moment sous **Administration → Paramètres de l’école**. Le nouveau nom apparaît tout de suite sur la page de connexion, dans les e-mails, les lettres et les paquets Hatch.

Chaque école a aussi une courte **adresse web** (par exemple `chicken-school`). Elle est créée à partir du nom quand l’école est mise en place, et sert à choisir l’école à la connexion quand un serveur héberge plusieurs écoles, ainsi que dans les liens **Se connecter avec Google / Microsoft**. Les administrateurs **ne peuvent pas** la changer, car les liens qui utilisent l’ancienne adresse cesseraient de fonctionner. Renommer l’école ne la change pas. Personne ne la voit, sauf dans ces liens : une ancienne adresse est donc sans danger. Si vous voulez la changer, demandez à la personne qui gère le serveur : elle utilise `school-address` (voir [outils en ligne de commande](../install/systemd.md#command-line-tools), en anglais).

### Logo et couleurs

En haut des **Paramètres de l’école**, sous **Logo et couleurs** :

- **Logo de l’école** – déposez une image PNG, JPEG ou WebP. Elle est affichée dans la barre du haut et sur la page de connexion. Elle est redessinée en petit PNG dans votre navigateur avant l’envoi, ce qui retire les données cachées comme la localisation. Le logo est visible par toute personne qui ouvre le site : n’utilisez jamais une photo d’enfants.
- **Jeu de couleurs** – choisissez un jeu prêt à l’emploi (Dyson-Nestbox, Ocean, Forest, Plum, Slate, Berry) ou votre propre **couleur principale** (barre du haut et boutons), **couleur de fond** (doit être claire) et **couleur de mise en avant** (avis et bandeaux). L’aperçu montre le résultat avant l’enregistrement. Les couleurs du texte sont ajustées automatiquement pour que tout reste lisible (contraste WCAG AA) ; les fonds trop sombres pour un texte lisible sont refusés.
- **Rétablir par défaut** remet l’apparence d’origine de Dyson-Nestbox.

### Informations sur la page d’accueil {#information-on-the-front-page}

Facultatif. Sous **Paramètres de l’école → Informations sur la page d’accueil**, écrivez un court texte sur cette installation pour les familles et le personnel, dans autant des quatre langues que vous voulez : qui la gère, où elle est hébergée (par exemple « un serveur en France géré par notre école »), qui contacter au sujet des données, des liens vers vos propres règlements. Cochez **Afficher sur la page d’accueil**. Chaque visiteur voit sa propre langue, ou la première langue que vous avez remplie.

C’est du texte simple : laissez une ligne vide entre les paragraphes ; les adresses web (`https://…`) et les adresses e-mail deviennent des liens. Aucune autre mise en forme n’est possible, donc rien ne peut y être caché. La page d’accueil montre aussi toujours des liens vers la documentation intégrée, *Ce que Dyson-Nestbox enregistre*, le code source et le numéro de version.

### Rappel de pause d’écran {#screen-break-reminder}

Si vous fixez un nombre de minutes (par exemple 20), les élèves qui utilisent Dyson-Nestbox depuis ce temps voient un message calme en plein écran qui les invite à se lever, à s’étirer et à regarder par la fenêtre. Il dure une minute, puis ils reprennent là où ils en étaient. Cinq minutes ou plus loin de l’écran comptent comme une pause. Rien n’est enregistré. Mettez 0 pour le désactiver.

## 3. Ajouter des personnes

Vous pouvez ajouter les personnes une par une, ou les importer.

- **Personnel → Ajouter un membre du personnel.** Choisissez le rôle :
  - *Administrateur* – tout, y compris les paramètres et toutes les données.
  - *Enseignant titulaire* – ses classes ; valide les travaux, donne des tâches, écrit aux parents.
  - *Enseignant spécialisé* – comme un titulaire, pour des matières dans plusieurs classes.
  - *Personnel d’appui* – voit et aide dans ses classes ; ne peut pas écrire aux parents, sauf si vous cochez *Peut écrire aux parents*.
  - *Administrateur informatique* (1.30.0) – seulement **État**, **État du serveur** et les signalements de problèmes ; pas de classes, d’élèves, de familles ni de messages. Voir [administrateurs informatiques](#6k-it-admins-and-who-gets-problem-reports-1300).
  Cochez **Voit toutes les classes** ou choisissez des classes. Cochez **Responsable de la protection de l’enfance** pour la personne qui reçoit les signalements d’inquiétude. Elle reçoit une invitation par e-mail dans sa langue, valable 7 jours. Si l’e-mail n’est pas encore configuré, le lien d’invitation vous est montré pour que vous le transmettiez vous-même.
- **Élèves → Ajouter un élève.** Prénom, nom, classe, année. Il reçoit automatiquement trois images de connexion et un code PIN. Les parents répondent aux [choix des parents](../admin/consent.md) dans l’application ; vous ou l’enseignant pouvez enregistrer un formulaire papier. Sur la page de l’élève, décochez **exerce l’autorité parentale** pour un parent lié qui ne l’exerce pas ; pour des parents séparés, cochez qui **reçoit les factures de l’école** et **séparés – rendez-vous séparés** ([parents séparés](../admin/separated-parents.md), 1.22.0).
- **Parents → Ajouter un parent.** E-mail, langue, et les enfants auxquels il est lié. Les parents ne voient jamais que leurs propres enfants.
  **Un parent sans adresse e-mail** (1.39.0) : laissez E-mail vide. Le parent reçoit un **nom de connexion** (par exemple `awa.jallow.k7m` ; 1.47.0 : les trois caractères aléatoires à la fin empêchent de le deviner) et vous imprimez une **lettre de connexion** avec un code QR et un code de 16 caractères. Avec elle, le parent choisit lui-même son mot de passe ; le code fonctionne une fois, pendant 14 jours. Remettez la lettre sous enveloppe fermée. Voir [parents sans e-mail](../admin/parents-without-email.md).
- **Importation et iSAMS** – voir [importation](../admin/import.md) et [iSAMS](../admin/isams.md). Vous voyez toujours un aperçu avant que quoi que ce soit change.

Les élèves sont montrés aux autres avec leur prénom et une initiale (par ex. « Mia M. »).

**Mots de passe oubliés.**
- Le personnel et les parents peuvent utiliser **Mot de passe oublié ?** sur la page de connexion. Ils reçoivent un lien qui fonctionne une fois, pendant 60 minutes.
- Vous pouvez aussi ouvrir la personne sous Personnel ou Parents et appuyer sur **🔑 Envoyer un lien de réinitialisation**. Pour quelqu’un qui n’a pas encore créé son compte, utilisez plutôt **Renvoyer l’invitation**.
- **Un parent sans adresse e-mail** ne peut pas recevoir de lien par e-mail. Ouvrez le parent et appuyez sur **✉️ Lettre de connexion** : vous imprimez une nouvelle lettre avec un nouveau code (valable 7 jours). L’ancien mot de passe fonctionne jusqu’à ce que le parent en choisisse un nouveau, et le code d’une lettre précédente ne fonctionne plus.
- Après une réinitialisation, la personne est déconnectée sur tous ses autres appareils. La connexion en deux étapes reste activée.

**Vérifier l’e-mail.** **Paramètres de l’école → E-mail** montre si l’e-mail est configuré et vous permet de vous envoyer un e-mail de test. Il liste aussi les e-mails récents et indique pour chacun s’il a été envoyé, s’il a échoué (avec la raison) ou s’il a été enregistré sur le serveur à la place.

### Applications d’entraînement

Le jeu de dactylographie et *Moien, Hong!* (luxembourgeois) sont inclus et apparaissent pour chaque élève. *Moien, Hong!* lit des enregistrements de locuteurs natifs directement depuis **lod.lu**, le dictionnaire luxembourgeois de l’État ; c’est indiqué sur la page publique « Ce que Dyson-Nestbox enregistre ». Si votre école ne veut pas que les appareils des élèves contactent lod.lu, demandez à l’exploitant du serveur de retirer `"https://lod.lu"` de `web/apps/luxembourgish/app.json` (les jeux fonctionnent alors sans son). Mentionnez-le dans votre notice d’information sur la vie privée si vous le gardez. Voir [applications d’entraînement](../developers/practice-apps.md) (en anglais).

### Fonctions : désactiver ce que votre école n’utilise pas (1.16.2)

**Administration → Fonctions** liste tout ce qui peut être désactivé, en quatre groupes :

- **Familles et communication :** nouvelles et vie de la classe, messages, événements du calendrier, rencontres et soirées des parents, appels vidéo, apprentissage à la maison, cœurs et commentaires des familles, notifications dans le navigateur, le résumé du vendredi par e-mail.
- **Apprentissage :** quiz, orthographe de la semaine, tables de multiplication, lecture à voix haute, vocabulaire, vidéos, toutes les applications d’entraînement, le mur de la classe, travailler à plusieurs sur une tablette.
- **Applications d’entraînement :** chaque application fournie séparément (données, français, luxembourgeois, maths, dactylographie).
- **Outils pour le personnel :** la bibliothèque de tâches partagée, le journal imprimable, la boîte à outils de la classe, les photos et enregistrements depuis les applications pour téléphone.

Décochez une fonction et appuyez sur **Enregistrer** : elle disparaît des menus et des pages pour toute l’école, et le serveur la refuse aussi (un ancien lien d’une famille ou une application affiche « Votre école a désactivé cette fonction. »). Rien n’est supprimé – recochez-la et tout revient comme avant. Les changements sont inscrits dans le journal d’activité.

Les autres réglages restent où ils étaient : la validation des travaux, les choix des parents et les modes de connexion dans les **Paramètres de l’école**, les référentiels dans **Programme**, et tout ce que règle l’exploitant du serveur (e-mail, relais vidéo, liens vers l’application Android) dans les paramètres du serveur.

## 4. Classes

**Administration → Classes** pour créer des classes, ajouter du personnel et choisir comment les élèves se connectent : 3 images (par défaut), un code PIN à 4 chiffres, ou sans mot de passe (seulement pour les plus jeunes, sur des appareils de l’école). Les enseignants peuvent ensuite imprimer des cartes de connexion depuis la page de leur classe.

## 4a. Référentiels du programme

**Administration de l’école → Programme** liste les référentiels que les enseignants peuvent lier aux tâches : le *plan d’études* luxembourgeois (descripteurs de luxembourgeois), le National Curriculum anglais (informatique, tables de multiplication, langues) et les objectifs d’informatique de la CSTA. Décochez ceux que votre école n’utilise pas. Pour ajouter les **ISTE Standards**, le *plan d’études* complet ou vos propres objectifs, importez un fichier CSV – voir le [guide du programme](curriculum.fr.md).

### Vue d’ensemble des compétences {#competence-overview}

**Administration → Vue d’ensemble des compétences** montre, pour chaque objectif du programme et chaque classe, la part des élèves dont le dernier niveau est *Atteint* ou *Dépassé*, et combien d’élèves ont été évalués. Passez sur une case pour voir le détail à chaque niveau. Choisissez le référentiel et le cycle en haut. Seuls des chiffres sont montrés – jamais de noms d’élèves –, pour que la direction voie où un cycle a besoin de soutien sans surveiller des enfants ou des enseignants en particulier.

## 5. Signalements (protection de l’enfance)

Quand un travail ou un message d’un élève inquiète quelqu’un, il utilise **Signaler une inquiétude**. Le signalement va aux responsables de la protection de l’enfance par e-mail (l’e-mail dit seulement qu’il y a une inquiétude, jamais laquelle) et apparaît sous **Signalements**.

- Les signalements sont conservés **chiffrés**, et seuls les administrateurs et les responsables de la protection de l’enfance peuvent les ouvrir. Chaque ouverture de la liste, et chaque téléchargement, est inscrit dans le journal d’activité (1.28.2).
- Dyson-Nestbox est le canal de signalement, pas le dossier de protection de l’enfance de l’école. **Avant de marquer un signalement comme traité, versez-le au dossier de protection de l’enfance de l’école** : **⬇️ Télécharger pour le dossier de protection** donne un fichier texte avec tout ce qu’il contient. Les signalements clos sont supprimés de Dyson-Nestbox 90 jours après leur clôture.
- **Pour écarter quelqu’un tout de suite sans rien supprimer** (1.35.3) : **Administration → Personnel**, **Élèves** ou **Parents**, ouvrez la personne, **⏸ Mettre ce compte en pause**. La personne est déconnectée et ne peut plus se connecter jusqu’à ce que vous choisissiez **▶️ Rouvrir le compte en pause**. Utilisez-le pendant que l’école examine une inquiétude : supprimer un compte supprime aussi ce dont l’école ou la police peut avoir besoin.
- **Si un contenu peut être contraire à la loi** – avant tout une image à caractère sexuel d’un enfant – ne l’ouvrez pas de nouveau, ne le copiez pas, ne le transférez pas. Appelez la police (113 au Luxembourg), mettez le compte en pause et ne supprimez rien. Les étapes sont dans la [politique de contenu et de protection de l’enfance](../legal/content-policy.md#francais).
- En cas d’urgence, appelez le 112.

## 6. Demandes concernant les données

Les familles peuvent demander une copie de leurs données (RGPD art. 15). Ouvrez l’élève, choisissez **Télécharger une copie (demande d’accès)** et remettez le ZIP à la famille de façon sûre. Corrections : modifiez la personne. Suppression : **Supprimer** sur la personne (c’est immédiat et irréversible) ou **Départ : envoyer le Hatch pack** pour d’abord remettre sa copie à la famille.

## 6a. Personnel qui est aussi parent

Si un membre du personnel a son propre enfant à l’école, il n’a pas besoin d’un deuxième compte ni d’une deuxième adresse e-mail. Ouvrez-le sous **Personnel**, et ajoutez ses enfants dans **Ses propres enfants dans cette école**. Il a alors **👪 Parent** dans le menu **Voir en tant que ▾** en haut (1.28.6 ; avant, un bouton *Vue parent* séparé) : dans la vue parent, il voit exactement ce que voient les autres parents – les nids de ses enfants, les nouvelles, les messages en tant que parent, les choix des parents à remplir – et aucun de ses accès de membre du personnel. **Voir en tant que ▾ → 🏫 Personnel** le ramène ; **🧒 Élève** ouvre la vue élève d’une classe depuis l’une ou l’autre. Il est aussi listé sous **Parents**, et compte comme parent exerçant l’autorité parentale pour les choix (vous pouvez le changer sur la page de l’enfant). S’il quitte l’école et que son compte de personnel est supprimé, liez plutôt les enfants à un compte de parent.

## 6b. Lettre aux parents

**Administration → Lettre aux parents** prépare une lettre prête à imprimer pour les familles, avec le logo de l’école et celui de Dyson-Nestbox, en anglais, français, allemand ou luxembourgeois. Elle est remplie à partir des paramètres de cette école et dit donc toujours ce que Dyson-Nestbox fait réellement ici :

- où les données sont conservées (l’adresse de ce serveur, qui le gère, et – si vous le tapez – où se trouve le serveur), et qu’il n’y a ni publicité, ni pistage, ni partage avec des entreprises ; les connexions et les sauvegardes chiffrées (avec la durée des sauvegardes) ;
- ce qui est enregistré et ce qui n’est jamais collecté ;
- qui voit quoi (y compris la validation par l’enseignant si les nouvelles classes l’utilisent, et le fait que les autres familles ne voient les photos d’un enfant que si chaque parent exerçant l’autorité parentale a accepté) ;
- les quatre questions posées aux parents, et les règles (pas de réponse = non, le non d’un parent l’emporte) ;
- combien de temps les choses sont conservées : le dernier jour de l’année scolaire et la période de téléchargement du paquet Hatch (ou, avec la continuité, jusqu’au départ de l’enfant), et la durée avant suppression des messages ;
- les droits des parents, l’e-mail de contact pour les questions sur les données, et la CNPD ;
- comment commencer : l’adresse du site avec un code QR, et l’application Android (Google Play, F-Droid quand elle y est, autres moyens).

Choisissez la langue et la date, ajoutez qui signe et tout ce dont vous avez besoin, puis **Imprimer ou enregistrer en PDF**. Vos ajouts ne sont mémorisés que sur cet ordinateur. Imprimez une version par langue dont vos familles ont besoin. Changez les dates et les durées dans les **Paramètres de l’école** – la lettre suit.

## 6c. Calendrier, vie de la classe et commentaires des familles (1.8.0)

- **Calendrier :** les administrateurs peuvent ajouter des **événements pour toute l’école** (choisissez *Toute l’école* sous *Pour*) ; les enseignants ajoutent des événements pour leurs classes et proposent des créneaux de **rencontre avec les parents**. Les familles répondent, s’inscrivent pour aider et réservent des rencontres dans **📅 Calendrier**. Les événements sont supprimés 60 jours après leur fin et les créneaux de rencontre 30 jours après. Les fichiers de calendrier et les liens pour téléphone utilisent le fuseau horaire de `SCHOOL_TIMEZONE` (par défaut `Europe/Luxembourg`).
- Les **liens de calendrier privés** pour téléphone ne sont conservés que sous forme d’empreinte, peuvent être arrêtés par leur propriétaire à tout moment, et sont supprimés après 180 jours sans utilisation. Ils ne sont pas disponibles dans la démo.
- **Vie de la classe :** les photos et vidéos des nouvelles sont vérifiées par rapport aux choix des parents au moment de la publication (chaque enfant visible doit avoir *photos* et *les autres familles peuvent voir*), et cachées aussitôt si une famille change d’avis. Les nouvelles de toute l’école ne peuvent avoir que des photos où aucun enfant n’est reconnaissable. Les images de la vie de la classe sont supprimées avec la nouvelle.
- Les **cœurs et commentaires des familles** sur le travail d’un enfant ne sont possibles que pour les propres parents de cet enfant ; chaque commentaire est lu par un enseignant avant que l’enfant le voie. Ils font partie du dossier de l’enfant (et du paquet Hatch) et sont supprimés avec lui.
- La page « Ce que Dyson-Nestbox enregistre » liste tout cela automatiquement.

## 6d. État de l’école et signalements de problèmes (1.9.0)

**Administration → État** montre en un seul endroit si le serveur va bien : l’espace disque libre, les données stockées, si les fichiers déposés sont chiffrés, la dernière sauvegarde (base de données et fichiers), le dernier **test de restauration**, le dernier e-mail envoyé ou échoué, les tâches de fond, la version (et la dernière application Android) et les signalements de problèmes ouverts. Tout ce qui est marqué ⛔ demande une action maintenant.

- **Lancer un test de restauration** une fois, puis chaque trimestre (ou `deploy/nestbox-cli.sh restore-test` sur le serveur). Il ouvre la dernière sauvegarde dans un dossier temporaire, vérifie la base de données et un échantillon des fichiers sauvegardés, puis supprime la copie. Une sauvegarde n’aide que si on peut la restaurer.
- **Signalements de problèmes :** les parents et le personnel peuvent utiliser **🐞 Signaler un problème** en bas de chaque page. Le signalement va seulement à l’**équipe informatique** de l’école (1.30.0 – voir ci-dessous ; vous recevez un e-mail disant qu’il y en a un, pas ce qu’il dit), avec les informations techniques montrées à la personne avant l’envoi : version, page, taille de l’écran, navigateur, langue et messages d’erreur récents. *(1.29.1)* Le personnel et les parents peuvent ajouter une **capture d’écran** – prise depuis la page sur un ordinateur, ou faite avec les boutons de l’appareil – et entourer ou dessiner ce qui ne va pas ; ils masquent tout ce qui est privé avec **⬛ Masquer** et doivent cocher que rien de privé n’est visible. Cliquez sur l’image pour l’ouvrir en grand. Elle est conservée chiffrée, seuls les administrateurs et l’expéditeur peuvent l’ouvrir, et elle est supprimée avec le signalement. Rien n’est envoyé hors du serveur de l’école. **Marquer comme résolu** quand c’est réglé ; les signalements résolus sont supprimés après 90 jours, et tous les signalements après 12 mois.
- **Vérifier cet appareil** (`#/device-check`, lien dans la fenêtre de signalement) teste si un téléphone ou une tablette peut faire tout ce dont Dyson-Nestbox a besoin : hauteur d’écran, fenêtres, dessin, enregistrement de la voix, envois de fichiers, calendrier, stockage et fonctionnement hors ligne. Rien n’est conservé.

## 6i. État du serveur (1.29.0)

**Administration → État du serveur** montre à quel point le serveur est occupé et combien de place il lui reste : le processeur (tout le serveur et Dyson-Nestbox lui-même), la mémoire, l’espace disque libre avec la taille de la base de données, des fichiers et des sauvegardes, le trafic réseau entrant et sortant, et le **délai de réponse** (de combien Dyson-Nestbox répond plus tard parce qu’il est occupé ; moins de 200 ms, c’est bien). Il montre aussi combien de personnes sont connectées, en cours en direct et en visioconférence. Les graphiques couvrent la dernière heure ou les dernières 24 heures, se mettent à jour toutes les 15 secondes et peuvent être lus sous forme de tableau. Seuls des chiffres sont montrés, jamais qui.

Surveillez-le pendant les soirées des parents et les cours en direct. L’équipe informatique (1.30.0 ; tous les administrateurs s’il n’y en a pas) reçoit un e-mail quand le disque est presque plein ou quand le processeur ou la mémoire restent très hauts pendant 10 minutes, au plus une fois toutes les 6 heures pour chaque problème. La page liste quoi faire dans chaque cas. Sur un serveur partagé par plusieurs écoles, les alertes vont aux administrateurs de la plateforme.

## 6l. Un badge pour votre serveur (1.37.0) {#6l-a-badge-for-your-server-1370}

**Administration → Mises à jour** contient une carte **Badge Dyson-Roost pour ce serveur**. Dyson-Roost regarde votre serveur de l’extérieur une fois par semaine – HTTPS et réglages de sécurité, l’avis de confidentialité et les mentions légales qu’il affiche, et si Dyson-Nestbox est à jour – et lui attribue un niveau, de « en progression » à platine. Dyson-Roost est fait par les mêmes personnes que Dyson-Nestbox : ce n’est donc pas un contrôle indépendant.

Rien n’est vérifié tant que vous n’avez pas choisi **Activer**. Seule l’adresse du serveur est envoyée, jamais rien sur les élèves, les familles ou le personnel. Tout le monde peut voir le niveau ; les détails ne s’ouvrent qu’avec **votre lien privé**, à garder comme un mot de passe. **Désactiver** retire le serveur de Dyson-Roost à sa prochaine vérification. Pour en savoir plus (en anglais) : [un badge Dyson-Roost pour votre serveur](../admin/server-badge.md).

## 6k. Administrateurs informatiques et qui reçoit les signalements de problèmes (1.30.0) {#6k-it-admins-and-who-gets-problem-reports-1300}

La personne qui s’occupe de Dyson-Nestbox – un technicien, le coordinateur informatique, une entreprise extérieure – n’a pas besoin de voir les enfants. Donnez-lui le rôle **Administrateur informatique** (**Administration → Personnel → Ajouter un membre du personnel → Rôle**) :

- Elle ne voit que **État**, **État du serveur** et les **signalements de problèmes** (avec les captures d’écran), peut répondre à un signalement par e-mail, le marquer comme résolu ou le supprimer, et lancer le test de restauration.
- Elle ne voit ni classes, ni élèves, ni familles, ni messages, ni signalements d’inquiétude, ni paramètres, ni journal d’activité ; le serveur refuse tout le reste, quelle que soit la page essayée.
- Elle doit utiliser la connexion en deux étapes, comme les administrateurs.

**Les signalements de problèmes et les alertes du serveur ne vont qu’à l’équipe informatique :** les administrateurs informatiques, plus tout administrateur pour lequel vous cochez **Reçoit aussi les signalements de problèmes et les alertes du serveur (équipe informatique)** sur sa page. S’il n’y a personne dans l’équipe informatique, ils vont à tous les administrateurs, comme avant. **Administration → État** montre en haut qui les reçoit. Sur un serveur partagé par plusieurs écoles, les alertes du serveur vont toujours aux administrateurs de la plateforme.

Pour faire d’un administrateur informatique un enseignant (ou l’inverse), modifiez la personne et changez le rôle : les classes et les droits du personnel sont effacés quand quelqu’un devient administrateur informatique.

## 6j. Cours en direct (1.29.0)

Les enseignants peuvent faire cours en ligne à une classe depuis la page de la classe (**📡 Cours en direct**), par exemple un jour de neige : voir le [guide de l’apprentissage à la maison](home-learning.fr.md). Les cours en direct ont besoin du même serveur TURN que les visioconférences – depuis la 1.34.1, un relais TURN et non STUN seul, pour que l’adresse internet du domicile des élèves n’atteigne jamais le navigateur de l’enseignant – et peuvent être désactivés sous **Fonctions**. Avant le premier, vérifiez que la notice d’information sur la vie privée et le registre des traitements de l’école les mentionnent (les modèles dans `docs/legal` le font), et que les familles ont les cartes de connexion à la maison de leurs enfants.

## 6f. Album annuel de l’école (1.18.0)

**Administration → Fonctions → 📚 Album annuel de l’école** (activé par défaut). Quand il est activé, les familles reçoivent une cinquième question – les photos et vidéos de leur enfant dans l’album annuel imprimé de l’école – à laquelle chaque parent exerçant l’autorité parentale doit répondre oui, comme pour le partage avec les autres familles. Les familles existantes la reçoivent à leur prochaine connexion ; leurs autres réponses restent. Les copies en pleine qualité des photos et vidéos ne sont conservées que pour les enfants qui ont ce oui, et sont supprimées dans l’heure qui suit un non. Les enseignants choisissent les travaux pour l’album et les téléchargent depuis la page **📚 Album annuel** de la classe (voir le guide des enseignants).

**Administration → Album annuel** (1.18.1) est l’endroit où l’album se prépare. Chaque classe est un dossier 📁 qui montre les photos et vidéos choisies par ses enseignants. Cochez celles que vous voulez (**Tout sélectionner** / **Ne rien sélectionner** par classe) ; vos coches sont enregistrées, vous pouvez donc revenir sur plusieurs jours. Appuyez ensuite sur **⬇️ Exporter {classe}** pour une classe (1.20.0 : vous confirmez d’abord que seuls des enfants dont les familles ont accepté sont reconnaissables – écartez ou recadrez les photos où un camarade se voit – et pouvez choisir des noms de fichiers neutres comme `wren-class-0001.jpg`) – le ZIP porte son nom, par ex. `yearbook-Wren-Class-2026-12-05.zip` – ou sur **⬇️ Exporter toute la sélection** pour un seul ZIP avec un dossier par classe. Chaque nom de fichier commence par le nom de la classe et celui de l’enfant (`Wren Class - Mia M. - 3.jpg`). Les fichiers sont en pleine qualité quand l’école a gardé une copie ; les enfants dont les familles n’ont pas (ou plus) accepté sont grisés et jamais exportés. Les très grands ensembles (plus de 1,5 Go) sont découpés : le README du ZIP liste les fichiers laissés de côté à télécharger séparément. Chaque export est noté dans le journal d’activité. Si votre école ne fait pas d’album, désactivez-le : les familles ne reçoivent alors pas la question et aucune copie en pleine qualité n’est conservée. Mettez à jour votre notice d’information sur la vie privée et votre formulaire papier (les deux modèles dans `docs/legal/` ont la nouvelle question).

## 6g. Livres de lecture (1.19.0)

**Administration → Fonctions → 📚 Livres de lecture** (activé par défaut) active ou désactive l’étagère. Les enseignants ajoutent des livres depuis la liste de départ, créent les leurs et les donnent à des classes (voir le guide des enseignants). 1.20.0 : les 80 livres de la liste de départ viennent dans **un seul fichier** publié avec Dyson-Nestbox sur Codeberg, pour que votre serveur n’interroge jamais le site du Projet Gutenberg (dont la politique envers les robots demande aux programmes de ne pas le faire). Une fois, allez dans **📚 Livres → Liste de départ** et appuyez sur **⬇ Télécharger les livres de départ** (quelques centaines de Mo depuis `codeberg.org` ; vous pouvez quitter la page), ou **Téléverser le fichier** si votre serveur n’a pas accès à internet. **Administration → État → Livres de lecture** montre s’il est là. Ajouter un livre prend alors quelques secondes. Le personnel peut toujours déposer le fichier « HTML (zip) » d’un livre (jusqu’à 40 Mo). Les livres d’une personne officiellement reconnue *morte pour la France* attendraient 100 ans après sa mort (aucun dans la liste). Les administrateurs peuvent modifier et supprimer n’importe quel livre ; les enseignants peuvent modifier les livres venus de la liste de départ, et les leurs. *Captain Sharko's Motley Flock* est fourni avec Dyson-Nestbox et peut être caché aux élèves, mais pas supprimé. Ce que chaque élève a lu (livre, page, date de fin) est conservé comme les autres traces d’apprentissage et part quand l’élève quitte l’école.

## 6h. Bibliothèque de l’école (1.20.0)

**Administration → Fonctions → 🏫 Bibliothèque de l’école** (activé par défaut) prête les livres imprimés de l’école. Marquez les personnes qui la gèrent sous **Administration → Personnel → (nom) → Bibliothécaire (gère la bibliothèque de l’école)** ; les administrateurs sont de toute façon bibliothécaires. Les bibliothécaires utilisent **🏫 Bibliothèque de l’école** dans le menu : le comptoir, les livres, les prêts et rappels, les avis à valider, l’importation et l’exportation (CSV, Excel, MARC – par exemple depuis Reading Cloud) et les paramètres. 1.21.0 : une **🖥️ borne libre-service** – un ordinateur de la bibliothèque où les enfants rendent et empruntent des livres en scannant le livre puis leur nom sur une liste de codes-barres imprimée de la classe ; elle ne peut rien faire d’autre et se ferme avec un code PIN – et des **réservations** (un livre réservé n’est pas prêté à la borne : l’enfant est invité à le poser sur la pile des réservations). 1.22.0 : les ISBN sont aussi recherchés à la Library of Congress, avec la description la plus complète et la plus grande couverture choisies ; un **prix** pour chaque livre, et – si l’école l’active – on demande aux familles d’un enfant qui a perdu un livre de payer son prix, plus des frais de gestion facultatifs (Dyson-Nestbox l’enregistre, l’école l’encaisse). Tout est dans le [guide de la bibliothèque de l’école](library.fr.md).

**🔤 Sons et lettres** (1.23.0, Administration → Fonctions) : des sons et des mots en anglais, français, allemand et luxembourgeois, utilisés en classe et à la maison, avec les résultats dans le carnet de notes – voir le [guide Sons et lettres](phonics.fr.md). Les recherches d’ISBN n’envoient que l’ISBN, depuis le serveur (Open Library, BnF, DNB, Google Books – chacun peut être désactivé dans les paramètres de la bibliothèque).

**⬆️ Faire passer les classes** (1.24.0, Administration → Classes) : toutes les classes passent à la nouvelle année scolaire en une seule étape – une nouvelle classe avec ses nouveaux enseignants, ou la même classe renommée ; les enfants qui redoublent, changent de classe ou partent peuvent être choisis un par un ; un résumé d’abord. Voir [faire passer les classes](move-up.fr.md).

**🧑‍🏫 Remplacements** (1.24.0, Administration → Classes → Remplacements) : confiez n’importe quelle classe à un collègue ou à un remplaçant jusqu’à une date ; l’accès se termine tout seul et, pour les remplaçants, le compte peut être mis en pause ensuite. Voir [remplacements](cover.fr.md).

**📋 Formulaires de sorties et d’activités**, **🏡 Lecture à la maison** et **🌐 Traduire les messages** (1.24.0, Administration → Fonctions). La traduction a besoin d’un service de traduction géré par l’école elle-même – voir [traduction](../install/translation.md) (en anglais). C’est une traduction automatique (un système d’apprentissage automatique) : dites au personnel et aux familles qui l’utilisent qu’elle peut faire des erreurs et qu’il faut vérifier tout ce qui est important – le règlement européen sur l’IA demande aux écoles qui utilisent de tels outils de s’assurer que le personnel les comprend (maîtrise de l’IA, règlement (UE) 2024/1689, art. 4). Chaque traduction est signalée comme telle.

**⚖️ Mentions légales** (1.28.1, Administration → Paramètres de l’école) : qui publie le site et qui l’héberge, affiché sous **Mentions légales** en bas de chaque page. Les paramètres du serveur (`LEGAL_…` dans le fichier de paramètres) sont la valeur par défaut ; choisissez **Notre propre hébergeur** et/ou **Notre propre éditeur** si les informations de votre école sont différentes – par exemple quand un serveur accueille plusieurs écoles, ou quand l’hébergement change. Une école indique toujours son nom, son adresse, le directeur de la publication (en général la direction de l’école) et un e-mail de contact (1.28.2 : une école ne peut pas publier anonymement ; c’est réservé à une personne privée, sur le serveur). Au Luxembourg, ces informations découlent de la directive sur le commerce électronique telle qu’appliquée par la loi modifiée du 14 août 2000 ; en France, de la LCEN. Les changements sont inscrits dans le journal d’activité.

**♿ Déclaration d’accessibilité** (1.28.2, Administration → Paramètres de l’école) : les écoles publiques au Luxembourg doivent en publier une (loi du 28 mai 2019 relative à l’accessibilité des sites internet et des applications mobiles des organismes du secteur public). Dyson-Nestbox rédige les parties standard dans les six langues – l’engagement, l’état de conformité par rapport à l’EN 301 549, ce que Dyson-Nestbox fait pour l’accessibilité, et la procédure de mise en œuvre (SIP et l’Ombudsman). Vous choisissez l’état, la date et la manière dont vous avez vérifié (auto-évaluation ou tiers), donnez un e-mail de contact, et listez les problèmes trouvés dans autant de langues que possible. Cochez **Publier** pour afficher **Déclaration d’accessibilité** en bas de chaque page. Revoyez-la au moins une fois par an. Modèle et conseils : [accessibilite.public.lu](https://accessibilite.public.lu/en/obligations.html).

**🖌️ Styles** (1.28.0, Administration → Paramètres de l’école) : proposez des styles en plus de vos couleurs – Calme, Compact, Ludique, Cahier, Net (contraste élevé) et Nuit – et choisissez le style par défaut pour le personnel et les familles, et pour les élèves. Rien ne change tant que vous ne choisissez pas : Classique reste le style par défaut. Voir [styles](styles.fr.md).

**1.27.0** (Administration → Fonctions, tout est activé par défaut) : **⚽ Clubs** ([clubs](clubs.fr.md)) ; **🧩 Plans d’apprentissage** – données sensibles : chiffrées, seulement le personnel de l’enfant, les **responsables des plans** et les administrateurs, chaque ouverture inscrite au journal, partagées avec la famille seulement si on le décide ([plans d’apprentissage](plans.fr.md)) ; **⭐ Félicitations** avec les mots de l’école (à régler en bas de l’onglet Félicitations d’une classe) et **🪑 Plans de classe** ([plans de classe et félicitations](seating-praise.fr.md)) ; **🔧 problèmes** dans les salles et le matériel, avec des **concierges** choisis sous Salles → Gérer ; **🎓 Formations et règlements** avec des **responsables des formations** et des rappels hebdomadaires ([formations](training.fr.md)). Choisissez les responsables des formations et des plans sous **🎓 Formations → Gérer → Responsables**. Avant d’utiliser les plans d’apprentissage, ajoutez-les à votre notice d’information sur la vie privée et à votre registre des traitements (modèles mis à jour) et vérifiez la base juridique avec votre délégué à la protection des données.

**1.40.0 :** **⚠️ Évaluations des risques** ([évaluations des risques](risks.fr.md)). Le personnel les rédige ; vous réglez le **circuit de validation** sous **Évaluations des risques → ⚙ Circuit de validation** (il commence par Délégué à la sécurité → Directeur / directrice, et un admin valide une étape tant que vous n’avez nommé personne). Vous pouvez aussi y importer les fichiers de l’ancien outil d’évaluation des risques, et permettre de lire les évaluations validées sans connexion, pour les étiquettes QR sur les machines.

**1.44.0 :** **Langues du contenu de l’école** (**Administration → Paramètres → École**) : choisissez les langues dans lesquelles les enseignants écrivent les tâches, les phrases « Je sais… », les listes d’orthographe, les textes de lecture et les livres – anglais, français, allemand, luxembourgeois, portugais, italien, et les sept langues de la politique gambienne « Learning in Language » (jola, mandinka, manjak, pulaar, sérère, soninké, wolof). Les menus restent dans les six langues de l’interface. Une école qui ne choisit rien garde l’anglais, le français, l’allemand et le luxembourgeois. Les élèves voient une tâche dans leur propre langue quand elle existe, et peuvent passer aux autres. La plupart des appareils ne savent pas lire à voix haute les langues gambiennes : les enseignants enregistrent eux-mêmes les mots et les consignes. Les livres de l’African Storybook sont aussi proposés en français et en portugais quand l’école utilise ces langues. Les écoles dont le **pays** est la Gambie disposent de **Gambie – Learning Achievement Targets, Lower Basic** sous **Administration de l’école → Programme** ([Programme](curriculum.fr.md#the-gambia-lower-basic-learning-achievement-targets)).

**1.43.0 :** **🌍 African Storybook** ([Livres de l’African Storybook](african-storybook.fr.md)) : le personnel peut ajouter 227 albums en anglais de l’African Storybook sous **📚 Livres**, quel que soit le pays. Le serveur de l’école va chercher chaque livre sur GitHub au moment de l’ajout (seulement la demande des fichiers de l’histoire, aucune donnée personnelle) et vérifie chaque fichier ; les images sont ensuite stockées sur votre serveur. **Administration → Fonctions → 📚 Livres de lecture** désactive les livres comme avant.

**1.42.0 :** **📶 Peu de données et hors ligne** ([Peu de données et hors ligne](low-data.fr.md)). **Administration → Paramètres → École → Mode économie de données sur tous les appareils** fait en sorte que les images et les vidéos ne se chargent que lorsqu’on les touche, sur tous les appareils de l’école ; chaque personne peut en décider autrement pour son propre appareil. Les parents et le personnel peuvent garder sur leur propre appareil les pages qu’ils ouvrent pour les lire sans connexion, et les lecteurs peuvent garder des livres issus de collections publiques ; **Administration → Fonctions → 📴 Lire sans connexion** désactive cela. Rien de tout cela n’est stocké sur le serveur.

**1.41.0 :** **🔳 Codes QR** ([codes QR](qr.fr.md)) pour le personnel : liens, Wi-Fi, contacts et e-mails, plusieurs codes depuis une liste, feuilles d’étiquettes A4 et étiquettes thermiques. L’outil fonctionne sur l’appareil et n’enregistre rien ; **Administration → Fonctions** le désactive.

**🚪 Salles et matériel** (1.26.0, Administration → Fonctions, activé par défaut) : le personnel réserve les salles et le matériel ; choisissez des **gestionnaires des salles** sous **🚪 Salles → Gérer**, qui ajoutent des salles (avec une photo, une description ou juste un nom), règlent les périodes et les jours de fermeture de l’école, valident les demandes et voient la **carte d’utilisation** des salles, des jours et des périodes les plus chargés. Voir [salles et matériel](rooms.fr.md).

**🎬 Vidéos sûres** (1.26.0) : les liens YouTube et Vimeo sont vérifiés par le serveur et ne lisent que la partie choisie ; chaque vidéo doit être cochée « Je l’ai regardée en entier » par un membre du personnel avant que les enfants la voient (les vidéos déjà partagées avant la version 1.26.0 comptent comme cochées par la personne qui les a ajoutées). La page ne peut intégrer que youtube-nocookie.com et player.vimeo.com. Voir le guide des enseignants.

**▶️ Liens YouTube et Vimeo** (1.34.1, Administration → Fonctions, activé par défaut) : avant qu’un enfant lance la vidéo, l’image indique *« Lancer la vidéo connecte à YouTube (Google). Des publicités peuvent s’afficher. »* (ou Vimeo), car la lecture charge le lecteur de ce site sur l’appareil de l’enfant, qui peut y enregistrer des données et afficher des publicités choisies par le propriétaire de la vidéo. Désactivez cette fonction pour n’utiliser **que les fichiers vidéo de votre école** : les enfants ne voient alors aucune vidéo YouTube ou Vimeo, le personnel ne peut plus ajouter de liens, et les liens déjà ajoutés sont conservés, signalés, jusqu’à ce que la fonction soit réactivée. Pour les plus jeunes classes, les fichiers sont le choix le plus sûr.

**Remplacements** (1.25.0) : quand un enseignant titulaire donne un remplacement, les administrateurs de l’école reçoivent un e-mail avec qui, quelle classe et les dates, et peuvent y mettre fin sous **Remplacements**.

**Mise en place** : depuis la version 1.24.0, l’assistant de mise en place demande où les codes QR des classes peuvent être utilisés (seulement sur le réseau de l’école, ou partout) et propose le réseau sur lequel se trouve l’ordinateur. Le même réglage est sous Administration → Paramètres de l’école.

## 6e. Vue élève (1.17.0)

Chaque membre du personnel qui a une classe, administrateurs compris, peut choisir **Voir en tant que ▾ → 🧒 Élève** en haut ou appuyer sur **🧒 Vue élève** sur la page de la classe (1.18.0 : ou **👪 Vue famille**, ou **📺 Au tableau**) pour voir une classe comme ses élèves (ou ses familles) la voient, à travers l’**élève test** de la classe (🧪). Il n’a pas de famille, ni images de connexion ni carte, n’apparaît jamais sur le code QR de la classe, dans **Élèves**, dans les choix des parents ou dans les comptes, et il est ignoré par les importations et la fin d’année. Il est supprimé avec sa classe. Ses travaux apparaissent dans la liste de validation, le carnet de notes et le nid de la classe, pour que les enseignants puissent tester des tâches ; les familles ne le voient jamais. Chaque changement de vue est inscrit dans le journal d’activité.

## 7. La fin de l’année scolaire

**Administration → Données et fin d’année**

- À la date choisie, le serveur fait automatiquement la fin d’année pendant la nuit. Vous pouvez aussi choisir **Lancer la fin d’année maintenant** et taper `YEAR END`.
- Le travail de chaque élève est emballé dans un **paquet Hatch**, un ZIP qui s’ouvre dans n’importe quel navigateur, même hors ligne, dans les six langues.
- Chaque parent lié reçoit un lien privé par e-mail dans sa langue, et des rappels 7 jours et 1 jour avant son expiration.
- Quand le lien expire, le compte de l’élève, ses travaux, ses fichiers, ses résultats aux quiz et son paquet sont supprimés. Le **journal des suppressions** ne garde que des nombres, jamais de noms.
- Avec la continuité activée, seuls les élèves qui partent sont emballés. Marquez un élève qui part en cours d’année avec **Départ : envoyer le Hatch pack**.
- Réglez ensuite la date de l’année suivante pour recommencer.

## 8. Journal d’activité et sauvegardes

Le **Journal d’activité** montre qui a fait quoi (connexions, modifications, exports, consultation de messages par l’administration) pendant 12 mois. Les sauvegardes de la base de données et des fichiers déposés sont chiffrées et conservées pendant le nombre de jours choisi par l’exploitant du serveur ; les fichiers déposés sont aussi chiffrés sur le serveur lui-même (1.9.0). Voir [sauvegardes](../install/backups.md) (en anglais) et **Administration → État**.

## 9. Avant de commencer avec les élèves – liste de contrôle

La liste complète, avec les raisons, est dans [Conformité au RGPD](../legal/compliance.fr.md).

- [ ] Connexion en deux étapes activée pour chaque administrateur, responsable de la protection de l’enfance et responsable des plans d’apprentissage (Administration → Paramètres de l’école → Connexion en deux étapes montre qui manque)
- [ ] Codes QR des classes limités au réseau de l’école
- [ ] Mentions légales et (écoles publiques) déclaration d’accessibilité publiées
- [ ] Paramètres de l’école complets, notice d’information sur la vie privée publiée et liée
- [ ] Registre des traitements et AIPD remplis (modèles dans `docs/legal/`)
- [ ] Contrat selon l’article 28 signé si quelqu’un d’autre héberge le serveur
- [ ] Responsable de la protection de l’enfance désigné
- [ ] L’e-mail fonctionne (envoyez-vous une invitation)
- [ ] Sauvegardes testées : **Administration → État → Lancer un test de restauration** affiche ✅, et le dossier des sauvegardes est copié ailleurs
- [ ] Parents informés : **Administration → Lettre aux parents** imprimée dans les langues des familles (et, si vous utilisez le papier, le [formulaire des choix des parents](../legal/image-consent.md)) ; lien vers la notice d’information réglé dans les Paramètres de l’école
- [ ] **Administration → Choix des parents** vérifié avec votre délégué à la protection des données (voir [Choix des parents](../admin/consent.md))
