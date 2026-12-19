# Dyson-Nestbox – conformité au RGPD

[English](compliance.md) · [Français](compliance.fr.md) · [Deutsch](compliance.de.md) · [Lëtzebuergesch](compliance.lb.md)

*Dyson-Nestbox 1.30.0 · décembre 2026*

## Résumé

> **Une école hors de l’Union européenne** (1.38.0) : cette page traite du RGPD. Choisissez votre pays sous **Administration → Paramètres de l’école → Pays** et lisez [le pays de votre école](countries.md#francais), qui contient une liste de contrôle pour la Gambie.

Dyson-Nestbox est conçu pour permettre à une école de respecter le règlement général sur la protection des données (RGPD) et le droit luxembourgeois, mais le logiciel ne peut pas rendre une école conforme à lui seul. L’école est responsable du traitement : elle décide quelles fonctions utiliser, pourquoi et pour combien de temps, et elle doit établir et publier ses propres documents.

Ce document explique, article par article, comment Dyson-Nestbox aide à remplir chaque obligation, et énumère précisément ce que chaque école et chaque hébergeur doivent faire. Il s’adresse aux directions d’école, aux délégués à la protection des données (DPD), aux administrateurs de l’école et à la personne qui gère le serveur.

- **Ce que le logiciel fait pour vous :** il collecte peu, sépare les données de chaque école, chiffre les fichiers, les sauvegardes et les informations sensibles, demande le consentement des familles là où il le faut, supprime les données à temps tout seul, journalise les accès et laisse les services externes facultatifs.
- **Ce que l’école doit encore faire :** choisir la base juridique, établir le registre des traitements et l’analyse d’impact (AIPD), publier la notice d’information, signer un contrat de sous-traitance avec son hébergeur, répondre aux demandes des personnes et notifier les violations.
- **Ce n’est pas un avis juridique.** Ce document décrit le logiciel. Le DPD de l’école doit confirmer la base juridique et valider l’AIPD et la notice d’information avant que de vrais élèves utilisent Dyson-Nestbox.

## Qui est responsable

Chaque école est responsable du traitement de ses propres données ; la personne qui gère son serveur est sous-traitant ; le logiciel fournit les outils.

| Acteur | Rôle RGPD | Responsable de |
| --- | --- | --- |
| L’école (ou son pouvoir organisateur) | Responsable du traitement (art. 4(7), 24) | Choisir les fonctions et la base juridique ; notice d’information, registre, AIPD et calendrier de conservation ; répondre aux demandes ; notifier les violations ; former le personnel ; désigner un DPD |
| Qui gère le serveur (l’école elle-même, un prestataire informatique ou une personne qui héberge pour l’école) | Sous-traitant (art. 28), sauf si c’est l’école elle-même | Faire fonctionner le serveur en sécurité, sous contrat de sous-traitance signé ; agir uniquement sur instruction de l’école ; aider pour les demandes et les violations ; supprimer les données à la fin |
| Hébergeur, fournisseur d’e-mail | Sous-traitants ultérieurs | Nommés dans le contrat de sous-traitance et acceptés par l’école |
| Dyson-Nestbox (le logiciel libre) | Pas sous-traitant quand l’école gère son propre serveur | Protection des données dès la conception : ce qui est collecté, protégé et supprimé ; versions de sécurité ; modèles de documents |
| Services externes facultatifs (services de notification, connexion Google/Microsoft, lecteurs YouTube/Vimeo, lod.lu) | Responsables indépendants | Utilisés seulement si l’école les active ; nommés dans la notice d’information |

Un serveur peut accueillir plusieurs écoles. Chacune reste un responsable distinct : chaque requête est limitée à l’école de la personne qui la fait, et chaque école a ses propres réglages, mentions légales et déclaration d’accessibilité.

## Les principes (art. 5)

Le logiciel est construit autour des six principes du RGPD ; l’école les applique par ses choix.

| Principe | Comment Dyson-Nestbox le respecte | L’école |
| --- | --- | --- |
| Licéité, loyauté, transparence (5(1)(a)) | Questions de consentement là où le consentement est la bonne base ; une page actualisée, *Ce que Dyson-Nestbox enregistre*, liste chaque type de données, pourquoi et combien de temps ; une lettre aux parents en six langues | Choisit et indique la base juridique ; publie la notice d’information |
| Limitation des finalités (5(1)(b)) | Chaque fonction a une seule finalité déclarée ; rien ne sert à la publicité, aux statistiques ou au profilage | Utilise les fonctions seulement pour l’enseignement, la communication et l’organisation scolaire |
| Minimisation (5(1)(c)) | Pas de date de naissance, d’adresse, de téléphone, de genre, de nationalité, de photo de profil, de localisation, d’empreinte d’appareil ni de statistiques ; les élèves apparaissent avec prénom et initiale ; la localisation des photos est retirée ; les e-mails ne contiennent aucun travail d’élève | Désactive les fonctions inutilisées (**Administration → Fonctions**) ; n’ajoute pas ce type de données en texte libre |
| Exactitude (5(1)(d)) | Noms et liens modifiables par le personnel ; import depuis iSAMS, OneRoster ou CSV pour garder classes et familles à jour | Tient ses données à jour |
| Limitation de la conservation (5(1)(e)) | Suppression automatique : travaux des élèves après la période de téléchargement de fin d’année ; messages après le nombre de jours choisi ; journal d’activité après 12 mois ; sauvegardes après 30 jours ; félicitations, notes de rendez-vous, réservations de salles après un an ; etc. (voir le calendrier de conservation) | Règle les durées dans les Paramètres de l’école ; adopte le calendrier de conservation |
| Intégrité et confidentialité (5(1)(f)) | Chiffrement, connexion en deux étapes, droits vérifiés à chaque requête, journal d’activité – voir *Protection dès la conception et sécurité* | Applique la liste de contrôle du serveur ; forme le personnel |
| Responsabilité (5(2)) | Journal d’activité, consentements datés, journal des suppressions, modèles pour chaque document obligatoire | Établit et conserve les documents ; peut les montrer à la CNPD |

## Base juridique, consentement et catégories particulières (art. 6 à 9)

La plupart des traitements reposent sur la mission ou le contrat de l’école ; le consentement n’est demandé que là où les familles ont un vrai choix.

- **Mission d’intérêt public (art. 6(1)(e))** – écoles publiques, pour l’enseignement et la communication scolaire selon les lois luxembourgeoises sur l’enseignement.
- **Contrat et intérêt légitime (art. 6(1)(b), (f))** – écoles privées et internationales, selon le contrat d’inscription.
- **Consentement (art. 6(1)(a), 7)** – pour les photos et vidéos où l’on voit un enfant, les enregistrements de voix, le partage des photos d’un enfant avec d’autres familles, l’album annuel et (si l’école le demande) l’utilisation même de Dyson-Nestbox. Les parents répondent à chaque question séparément dans **Choix pour {enfant}** ou sur un formulaire papier. Sans réponse, c’est non. Chaque réponse est enregistrée avec sa date, son auteur et le texte affiché. Le retrait se fait en deux gestes ; les travaux déjà partagés sont de nouveau cachés jusqu’à vérification par un enseignant.
- **Consentement de l’enfant lui-même (art. 8)** – non utilisé : ce sont les parents qui répondent. Le Luxembourg a gardé l’âge de 16 ans pour les services de la société de l’information.
- **Catégories particulières (art. 9)** – les plans d’apprentissage peuvent révéler des besoins éducatifs particuliers, un handicap ou un état de santé, et les signalements de protection aussi. Les deux sont chiffrés, ouverts seulement au personnel qui en a besoin, et chaque ouverture est journalisée. Le DPD de l’école choisit la base de l’art. 9 (par exemple art. 9(2)(g) avec les lois sur l’enseignement et l’inclusion, ou le consentement explicite des parents, art. 9(2)(a)).
  - *Exemple pour une école au Luxembourg (1.34.1), à faire confirmer par le DPD de l’école :* art. 9, paragraphe 2, point g) du RGPD (intérêt public important), sur la base de la loi modifiée du 6 février 2009 portant organisation de l’enseignement fondamental et de la loi du 20 juillet 2018 portant création de Centres de compétences en psycho-pédagogie spécialisée en faveur de l’inclusion scolaire, qui confient aux écoles la prise en charge des élèves à besoins éducatifs particuliers ; avec les garanties ci-dessus (chiffrement, accès limité et journalisé, suppression avec l’élève). Si un plan va au-delà de cette mission, demandez plutôt le consentement explicite des parents (art. 9, paragraphe 2, point a)).
- **Autorité parentale conjointe (Code civil luxembourgeois, art. 372-1)** – si les parents répondent différemment, la réponse est non ; partager des photos avec d’autres familles et l’album annuel demandent l’accord de chaque parent titulaire de l’autorité parentale.

## Transparence et droits des personnes (art. 12 à 22)

Chaque droit peut s’exercer avec les outils déjà présents dans Dyson-Nestbox ; l’école répond dans un délai d’un mois (art. 12(3)).

| Droit | Comment cela fonctionne dans Dyson-Nestbox |
| --- | --- |
| Information (art. 12 à 14) | Modèles de notice d’information en anglais, français, allemand, luxembourgeois et portugais ; la page *Ce que Dyson-Nestbox enregistre* en bas de chaque page ; une lettre aux parents en six langues (**Administration → Lettre aux parents**) ; pour les enfants, **🔒 Ma vie privée**, en phrases courtes qui peuvent être lues à voix haute |
| Accès (art. 15) | Les familles voient à tout moment tous les travaux approuvés, retours et informations de leur enfant ; les administrateurs téléchargent un export complet d’un élève (**Administration → Données et fin d’année**) ; plans d’apprentissage et comptes rendus de rendez-vous sont partagés avec la famille quand l’école le décide |
| Rectification (art. 16) | Le personnel et les administrateurs corrigent noms, classes et liens ; chacun modifie son nom, sa langue et ses réglages |
| Effacement (art. 17) | Les administrateurs suppriment un élève ou un compte avec tous ses travaux et fichiers ; le journal des suppressions ne garde que des nombres ; les sauvegardes chiffrées expirent après 30 jours, donc les données supprimées en disparaissent aussi |
| Limitation (art. 18) | Le choix d’une famille cache aussitôt aux autres les photos et enregistrements d’un enfant ; un administrateur peut marquer un élève comme partant, ce qui arrête sa connexion et ouvre la période de téléchargement de la famille avant suppression |
| Portabilité (art. 20) | Le **Hatch pack** : un zip de tout le nid d’un enfant, dans des formats ouverts, envoyé aux familles en fin d’année ou au départ de l’enfant |
| Opposition (art. 21) | Traitée par l’école ; les questions de consentement et les interrupteurs de fonctions permettent d’arrêter un traitement pour un enfant ou pour tous |
| Retrait du consentement (art. 7(3)) | Dans **Choix pour {enfant}**, aussi facilement qu’il a été donné |
| Décisions automatisées (art. 22) | Aucune : Dyson-Nestbox n’évalue, ne classe ni ne profile automatiquement les enfants, et n’a pas de classements |
| Réclamation (art. 77) | La notice d’information et la page de confidentialité nomment la CNPD (cnpd.public.lu) |

## Protection dès la conception et sécurité (art. 25, 32)

Le choix le plus sûr est le réglage par défaut partout, et les mesures de sécurité ci-dessous sont intégrées, pas optionnelles.

### Par défaut (art. 25)

- Les enseignants approuvent les travaux avant que les familles les voient ; les autres familles ne voient les photos d’un enfant qu’avec l’accord de chaque parent.
- Les élèves ne peuvent pas s’envoyer de messages ; ils sont avertis quand ils tapent quelque chose qui ressemble à un numéro de téléphone, une adresse e-mail ou une adresse.
- Les fonctions facultatives (appels vidéo, liens YouTube/Vimeo, notifications, connexion externe, traduction et autres) peuvent chacune être désactivées par l’école.
- YouTube et Vimeo ne se chargent que quand un enfant lance la lecture, via le lecteur de YouTube à confidentialité renforcée, après qu’un enseignant a regardé et validé l’extrait.
- Pas de publicité, de statistiques, de traçage, de polices ni de scripts externes ; seulement deux cookies essentiels.

### Sécurité (art. 32)

| Domaine | Mesure |
| --- | --- |
| Connexion | Mots de passe hachés avec scrypt ; images et codes PIN des élèves hachés, avec limitation et blocage ; la même réponse pour un compte inconnu, un mauvais mot de passe ou un compte bloqué |
| Connexion en deux étapes | Obligatoire, sur chaque page, pour les administrateurs, les responsables de la protection de l’enfance, les responsables des plans d’apprentissage et le personnel qui voit toutes les classes – et tout le personnel si l’école le choisit ; chaque code ne sert qu’une fois ; la modifier demande le mot de passe et un code actuel |
| Sessions | Jetons aléatoires conservés uniquement sous forme hachée, dans des cookies HttpOnly ; les sessions des administrateurs s’arrêtent après 2 heures d’inactivité ; un changement de mot de passe déconnecte toutes les autres sessions |
| Administrateurs informatiques (1.30.0) | Un compte *administrateur informatique* ne voit que État, État du serveur et les signalements de problèmes – aucune classe, aucun élève, aucune famille ni aucun message – et doit utiliser la connexion en deux étapes. Les signalements de problèmes et les alertes du serveur vont uniquement à l’équipe informatique, donc à moins de personnes (art. 5(1)(c), 25(2)) |
| Comptes de l’école pour le personnel (1.30.0) | L’école peut exiger que le personnel se connecte uniquement avec le compte Microsoft ou Google de l’école : une personne qui part perd l’accès quand son compte de l’école est fermé ; les parents gardent leur adresse e-mail et leur mot de passe, les élèves leurs images ou leur code PIN |
| Droits | Vérifiés sur le serveur à chaque requête : le personnel voit ses classes, les parents leurs enfants, les élèves leur propre nid |
| Chiffrement au repos | Chaque fichier envoyé, chaque sauvegarde, les plans d’apprentissage, les signalements de protection et les notes de rendez-vous : AES-256-GCM |
| Chiffrement en transit | HTTPS avec HSTS ; appels vidéo chiffrés d’un appareil à l’autre |
| Métadonnées | Localisation et autres métadonnées retirées des photos JPEG, PNG et WebP, et tout ce qu’un téléphone ajoute après l’image (par exemple la vidéo d’une « photo animée ») coupé ; une photo qui ne peut pas être lue proprement est refusée au lieu d’être enregistrée ; vidéos et enregistrements réencodés sans métadonnées, et supprimés si cela échoue |
| Contrôles | Tests automatiques à chaque modification, dont des tests à données aléatoires (fuzzing) qui soumettent aux outils de retrait des métadonnées, aux imports et au chiffrement des fichiers aléatoires ou abîmés ; analyses du code, des secrets et du conteneur sur le miroir GitHub |
| Cours en direct | L’image et le son passent entre les navigateurs, chiffrés (WebRTC), jamais par le serveur ni sur celui-ci ; chaque élève se connecte uniquement à l’enseignant, si bien que les élèves ne voient que la personne que l’enseignant laisse présenter, jamais les autres ; micros coupés jusqu’à ce que l’enseignant le permette ; la caméra est au choix de l’élève à chaque fois ; rien n’est enregistré ; la liste de présence est conservée 90 jours ; un relais facultatif masque l’adresse IP des élèves |
| Disponibilité | **Admin → État du serveur** montre le processeur, la mémoire, le disque, le réseau et le temps de réponse (uniquement des chiffres, aucune donnée personnelle) et envoie un e-mail aux admins avant que le disque ne soit plein ou quand le serveur reste surchargé (art. 32(1)(b)) |
| Protections web | Content-Security-Policy stricte, pas d’intégration dans d’autres sites, pas de référent, protection contre les requêtes intersites |
| Traçabilité | Journal d’activité pendant un an : connexions avec des comptes externes, changements de réglages, chaque ouverture d’un plan d’apprentissage ou de la liste des signalements, lecture de messages par un administrateur |
| Résilience | Sauvegardes chiffrées chaque nuit de la base et des fichiers, test de restauration dans **Administration → État**, versions signées vérifiées avant chaque mise à jour |

## Sous-traitants, services externes et transferts (art. 28, 44 à 49)

Les données personnelles ne quittent le serveur de l’école que vers son hébergeur et son fournisseur d’e-mail ; toute autre connexion externe est facultative, signalée, ou ne contient aucune donnée personnelle.

| Service | Quand | Ce qu’il reçoit | Où | Base |
| --- | --- | --- | --- | --- |
| Hébergement (par exemple Scaleway) | Toujours, si l’école n’héberge pas elle-même | Tout le serveur, fichiers chiffrés | UE | Contrat de sous-traitance (art. 28) |
| Fournisseur d’e-mail (SMTP) | Avis, liens de connexion, invitations | Nom, adresse e-mail, un court avis et un lien – jamais de travail d’élève | Choisir un fournisseur européen | Contrat de sous-traitance |
| Services de notification (Apple, Google, Mozilla, Microsoft) | Seulement si une personne active les notifications | Un signal vide et une adresse d’appareil | États-Unis/UE | Cadre de protection des données UE–États-Unis (art. 45) |
| Connexion du personnel avec Google ou Microsoft | Seulement si l’école l’active | Une connexion du personnel, aucune donnée d’élève | États-Unis/UE | Cadre de protection des données UE–États-Unis |
| Lecteurs YouTube et Vimeo | Seulement quand un enfant lance une vidéo vérifiée | L’adresse IP de l’appareil | États-Unis | Cadre de protection des données UE–États-Unis |
| lod.lu | Quand l’application de luxembourgeois joue un enregistrement | L’adresse IP de l’appareil | Luxembourg | – |
| Catalogues de livres (Open Library, BnF, DNB, Google Books) | Quand un bibliothécaire cherche un ISBN | Seulement l’ISBN, depuis le serveur | UE/États-Unis | Aucune donnée personnelle |
| GitHub (fichiers de l’African Storybook, 1.43.0) | Quand un enseignant ajoute un livre de l’African Storybook | Rien d’autre que la demande des fichiers d’une histoire, depuis le serveur | États-Unis | Aucune donnée personnelle |
| Codeberg | Vérification des mises à jour par le serveur | L’adresse IP du serveur | UE | Aucune donnée personnelle |

Le cadre de protection des données UE–États-Unis est valable : le Tribunal de l’UE l’a confirmé le 3 septembre 2025 (affaire T-553/23), et un pourvoi est en cours devant la Cour de justice (affaire C-703/25 P). S’il tombe, l’école désactive les notifications et les vidéos YouTube/Vimeo dans **Administration → Fonctions** et retire la connexion Google/Microsoft dans les Paramètres de l’école : plus aucune donnée ne part aux États-Unis.

## Registre, AIPD, violations et DPD (art. 30, 33 à 35, 37)

Il existe un modèle pour chaque document ; il ne devient valable que lorsque l’école l’a complété et que son DPD l’a validé.

- **Registre des traitements (art. 30) :** [record-of-processing.md](record-of-processing.md) liste chaque catégorie de données, finalité, destinataire, durée de conservation et mesure de sécurité, en accord avec le logiciel.
- **AIPD (art. 35) :** obligatoire, car les données concernent des enfants et peuvent inclure des catégories particulières. [dpia.md](dpia.md) évalue 41 risques avec leurs mesures et le risque restant ; l’école ajoute son contexte, l’avis du DPD et une révision annuelle. Une consultation préalable de la CNPD (art. 36) n’est normalement pas nécessaire si les risques restants sont faibles.
- **Violations (art. 33 et 34) :** [breach-procedure.md](breach-procedure.md) fixe la notification à la CNPD sous 72 heures et quand informer les familles. Le journal d’activité, les alertes de connexion et la page Santé aident à comprendre ce qui s’est passé.
- **Délégué à la protection des données (art. 37) :** obligatoire pour les organismes publics ; recommandé pour une école privée, qui traite des données d’enfants et des plans de soutien. Ses coordonnées figurent dans la notice d’information.
- **Calendrier de conservation (art. 5(1)(e)) :** [retention.md](retention.md) indique chaque durée appliquée par le logiciel et celles que l’école fixe.

## Spécificités luxembourgeoises

Six règles luxembourgeoises s’ajoutent au RGPD, et Dyson-Nestbox a une fonction ou un modèle pour chacune.

| Règle | Ce qu’elle demande | Dans Dyson-Nestbox |
| --- | --- | --- |
| Loi du 1er août 2018 (loi CNPD) | La CNPD contrôle ; réclamations et notifications de violation lui sont adressées | Nommée dans la notice d’information, la procédure en cas de violation et la page de confidentialité |
| Lois sur l’enseignement et l’inclusion scolaire | La base juridique de l’enseignement des écoles publiques et des plans de soutien | À indiquer par le DPD dans les modèles |
| Code civil, art. 372-1 | L’accord des deux parents pour les choix qui ne sont pas usuels | Des réponses différentes valent non ; le partage avec d’autres familles et l’album annuel demandent chaque parent |
| ePrivacy (loi du 30 mai 2005) | Consentement pour les cookies et stockages non essentiels | Seulement deux cookies essentiels ; aucun traçage |
| Loi du 28 mai 2019 sur l’accessibilité | Les écoles publiques publient une déclaration d’accessibilité (EN 301 549) avec un contact et la procédure de mise en œuvre | **Administration → Paramètres de l’école → ♿ Déclaration d’accessibilité**, en six langues |
| Loi modifiée du 14 août 2000 relative au commerce électronique (directive 2000/31/CE, art. 5) | Indiquer qui publie et qui héberge le site | **Administration → Paramètres de l’école → ⚖️ Mentions légales** ; une école se nomme toujours |

Les familles au Luxembourg parlent de nombreuses langues : l’interface existe en anglais, français, allemand, luxembourgeois, portugais et italien, et le modèle de notice d’information dans toutes ces langues sauf l’italien.

## Ce que chaque école doit faire

À faire avant que de vrais élèves utilisent Dyson-Nestbox, avec le DPD de l’école, et à revoir chaque année scolaire.

### Documents

- [ ] **Base juridique** choisie et écrite (mission d’intérêt public, ou contrat et intérêt légitime ; base de l’art. 9 pour les plans d’apprentissage).
- [ ] **Notice d’information** complétée à partir de [privacy-notice.fr.md](privacy-notice.fr.md) (chaque crochet), publiée dans les langues des familles et liée dans **Administration → Paramètres de l’école → Lien vers l’avis de confidentialité**.
- [ ] **Registre des traitements** complété et tenu à jour.
- [ ] **AIPD** complétée, avec l’avis et la signature du DPD.
- [ ] **Contrat de sous-traitance** signé avec la personne qui gère le serveur, nommant son hébergeur et son fournisseur d’e-mail.
- [ ] **Calendrier de conservation** adopté, avec les durées choisies dans les Paramètres de l’école.
- [ ] **Procédure en cas de violation** avec les noms et numéros de qui décide et qui notifie la CNPD.
- [ ] **Conditions d’utilisation** et, pour les familles sans l’application, le **formulaire papier** des choix des parents.

### Dans Dyson-Nestbox

- [ ] **Connexion en deux étapes** activée pour chaque administrateur, responsable de la protection de l’enfance et responsable des plans d’apprentissage (**Administration → Paramètres de l’école → 🔐 Connexion en deux étapes** indique qui manque) ; envisager **Tout le personnel**.
- [ ] [Facultatif] Des comptes **administrateur informatique** pour les personnes qui s’occupent de la plateforme (**Administration → Personnel**), pour que les signalements de problèmes et les alertes du serveur n’aillent qu’à elles ; et, si l’école utilise Microsoft 365 ou Google Workspace, **Administration → Paramètres de l’école → 🏫 Connexion du personnel** réglé sur le compte de l’école.
- [ ] **Paramètres de l’école :** nom, *Géré par*, e-mail de contact pour les questions de données, durées de conservation, déconnexion des élèves après inactivité, codes QR des classes limités au réseau de l’école.
- [ ] **Fonctions :** désactiver tout ce que l’école n’utilise pas, surtout ce qui fait appel à des services externes.
- [ ] **Cours en direct** [si utilisés] : notice d’information et registre des traitements mis à jour ; familles informées que la caméra est facultative et que rien n’est enregistré ; personnel invité à s’installer là où rien de privé n’est visible et à suivre la procédure de protection de l’enfance pour tout ce qui est vu ou entendu chez un élève.
- [ ] **Responsable(s) de la protection de l’enfance** désigné(s) ; chaque signalement versé au dossier de protection de l’école avant d’être clos.
- [ ] **Politique de contenu et de protection de l’enfance** ([content-policy.md](content-policy.md#francais)) lue par chaque administrateur et chaque responsable de la protection de l’enfance : que faire face à un contenu illégal – appeler la police, mettre le compte en pause, ne rien supprimer, et ne jamais le copier ni le transférer.
- [ ] **Mentions légales** vérifiées et (écoles publiques) **déclaration d’accessibilité** publiée.
- [ ] **Choix des parents** revus avec le DPD ; **lettre aux parents** envoyée dans les langues des familles.
- [ ] **Personnel informé** de la façon de traiter les données : approuver les travaux avant que les familles les voient, pas de rapports médicaux dans les plans ou formulaires, notes de rendez-vous courtes et factuelles, pas de données personnelles dans les titres de tâches.

### Chaque année

- [ ] Revoir l’AIPD, la notice d’information et la déclaration d’accessibilité.
- [ ] Vérifier le journal d’activité et qui a des droits d’administrateur, de responsable de la protection ou de responsable des plans.
- [ ] Faire la fin d’année : les familles reçoivent leurs Hatch packs, et les données des élèves partants sont supprimées automatiquement.

## Ce que l’hébergeur doit faire

La personne qui gère le serveur est responsable de tout ce qui entoure le logiciel ; [hardening.md](../security/hardening.md) contient la liste complète.

- [ ] **Contrat de sous-traitance** signé avec chaque école avant d’y mettre de vraies données ; sous-traitants ultérieurs listés et acceptés.
- [ ] **Hébergement dans l’UE** avec disques chiffrés pour le dossier de données et les sauvegardes.
- [ ] **Fournisseur d’e-mail européen** avec des conditions de traitement signées ; SPF, DKIM et DMARC sur le domaine d’envoi.
- [ ] **HTTPS uniquement** ; pare-feu ouvert seulement sur 80 et 443 ; SSH par clé uniquement, pas de connexion root.
- [ ] **Fichier de réglages** `/etc/dyson-nestbox.env` lisible seulement par root (`chmod 600`) ; `TRUST_PROXY=true` derrière Caddy ; lignes des mentions légales remplies.
- [ ] **ffmpeg** installé (Administration → État le vérifie), pour que les métadonnées des photos et vidéos soient toujours retirées.
- [ ] **Sauvegardes** copiées hors du serveur, et un **test de restauration** chaque trimestre.
- [ ] **Mises à jour** : versions de Dyson-Nestbox dans la semaine, versions de sécurité sous 48 heures ; le système d’exploitation automatiquement. Les versions sont signées et vérifiées avant installation.
- [ ] **Démo** désactivée sur les serveurs des écoles (`DEMO_ENABLED=false`).
- [ ] **Journaux** gardés 14 jours au plus ; les adresses IP sont déjà raccourcies.
- [ ] **Aider l’école** pour les demandes et les violations, et tout supprimer à la fin du contrat, sauvegardes comprises sous 30 jours.
- [ ] **Conserver ce qui peut servir de preuve** quand l’école ou la police le demande, et ne consulter les fichiers des élèves que sur leur demande écrite ([content-policy.md](content-policy.md#francais), section 6).
- [ ] [Luxembourg] Le **Cybercheck « light »** gratuit et anonyme de la Luxembourg House of Cybersecurity (<https://cybercheck.lu/assessments/light>) fait une fois par an pour votre propre organisation, et sa liste d’actions suivie.

## Documents et où les trouver

Tous les documents se trouvent dans les dossiers `docs/legal/` et `docs/security/` du code source, et chaque serveur les montre sous **Comment fonctionne Dyson-Nestbox** (`/docs/`).

| Document | Fichier | Langues |
| --- | --- | --- |
| Ce document de conformité | [compliance.fr.md](compliance.fr.md) | EN, FR, DE, LB |
| Modèle de notice d’information | [privacy-notice.fr.md](privacy-notice.fr.md) | EN, FR, DE, LB, PT |
| Registre des traitements | [record-of-processing.md](record-of-processing.md) | EN |
| AIPD | [dpia.md](dpia.md) | EN |
| Contrat de sous-traitance | [processor-agreement.md](processor-agreement.md) | EN |
| Calendrier de conservation | [retention.md](retention.md) | EN |
| Procédure en cas de violation | [breach-procedure.md](breach-procedure.md) | EN |
| Politique de contenu et de protection de l’enfance | [content-policy.md](content-policy.md#francais) | EN, FR, DE, LB |
| Choix des parents (formulaire papier) | [image-consent.md](image-consent.md) | EN, FR, DE, LB |
| Conditions d’utilisation ; supprimer vos données ; politique de l’application | [terms.md](terms.md), [delete-your-data.md](delete-your-data.md), [android-app-privacy.md](android-app-privacy.md) | EN, FR, DE, LB |
| Modèle de menaces ; liste de durcissement | [threat-model.md](../security/threat-model.md), [hardening.md](../security/hardening.md) | EN |
| Ce que Dyson-Nestbox enregistre | La page *Ce que Dyson-Nestbox enregistre* sur chaque serveur | Six langues |

Les documents internes (registre, AIPD, contrat de sous-traitance, calendrier de conservation, procédure en cas de violation) restent en anglais pour le DPD et l’hébergeur ; les écoles peuvent les traduire si besoin. Tout ce que lisent les familles et les élèves existe en anglais, français, allemand et luxembourgeois.
