<!-- translated from low-data.md, sha256 8fef895e0fc5 -->
# Peu de données et hors ligne {#low-data-and-offline}

*Nouveau dans la version 1.42.0.* Pour les écoles et les familles dont la connexion est lente, chère ou souvent absente. Dyson-Nestbox peut utiliser moins de données, et certaines choses peuvent être lues, ou faites, sans connexion. Tout ce qui est décrit ici se trouve sous **Paramètres → 📶 Données et hors ligne**.

## Mode économie de données {#low-data-mode}

En mode économie de données :

- **Les images se chargent quand vous les touchez.** À leur place se trouve un bouton, **🖼 Afficher l’image**, avec la taille de l’image.
- **Les vidéos se chargent quand vous appuyez sur lecture.** Rien n’est téléchargé avant.
- **Les photos envoyées sont plus petites :** 1024 pixels pour le plus grand côté au lieu de 1600. La photo d’une page de travail reste facile à lire, et utilise environ la moitié des données.
- **Les pages s’actualisent moins souvent d’elles-mêmes.** Les heures de réunion de la page du calendrier cherchent les changements toutes les 2 minutes et demie au lieu de toutes les 30 secondes.

Chaque personne choisit pour son propre appareil : **Comme l’école l’a réglé**, **Activé** ou **Désactivé**. Un téléphone ou une tablette dont le navigateur a son propre économiseur de données activé reçoit aussi ce mode, sauf si vous choisissez **Désactivé**.

**Pour l’école :** un administrateur règle le choix par défaut pour tous les appareils sous **Administration → Paramètres → École → Mode économie de données sur tous les appareils**. Chacun peut toujours en décider autrement pour son propre appareil.

Les cours en direct et les réunions vidéo ne sont pas modifiés par ce mode : ils demandent une connexion stable.

## Combien de données ont été utilisées {#how-much-data-was-used}

**Paramètres → 📶 Données et hors ligne** indique à peu près combien de données Dyson-Nestbox a utilisées sur cet appareil aujourd’hui, ces 7 derniers jours et ces 30 derniers jours. C’est le navigateur qui compte ; les chiffres restent sur l’appareil et ne sont pas envoyés à l’école. Votre opérateur téléphonique peut en compter un peu plus.

## Lire sans connexion : parents et personnel {#reading-without-a-connection-parents-and-staff}

Activez **Garder sur cet appareil les pages que j’ouvre**. À partir de ce moment, les pages que vous ouvrez sont gardées sur l’appareil, et vous pouvez les relire sans connexion. Une barre en haut indique quand la copie a été gardée.

- **Ce qui est gardé :** les nouvelles, le calendrier et les heures de réunion, votre classe ou le nid de votre enfant, et ce qu’il y a à travailler.
- **Ce qui n’est jamais gardé :** les messages, les formulaires, les plans d’apprentissage, les informations de santé, le carnet de notes, les bulletins, les évaluations des risques, et tout ce qui se trouve dans les pages d’administration.
- **Pendant combien de temps :** les parents peuvent lire une page pendant 7 jours après sa dernière ouverture, le personnel pendant 12 heures. Les administrateurs ne peuvent pas activer cette fonction.
- **Les images, les vidéos et les enregistrements ne sont pas gardés.** Hors ligne, vous voyez le texte.
- **La déconnexion supprime tout.** De même si une autre personne se connecte, ou si vous désactivez le choix.
- N’activez ceci que sur un appareil qui est le vôtre. Sur une tablette de classe où les enfants se connectent avec le code de la classe, cette fonction ne peut pas être activée.

Hors ligne, vous pouvez lire. Pour écrire un message ou répondre à un formulaire, il faut une connexion.

## Des livres sur l’appareil {#books-on-the-device}

Sous un livre de la bibliothèque se trouve **📥 Garder ce livre sur cet appareil**. Le texte et les images du livre sont alors gardés pendant 30 jours, et le livre s’ouvre sans connexion : depuis **Mes livres**, ou depuis **📥 Livres sur cet appareil** sur la page de connexion.

- Seuls les livres issus de collections publiques peuvent être gardés (la liste de départ et les livres importés du Projet Gutenberg). Un livre écrit par l’école ne le peut pas : il peut montrer les enfants d’une classe, et un livre gardé peut être lu sans se connecter.
- Un appareil garde jusqu’à 12 livres. **🗑 Retirer** enlève un livre de l’appareil.
- Quand un livre est lu depuis l’appareil, la page atteinte n’est pas enregistrée, et toucher un mot le lit seulement à voix haute.

## Travaux et résultats sans connexion {#work-and-results-without-a-connection}

- **Un travail** (une photo, un dessin, un enregistrement, un texte) fait sans connexion attend sur l’appareil et est envoyé quand la connexion revient. C’est le cas depuis la version 1.4.0.
- **Nouveau dans la version 1.42.0 :** les résultats des exercices de **tables de multiplication**, d’**orthographe** et de **sons et lettres** attendent de la même façon. Si la connexion tombe au milieu d’un jeu, le résultat est enregistré sur l’appareil et envoyé plus tard. Pour un test d’orthographe, l’école corrige les réponses quand elles arrivent.
- La barre **📤 Travaux en attente d’envoi** compte les deux. Le travail de chaque personne n’est envoyé que lorsque cette personne est de nouveau connectée sur cet appareil. Après 14 jours, un travail jamais envoyé est abandonné.

## Pour l’école : désactiver {#for-the-school-switching-it-off}

**Administration → Fonctions → 📴 Lire sans connexion** désactive la conservation des pages et des livres pour toute l’école. Rien ne change sur le serveur. Le mode économie de données et l’envoi différé des travaux restent.

**🗑 Supprimer tout ce qui est gardé sur cet appareil**, dans les Paramètres, supprime les pages et les livres d’un appareil. Les travaux en attente d’envoi restent.

## À savoir {#what-to-know}

- Les pages et les livres gardés sont stockés par le navigateur sur l’appareil, sans autre chiffrement que celui de l’appareil lui-même. Un téléphone perdu et déverrouillé les montre, comme il montrerait les pages d’une personne connectée.
- L’application elle-même (ses pages, ses images et ses traductions) a toujours été gardée sur l’appareil pour s’ouvrir sans connexion. Cette version corrige trois fichiers qui manquaient à cette liste.
