<!-- translated from qr.md, sha256 53158c3c2da6 -->
# Codes QR {#qr-codes}

*Nouveau dans la version 1.41.0.* Le personnel crée des codes QR pour des liens, le Wi-Fi, des contacts et des e-mails, plusieurs à la fois depuis une liste, et les imprime sur des feuilles d’étiquettes ou une imprimante d’étiquettes. Ouvrez **🔳 Codes QR** dans le menu, ou depuis la **Boîte à outils de la classe**.

Chaque code est créé sur votre appareil. Ce que vous saisissez n’est envoyé nulle part, et aucun service extérieur n’est utilisé.

## Un seul code {#one-code}

Choisissez ce que contient le code :

- **Lien / Texte :** une adresse web, une phrase ou un nom de salle. Si une adresse n’a pas de `https://`, la page propose de l’ajouter : sans cela, beaucoup de téléphones affichent le texte au lieu d’ouvrir la page.
- **Wi-Fi :** le nom du réseau, le type de chiffrement et le mot de passe. Toute personne qui scanne le code rejoint le réseau : utilisez-le pour un réseau invité.
- **Contact :** un nom, une organisation, un téléphone, un e-mail et un site web, enregistrés comme fiche de contact.
- **E-mail :** ouvre un nouveau message avec l’adresse, l’objet et le texte déjà remplis.

La page affiche le code et son taux de remplissage. Ensuite :

- **Télécharger SVG (vectoriel)** pour imprimer à n’importe quelle taille, ou **Télécharger PNG**.
- **Couleurs, logo et correction d’erreurs :** gardez un code foncé sur un fond clair. La page prévient quand les couleurs sont trop pâles ou inversées. Un logo au centre règle la correction d’erreurs sur H.
- Quand le navigateur sait lire les codes, la page relit le code terminé et le signale.

## Plusieurs codes depuis une liste {#many-codes-from-a-list}

Ouvrez **Plusieurs codes** et écrivez une ligne par code :

```
Salle 12 ; https://example.org/salle-12
Bibliothèque ; https://example.org/bibliotheque
```

- La partie avant `;` est le **libellé** imprimé à côté du code. La partie après est ce que le code **contient**.
- Une ligne sans `;` n’est qu’un libellé. Le code contient alors le modèle du champ en dessous, où `{label}` représente la ligne et `{n}` son numéro. Exemple : `https://example.org/salles/{n}`.
- **Remplir la liste depuis une classe** donne une ligne par élève, avec prénom et initiale. **Remplir la liste depuis Salles** donne une ligne par salle.
- Jusqu’à 500 codes à la fois.

Tout le monde peut scanner un code imprimé. N’y mettez rien de privé : pas de mot de passe, pas de remarque sur un enfant.

## Feuilles d’étiquettes (A4) {#sticker-sheets-a4}

Choisissez la feuille selon la taille d’une étiquette : 65, 24, 21, 14 ou 8 par feuille, du papier ordinaire à découper, ou **Ma propre feuille…** avec vos propres mesures en millimètres.

1. Appuyez sur **Imprimer une page d’essai (contours seuls)** et imprimez-la sur du papier ordinaire.
2. Dans la fenêtre d’impression, choisissez **A4**, échelle **100 %** (« taille réelle ») et **sans marges**.
3. Tenez la page d’essai contre une feuille d’étiquettes à la lumière. Si les contours sont décalés, utilisez **Déplacer vers la droite** et **Déplacer vers le bas**, en millimètres, et réessayez.
4. Mettez une feuille d’étiquettes dans l’imprimante et appuyez sur **Imprimer la feuille**.

**Commencer à l’étiquette numéro** continue une feuille déjà entamée. Pour un seul code, **Nombre d’étiquettes de ce code** remplit la feuille de copies.

Les feuilles diffèrent un peu d’un fabricant à l’autre : faites toujours un essai d’abord.

## Imprimantes d’étiquettes thermiques {#thermal-label-printers}

Sous **Imprimante d’étiquettes thermique**, choisissez la résolution de l’imprimante (203 ou 300 dpi) et la largeur imprimable en millimètres. Le fichier est en noir et blanc pur, et chaque carré du code fait un nombre entier de points de l’imprimante. Si le code serait trop dense pour être lu à cette largeur, la page le dit et ne donne pas de fichier : utilisez une étiquette plus large ou moins de contenu.

## Conseils {#tips}

- Testez un code avec un téléphone avant d’en imprimer beaucoup.
- Un contenu plus court donne un code aux carrés plus grands, lisible de plus loin.
- Laissez la marge blanche autour du code : les lecteurs en ont besoin.

## Pour les admins {#for-admins}

**Administration → Fonctions → Codes QR** désactive l’outil. Rien n’est enregistré, il n’y a donc rien à supprimer. Les codes de classe, les lettres et les étiquettes des évaluations des risques gardent leurs codes QR dans tous les cas.
