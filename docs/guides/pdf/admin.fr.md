<!-- translated from admin.en.md, sha256 87436ed3ee54 -->
# Dyson-Nestbox : guide pour les administrateurs de l’école
<!-- subtitle: Mettre l’école en place, la faire fonctionner, et résoudre les problèmes courants -->

> Protéger votre compte → Paramètres de l’école → Ajouter les personnes → Informer les familles → Vérifier l’état → Contrôles de la semaine → Fin de l’année

## 1. Le premier jour

1. Connectez-vous et, dans **Paramètres**, choisissez **Activer la connexion en deux étapes**. Les pages d’administration l’exigent.
2. **Admin → Paramètres de l’école** : nom, « Géré par », e-mail de contact, langue par défaut, pays, lien vers la notice de confidentialité, dernier jour de l’année scolaire, durées de conservation, et réseaux de l’école où les codes QR de classe fonctionnent.
3. **Admin → Fonctions** : désactivez ce que votre école n’utilise pas. Rien n’est supprimé.
4. **Admin → Personnel** : ajoutez le personnel avec son rôle. Cochez **Responsable de la protection de l’enfance** et **Bibliothécaire** pour les bonnes personnes. Choisissez le rôle **Administrateur informatique** pour la personne qui s’occupe de Dyson-Nestbox : elle ne voit que État et État du serveur, et elle seule reçoit les signalements de problèmes et les alertes du serveur.
5. Ajoutez les **élèves** et les **parents** un par un, ou avec **Importation et iSAMS** (CSV, iSAMS, OneRoster). Vous voyez toujours un aperçu d’abord.
6. Si le personnel a des comptes Microsoft ou Google de l’école : **Admin → Paramètres de l’école → Connexion du personnel → Le personnel doit utiliser le compte de l’école**. Les parents gardent leur adresse e-mail et leur mot de passe, les élèves leurs images ou leur code PIN.

## 2. Avant l’arrivée des élèves

1. Imprimez la **Lettre aux parents** dans les langues des familles. Les parents répondent aux **choix des parents** dans l’application, ou sur le formulaire papier.
2. **Admin → Paramètres de l’école → E-mail** : envoyez-vous un e-mail de test.
3. **Admin → État** : tout doit être vert, et **Lancer un test de restauration** doit montrer que cela fonctionne.
4. Remplissez le registre des traitements et l’AIPD (modèles dans la documentation). Si quelqu’un d’autre héberge le serveur, signez avec lui un contrat selon l’art. 28.

## 3. Chaque semaine

- **Admin → État** : e-mail, sauvegardes, espace disque, mises à jour, livres de lecture et signalements de problèmes.
- Vérifiez que le dossier des sauvegardes est copié à un autre endroit.
- Lisez les **signalements de problèmes**, et le **Journal d’activité** si quelque chose semble anormal.

## 4. Mises à jour

**Admin → Mises à jour** vous signale une nouvelle version : installez-la là, ou sur le serveur avec `deploy/update.sh vX.Y.Z`. Seules les versions signées avec la clé du projet sont installées. La documentation et ces guides sur votre serveur correspondent toujours à la version installée.

## 5. Pendant l’année

- Nouveaux élèves, départs (**Départ : envoyer le Hatch pack**) et changements de personnel.
- Une famille demande ses données : ouvrez l’élève et choisissez **Télécharger une copie (demande d’accès)**.
- Pour écarter quelqu’un tout de suite sans rien supprimer (1.35.3) : ouvrez la personne et choisissez **Mettre ce compte en pause**. Si un contenu peut être contraire à la loi, appelez la police, mettez le compte en pause et ne supprimez rien.
- Livres de lecture : une seule fois, allez dans **Livres → Liste de départ** et choisissez **Télécharger les livres de départ**.

**Nouvelle année scolaire (1.24.0) :** **Admin → Classes → Faire passer les classes à la nouvelle année** fait passer toutes les classes en une étape, avec leurs nouveaux enseignants ; les enfants qui redoublent ou partent peuvent être choisis un par un, et un résumé s’affiche d’abord. Imprimez ensuite les nouvelles cartes QR des classes. **Remplacements** confie une classe à un remplaçant jusqu’à une date.

**Salles et matériel (1.26.0) :** sous **Salles → Gérer**, les administrateurs choisissent les gestionnaires des salles, qui ajoutent salles et matériel (une photo, une description ou juste un nom), fixent les périodes et les jours de fermeture et valident les demandes. **Salles → Utilisation** montre les salles, jours et périodes les plus chargés, et combien de fois le personnel n’a pas trouvé de place. Les réservations sont supprimées un an après la date.

**1.27.0 :** sous **Formations → Gérer → Responsables**, les administrateurs choisissent les responsables des formations et des plans. Sous **Salles → Gérer**, choisissez les concierges. Fixez les mots de l’école pour les félicitations dans l’onglet Félicitations d’une classe. Avant d’utiliser les plans d’apprentissage, ajoutez-les à la notice d’information et au registre des traitements et vérifiez la base légale avec votre DPO.

**État du serveur et cours en direct (1.29.0) :** **Admin → État du serveur** montre le processeur, la mémoire, l’espace disque, le réseau et la rapidité de réponse de Dyson-Nestbox, sur la dernière heure ou les dernières 24 heures – surveillez-le pendant les réunions de parents et les cours en direct. Les admins reçoivent un e-mail quand le disque est presque plein ou que le serveur reste surchargé. Les cours en direct utilisent le même serveur STUN/TURN que les visioconférences ; désactivez-les dans **Admin → Fonctions** si l’école n’en veut pas. Ajoutez-les à la notice d’information et au registre des traitements avant le premier cours.

## 6. Fin de l’année

**Admin → Données et fin d’année** : à la date choisie, les Hatch packs sont préparés et chaque famille reçoit un lien privé par e-mail. Quand le lien expire, les données sont supprimées. Ensuite, réglez la date de l’année suivante et mettez à jour les classes.

## Si quelque chose ne marche pas

| Si… | Essayez ceci |
|---|---|
| Les e-mails n’arrivent pas | **Paramètres de l’école → E-mail** : envoyez un test et lisez la raison affichée. Vérifiez les réglages SMTP et les enregistrements SPF et DKIM du domaine. |
| Un administrateur a perdu le téléphone de sa connexion en deux étapes | Un autre administrateur choisit **Réinitialiser la connexion en deux étapes** dans Personnel, ou l’exploitant du serveur lance `server/cli.js reset-admin-2fa nom@ecole.lu`. |
| Quelqu’un a oublié son mot de passe | Il utilise **Mot de passe oublié ?** sur la page de connexion, ou vous choisissez **Envoyer un lien de réinitialisation** dans Personnel ou Parents. Un parent sans adresse e-mail : **Lettre de connexion** dans Parents (1.39.0). |
| Un enseignant ne voit pas une classe | **Admin → Personnel** : donnez-lui la classe, ou cochez **Voit toutes les classes**. |
| Un parent ne voit aucun enfant | **Admin → Parents** : liez le parent à l’enfant, et vérifiez qu’il exerce l’autorité parentale. |
| Une mise à jour est refusée | La version n’est pas signée, ou la clé manque sur le serveur. Lisez le message de `update.sh` ; le guide des mises à jour explique quoi faire. |
| Le disque est presque plein | **Admin → État** montre l’espace libre. Conservez les données moins longtemps, supprimez de vieilles vidéos, ou donnez un disque plus grand au serveur. |
| Le test de restauration échoue | Agissez tout de suite : lisez la raison dans **Admin → État** et vérifiez les réglages des sauvegardes avec l’exploitant du serveur. |
| Les appels vidéo ne se connectent pas entre réseaux | Vérifiez les réglages TURN, et ouvrez UDP et TCP 3478 et UDP 49160–49200 (TCP 5349 pour TURN sur TLS) dans chaque pare-feu. |
| Parents séparés : l’un ne doit pas voir les rendez-vous de l’autre, ou un seul paie | **Admin → Élèves → l’enfant → Parents** : cochez **séparés – rendez-vous séparés** et qui **reçoit les factures de l’école**. |
| Une fonction manque pour tout le monde | **Admin → Fonctions** : elle est peut-être désactivée. |
| Le site ne s’ouvre pas | Sur le serveur : `systemctl status nestbox` et `systemctl status caddy`. `journalctl -u nestbox -n 50` montre les dernières erreurs. |
| Le serveur est lent pendant les réunions de parents ou les cours en direct | **Admin → État du serveur** : si le processeur ou la réponse restent élevés, choisissez un serveur plus grand ; si le réseau est élevé, le serveur TURN relaie beaucoup de vidéo – donnez-lui sa propre machine ou plus de bande passante. |
