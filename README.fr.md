<p align="center"><img src="web/icons/logo.svg" width="120" alt="Logo de Dyson Nestbox : une poule sur son nid"></p>

<h1 align="center">Dyson Nestbox</h1>

<p align="center"><b>Un nid sûr et privé pour les apprentissages des élèves.</b><br>
Tâches, portfolios d’élèves, quiz, vidéos sûres et communication avec les parents — auto-hébergé, gratuit et libre.</p>

<p align="center">
<a href="README.md">English</a> · <a href="README.fr.md">Français</a> · <a href="README.de.md">Deutsch</a> · <a href="README.lb.md">Lëtzebuergesch</a>
</p>

---

Dyson Nestbox est une alternative gratuite aux applications commerciales de portfolio de classe, conçue pour les écoles fondamentales au Luxembourg et dans le reste de l’UE. Une école peut l’installer sur son propre serveur, un Raspberry Pi ou un petit serveur virtuel (VPS) hébergé dans l’UE. Les données des élèves restent à l’école.

- **Aucune bibliothèque externe.** Tout est écrit en Node.js 22 et en JavaScript pour navigateur : rien à `npm install`, aucune chaîne d’approvisionnement à auditer.
- **Aucun suivi.** Pas de publicité, de statistiques, de polices, scripts ou CDN de tiers. Un seul cookie, pour rester connecté.
- **Minimisation des données.** Pas de date de naissance, d’adresse, de numéro de téléphone, de genre, de nationalité ni de photo de profil. Chaque donnée a une date de suppression.
- **Quatre langues** partout : English, Français, Deutsch, Lëtzebuergesch — y compris les e-mails et le téléchargement de fin d’année.
- **Licence :** [EUPL-1.2](LICENSE), la licence publique de l’Union européenne.

## Fonctionnalités

| Pour | |
|---|---|
| **Les élèves** | Connexion en scannant le code QR de la classe, puis en touchant leur prénom et trois images (ou un code à 4 chiffres). Ajout de travaux : photo, dessin, enregistrement vocal, vidéo, texte ou fichier. Tâches avec consignes orales et « Lis-le-moi ». Quiz. Vidéos choisies par l’enseignant qui s’arrêtent à la fin — sans suggestions ni lecture automatique. Le travail fait hors ligne est envoyé au retour de la connexion. |
| **Les enseignants** | Tâches avec consignes dans jusqu’à quatre langues, note vocale, image et lien autorisé. Approbation des travaux avant que les familles les voient, retours écrits, vocaux ou autocollants, renvoi pour amélioration. Quiz (une ou plusieurs bonnes réponses, vrai/faux, réponse écrite, remise en ordre, paires, réponse orale) corrigés sur le serveur. Impression des affiches QR et des cartes de connexion. Messages aux parents et nouvelles de la classe. |
| **Les parents** | Voient uniquement les travaux approuvés de leur propre enfant. Ajoutent des apprentissages faits à la maison. Écrivent aux enseignants de leur enfant. Reçoivent des e-mails dans leur langue — immédiatement, une fois par jour ou par semaine — qui ne contiennent jamais de travaux, seulement un lien. Téléchargent le **Hatch pack** de fin d’année. |
| **L’administration** | Ajout du personnel (titulaire, enseignant spécialisé, personnel d’encadrement, administrateur) avec accès à certaines classes ou à toutes, des élèves et des parents. Import CSV, **iSAMS** ou **OneRoster**. Date de fin d’année, délai de téléchargement, heures calmes, règles d’approbation, durées de conservation. Journal d’activité, journal des suppressions, signalements pour le responsable de la protection de l’enfance, export pour les demandes d’accès, sauvegardes chiffrées. Connexion en deux étapes obligatoire pour les administrateurs. |

Également : **PWA** installable (Chromebook, iPad, Android, ordinateur), connexion du personnel avec Google Workspace ou Microsoft 365 (limitée au domaine de l’école), liens de connexion par e-mail, options d’accessibilité et une page publique **« Ce que Dyson Nestbox enregistre »** générée à partir du code.

**Application Android :** familles et personnel peuvent installer l’application officielle depuis la page **📱 Application Android** de chaque installation – avec mises à jour automatiques via [Obtainium](https://github.com/ImranR98/Obtainium) ou en APK depuis les [versions Codeberg](https://codeberg.org/ndovu09/dyson-nestbox/releases?q=Android+app). Sans services Google.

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

Ouvrez `https://votre-domaine/#/setup`, saisissez le code et créez l’école et le premier compte administrateur. Les guides détaillés (systemd, Raspberry Pi, Synology, YunoHost, VPS au Luxembourg et en France, réseau d’école sans domaine public, sauvegardes) se trouvent dans [docs/install](docs/install/) (en anglais).

## Premières étapes

1. **Activez la connexion en deux étapes** pour le compte administrateur (Paramètres).
2. **Paramètres de l’école :** dernier jour de l’année scolaire, langue par défaut, lien vers l’avis de confidentialité, e-mail de contact.
3. **Ajoutez les personnes :** CSV, iSAMS/OneRoster, ou une par une.
4. **Les enseignants** impriment le code QR de la classe et les cartes de connexion, et envoient les cartes à la maison sous enveloppe fermée.
5. Adaptez les [modèles juridiques](docs/legal/) et publiez votre [avis de confidentialité](docs/legal/privacy-notice.fr.md).

## Cycle de vie des données

À la fin de l’année (ou au départ d’un élève), tout le contenu de son nid est rassemblé dans un **Hatch pack** : un fichier ZIP qui s’ouvre hors ligne dans n’importe quel navigateur, en quatre langues. Chaque parent reçoit un lien privé par e-mail (30 jours par défaut, nombre de téléchargements limité, rappels 7 jours et 1 jour avant). À l’expiration du lien, le compte de l’élève, ses travaux, fichiers, résultats et le pack sont supprimés automatiquement.

## État et limites connues (version 0.1.0)

- Les textes en **luxembourgeois, français et allemand** doivent être relus par des locuteurs natifs, surtout le luxembourgeois.
- **iSAMS, OneRoster, Google et Microsoft** sont testés avec des données d’exemple, pas encore avec des systèmes réels.
- Les fichiers ne sont pas chiffrés par l’application : utilisez le **chiffrement du disque** du serveur.
- Les sauvegardes intégrées couvrent la base de données ; sauvegardez aussi le dossier `files`.
- Pas encore d’audit de sécurité indépendant.

## Contribuer

Idées, traductions, rapports de bugs et code sont les bienvenus : voir [CONTRIBUTING.md](CONTRIBUTING.md). **Ne mettez jamais de données d’élèves dans un ticket ou une capture d’écran** — utilisez la démo. Vulnérabilités : voir [SECURITY.md](SECURITY.md).

## Licence

Copyright © 2026 les contributeurs de Dyson Nestbox. Sous licence [EUPL-1.2](LICENSE).
