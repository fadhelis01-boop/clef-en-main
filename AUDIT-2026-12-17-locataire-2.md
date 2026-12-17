# Audit de Clef en Main 2.16.0 du point de vue du locataire (17 décembre 2026)

## Point de vue et méthode

Je me place du côté de la personne qui **reçoit** ce que l'appli produit : le contrat, les avis, les quittances, les relances, les lettres de fin de bail et le décompte du dépôt. La question posée est simple : un locataire bien conseillé (ADIL, association de locataires) trouverait-il dans ces documents une erreur, une affirmation fausse ou une somme qu'on n'avait pas le droit de lui réclamer ?

Cas d'essai, saisi dans l'aperçu local puis effacé :

- appartement de 42 m² à Lyon 6ᵉ, en zone tendue et soumis à l'encadrement des loyers, copropriété, chauffage collectif ;
- bail vide signé le 20 février 2025 par un couple de colocataires (Sarah Martin et Yanis Haddad), avec une caution ;
- loyer de 720 € plus 60 € de provision, payé chaque mois jusqu'en octobre 2026, puis un paiement partiel de 400 € en novembre ;
- révision de mars 2026 non faite.

J'ai ouvert chacun des 41 modèles par le vrai formulaire de l'appli (valeurs proposées par défaut, préparation comprise), puis lu le document et le courriel qui l'accompagne. Ce rapport complète le premier audit locataire (`AUDIT-2026-12-05-locataire.md`), dont les douze constats ont été corrigés en 2.9.0 : je ne les reprends pas.

## Ce qui protège bien le locataire

- **Le contrat** suit le contrat type. On y trouve la zone tendue et le préavis d'un mois, les loyers de référence de l'encadrement et la régularisation annuelle des charges (décompte un mois avant, justificatifs tenus 6 mois). La clause de solidarité est limitée à 6 mois après le départ d'un colocataire et la clause résolutoire est conforme. Les clauses interdites sont rappelées, ainsi que l'accord pour recevoir les documents par e-mail, qui reste révocable.
- **L'argent** : aucune pénalité ni aucun frais de relance dans les lettres. Un paiement partiel donne lieu à un reçu et non à une quittance. Le locataire choisit le mois que son paiement règle. La part de la CAF est distinguée. La dette prescrite et les frais de procédure sont mis à part. La majoration de 10 % pour un dépôt restitué en retard est calculée automatiquement.
- **Le ton** : la première relance est courtoise, propose d'en parler et demande d'ignorer le courrier si le paiement est déjà parti. La mise en demeure cite le FSL, la CAF et l'ADIL, et chaque colocataire en reçoit un exemplaire. Le plan d'apurement prévoit une mise en demeure de 15 jours avant toute déchéance.
- **La révision tardive** n'est pas rétroactive : elle part de la réception de la lettre, et la lettre l'écrit.
- **Les travaux** : au-delà de 21 jours, la baisse de loyer est annoncée, et aucun chantier n'a lieu le samedi, le dimanche ou un jour férié sans accord.
- **L'état des lieux** rappelle au locataire son droit de le compléter dans les 10 jours, et dans le premier mois de chauffe pour le chauffage. Depuis la 2.16.0, il est signé sur place par chacun.
- **Les données personnelles** : finalité, durée de conservation et droits sont indiqués, et l'export « Données du locataire » existe.
- **La mise en demeure de quitter les lieux** n'est proposée qu'après la fin du bail et rappelle au bailleur qu'il n'a pas le droit de changer les serrures.

## Constats

| # | Constat (observé) | Conséquence pour le locataire | Correction proposée |
|---|---|---|---|
| T1 | **Renouvellement avec hausse : ni l'encadrement des loyers ni le plafond de la zone tendue ne sont appliqués.** À Lyon (encadrement), le formulaire accepte n'importe quel loyer « manifestement sous-évalué » pour peu qu'on fournisse 6 références (`plus.js`, `DOCS.renouvellement`). Or là où l'encadrement s'applique (article 140 de la loi ELAN, prolongé jusqu'en 2028), le bailleur ne peut demander une hausse que si le loyer actuel est **inférieur au loyer de référence minoré** (référence − 30 %), et sans dépasser ce minoré. Dans le cas testé, le minoré est de 441 € (15 € × 0,7 × 42 m²) : avec un loyer de 720 €, aucune hausse n'est possible. Hors encadrement mais en zone tendue, la hausse au renouvellement est plafonnée à **la moitié de l'écart** entre le loyer du voisinage et le loyer actuel (décret annuel d'évolution des loyers, régime en vigueur depuis le 1er juillet 2024). L'appli ne calcule ni ne contrôle ce plafond. | Proposition de hausse illégale envoyée en recommandé. Le locataire peut l'ignorer : son silence vaut refus, et une proposition irrégulière est nulle. Mais beaucoup de locataires paient sans le savoir, ou se sentent menacés. | Encadrement actif : afficher le loyer de référence minoré, bloquer si le loyer actuel lui est supérieur et plafonner la proposition à ce minoré. Zone tendue : demander le loyer moyen des références et plafonner à la moitié de l'écart. Ajouter au courrier une phrase disant que le silence vaut refus. |
| T2 | **Retenues sur le dépôt alors que l'état des lieux de sortie est déclaré conforme.** Avec « Conforme à l'entrée → 1 mois » et une retenue « Peinture séjour ; 300 », la lettre déduit 300 € sans rien signaler. | Retenue injustifiable : si l'état des lieux de sortie est conforme à celui d'entrée, aucune dégradation n'est prouvée (article 22). Contestation certaine devant la commission de conciliation ou le juge. | Refuser la combinaison : toute retenue pour réparations impose « Différences constatées », donc le délai de 2 mois. Rappeler aussi la vétusté et le justificatif obligatoire à chaque ligne. |
| T3 | **La mise en demeure de payer écrit toujours « Malgré mes relances »**, même quand aucune relance n'a été envoyée (cas testé : aucune relance dans l'historique). | Affirmation inexacte dans une pièce qui ira au juge. Le locataire peut le relever, et l'argument de bonne foi du bailleur s'en trouve affaibli. | Formule conditionnelle : « Malgré ma relance du … » si une relance est enregistrée, sinon « Sauf erreur, la somme de … demeure impayée ». |
| T4 | **Lettre de visites « relocation » : « Suite à votre congé… » sans congé reçu.** Le motif « Relocation (pendant le préavis) » est proposé même sans aucun congé enregistré. | Le locataire reçoit une lettre qui lui prête un congé qu'il n'a pas donné. Sans congé ni projet de vente, il n'a aucune obligation de laisser visiter. | Ne proposer « Relocation » que si un congé est enregistré (et préciser sa date dans la lettre). Sinon, seule « Vente » reste disponible, avec la mention que la visite suppose une clause au bail. |
| T5 | **Demande d'attestation d'entretien de chaudière quel que soit le chauffage.** Le modèle cite le décret n° 2009-649 alors que, dans le cas testé, le chauffage est collectif (son entretien relève du syndic et passe dans les charges). | Demande sans fondement, et double paiement possible : le locataire règle déjà cet entretien dans ses charges. | Option proposée seulement si le chauffage ou l'eau chaude est individuel au gaz ou au fioul, et formulée selon l'appareil. |
| T6 | **« Justificatif du préavis réduit » proposé pour un logement en zone tendue.** En zone tendue, le préavis d'un mois tient à la seule localisation du logement : aucun justificatif n'est dû. Le premier audit (L12) l'avait corrigé dans l'accusé de réception, pas dans la demande de justificatif. | Exigence infondée qui peut décourager le locataire d'invoquer son droit. | Masquer l'option en zone tendue, ou afficher : « En zone tendue, aucun justificatif n'est nécessaire ». |
| T7 | **Réponse à une demande de réparation : « réparation locative » sans réserve.** Pour « Fuite sous l'évier », la lettre affirme que la réparation est à la charge du locataire, sans rappeler les exceptions de l'article 7 d) (vétusté, malfaçon, vice de construction, cas fortuit ou force majeure). Pour « Moisissures », la réponse « je dois constater » ne fixe aucun délai et ne mentionne pas l'obligation de délivrer un logement décent. | Le locataire peut payer une réparation qui incombait au bailleur. Les moisissures (souvent un défaut d'aération ou d'isolation) restent sans suite. | Ajouter la réserve de l'article 7 d) à la réponse « locative ». Pour « constater », proposer une date de passage sous 15 jours et rappeler l'obligation de décence. |
| T8 | **Sommes ajoutées au compte : aucun garde-fou sur le libellé.** « Ajouter une somme due » affiche « Interdit : pénalités, frais de relance… », mais accepte « Frais de relance 15 € » ou « Pénalité de retard ». La règle qui détecte ces frais existe pourtant pour les clauses du bail (`metier.js`, ligne 295). | La somme interdite figure ensuite sur l'avis d'échéance, le relevé de compte et la mise en demeure. | Réutiliser la même règle pour bloquer l'ajout, avec le motif (article 4 p) de la loi de 1989). |
| T9 | **Pluriel oublié quand il y a plusieurs locataires** : « Sarah Martin et Yanis Haddad **est locataire** » (attestation de loyer), « locataire » au singulier dans le plan d'apurement, l'information de la caution et l'autorisation de travaux. | L'attestation part à la CAF, à l'employeur ou à un futur bailleur : un document mal accordé paraît bâclé et peut être refusé. | Accorder selon le nombre de locataires : « sont locataires », « les locataires ». |
| T10 | **Contrat en zone tendue : la mention du loyer du précédent locataire disparaît si la question est restée sans réponse.** Le contrat ne l'affiche que si un montant est saisi (`docs.js`, ligne 258). Si la case « pas de locataire depuis 18 mois » n'est pas cochée et qu'aucun montant n'est saisi, le contrat se tait. | Mention obligatoire du contrat type en zone tendue. C'est elle qui permet au locataire de vérifier que le loyer de relocation n'a pas augmenté au-delà de ce qui est permis. | Écrire « Sans objet : logement non loué dans les 18 derniers mois » quand la case est cochée. Sinon, signaler la mention comme manquante (liste « Mentions obligatoires »). |

## Ordre de correction conseillé

1. **T1** : c'est le seul cas où l'appli peut faire réclamer une hausse interdite par la loi.
2. **T2 et T8** : des sommes injustifiées pourraient être retenues ou réclamées.
3. **T3, T4 et T10** : affirmations inexactes ou mention obligatoire absente.
4. **T5, T6 et T7** : demandes sans fondement et réponses incomplètes.
5. **T9** : accords grammaticaux.

## Sources

- Hausse au renouvellement en zone tendue (moitié de l'écart) : [service-public.gouv.fr, fiche F34404](https://www.service-public.gouv.fr/particuliers/vosdroits/F34404) ; [ANIL, réévaluation du loyer au renouvellement](https://anil.org/votre-besoin/louer/le-loyer/reevaluation-du-loyer-au-renouvellement-du-bail) ; [service-public.gouv.fr, fiche F1314](https://www.service-public.gouv.fr/particuliers/vosdroits/F1314?ori=vitrine891).
- Encadrement des loyers au renouvellement (loyer de référence minoré, article 140 de la loi ELAN) : [ANIL, encadrement de l'évolution et du niveau des loyers](https://www.anil.org/index.php?id=19632) ; [courrier type de Plaine Commune pour l'action en diminution](https://plainecommune.fr/fileadmin/user_upload/Portail_Plaine_Commune/3_Services/Habitat_et_logement/Encadrement_des_loyers__Courrier_type_Action_en_diminution_de_loyer_au_renouvellement.pdf). Prolongation de l'expérimentation jusqu'au 24 novembre 2028 : loi n° 2026-1072, déjà enregistrée dans les règles de l'appli (`regles.js`).
- Loi n° 89-462 du 6 juillet 1989 : article 4 (clauses interdites), article 7 d) (réparations locatives et exceptions), article 15 (préavis réduit en zone tendue), article 17-2 (renouvellement), article 22 (dépôt de garantie).

## Suite donnée (version 2.17.0, 17 décembre 2026)

- **T1** : `plafondRenouvellement` (`plus.js`). Encadrement : hausse refusée si le loyer actuel atteint le loyer de référence minoré, plafond au minoré sinon. Zone tendue : loyer moyen des références demandé, hausse limitée à la moitié de l'écart. Contrôle `valid` à l'aperçu et à l'enregistrement. Le courrier précise que le silence du locataire vaut refus et que le bail est sinon reconduit aux conditions antérieures.
- **T2 : constat erroné, rien à corriger.** La retenue avec un état des lieux « conforme » est déjà refusée par le contrôle du modèle, à l'aperçu comme à l'enregistrement. Pendant l'audit, mon script de lecture appelait directement le générateur, sans passer par ce contrôle.
- **T3** : `introRelances` : « Malgré ma relance du … » seulement si une relance (courrier ou e-mail mensuel) a été envoyée ; sinon « Sauf erreur de ma part ».
- **T4** : motif « Relocation » proposé seulement avec un congé enregistré (`congeEnCours`) ; la lettre date le congé.
- **T5 et T6** : `appareilIndividuelCombustion` ; option « préavis réduit » masquée en zone tendue.
- **T7** : réserve de l'article 7 d) ; passage sous 15 jours et rappel de l'obligation de décence.
- **T8** : `sommeInterdite` bloque l'ajout de frais de relance, de quittance, d'envoi, de pénalités et d'amendes.
- **T9** : `plu(x, singulier, pluriel)` dans les attestations, le plan d'apurement, l'information de la caution, les autorisations et le récépissé.
- **T10** : mention obligatoire `ba_dernierLoyer` en zone tendue, champs dans « Modifier les informations », « sans objet » au contrat.

Tests automatiques : 253 réussis (10 nouveaux).
