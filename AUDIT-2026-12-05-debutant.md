# Audit « propriétaire débutant » — 5 décembre 2026 (version 2.6.1)

Méthode : appareil vierge, écran de téléphone (548 px). J'ai suivi le chemin qu'un premier propriétaire prend sans lire la notice : « Commencer », mes coordonnées, mon logement (un studio de 28 m², 8 rue Garibaldi, 69006 Lyon), puis l'assistant de bail jusqu'au bout et « Le bail est signé ». J'ai rempli le strict minimum, comme quelqu'un de pressé. Chaque constat ci-dessous a été observé dans l'appli, pas déduit du code. Les données de test ont été effacées ensuite.

## Ce qui tient bien

- L'accueil vide est clair : trois portes d'entrée, un guide « Je loue pour la première fois » et la promesse que les données restent sur l'appareil.
- Le parcours « Ma première location » (16 étapes) donne l'ordre de marche, avec un bouton d'action à chaque étape.
- L'assistant de bail pose une question par écran, explique le meublé (liste du décret), la durée réduite et la garantie, et calcule le plafond du dépôt de garantie.
- Le propriétaire ne peut pas déclarer le bail signé sans certifier la décence (ajouté en 2.5.4).
- Le stockage est demandé en mode persistant (`navigator.storage.persist`), et l'absence de copie de sécurité est signalée en tête de l'accueil.

## Angles morts constatés

### P0 : le bail produit peut être faux ou incomplet sans que le débutant le sache

| # | Constat (observé) | Conséquence pour le propriétaire | Correction proposée |
|---|---|---|---|
| D1 | **Zone tendue laissée sur « Je ne sais pas » à Lyon.** L'appli reconnaît le code postal 69006 comme soumis à l'encadrement des loyers, mais n'en déduit pas la zone tendue. Or l'encadrement n'existe que dans les communes en zone tendue. Le bail imprimé indique alors un **préavis de trois mois**, alors que la loi impose un mois. L'assistant n'a pas non plus demandé le loyer de l'ancien locataire (règle de relocation). | Clause illégale dans le contrat, loyer de relocation non contrôlé. Le locataire peut partir avec un mois de préavis et contester le loyer. | Cocher « zone tendue : oui » dès qu'une ville encadrée est reconnue. Si la zone reste inconnue, la vérification finale doit la signaler comme point à régler avant de créer le bail. |
| D2 | **Encadrement sans valeurs.** L'étape « Loyer » affiche « Plafond : ? €/m² × 28 m² = 0,00 € » sans champ pour saisir le loyer de référence. Le bail imprime ensuite « loyer de référence 0,00 €/m², loyer de référence majoré 0,00 €/m² ». Le loyer de 650 € (23,2 €/m²) n'a été comparé à rien. | Mention obligatoire fausse dans le contrat. Un loyer au-dessus du plafond est à rembourser, et l'amende administrative peut atteindre 5 000 €. | Ajouter les deux champs (référence, référence majorée) à l'étape « Loyer », avec le lien vers la carte officielle. Bloquer « Suivant » tant qu'ils sont vides dans une ville encadrée. |
| D3 | **Le contrat de bail échappe au contrôle des mentions (2.6.1).** Il est créé directement à la fin de l'assistant (`direct:true`), sans passer par l'encadré « Mentions obligatoires ». Le bail sorti porte « Classe énergie — ». | Le document le plus important est le seul à ne pas être vérifié. | Dans le cas du bail, afficher l'encadré des mentions avant d'enregistrer le contrat, avec les boutons « compléter ». |
| D4 | **« Le bail est signé » est accepté sans DPE, sans état des risques (ERP), sans acte de caution.** Ces manques sont classés « à vérifier », pas « bloquants ». La vérification finale conclut même « **Aucun point bloquant** ». | Le DPE et l'ERP sont des annexes obligatoires du bail, et le DPE conditionne le droit de louer (classe G interdite depuis 2025). Le débutant lit « aucun point bloquant » et signe. | Rendre bloquants à la signature : DPE (classe et date), ERP de moins de 6 mois, acte de caution si une caution est prévue. Le propriétaire pourrait passer outre seulement en confirmant explicitement. Remplacer « Aucun point bloquant » par « 5 points à régler avant la signature » quand il y en a. |
| D5 | **Caution fantôme.** L'assistant accepte une caution sans adresse. L'acte de cautionnement n'est ni préparé ni rappelé, alors que le parcours dit que l'assistant « prépare l'acte de caution ». | Sans acte écrit portant la mention manuscrite, la caution est nulle. Le propriétaire croit être garanti et ne l'est pas. | Rendre l'adresse de la caution obligatoire dans l'assistant. Préparer l'acte de caution juste après le contrat. Ajouter une étape « Faire signer l'acte de caution » au parcours, cochée quand l'acte existe. |

### P1 : le débutant croit avoir fini alors que non

| # | Constat | Conséquence | Correction proposée |
|---|---|---|---|
| D6 | La fiche « Vos coordonnées » s'enregistre **sans code postal ni ville** (seule l'adresse est exigée). Le champ « SIREN / SIRET (société ou loueur meublé) » s'affiche aussi pour un particulier, sans explication. | En-tête et bail sans adresse complète du bailleur, alors que c'est une mention obligatoire. Le débutant se demande s'il doit un SIRET. | Rendre le code postal et la ville obligatoires. Pour un particulier, n'afficher le SIRET qu'en cas de location meublée, avec « obligatoire pour le meublé (LMNP), sinon laissez vide ». |
| D7 | Le parcours coche automatiquement « Publier l'annonce » et « Choisir le locataire et sa garantie » dès que le bail est créé, même sans annonce. | Faux sentiment de progression (5/16 sans aucun diagnostic). | Les cocher seulement si le propriétaire l'a indiqué, ou les marquer « sautée » au lieu de « fait ». |
| D8 | L'accueil, rubrique « À faire », ne cite que la copie de sécurité, le bail à finaliser et l'assurance PNO. Il ne dit rien du DPE, de l'ERP, de la zone tendue, de l'encadrement ni de la caution. | Les vrais risques n'apparaissent pas là où le débutant regarde. | Reprendre dans « À faire » les points bloquants de D1 à D5 (une ligne chacun, avec bouton « compléter »). |

### P2 : conseils qui peuvent induire en erreur

| # | Constat | Conséquence | Correction proposée |
|---|---|---|---|
| D9 | Le Bilan, **avec 0 € de loyers**, conclut « Le réel semble plus avantageux cette année ; l'option est irrévocable 3 ans ». La comparaison ne repose que sur les 20 € de frais de gestion forfaitaires. | Un débutant peut opter pour le réel (3 ans d'engagement) à cause d'un calcul vide. | Ne comparer les régimes que s'il y a des loyers et au moins une dépense saisie. Sinon, afficher « saisissez vos loyers et dépenses pour comparer ». |
| D10 | Le Bilan cite un plafond de déficit foncier de 10 700 €, sans mentionner le plafond majoré (21 400 €) prévu pour certains travaux de rénovation énergétique. | Information incomplète pour qui fait des travaux. | Ajouter une ligne d'aide renvoyant vers impots.gouv.fr. À vérifier avant publication : conditions et années de paiement concernées. |

## Ordre de correction conseillé

1. D1 et D2 : déduire la zone tendue et saisir l'encadrement dans l'assistant. Ce sont les deux erreurs qui partent imprimées dans le contrat.
2. D3, D4 et D5 : contrôle des mentions sur le bail, signature bloquée sans DPE, ERP ni acte de caution, et acte préparé automatiquement.
3. D6 à D8 : fiche du propriétaire, parcours honnête, « À faire » complet.
4. D9 et D10 : garde-fous du Bilan.

Tout cela tient dans une version 2.7.0 : une seule passe sur l'assistant, le parcours, l'accueil et le Bilan, avec des tests pour chaque point.

## Suite donnée

Les dix constats (D1 à D10) sont corrigés dans la version 2.7.0, publiée le 5 décembre 2026. Chaque correction a été vérifiée en refaisant le même parcours dans l'appli : le bail sort avec un préavis d'un mois, les plafonds saisis et le DPE renseigné, la signature est refusée tant que l'acte de caution manque, et le Bilan ne donne plus de conseil sans chiffres.
