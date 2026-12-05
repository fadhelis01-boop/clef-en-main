# Audit du 5 décembre 2026 : l'appli vue par un juge des contentieux de la protection

Version auditée : 2.10.1.

Question posée : si un bailleur arrive à l'audience avec les pièces produites par l'appli, qu'est-ce que le juge retient, qu'est-ce qu'il écarte, et sur quoi le locataire (ou son avocat) peut-il gagner ?

## Méthode

Le juge examine quatre types de dossiers :
- l'impayé avec demande de résiliation et d'expulsion ;
- la contestation d'un congé ;
- la restitution du dépôt de garantie ;
- les charges et la décence du logement.

Pour chacun, j'ai relu les modèles de courriers, l'état des lieux, le relevé de compte et les guides de l'appli. J'ai ensuite **mesuré** les cas douteux sur un bail de test signé le 15 décembre 2018 (script `mesure_juge.js`, chargé comme les tests automatiques). Les constats ci-dessous en reprennent les résultats chiffrés.

## Ce qui tient

Ces points résistent à l'examen :
- Aucune pénalité, aucun frais de relance ni de quittance ne peut être ajouté au compte. Les clauses interdites des conditions particulières sont repérées (article 4 de la loi du 6 juillet 1989).
- L'acte de cautionnement indique le loyer, les conditions de révision, le plafond et la durée. Il reproduit l'avant-dernier alinéa de l'article 22-1, et la caution recopie elle-même sa mention.
- Les lettres rappellent que le commandement doit être dénoncé à la caution dans les quinze jours.
- Les paiements sont imputés sur les dettes les plus anciennes, sauf si le locataire désigne le mois qu'il règle.
- Depuis la 2.9.0, l'aide au logement attendue de la CAF n'est plus réclamée au locataire.
- La révision du loyer n'est pas rétroactive.
- Le congé du bailleur part de la date de réception, contient la notice de 2017 et vise la bonne échéance (2.10.0).
- Le guide rappelle la trêve hivernale, ainsi que l'interdiction de changer les serrures ou de couper l'eau.
- L'état des lieux d'entrée rappelle le droit du locataire de le compléter dans les 10 jours.
- La régularisation tardive des charges peut être étalée sur 12 mois (article 23).

## Constats

| N° | Constat (mesuré) | Ce que le juge en fait | Correction proposée |
|---|---|---|---|
| J1 | **Délai du commandement faux pour les baux signés avant le 27 juillet 2023.** L'appli applique 6 semaines à tous les baux. Mesure sur un bail signé le 15/12/2018 : la mise en demeure annonce « dans les 6 semaines suivant ce commandement », et le contrat réimprimé indique « six semaines ». Or, selon l'avis de la Cour de cassation du 13 juin 2024 (n° 24-70.002), la loi du 27 juillet 2023 ne s'applique pas aux baux en cours : pour eux, le délai reste de **deux mois**. Le référentiel stocke en plus l'ancien délai sous la forme « 8 semaines », qui n'est pas égal à deux mois. | Le bailleur, mal informé, fait assigner trop tôt. Le juge refuse de constater la résiliation : la clause n'était pas acquise. Un commandement qui annonce un délai inexact est en outre exposé à la nullité. | Délai calculé selon la date de signature du bail, exprimé en « deux mois » ou « six semaines ». Le corriger dans le contrat, la mise en demeure, le guide et la lettre au commissaire de justice, qui doit connaître la date du bail. |
| J2 | **Dettes prescrites réclamées.** Mesure : sur 62 200 € de dette, 37 700 € correspondent à des échéances de plus de 3 ans. Ils figurent sans distinction dans la mise en demeure, la demande au commissaire, l'appel de la caution et le signalement à la CAF. | Si le locataire ou la caution soulève la prescription (article 7-1), le juge écarte toute la part de plus de 3 ans. La demande perd sa crédibilité, et le commandement est discuté. | Isoler la part de plus de 3 ans et la retirer des montants proposés par défaut, avec un avertissement. Alerter avant que les échéances anciennes ne se prescrivent. |
| J3 | **Des sommes qui ne sont pas des loyers sont présentées comme des « loyers et charges ».** Mesure : une somme ajoutée « Remplacement de la porte dégradée, 450 € » entre dans le montant de la mise en demeure, qui parle de « loyers et charges impayés ». Elle entre aussi dans le commandement visant la clause résolutoire. | La clause résolutoire ne joue que pour le loyer, les charges et le dépôt (article 24). Une réparation n'est pas couverte. Le juge recalcule, et un décompte mélangé affaiblit tout le dossier. | Classer chaque somme ajoutée : régularisation de charges, réparation locative, autre. Le montant visé par la clause n'en retient que les sommes locatives, les autres figurent sur une ligne séparée. |
| J4 | **Rien n'est prévu après le jugement.** L'appli n'a pas de statut « bail résilié par jugement » ou « occupant sans droit ni titre », pas d'indemnité d'occupation, et pas de suivi des délais de paiement accordés par le juge. Les quittances restent intitulées « quittance de loyer », et les alertes de révision ou de congé continuent. | Après la résiliation, le juge fixe une indemnité d'occupation, pas un loyer. Remettre des « quittances de loyer » donne au locataire un argument : il soutiendra qu'un nouveau bail a été accepté. Si le juge a accordé des délais, la clause est suspendue tant qu'ils sont respectés, ce que l'appli ignore. | Ajouter un écran « Décision du juge », avec la date, la résiliation ou la suspension, les délais accordés et l'indemnité. Les documents deviennent alors « reçus d'indemnité d'occupation », et un échéancier judiciaire est suivi. Prévoir les étapes de l'expulsion : commandement de quitter les lieux, délai de deux mois, trêve, concours de la force publique. |
| J5 | **Le guide des impayés omet des étapes que le juge contrôle.** Mesure : pas de mention du préfet. Il manque : <br>- la notification de l'assignation au préfet au moins six semaines avant l'audience (article 24 III) ; <br>- la saisine de la CCAPEX deux mois avant l'assignation, pour un bailleur société autre qu'une SCI familiale (article 24 II) ; <br>- les délais de paiement jusqu'à 3 ans, accordés au locataire qui a repris le paiement du loyer courant ; <br>- le diagnostic social et financier ; <br>- les voies pour la seule dette : injonction de payer, ou procédure simplifiée pour les petites créances jusqu'à 5 000 €. | Une assignation non notifiée au préfet dans le délai est irrecevable. Le bailleur perd des mois. | Compléter le guide et ajouter une liste « Avant l'audience » datée à partir de l'assignation. Les délais sont à revérifier au moment de corriger. |
| J6 | **Frais présentés comme dus par le locataire.** La relance ferme écrit : « ce qui entraînerait des frais à votre charge ». La demande au commissaire indique « Frais à avancer, récupérables sur le locataire ». | Les frais de recouvrement amiable restent à la charge du créancier (article L. 111-8 du code des procédures civiles d'exécution). Le coût du commandement n'est mis à la charge du locataire que si le juge l'inclut dans les dépens. Le juge peut y voir une pression indue. | Retirer la menace de la relance. Écrire « le juge peut mettre ces frais à la charge du locataire au titre des dépens ». |
| J7 | **Relevé de compte peu lisible pour le juge.** Mesure : une seule ligne par mois, « Loyer janvier 2019 = 650 € », qui mêle loyer et provision pour charges. Les régularisations ne sont pas distinguées, et rien n'indique les provisions jamais régularisées. | Le juge demande un décompte détaillé : loyer, charges, autres sommes. Il déduit les provisions qui n'ont pas été justifiées par une régularisation annuelle. Un relevé global sera contesté poste par poste. | Colonnes séparées : loyer, provisions, régularisations, autres sommes, part de la CAF. Marquer la part prescrite. Signaler les exercices de charges non régularisés. |
| J8 | **Retenue sur le dépôt sans état des lieux de sortie.** Mesure : une retenue de 300 € pour « trou dans le mur » est acceptée alors que l'état des lieux est déclaré « conforme à l'entrée ». Elle est aussi acceptée sans aucun état des lieux de sortie enregistré. | Sans dégradation constatée par un état des lieux de sortie comparé à l'entrée, aucune retenue ne tient (article 22 de la loi de 1989, article 1731 du code civil). Le juge ordonne la restitution et la pénalité de 10 % du loyer par mois de retard. | Refuser une retenue pour réparation si l'état des lieux est « conforme », et prévenir quand aucun état des lieux de sortie n'est enregistré. |
| J9 | **État des lieux : pas de procédure quand le locataire est absent ou refuse.** Le document imprime toujours « Établi contradictoirement entre les parties ». Aucun parcours ne prévoit le recours au commissaire de justice. | Si l'état des lieux n'est pas contradictoire, il ne vaut pas. Le bon chemin est l'article 3-2 : constat par commissaire de justice, parties convoquées au moins 7 jours avant par lettre recommandée, coût partagé par moitié. Sinon, le juge écarte le document. | Ajouter une case « Locataire absent ou refusant de signer ». Elle remplace la mention par un avertissement et propose la lettre de convocation et la demande de constat au commissaire. |
| J10 | **Les paiements se modifient sans trace.** Date et montant d'un paiement se changent sans historique. Une suppression va à la corbeille pendant 30 jours, même si une quittance a déjà été remise pour ce mois. | Un décompte que son auteur peut modifier pèse peu face au relevé bancaire du locataire. Une quittance remise prouve le paiement (article 1353 du code civil), même si l'appli dit le contraire. | Journal des modifications : date, ancienne valeur, nouvelle valeur. Avertir, voire bloquer, quand une quittance existe pour le mois touché. |
| J11 | **Congé pour motif légitime et sérieux : texte libre, sans exigence.** N'importe quelle phrase est acceptée. | Le juge exige des faits précis, datés et suffisamment graves ou répétés, déjà reprochés au locataire. Un motif vague rend le congé nul. | Formulaire guidé : faits, dates, courriers déjà envoyés (choisis parmi les mises en demeure enregistrées). Avertir si aucun manquement antérieur n'est documenté. |
| J12 | **Pas de dossier pour l'avocat ou le juge.** L'appli ne sait pas rassembler les pièces d'un contentieux, chacune avec sa date d'envoi et son numéro de recommandé : bail, avenants, états des lieux, relevé détaillé, relances, mise en demeure, signalement à la CAF, information de la caution, échéancier. | L'avocat ou le greffe reçoit des pièces éparses, sans preuve d'envoi rattachée. | Bouton « Dossier contentieux » sur le bail, avec un bordereau de pièces numérotées et le journal des envois et réceptions. |
| J13 | **Date des courriers.** Une lettre porte la date de sa création, même si elle est envoyée des semaines plus tard. Le journal des envois est déclaratif. | Le juge retient la date de réception, pas celle de la lettre. Un écart important entre la date de la lettre et celle de l'envoi peut fragiliser un délai ou un décompte arrêté « à ce jour ». | Proposer de mettre la lettre à la date du jour au moment de l'envoi, comme pour la révision, et noter le numéro de recommandé. |
| J14 | **Défaut d'assurance du locataire : la lettre ne donne pas les suites.** La demande d'attestation ne mentionne ni le commandement d'un mois prévu par la clause résolutoire, ni la possibilité pour le bailleur de souscrire l'assurance pour le compte du locataire, un mois après une mise en demeure (article 7 g). | Pas de nullité, mais le bailleur laisse passer la voie la plus simple. | Ajouter un second niveau : mise en demeure, puis souscription pour compte ou commandement. |

## Ordre de correction conseillé

1. **J1, J2 et J3** : les montants et délais annoncés au locataire. Ce sont eux qui font perdre une procédure.
2. **J8, J9 et J6** : le dépôt, l'état des lieux et les frais.
3. **J4 et J5** : la suite de la procédure (jugement, préfet, CCAPEX, délais).
4. **J7, J10 et J12** : la force probante du compte et le dossier de pièces.
5. **J11, J13 et J14.**

Il faudra des tests pour :
- J1 : bail de 2018, deux mois ; bail de 2024, six semaines ;
- J2 : part prescrite isolée ;
- J3 : une réparation exclue du montant visé par la clause ;
- J8 : retenue refusée si l'état des lieux est conforme ;
- J10 : modification d'un paiement journalisée.

## Suite donnée (version 2.11.0)

Tous les constats sont corrigés ; 21 tests ajoutés (175 au total).

| N° | Correction |
|---|---|
| J1 | Délai calculé sur la date de signature : deux mois avant le 29/07/2023, six semaines ensuite. Contrat, mise en demeure, saisine du commissaire, guide. |
| J2 | Part prescrite isolée dans le compte, exclue des montants proposés et des périodes ; mention dans les courriers ; alertes de prescription. |
| J3 | Nature des sommes dues (charges, réparations, autre) ; montant visé par la clause = loyer et charges ; autres sommes mentionnées à part. |
| J4 | « Décision du juge » : indemnité d'occupation et reçus après résiliation ; suivi des délais de paiement avec alerte. |
| J5 | Guide réécrit (commandement, CCAPEX, préfet, diagnostic, délais, petites créances, expulsion, prescription). |
| J6 | Menace de frais retirée ; frais du commissaire présentés comme avancés, à la décision du juge. |
| J7 | Relevé à colonnes loyer / charges / autres / payé / solde ; prescrites marquées ; charges non régularisées signalées. |
| J8 | Retenue refusée si sortie conforme, ou sans état des lieux de sortie ni constat. |
| J9 | Présence du locataire à l'état des lieux ; mention article 3-2 sinon ; lettre au commissaire de justice. |
| J10 | Historique des modifications de paiement ; avertissement si une quittance en dépend. |
| J11 | Motif légitime : au moins 60 caractères et une date ; courriers antérieurs cités. |
| J12 | « Dossier pour le tribunal » : bordereau de pièces et relevé. |
| J13 | Lettre de plus de 7 jours non envoyée : mise à la date du jour proposée. |
| J14 | Mise en demeure avec assurance pour compte (article 7 g) et rappel de la voie du commandement. |

*Sources :*
- *loi n° 89-462 du 6 juillet 1989 (articles 3-2, 4, 7, 7-1, 22, 22-1, 23, 24) ;*
- *loi n° 2023-668 du 27 juillet 2023 ;*
- *avis de la Cour de cassation, 3e chambre civile, 13 juin 2024, n° 24-70.002 ;*
- *code civil (articles 1353, 1731) ;*
- *code des procédures civiles d'exécution (article L. 111-8, et articles L. 412-1 et suivants pour l'expulsion).*

*Les délais de J5 (préfet, CCAPEX) et le seuil des petites créances sont à revérifier sur Légifrance au moment de corriger.*
