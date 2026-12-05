# Audit du 5 décembre 2026 : l'appli vue par un commissaire de justice (ex-huissier)

Version auditée : 2.11.0.

Question posée : quand un bailleur confie un dossier à une étude avec ce que l'appli lui a fait produire, l'étude peut-elle agir tout de suite ? Qu'est-ce qui lui manque, qu'est-ce qui fera tomber un acte, et qu'est-ce que le bailleur aura fait seul alors qu'il fallait un acte ?

## Méthode

Le commissaire de justice intervient à six moments :
1. la signification d'un congé ou d'une mise en demeure quand la lettre recommandée ne suffit pas ;
2. le commandement de payer (ou d'assurer) visant la clause résolutoire, et sa dénonciation à la caution ;
3. les constats (état des lieux, troubles, abandon du logement) ;
4. le recouvrement d'une petite créance sans juge ;
5. après le jugement : signification, commandement de quitter les lieux, expulsion, meubles laissés sur place ;
6. l'exécution forcée : saisies sur compte ou sur salaire.

Pour chacun, j'ai relu les courriers, les fenêtres d'envoi, les alertes et les guides. J'ai **mesuré** les cas douteux sur un bail de test : deux colocataires, un conjoint connu, une caution, 160 € de « frais du commandement de payer » ajoutés au compte (script `mesure_huissier.js`, chargé comme les tests automatiques). Les constats ci-dessous en reprennent les résultats.

## Ce qui tient

- La lettre de saisine donne le bon délai du commandement (six semaines ou deux mois selon la date du bail) et le loyer mensuel. Elle sépare le loyer et les charges des autres sommes, et exclut la part prescrite et l'aide CAF attendue (2.11.0).
- Elle demande de signifier aussi au conjoint ou partenaire connu (article 9-1) et de dénoncer à la caution, dont elle donne le nom et l'adresse.
- Le conjoint reçoit sa propre lettre pour le congé et la mise en demeure.
- Le relevé de compte est ventilé, et le « Dossier pour le tribunal » numérote les pièces avec leurs preuves d'envoi.
- La lettre de demande de constat d'état des lieux (article 3-2) est juste : avis aux parties sept jours avant, frais partagés par moitié au tarif réglementé.
- Les guides interdisent de changer les serrures, de couper l'eau ou de retenir le salaire sans titre, et rappellent la trêve hivernale.

## Constats

| N° | Constat (mesuré) | Conséquence pour l'étude | Correction proposée |
|---|---|---|---|
| H1 | **Colocataires : une seule lettre pour tous.** Mesure : le congé et la mise en demeure sont adressés à « Paul Martin et Inès Roux » sur une seule feuille, donc un seul pli recommandé. Le conjoint, lui, a sa lettre. | L'avis de réception signé par l'un ne prouve pas que l'autre a reçu le congé. Le congé n'est alors pas opposable au colocataire qui n'a pas signé, et le délai ne court pas contre lui. La même règle vaut pour le commandement, qui doit être signifié à chaque cotitulaire. | Une lettre par colocataire, comme pour le conjoint : un exemplaire et un numéro de recommandé chacun. La réception se note par destinataire, et le préavis court de la dernière réception. |
| H2 | **Pli recommandé non retiré : rien n'est prévu.** La fenêtre « Réception » ne propose qu'une date. Elle ne dit pas quoi faire d'un pli « avisé, non réclamé », qui revient à l'expéditeur. | Une lettre recommandée non retirée ne vaut pas réception. Pour un congé, cela peut coûter une échéance entière. L'appli devrait alors conseiller la signification par commissaire de justice, qui vaut même si le locataire est absent (remise à étude). | Ajouter dans la fenêtre « Réception » : « Le pli m'est revenu sans avoir été retiré ». L'appli explique alors l'effet, recalcule la date limite et propose une lettre à l'étude pour faire signifier le congé. |
| H3 | **On ne peut pas noter qu'un acte a été signifié.** Le journal connaît l'envoi « Commissaire de justice », mais aucun bouton ne permet de le choisir : seuls la lettre simple et le recommandé sont proposés. | Le dossier ne garde ni la date de signification du commandement, ni celle du congé signifié, ni le mode de remise (à personne, à domicile, à étude, procès-verbal de recherches). Or c'est cette date qui fait courir les délais. | Ajouter « Signifié par commissaire de justice » dans « Par courrier » : date de l'acte, mode de remise, étude, référence. La date sert de date de réception. |
| H4 | **Après la saisine, l'appli ne suit plus rien.** Mesure : sept semaines après une demande de commandement, les alertes sont exactement les mêmes qu'avant. Aucune date de commandement n'est enregistrée. | Rien ne signale :<br>- la dénonciation à la caution dans les quinze jours (sans elle, la caution n'est pas tenue des pénalités et intérêts de retard, article 24) ;<br>- la fin du délai, à compter selon les articles 641 et 642 du code de procédure civile (un délai qui finit un samedi, un dimanche ou un jour férié est reporté au premier jour ouvrable suivant) ;<br>- les paiements reçus pendant le délai ;<br>- le bon moment pour assigner ;<br>- la notification au préfet au moins six semaines avant l'audience. | Une « procédure en cours » par bail :<br>- commandement signifié le … → échéance du délai calculée ;<br>- dénonciation à la caution, avec une alerte au 10e jour ;<br>- dette restant à l'échéance ;<br>- date d'audience → date limite de notification au préfet.<br>Ces étapes alimentent aussi le dossier pour le tribunal. |
| H5 | **La lettre de saisine ne donne pas assez de renseignements sur les personnes.** Mesure : elle cite « Paul Martin et Inès Roux, locataire » au singulier. Elle ne dit pas si le bail prévoit la solidarité entre colocataires, et ne cite pas l'ancien colocataire encore solidaire (article 8-1), alors que l'appli connaît ces informations. Elle ne transmet ni téléphone, ni e-mail, ni date et lieu de naissance, ni employeur. L'appli ne recueille d'ailleurs ni la naissance ni l'employeur. | L'étude doit savoir à qui signifier le commandement et pour quel montant. Pour exécuter plus tard, elle a besoin d'identifier sans erreur la personne (date et lieu de naissance). Sinon, il faut redemander au bailleur, et on perd des jours sur un délai qui court. | Une fiche « Parties » jointe à la saisine :<br>- chaque locataire, avec adresse, coordonnées et, s'ils sont connus, date et lieu de naissance (champs facultatifs à ajouter) ;<br>- la solidarité prévue au bail ;<br>- les anciens colocataires encore solidaires, avec la date de fin de leur solidarité ;<br>- les cautions, avec le plafond et la durée de leur engagement.<br>La lettre demande expressément la signification à chacun. |
| H6 | **La saisine ne sert qu'au commandement de payer.** Il n'existe pas de lettre à l'étude pour :<br>- le commandement d'assurer (article 7 g : la clause résolutoire joue un mois après) ;<br>- la signification d'un congé ;<br>- un constat de troubles de voisinage ;<br>- la procédure d'abandon du logement (article 14-1) ;<br>- le recouvrement d'une petite créance (5 000 € au plus, article L125-1) ;<br>- l'exécution d'un jugement. | Le bailleur rédige seul ou s'arrête. Pour les troubles, la mise en demeure se contente de « faits constatés » par le bailleur : sans constat, ils pèsent peu devant le juge. | Transformer « Saisine d'un commissaire de justice » en une lettre à objet choisi, avec ces sept objets. Chaque objet a ses champs et ses pièces jointes. La mise en demeure pour troubles propose le constat. |
| H7 | **Les frais d'acte sont réclamés au locataire avant toute décision.** Mesure : 160 € de « frais du commandement de payer », ajoutés en « autre somme », entrent dans les sommes dues. La mise en demeure écrit « dont je vous demande également le règlement ». Le formulaire d'ajout interdit les frais de relance, mais pas ceux-là. | Sans titre exécutoire, les frais de recouvrement restent en principe à la charge du créancier (article L111-8 du code des procédures civiles d'exécution). Le coût du commandement est d'habitude mis à la charge du locataire par le juge, au titre des dépens. Le réclamer à l'amiable avant est contestable et nourrit une demande de délais ou de dommages et intérêts. | Repérer les libellés « commandement, commissaire, huissier, acte, frais de procédure ». Les classer en « frais de procédure (à demander au juge) », hors des sommes réclamées au locataire, et les citer dans le dossier pour le tribunal. |
| H8 | **Plan d'apurement : effets non écrits.** Mesure : le protocole ne dit pas que le locataire reconnaît la dette, et ne dit rien d'un commandement déjà délivré. | Une reconnaissance écrite interrompt la prescription (article 2240 du code civil) : il faut l'écrire. Si un commandement a été signifié, l'accord doit dire s'il le laisse produire ses effets ; sinon le locataire plaidera que le bailleur y a renoncé. Le protocole n'est pas un titre exécutoire : en cas de défaillance, il faut quand même un juge. | Écrire « reconnaît devoir ». Si un commandement existe, ajouter une clause : l'accord ne vaut pas renonciation au commandement ni à la clause résolutoire. Indiquer que l'accord peut être constaté par le juge, ou passer par la procédure des petites créances, pour obtenir un titre. |
| H9 | **Rien n'est prévu entre le jugement et la remise des clés.** La « Décision du juge » (2.11.0) enregistre la résiliation et l'indemnité. Elle ne connaît ni la signification du jugement, ni le délai d'appel, ni le commandement de quitter les lieux, ni la demande de concours de la force publique, ni la reprise des lieux. | Un jugement ne s'exécute qu'après avoir été signifié (article 503 du code de procédure civile). L'appel est ouvert un mois après la signification (article 538). Après le commandement de quitter les lieux, il faut attendre deux mois (article L412-1), sauf réduction par le juge, et respecter la trêve du 1er novembre au 31 mars (article L412-6). Si le préfet ne répond pas dans les deux mois à la demande de concours, c'est un refus, qui ouvre droit à une indemnisation par l'État. Sans ces jalons, le bailleur ne sait ni quand relancer l'étude ni quand demander l'indemnisation. | Ajouter des étapes datées à la décision du juge :<br>- jugement signifié ;<br>- commandement de quitter les lieux ;<br>- date au plus tôt de l'expulsion, en tenant compte de la trêve ;<br>- concours demandé, refus implicite à deux mois ;<br>- reprise des lieux, qui arrête l'indemnité et clôt le bail.<br>Une alerte pour chaque échéance. |
| H10 | **Meubles et effets laissés sur place : rien.** Ni le guide ni la clôture du bail n'en parlent. | Le bailleur qui jette ou garde les affaires du locataire après la reprise s'expose à des poursuites. Le sort des meubles relève du commissaire de justice (inventaire, délai de retrait, puis décision du juge de l'exécution, articles L433-1 et suivants). | Une ligne dans le guide et dans l'étape « reprise des lieux » : ne rien enlever soi-même ; le procès-verbal du commissaire de justice fait foi. |
| H11 | **Recouvrement après le jugement : aucune piste.** Le guide s'arrête à l'expulsion. | Avec le jugement, l'étude peut saisir les comptes, l'indemnité d'occupation impayée ou les salaires. Depuis le 1er juillet 2025, la saisie des rémunérations est conduite par le commissaire de justice, sans passer par le juge. Un titre exécutoire s'exécute pendant dix ans (article L111-4). Le dépôt de garantie s'impute d'abord sur la dette. | Une section « Après le jugement : récupérer la dette » dans le guide. Une lettre à l'étude « exécution du jugement » avec le décompte arrêté, les versements reçus depuis et les renseignements connus (banque, employeur). |
| H12 | **Saisine en indivision : une seule signature.** D'après le code, la lettre de saisine n'utilise pas la liste des signataires, contrairement au congé (2.10.0). | L'étude agit à la requête du ou des propriétaires. En indivision, elle demandera qui donne l'ordre et à quel titre. | Utiliser `signatairesBailleur` dans la saisine, ou demander le nom de l'indivisaire mandaté. |
| H13 | **Intérêts de retard jamais calculés.** Le relevé et la mise en demeure n'en parlent pas. | Les sommes dues portent intérêt au taux légal à compter de la mise en demeure (articles 1231-6 et 1344-1 du code civil). C'est l'étude ou l'avocat qui les chiffre, mais il leur faut la date de réception de la mise en demeure. | Faire figurer dans le relevé et le dossier pour le tribunal la date de réception de la mise en demeure, point de départ des intérêts. Un calcul au taux légal semestriel est possible, mais ce n'est pas indispensable. |

## Ordre de correction conseillé

1. **H1, H2 et H3** : sans eux, congés et commandements peuvent être inopposables. C'est le risque le plus lourd et le plus fréquent.
2. **H4 et H5** : suivre la procédure une fois l'étude saisie, et lui donner de quoi agir sans délai.
3. **H7 et H8** : ce que le locataire peut retourner contre le bailleur.
4. **H9, H10 et H11** : la suite du jugement.
5. **H6, H12 et H13.**

Il faudra des tests pour :
- H1 : deux colocataires, deux lettres et deux réceptions ; le préavis court de la dernière ;
- H2 : un pli non réclamé ne fait pas courir le préavis ;
- H4 : un commandement signifié un vendredi, délai de six semaines → échéance reportée si elle tombe un dimanche ou un jour férié ; alerte de dénonciation au 10e jour ;
- H7 : des frais de commandement exclus des sommes réclamées ;
- H9 : une expulsion au plus tôt après la trêve.

*Points à vérifier avant d'écrire les textes :*
- *le délai actuel de retrait des meubles (articles L433-1 et R433-1 et suivants, modifiés par la loi du 27 juillet 2023) ;*
- *les cas où le juge peut réduire le délai de deux mois de l'article L412-1 ;*
- *la majorité requise entre indivisaires pour faire délivrer un commandement visant la clause résolutoire (article 815-3 du code civil).*

## Suite donnée (version 2.12.0)

Tous les constats sont corrigés ; 19 tests ajoutés (194 au total).

| N° | Correction |
|---|---|
| H1 | Une lettre par locataire et pour le conjoint (congé, mise en demeure de payer, mise en demeure pour troubles). Réception notée par destinataire ; le délai court de la dernière. |
| H2 | « Pli revenu sans avoir été retiré » : pas de réception, rappel de la date limite, lettre à l'étude pour signifier le congé. |
| H3 | Bouton « Signifié » : date, mode de remise (personne, domicile, étude, article 659), étude, référence ; la date de l'acte vaut réception. |
| H4 | « Suivi de la procédure » : fin du délai selon les articles 641 et 642 (jours fériés calculés), dénonciation à la caution (alerte au 10e jour), paiements reçus pendant le délai, dette à l'échéance, notification au préfet. La saisine ouvre le suivi. |
| H5 | Fiche des parties jointe à la saisine ; date et lieu de naissance, employeur facultatifs dans le bail ; signification demandée à chacun. |
| H6 | Saisine à sept objets ; la mise en demeure pour troubles conseille le constat. |
| H7 | Nature « frais de procédure » (reconnue aussi d'après le libellé) : exclue des sommes réclamées, signalée dans les courriers, le relevé et le dossier. |
| H8 | « Reconnaît devoir » (article 2240), non-renonciation au commandement, homologation possible (articles 1565 et 1567 du code de procédure civile). |
| H9 | Étapes datées après le jugement, avec alerte pour chacune ; reprise des lieux qui clôt l'indemnité. |
| H10 | Rappel sur les meubles dans la décision du juge et le guide. |
| H11 | Guide « Récupérer la dette » et saisine « Exécution d'un jugement » (décompte, versements depuis le jugement, banque, employeur). |
| H12 | La saisine est signée par chaque indivisaire ; rappel de la majorité des deux tiers. |
| H13 | Date de réception de la mise en demeure (point de départ des intérêts) dans le relevé et le dossier. |

Points à vérifier : les textes restent prudents. Pour les meubles, l'appli renvoie au procès-verbal du commissaire de justice sans fixer de délai. Pour le délai de deux mois, elle signale seulement que le juge peut le réduire ou le supprimer. Pour l'indivision, elle cite la règle des deux tiers de l'article 815-3, déjà retenue pour le congé.

*Sources :*
- *loi n° 89-462 du 6 juillet 1989 (articles 7 g, 8-1, 9-1, 14-1, 15, 24) ;*
- *code de procédure civile (articles 503, 538, 641, 642, 654 à 659) ;*
- *code des procédures civiles d'exécution (articles L111-4, L111-8, L125-1, L412-1 et suivants, L433-1 et suivants) ;*
- *code civil (articles 1231-6, 1344-1, 2240) ;*
- *loi n° 2023-1059 du 20 novembre 2023 (saisie des rémunérations confiée aux commissaires de justice depuis le 1er juillet 2025).*
