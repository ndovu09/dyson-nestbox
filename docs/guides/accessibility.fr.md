<!-- translated from accessibility.md, sha256 bd81bde498b5 -->
# Réglages de lecture et d’affichage

Chaque compte peut choisir comment Dyson-Nestbox s’affiche et se lit. Les réglages sont enregistrés avec le compte, pas sur l’appareil : un élève retrouve les mêmes réglages sur n’importe quelle tablette partagée dès qu’il se connecte.

## Mode sombre et descriptions (1.12.0)

- **Couleurs :** *Paramètres → Accessibilité → Couleurs* – clair, sombre, ou comme votre appareil. (Personnel et parents ; les élèves gardent l’apparence lumineuse.)
- **♿ Décrire pour les lecteurs d’écran :** les enseignants (et l’élève qui l’a créé) peuvent ajouter ce que montre une image et les paroles d’un enregistrement. Les lecteurs d’écran lisent la description au lieu de « image ».
- **♿ Vérification d’accessibilité :** les administrateurs la trouvent sous *Administration → État*. Elle vérifie automatiquement les pages principales ; une personne vérifie encore l’usage au clavier et avec un lecteur d’écran ([liste de contrôle](../review/accessibility.md)).

Ces idées viennent de Trellis, d’Aleksandar Gjorgjiev ([remerciements](../credits.md)).

## Les réglages

| Réglage | Ce qu’il fait |
|---|---|
| **Lettres : plus facile à lire** | Une police claire avec plus d’espace entre les lettres et les mots, des lignes plus hautes et pas d’italique. Aide beaucoup de lecteurs, dont les élèves dyslexiques. |
| **Lettres : police pour la dyslexie** (1.10.0) | Le même espacement avec **OpenDyslexic**, une police dont le bas des lettres est plus épais, que certains lecteurs dyslexiques trouvent plus facile. La police vient du serveur de l’école. (Si l’administrateur du serveur n’a pas encore ajouté OpenDyslexic – `scripts/get-fonts.sh` –, une police arrondie semblable, Comic Relief, est utilisée.) Essayez les deux : ce qui aide varie d’un lecteur à l’autre. |
| **Taille du texte : grand / très grand** | Agrandit tout le texte. |
| **Contraste plus élevé** | Texte et bordures plus foncés. |
| **Moins de mouvement** | Désactive les animations (suit aussi le réglage « réduire les animations » de l’appareil). |
| **Lire automatiquement les consignes à voix haute** (élèves) | Quand un élève ouvre une tâche, les consignes sont lues à voix haute tout de suite, chaque mot étant surligné. |

## Qui les modifie

- **Personnel et parents** : *Paramètres → Accessibilité : lire et voir*.
- **Élèves** : leur enseignant les règle sur la page de l’élève (classe → Élèves → l’élève → *Réglages de lecture et d’affichage*). Les jeunes élèves n’ont pas besoin de trouver une page de réglages.

## Lis-le-moi

Les consignes des tâches et les questions des quiz ont un bouton 🔊 qui lit le texte à voix haute et surligne chaque mot au moment où il est prononcé, pour que les élèves puissent suivre.

- Il utilise les voix intégrées à la tablette ou à l’ordinateur. Le texte n’est envoyé nulle part.
- Beaucoup d’appareils n’ont **pas de voix luxembourgeoise**. Le bouton le signale alors. Pour le luxembourgeois (et pour les plus jeunes élèves dans toutes les langues), les **consignes enregistrées** par l’enseignant sont la meilleure solution : enregistrez-les en créant la tâche. Elles sont toujours montrées en premier.
- Pour ajouter des voix : sur iPad, *Réglages → Accessibilité → Contenu énoncé → Voix* ; sur Chromebook et Windows, dans les réglages de langue du système.

## Pauses d’écran

Si l’école active le *rappel de pause d’écran*, les élèves voient, après le nombre de minutes choisi, un message calme en plein écran qui leur propose de se lever, de s’étirer et de regarder par la fenêtre. Il dure une minute. Rien n’est enregistré.

## Ce que nous avons choisi de ne pas inclure

La **dictée vocale** (transcription de la parole en texte) n’est pas intégrée : les navigateurs envoient l’enregistrement à Google ou à Apple pour le transformer en texte, ce qui n’est pas acceptable pour des voix d’enfants. Les élèves peuvent à la place enregistrer leur voix, qui reste sur le serveur de l’école.

## Styles (1.28.0)

Si votre école en propose, **Paramètres → Style** change l’apparence : par exemple **Net** (contraste élevé, bordures épaisses et la police Atkinson Hyperlegible, conçue pour les lecteurs malvoyants) ou **Nuit** (toujours sombre). Les réglages de lecture ci-dessus fonctionnent avec tous les styles. Voir [styles](styles.fr.md).
