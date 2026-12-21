<!-- translated from risks.md, sha256 7cb82785ce96 -->
# Évaluations des risques {#risk-assessments}

*Nouveau dans la version 1.40.0.* Le personnel rédige une évaluation des risques pour un équipement ou une activité. Elle passe par le **circuit de validation** de votre école, par exemple Délégué à la sécurité → Directeur / directrice. Tout le monde lit la version validée, par exemple depuis une étiquette QR sur la machine, et confirme l’avoir lue. Avant qu’une évaluation n’expire, son auteur et le délégué à la sécurité sont prévenus, pour la modifier et la renouveler.

## En rédiger une {#writing-one}

**⚠️ Évaluations des risques → Nouvelle évaluation des risques.** Tout membre du personnel peut en rédiger une.

- **Équipement et responsabilité :** le nom, la salle, le membre du personnel responsable, et ce que le personnel doit savoir faire avant de l’utiliser.
- **Qui peut l’utiliser :** adultes uniquement, élèves sous surveillance directe, ou élèves seuls à partir d’un âge fixé.
- **Dangers et mesures de prévention :** ajoutez chaque danger et ce qui est fait pour le maîtriser, une mesure par ligne. **Ajouter un danger courant…** propose neuf dangers habituels d’atelier avec des mesures de départ.
- **Cotation :** Gravité (A, de 1 à 5) × Probabilité (B, de 1 à 5) = Niveau de risque (C), avec les mesures de prévention en place.

| Cote | Signification |
|---|---|
| 16–25 | **Stop !** Ne pas commencer tant que le risque n’est pas maîtrisé. La page affiche STOP – ne pas utiliser. |
| 10–15 | Risque élevé : agir tout de suite. |
| 6–9 | Risque moyen : renforcer les mesures. |
| 3–5 | Risque faible. |
| 1–2 | Risque minime. |

- **Mesures d’urgence, remarques et révision :** l’arrêt d’urgence, les déversements et brûlures, les premiers secours, et le rythme de révision (tous les 6 mois, tous les ans ou tous les 2 ans).

**Enregistrer comme brouillon** la garde pour vous. **Enregistrer et envoyer pour validation** lui fait faire le tour du circuit. S’il manque quelque chose, la page l’indique.

## Validation {#approval}

À chaque étape, l’une des personnes nommées ouvre l’évaluation et appuie sur **✅ Approuver** ou **↩ Renvoyer avec un commentaire**. Elle reçoit un e-mail quand c’est son tour, et la liste affiche **En attente de votre validation**.

- Renvoyée : l’auteur voit le commentaire, modifie le texte et l’envoie de nouveau.
- L’auteur peut **la reprendre** pendant l’attente, pour la modifier.
- Après la dernière étape, elle est **Validée** et en vigueur. L’auteur est prévenu.
- **Une modification après validation** crée une copie de travail. La version validée reste en vigueur jusqu’à ce que la copie de travail ait fait le tour du circuit.
- Un auteur ne valide pas sa propre évaluation quand quelqu’un d’autre est nommé pour l’étape.

## Lire et confirmer {#reading-and-confirming}

Les élèves, les parents et le personnel ne voient que les évaluations validées. **J’ai lu et compris cette évaluation des risques et je respecterai les mesures de prévention** enregistre la personne et la date pour cette version. Une nouvelle version se confirme de nouveau. Les personnes qui s’occupent d’une évaluation voient **Qui l’a lue** et peuvent télécharger la liste.

**🏷 Étiquette QR** imprime une étiquette pour l’équipement. La scanner ouvre l’évaluation. Les personnes se connectent d’abord, sauf si l’admin a permis la lecture sans connexion.

## Avant qu’elle n’expire {#before-it-runs-out}

L’auteur et les délégués à la sécurité reçoivent un avis **30 jours avant, 7 jours avant et le jour même** de la révision. La liste affiche **Bientôt expirées : vérifier et renouveler**.

- **🔁 Rien n’a changé : renouveler** donne au même texte la date d’aujourd’hui et une nouvelle date de révision, et lui fait refaire le tour du circuit.
- **✏️ Modifier** permet de la changer d’abord.
- Tant que la nouvelle version n’est pas validée, l’ancienne reste en vigueur et la page indique que la révision est en retard.

## Pour les admins : le circuit de validation {#for-admins-the-approval-chain}

**Évaluations des risques → ⚙ Circuit de validation.**

- Une nouvelle école commence avec **Délégué à la sécurité → Directeur / directrice**, sans personne de nommé. Tant que vous n’avez nommé personne, un admin valide chaque étape.
- Pour chaque étape : son nom, les personnes qui peuvent valider (l’une d’elles suffit), et si elles sont **déléguées à la sécurité**. Les délégués à la sécurité sont prévenus quand une évaluation va expirer, et peuvent modifier et renouveler chaque évaluation.
- Ajoutez, retirez et réordonnez les étapes. Sans étape, une évaluation entre en vigueur dès que son auteur l’envoie.
- Les évaluations déjà envoyées gardent le circuit avec lequel elles ont été envoyées.
- **La lecture sans connexion** est désactivée au départ. Activée, toute personne qui scanne une étiquette lit le texte validé. Les brouillons, l’historique et la liste des lecteurs ne sont jamais montrés. Le texte validé contient le **membre du personnel responsable** tel que vous l’avez écrit : une fonction (« Responsable des sciences ») suffit ; depuis la version 1.47.0, ce champ n’est plus rempli avec votre nom.
- **Importer** reprend les fichiers enregistrés (.json) de l’ancien outil d’évaluation des risques. Chacun garde son lien, ses dates et ses cotations. Les anciennes listes de signatures ne sont pas importées.
- **Administration → Fonctions** désactive les évaluations des risques. Rien n’est supprimé.

## Ce qui est conservé {#what-is-kept}

Les évaluations, qui a validé chaque étape et quand, et qui a confirmé la lecture de quelle version. Aucune adresse IP n’est enregistrée. Un admin peut supprimer une évaluation avec son historique ; une évaluation archivée est conservée mais n’est plus montrée.
