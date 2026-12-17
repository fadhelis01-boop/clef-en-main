# Audit « propriétaire débutant » n° 3 — 17 décembre 2026 (version 2.15.0)

## Point de vue et méthode

Je me suis mis à la place d'un propriétaire qui **vient de signer son premier bail** et ouvre l'appli pour la suite. Deux cas, essayés dans l'aperçu local, en partant d'une appli vide :

1. **Bail signé ailleurs** (modèle papier, site, agence), repris avec « D'un bail déjà signé, en cours » :
   - appartement T2 de 38 m² à Toulouse, en copropriété, construit en 1975 ;
   - location vide, une locataire, une caution ;
   - signé le 15 décembre, entrée le 1er janvier 2027, loyer dû le 5.
2. **Bail préparé dans l'appli**, puis « Le bail est signé » :
   - studio de 24 m² à Toulouse, construit en 1990 ;
   - location meublée, garantie Visale ;
   - signé le 16 décembre, entrée le 20 décembre.

Pour chaque cas, j'ai lu l'accueil, la fiche du bail, le parcours « Ma première location » et les alertes. J'ai ensuite avancé l'horloge au 22 décembre, au 3 et au 6 janvier, puis au 10 février 2027. J'ai aussi ouvert l'état des lieux, les attestations, la modification du bail et le récépissé des annexes. Des recherches dans le code ont complété l'essai. Toutes les données de test ont été effacées.

Les audits débutant n° 1 (préparation du bail) et n° 2 (première année) ont été corrigés en 2.7.0 et 2.14.0 ; leurs corrections tiennent. Celui-ci porte sur **les jours et les semaines qui suivent la signature**.

## Ce qui tient bien

- **Assistant de bail** :
  - le conjoint ou partenaire du locataire est demandé ;
  - case « pas de locataire depuis 18 mois » en zone tendue ;
  - premier loyer au prorata (205,16 € pour 12 jours) ;
  - rappel de la PNO en copropriété ;
  - échéance DPE E (2034) annoncée.
- **Parcours « Ma première location »** (bail préparé dans l'appli) : 17 étapes claires. Il couvre la signature à distance, les annexes contre récépissé, l'attestation d'assurance, le dépôt noté à part, l'immatriculation du meublé, la CFE et la copie de sécurité.
- **Alertes après l'entrée** :
  - état des lieux manquant (urgent) ;
  - dépôt de garantie à noter ;
  - immatriculation sous 15 jours ;
  - déclaration initiale de CFE avant le 31 décembre ;
  - attestation d'assurance ;
  - PNO.
- **État des lieux** : compteurs (avec numéros PDL et PCE), entretien de la chaudière, détecteur de fumée, clés remises, inventaire légal du meublé (11 éléments du décret 2015-981), locataire absent ou qui refuse de signer.
- **Attestations** : neuf modèles, dont l'attestation de loyer pour la CAF, le versement du dépôt de garantie et la remise des clés.
- **Récépissé des annexes** : il ajoute les extraits du règlement de copropriété quand le logement est en copropriété.
- **Modification du bail** : le loyer ne peut pas être changé hors révision IRL ou avenant. C'est juste pour un changement de contrat, mais voir C2 pour une erreur de saisie.
- **Avis et quittances par e-mail** (2.15.0) : la première demande part bien au premier mois.

## Angles morts constatés

### Graves : ils coûtent de l'argent ou une preuve

| N° | Constat (mesuré) | Conséquence pour le débutant | Correction proposée |
|---|---|---|---|
| C1 | **Un bail tout juste signé ailleurs est traité comme un bail ancien.** Avec « bail déjà signé, en cours », l'appli coupe tout l'accompagnement de l'entrée. Mesures :<br>– pas de parcours ;<br>– pas d'alerte « état des lieux d'entrée manquant », « dépôt de garantie reçu ? » ni « contrat absent du dossier » : le 6 janvier comme le 10 février, rien ;<br>– jamais de demande de scan du bail signé ni de l'acte de caution ;<br>– textes faux pour ce cas : « Il figurera dans le contrat » (accord pour les quittances par e-mail), « un acte de cautionnement sera préparé », « rien ne manque pour la signature », « Le suivi des loyers démarre le 1er décembre 2026 » (avant le début du bail). | C'est le cas le plus courant pour un premier bail, signé sur un modèle trouvé ailleurs. Le débutant n'est rappelé ni pour l'état des lieux, ni pour le dépôt, ni pour les preuves. Au premier litige, le dossier pour l'avocat est vide. | Dans l'assistant « bail déjà signé », demander : « Le locataire est-il entré il y a moins de 2 mois, ou va-t-il entrer ? ». Si oui, traiter le bail comme une entrée :<br>– parcours réduit aux étapes d'après la signature (état des lieux, annexes, assurance, dépôt, premier loyer, immatriculation, copie) ;<br>– alertes de l'entrée actives ;<br>– demande des scans du bail signé, de l'acte de caution et des diagnostics remis.<br>Textes adaptés au bail déjà signé. Suivi des loyers jamais avant la date d'effet. |
| C2 | **Aucune façon de corriger une erreur de saisie.** Après la signature (ou pour un bail repris), « Modifier le bail » ne permet de changer ni le loyer, ni les charges, ni le dépôt, ni la date d'effet, ni le type de bail, ni la durée. Le texte renvoie à la révision ou à l'avenant, et « Abandonner » n'est proposé qu'en brouillon. | Une faute de frappe (620 au lieu de 602, 1er janvier au lieu du 1er février) fausse tout : compte du locataire, impayés, relances, quittances, avis par e-mail, bilan fiscal. Le débutant reste bloqué, ou envoie des documents faux. | Bouton « Corriger une erreur de saisie », distinct de l'avenant. Le propriétaire confirme que le bail signé porte bien la nouvelle valeur. Les documents non envoyés sont refaits ; ceux déjà envoyés sont signalés (« la quittance de décembre a été envoyée avec l'ancien montant »). La correction est gardée dans l'historique. |
| C3 | **Diagnostics obligatoires non contrôlés à la signature.** Studio construit en 1990 :<br>– « Le bail est signé » est accepté sans aucun avertissement ;<br>– l'étape « Commander les autres diagnostics » reste ouverte après la signature ;<br>– seuls le DPE et l'état des risques sont vérifiés (code : `prerequisSignature`), pas l'électricité, le gaz, l'amiante ni le plomb, alors que l'année de construction est connue ;<br>– le récépissé des annexes liste « plomb (si avant 1949) » et « électricité/gaz (si plus de 15 ans) » sans tenir compte du logement. | Un diagnostic obligatoire absent du dossier remis au locataire engage la responsabilité du bailleur. Le débutant croit son dossier complet, puisque l'appli a accepté la signature. | À la signature, déduire de l'année de construction (et de l'installation, si connue) les diagnostics exigés, et les lister comme ceux qui manquent. Récépissé limité aux pièces qui concernent ce logement. Après la signature, étape renommée « Régulariser : remettre les diagnostics manquants ». |
| C4 | **Visale : ni numéro de visa ni contrat de cautionnement vérifiés.** Bail avec Visale, visa laissé vide : la signature est acceptée sans un mot. Aucune étape ne rappelle que le bailleur doit accepter le visa et signer en ligne le contrat de cautionnement Visale. | Si le contrat Visale n'est pas signé dans les conditions prévues, la garantie ne couvre pas l'impayé. Le débutant croit être garanti. | À la signature, exiger le numéro de visa et une case « contrat de cautionnement Visale signé sur visale.fr », avec un lien vers la page officielle. Étape du parcours dédiée. *Moment exact où le contrat Visale doit être signé : à vérifier sur visale.fr avant de rédiger le texte.* |

### Importants : le débutant ne sait pas qu'il doit agir, ou agit trop tôt

| N° | Constat (mesuré) | Conséquence | Correction proposée |
|---|---|---|---|
| C5 | **Le premier loyer est exigé à la date d'entrée, même si le bail fixe un autre jour.** Bail repris, entrée le 1er janvier, loyer dû le 5 :<br>– l'appli fixe l'échéance au 1er ;<br>– le 6 janvier : « Loyer impayé — 5 jours de retard », avec le bouton « Relance amiable ».<br>Studio entré le 20 décembre :<br>– l'accueil affiche « Impayé » dès le 22 ;<br>– le 3 janvier, alerte urgente « Déclarer l'impayé à Visale ». | Relance envoyée un jour après l'échéance réelle (ou avant) : la relation commence par un rappel injustifié. Déclaration à Visale déclenchée dès le 3e jour. | Première échéance au jour prévu par le bail, sauf si le bail prévoit un paiement à l'entrée (question dans l'assistant : « Le premier loyer est-il payé à la remise des clés ? »). Alerte Visale seulement après une relance restée sans effet, ou selon le délai du contrat Visale. Pas de « Impayé » rouge avant le délai de grâce de 3 jours. |
| C6 | **L'état des lieux ne se signe pas sur l'écran.** Il se remplit sur le téléphone, pièce par pièce, mais la signature suppose de l'imprimer. Il n'y a ni signature au doigt, ni envoi immédiat au locataire. | Sur place, le jour des clés, sans imprimante, l'état des lieux n'est signé par personne. Il n'est donc pas contradictoire et ne prouve rien à la sortie. C'est la situation la plus fréquente. | Signature au doigt du bailleur et de chaque locataire, datée et horodatée, intégrée au PDF. Envoi immédiat du PDF au locataire par e-mail ou partage, gardé dans « Envoyés ». Réutilisable pour l'état des lieux de sortie. |
| C7 | **Caution : l'exemplaire du bail n'est pas prévu, et la mention manuscrite est datée.** Le parcours dit « un exemplaire [de l'acte] pour elle, un pour vous ». Rien ne prévoit de remettre à la caution un exemplaire du **contrat de location** (article 22-1 de la loi de 1989). L'acte porte « Mention ci-dessus recopiée de sa main ». Or, depuis la réforme des sûretés (2022), la caution doit apposer elle-même la mention, à la main ou par signature électronique (article 2297 du code civil). | Caution qui conteste son engagement faute d'avoir reçu le bail. Le débutant croit, à tort, que la signature électronique de la caution est impossible. | Étape et récépissé « remise d'un exemplaire du bail à la caution ». Texte de l'acte et du parcours mis à jour (mention apposée par la caution elle-même, manuscrite ou électronique). *Textes à vérifier avant la correction.* |
| C8 | **Permis de louer jamais demandé.** L'étape « Vérifier les règles de votre commune » est cochée dès que la zone tendue est renseignée. Le permis de louer (autorisation ou déclaration préalable) n'est qu'une case décochée par défaut dans la fiche du logement : l'appli suppose « non » sans poser la question. | Dans une commune qui l'impose, louer sans autorisation ni déclaration expose à une amende administrative (plusieurs milliers d'euros). Le débutant pense avoir vérifié, puisque l'étape est cochée. | Question explicite « Votre commune impose-t-elle un permis de louer ? Oui / Non / Je ne sais pas », avec un lien vers le site de la mairie. L'étape reste ouverte tant que la réponse est « je ne sais pas ». |
| C9 | **Assurances : priorité trop basse après l'entrée.** « Attestation d'assurance à demander » et « Assurance PNO à renseigner » restent au niveau le plus bas (« Plus tard »), même des semaines après la remise des clés. Rien n'explique ce que le bailleur peut faire si le locataire ne s'assure pas. | Premier sinistre (dégât des eaux) sans assurance du locataire. PNO pourtant obligatoire en copropriété. | Dès l'entrée, priorité « à traiter » pour les deux. Après 1 mois sans attestation, proposer la mise en demeure existante et rappeler les deux suites possibles : clause résolutoire, ou assurance souscrite pour le compte du locataire. |

### À améliorer

| N° | Constat | Correction proposée |
|---|---|---|
| C10 | La fiche d'un bail signé de la veille affiche « Dossier pour l'avocat » et « Décision du juge » en tête, et « Révision IRL : prochain indice pas encore publié ». C'est anxiogène et sans objet la première année. | Boutons de contentieux visibles seulement en cas d'impayé, de procédure ou de litige noté. Afficher « Première révision possible le 20/12/2027 ». |
| C11 | Meublé démarré le 20 décembre : l'alerte « CFE des locations meublées (15 décembre) » apparaît le 22, alors que la date est passée et que la CFE n'est pas due l'année du début d'activité. | Ne pas afficher l'échéance de paiement de la CFE la première année. Garder la déclaration initiale. *Exonération de l'année de création à vérifier (CGI, article 1478).* |
| C12 | Accueil, « Ce mois-ci » : un bail qui commence le mois suivant apparaît avec « — », « À venir » et un bouton « Quittance ». | Ne lister que les baux qui ont une échéance ce mois-ci ; sinon, « Entrée prévue le 1er janvier ». |
| C13 | Envoi du contrat de bail à signer : l'appli propose « Signifié par commissaire de justice » et le recommandé, mais pas « Faire signer ». | Pour le contrat : « Imprimer en 2 exemplaires à parapher » ou « Signature électronique (service qui identifie les signataires) », puis « Le bail est signé ». |
| C14 | État des lieux d'un studio (1 pièce) : il propose par défaut entrée, séjour, cuisine, chambre, salle d'eau, WC. | Pièces par défaut selon le type de logement et le nombre de pièces. |
| C15 | Mode de paiement « Prélèvement (avec l'accord du locataire) » : rien ne dit qu'un particulier a besoin d'un identifiant de créancier SEPA (ICS), obtenu auprès de sa banque, et d'un mandat signé. | Une ligne d'explication, et conseil du virement permanent pour démarrer. |

## Priorités proposées

1. **C1 et C2** : ils touchent tous les débutants qui ont signé ailleurs ou qui ont fait une faute de frappe, et le reste de l'appli s'appuie sur ces données.
2. **C3, C4, C6** : preuves et garanties, impossibles à rattraper après coup.
3. **C5, C7, C8, C9** : éviter les maladresses des premières semaines.
4. **C10 à C15** : confort et clarté.

Les points marqués « à vérifier » (règles Visale, article 2297, article 22-1, exonération de CFE) seront confirmés dans les textes officiels avant toute correction.

## Suite donnée (version 2.16.0, 17 décembre 2026)

Les quinze constats sont corrigés.

- **C1** : nouvelle question « signé il y a moins de 2 mois » dans l'assistant. Le bail récent est suivi dès l'entrée, sans reprise ; l'appli réclame état des lieux, dépôt, assurance, scans du bail et de l'acte de caution. Les textes « sera préparé » et « rien ne manque pour la signature » ne s'affichent plus pour un bail déjà signé.
- **C2** : « Corriger une erreur de saisie » sur la fiche du bail, avec case de confirmation, journal des corrections, documents non envoyés refaits et liste des documents déjà partis.
- **C3** : plomb, amiante, électricité et gaz contrôlés avant la signature ; étape « Régulariser » après ; récépissé des annexes adapté au logement.
- **C4** : visa et contrat de cautionnement Visale signé avant le bail exigés ; bouton « Visale » sur la fiche.
- **C5** : première échéance au jour prévu au bail ; 3 jours de grâce sur l'accueil ; déclaration Visale/GLI proposée après 10 jours ou une relance.
- **C6** : signature au doigt de l'état des lieux (bailleur et chaque locataire), reprise sur le PDF avec l'heure.
- **C7** : mention « apposée par la caution elle-même » (article 2297 du Code civil) ; remise d'un exemplaire du bail à la caution (article 22-1).
- **C8** : permis de louer Oui / Non / Je ne sais pas, vérifié avant la signature.
- **C9** : attestation d'assurance en priorité après l'entrée, urgente après 30 jours ; PNO en copropriété en priorité.
- **C10** : outils contentieux masqués sans impayé ni procédure ; date de la première révision affichée.
- **C11** : pas de rappel de paiement de CFE l'année du début de la location meublée.
- **C12** : « Pas encore entré » sur l'accueil, sans bouton Quittance.
- **C13** : panneau « Faire signer » pour le bail et l'acte de caution, sans « Signifié » ni « Par courrier ».
- **C14** : pièces par défaut d'un studio.
- **C15** : rappel ICS et mandat SEPA pour le prélèvement.

Tests automatiques : 243 réussis (12 nouveaux).
