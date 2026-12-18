<p align="center"><img src="web/icons/logo.svg" width="120" alt="Logo de Dyson-Nestbox : une poule sur son nid"></p>

<h1 align="center">Dyson-Nestbox</h1>

<p align="center"><b>Un nid sûr et privé pour les apprentissages des élèves.</b><br>
Tâches, portfolios d’élèves, quiz, vidéos sûres et communication avec les parents — auto-hébergé, gratuit et libre.</p>

<p align="center">
<a href="README.md">English</a> · <a href="README.fr.md">Français</a> · <a href="README.de.md">Deutsch</a> · <a href="README.lb.md">Lëtzebuergesch</a>
</p>

<p align="center"><a href="https://scorecard.dev/viewer/?uri=github.com/ndovu09/dyson-nestbox"><img src="https://api.scorecard.dev/projects/github.com/ndovu09/dyson-nestbox/badge" alt="OpenSSF Scorecard (évaluation de sécurité)"></a> <a href="https://www.bestpractices.dev/projects/18089"><img src="https://www.bestpractices.dev/projects/18089/badge" alt="OpenSSF Best Practices (bonnes pratiques)"></a> <a href="https://www.bestpractices.dev/projects/18089/baseline-1"><img src="https://www.bestpractices.dev/projects/18089/baseline" alt="OpenSSF Baseline (socle de sécurité)"></a> <a href="https://api.reuse.software/info/github.com/ndovu09/dyson-nestbox"><img src="https://api.reuse.software/badge/github.com/ndovu09/dyson-nestbox" alt="Conforme REUSE (droits d’auteur et licence de chaque fichier)"></a> <a href="docs/standard-for-public-code.md"><img src="docs/badges/standard-for-public-code-commitment.svg" alt="Standard for Public Code : engagement (notre propre évaluation)"></a> <a href="https://roost.dyson-nestbox.fr/r/codeberg.org/ndovu09/dyson-nestbox"><img src="https://roost.dyson-nestbox.fr/badge/codeberg.org/ndovu09/dyson-nestbox.svg?lang=fr" alt="Badge Dyson-Roost (l’outil de vérification du projet lui-même ; ouvrez-le pour vérifier le résultat)"></a></p>

---

Dyson-Nestbox est une alternative gratuite aux applications commerciales de portfolio de classe, conçue pour les écoles fondamentales au Luxembourg et dans le reste de l’UE. Une école peut l’installer sur son propre serveur, un Raspberry Pi ou un petit serveur virtuel (VPS) hébergé dans l’UE. Les données des élèves restent à l’école.

- **Aucune bibliothèque externe.** Tout est écrit en Node.js (24 ; 22.13 et plus fonctionne aussi) et en JavaScript pour navigateur : rien à `npm install`, aucune chaîne d’approvisionnement à auditer.
- **Aucun suivi.** Pas de publicité, de statistiques, de polices, scripts ou CDN de tiers. Seulement le cookie qui vous garde connecté (et un pour la démo, si vous l’essayez).
- **Minimisation des données.** Pas de date de naissance, d’adresse, de numéro de téléphone, de genre, de nationalité ni de photo de profil. Chaque donnée a une date de suppression.
- **Six langues.** English, Français, Deutsch et Lëtzebuergesch partout – tâches, applications d’entraînement, programme et guides. Português et Italiano aussi pour l’interface, les e-mails, les guides des parents, la lettre aux parents et le Hatch pack.
- **Licence :** [EUPL-1.2](LICENSE), la licence publique de l’Union européenne.

## Fonctionnalités

| Pour | |
|---|---|
| **Les élèves** | Connexion en scannant le code QR de la classe, puis en touchant leur prénom et trois images (ou un code à 4 chiffres). Ajout de travaux : photo, dessin, enregistrement vocal, vidéo, texte ou fichier. Tâches avec consignes orales et « Lis-le-moi ». Quiz. Vidéos choisies par l’enseignant qui s’arrêtent à la fin — sans suggestions ni lecture automatique. Le travail fait hors ligne est envoyé au retour de la connexion. **Orthographe** de la semaine, **tables de multiplication**, dactylographie, jeux en **luxembourgeois** (*Moien, Hong!*) et en **français** (*Bonjour, Pip !*), graphiques et bases de données (*Dyson-Mills Data*), **mathématiques à manipuler** (*Number Nest*) et **vocabulaire**, avec la progression enregistrée dans leur compte. |
| **Les enseignants** | Tâches avec consignes dans jusqu’à quatre langues, note vocale, image et lien autorisé. Approbation des travaux avant que les familles les voient, retours écrits, vocaux ou autocollants, renvoi pour amélioration. Quiz (une ou plusieurs bonnes réponses, vrai/faux, réponse écrite, remise en ordre, paires, réponse orale) corrigés sur le serveur. **Plan d’études 2026**, carnet de notes, notes de bulletin et export **iSAMS**. Page d’accueil avec ce qui demande votre attention, banque de commentaires, fiches de travail, **vie de la classe** et **mur de la classe**, **journal imprimable**, **boîte à outils** pour le tableau. Impression des affiches QR et des cartes de connexion. Messages aux parents (y compris **urgents**), nouvelles de la classe, **calendrier** avec réponses et bénévoles, **rendez-vous avec les parents** sur place ou en **appel vidéo** jusqu’à 4 personnes (les deux parents et des collègues invités), avec **notes privées** et **compte rendu** pour la famille – jamais d’enregistrement. |
| **Les parents** | Voient uniquement les travaux approuvés de leur propre enfant. Ajoutent des apprentissages faits à la maison. Écrivent aux enseignants de leur enfant. Reçoivent des e-mails dans leur langue — immédiatement, une fois par jour ou par semaine — qui ne contiennent jamais de travaux, seulement un lien. Téléchargent le **Hatch pack** de fin d’année. Réservent les **rendez-vous et soirées des parents** (tous les enseignants en une fois, jamais deux à la même heure, sur place ou en vidéo, liste d’attente, e-mail de confirmation avec fichier de calendrier) et lisent le compte rendu de l’enseignant. Envoient des cœurs et des commentaires, reçoivent des **notifications** sur le téléphone ou dans le navigateur. |
| **L’administration** | Ajout du personnel (titulaire, enseignant spécialisé, personnel d’encadrement, administrateur) avec accès à certaines classes ou à toutes, des élèves et des parents. Import CSV, **iSAMS** ou **OneRoster**. Date de fin d’année, délai de téléchargement, heures calmes, règles d’approbation, durées de conservation. Journal d’activité, journal des suppressions, signalements pour le responsable de la protection de l’enfance, export pour les demandes d’accès, **choix des parents** (en ligne ou sur papier), **soirée des parents** pour toute l’école, page **État**, fichiers chiffrés et sauvegardes chiffrées chaque nuit avec **test de restauration**, **vérification d’accessibilité**. Connexion en deux étapes obligatoire pour les administrateurs. |
| **La bibliothèque de l’école** | Les bibliothécaires prêtent et reprennent les livres imprimés à un comptoir, avec un lecteur de codes-barres USB ou la caméra. L’ISBN scanné remplit le titre, l’auteur et la couverture ; un livre absent des catalogues se saisit à la main. Cartes de bibliothèque et étiquettes à imprimer. Les élèves voient leurs livres et écrivent des avis, que la bibliothécaire approuve d’abord ; les parents voient les livres que chaque enfant a à la maison et a déjà lus. Import et export de toute la bibliothèque en CSV, Excel, MARC 21 ou MARCXML (par exemple depuis Reading Cloud). |

Également : **PWA** installable (Chromebook, iPad, Android, ordinateur), connexion du personnel avec Google Workspace ou Microsoft 365 (limitée au domaine de l’école), liens de connexion par e-mail, options d’accessibilité et une page publique **« Ce que Dyson-Nestbox enregistre »** générée à partir du code.

**Application Android :** familles et personnel peuvent installer l’application officielle depuis la page **📱 Application Android** de chaque installation – avec mises à jour automatiques via [Obtainium](https://github.com/ImranR98/Obtainium) ou en APK depuis les [versions Codeberg](https://codeberg.org/ndovu09/dyson-nestbox/releases?q=Android+app). Sans services Google.

**iPhone et iPad :** ajoutez Dyson-Nestbox à l’écran d’accueil depuis Safari et activez les notifications. Une application iOS native (six langues) se trouve dans `ios/` et se compile sur GitHub, sans Mac. L’application Android 1.3.0 et l’application iPhone permettent de **prendre des photos et des enregistrements sans connexion** ; ils sont envoyés à l’école dès le retour en ligne.

## Démo

Chaque installation contient une démo (sauf si `DEMO_ENABLED=false`). Sur la page de connexion, choisissez **Enseignant**, **Parent**, **Élève** ou **Administration**. Chaque visiteur reçoit sa propre école de démonstration en mémoire : rien n’est écrit sur le disque, et tout disparaît après 30 minutes d’inactivité. Les images de l’élève de démo sont 🐔 🐮 🐶.

## Installation rapide (Docker, HTTPS automatique)

```bash
git clone https://codeberg.org/ndovu09/dyson-nestbox.git
cd dyson-nestbox
cp .env.example .env        # renseignez BASE_URL et NESTBOX_DOMAIN
docker compose up -d
docker compose logs nestbox # affiche le code d’installation unique
```

Ouvrez `https://votre-domaine/#/setup`, saisissez le code et créez l’école et le premier compte administrateur. **Nouveau serveur ?** Suivez le [guide d’installation complet](docs/install/complete-guide.md) (en anglais) : d’un serveur vide à une école prête, étape par étape. Les autres guides détaillés (systemd, Raspberry Pi, Synology, YunoHost, VPS au Luxembourg et en France, réseau d’école sans domaine public, sauvegardes) se trouvent dans [docs/install](docs/install/) (en anglais). Pour tout retirer, après avoir remis aux familles le travail de leurs enfants : [désinstallation](docs/install/uninstall.md) (en anglais).

## Premières étapes

1. **Activez la connexion en deux étapes** pour le compte administrateur (Paramètres).
2. **Paramètres de l’école :** dernier jour de l’année scolaire, langue par défaut, lien vers l’avis de confidentialité, e-mail de contact.
3. **Ajoutez les personnes :** CSV, iSAMS/OneRoster, ou une par une.
4. **Les enseignants** impriment le code QR de la classe et les cartes de connexion, et envoient les cartes à la maison sous enveloppe fermée.
5. Adaptez les [modèles juridiques](docs/legal/) et publiez votre [avis de confidentialité](docs/legal/privacy-notice.fr.md).

## Cycle de vie des données

À la fin de l’année (ou au départ d’un élève), tout le contenu de son nid est rassemblé dans un **Hatch pack** : un fichier ZIP qui s’ouvre hors ligne dans n’importe quel navigateur, en six langues. Chaque parent reçoit un lien privé par e-mail (30 jours par défaut, nombre de téléchargements limité, rappels 7 jours et 1 jour avant). À l’expiration du lien, le compte de l’élève, ses travaux, fichiers, résultats et le pack sont supprimés automatiquement.

## État et limites connues

La version actuelle (voir le [journal des modifications](CHANGELOG.md)) est testée par une suite automatique de tests de bout en bout (`npm test`, à chaque modification) et en navigateur. Elle tourne sur un serveur de test, mais n’a pas encore été utilisée avec de vrais élèves.

- Les **traductions** doivent être relues par des locuteurs natifs, surtout le luxembourgeois (y compris les nombres en lettres de Number Nest), mais aussi le français, l’allemand, le portugais et l’italien.
- L’**application Android 1.3.0** et l’**application iPhone** n’ont pas encore été compilées : les premières compilations peuvent demander de petites corrections.
- Les **appels vidéo** demandent votre propre serveur STUN/TURN (`deploy/setup-turn.sh`) et n’ont été testés que sur un seul réseau ; 4 personnes au maximum.
- **iSAMS, OneRoster, Google et Microsoft** sont testés avec des données d’exemple, pas encore avec des systèmes réels.
- Pas encore d’audit de sécurité indépendant ni de test par des utilisateurs de lecteurs d’écran.

## Contribuer

Idées, traductions, rapports de bugs et code sont les bienvenus : voir [CONTRIBUTING.md](CONTRIBUTING.md). Questions, idées et bugs : les [tickets sur Codeberg](https://codeberg.org/ndovu09/dyson-nestbox/issues) ; les changements proposés ou acceptés : les [demandes de fusion](https://codeberg.org/ndovu09/dyson-nestbox/pulls). **Ne mettez jamais de données d’élèves dans un ticket ou une capture d’écran** — utilisez la démo. Vulnérabilités : voir [SECURITY.md](SECURITY.md).

## Licence

Copyright © 2026 les contributeurs de Dyson-Nestbox. Sous licence [EUPL-1.2](LICENSE).
