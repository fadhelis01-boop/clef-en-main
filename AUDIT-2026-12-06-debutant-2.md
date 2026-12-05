# Audit « propriétaire débutant » n° 2 — 6 décembre 2026 (version 2.13.1)

## Méthode

J'ai repris l'appli à zéro dans l'aperçu local, comme une personne qui loue pour la première fois :

- coordonnées ;
- logement : appartement de 35 m² à Nantes, en copropriété ;
- assistant de bail : meublé, un locataire, une caution, zone tendue ;
- acte de caution, puis « Le bail est signé » ;
- premier encaissement ;
- avance de l'horloge à janvier 2027, mai, novembre et décembre 2027, puis avril 2028, avec des loyers payés chaque mois ;
- lecture de l'accueil, des tâches et du Bilan à chaque étape.

Des recherches dans le code ont complété l'essai pour les sujets que le parcours n'atteint pas. Toutes les données de test ont été effacées.

Le premier audit débutant (5 décembre, D1 à D10) portait sur la préparation du bail ; ses corrections tiennent. Celui-ci couvre la première année entière.

## Ce qui tient bien

- **Garde-fous à la saisie.** Coordonnées sans nom refusées. Dépôt de garantie au-dessus de deux mois refusé en meublé. Zone tendue exigée avant de continuer, avec un lien vers le simulateur officiel.
- **Signature.** « Le bail est signé » liste ce qui manque : DPE, état des risques, acte de caution. Il exige aussi la case « logement décent ».
- **Quittance d'un mois impayé** : refusée.
- **Échéances de l'année**, toutes au bon moment :
  - immatriculation du meublé ;
  - CFE (en novembre et décembre) ;
  - déclaration des revenus et déclaration d'occupation (en mai) ;
  - régularisation des charges ;
  - attestation d'assurance expirée ;
  - copie de sécurité.
- **Bilan du meublé** : micro-BIC ou réel, réintégration des amortissements à la revente (loi de finances pour 2025), CFE.

## Angles morts constatés

### Graves : ils coûtent de l'argent ou une preuve

| N° | Constat (mesuré) | Conséquence pour le débutant | Correction proposée |
|---|---|---|---|
| B1 | **Le dépôt de garantie ne se note nulle part.** Mesure : rien ne l'enregistre. Le débutant encaisse donc 1 938,71 € en un virement (dépôt de 1 500 € et premier loyer au prorata de 438,71 €). L'appli prend tout pour du loyer : janvier passe « payé », février « partiel », et la quittance de janvier est proposée alors que janvier n'a jamais été réglé. | Une quittance prouve le paiement : il ne pourra plus réclamer ce mois. Au départ du locataire, le dépôt semble à restituer alors qu'il a servi de loyer : il le rembourse deux fois, ou réclame à tort. | Dans « Encaisser », choix « Dépôt de garantie », avec répartition si le virement mêle dépôt et loyer. Montant reçu et date gardés sur le bail, hors compte des loyers. Étape « Encaisser le dépôt » du parcours reliée à ce choix. Alerte si un paiement de l'entrée dépasse nettement le premier loyer : « Ce virement contient-il le dépôt ? ». |
| B2 | **Pas d'état des lieux d'entrée : aucune alerte.** Mesure : bail signé, entrée le 15 décembre, aucun état des lieux. Ni en janvier ni plus tard, l'accueil n'en parle. Il ne figure que dans le parcours « Ma première location », qui disparaît au bout de 120 jours ou si on le masque. | Sans état des lieux d'entrée, le locataire est présumé avoir reçu le logement en bon état (article 1731 du code civil), mais le bailleur ne peut rien prouver. À la sortie, toute retenue sur le dépôt devient indéfendable. | Alerte « urgent » dès la date d'entrée, tant qu'il n'existe pas d'état des lieux d'entrée (ou un scan dans le coffre-fort). Rappel dans la fenêtre « Le bail est signé ». Possibilité de le faire jusqu'à 10 jours après l'entrée (complément pour le chauffage dans le premier mois de chauffe). |
| B3 | **Bail « signé » sans contrat établi.** Mesure : j'ai fermé la fenêtre du contrat sans l'enregistrer. « Le bail est signé » a quand même été accepté, et le seul document du dossier est l'acte de caution. Rien ne le signale ensuite. | Pas de contrat dans l'appli. Le dossier pour l'avocat et la relocation partent d'un bail sans texte : le juge demandera l'exemplaire signé. | Dans la fenêtre de signature : « Contrat de bail non établi : l'établir maintenant ». Alerte si un bail actif n'a ni contrat dans l'appli ni scan « Bail signé » dans le coffre-fort. |
| B4 | **Meublé : recettes déclarées hors charges.** Mesure : Bilan 2027 du meublé, « recettes à déclarer sur la 2042-C-PRO (case 5ND) : 9 000 € », alors que le locataire a versé 9 600 € (loyers et provisions). L'administration fiscale et les guides indiquent que, en location meublée, les recettes se déclarent charges comprises. Le Bilan affiche aussi, pour ce meublé, le paragraphe des revenus fonciers (lignes 225, 229, 230 de la 2044). | Sous-déclaration de 600 € par an (300 € imposables après l'abattement de 50 %), et un texte qui ne concerne pas le meublé. | En BIC : recettes = loyers et charges encaissés (provisions et forfaits), déduction des seules charges payées au régime réel ; abattement calculé sur ce total. Paragraphe sur les charges adapté au meublé ; renvois à la 2044 réservés au vide. *À confirmer dans le BOFiP avant de coder.* |

### Importants : le débutant ne sait pas qu'il doit agir

| N° | Constat (mesuré) | Conséquence | Correction proposée |
|---|---|---|---|
| B5 | **Locataire marié : le conjoint n'est pas demandé.** L'assistant dit « Plusieurs locataires (couple non marié, colocation) : ajoutez-les tous ». Il ne demande pas si le locataire seul est marié ou pacsé. Le champ « conjoint » n'existe que dans « Modifier les informations ». | Le conjoint est cotitulaire du bail de plein droit (article 1751 du code civil ; article 9-1 de la loi de 1989 pour les notifications). Un congé ou un commandement qui ne lui est pas adressé ne lui est pas opposable. | Question dans l'assistant : « Le locataire est-il marié ou pacsé ? », avec nom et prénom du conjoint. Explication en une phrase. |
| B6 | **Sinistre, dégât des eaux : aucun guide.** Recherche : « dégât des eaux » n'apparaît que dans la lettre qui demande l'attestation d'assurance. Rien sur les gestes du jour du sinistre : qui déclare à qui, constat amiable, convention IRSI, recherche de fuite, part du syndic, franchise de la PNO. | Premier appel paniqué du locataire, sans réponse dans l'appli. Délais de déclaration manqués (5 jours ouvrés en général). | Guide « Un sinistre dans le logement (dégât des eaux, incendie) », avec liste par rôle (locataire, bailleur, syndic) et délais. Bouton « Noter un sinistre » qui range constat, photos et échanges dans le coffre-fort. |
| B7 | **Choisir le locataire : rien sur la solvabilité ni les arnaques.** Le guide « Choisir un locataire » donne les pièces autorisées et interdites et conseille de vérifier l'avis d'imposition. Il ne dit rien du rapport loyer/revenus que retiennent Visale et les assureurs. Rien non plus sur les fraudes courantes : faux virement, trop-perçu à rembourser, dossier usurpé. Rien pour comparer plusieurs candidats. | Choix au hasard, ou critère illégal par maladresse. Arnaque au trop-perçu. | Encadré « Évaluer un dossier » : taux d'effort indicatif, critères identiques pour tous les candidats, conservation des dossiers refusés limitée (RGPD). Encadré « Arnaques fréquentes ». |
| B8 | **Signer à distance : aucune explication.** La seule mention de la signature électronique concerne l'acte de caution. Rien sur la façon de signer un bail avec un locataire qui n'est pas sur place (signature électronique, exemplaires et paraphes, remise des annexes). | Bail signé « par e-mail » (scan d'une signature) dont la valeur est discutée, ou annexes jamais remises. | Paragraphe dans l'étape « Signer le bail » : signature manuscrite en autant d'originaux, ou signature électronique par un service qui l'atteste. Preuve de remise des annexes. |

### À améliorer

| N° | Constat | Correction proposée |
|---|---|---|
| B9 | Zone tendue : l'avertissement « indiquez le loyer du précédent locataire » reste affiché même pour une première location. Aucune case « logement jamais loué, ou libre depuis plus de 18 mois ». Le débutant ne sait pas s'il est en faute. | Case qui lève l'avertissement et que le bail mentionne. |
| B10 | Logement libre en zone tendue : la taxe sur les logements vacants (vacance de plus d'un an) n'est citée nulle part. | Une ligne dans « Bien libre » et dans le guide fiscal. |
| B11 | Le parcours « Ma première location » disparaît 120 jours après l'entrée, même s'il reste des étapes essentielles (état des lieux, attestation d'assurance, diagnostics). | Le garder tant qu'une étape essentielle manque ; sinon, la reporter en alerte (voir B2). |

## Ordre de correction conseillé

1. **B1, B2 et B3** : l'argent du dépôt, la preuve de l'état du logement, le contrat lui-même.
2. **B4**, après vérification dans le BOFiP.
3. **B5 et B6.**
4. **B7, B8, puis B9 à B11.**

Tests à prévoir :
- B1 : un dépôt encaissé n'entre pas dans le compte des loyers. Un virement mixte se répartit. Aucune quittance pour un mois couvert seulement par le dépôt.
- B2 : un bail actif sans état des lieux d'entrée produit une alerte urgente.
- B3 : un bail actif sans contrat ni scan produit une alerte, et la fenêtre de signature le signale.
- B4 : les recettes BIC d'un meublé incluent les provisions ou forfaits de charges.
- B5 : le conjoint saisi dans l'assistant reçoit son exemplaire du congé.

*Points à vérifier avant d'écrire les textes :*
- *recettes du micro-BIC : provisions et forfaits de charges inclus ou non (BOFiP, BIC, régime micro) ;*
- *délai pour compléter l'état des lieux d'entrée (article 3-2 de la loi du 6 juillet 1989 : 10 jours, et premier mois de chauffe pour le chauffage) ;*
- *délais de déclaration d'un sinistre et convention IRSI (seuils en vigueur) ;*
- *taxe sur les logements vacants : communes concernées et durée de vacance retenue en 2026.*

*Sources :*
- *loi n° 89-462 du 6 juillet 1989 (articles 3-2, 9-1, 17, 22) ;*
- *code civil (articles 1731, 1751, 1366 et 1367 sur l'écrit et la signature électroniques) ;*
- *impots.gouv.fr, « Les régimes d'imposition » et dépliant « loueurs en meublé non professionnels » ;*
- *code général des impôts (article 50-0, article 232 pour la taxe sur les logements vacants).*

## Suite donnée (version 2.14.0)

Tous les constats sont traités ; 11 tests ajoutés (219 au total). Corrigé pendant la vérification : avec la case « pas de locataire dans les 18 derniers mois », le contrôle comparait le loyer à 0 € ; la détection du dépôt ne reconnaissait que des montants exacts au centime.

| N° | Correction |
|---|---|
| B1 | Dépôt noté à part (`bail.depotRecu`) : champ « dont dépôt de garantie » à l'encaissement, fenêtre « Dépôt de garantie » sur la fiche, détection d'un paiement de l'entrée égal au dépôt ou au dépôt plus le premier loyer, avec bouton « Oui, mettre le dépôt à part » qui corrige le paiement. |
| B2 | Alerte urgente « État des lieux d'entrée manquant » (article 1731, complément dans les 10 jours) ; « fait sur papier » et catégorie « États des lieux signés » du coffre-fort. |
| B3 | « Contrat de bail à établir » parmi les éléments à réunir avant la signature ; alerte pour un bail actif sans contrat ni scan. |
| B4 | Bilan meublé : recettes charges comprises, charges payées déductibles au réel ; paragraphe propre au meublé, texte de la location vide signalé. Confirmé par impots.gouv (« loyers charges comprises »). |
| B5 | Question « marié ou pacsé ? » et nom du conjoint dans l'assistant (locataire seul) : le conjoint est enregistré comme cotitulaire. |
| B6 | Guide « Un sinistre dans le logement » ; catégorie « Sinistres » du coffre-fort. |
| B7 | Guide « Choisir un locataire » : évaluer un dossier, arnaques fréquentes. |
| B8 | Étape « Signer le bail » : signature à distance. |
| B9 | Case « pas de locataire dans les 18 derniers mois » (cochée par défaut pour une première location) qui lève l'avertissement. |
| B10 | Taxe sur les logements vacants : alerte « Bien libre » en zone tendue et guide fiscal. |
| B11 | Parcours affiché tant qu'une étape essentielle manque. |
