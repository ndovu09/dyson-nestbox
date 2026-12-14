<!-- translated from home-learning.md, sha256 667db2c28e18 -->
# Apprendre à la maison : cours en direct (1.29.0)

Un jour de neige, pendant un confinement, ou chaque fois que la classe ne peut pas venir à l’école, vous pouvez faire cours en ligne depuis Dyson-Nestbox. Il n’y a rien à installer et aucun service extérieur : tout fonctionne dans le navigateur. Les familles sont déjà inscrites, et les élèves se connectent comme pour le travail à la maison.

**En bref :** vous voyez chaque élève. Les élèves ne voient que la personne qui présente : vous, ou un élève que vous choisissez. Vous décidez qui parle, qui présente et qui peut entrer. Rien n’est enregistré.

## Avant le premier cours

- **Administrateur :** les cours en direct utilisent le même serveur TURN que les visioconférences (`deploy/setup-turn.sh`). Depuis la 1.34.1, ils ont besoin de son relais TURN, et non de STUN seul : les élèves passent alors par le relais, et l’adresse internet de leur domicile n’atteint jamais le navigateur de l’enseignant. Sans lui, la page de la classe l’indique. La fonction peut être désactivée sous **Administration → Fonctions → Cours en direct**.
- **Administrateur :** ajoutez les cours en direct à la notice d’information sur la vie privée et au registre des traitements de l’école (les modèles dans `docs/legal` les contiennent déjà), et expliquez aux familles comment l’école les utilise.
- **Les élèves ont besoin de leur carte de connexion pour la maison.** Vérifiez que les familles l’ont, ou imprimez de nouvelles cartes (**Code QR de la classe et cartes de connexion**).
- **Il vous faut un ordinateur avec une caméra et une bonne connexion.** Votre ordinateur envoie le cours à chaque élève : une connexion filaire ou la fibre est l’idéal. Fermez les autres programmes. Environ 10 Mbit/s en envoi suffisent pour une classe de 25 ; la page du cours montre combien vous envoyez.
- Essayez une fois avec un collègue : il rejoint le cours comme aide depuis **Cours en direct → Rejoindre comme aide**.

## Commencer un cours

1. Ouvrez la classe et choisissez **📡 Cours en direct**.
2. Donnez un titre au cours. Choisissez **Commencer maintenant**, ou une heure et **Prévoir pour plus tard**. Laissez **Prévenir les familles** coché pour que les parents puissent préparer leur enfant. Un cours prévu apparaît le jour même sur les pages des élèves et des parents.
3. Choisissez **Commencer avec la caméra** (ou **avec le son seulement**). Vous êtes en direct. Les élèves apparaissent dans la grille à mesure qu’ils arrivent.

Un cours prévu peut commencer 10 minutes avant l’heure. Un seul cours à la fois peut avoir lieu par classe. Un cours que vous oubliez de terminer se termine tout seul une heure après la durée prévue, dès qu’il n’y a plus personne.

## Pendant le cours

| Vous voulez… | Faites ceci |
|---|---|
| Montrer des diapositives, un document ou un site | **🖥 Partager mon écran** (choisissez une fenêtre ou un onglet). **Arrêter le partage** remet votre caméra. |
| Laisser un élève répondre | Cliquez sur sa vignette → **🎤 Le laisser parler**. Tout le monde l’entend. **Ne plus le laisser parler** coupe à nouveau son micro. |
| Laisser un élève montrer son travail | Cliquez sur sa vignette → **📺 Le laisser présenter**. Tout le monde voit sa caméra et l’entend. **🧑‍🏫 Je présente** reprend la main. |
| Faire taire la classe | **🔇 Couper le micro de tous** |
| Voir qui veut parler | Les vignettes avec une main levée ont un bord jaune et ✋. **Baisser toutes les mains** les efface. |
| Demander à un élève d’allumer sa caméra | Cliquez sur sa vignette → **Lui demander d’allumer sa caméra**. Vous ne pouvez pas l’allumer à sa place. |
| Éteindre une caméra qui montre ce qu’elle ne devrait pas | Cliquez sur sa vignette → **Éteindre sa caméra** |
| Empêcher les retardataires d’entrer | **🔓 Fermer aux nouveaux élèves**. Les élèves déjà présents peuvent revenir après une coupure. |
| Faire sortir un élève | Cliquez sur sa vignette → **Le retirer du cours**. Il ne peut pas revenir, sauf si vous choisissez **Laisser revenir**. |
| Voir qui manque | **Pas encore là** sous la grille liste les élèves qui ne sont pas venus. |
| Finir | **⏹ Terminer le cours** : le cours s’arrête pour tout le monde en même temps. |

Un autre enseignant de la classe peut **Reprendre le cours** depuis la page de la classe, par exemple si votre connexion lâche. Les élèves se reconnectent alors à lui tout seuls.

## Ce que voient les élèves

- Une vignette rouge **Cours en direct maintenant – rejoins-le !** sur leur page d’accueil. Avant d’entrer, ils choisissent **avec ma caméra** ou **sans ma caméra**, à chaque fois, et voient trois règles. Leur caméra n’est visible que pour vous. Les camarades ne voient que la personne qui présente. Leur micro est coupé jusqu’à ce que vous les laissiez parler. Rien n’est enregistré.
- La personne qui présente, en grand, avec leur propre caméra en petit dans le coin.
- **Lever la main**, **🎤 micro** (seulement quand vous les avez laissés parler), **📷 caméra allumée/éteinte** et **Quitter**.

Les élèves ne voient jamais l’intérieur de la maison des autres élèves, n’entendent jamais un élève que vous n’avez pas laissé parler et ne peuvent pas se parler en privé. Tout ce qu’ils voient et entendent est envoyé par votre ordinateur.

## Après le cours

**📋 Qui a participé** sur la carte du cours est le registre de présence : qui est venu, et quand il a été vu pour la première et la dernière fois. Il est conservé 90 jours, puis supprimé avec le cours.

## Vie privée et sécurité

- **Rien n’est enregistré**, nulle part. L’image et le son passent directement entre votre ordinateur et l’appareil de chaque élève, chiffrés (WebRTC). Le serveur de l’école ne transmet que les courts messages de connexion et ne voit ni ne stocke jamais l’image ou le son. Avec `MEETING_RELAY_ONLY=families`, les connexions des élèves passent par le serveur TURN de l’école : l’adresse IP de leur domicile n’est pas non plus montrée à votre ordinateur.
- **Caméra facultative :** un élève (ou sa famille) choisit à chaque fois. N’insistez pas ; demandez avec le bouton, ou parlez-en avec la famille.
- **Conservé :** le cours (titre, classe, horaires, qui l’a animé) et le registre de présence, pendant 90 jours. Le retrait d’un élève est inscrit dans le journal d’activité.
- **Votre propre arrière-plan :** installez-vous là où rien de privé ne se voit, et fermez les autres onglets avant de partager votre écran.
- **Protection de l’enfance :** si vous voyez ou entendez quelque chose d’inquiétant chez un élève, suivez la procédure de protection de l’enfance de l’école comme en classe (**Protéger les enfants** dans le guide des enseignants).

## Pour les administrateurs : surveiller le serveur

Les cours en direct et les soirées des parents sont les moments où le plus de monde utilise Dyson-Nestbox en même temps. **Administration → État du serveur** montre le processeur, la mémoire, l’espace disque, le trafic réseau, le délai de réponse et le nombre de personnes connectées, en cours en direct et en visioconférence. Vous pouvez voir la dernière heure ou les dernières 24 heures, et la page se met à jour toutes les 15 secondes. Les administrateurs reçoivent un e-mail quand le disque est presque plein ou quand le serveur reste surchargé pendant 10 minutes. La page explique quoi faire dans chaque cas.

Le serveur travaille peu pendant un cours en direct : la vidéo ne passe pas par lui. L’exception, c’est quand votre serveur TURN tourne sur la même machine et relaie la vidéo. Les chiffres du réseau le montrent alors, et les conseils de la page s’appliquent.

## Si quelque chose ne va pas

| Si… | Essayez ceci |
|---|---|
| Un élève reste sur « Connexion… » | Son réseau bloque les connexions directes. Vérifiez que le serveur TURN est configuré et que ses ports sont ouverts (UDP et TCP 3478, TLS 5349). Demandez-lui d’essayer un autre réseau (le partage de connexion d’un téléphone) pour confirmer. |
| L’image des élèves saccade | Trop d’élèves pour votre débit d’envoi. Demandez aux élèves d’éteindre leur caméra, arrêtez de partager un écran animé, ou utilisez une connexion filaire. |
| Personne n’entend un élève que vous avez laissé parler | Son bouton 🎤 doit être activé. Son navigateur doit autoriser le micro. |
| Vous avez perdu votre connexion | Rouvrez le cours (**Aller au cours**) : tout le monde se reconnecte. Ou un collègue le reprend. |
| La page de la classe n’a pas de bouton Cours en direct | L’administrateur a désactivé la fonction, ou il n’y a pas encore de serveur relais TURN (STUN seul ne suffit plus depuis la 1.34.1). |

Développeurs : voir [Debugging](../developers/debugging.md), section 6 (en anglais).
