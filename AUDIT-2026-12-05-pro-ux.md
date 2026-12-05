# Audit « gestionnaire expérimenté » et « UI/UX » — 5 décembre 2026 (version 2.7.0)

**Méthode.** J'ai monté un portefeuille réaliste dans l'appli, sur un écran de téléphone (548 px) :

- un T2 vide à Lyon (bail de 2025), avec deux mois impayés et une caution ;
- une colocation meublée à Villeurbanne (septembre 2026) : deux colocataires, garantie Visale, aide au logement versée au propriétaire, un paiement partiel ;
- une maison à Craponne dont le locataire part le 31 décembre.

J'ai ensuite parcouru l'accueil, les biens, les loyers et les alertes, mesuré l'interface dans le navigateur, puis relu le code concerné. Chaque constat ci-dessous a été observé, ou lu dans le code à l'endroit indiqué.

Le précédent audit « gestionnaire » (AUDIT-2026-12.md, B1 à B8) reste valable. Ce document ne le répète pas.

## Ce qui tient au niveau d'un professionnel

- **Escalade des impayés.** L'alerte propose relance amiable, puis 2ᵉ relance, puis mise en demeure, puis la marche à suivre. Elle rappelle d'informer la caution dès le premier incident (article 2303 du Code civil).
- **Calendrier légal.** Révision perdue au bout d'un an et non rétroactive, échéance du bail, départ, état des lieux de sortie, restitution du dépôt (avec la majoration de 10 %), déclaration d'occupation, taxe foncière, CFE.
- **Suivi du mois.** Une ligne par bail avec le bouton « Encaissé ». Toutes les quittances du mois se préparent d'un clic, et les avis d'échéance du mois suivant aussi.
- **Accessibilité de base.** Aucun champ sans libellé sur les écrans testés. Focus visible au clavier. Une seule zone à toucher sous 32 px à l'accueil.

## Partie 1 — Gestionnaire locatif expérimenté

| # | Constat (observé) | Risque | Correction proposée |
|---|---|---|---|
| G1 | **Aide au logement versée au propriétaire (tiers payant) : non gérée dans les comptes.** La colocation reçoit 180 € par mois de la CAF, mais l'appli attend 1 270 € du locataire. Elle n'enregistre jamais la part CAF toute seule. *(Rectificatif : la quittance, elle, avait déjà un champ « dont aide au logement » prérempli avec le montant du bail.)* | Dette fictive de 180 € par mois. Relances injustifiées au locataire. | Pour un bail en tiers payant : afficher l'attendu en deux parts (CAF et locataire) et proposer « Aide CAF reçue » en un clic sur la ligne du mois. |
| G2 | **Signalement CAF : le critère du code contredit la règle de l'appli.** L'alerte « Signalement CAF obligatoire » se déclenche dès que **2 échéances** sont impayées ou partielles (`metier.js`, ligne de `imp.length>=2`). La règle `cafSignalement` de l'appli définit l'impayé par un **montant** : 2 mois de loyer et charges nets de l'aide. Dans le test, la dette est de 1 840 €, sous le seuil de 2 180 € (2 × 1 090 €), et la seconde échéance n'était due que depuis 4 jours. | Signalement prématuré, qui peut suspendre l'aide et mettre le locataire en difficulté. | Déclencher l'alerte quand la dette nette de l'aide atteint 2 mois de loyer et charges, comme le dit la règle. Indiquer la date limite de signalement (2 mois après). |
| G3 | **Visale et assurance loyers impayés : aucune alerte de déclaration.** La colocation garantie par Visale a 1 840 € d'impayés, et rien n'invite à déclarer le sinistre. Seule la caution personne physique a son alerte (« Informer la caution »). | Garantie perdue si l'impayé est déclaré hors délai : c'est souvent tout l'intérêt de la garantie. | Alerte « Déclarer l'impayé à Visale » (ou à l'assureur GLI) dès le premier mois impayé, avec le lien vers l'espace Visale. Préciser que le délai est celui du contrat (à vérifier sur visale.fr pour l'afficher). |
| G4 | **Départ d'un seul colocataire : aucun parcours.** Il n'existe qu'un avenant générique et un guide. Rien ne retire le colocataire du bail, ne compte les 6 mois de solidarité qui suivent son congé (article 8-1 de la loi de 1989), ni n'adapte les quittances. | Colocataire sortant encore relancé ou quittancé, ou au contraire libéré trop tôt de sa solidarité. | Action « Un colocataire part » : date du congé, remplaçant éventuel, fin de solidarité calculée et rappelée, locataires mis à jour à la date, avenant prérempli. |
| G5 | **La page Loyers ne montre que le mois affiché.** En décembre, l'arriéré de novembre de Julien Testeur (820 €) n'apparaît pas : la page indique « Reste 2 090 € » pour le mois seul. | Le gestionnaire croit le retard limité au mois en cours. | Ajouter sous chaque ligne « + 820 € d'arriéré (novembre) », et un total « dont arriérés » dans le bandeau. |
| G6 | **Régularisations en retard affichées une par une.** La maison de Craponne réclame le décompte de **2023**. Les exercices 2024 et 2025, eux aussi à faire, n'apparaissent qu'ensuite. | Retard réel sous-estimé, et risque de prescription (3 ans, règle `prescriptionLoyers` de l'appli) sur les plus anciens. | Une seule alerte : « 3 exercices de charges à régulariser (2023, 2024, 2025) », avec le plus ancien en tête et la date de prescription. |
| G7 | **Données sur un seul appareil.** Le gestionnaire qui travaille sur téléphone et sur ordinateur doit faire des copies à la main. Rien ne l'avertit s'il restaure une copie plus ancienne que ses données actuelles. | Écrasement de paiements saisis entre-temps. | À la restauration, comparer les dates et le nombre de paiements, puis avertir si la copie est plus ancienne. (La synchronisation automatique reste hors champ.) |
| G8 | **Révision proposée pour un locataire qui part.** Pour la maison de Craponne, l'appli suggère de réviser le loyer alors que le bail se termine le 31 décembre. | Démarche quasi inutile : la hausse ne vaut qu'à partir de la demande, il reste quelques jours. | En préavis, ne pas proposer la révision, ou signaler que le gain se limite aux jours restants. |

## Partie 2 — UI/UX

| # | Constat (mesuré) | Effet sur l'utilisateur | Correction proposée |
|---|---|---|---|
| U1 | **« Mes biens », sur téléphone : la pastille DPE recouvre le montant dû.** On lit « Dû : 1640,0 » au lieu de « 1 640,00 € ». La pastille est en position absolue en bas à droite (`.bcard .dpe`), exactement là où s'affiche le solde. | Le chiffre le plus important de la carte est illisible. | Placer la pastille DPE dans la ligne du titre, ou réserver une marge à droite dans `.bc-meta`. |
| U2 | **Accueil surchargé : 18 points dans « À faire »**, dont 4 marqués urgents. L'accueil en affiche 12 puis « + 6 autres points dans chaque bien », une phrase ni cliquable ni claire. Ils sont mélangés (impayés, décompte de 2023, SIRET, assurance), sans regroupement par bien ni possibilité de reporter un point. | Fatigue d'alerte : on ne lit plus rien, y compris l'urgent. | Trois blocs : « Urgent » (argent et délais légaux), « Cette semaine » et « Plus tard ». Regrouper par logement. Bouton « Me le rappeler dans 7 jours ». Remplacer la phrase finale par un lien « Voir les 6 autres ». |
| U3 | **Les erreurs de saisie n'apparaissent qu'en bandeau temporaire** (« Indiquez le loyer », « Complétez d'abord… »), qui disparaît après 2,8 à 5 s, loin du champ en cause. Ce bandeau est créé à la volée avec `role="status"`, ce que plusieurs lecteurs d'écran n'annoncent pas. | Erreur manquée, surtout dans l'assistant de bail (11 étapes). Inaccessible aux personnes malvoyantes. | Afficher le message sous le champ concerné, l'encadrer en rouge et y placer le focus. Garder une zone d'annonce permanente (`aria-live`) dans la page. |
| U4 | **Fenêtres (modales) : le focus n'y est pas piégé ni rendu à la fermeture.** Au clavier, Tab sort de la fenêtre vers la page derrière. À la fermeture, le focus revient en haut de page. Les fenêtres s'empilent (document, fiche à compléter, retour). | Navigation au clavier et au lecteur d'écran désorientante. | Piéger Tab dans la fenêtre du dessus et rendre le focus au bouton qui l'a ouverte. |
| U5 | **Le parcours « Ma première location » occupe le haut de l'accueil et de la fiche d'un bail en cours** (colocation louée depuis septembre : « 13/17 étapes » avant toute information sur les loyers). Il affiche aussi « Ma maison n'a ni gaz… » pour un appartement. | Bruit pour un gestionnaire qui reprend des baux existants. L'information utile descend sous la ligne de flottaison. | Pour un bail repris « en cours », ne pas afficher le parcours (ou le replier). Sur la fiche, le placer après la location. Adapter le libellé : « Ce logement n'a ni gaz… ». |
| U6 | **Fiche d'un bien : 7 onglets sur deux lignes** sur téléphone, avec « Historique » seul sur la seconde. | On ne voit pas que c'est un onglet de la même série ; la mise en page saute selon la largeur. | Barre d'onglets défilante horizontalement (avec un dégradé qui indique la suite), ou regrouper « Dépenses » et « Charges ». |
| U7 | **Boutons d'aide « ? » de 26 × 26 px.** | Au-dessus du minimum WCAG (24 px), mais sous les 44 px conseillés pour le doigt. | Zone tactile de 44 px (marge invisible) sans changer le dessin. |
| U8 | **Contraste juste sous le seuil :** « Emplacement libre » à 4,34:1 en 14 px (le seuil AA est 4,5:1). Le « ＋ » décoratif est à 2,06:1. | Lisibilité réduite en plein jour. | Foncer le gris de 10 %. |
| U9 | **Champs au focus :** `outline:none`, seule la couleur de la bordure change (`app.css`, `.field input:focus`). | Champ actif difficile à repérer au clavier. | Ajouter un anneau de 2 px (le même ambre que `:focus-visible`). |

## Ordre de correction conseillé

1. **G1, G2 et G3 : argent et garanties.** Ce sont les seuls points qui peuvent coûter au propriétaire ou au locataire : signalement CAF prématuré, Visale perdue, dette fictive.
2. **U1 et U3 : lisibilité du solde et erreurs de saisie visibles.**
3. **G5, G6 et U2 : voir l'arriéré réel et des alertes triées.**
4. **G4 : départ d'un colocataire** (le plus gros morceau).
5. **G7, G8, U4 à U9 : finitions.**

L'ensemble tient dans une version 2.8.0, avec des tests pour G1, G2, G3, G5 et G6.

## Suite donnée (version 2.8.0, 5 décembre 2026)

Tous les points sont corrigés.

- **G1** : solde du locataire calculé hors aide attendue (2 mois au plus), boutons « Aide CAF reçue », alerte si l'aide manque depuis plus de 2 mois.
- **G2** : seuil de 2 mois de loyer et charges nets de l'aide.
- **G3** : alerte Visale/GLI avec « C'est déclaré ».
- **G4** : « Un colocataire part », solidarité suivie sur la fiche du bail, avenant prérempli.
- **G5** : arriérés sur la page Loyers.
- **G6** : alerte unique avec tous les exercices en retard, urgente six mois avant la prescription du plus ancien.
- **G7** : comparaison avant restauration.
- **G8** : pas de révision à moins de 60 jours du départ.
- **U1 à U9** : comme proposé. Pour U2, trois blocs (Urgent, À traiter, Plus tard), avec « Plus tard » replié s'il y a plus de 6 points. Pour U6, grille de 4 colonnes plutôt qu'un défilement.

Nouveaux tests : part CAF, seuil du signalement, alerte Visale, report d'un point, exercices en retard, révision en préavis (106 tests).
