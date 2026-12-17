# Clef en Main — gestion locative sans agence

Application pour les propriétaires qui gèrent eux-mêmes jusqu'à **6 logements** loués en résidence principale (location vide, meublée, étudiante, bail mobilité). Elle fonctionne sur **Android, iPhone, iPad, ordinateur**, hors connexion, sans compte ni serveur.

## Installer

1. Ouvrez l'adresse de l'appli dans le navigateur (Chrome sur Android, Safari sur iPhone).
2. **iPhone / iPad** : bouton Partager › « Sur l'écran d'accueil ». **Android** : menu ⋮ › « Installer l'application ». **Ordinateur** : icône d'installation dans la barre d'adresse.
3. L'appli s'ouvre ensuite comme une application normale, même sans réseau.

## Ce que fait l'appli

| Moment | Ce que vous obtenez |
|---|---|
| Mise en location | Assistant par questions simples (vide/meublé, étudiant, mobilité, durée réduite, colocation, garant, zone tendue, encadrement, DPE) ; contrat au modèle officiel en vigueur depuis le 1er octobre 2026 ; acte de caution ; état des lieux avec photos et inventaire du meublé ; récépissé des annexes ; lettre d'accueil ; contrôle de conformité bloquant (dépôt, loyer, décence énergétique, diagnostics). |
| Chaque mois | Loyers attendus et reçus, prorata, paiements partiels, compte locatif ; quittances (reçu automatique si paiement incomplet) ; avis d'échéance ; envoi par e-mail avec PDF joint, courrier, recommandé ou main propre, avec historique des envois. |
| Charges locatives | Onglet « Charges » de chaque logement : provision ou forfait détaillé par nature (liste limitative du décret 87-713 : eau, ascenseur, chauffage collectif, parties communes, gardien 75 %/40 %, TEOM hors frais de gestion…) ; décompte annuel des charges réelles sur l'exercice exact du syndic, avec quote-part ; régularisation de chaque bail au prorata de présence (y compris l'ancien locataire parti en cours d'année), exigible un mois après envoi, étalement sur 12 mois si tardive, alerte de prescription, nouvelle provision proposée ; lettre de changement de provision ; détail des charges sur avis d'échéance, quittances et bail ; bilan des charges (provisions, récupérables payées, période vacante) et traitement fiscal. |
| Attestations | Loyer (CAF, MSA, Action Logement), location/domicile, paiements à jour, relevé annuel des sommes payées, dépôt de garantie versé, fin de bail et libération des lieux, remise des clés, attestation pour fournisseur, bon voisinage ; autorisations de travaux et de sous-location ; demandes de justificatifs au locataire (entretien chaudière, ramonage, préavis réduit, nouvelle adresse, relevés) ; état locatif pour la banque, le notaire ou un acheteur. |
| Chaque année | Révision IRL calculée avec l'indice INSEE (et bloquée si DPE F/G) ; régularisation des charges au prorata ; attestation d'assurance ; bilan fiscal (micro-foncier / réel 2044, micro-BIC / LMNP), export tableur pour le comptable. |
| Problèmes | Relance amiable puis ferme, mise en demeure, information et appel de la caution, plan d'apurement, signalement CAF/MSA, saisine du commissaire de justice, troubles de voisinage, manquements, travaux, visites, avenant, commission de conciliation. |
| Fin du bail | Réponse au congé du locataire (préavis calculé), congé du bailleur (vente, reprise, motif sérieux, délais contrôlés), état des lieux de sortie comparé à l'entrée, restitution du dépôt (délai, pénalité de 10 %, retenue copropriété), résiliation amiable, archivage. |
| Aide | Guides « Que faire si… » (impayés, départ, vente, décès, travaux, litige, colocation, sous-location, choix du locataire, impôts), outils de calcul (IRL, préavis, vétusté, prorata), 8 e-mails types. |

## Vos questions

**Que devient un bail terminé ? Libère-t-il une place ?**
Les 6 places correspondent à des **logements**, pas à des baux. Quand un bail se termine (préavis échu, bail étudiant ou mobilité arrivé à terme), l'appli le fait passer d'elle-même en « Parti — à solder » : le logement redevient **libre pour un nouveau bail** immédiatement. Une fois le dépôt restitué et le compte soldé, le bail est **archivé automatiquement** dans l'historique du logement. Vous n'avez rien à supprimer.

**Les données sont-elles conservées ?**
Oui. Un bail archivé reste consultable (documents, paiements, photos) et figure dans vos sauvegardes. La loi impose de garder les documents au moins 3 ans après la fin du bail (prescription) et 6 ans pour les pièces fiscales ; l'appli le rappelle avant toute suppression. Une suppression passe par une **corbeille de 30 jours**. Pour libérer une place, on **archive** le logement (vendu, repris) : son historique reste.

**Copie de sécurité et passage d'un appareil à l'autre** (même principe que Carnet Assmat)
Les données sont enregistrées automatiquement **sur l'appareil uniquement** : rien n'est envoyé sur Internet, aucun compte ni clé n'est nécessaire. « ☰ Plus › Copie de sécurité › Faire la copie » crée un fichier `.clef` avec tout (photos comprises), protégeable par mot de passe, à ranger dans Fichiers/iCloud Drive, Google Drive ou à s'envoyer par e-mail. Sur l'autre appareil, « Restaurer une copie » **fusionne** les données (la fiche modifiée le plus récemment l'emporte, les suppressions sont respectées). L'accueil rappelle la copie chaque mois, l'appli la propose après l'enregistrement d'un document, et Réglages › « Rappel mensuel dans mon agenda » ajoute un rappel le 1er du mois.

**Mises à jour réglementaires**
Toutes les règles (durées, préavis, plafonds, IRL, DPE, fiscalité) sont dans un référentiel daté (`regles.js`), chaque règle étant rattachée à une catégorie et aux types de bail concernés. Une **veille mensuelle programmée** met à jour ce référentiel et le publie ; à l'ouverture, l'appli récupère `regles.json` et applique les nouvelles valeurs d'elle-même, à partir de leur date d'effet, aux baux concernés, en prévenant sur l'accueil. Le bouton « Rechercher les mises à jour » (Réglages) force la vérification.

## Limites (à connaître)

- Résidence principale uniquement (loi du 6 juillet 1989). Hors champ : location saisonnière ou touristique, résidence secondaire, bail commercial ou professionnel, logement conventionné, règles particulières d'Alsace-Moselle et d'Outre-mer.
- Les montants des loyers de référence (encadrement) et la liste des communes en zone tendue se vérifient sur les simulateurs officiels (liens dans l'appli).
- L'envoi d'un e-mail passe par votre messagerie (aucun serveur d'envoi) ; le recommandé se fait à La Poste ou par la lettre recommandée en ligne.
- Pas de rappels « push » quand l'appli est fermée : les échéances s'affichent à l'ouverture.
- Les documents suivent les textes en vigueur au 2 octobre 2026 mais ne remplacent pas un professionnel du droit. L'ADIL conseille gratuitement : 0 805 160 075.

## Pour la maintenance

- `regles.js` : seule source des valeurs légales. Ajouter une valeur datée, un élément au `journal`, changer `version`.
- `python tools/build.py` : vérifie la syntaxe, lance les tests (`node tools/tests.js`), régénère `regles.json`, renomme le cache hors ligne (les utilisateurs voient le bandeau « Nouvelle version »).
- Fichiers : `index.html`, `app.css`, `regles.js`, `js/` (core, store, metier, docs, envoi, edl, ui, assistant, app), `sw.js`, `manifest.webmanifest`, `icons/`.

## Corrections apportées à la version d'origine

1. **Durée du bail** : les notions « CDI / CDD » n'existent pas en bail d'habitation. Remplacées par les durées légales (3 ou 6 ans en vide, durée réduite de l'article 11 avec événement précis, 1 an en meublé, 9 mois étudiant, 1 à 10 mois mobilité).
2. **Contrat incomplet** : il manquait des mentions obligatoires du contrat type, dont la clause résolutoire et la servitude de résidence principale (obligatoires depuis le 1er octobre 2026), les dépenses d'énergie estimées, le trimestre IRL, le loyer du précédent locataire et les loyers de référence, les travaux, la solidarité et la liste des annexes. La phrase « document fourni à titre indicatif » figurait dans le corps du contrat : elle en a été retirée.
3. **Quittance** : elle était délivrée même sans paiement complet. Elle est désormais reliée aux paiements réels ; si le paiement est partiel, l'appli produit un reçu, comme le veut l'article 21.
4. **Impayés** : la mise en demeure annonçait une saisine directe du tribunal. Elle annonce désormais la bonne procédure : commandement de payer par un commissaire de justice, délai de 6 semaines, information de la caution, puis le juge.
5. **Congé** : un seul modèle servait au bailleur et au locataire, sans contrôle des délais. Il y a maintenant deux modèles. Côté bailleur : échéance contrôlée, offre de vente et droit de préemption, justification de la reprise, protection des locataires âgés, notice de l'arrêté de 2017.
6. **Dépôt de garantie** : aucun plafond n'était vérifié (1 mois en vide, 2 en meublé, interdit en bail mobilité). Il n'y avait ni délai de restitution, ni pénalité de 10 %, ni retenue provisoire en copropriété. Enfin, un solde négatif (dette du locataire) était masqué.
7. **État des lieux** : il indiquait toujours « non meublé », même pour un meublé, et n'avait pas d'inventaire. Ajoutés : inventaire, comparaison avec l'entrée, brouillon enregistré en continu.
8. **Dates** : la date du jour était calculée en heure UTC, donc fausse entre minuit et 2 h en France.
9. **Stockage** : le stockage du navigateur (environ 5 Mo) saturait vite avec les photos, et l'import pouvait écraser des données. Remplacé par IndexedDB, des photos stockées à part, une fusion fiche par fiche et une corbeille.
10. **Attestation « d'hébergement »** : ce terme désigne l'accueil gratuit d'une personne, pas une location. Elle devient une « attestation de location ».
11. **Confidentialité** : les polices Google étaient chargées depuis Internet (fuite de l'adresse IP, et pas de fonctionnement hors ligne). Elles sont remplacées par les polices du système.

## Nouveautés 2.3.0 (audit du 2 octobre 2026)

Détail complet dans [AUDIT-2026-10.md](AUDIT-2026-10.md).

- **Révision automatique du loyer** : la lettre est préparée seule à la date anniversaire avec l'indice du contrat (métropole, Corse ou Outre-mer) ; le nouveau loyer s'applique dès que vous notez l'envoi, sans effet rétroactif.
- **Renouvellement avec réévaluation du loyer** (article 17-2, vide et meublé) avec le texte légal reproduit, et **congé pour vente** avec les alinéas obligatoires de l'article 15-II.
- **Annonce de location** avec les mentions obligatoires, **critères de décence**, détecteur de fumée, clause sur les données personnelles, signatures des indivisaires.
- **Lexique** de 47 termes (mots soulignés cliquables), **aide « ? »** sur les écrans, **bandeau de copie de sécurité** sur l'accueil, alerte si l'appli n'est pas installée sur iPhone, état du stockage.
- Sur chaque bail : les **évolutions légales intervenues depuis sa signature**.

## Nouveauté 2.4.0 : le courrier rapide (sans enregistrer de logement)

Tous les documents de l'appli sont désormais utilisables **sans créer de logement**. C'est un mode en plus, qui ne remplace pas le suivi complet. Il sert pour une quittance ou un avis de loyer ponctuel, une relance, une attestation, un contrat, un congé, un état des lieux, une régularisation de charges, un e-mail type…

1. **Choisir le document** : Accueil › « Courrier rapide », ou Courriers › ⚡ Courrier rapide.
2. **Remplir la fiche courte** (propriétaire, locataire, logement) : seuls les champs nécessaires à ce document sont obligatoires.
3. **Éditer et envoyer** : PDF, e-mail, courrier, recommandé ou main propre.

Bon à savoir :
- La fiche peut être **gardée** pour refaire un document le mois suivant en deux gestes.
- **Quittances** : un montant incomplet donne un reçu partiel, et plusieurs mois peuvent être faits d'un coup.
- **Aucun des 6 emplacements n'est occupé**, et il n'y a ni alerte ni bilan. « Suivre ce logement » transforme à tout moment la fiche en logement suivi, avec ses documents et ses décomptes de charges.
- Les fiches et documents rapides sont inclus dans les copies de sécurité.

## Nouveautés 2.18.0 : ce que vérifie le juge (17 décembre 2026)

Corrections tirées du deuxième audit « juge » (fichier `AUDIT-2026-12-17-juge-2.md`).

- **Notification au préfet** : la date limite est désormais l'audience moins 44 jours (six semaines comptées depuis la veille de l'audience, sans report un samedi, un dimanche ou un jour férié, selon l'avis de la Cour de cassation du 6 novembre 2025). Une notification faite après cette date est signalée en alerte urgente, dans le suivi et dans la note pour l'avocat.
- **Assignation trop tôt** : une assignation délivrée avant la fin du délai du commandement est signalée. La note pour l'avocat demande alors d'abord la résiliation judiciaire, et le constat de la clause seulement à titre subsidiaire.
- **Bailleur société (hors SCI familiale)** : la date de saisine de la CCAPEX se note dans « Suivi de la procédure ». L'appli vérifie les deux mois avant l'assignation.
- **Charges non régularisées** : le contrôle fonctionne de nouveau. Les exercices non régularisés sont cités dans la note pour l'avocat et sous le relevé de compte.
- **Dette demandée au juge** : elle est ventilée entre l'arriéré de loyers à la fin du délai du commandement et les indemnités d'occupation échues depuis.
- **Pendant la procédure** : une fois le délai du commandement expiré sans paiement, l'avis d'échéance, les reçus et le libellé de virement parlent d'indemnité d'occupation, « sous toutes réserves ». Plus de rappel d'impayé par e-mail : la suite passe par l'avocat ou l'étude.
- **Montant du commandement** : il est comparé aux loyers et charges dus à sa date ; un écart est signalé.
- **Suivi de la procédure** : dates contrôlées (assignation après le commandement, notification au préfet entre l'assignation et l'audience).
- **Caution** : l'alerte « Informer la caution » disparaît une fois le commandement dénoncé.

## Nouveautés 2.17.0 : ce que reçoit le locataire (17 décembre 2026)

Corrections tirées du deuxième audit « locataire » (fichier `AUDIT-2026-12-17-locataire-2.md`).

- **Renouvellement avec hausse** : dans une ville où les loyers sont encadrés, une hausse n'est possible que si le loyer actuel est inférieur au loyer de référence minoré (référence moins 30 %), et sans le dépasser. En zone tendue, la hausse est limitée à la moitié de l'écart avec le loyer moyen des références. L'appli calcule le plafond et refuse un montant supérieur. Le courrier précise que le silence du locataire vaut refus.
- **Mise en demeure de payer** : elle ne parle plus de « relances » s'il n'y en a pas eu. Elle cite la date de la dernière relance envoyée, sinon elle commence par « Sauf erreur de ma part ».
- **Visites pour relouer** : proposées seulement une fois un congé enregistré ; la lettre en donne la date.
- **Demandes de justificatif** : plus d'attestation de chaudière quand le chauffage est collectif ou électrique, plus de justificatif de préavis réduit en zone tendue.
- **Réponse à une demande de réparation** : la réponse « à votre charge » rappelle les exceptions (vétusté, malfaçon, vice de construction, force majeure). La réponse « je passe constater » propose un passage sous 15 jours et rappelle l'obligation de décence.
- **Sommes ajoutées au compte** : frais de relance, de quittance, d'envoi, pénalités et amendes sont refusés.
- **Plusieurs locataires** : attestations, plan d'apurement, information de la caution et autorisations sont accordés au pluriel.
- **Zone tendue** : le loyer du précédent locataire devient une mention obligatoire du contrat (à compléter depuis « Modifier les informations »). Le contrat écrit « sans objet » si le logement n'a pas été loué depuis 18 mois.

## Nouveautés 2.16.0 : premier bail, les angles morts (17 décembre 2026)

Corrections tirées du troisième audit « propriétaire débutant » (fichier `AUDIT-2026-12-17-debutant-3.md`).

- **Bail qui vient d'être signé** : l'assistant demande s'il a été signé il y a moins de 2 mois (ou si le locataire n'est pas encore entré). Si oui, les loyers sont suivis dès l'entrée, sans « reprise », et l'appli guide l'entrée : état des lieux, dépôt de garantie, assurance, scans du bail signé et de l'acte de caution (nouvelle catégorie du coffre-fort « Acte de cautionnement signé »).
- **Corriger une erreur de saisie** (fiche du bail) : loyer, charges, dépôt, date d'effet ou jour de paiement mal saisis. La première ligne de loyer suit, les documents pas encore envoyés sont refaits et ceux déjà partis sont listés. Ce n'est pas un avenant : ce qui a été signé ne change pas.
- **Diagnostics avant la signature** : plomb (avant 1949), amiante (avant juillet 1997), électricité et gaz (installations de plus de 15 ans) sont désormais vérifiés avec le DPE et l'ERP. Le récépissé des annexes ne liste plus que les diagnostics qui concernent le logement.
- **Visale** : numéro de visa obligatoire, et case « contrat de cautionnement Visale signé avant le bail ». Signé après, il ne couvre pas. Bouton « Visale » sur la fiche du bail.
- **Premier loyer** : il est dû au jour prévu par le bail, plus à la date d'entrée. Un loyer n'apparaît plus « impayé » sur l'accueil avant 3 jours de retard, et la déclaration Visale ou GLI n'est proposée qu'après 10 jours ou une relance.
- **État des lieux signé au doigt** : bailleur et chaque locataire signent sur l'écran, à la fin de l'état des lieux ; les signatures (avec l'heure) figurent sur le PDF.
- **Caution** : la mention est « apposée par la caution elle-même », à la main ou par signature électronique (article 2297 du Code civil). Un exemplaire du bail lui est remis (article 22-1).
- **Permis de louer** : la question devient Oui / Non / Je ne sais pas, et reste à vérifier avant la signature tant qu'elle n'a pas de réponse.
- **Assurance** : l'attestation manquante passe en priorité après l'entrée, puis en urgent après 30 jours, avec les deux suites possibles (article 7 g). L'assurance PNO en copropriété passe aussi en priorité une fois le bail signé.
- **Fiche du bail allégée** : « Dossier pour l'avocat » et « Décision du juge » n'apparaissent qu'en cas d'impayé, de procédure ou de départ. La date de la première révision possible est affichée même avant la publication de l'indice.
- **CFE** : plus de rappel de paiement l'année du début de la location meublée (rien n'est dû cette année-là).
- **Accueil** : un bail dont l'entrée n'a pas eu lieu affiche « Pas encore entré » et la date d'entrée, sans bouton Quittance.
- **Faire signer le bail ou l'acte de caution** : la fenêtre du document explique comment signer (originaux paraphés, ou signature électronique) et propose « Le bail est signé ». Les choix « Signifié » et « Par courrier » n'y apparaissent plus.
- **État des lieux d'un studio** : entrée, pièce principale, coin cuisine, salle d'eau, WC (plus de « chambre » fictive).
- **Prélèvement** : rappel qu'il faut un identifiant de créancier SEPA et un mandat ; le virement permanent est plus simple.

## Nouveautés 2.15.0 : avis d'échéance et quittances par e-mail (16 décembre 2026)

- **Loyers › « 📧 Avis et quittances par e-mail »** : la liste des locataires du mois, avec pour chacun la lettre conseillée et les pièces à joindre. On peut changer de mois, noter une adresse e-mail manquante ou choisir « Sur papier » pour un bail.
- **Lettre type selon la situation**, signée avec les coordonnées du bailleur :
  - *première demande* : explique l'envoi mensuel et demande l'accord pour les quittances par e-mail (article 21) ;
  - *avis habituel* : montant détaillé, aide de la CAF déduite, date limite, IBAN et libellé du virement ;
  - *rappel d'impayé* : mois dus, aides (CAF, FSL, ADIL), échéancier ; au second rappel, la mise en demeure est annoncée et l'appli conseille le recommandé ;
  - *quittance seule* quand le mois est déjà réglé.
- **PDF joints** : l'avis d'échéance du mois et la quittance du mois précédent (un reçu si le paiement est partiel). Sans l'accord du locataire, la quittance n'est pas jointe : bouton pour noter l'accord ou pour l'imprimer.
- **Aperçu avant envoi** : l'e-mail tel qu'il partira (de, à, copie, objet, texte modifiable) et chaque PDF à l'écran. L'appli signale ce qui manque : adresse, IBAN, mentions obligatoires, caution à informer, recommandé conseillé.
- **Envoi** :
  - iPhone et Android : partage vers Mail ou Gmail avec les PDF déjà dans le message ;
  - ordinateur : fichier .eml qui s'ouvre dans Outlook, Thunderbird ou Courrier avec les PDF joints, ou PDF téléchargés et messagerie en ligne.
- **Historique** : Courriers › « 📨 Envoyés » liste tout ce qui est parti. On peut y relire le texte exact de chaque e-mail, rouvrir ses PDF et l'archiver en .eml. Il est repris dans les copies de sécurité.
- **Rappel sur l'accueil** du 18 au 5 du mois suivant, quand des avis restent à envoyer. Bouton « Pas ce mois-ci ».
- L'envoi par e-mail d'un document seul garde aussi le texte envoyé. Sur ordinateur, il propose l'e-mail prêt avec le PDF joint.
- L'avertissement sur l'accord du locataire ne s'affiche plus pour l'avis d'échéance : la loi ne le demande que pour la quittance.

## Nouveautés 2.14.0 (audit « propriétaire débutant » n° 2 du 6 décembre 2026)

- **Dépôt de garantie noté à part** : champ « dont dépôt de garantie » dans « Encaisser », bouton sur la fiche du bail. Si un virement de l'entrée contient le dépôt, l'appli le repère et propose de le mettre à part : il n'est plus compté comme loyer (plus de mois « payés » à tort ni de quittance possible pour ces mois).
- **État des lieux d'entrée** : alerte urgente dès l'entrée du locataire tant qu'il manque (ou bouton « fait sur papier », puis scan dans le coffre-fort, nouvelle catégorie « États des lieux signés »).
- **Contrat de bail** : il fait partie des éléments à réunir avant « Le bail est signé », et une alerte signale un bail actif sans contrat ni scan.
- **Bilan du meublé** : recettes à déclarer charges comprises (provisions, forfaits, régularisations) ; au réel, toutes les charges payées se déduisent. Le texte propre à la location vide est signalé comme tel.
- **Conjoint du locataire** : l'assistant demande si le locataire seul est marié ou pacsé ; le conjoint reçoit alors son exemplaire des congés et mises en demeure.
- **Nouveau guide « Un sinistre dans le logement »** (dégât des eaux, incendie : qui déclare, constat amiable, PNO, syndic), et catégorie « Sinistres » dans le coffre-fort.
- **Choisir un locataire** : évaluer un dossier (repères, mêmes critères pour tous, RGPD) et arnaques fréquentes (trop-perçu, faux justificatifs).
- **Signer à distance** : ce que vaut une signature électronique, dans l'étape « Signer le bail ».
- **Zone tendue** : case « pas de locataire dans les 18 derniers mois » pour une première location ; taxe sur les logements vacants signalée pour un logement libre.
- Le parcours « Ma première location » reste affiché tant qu'une étape essentielle manque (état des lieux, assurance, dépôt…).

## Correctif 2.13.1

- **Date des envois** : un envoi, une remise ou une réception notés entre minuit et 1 h (2 h en été) étaient datés de la veille, parce que l'heure était lue en temps universel. Ils sont désormais datés du jour local, y compris les envois déjà enregistrés (historique du document, bordereau, note pour l'avocat). Même correction pour la date de la dernière copie de sécurité et la corbeille.

## Nouveautés 2.13.0 (audit « avocat » du 6 décembre 2026)

- **Caution en colocation** : l'acte de cautionnement désigne le colocataire garanti (article 8-1 VI de la loi du 6 juillet 1989), un acte par colocataire. Les actes établis avant cette version sont signalés « à refaire ».
- **Fin du bail** : le départ du locataire n'est plus présumé. À la date de fin, l'appli demande s'il est parti (date de remise des clés) ou resté. S'il reste, il est occupant sans droit ni titre : indemnité d'occupation comptée chaque mois, lettre « Mise en demeure de quitter les lieux », saisine de l'étude.
- **Plan d'apurement** : somme écrite en lettres, mention « Bon pour reconnaissance de la somme de… » à écrire de la main du locataire, nombre d'exemplaires originaux (article 1375 du code civil).
- **Décence** : avec un DPE G (ou un logement noté non décent), la mise en demeure et la saisine de l'étude préviennent du risque avant d'engager des frais.
- **Surendettement du locataire** : recevabilité, plan ou effacement dans « Suivi de la procédure ». Alerte, lettre « Déclaration de créance », et la dette effacée sort du compte.
- **Dossier pour l'avocat** : note de synthèse (chronologie, dette, paiements récents, demandes possibles dont l'article 700, points de vigilance), bordereau en deux parties (pièces en demande, pièces en défense) et **dossier complet en ZIP** : chaque pièce en PDF, numérotée comme au bordereau, avec les fichiers du coffre-fort.
- **Avis de réception** : bouton « Joindre l'avis de réception » dans la fenêtre d'envoi ; la preuve est rangée avec la lettre et reprise dans le dossier.
- **Après le jugement** : l'appel ne suspend pas l'exécution (exécution provisoire de droit, article 514 du code de procédure civile), sauf si le jugement l'écarte (case à cocher).
- **Lettre envoyée** : sa suppression demande une confirmation qui rappelle qu'elle sert de preuve.
- **Lettres à plusieurs exemplaires** (colocataires, conjoint) : le PDF contient désormais tous les exemplaires, pas seulement le premier.
- Accueil : « Contrats établis d'après les textes en vigueur », réserve et **mentions légales** (aussi dans Réglages). Envoi par la Poste : la lettre recommandée électronique suppose l'accord écrit préalable du locataire.

## Nouveautés 2.12.0 (audit « commissaire de justice » du 5 décembre 2026)

- **Colocataires : un exemplaire chacun.** Le congé, la mise en demeure et la mise en demeure pour troubles sortent en une lettre par locataire (plus celle du conjoint connu). La réception se note pour chaque destinataire ; le délai court de la dernière.
- **Pli recommandé non retiré** : case « Pli revenu sans avoir été retiré » dans la fenêtre « Envoyer ». L'appli rappelle qu'il ne vaut pas réception, indique la date limite du congé et propose la lettre à l'étude pour le faire signifier.
- **Acte signifié par commissaire de justice** : nouveau bouton « Signifié » (date de l'acte, mode de remise, étude, référence). La date de l'acte vaut date de réception.
- **Suivi de la procédure** (fiche du bail) : commandement, dénonciation à la caution, assignation, audience, notification au préfet. Fin du délai reportée au premier jour ouvrable (week-end, jours fériés) ; alertes au 10e jour pour la caution, à l'échéance, six semaines avant l'audience.
- **Saisine d'un commissaire de justice à objet choisi** : commandement de payer ou d'assurer, signification d'un congé, constat, logement abandonné (article 14-1), petite créance (5 000 € au plus), exécution d'un jugement. Fiche des parties jointe (identité, naissance et employeur s'ils sont connus, solidarité, anciens colocataires, cautions et leur engagement) ; signature de chaque indivisaire.
- **Frais de commissaire de justice** : nouvelle nature « frais de procédure ». Ils ne sont plus réclamés au locataire avant le jugement et figurent à part dans le relevé et le dossier pour le tribunal.
- **Plan d'apurement** : le locataire « reconnaît devoir » (la prescription est interrompue) ; s'il y a eu un commandement, l'accord n'y renonce pas ; il n'est pas un titre exécutoire.
- **Après le jugement** : signification, délai d'appel, commandement de quitter les lieux, date au plus tôt de l'expulsion (trêve hivernale comprise), concours de la force publique et refus implicite à deux mois, reprise des lieux (le bail passe en sortie). Rappel sur les meubles laissés sur place.
- **Intérêts** : la date de réception de la mise en demeure figure dans le relevé et le dossier pour le tribunal.
- Fiche du locataire : date et lieu de naissance, employeur (facultatifs). Guide « Mon locataire ne paie plus » complété (suivi, signification, saisies, indemnisation par l'État).

## Nouveautés 2.11.0 (audit « juge » du 5 décembre 2026)

- **Délai du commandement selon la date du bail** : six semaines pour un bail signé depuis le 29 juillet 2023, deux mois pour un bail plus ancien (avis de la Cour de cassation du 13 juin 2024). Le contrat, la mise en demeure, la saisine du commissaire de justice et le guide indiquent le bon délai.
- **Dette ventilée** : la part de plus de trois ans (prescrite si elle est invoquée) n'est plus réclamée ; les réparations et autres frais sont présentés à part, hors clause résolutoire. Une somme due se classe maintenant en charges, réparations ou autre. Alertes « Dette en partie prescrite » et « Dette bientôt prescrite ».
- **Relevé de compte pour le juge** : colonnes loyer, charges, autres sommes, paiements ; échéances prescrites marquées.
- **Après le jugement** : fiche du bail › « Décision du juge ». Résiliation : le loyer devient une indemnité d'occupation, avec des reçus et non des quittances. Délais de paiement : l'appli suit les mensualités et alerte en cas de retard.
- **Dossier pour le tribunal** (fiche du bail) : bordereau de pièces numérotées, avec dates d'envoi, numéros de recommandé et dates de réception, suivi du relevé de compte.
- **État des lieux sans le locataire** : on indique s'il est absent ou refuse de signer ; le document ne se dit plus « contradictoire ». Nouveau courrier « Constat d'état des lieux par commissaire de justice » (article 3-2).
- **Dépôt de garantie** : pas de retenue pour réparations si la sortie est déclarée conforme, ni sans état des lieux de sortie (sauf constat d'un commissaire de justice).
- **Paiements** : une modification garde l'ancienne version ; l'appli prévient si le paiement a déjà servi à une quittance.
- **Congé pour motif légitime** : des faits précis et datés sont exigés ; la lettre cite les mises en demeure déjà envoyées.
- **Défaut d'assurance** : deuxième étape « mise en demeure », avec assurance souscrite pour le compte du locataire (article 7 g).
- **Lettre préparée puis oubliée** : si elle a plus de 7 jours et n'est pas envoyée, l'appli propose de la mettre à la date du jour.
- **Relance** : plus de menace de « frais à votre charge » ; les frais du commissaire de justice sont avancés par le bailleur et le juge décide qui les paie.
- Guide « Mon locataire ne paie plus » complété : mentions obligatoires du commandement, CCAPEX, préfet six semaines avant l'audience, délais jusqu'à trois ans, petites créances, expulsion.

## Correctif 2.10.1

- **Congés enregistrés avant la 2.10.0** : la version précédente mettait le bail en préavis dès l'enregistrement du congé. Une alerte « Congé à vérifier » demande maintenant la date de réception. Si le congé a été reçu trop tard, le bail redevient en cours ; sinon le préavis est confirmé. Le bouton « Déjà vérifié » fait disparaître l'alerte.
- **Plus-value en location meublée** : le lien pointe désormais vers l'article 84 de la loi de finances pour 2025 sur Légifrance.

## Nouveautés 2.10.0 (audit « notaire » du 5 décembre 2026)

Le détail des constats est dans `AUDIT-2026-12-05-notaire.md`.

- **Congé du bailleur, délais** : une fois la date limite passée, l'appli propose le congé pour l'échéance suivante au lieu d'un congé tardif. La date limite suit la notice officielle : un terme au 30 juin impose un congé reçu au plus tard le 31 décembre.
- **Congé reçu** : le bail ne passe en préavis qu'une fois notée la date de réception par le locataire, dans la fenêtre « Envoyer » du congé. Un congé reçu trop tard est signalé, et le bail reste en cours.
- **Notice officielle de 2017** : son texte intégral est imprimé en annexe des congés pour vendre et pour reprise en location vide.
- **Logement acheté déjà loué** : avec la date d'acquisition (fiche du logement, rubrique « Propriété »), l'appli applique les délais de 3 ans (vente) et de 2 ans (reprise).
- **Qui signe** : chaque indivisaire signe. Pour vendre, l'autre époux signe aussi si le bien est commun, et le nu-propriétaire si le logement est en usufruit. Une société non familiale ne peut pas donner congé pour reprise.
- **Conjoint ou partenaire de PACS du locataire** : s'il est connu (Modifier le bail), il reçoit son propre exemplaire du congé et de la mise en demeure.
- **Changement de propriétaire** (vente, donation, succession) : depuis la fiche du logement, l'appli prépare la lettre au locataire, arrête son compte et rattache le bail au nouveau propriétaire.
- **Décès du locataire** : un courrier dédié couvre le transfert du bail à un proche, la poursuite avec l'autre titulaire, ou la fin du bail avec le dépôt rendu à la succession.
- **Dossier pour le notaire** (fiche du logement) et **état locatif** enrichi, une feuille par propriétaire : dernière révision, garanties, part de la CAF, congés et procédures.
- **Location meublée au réel** : un avertissement rappelle que, depuis le 15 février 2025, les amortissements sont réintégrés dans la plus-value de vente.
- **Usufruit** : il est mentionné dans le bail. Le guide des impayés explique aussi ce qu'apporte un bail notarié.

## Nouveautés 2.9.0 (audit « locataire » du 5 décembre 2026)

Le détail des constats est dans `AUDIT-2026-12-05-locataire.md`.

- **Aide au logement versée au propriétaire** : les courriers d'impayé ne réclament plus que la part du locataire, en mentionnant l'aide attendue de la CAF/MSA. Sont concernés la relance, la mise en demeure, l'échéancier, la lettre à la caution, le signalement à la CAF, la saisine du commissaire de justice et la restitution du dépôt. L'avis d'échéance déduit l'aide et indique le reste à charge. Le relevé de compte et l'attestation de paiements à jour distinguent les deux parts. En cas de paiement partiel, le reçu précise que la part du locataire est réglée quand seul manque le versement de la CAF.
- **Le locataire choisit ce qu'il paie** : le champ « Ce paiement règle » respecte le mois qu'il désigne (article 1342-10 du Code civil). Sans indication, le paiement va aux sommes les plus anciennes, comme avant.
- **Quittances par e-mail** : l'accord du locataire se note dans l'assistant ou sur la fiche du bail, et figure au contrat. Sans cet accord, l'envoi par e-mail d'une quittance ou d'un avis affiche un avertissement.
- **Courriels cohérents** : un reçu partiel n'est plus annoncé comme une quittance, et le courriel de l'avis donne le même total que l'avis. Il n'est plus possible de faire un reçu pour un mois sans paiement.
- **Révision demandée en retard** : la hausse s'applique à la première période de loyer qui suit la réception de la lettre, plus au jour où elle est écrite.
- **Visites** : le contrat contient désormais la clause de visites (2 heures par jour ouvrable). Les lettres ne s'y réfèrent que si le bail la contient.
- **Colocation** : le paiement peut être attribué à un colocataire, qui reçoit un reçu de sa part. Un colocataire sorti mais encore solidaire peut recevoir une copie des relances et des mises en demeure.
- **Données personnelles** : un bouton « Données du locataire » exporte tout ce que l'appli détient sur lui. Une fois les délais de prescription passés, un rappel propose d'effacer les coordonnées d'un ancien locataire.
- **Autres corrections** : la retenue provisoire pour charges de copropriété est plafonnée à 20 % du dépôt. En tiers payant, la lettre d'accueil indique la part du locataire. En zone tendue, l'accusé de congé n'exige plus de justificatif. La demande d'informations sur les occupants est limitée au conjoint et aux colocataires.

## Nouveautés 2.8.0 (audit « gestionnaire expérimenté » et « UI/UX » du 5 décembre 2026)

Le détail des constats est dans `AUDIT-2026-12-05-pro-ux.md`.

- **Aide au logement versée au propriétaire (tiers payant)** : la part CAF/MSA attendue n'est plus comptée comme une dette du locataire. Les soldes, l'accueil, les cartes des biens et le bouton « Encaissé » distinguent la part CAF et la part du locataire. Un bouton « Aide CAF reçue » enregistre le versement en un clic. Une alerte prévient si l'aide n'arrive plus depuis plus de 2 mois.
- **Signalement CAF** : il n'est plus demandé à la 2ᵉ échéance impayée, mais quand la dette atteint 2 mois de loyer et charges nets de l'aide, comme le prévoit la règle.
- **Visale et assurance loyers impayés** : nouvelle alerte « Déclarer l'impayé » dès le premier mois, avec le lien vers l'espace Visale et un bouton « C'est déclaré ».
- **Départ d'un colocataire** : bouton « Un colocataire part » sur la fiche du bail. Il retire le colocataire, ajoute le remplaçant éventuel, calcule la fin de sa solidarité (6 mois après le congé, ou l'arrivée du remplaçant) et prépare l'avenant.
- **Page Loyers** : l'arriéré des mois précédents s'affiche sous chaque ligne et dans le bandeau.
- **Régularisations de charges en retard** : une seule alerte liste tous les exercices en retard, et elle devient urgente à l'approche de la prescription.
- **Restauration d'une copie** : l'appli compare la copie avec vos données (date, nombre et dernier paiement) et avertit si elle paraît plus ancienne.
- **Révision du loyer** : elle n'est plus proposée quand le locataire part dans moins de 60 jours.
- **Accueil** : les points à faire sont rangés en trois blocs (Urgent, À traiter, Plus tard), triés par logement. Les points non urgents ont un bouton « Plus tard » qui les met de côté 7 jours.
- **Interface** : la pastille DPE ne recouvre plus le montant dû. Les erreurs de saisie s'affichent dans la fenêtre, près du champ, et sont lues par les lecteurs d'écran. Au clavier, le focus reste dans la fenêtre ouverte et revient au bouton de départ à la fermeture. Le parcours « Ma première location » est masqué pour les baux repris en cours et placé après les informations du bail. Onglets d'un bien sur une grille régulière sur téléphone. Boutons « ? » plus faciles à toucher, gris plus contrasté, anneau de focus sur les champs.

## Nouveautés 2.7.0 (audit « propriétaire débutant » du 5 décembre 2026)

Le détail des constats est dans `AUDIT-2026-12-05-debutant.md`.

- **Zone tendue** : déduite du code postal quand la ville encadre les loyers (l'encadrement n'existe qu'en zone tendue), et demandée dans l'assistant si elle reste inconnue. Le préavis d'un mois et le loyer du précédent locataire sont alors appliqués dans le bail.
- **Encadrement des loyers** : le loyer de référence et le loyer de référence majoré se saisissent directement à l'étape « Loyer » de l'assistant, qui bloque tant qu'ils manquent puis compare le loyer au plafond. Le bail n'imprime plus « 0,00 €/m² ».
- **Contrat de bail** : il passe désormais par le contrôle des mentions obligatoires (DPE, ERP, zone tendue, encadrement, caution…) avant d'être créé.
- **Avant la signature** : la vérification finale, « Le bail est signé » et l'accueil listent ce qui manque (DPE, état des risques, zone tendue, plafonds, adresse et acte de la caution), avec un bouton « compléter ». Signer quand même demande de cocher une case explicite.
- **Caution** : prénom, nom et adresse exigés dans l'assistant ; nouvelle étape « Faire signer l'acte de cautionnement » dans le parcours.
- **Coordonnées du propriétaire** : code postal et ville obligatoires ; aide claire sur le SIRET (société ou meublé seulement).
- **Parcours** : l'annonce n'est plus cochée toute seule à la création du bail ; elle apparaît comme « étape passée ».
- **Bilan** : plus de conseil sur le régime réel sans loyers ni dépenses saisis ; plafond de déficit foncier majoré (21 400 €) pour la rénovation énergétique rappelé.

## Nouveautés 2.6.1 (mentions légales vérifiées avant chaque document)

- **Contrôle des mentions obligatoires** : avant de créer un courrier, l'appli vérifie que le bail renseigné contient tout ce que le document doit mentionner (coordonnées du propriétaire, adresse complète du logement, surface, DPE, ERP de moins de 6 mois, IRL, caution, n° d'allocataire…). Chaque manque a un bouton « compléter » qui ouvre la bonne fiche ; l'encadré se met à jour dès l'enregistrement. Si une mention obligatoire manque encore, l'appli demande confirmation avant de créer le document.
- **Fiche du bail** : civilité des locataires, coordonnées de la caution, nouvelle adresse du locataire sortant et trimestre IRL (s'il manquait) se corrigent désormais depuis « Modifier le bail ».
- **PDF à joindre au locataire** : fichier compressé, nom clair et triable (ex. 2026-11-quittance-de-loyer-dupont-24-rue-paul-bert.pdf), propriétés renseignées (titre, auteur = propriétaire, logement et référence).
- **Congé pour vente** : la mention indique que l'article 15-II est reproduit en annexe, et rappelle de joindre la notice d'information de l'arrêté du 13 décembre 2017.

## Nouveautés 2.6.0 (papier à en-tête professionnel)

- **Même en-tête sur tous les documents** (courriers, quittances, avis, actes, états des lieux, attestations, relevés, bilans) : monogramme à vos initiales (désactivable dans vos coordonnées), nom, qualité de bailleur, adresse, téléphone, e-mail, SIREN le cas échéant, puis la nature du document, sa référence et sa date.
- **Cartouche du logement** sous l'en-tête : adresse complète du logement loué (étage, porte), locataires, bail et sa référence.
- **Pied de page sur chaque page** imprimée ou en PDF : bailleur, logement, référence, « Page x / y », et zone de paraphes pour le bail, les actes et les états des lieux.
- **Quittance** refondue : montant en chiffres et en toutes lettres, période exacte, détail loyer et charges, date et mode de paiement, « Pour acquit », mention de gratuité.
- **Adresse du locataire** au format postal (norme AFNOR) : civilité, appartement et étage, voie, code postal et ville en capitales, pour l'enveloppe à fenêtre.
- **Avis d'échéance** : IBAN, bénéficiaire et libellé de virement à indiquer.
- **E-mails** : signature complète du bailleur et rappel du logement, du bail et de la pièce jointe ; l'adresse du logement est ajoutée à l'objet.
- Aperçus lisibles sur téléphone, sans changer la mise en page A4 des PDF.
- Les documents déjà enregistrés gardent leur présentation d'origine : ce sont des pièces datées.

## Nouveautés 2.5.4

- **Signature du bail** : si l'étape « logement décent » du parcours n'est pas cochée, il faut certifier la décence du logement (décret n° 2002-120) avant de déclarer le bail signé. Les points non conformes du bail (dépôt trop élevé, clause interdite…) sont rappelés au même moment.

## Nouveautés 2.5.3 (test d'un bail complet, décembre 2026)

- **Acte de cautionnement** : la caution doit recopier elle-même la mention de l'article 2297 du Code civil, avec le montant en chiffres et en toutes lettres, à peine de nullité (article 22-1 de la loi de 1989). L'acte la présente dans un encadré, écrit le montant en lettres et ajoute, pour une caution solidaire, la renonciation aux bénéfices de discussion et de division. L'ancienne mention, selon laquelle la loi ELAN avait supprimé cette obligation, était inexacte.
- **Clauses interdites** : pénalités, frais de relance, interdiction des animaux, visites le dimanche, retenue forfaitaire… écrites dans les conditions particulières sont repérées et bloquent le bail.
- **Bail** : préavis d'un mois en zone tendue dans tous les cas ; nom du bailleur et mention « Le locataire » au-dessus des signatures ; « prix de l'énergie indexés au 1er janvier » de l'année du DPE.
- **Dates** : « 1er » au lieu de « 1 » pour le premier jour du mois dans tous les documents.
- **Encaissement** : le montant proposé est ce qui reste dû (par exemple le premier loyer au prorata).

## Nouveautés 2.5.2 (veille et contrôle de décembre 2026)

- **Encadrement des loyers** prolongé jusqu'au 24 novembre 2028 ; le locataire a désormais un an pour contester un complément de loyer ou un loyer au-dessus du plafond (loi n° 2026-1072).
- **Nouvelle notice d'information** (arrêté du 9 octobre 2026) : le bail et le récépissé des annexes citent la bonne notice selon la date de signature.
- **Déclaration du loyer aux impôts** à partir de 2027 (« Gérer mes biens immobiliers », amende de 150 € sinon) : rappel dans les alertes et l'agenda.
- **Fiscalité** : plafond micro-BIC de 83 600 €, prélèvements sociaux de 18,6 % en meublé, déficit foncier doublé prolongé pour 2026-2027 ; le bilan d'une année passée utilise les taux de cette année-là.
- **Téléphone** : tous les onglets des Courriers sont visibles. **Décence** : punaises de lit.

Détail dans [AUDIT-2026-12.md](AUDIT-2026-12.md), section 5.

## Nouveautés 2.5.0 (audit du 3 décembre 2026)

Détail dans [AUDIT-2026-12.md](AUDIT-2026-12.md).

- **Parcours « Ma première location »** sur chaque logement : toutes les étapes dans l'ordre (diagnostics, décence, règles de la commune, assurance, vide ou meublé, loyer, annonce, locataire, bail, état des lieux, signature, assurance du locataire, encaissements, formalités du meublé, impôts, copie de sécurité), cochées automatiquement ; « Relouer ce logement » au départ d'un locataire.
- **Formulaire du logement allégé** : 16 champs au départ au lieu de 42.
- **Guides pour débutant** : l'essentiel en 6 étapes, vide ou meublé, fixer le loyer, logement décent, faux dossiers et garanties.
- **Pièces jointes** par logement (bail signé, diagnostics, attestations, factures…), incluses dans les copies de sécurité.
- **Mes échéances dans l'agenda** : export des dates clés avec rappel 7 jours avant.
- **Nouvelles alertes** : entretien de la chaudière, immatriculation et CFE du meublé, logement vide, règles légales à vérifier.
- Indices des loyers du 3e trimestre 2026.
