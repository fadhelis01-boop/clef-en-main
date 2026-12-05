# Audit « locataire » — 5 décembre 2026 (version 2.8.0)

**Point de vue.** Le locataire n'ouvre jamais l'appli. Il n'en voit que ce qu'elle produit : contrat, quittances, avis d'échéance, relances, courriers de fin de bail, et les courriels qui les accompagnent. J'ai donc fait générer les **34 modèles de documents**, avec les valeurs que les formulaires proposent par défaut. Je les ai lus comme un locataire qui connaît ses droits, puis j'ai relu le code concerné.

**Cas utilisé.** Un T2 vide à Lyon (zone tendue, encadrement), loué depuis mars 2025 à 680 € + 60 € de provision. L'aide au logement, 150 €, est versée au propriétaire (tiers payant). La caution est une personne physique. Le locataire a payé sa part jusqu'en octobre (un paiement partiel en août) et rien en novembre ni en décembre. La CAF a payé jusqu'en octobre.

Chaque constat a été observé dans un document généré, ou lu dans le code à l'endroit indiqué.

## Ce qui protège bien le locataire

- **Contrat** : il suit le contrat type et donne toutes les mentions obligatoires vérifiées. Il précise :
  - l'encadrement et le loyer du précédent locataire ;
  - les dépenses d'énergie estimées ;
  - l'absence d'honoraires ;
  - les clauses interdites de l'article 4 ;
  - la quittance gratuite ;
  - le traitement des données personnelles.
- **Révision** : le calcul est détaillé (indices, trimestres). La lettre rappelle qu'il n'y a pas d'effet rétroactif.
- **Régularisation des charges** :
  - le décompte est détaillé par nature, au prorata de la présence (297 jours) ;
  - le gardien est compté à 75 %, la TEOM sans ses frais de gestion ;
  - les justificatifs restent consultables 6 mois ;
  - le règlement en 12 mois est proposé quand la régularisation est tardive.
- **Dépôt de garantie** : la lettre rappelle les délais d'un ou deux mois et ajoute d'elle-même la majoration de 10 % par mois de retard. Le formulaire rappelle de tenir compte de la vétusté, et l'outil « Vétusté » fait le calcul.
- **État des lieux d'entrée** : il rappelle le droit de le compléter sous 10 jours, et pendant le premier mois de chauffe pour le chauffage.
- **Impayés** : la mise en demeure oriente vers le FSL, la CAF et l'ADIL, et propose un échéancier. Le délai du commandement est exact (6 semaines).
- **Travaux** : rien le samedi, le dimanche ni les jours fériés sans accord. Le loyer est réduit si les travaux durent plus de 21 jours.
- **Congé du bailleur** : la protection des locataires de plus de 65 ans aux ressources modestes est prise en compte. Le complément de loyer est interdit pour un logement classé F ou G.

## Constats

| # | Constat (observé) | Conséquence pour le locataire | Correction proposée |
|---|---|---|---|
| L1 | **En tiers payant, les courriers réclament au locataire la part de la CAF.** La 2.8.0 a corrigé les écrans, pas les documents : leurs formulaires reprennent le solde global (`c.solde`, `docs.js` lignes 512 à 550 et 622). Dans le cas testé, la relance, la mise en demeure, l'échéancier, l'information de la caution et la restitution du dépôt réclament **1 670 €**. Le locataire n'en doit que **1 370 €** : les 300 € restants sont l'aide que la CAF verse directement au propriétaire. Trois autres documents posent problème. **Signalement à la CAF** : il annonce 1 670 € comme « part restant à la charge du locataire », ce qui est inexact. **Avis d'échéance** : il ignore l'aide, demande 740 € par mois au lieu de 590 €, et ajoute un « solde antérieur » qui contient l'aide. **Attestation de paiements à jour** : elle est refusée à un locataire qui a tout payé de sa part, tant que la CAF n'a pas versé. | Le locataire est relancé et mis en demeure pour une somme qu'il ne doit pas, et sa caution aussi. Le signalement est faux, alors qu'il peut suspendre l'aide. L'échéancier lui fait signer une dette surévaluée. | Utiliser partout la part du locataire (`soldeLocataire`), en mentionnant à part l'aide CAF attendue. Sur l'avis d'échéance, ajouter une ligne « Aide au logement versée directement au bailleur : − 150 € » et afficher « Reste à votre charge ». |
| L2 | **Les paiements sont toujours imputés sur la dette la plus ancienne.** C'est la seule règle du code (`ui.js`, ligne 272). Or l'article 1342-10 du Code civil laisse d'abord le **débiteur** choisir la dette qu'il paie. La règle de la plus ancienne ne joue qu'à défaut de choix. | Un locataire paie son loyer du mois en entier mais conteste une somme ancienne, par exemple une régularisation. Le mois en cours apparaît quand même comme impayé, il n'obtient jamais sa quittance, et la dette ancienne contestée devient un « impayé du mois ». | Sur le paiement, ajouter un champ « Ce paiement règle : (automatique) / le mois de … ». L'imputation, les quittances et les relances le respectent. |
| L3 | **Quittances et avis envoyés par courriel sans l'accord du locataire.** Pour ces documents, l'envoi par défaut est le courriel (`envoi:'mail'`). Or l'article 21 de la loi de 1989 n'autorise la quittance dématérialisée qu'**avec l'accord exprès du locataire**. Rien ne recueille ni ne mémorise cet accord. | La quittance n'est pas transmise dans les formes. Le locataire sans adresse électronique fiable ne la reçoit pas. | Ajouter au bail une case « Le locataire accepte de recevoir quittances et avis par courriel », posée dans l'assistant et mentionnée au contrat. Sans cet accord, proposer d'abord l'impression ou la remise en main propre. |
| L4 | **Courriels en désaccord avec la pièce jointe.** Trois cas observés. Le courriel de quittance dit « votre quittance » alors que la pièce est un **reçu partiel**. Le courriel d'avis annonce « 740,00 € », alors que l'avis demande **2 410,00 €** avec l'arriéré. La relance écrit « loyer de octobre 2026, novembre 2026, décembre 2026 ». De plus, un reçu de **0,00 €** (« la somme de zéro euro ») peut être généré pour un mois non payé. | Message contradictoire, montant faux dans le corps du message, document absurde. | Aligner le courriel sur la pièce (reçu ou quittance, total réel). Corriger « de octobre » en « d'octobre ». Refuser le reçu quand rien n'a été payé pour le mois. |
| L5 | **La lettre de visites affirme : « Votre bail prévoit que vous laissiez visiter le logement ».** Or le contrat généré ne contient aucune clause de visite : la rubrique « Autres conditions particulières » porte « Néant ». L'accusé de réception du congé fait la même demande. | La lettre affirme une clause qui n'existe pas. Le locataire peut le contester. | Ajouter au contrat la clause permise par l'article 4 a) : visites en vue de la vente ou de la relocation, 2 heures par jour ouvrable au plus. Pour les baux qui n'ont pas cette clause, la lettre doit formuler une demande, et non invoquer le bail. |
| L6 | **Révision demandée en retard : la hausse s'applique dès le jour où la lettre est écrite.** Pour la lettre du 5 décembre, le formulaire propose une date d'effet au 5 décembre (« à partir de l'échéance du 5 décembre 2026 »). La lettre part en recommandé et le locataire la reçoit plusieurs jours plus tard, alors que l'échéance du 5 est déjà passée. | Hausse appliquée à une échéance antérieure à la réception de la demande, donc contestable. | Prendre pour date d'effet la première échéance qui suit la réception (date d'envoi + 3 jours pour un recommandé). Écrire « à compter de la réception de la présente ». |
| L7 | **Colocation : rien pour chaque colocataire pris à part.** Trois manques. Les paiements ne sont pas suivis par colocataire, donc il n'existe ni reçu ni quittance individuels, alors que la CAF et les employeurs en demandent. Ensuite, le colocataire sorti mais encore solidaire disparaît des relances et des mises en demeure. Enfin, aucun courrier ne l'informe d'une dette née pendant sa période de solidarité. | Le colocataire qui paie sa part n'a aucune preuve à son nom. Le colocataire sorti peut être poursuivi sans avoir été prévenu. | Ajouter un champ « Payé par » (colocataire) sur les paiements, et un reçu de la part payée par chacun. Pendant la solidarité, proposer le colocataire sorti comme destinataire, en copie de la relance et de la mise en demeure. |
| L8 | **La demande de justificatif « Identité des personnes occupant le logement »** ne précise pas son but. Or le bail ne peut pas interdire d'héberger des proches (article 4 de la loi de 1989). | Ingérence dans la vie privée. Le locataire peut y lire une interdiction d'héberger. | Limiter la demande au conjoint ou partenaire de PACS (cotitulaire du bail) et aux colocataires. Ajouter : « Vous restez libre d'héberger les personnes de votre choix. » |
| L9 | **La retenue provisoire pour charges de copropriété n'est pas plafonnée.** L'aide du formulaire dit « 20 % du dépôt au maximum », mais aucun contrôle ne l'impose (`docs.js`, ligne 623). | Retenue au-delà du plafond légal possible par erreur. | Refuser une valeur supérieure à 20 % du dépôt et indiquer la date limite de régularisation (un mois après l'approbation des comptes). |
| L10 | **Données personnelles : le contrat promet une durée de conservation que l'appli ne fait pas respecter.** Le contrat annonce une conservation limitée et un droit d'accès. Or rien ne rappelle d'effacer les données d'un ancien locataire une fois les délais passés, et rien ne permet de lui remettre ses données. | Données conservées indéfiniment (sur l'appareil et dans les copies). Droit d'accès difficile à satisfaire. | Alerte « Données de l'ancien locataire à effacer », 3 ans après la fin du bail (6 ans pour les pièces comptables). Bouton « Exporter les données de ce locataire ». |
| L11 | **Lettre d'accueil en tiers payant.** Elle annonce « Loyer : 740,00 € par mois » et suggère « vous pouvez faire une demande auprès de la CAF », alors que l'aide est déjà versée au propriétaire. | Le locataire ne sait pas ce qu'il doit payer : 740 € ou 590 €. | En tiers payant : « Votre part : 590 € (l'aide de 150 € m'est versée directement par la CAF) ». |
| L12 | **L'accusé de réception d'un congé en zone tendue précise « sous réserve du justificatif correspondant ».** En zone tendue, le motif tient au lieu même du logement, et le bailleur le connaît déjà. | Formule qui laisse croire au locataire que son préavis d'un mois est incertain. | Pour la zone tendue, ne pas ajouter cette réserve. La garder pour les autres motifs (mutation, santé, RSA…). |

## Ordre de correction conseillé

1. **L1** : sommes réclamées à tort, à la caution et à la CAF comprises. C'est le seul point qui peut coûter au locataire.
2. **L2, L3 et L6** : droits du locataire sur ses paiements, ses quittances et la date de révision.
3. **L4, L5, L11 et L12** : cohérence des courriers.
4. **L7** : colocation (le plus gros morceau).
5. **L8, L9 et L10** : finitions.

L'ensemble tient dans une version 2.9.0. Il faudrait des tests pour L1 (montants de chaque modèle en tiers payant), L2 (imputation choisie), L4 (reçu à 0 € refusé), L6 (date d'effet) et L9 (plafond de 20 %).

## Suite donnée (version 2.9.0, 5 décembre 2026)

Tous les points sont corrigés.

- **L1** : `detteLoc` et `horsCaf` dans les courriers. `avisCalc` pour l'avis et son courriel. Relevé de compte, attestation « à jour » et reçu partiel distinguent les deux parts.
- **L2** : champ « Ce paiement règle » (`paiement.impute`). Un paiement destiné à un mois futur n'est plus réparti sur les mois passés.
- **L3** : `bail.accordDemat` (assistant, fiche du bail, contrat). Avertissement avant l'envoi par e-mail.
- **L4** : courriels alignés sur la pièce jointe. Contrôle `valid` des modèles : pas de reçu sans paiement.
- **L5** : clause de visites au contrat (`bail.clauseVisites` posé à l'enregistrement du contrat). Lettres conditionnées.
- **L6** : `effetRevisionTardive` : première période qui commence après la réception, estimée 3 jours après l'envoi.
- **L7** : `paiement.payePar`, reçu individuel. Copie aux colocataires sortis encore solidaires.
- **L8** : demande limitée au conjoint ou partenaire et aux colocataires.
- **L9** : plafond de 20 % contrôlé.
- **L10** : export des données du locataire, rappel et effacement des coordonnées.
- **L11** : part du locataire dans la lettre d'accueil.
- **L12** : pas de réserve de justificatif en zone tendue.

17 tests ajoutés (123 en tout).

Correction en cours de route : en écrivant les tests, j'ai constaté qu'un paiement destiné à un mois futur était réparti sur les mois passés quand l'appli calculait l'état d'un mois antérieur. Il reste désormais réservé à son mois.

*Méthode reproductible : le script qui génère les 34 modèles avec les valeurs par défaut des formulaires (étape `prepare` comprise) pourrait rejoindre `tools/` pour surveiller les montants des documents à chaque publication.*
