# Audit « notaire » — 5 décembre 2026 (version 2.9.0)

**Point de vue.** Un notaire regarde un logement loué au moment où le droit de propriété est en jeu. Cela arrive dans plusieurs situations :

- une vente, que le logement soit libre ou occupé ;
- une donation ou une succession ;
- un partage d'indivision ;
- une SCI ;
- un démembrement de propriété ;
- un congé pour vendre, qui vaut offre de vente.

Il vérifie ensuite trois choses :

- que les actes sont **valables**, c'est-à-dire signés par les bonnes personnes, notifiés aux bonnes personnes et dans les délais ;
- que les pièces sont **opposables** (dates de réception, preuves) ;
- que les comptes entre parties sont **justes** : dépôt, loyers, impayés, plus-value.

**Méthode.**

- J'ai généré les congés et l'état locatif, puis relu le code des congés, des propriétaires, des diagnostics, de la fiscalité et du coffre à documents.
- J'ai testé dans le moteur de calcul les cas limites suivants : congé après la date limite, indivision, achat d'un logement occupé.
- Chaque constat ci-dessous a été observé dans un document généré ou mesuré dans le code, à l'endroit indiqué.

## Ce qui tient au regard d'un notaire

- **Congé pour vendre** :
  - prix et conditions ;
  - offre valable 2 mois, ou 4 mois en cas de prêt ;
  - reproduction intégrale des cinq premiers alinéas de l'article 15-II, dans la version en vigueur depuis 2023 ;
  - en location meublée, pas de droit de préemption.
- **Congé pour reprise** :
  - bénéficiaire et lien de parenté ;
  - caractère réel et sérieux de la reprise ;
  - protection des locataires de plus de 65 ans aux ressources modestes ;
  - rappel des sanctions du congé frauduleux.
- **Contrat** :
  - bail de 6 ans pour un bailleur société hors SCI familiale ;
  - une ligne de signature par indivisaire ;
  - autant d'originaux que de parties ;
  - acte de cautionnement conforme à l'article 2297 du Code civil, avec remise d'un exemplaire du bail à la caution.
- **Diagnostics** : la validité est contrôlée, y compris la fin des DPE antérieurs au 1er juillet 2021. Le constat plomb est exigé avant 1949.
- **État locatif** : il existe et n'expose pas les données personnelles des locataires. Il est cependant incomplet (voir N9).

## Constats

| # | Constat (observé ou mesuré) | Risque | Correction proposée |
|---|---|---|---|
| N1 | **L'appli propose un congé alors que le délai est dépassé.** `dateLimiteCongeBailleur` renvoie toujours le terme en cours. Mesure sur un bail du 10 mars 2025 : le 20 septembre 2027 et encore le 15 janvier 2028, l'appli propose un congé pour le 9 mars 2028, alors que la date limite était le 10 septembre 2027. Le formulaire affiche seulement « délai très court ». À l'enregistrement, `after()` met le bail **en préavis** avec une fin au 9 mars 2028. | Congé tardif, sans effet pour ce terme. Pendant ce temps, l'appli tient le bail pour terminé : alertes de départ, état des lieux de sortie, dépôt de garantie. Le bailleur croit le logement libéré pour une vente ou une reprise qui ne peut pas se faire. | Une fois la date limite passée, proposer le **terme suivant** (3 ans ou 1 an plus tard), avec sa propre date limite. Refuser l'enregistrement d'un congé pour un terme dont le délai est dépassé. |
| N2 | **La date de réception du congé n'est pas enregistrée.** Le journal d'envoi garde la date d'envoi et le numéro de suivi, jamais la date de l'avis de réception, de la signification ou de l'émargement. Or le délai de 6 mois (ou de 3 mois) se compte à partir de la **réception**. | Rien ne prouve dans le dossier que le congé est valable. L'appli met le bail en préavis dès la création du document, avant même son envoi. | Champ « Reçu par le locataire le » pour le recommandé, la signification et la remise en main propre. Le bail ne passe en préavis qu'une fois cette date notée. Alerte si la réception est postérieure à la date limite. |
| N3 | **Le conjoint ou partenaire de PACS du locataire est ignoré.** Le bail n'a aucun champ pour lui. Le congé, la mise en demeure et la demande de commandement ne visent que les signataires. Or, selon l'article 9-1 de la loi de 1989, une notification n'est opposable au conjoint ou partenaire que si le bailleur ignorait son existence. Le conjoint est cotitulaire du bail de plein droit (article 1751 du Code civil). | Congé inopposable au conjoint dont le bailleur connaissait l'existence. Le bail continue avec lui. | Champ « Conjoint ou partenaire de PACS connu du bailleur » (nom, et adresse s'il est différent). Un exemplaire **séparé** à son nom pour le congé, la mise en demeure et la demande de commandement. |
| N4 | **La notice de l'arrêté du 13 décembre 2017 n'est pas fournie.** Le congé écrit « Vous trouverez jointe la notice… », mais l'appli ne la produit pas. Elle renvoie seulement à Légifrance. | Notice oubliée, donc congé contestable, alors que la lettre affirme qu'elle est jointe. | Joindre la notice en annexe du congé, comme l'article 15-II. Son texte officiel doit d'abord être relevé sur Légifrance et daté dans `regles.js`. |
| N5 | **Achat d'un logement occupé : les délais spéciaux sont affichés mais pas calculés.** Le formulaire de congé les rappelle : congé pour vendre au terme seulement si ce terme tombe plus de 3 ans après l'achat, congé pour reprise effectif au plus tôt 2 ans après l'achat. Mais aucune **date d'acquisition** n'est saisie, et le calcul les ignore. De plus, le guide « Je veux vendre » se contredit : il écrit « congé pour vente impossible avant le terme du premier renouvellement », sans la condition des 3 ans. | Congé nul. Le guide mal formulé fait renoncer à tort à un congé valable. | Champ « Date d'acquisition » sur le logement, appliqué au calcul du congé. Corriger le guide. |
| N6 | **Indivision et couple propriétaire : identité et signatures.** **(a)** Le formulaire suggère d'écrire « M. et Mme Martin » dans le nom de la société ou des indivisaires. Or `nomBailleur` ignore ce champ pour une indivision : mesuré, il renvoie **« — »**. Ce tiret apparaît en en-tête, sur les quittances et dans les signatures. **(b)** Les courriers, dont le congé pour vendre, n'ont qu'une ligne de signature. Or un congé qui vaut offre de vente est un acte de disposition : il demande l'unanimité des indivisaires (article 815-3 du Code civil) et l'accord des deux époux pour un bien commun (article 1424). | Documents sans nom de bailleur. Offre de vente signée par un seul propriétaire, donc contestable par les autres. | Utiliser le nom de l'indivision ou la liste des indivisaires dans `nomBailleur`. Mettre une ligne de signature par indivisaire sur les congés et les offres. Pour une personne seule, demander si le bien est commun avec un conjoint, et prévoir alors sa signature sur le congé pour vendre. |
| N7 | **Société : congé pour reprise mal encadré.** Le congé pour reprise est proposé quel que soit le bailleur. Or la loi (article 13) le réserve, pour une personne morale, à la **SCI familiale**, au profit d'un **associé**. Les choix de bénéficiaire (« Moi-même », conjoint, ascendant, descendant) ne prévoient pas l'associé. | Congé pour reprise nul pour une société non familiale. Bénéficiaire mal désigné pour une SCI familiale. | « Autre société » : motif de reprise indisponible. SCI familiale : bénéficiaire « associé (nom, degré de parenté) ». |
| N8 | **Vente du logement occupé, donation, succession : rien pour changer de bailleur.** Le seul moyen est de changer le propriétaire sur la fiche du logement. Toute l'histoire du bail passe alors sous le nouveau nom : compte, impayés antérieurs, dépôt. Aucun courrier n'informe le locataire. La loi met la restitution du dépôt à la charge du **nouveau** bailleur (article 22). Les impayés antérieurs restent dus au vendeur, sauf stipulation de l'acte. | Comptes faux entre vendeur et acquéreur. Locataire qui continue de payer l'ancien propriétaire. Quittances émises au mauvais nom. | Parcours « Changement de propriétaire » : date de la mutation, nouveau bailleur (acquéreur, donataire, héritiers ou « succession de… »), arrêté du compte du vendeur, dépôt transféré, lettre d'information au locataire (nouveau bailleur et nouvelles coordonnées de paiement). Le bail continue (même date anniversaire, même indice). |
| N9 | **État locatif et dossier de vente incomplets.** L'en-tête de l'état locatif reprend toujours le **premier** propriétaire, même si les logements appartiennent à plusieurs (une SCI et vous). Les impayés y incluent l'aide CAF attendue. Il manque, pour chaque bail : la date et l'indice de la dernière révision, un congé ou préavis en cours, les garanties (caution, Visale), le tiers payant, une procédure en cours, le complément de loyer. Enfin, rien ne réunit les pièces que demande le notaire : bail et avenants, état des lieux d'entrée, acte de caution, diagnostics, dernière régularisation, relevé de compte, montant du dépôt. | Questionnaire du notaire rempli à la main, avec un risque d'omission : un congé en cours ou une procédure non déclarés engagent la responsabilité du vendeur. | État locatif par propriétaire, complété des données manquantes. Bouton « Dossier pour le notaire » sur le logement : un PDF qui réunit ces pièces, plus les fichiers du coffre. |
| N10 | **LMNP : la plus-value à la revente n'est pas signalée.** La simulation fiscale explique que l'amortissement rend souvent le résultat nul. Elle ne dit pas que, depuis la loi de finances pour 2025 (cessions à compter du 15 février 2025), **les amortissements déduits sont réintégrés dans le calcul de la plus-value**. Les résidences de services sont exceptées. | Décision de vente prise sans voir la hausse de l'impôt sur la plus-value. | Avertissement dans la simulation LMNP et dans le guide fiscal, avec une règle datée dans `regles.js`. |
| N11 | **Démembrement de propriété : rien n'est prévu.** Le propriétaire ne peut pas être déclaré « usufruitier ». Pourtant le bail doit le préciser, l'usufruitier déclare les loyers, et le bail se poursuit avec le nu-propriétaire à l'extinction de l'usufruit. | Bail et état locatif qui désignent mal le bailleur, situation fréquente après une donation. | Qualité « usufruitier » du bailleur, avec le nom du nu-propriétaire. Mention dans le contrat et l'état locatif. |
| N12 | **Décès du locataire ou du bailleur : un guide, aucune démarche.** Après le décès du locataire, l'appli n'aide ni au transfert du bail (article 14 : qui reprend, à quelle date) ni à la résiliation, avec le compte arrêté et le dépôt rendu à la succession. Le décès du bailleur rejoint N8. | Quittances au nom du défunt, dépôt restitué à la mauvaise personne. | « Le locataire est décédé » : transfert à un bénéficiaire de l'article 14 (avenant) ou fin du bail à la date du décès, puis restitution du dépôt à la succession. |
| N13 | **Bail notarié : jamais évoqué.** Un bail ou un cautionnement reçu par un notaire vaut titre exécutoire pour le paiement. Le bailleur peut alors faire saisir sans jugement ; l'expulsion reste réservée au juge. | Option utile au bailleur en cas de risque d'impayé, ignorée. | Une ligne dans les guides « Mettre en location » et « Impayés ». |

## Ordre de correction conseillé

1. **N1, N2, N3 et N4 : validité des congés.** Ce sont les seuls points qui peuvent annuler une vente ou une reprise.
2. **N6 et N7 : qui signe**, et le nom du bailleur affiché « — ».
3. **N5 et N8 : achat d'un logement occupé et changement de propriétaire.**
4. **N9 et N10 : dossier du notaire et plus-value.**
5. **N11, N12 et N13.**

L'ensemble tient dans une version 2.10.0, avec des tests pour N1 (terme suivant après la date limite), N2 (préavis seulement après réception), N5 (règles des 3 et 2 ans), N6 (nom de l'indivision, une signature par indivisaire), N7 (reprise refusée à une société non familiale) et N8 (dépôt transféré, impayés antérieurs au vendeur). Il faudra, en plus, relever sur Légifrance le texte officiel de la notice de 2017 (N4).

*Les sources légales citées : loi n° 89-462 du 6 juillet 1989 (articles 9-1, 13, 14, 15, 22), Code civil (articles 815-3, 1424, 1751), arrêté du 13 décembre 2017, loi de finances pour 2025. Elles sont à revérifier au moment de corriger, en particulier N10.*

## Suite donnée (version 2.10.0, 5 décembre 2026)

Tous les points sont corrigés.

- **N1** : `dateLimiteCongeBailleur` vise l'échéance suivante dès que la date limite de l'échéance en cours est passée, et le signale dans le formulaire et sur la fiche du bail. Le calcul de la date limite suit désormais la notice de 2017 et l'article 641 du code de procédure civile : même quantième, ou dernier jour du mois quand le terme tombe un dernier jour (terme le 30 juin, congé reçu au plus tard le 31 décembre). L'ancien calcul donnait un jour de trop (le 1er janvier dans cet exemple, le 10 septembre au lieu du 9 pour le bail du 10 mars).
- **N2** : enregistrer le congé ne met plus le bail en préavis. La fenêtre « Envoyer » du congé contient un champ « Reçu par le locataire le » (la remise en main propre le remplit d'elle-même). Le bail passe en préavis seulement si la réception est dans le délai ; sinon, l'appli explique que le bail est reconduit. Deux alertes : congé sans date de réception, congé reçu hors délai.
- **N3** : fiche du bail, rubrique « Conjoint ou partenaire du locataire ». Quand elle est remplie, le congé et la mise en demeure contiennent un second exemplaire à son nom, et la demande au commissaire de justice lui fait signifier le commandement.
- **N4** : nouveau fichier `js/notice2017.js` : la notice de l'arrêté du 13 décembre 2017 recopiée de Légifrance, version consolidée en vigueur depuis le 1er janvier 2020, avec le rectificatif « trois ans » du 27 janvier 2018. Les tests vérifient son empreinte SHA-256 (`9895800d…`). Elle est imprimée en annexe des congés pour vente et pour reprise en location vide, après les cinq alinéas de l'article 15-II pour une vente. Les coquilles du texte officiel (« 30 0000 € », adresses coupées) sont gardées telles quelles.
- **N5** : fiche du logement, rubrique « Propriété » : date et origine de l'acquisition. Pour un logement acheté occupé en location vide, l'appli applique la règle des 3 ans (vente au terme de la première reconduction) et celle des 2 ans (date d'effet de la reprise reportée et écrite dans la lettre). Les deux exemples de la notice sont dans les tests. La phrase fausse du guide « vendre ou récupérer » est corrigée.
- **N6** : `nomBailleur` affiche la dénomination de l'indivision ou la liste des indivisaires. Le congé porte une signature par indivisaire, celle de l'autre époux pour vendre un bien commun et celle du nu-propriétaire pour vendre un bien en usufruit.
- **N7** : une société autre qu'une SCI familiale ne voit plus le motif « reprise », et l'enregistrement est refusé. Pour une SCI familiale, le bénéficiaire est un associé. L'adresse du bénéficiaire est demandée et obligatoire.
- **N8** : courrier « Changement de propriétaire » (vente, donation, succession, apport). Il produit la lettre au locataire, signée du nouveau propriétaire et, sauf succession, de l'ancien. La lettre rappelle que le bail continue, à qui payer, le solde arrêté à la date de l'acte et la restitution du dépôt par le nouveau propriétaire. L'appli rattache ensuite le logement et le bail au nouveau propriétaire, garde une trace de la mutation et date l'acquisition.
- **N9** : l'état locatif sort une feuille par propriétaire. Pour chaque logement, il indique la dernière révision et l'indice, le complément de loyer, les garanties, l'aide versée au bailleur, la part due par le locataire, la part attendue de la CAF/MSA, le congé ou le préavis. Il donne aussi les totaux. Nouveau « Dossier pour le notaire » par logement : propriétaire et origine de propriété, logement, diagnostics, bail, compte, courriers et procédures, liste des pièces à remettre.
- **N10** : règle datée `lmnpReintegrationAmortissements` (ventes depuis le 15 février 2025). Avertissement dans la simulation meublée au réel, dans le guide fiscal et dans les nouveautés réglementaires.
- **N11** : le bail mentionne que le bailleur est usufruitier, avec le nom du nu-propriétaire. L'information figure aussi dans l'état locatif et le dossier pour le notaire.
- **N12** : courrier « Décès du locataire » avec trois issues :
  - le bail continue avec l'autre titulaire ;
  - il est transféré à un proche (article 14), et le locataire est remplacé ;
  - il est résilié : la lettre va aux héritiers ou au notaire, et le dépôt est restitué à la succession.
- **N13** : le guide des impayés et la carte « Trouver un locataire » expliquent ce qu'apporte un bail ou un cautionnement notarié (titre exécutoire).

30 tests ajoutés pour cette version (151 tests en tout). Le test existant de la date limite de congé attend désormais le 9 septembre 2027, conformément à la notice.

Sources revérifiées : Légifrance (arrêté du 13 décembre 2017, JORFTEXT000036236664, version consolidée) pour N1, N4 et N5. Pour N10 : loi de finances pour 2025 n° 2025-127, article 84, qui modifie l'article 150 VB du code général des impôts (ventes depuis le 15 février 2025).
