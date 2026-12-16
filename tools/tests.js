// Tests automatiques des calculs (sans navigateur) :  node tools/tests.js
// Lancés par tools/build.py avant toute publication.
const fs=require('fs'), path=require('path'), vm=require('vm');
const root=path.join(__dirname,'..');
const ctx={console, setTimeout, clearTimeout, window:{addEventListener(){}}, document:{addEventListener(){}}, navigator:{userAgent:'test'}, location:{protocol:'file:'}, toast(){}};
vm.createContext(ctx);
for(const f of ['regles.js','js/core.js','js/store.js','js/metier.js','js/textes.js','js/notice2017.js','js/docs.js','js/envoi.js','js/mensuel.js','js/charges.js','js/assistant.js','js/plus.js','js/express.js','js/parcours.js','js/coffre.js']) vm.runInContext(fs.readFileSync(path.join(root,f),'utf8'), ctx, {filename:f});
let ok=0, ko=0;
const t=(nom, got, exp)=>{ const g=JSON.stringify(got), e=JSON.stringify(exp); if(g===e){ ok++; } else { ko++; console.log('ÉCHEC', nom, '\n  obtenu :', g, '\n  attendu:', e); } };
vm.runInContext(`
  STATE = emptyState(); save = function(){}; toast = function(){};
  todayISO = function(){ return '2026-10-02'; };
  STATE.bailleurs.push({id:'bl1', type:'physique', nom:'Durand', prenom:'Claire', adresse:'1 rue A', cp:'69003', ville:'Lyon'});
  STATE.biens.push({id:'bi1', bailleurId:'bl1', statut:'actif', adresse:'5 rue B', cp:'69004', ville:'Lyon', surface:42, pieces:2, dpe:{classe:'D'}, diagnostics:{erp:'2026-09-15', dpe:'2024-03-10'}, zoneTendue:true, encadrement:{actif:true, loyerRefMaj:16.2}, servitudeRPConnue:true, regime:'mono'});
  STATE.baux.push({id:'ba1', bienId:'bi1', bailleurId:'bl1', statut:'actif', type:'vide', dateDebut:'2025-03-10', jourPaiement:5, terme:'echoir', loyerHC:680, charges:60, chargesType:'provision', depot:680,
    irl:{trimestre:'2024-T4'}, revision:true, historiqueLoyer:[{du:'2025-03-10', loyerHC:680, charges:60}], locataires:[{nom:'Martin', prenom:'Paul'}], garants:[]});
`, ctx);
const R_=(c)=>vm.runInContext(c, ctx);
// référentiel daté
t('IRL T2 2026', R_("irlValeur('2026-T2')"), 148.37);
t('Prélèvements sociaux LMNP par année', R_("[R('prelevementsSociauxMeuble','2024-12-31'), R('prelevementsSociauxMeuble','2025-12-31'), R('prelevementsSociaux','2025-12-31')]"), [17.2, 18.6, 17.2]);
t('Notice d\'information selon la signature', R_("[/9 octobre 2026/.test(R('noticeInformation','2026-10-17')), /9 octobre 2026/.test(R('noticeInformation','2026-10-18'))]"), [false, true]);
t('Plafond micro-BIC par année', R_("[R('microBicPlafond','2025-12-31'), R('microBicPlafond','2026-12-31')]"), [77700, 83600]);
t('Dépôt max vide', R_("R('depotMaxVide')"), 1);
t('Décence 2026 : minimum F', R_("R('decenceDPE','2026-10-02')"), 'F');
t('Décence 2028 : minimum E', R_("R('decenceDPE','2028-01-01')"), 'E');
t('Commandement 2022 : 8 semaines', R_("R('commandementDelai','2022-01-01')"), 8);
t('Commandement 2026 : 6 semaines', R_("R('commandementDelai')"), 6);
t('Classe G interdite en 2026', R_("classeInterdite('G','2026-10-02')"), 'err');
t('Classe F autorisée en 2026', R_("classeInterdite('F','2026-10-02')"), false);
// dates
t('addMonths fin de mois', R_("addMonths('2026-01-31',1)"), '2026-02-28');
t('Prorata 1er mois (22 j / 31)', R_("echeancesBail(byId('baux','ba1'),'2025-03-31')[0].montant"), 525.16);
t('Échéance bail vide 3 ans', R_("echeanceBail(byId('baux','ba1'),'2026-10-02')"), '2028-03-09');
t('Congé bailleur : 6 mois avant (même quantième)', R_("dateLimiteCongeBailleur(byId('baux','ba1')).limite"), '2027-09-09');
t('Préavis locataire zone tendue', R_("preavisLocataire(byId('baux','ba1'))"), 1);
// compte locatif
R_(`upsert('paiements',{id:'p1', bailId:'ba1', date:'2026-07-05', montant:12365.16}); upsert('paiements',{id:'p2', bailId:'ba1', date:'2026-08-06', montant:300});`);
t('Solde dû', R_("compteLocatif(byId('baux','ba1')).solde"), 1180);
t('Mois impayés', R_("moisImpayes(byId('baux','ba1')).map(l=>l.key+':'+l.etat)"), ['2026-08:partiel','2026-09:impaye']);
t('Date de paiement de juillet', R_("etatMois(byId('baux','ba1'),'2026-07').payeLe"), '2026-07-05');
// révision IRL
t('Révision IRL', R_("(r=>[r.ref,r.prochainTrim,r.nouveau,r.enRetard])(revisionInfo(byId('baux','ba1')))"), ['2024-T4','2025-T4',685.36,true]);
R_(`byId('biens','bi1').dpe.classe='F';`);
t('Gel des loyers classe F', R_("revisionInfo(byId('baux','ba1')).possible"), false);
R_(`byId('biens','bi1').dpe.classe='D';`);
// contrôles de conformité
t('Encadrement dépassé', R_("controlesBail(Object.assign({},byId('baux','ba1'),{loyerHC:720}), byId('biens','bi1')).some(c=>c.lv==='err' && /Encadrement/.test(c.t))"), true);
t('Dépôt trop élevé', R_("controlesBail(Object.assign({},byId('baux','ba1'),{depot:1400}), byId('biens','bi1')).some(c=>c.lv==='err' && /Dépôt/.test(c.t))"), true);
t('Bail mobilité sans dépôt', R_("depotMax({type:'mobilite', loyerHC:600})"), 0);
t('Meublé : 2 mois', R_("depotMax({type:'meuble', loyerHC:600})"), 1200);
// dépôt de garantie : délai et pénalité
R_(`const b=byId('baux','ba1'); b.fin={remiseCles:'2026-07-01', edlConforme:true};`);
t('Restitution : 1 mois, 3 mois de retard', R_("(r=>[r.limite,r.retard,r.penalite])(restitutionInfo(byId('baux','ba1')))"), ['2026-08-01',3,204]);
delete ctx.x;
// vétusté
t('Vétusté peinture 6 ans', R_("partLocataireVetuste(1000,'peinture',6)"), 428.57);
// charges : décompte d'exercice (syndic, 1er juillet – 30 juin), quote-part, gardien 75 %, prorata de présence
R_(`byId('baux','ba1').fin=null;
  STATE.decomptes.push({id:'dc1', bienId:'bi1', du:'2024-07-01', au:'2025-06-30', quotePart:100, lignes:[
    {nature:'eau', total:400}, {nature:'gardien', total:1000}, {nature:'non_recup', total:300}, {nature:'taxes', total:200, pct:100}]});`);
t('Décompte : total et récupérable', R_("(T=>[T.total,T.recup])(decompteTotaux(byId('decomptes','dc1')))"), [1900, 1350]);
t('Présence du locataire sur l\'exercice', R_("occupationPeriode(byId('baux','ba1'),'2024-07-01','2025-06-30').jours"), 113);
t('Provisions appelées sur la période', R_("provisionsPeriode(byId('baux','ba1'),'2024-07-01','2025-06-30')"), 222.58);
t('Régularisation : part et solde', R_("(r=>[r.parts,r.solde])(regulCalc(byId('baux','ba1'), byId('decomptes','dc1')))"), [417.95, 195.37]);
t('Régularisation exigible un mois après', R_("regulCalc(byId('baux','ba1'), byId('decomptes','dc1')).exigible"), '2026-11-02');
t('Régularisation tardive (après fin 2026 ? non)', R_("regulCalc(byId('baux','ba1'), byId('decomptes','dc1')).tardive"), false);
t('Forfait interdit en vide hors colocation', R_("controlesBail(Object.assign({},byId('baux','ba1'),{chargesType:'forfait'}), byId('biens','bi1')).some(c=>c.lv==='err' && /forfait/.test(c.t))"), true);
// indices par zone, décence Outre-mer
t('Zone Corse', R_("irlZoneCp('20090')"), 'corse');
t('Zone Outre-mer', R_("irlZoneCp('97400')"), 'outremer');
t('IRL Corse T2 2026', R_("irlValeur('2026-T2','corse')"), 146.22);
t('IRL Outre-mer avant la création (repli national)', R_("irlValeur('2019-T1','outremer')"), 129.38);
t('Outre-mer : G encore autorisé en 2026', R_("classeInterdite('G','2026-10-02',{cp:'97400'})"), false);
t('Outre-mer : G interdit en 2028', R_("classeInterdite('G','2028-02-01',{cp:'97400'})"), 'err');
// étalement des hausses au renouvellement (art. 17-2 et 25-9)
t('Vide, hausse > 10 % : par sixième', R_("etalementHausse(600,690,false,3).length"), 6);
t('Vide, hausse ≤ 10 % : par tiers', R_("etalementHausse(600,640,false,3).map(e=>e.loyer)"), [613.33, 626.67, 640]);
t('Meublé, hausse ≤ 10 % : en une fois', R_("etalementHausse(600,640,true,1).length"), 1);
t('Meublé, hausse > 10 % : par tiers annuel', R_("etalementHausse(600,700,true,1).length"), 3);
// révision automatique : lettre préparée, loyer appliqué seulement à l'envoi
R_(`byId('baux','ba1').historiqueLoyer=[{du:'2025-03-10', loyerHC:680, charges:60}]; byId('baux','ba1').derniereRevision=''; byId('biens','bi1').dpe.classe='D';`);
t('Lettre de révision préparée automatiquement', R_("preparerRevisionsAuto()"), 1);
t('Loyer inchangé avant l\'envoi', R_("loyerA(byId('baux','ba1'), '2026-12-01').loyerHC"), 680);
t('Pas de 2e lettre le lendemain', R_("preparerRevisionsAuto()"), 0);
R_(`journaliserEnvoi(STATE.docs.find(d=>d.type==='revision_irl'), 'lrar', 'test');`);
t('Loyer révisé appliqué après l\'envoi', R_("loyerA(byId('baux','ba1'), '2026-12-01').loyerHC"), 685.36);
t('Révision marquée faite', R_("revisionInfo(byId('baux','ba1')).dejaFaite"), true);
// courrier rapide : documents sans logement enregistré
R_(`refresh=function(){}; go=function(){}; openEnvoi=function(){}; proposerCopie=function(){};
  window.__nb = {biens:STATE.biens.length, baux:STATE.baux.length, pays:STATE.paiements.length};
  window.__fiche = {id:'fi_t1', bailleur:{type:'physique', prenom:'Ana', nom:'Rossi', adresse:'2 quai Y', cp:'13002', ville:'Marseille'}, locataires:[{prenom:'Léo', nom:'Petit'}], garants:[{type:'personne', prenom:'Marc', nom:'Petit', adresse:'Nice'}],
    bien:{adresse:'9 rue Z', cp:'13001', ville:'Marseille', surface:30, pieces:1, dpe:{classe:'D'}}, bail:{type:'meuble', dateDebut:'2024-09-01', loyerHC:600, charges:50, chargesType:'provision', depot:1200, irlTrim:'2024-T2'}};
  upsert('fiches', window.__fiche); expressCharger(window.__fiche);`);
const XP="ctxBail('xpba_fi_t1')";
const gen=(type,d)=>R_(`(()=>{ const x=${XP}; const d=${JSON.stringify(d)}; expressAvantGen('${type}', x, d, true); if(DOCS['${type}'].prepare) DOCS['${type}'].prepare(x,d); const h=DOCS['${type}'].gen(x,d); return h.replace(/<[^>]+>/g,' ').replace(/\\s+/g,' '); })()`);
t('Rapide : contexte reconstruit', R_(`${XP}.bail.loyerHC + '|' + ${XP}.bl.nom + '|' + ${XP}.bien.ville`), '600|Rossi|Marseille');
t('Rapide : quittance complète', /Quittance de loyer/.test(gen('quittance',{mois:'2026-09', montantRecu:'', datePaiement:'2026-09-03'})) && /650,00/.test(gen('quittance',{mois:'2026-09', montantRecu:''})), true);
t('Rapide : paiement partiel → reçu', /Reçu de paiement partiel/.test(gen('quittance',{mois:'2026-09', montantRecu:400})), true);
t('Rapide : avis avec solde antérieur', /Solde antérieur restant dû/.test(gen('avis_echeance',{mois:'2026-11', soldeAnterieur:120})), true);
t('Rapide : relance', /1 180,00|1 180,00/.test(gen('relance',{niveau:'1', montant:1180, periode:'septembre'})), true);
t('Rapide : contrat de bail meublé', /Logement meublé/.test(gen('contrat_bail',{})), true);
t('Rapide : acte de caution', /Marc Petit/.test(gen('acte_caution',{garant:0, plafond:20000, duree:'determinee', dateFin:'2027-09-01'})), true);
t('Rapide : attestation de loyer', /600,00/.test(gen('attestation',{typeAtt:'loyer_caf'})), true);
t('Rapide : révision IRL (indice du bail)', /Révision annuelle du loyer/.test(gen('revision_irl',{nouveau:610, effet:'2026-10-02', quand:'non'})), true);
R_(`upsert('decomptes', {id:'dc_x', express:true, ficheId:'fi_t1', bienId:'xpbi_fi_t1', du:'2025-01-01', au:'2025-12-31', quotePart:100, lignes:[{nature:'eau', total:365}]});`);
t('Rapide : décompte rangé dans la fiche', R_("byId('fiches','fi_t1').decomptes.length"), 1);
t('Rapide : régularisation', /Régularisation des charges/.test(gen('regularisation_charges',{decompteId:'dc_x'})), true);
t('Rapide : aucune donnée suivie modifiée', R_("JSON.stringify({biens:STATE.biens.length, baux:STATE.baux.length, pays:STATE.paiements.length})===JSON.stringify(window.__nb) && !STATE.decomptes.some(d=>d.id==='dc_x')"), true);
t('Rapide : un bail rapide ne rejoint jamais les baux suivis', R_("upsert('baux', ctxBail('xpba_fi_t1').bail); STATE.baux.some(b=>b.id==='xpba_fi_t1')"), false);
R_(`EXPRESS.baux={}; EXPRESS.biens={}; EXPRESS.bailleurs={};`);
t('Rapide : contexte restauré après redémarrage', R_(`${XP}.bail.loyerHC`), 600);
t('Rapide : le document est bien enregistré', R_(`(()=>{ const n=STATE.docs.length; saveDoc('relance', ${XP}, {niveau:'1', montant:300, periode:'sept.', envoi:'simple'}); const d=STATE.docs[STATE.docs.length-1]; return STATE.docs.length===n+1 && d.express===true && !!d.ficheSnap && d.bailId==='xpba_fi_t1'; })()`), true);
t('Rapide : plusieurs quittances d\'un coup', R_(`(()=>{ const n=STATE.docs.length; saveDoc('quittance', ${XP}, {mois:'2026-06', moisFin:'2026-08'}); return STATE.docs.length-n; })()`), 3);
R_(`confirmBox=()=>Promise.resolve(true); window.__conv=expressConvertir('fi_t1');`);
// parcours « première location », pièces jointes, agenda, alertes (audit du 3 décembre 2026)
R_(`STATE.biens.push({id:'bi_p', bailleurId:'bl1', statut:'actif', adresse:'1 rue P', cp:'75011', ville:'Paris', surface:20, pieces:1, anneeConstruction:1930, dpe:{}, diagnostics:{}, createdAt:'2025-01-01'});`);
t('Diagnostics d\'un immeuble de 1930', R_("diagnosticsAFaire(byId('biens','bi_p')).map(d=>d.k)"), ['dpe','erp','crep','amiante','elec','gaz']);
t('Parcours d\'un logement libre : 16 étapes, aucune faite', R_("(E=>[E.length, E.filter(e=>e.ok).length])(etapesLocation(byId('biens','bi_p')))"), [16, 0]);
t('Parcours visible pour un logement libre', R_("parcoursVisible(byId('biens','bi_p'))"), true);
R_(`STATE.baux.push({id:'ba_p', bienId:'bi_p', bailleurId:'bl1', statut:'actif', type:'meuble', dateDebut:'2026-09-01', loyerHC:700, charges:50, chargesType:'forfait', depot:1400, jourPaiement:1, historiqueLoyer:[{du:'2026-09-01', loyerHC:700, charges:50}], locataires:[{nom:'Dubois'}], garants:[]});`);
t('Meublé : étape immatriculation ajoutée', R_("etapesLocation(byId('biens','bi_p')).some(e=>e.k==='siret')"), true);
t('Meublé sans SIRET : alerte', R_("(()=>{ const L=[]; alertesSupplementaires(L); return L.some(a=>/immatriculation/.test(a.titre)); })()"), true);
t('Pièce jointe incluse dans les copies', R_("(()=>{ STATE.pieces.push({id:'pc_t', bienId:'bi_p', fichier:'pj_test', nom:'bail.pdf'}); return photoIdsOf(STATE).includes('pj_test'); })()"), true);
t('Export agenda : échéances et rappel mensuel', R_("(()=>{ let txt=''; const old=downloadBlob; downloadBlob=(b)=>{ txt=b.__txt||''; }; const OB=typeof Blob!=='undefined'?Blob:undefined; Blob=function(parts){ this.__txt=parts.join(''); }; exporterEcheances(); Blob=OB; downloadBlob=old; return /BEGIN:VEVENT/.test(txt) && /RRULE:FREQ=MONTHLY/.test(txt) && /TRIGGER:-P7D/.test(txt); })()"), true);
R_(`byId('biens','bi_p').parcours={annonce:true, candidats:true, decence:true}; byId('baux','ba_p').statut='preavis'; byId('baux','ba_p').fin={date:'2026-09-20', remiseCles:'2026-09-20'}; cycleDeVie();`);
t('Relocation : étapes du locataire précédent remises à zéro', R_("(p=>[!!p.annonce, !!p.candidats, !!p.decence])(byId('biens','bi_p').parcours)"), [false, false, true]);
t('Relocation : titre du parcours', R_("/Relouer ce logement/.test(parcoursHtml(byId('biens','bi_p')))"), true);
// contrat type au texte du décret n° 2026-596 (JO du 7 juillet 2026)
const bailTxt=()=>R_("genBail(ctxBail('ba1')).replace(/<[^>]+>/g,' ').replace(/\\s+/g,' ')");
t('Clause résolutoire au texte officiel', bailTxt().includes("Le contrat de location est résilié de plein droit pour défaut de paiement du loyer ou des charges aux termes convenus ou pour non versement du dépôt de garantie. La clause de résiliation de plein droit ne produit effet que six semaines après la date d'un commandement de payer demeuré infructueux."), true);
t('Rubriques numérotées comme le modèle officiel', /VIII\. Clause résolutoire.*IX\. Honoraires.*X\. Autres conditions.*XI\. Annexes/.test(bailTxt()), true);
t('Servitude absente si le logement n\'y est pas soumis', /Servitude de résidence principale/.test(bailTxt()), false);
R_(`byId('biens','bi1').servitudeRP=true;`);
t('Servitude mentionnée au texte officiel si le logement y est soumis', bailTxt().includes("il est à usage exclusif de résidence principale, au sens de l'article 2 de la loi du 6 juillet 1989 susmentionnée") && /mise en demeure fixé par le maire/.test(bailTxt()), true);
R_(`byId('biens','bi1').servitudeRP=false;`);
// clauses interdites, dates, signatures
t('Clauses interdites repérées', R_("clausesInterdites('Animaux interdits. Pénalité de 10 € par jour de retard. Pas d\\'animaux. Visites possibles le dimanche.').length"), 3);
t('Texte sans clause interdite', R_("clausesInterdites('Le locataire entretient le jardin. Les chiens d\\'attaque de 1re catégorie sont exclus.').length"), 0);
t('Contrôle du bail : clause interdite bloquante', R_("(()=>{ const b=Object.assign({}, byId('baux','ba1'), {conditionsParticulieres:'Pénalité de 5 € par jour de retard'}); return controlesBail(b, byId('biens','bi1')).some(c=>c.lv==='err' && /Conditions particulières/.test(c.t)); })()"), true);
t('Date au premier du mois : 1er', R_("fdate('2026-10-01')"), '1er octobre 2026');
t('Bail : nom du bailleur sous sa signature', /Le bailleur<br>/.test(R_("DOCS.contrat_bail.gen(ctxBail('ba1'), {})")), true);
t('Montants en toutes lettres', R_("[29520, 80000, 71, 91, 181, 200, 1001, 2000000, 760.5].map(eurosEnLettres)"), ['vingt-neuf mille cinq cent vingt euros','quatre-vingt mille euros','soixante et onze euros','quatre-vingt-onze euros','cent quatre-vingt-un euros','deux cents euros','mille un euros','deux millions d\'euros','sept cent soixante euros et cinquante centimes']);
t('Acte de caution : mention de l\'article 2297', R_("(h=>/Je m'engage en qualité de caution/.test(h) && /vingt mille euros/.test(h) && /divise ses poursuites/.test(h) && !/ELAN/.test(h))(genCaution(ctxBail('ba1'), {garant:0, plafond:20000, duree:'determinee', dateFin:'2029-03-10'}))"), true);
// papier à en-tête, quittance, adresse postale, e-mails
t('Monogramme : initiales', R_("[initialesBailleur({prenom:'Claire', nom:'Durand'}), initialesBailleur({type:'sci', raison:'SCI Les Tilleuls du Parc'})]"), ['CD','TP']);
t('Quittance : en-tête, logement, montant en lettres, pour acquit', R_("(()=>{ const x=ctxBail('ba1'); const h=DOCS.quittance.gen(x,{mois:'2026-08'}); return [/class=\"ent\"/.test(h), /Logement loué/.test(h), /Claire Durand/.test(h), /pied-data/.test(h), /Reçu de paiement|Pour acquit/.test(h)]; })()"), [true,true,true,true,true]);
t('Adresse postale du locataire (AFNOR)', R_("(()=>{ const x=ctxBail('ba1'); x.bien.etage='2'; x.bien.porte='21'; const d=destLocataire(x); delete x.bien.etage; delete x.bien.porte; return d.adresse; })()"), 'Appartement 21, 2e étage<br>5 rue B<br>69004 LYON');
t('E-mail habillé : signature, logement, objet', R_("(()=>{ const x=ctxBail('ba1'); const m=habillerMail(x,{o:'Votre attestation', c:'Bonjour,\\n\\nCi-joint.\\n\\nBien cordialement,\\n'+nomBailleur(x.bl)},{pj:'Attestation', ref:'ATT-1'}); return [m.o.includes('5 rue B'), (m.c.match(/Claire Durand/g)||[]).length, /Logement loué : 5 rue B/.test(m.c), /Pièce jointe : Attestation \\(réf. ATT-1\\)/.test(m.c)]; })()"), [true,1,true,true]);
t('Lettre : en-tête, cartouche et référence', R_("(()=>{ const x=ctxBail('ba1'); x._ref='REL-1'; const h=DOCS.relance.gen(x,{}); delete x._ref; return [/ent-lettre/.test(h), /cartouche compact/.test(h), /Nos réf. : REL-1/.test(h)]; })()"), [true,true,true]);
t('Mentions : manquantes détectées, puis levées', R_("(()=>{ const x=ctxBail('ba1'); const sv=x.bail.numAllocataire, sc=x.locs[0].civilite; x.bail.numAllocataire=''; x.locs[0].civilite=''; const a=mentionsManquantes('signalement_caf',x).map(m=>m.k); x.bail.numAllocataire='123'; x.locs[0].civilite='Monsieur'; const b=mentionsManquantes('signalement_caf',x).map(m=>m.k); x.bail.numAllocataire=sv; x.locs[0].civilite=sc; return [a.includes('ba_allocataire'), a.includes('lo_civ'), b.includes('ba_allocataire'), b.includes('lo_civ')]; })()"), [true,true,false,false]);
t('Mentions : bail rapide non contrôlé, obligatoires marquées', R_("(()=>{ const x=ctxBail('ba1'); const e=x.bail.express; x.bail.express=true; const n=mentionsManquantes('contrat_bail',x).length; x.bail.express=e; const h=mentionsHtml([{k:'ba_loyer',l:'Loyer',obl:1,fix:'bail'}]); return [n, /warn/.test(h), /data-fixm=\"bail\"/.test(h)]; })()"), [0,true,true]);
t('Nom du PDF : date, nature, locataire, logement', R_("docFileName({type:'quittance', bailId:'ba1', data:{mois:'2026-11'}, createdAt:'2026-12-01'})").startsWith('2026-11-quittance'), true);
t('Avant signature : DPE, ERP, zone, encadrement, caution détectés', R_("(()=>{ const bien={id:'bz', cp:'69006', dpe:{}, diagnostics:{}, zoneTendue:null, encadrement:{actif:true}}; const bail={id:'bz1', type:'vide', dateSignature:'2026-12-05', garants:[{type:'personne', nom:'Martin', adresse:''}]}; return prerequisSignature(bail,bien).map(p=>p.k).join(','); })()"), 'dpe,erp,zone,enc,caution_adr,contrat,caution');
t('Avant signature : dossier complet, rien à signaler', R_("(()=>{ const x=ctxBail('ba1'); const b=Object.assign({}, x.bail, {dateSignature:'2026-12-01', garants:[], contratHors:'2026-12-01'}); const bien=Object.assign({}, x.bien, {encadrement:{actif:true, loyerRef:14, loyerRefMaj:16.2}}); return prerequisSignature(b,bien).length; })()"), 0);
t('Mentions du bail : zone tendue et adresse de la caution obligatoires', R_("(()=>{ const x=ctxBail('ba1'); const z=x.bien.zoneTendue; x.bien.zoneTendue=null; const g=x.garants; x.garants=[{type:'personne', nom:'Martin', adresse:''}]; const k=mentionsManquantes('contrat_bail',x).filter(m=>m.obl).map(m=>m.k); x.bien.zoneTendue=z; x.garants=g; return [k.includes('bi_zone'), k.includes('ga_adresse')]; })()"), [true,true]);
t('Bail : encadrement sans valeurs imprimé « à compléter », pas 0,00 €', R_("(()=>{ const x=ctxBail('ba1'); const e=x.bien.encadrement; x.bien.encadrement={actif:true}; const h=DOCS.contrat_bail.gen(x,{}); x.bien.encadrement=e; return [/0,00 €\\/m²/.test(h), /à compléter avant signature/.test(h)]; })()"), [false,true]);
// 2.8.0 — tiers payant CAF, signalement, Visale, régularisations en retard, colocation
R_(`STATE.biens.push({id:'bi_c', bailleurId:'bl1', statut:'actif', adresse:'5 cours T', cp:'69100', ville:'Villeurbanne', surface:68, pieces:3, dpe:{classe:'C'}, diagnostics:{}, zoneTendue:true, encadrement:{actif:false}, regime:'copro', pno:{assureur:'X'}});
  STATE.baux.push({id:'ba_c', bienId:'bi_c', bailleurId:'bl1', statut:'actif', type:'meuble', dateDebut:'2026-08-01', jourPaiement:1, terme:'echoir', loyerHC:1150, charges:120, chargesType:'forfait', depot:2300, irl:{trimestre:'2026-T1'}, revision:true, historiqueLoyer:[{du:'2026-08-01', loyerHC:1150, charges:120}],
    locataires:[{nom:'Alpha', prenom:'Inès'},{nom:'Beta', prenom:'Hugo'}], garants:[{type:'visale', visa:'V1'}], aplTiersPayant:true, aplMontant:180, assuranceEcheance:'2027-08-01'});
  [['2026-08-01',1090],['2026-09-01',1090],['2026-09-05',180]].forEach(([d,m],i)=>STATE.paiements.push({id:'pc'+i, bailId:'ba_c', date:d, montant:m, origine:i===2?'caf':'locataire'}));`);
t('Tiers payant : part CAF attendue, non comptée au locataire', R_("(()=>{ const c=compteLocatif(byId('baux','ba_c')); return [c.solde, c.cafAttendue, c.soldeLocataire]; })()"), [1450, 360, 1090]);
t('Signalement CAF : pas avant 2 mois nets de l\'aide (1 090 € < 2 180 €)', R_("computeAlerts().some(a=>/Signalement CAF/.test(a.titre))"), false);
R_("STATE.paiements=STATE.paiements.filter(p=>p.id!=='pc1');");
t('Signalement CAF : déclenché à 2 mois nets de l\'aide', R_("computeAlerts().some(a=>/Signalement CAF/.test(a.titre))"), true);
t('Visale : alerte de déclaration de l\'impayé, puis levée', R_("(()=>{ const a=computeAlerts().some(x=>/Déclarer l'impayé à Visale/.test(x.titre)); byId('baux','ba_c').sinistreDeclare=todayISO(); const b=computeAlerts().some(x=>/Déclarer l'impayé à Visale/.test(x.titre)); delete byId('baux','ba_c').sinistreDeclare; return [a,b]; })()"), [true,false]);
t('Plus tard : point reporté 7 jours, jamais un urgent', R_("(()=>{ const L=computeAlerts(); const n=L.find(a=>a.niv>1), u=L.find(a=>a.niv===1); reporterAlerte(n.key,7); reporterAlerte(u.key,7); const L2=computeAlerts(); const r=[L2.some(a=>a.key===n.key), L2.some(a=>a.key===u.key)]; STATE.settings.reportes={}; return r; })()"), [false,true]);
R_(`STATE.biens.push({id:'bi_r', bailleurId:'bl1', statut:'actif', adresse:'8 ch V', cp:'69290', ville:'Craponne', surface:92, pieces:4, dpe:{classe:'C'}, diagnostics:{}, zoneTendue:false, regime:'mono'});
  STATE.baux.push({id:'ba_r', bienId:'bi_r', bailleurId:'bl1', statut:'actif', type:'vide', dateDebut:'2023-07-01', jourPaiement:5, terme:'echoir', loyerHC:1250, charges:30, chargesType:'provision', depot:1180, irl:{trimestre:'2023-T1'}, revision:false, historiqueLoyer:[{du:'2023-07-01', loyerHC:1250, charges:30}], locataires:[{nom:'Gamma', prenom:'Paul'}], garants:[], assuranceEcheance:'2027-07-01'});`);
t('Régularisations : tous les exercices en retard dans une seule alerte', R_("(computeAlerts().find(a=>a.bienId==='bi_r' && /charges/.test(a.titre))||{}).titre"), '3 exercices de charges à régulariser : 8 ch V');
t('Révision : non proposée à un locataire qui part dans moins de 60 jours', R_("(()=>{ const b=byId('baux','ba_r'); b.revision=true; const f=()=>computeAlerts().some(a=>a.bailId==='ba_r' && /Révision/.test(a.titre)); const avant=f(); b.statut='preavis'; b.fin={date:'2026-11-30', motif:'Congé'}; const apres=f(); b.statut='actif'; delete b.fin; b.revision=false; return [avant, apres]; })()"), [true,false]);
// 2.9.0 — audit locataire
t('L1 Courriers impayés : part CAF jamais réclamée au locataire', R_("['relance','mise_en_demeure','echeancier','signalement_caf','mandat_commissaire'].map(k=>DOCS[k].f(ctxBail('ba_c'),{}).find(f=>f.n==='montant').v)"), [2180,2180,2180,2180,2180]);
t('L1 Relance : aide attendue mentionnée', R_("/, hors 360,00.{1,3}d'aide au logement/.test(DOCS.relance.gen(ctxBail('ba_c'),{niveau:'1',montant:2180,periode:''}))"), true);
t('L1 Avis d échéance : aide déduite, solde = part du locataire', R_("(a=>[a.apl,a.solde,a.total])(avisCalc(ctxBail('ba_c'),{mois:'2026-11'}))"), [180,2180,3270]);
t('L1 Restitution : impayés hors aide attendue', R_("DOCS.restitution_depot.f(ctxBail('ba_c'),{}).find(f=>f.n==='impayes').v"), 2180);
R_(`STATE.baux.push({id:'ba_i', bienId:'bi1', bailleurId:'bl1', statut:'actif', type:'vide', dateDebut:'2026-07-01', jourPaiement:1, terme:'echoir', loyerHC:500, charges:0, chargesType:'forfait', depot:500, irl:{trimestre:'2026-T1'}, revision:false, historiqueLoyer:[{du:'2026-07-01', loyerHC:500, charges:0}], locataires:[{nom:'Iota', prenom:'Léa'}], garants:[]});
  STATE.paiements.push({id:'pi1', bailId:'ba_i', date:'2026-09-03', montant:500, impute:'2026-09'}, {id:'pi2', bailId:'ba_i', date:'2026-07-10', montant:200});`);
t('L2 Imputation choisie par le locataire respectée', R_("['2026-07','2026-08','2026-09'].map(k=>etatMois(byId('baux','ba_i'),k).etat)"), ['partiel','impaye','paye']);
t('L2 Sans choix : dette la plus ancienne', R_("(()=>{ byId('paiements','pi1').impute=''; const r=['2026-07','2026-08','2026-09'].map(k=>etatMois(byId('baux','ba_i'),k).etat); byId('paiements','pi1').impute='2026-09'; return r; })()"), ['paye','partiel','impaye']);
t('L4 Pas de reçu pour un mois sans paiement', R_("[!!DOCS.quittance.valid(ctxBail('ba_i'),{mois:'2026-08'}), DOCS.quittance.valid(ctxBail('ba_i'),{mois:'2026-09'})]"), [true,null]);
t('L4 Courriel : reçu ou quittance selon le paiement', R_("[DOCS.quittance.mail(ctxBail('ba_i'),{mois:'2026-07'}).o.slice(0,4), DOCS.quittance.mail(ctxBail('ba_i'),{mois:'2026-09'}).o.slice(0,4)]"), ['Reçu','Quit']);
t('L4 Courriel d avis : même total que le document', R_("/3 270,00/.test(DOCS.avis_echeance.mail(ctxBail('ba_c'),{mois:'2026-11'}).c.replace(/\\s/g,' '))"), true);
t('L6 Révision tardive : effet après réception', R_("[effetRevisionTardive('2026-12-05'), effetRevisionTardive('2026-12-29')]"), ['2027-01-01','2027-02-01']);
t('L9 Retenue copropriété plafonnée à 20 % du dépôt', R_("[!!DOCS.restitution_depot.valid(ctxBail('ba_c'),{copro:500}), DOCS.restitution_depot.valid(ctxBail('ba_c'),{copro:460}), !!DOCS.restitution_depot.valid(ctxBail('ba_i'),{copro:10})]"), [true,null,true]);
R_("byId('baux','ba_c').locatairesSortis=[{prenom:'Old', nom:'Zed', email:'o@example.com', sortiLe:'2026-09-30', solidariteJusquau:'2027-03-30'}];");
t('L7 Colocataire sorti solidaire : copie proposée et mentionnée', R_("[champCopieSortis(ctxBail('ba_c')).length, /Copie adressée à Old Zed/.test(DOCS.relance.gen(ctxBail('ba_c'),{niveau:'1',montant:1,periode:'',copieSortis:true}))]"), [1,true]);
R_("byId('paiements','pi2').payePar='Léa Iota';");
t('L7 Reçu individuel d un colocataire', R_("/part de Léa Iota/.test(genQuittance(ctxBail('ba_i'),{mois:'2026-07', pour:'Léa Iota'}))"), true);
t('L11 Lettre d accueil en tiers payant : part du locataire', R_("/votre part est de 1.090,00/.test(DOCS.lettre_bienvenue.gen(ctxBail('ba_c'),{}).replace(/\\s/g,' '))"), true);
t('L12 Congé en zone tendue : pas de réserve de justificatif', R_("(h=>[/zone tendue\\)/.test(h), /sous réserve/.test(h)])(DOCS.accuse_conge.gen(ctxBail('ba1'),{dateReception:'2026-10-02', reduit:'zone'}))"), [true,false]);
t('L5 Visites : le bail n est cité que s il contient la clause', R_("[/Comme le prévoit votre bail/.test(DOCS.visites.gen(ctxBail('ba1'),{motif:'vente',creneaux:'x'})), (()=>{ byId('baux','ba1').clauseVisites=true; const r=/Comme le prévoit votre bail/.test(DOCS.visites.gen(ctxBail('ba1'),{motif:'vente',creneaux:'x'})); delete byId('baux','ba1').clauseVisites; return r; })()]"), [false,true]);
R_(`STATE.baux.push({id:'ba_t', bienId:'bi1', bailleurId:'bl1', statut:'termine', type:'vide', dateDebut:'2020-01-01', fin:{date:'2023-06-30'}, jourPaiement:1, loyerHC:400, charges:0, historiqueLoyer:[{du:'2020-01-01', loyerHC:400, charges:0}], locataires:[{nom:'Ancien', prenom:'Max', email:'max@example.com'}], garants:[]});`);
t('L10 Ancien locataire : effacement proposé après la prescription, export complet', R_("[computeAlerts().some(a=>a.bailId==='ba_t' && /à effacer/.test(a.titre)), donneesLocataire('ba_t').locataires[0].email]"), [true,'max@example.com']);
// 2.10.0 — audit notaire
t('N1 Délai de congé : même quantième, ou dernier jour du mois (notice 2017)', R_("[limitePreavis('2017-06-15',6), limitePreavis('2017-06-30',6), limitePreavis('2017-08-31',6), limitePreavis('2020-05-31',6)]"), ['2016-12-15','2016-12-31','2017-02-28','2019-11-30']);
t('N1 Délai passé : congé pour l échéance suivante', R_("[dateLimiteCongeBailleur(byId('baux','ba1'),{ref:'2027-09-20'}), dateLimiteCongeBailleur(byId('baux','ba1'),{ref:'2028-01-15'})].map(c=>[c.echeance,c.limite,c.decale])"), [['2031-03-09','2030-09-09',true],['2031-03-09','2030-09-09',true]]);
t('N1 Délai non passé : échéance en cours', R_("(c=>[c.echeance,c.decale])(dateLimiteCongeBailleur(byId('baux','ba1'),{ref:'2027-09-09'}))"), ['2028-03-09',false]);
R_(`STATE.biens.push({id:'bi_v', bailleurId:'bl1', statut:'actif', adresse:'7 rue C', cp:'69005', ville:'Lyon', surface:30, pieces:1, dpe:{classe:'C'}, diagnostics:{}, zoneTendue:false, dateAcquisition:'2015-03-01', origine:'achat'});
  STATE.baux.push({id:'ba_v', bienId:'bi_v', bailleurId:'bl1', statut:'actif', type:'vide', dateDebut:'2014-06-01', jourPaiement:1, terme:'echoir', loyerHC:500, charges:20, depot:500, revision:false, historiqueLoyer:[{du:'2014-06-01', loyerHC:500, charges:20}], locataires:[{nom:'Vidal', prenom:'Rose'}], garants:[]});`);
t('N5 Acheté occupé, vente : terme de la première reconduction (exemple de la notice)', R_("(c=>[c.echeance,c.limite])(dateLimiteCongeBailleur(byId('baux','ba_v'),{motif:'vente', ref:'2016-10-01'}))"), ['2020-05-31','2019-11-30']);
t('N5 Acheté occupé, autre motif : terme en cours', R_("dateLimiteCongeBailleur(byId('baux','ba_v'),{motif:'legitime', ref:'2016-10-01'}).echeance"), '2017-05-31');
R_("byId('biens','bi_v').dateAcquisition='2016-06-15'; byId('baux','ba_v').dateDebut='2014-07-21';");
t('N5 Acheté occupé, reprise : effet 2 ans après l achat (exemple de la notice)', R_("(c=>[c.echeance,c.limite,c.effet])(dateLimiteCongeBailleur(byId('baux','ba_v'),{motif:'reprise', ref:'2016-12-01'}))"), ['2017-07-20','2017-01-20','2018-06-15']);
t('N5 Reprise : date d effet dans la lettre', R_("todayISO=function(){ return '2016-12-01'; }; /ne prendra effet que le <b>15 juin 2018/.test(DOCS.conge_bailleur.gen(Object.assign(ctxBail('ba_v')),{motif:'reprise', beneficiaire:'Luc Durand', beneficiaireAdresse:'2 rue D, Lyon', lien:'descendant', caractere:'Installation de mon fils', envoi:'lrar'}).replace(/&nbsp;/g,' '))"), true);
R_("todayISO=function(){ return '2026-10-02'; };");
t('N4 Notice 2017 : texte intégral, empreinte vérifiée', require('crypto').createHash('sha256').update(R_('NOTICE_CONGE_2017.texte'),'utf8').digest('hex'), R_('NOTICE_CONGE_2017.sha256'));
t('N4 Congé pour vendre : article 15-II et notice en annexe', R_("(h=>[(h.match(/Annexe — /g)||[]).length, /2-2-4-4-Modification du prix ou des conditions de vente/.test(h), /reproduite intégralement en annexe/.test(h)])(DOCS.conge_bailleur.gen(ctxBail('ba1'),{motif:'vente', prix:200000, conditions:'comptant', envoi:'lrar'}))"), [2,true,true]);
t('N4 Motif légitime : pas de notice', R_("/2-2-4-4-Modification du prix/.test(DOCS.conge_bailleur.gen(ctxBail('ba1'),{motif:'legitime', motifTexte:'retards', envoi:'lrar'}))"), false);
t('N2 Congé préparé : le bail reste actif, réception à noter', R_("(()=>{ const x=ctxBail('ba1'); DOCS.conge_bailleur.after(x,{motif:'vente'},{id:'dcg'}); return [byId('baux','ba1').statut, !!congeBailleurEnCours(byId('baux','ba1')), computeAlerts().some(a=>a.bailId==='ba1' && /notez sa date de réception/.test(a.titre))]; })()"), ['actif',true,true]);
t('N2 Réception hors délai : bail reconduit', R_("(()=>{ const r=DOCS.conge_bailleur.recu(ctxBail('ba1'),{id:'dcg'},'2027-09-10'); return [r.ok, byId('baux','ba1').statut, byId('baux','ba1').congeBailleur.horsDelai]; })()"), [false,'actif',true]);
t('N2 Réception dans le délai : préavis jusqu à l échéance', R_("(()=>{ const x=ctxBail('ba1'); DOCS.conge_bailleur.after(x,{motif:'vente'},{id:'dcg2'}); const r=DOCS.conge_bailleur.recu(ctxBail('ba1'),{id:'dcg2'},'2027-09-09'); const b=byId('baux','ba1'); const o=[r.ok, b.statut, b.fin.date, b.fin.congeRecuLe]; b.statut='actif'; b.fin=null; delete b.congeBailleur; return o; })()"), [true,'preavis','2028-03-09','2027-09-09']);
t('N3 Conjoint du locataire connu : exemplaire séparé', R_("(()=>{ const b=byId('baux','ba1'); b.conjointLocataire={nom:'Julie Martin', lien:'mariage'}; const h=DOCS.conge_bailleur.gen(ctxBail('ba1'),{motif:'legitime', motifTexte:'x', envoi:'lrar'}); const m=DOCS.mise_en_demeure.gen(ctxBail('ba1'),{montant:100, periode:'', delai:8, envoi:'lrar'}); delete b.conjointLocataire; return [(h.match(/class=\"docsheet lettre/g)||[]).length, /Exemplaire adressé séparément à Julie Martin/.test(h), (m.match(/class=\"docsheet lettre/g)||[]).length]; })()"), [2,true,2]);
t('N6 Indivision : nom et signataires', R_("[nomBailleur({type:'indivision', indivisaires:'M. Paul Martin\\nMme Anne Martin'}), nomBailleur({type:'indivision', raison:'M. et Mme Martin'}), signatairesBailleur({type:'indivision', indivisaires:'A\\nB\\nC'},{}).length]"), ['M. Paul Martin et Mme Anne Martin','M. et Mme Martin',3]);
t('N6 Bien commun, usufruit : qui signe une vente', R_("[signatairesBailleur({type:'physique', nom:'Durand'},{bienCommun:true, conjointBailleur:'Marc Durand'},{vente:true}).length, signatairesBailleur({type:'physique', nom:'Durand'},{bienCommun:true, conjointBailleur:'Marc Durand'},{}).length, signatairesBailleur({type:'physique', nom:'Durand'},{usufruit:true, nuProprietaire:'Léo Durand'},{vente:true}).length]"), [2,1,2]);
t('N6 Congé pour vendre d un bien commun : deux signatures', R_("(()=>{ const bi=byId('biens','bi1'); bi.bienCommun=true; bi.conjointBailleur='Marc Durand'; const h=DOCS.conge_bailleur.gen(ctxBail('ba1'),{motif:'vente', prix:1, conditions:'x', envoi:'lrar'}); bi.bienCommun=false; delete bi.conjointBailleur; return [/class=\"l-signs\"/.test(h), /Marc Durand/.test(h)]; })()"), [true,true]);
t('N7 Société : pas de congé pour reprise', R_("(()=>{ const x=Object.assign({}, ctxBail('ba1'), {bl:{type:'morale', raison:'SAS X'}}); return [!!DOCS.conge_bailleur.valid(x,{motif:'reprise', beneficiaire:'a', beneficiaireAdresse:'b', caractere:'c'}), DOCS.conge_bailleur.f(x).find(f=>f.n==='motif').o.map(o=>o[0])]; })()"), [true,['vente','legitime']]);
t('N7 SCI familiale : reprise au profit d un associé', R_("(()=>{ const x=Object.assign({}, ctxBail('ba1'), {bl:{type:'sci', raison:'SCI Y'}}); return DOCS.conge_bailleur.f(x).find(f=>f.n==='lien').o.map(o=>o[0]); })()"), ['associe']);
t('N7 Reprise : adresse du bénéficiaire obligatoire', R_("!!DOCS.conge_bailleur.valid(ctxBail('ba1'),{motif:'reprise', beneficiaire:'Luc', caractere:'c'})"), true);
R_("STATE.bailleurs.push({id:'bl_n', type:'physique', nom:'Neuf', prenom:'Ana', adresse:'9 rue N', cp:'75001', ville:'Paris', iban:'FR7600000000000000000000000'});");
t('N8 Changement de propriétaire : lettre au locataire', R_("(h=>[/se poursuit aux mêmes conditions/.test(h), /article 22/.test(h), /Ana Neuf/.test(h), /ancien propriétaire, pour accord/.test(h)])(DOCS.changement_proprietaire.gen(ctxBail('ba_v'),{nouveau:'bl_n', date:'2026-09-01', nature:'vente', envoi:'lrar'}))"), [true,true,true,true]);
t('N8 Changement de propriétaire : bail rattaché, acquisition datée', R_("(()=>{ DOCS.changement_proprietaire.after(ctxBail('ba_v'),{nouveau:'bl_n', date:'2026-09-01', nature:'vente'}); const bi=byId('biens','bi_v'), b=byId('baux','ba_v'); return [bi.bailleurId, bi.dateAcquisition, b.bailleurId, b.mutations.length, ctxBail('ba_v').bl.nom]; })()"), ['bl_n','2026-09-01','bl_n',1,'Neuf']);
t('N10 LMNP : réintégration des amortissements datée', R_("[!!R('lmnpReintegrationAmortissements','2025-02-14'), R('lmnpReintegrationAmortissements','2025-02-15')]"), [false,1]);
t('N11 Usufruit mentionné au bail', R_("(()=>{ const bi=byId('biens','bi1'); bi.usufruit=true; bi.nuProprietaire='Jean Durand'; const h=DOCS.contrat_bail.gen(ctxBail('ba1'),{}); bi.usufruit=false; delete bi.nuProprietaire; return /qualité d'usufruitier du logement, dont la nue-propriété appartient à Jean Durand/.test(h); })()"), true);
R_(`STATE.baux.push({id:'ba_d', bienId:'bi_v', bailleurId:'bl_n', statut:'actif', type:'vide', dateDebut:'2024-01-01', jourPaiement:1, terme:'echoir', loyerHC:500, charges:0, depot:500, revision:false, historiqueLoyer:[{du:'2024-01-01', loyerHC:500, charges:0}], locataires:[{nom:'Un', prenom:'A'},{nom:'Deux', prenom:'B'}], garants:[]});`);
t('N12 Décès : transfert sans bénéficiaire refusé', R_("!!DOCS.deces_locataire.valid(ctxBail('ba_d'),{date:'2026-09-15', issue:'transfert'})"), true);
t('N12 Décès d un colocataire : le bail continue avec l autre', R_("(()=>{ DOCS.deces_locataire.after(ctxBail('ba_d'),{defunt:'0', date:'2026-09-15', issue:'cotitulaire'}); const b=byId('baux','ba_d'); return [b.locataires.map(l=>l.nom), b.statut, b.deces.length]; })()"), [['Deux'],'actif',1]);
t('N12 Décès sans bénéficiaire : bail résilié, dépôt à la succession', R_("(()=>{ const h=DOCS.deces_locataire.gen(ctxBail('ba_d'),{defunt:'0', date:'2026-10-01', issue:'resiliation', adresseAyants:'Maître Notaire\\n3 place P, Lyon', remiseCles:'2026-10-20', envoi:'lrar'}); DOCS.deces_locataire.after(ctxBail('ba_d'),{defunt:'0', date:'2026-10-01', issue:'resiliation', adresseAyants:'Maître Notaire\\n3 place P, Lyon', remiseCles:'2026-10-20'}); const b=byId('baux','ba_d'); return [/résilié de plein droit/.test(h), /entre les mains du notaire/.test(h), b.statut, b.fin.date]; })()"), [true,true,'preavis','2026-10-20']);
t('N12 Décès : transfert à un proche', R_("(()=>{ const b=byId('baux','ba_d'); b.statut='actif'; b.fin=null; DOCS.deces_locataire.after(ctxBail('ba_d'),{defunt:'0', date:'2026-10-01', issue:'transfert', beneficiaire:'Zoé Deux', lien:'descendant'}); return [b.locataires[0].prenom, b.locataires[0].nom]; })()"), ['Zoé','Deux']);
// 2.10.1 — congés enregistrés avant la 2.10.0
R_(`STATE.docs.push({id:'dold', type:'conge_bailleur', bailId:'ba1', bienId:'bi1', createdAt:'2026-10-01', data:{motif:'vente', envoi:'lrar'}, envois:[]});
  (()=>{ const b=byId('baux','ba1'); b.statut='preavis'; b.fin={date:'2028-03-09', motif:'Congé du bailleur (vente)'}; delete b.congeBailleur; })();`);
t('Ancien congé : alerte pour vérifier la réception', R_("computeAlerts().some(a=>a.bailId==='ba1' && /Congé à vérifier/.test(a.titre))"), true);
t('Ancien congé reçu trop tard : bail de nouveau en cours', R_("(()=>{ const r=DOCS.conge_bailleur.recu(ctxBail('ba1'), byId('docs','dold'), '2027-09-10'); const b=byId('baux','ba1'); return [r.ok, b.statut, b.fin, computeAlerts().some(a=>a.bailId==='ba1' && /Congé à vérifier/.test(a.titre))]; })()"), [false,'actif',null,false]);
t('Ancien congé reçu à temps : préavis confirmé', R_("(()=>{ const b=byId('baux','ba1'); b.statut='preavis'; b.fin={date:'2028-03-09', motif:'Congé du bailleur (vente)'}; delete b.congeBailleur; const r=DOCS.conge_bailleur.recu(ctxBail('ba1'), byId('docs','dold'), '2026-10-05'); const o=[r.ok, b.statut, b.fin.date, b.fin.congeRecuLe, congeAncien(b)]; b.statut='actif'; b.fin=null; delete b.congeBailleur; STATE.docs=STATE.docs.filter(d=>d.id!=='dold'); return o; })()"), [true,'preavis','2028-03-09','2026-10-05',false]);
// 2.11.0 — audit « juge »
R_(`STATE.biens.push({id:'bi_j', bailleurId:'bl1', statut:'actif', adresse:'11 rue J', cp:'69006', ville:'Lyon', surface:35, pieces:2, dpe:{classe:'D'}, diagnostics:{}, zoneTendue:false});
  STATE.baux.push({id:'ba_j', bienId:'bi_j', bailleurId:'bl1', statut:'actif', type:'vide', dateSignature:'2018-12-15', dateDebut:'2018-12-15', jourPaiement:1, terme:'echoir', loyerHC:500, charges:50, chargesType:'provision', depot:500, revision:false, historiqueLoyer:[{du:'2018-12-15', loyerHC:500, charges:50}], locataires:[{nom:'Juge', prenom:'Léa'}], garants:[]});`);
t('J1 Délai du commandement selon la date du bail', R_("[delaiCommandement(byId('baux','ba_j')).txt, delaiCommandement(byId('baux','ba1')).txt]"), ['deux mois','six semaines']);
t('J1 Mise en demeure et contrat d un bail de 2018 : deux mois', R_("[/dans les deux mois suivant ce commandement/.test(DOCS.mise_en_demeure.gen(ctxBail('ba_j'),{montant:100, periode:'', delai:8, envoi:'lrar'})), /ne produit effet que deux mois après/.test(DOCS.contrat_bail.gen(ctxBail('ba_j'),{})), /ne produit effet que six semaines après/.test(DOCS.contrat_bail.gen(ctxBail('ba1'),{}))]"), [true,true,true]);
t('J2 Part prescrite isolée et non réclamée', R_("(c=>[c.prescrit>0, c.limitePrescription, r2(c.soldeLocataire-c.prescrit)===c.reclamable, detteLoc(c)===c.reclamable])(compteLocatif(byId('baux','ba_j')))"), [true,'2023-10-02',true,true]);
t('J2 Mise en demeure : mois prescrits exclus de la période', R_("/2019/.test(DOCS.mise_en_demeure.f(ctxBail('ba_j')).find(f=>f.n==='periode').v)"), false);
R_("byId('baux','ba_j').extras=[{id:'ex_r', date:'2026-09-01', libelle:'Réparation de la porte', montant:450, nature:'reparation'}, {id:'ex_c', date:'2026-09-01', libelle:'Régularisation de charges 2025', montant:80}];");
t('J3 Réparation hors clause résolutoire, régularisation de charges dedans', R_("(c=>[c.nonLocatif, r2(c.reclamable-c.detteClause), natureExtra({libelle:'Régularisation de charges 2025'}), natureExtra({libelle:'Vitre cassée'})])(compteLocatif(byId('baux','ba_j')))"), [450,450,'charges','autre']);
t('J3 Mise en demeure : autres sommes à part', R_("(x=>[DOCS.mise_en_demeure.f(x).find(f=>f.n==='autres').v, /ne relèvent pas de la clause résolutoire/.test(DOCS.mise_en_demeure.gen(x,{montant:100, autres:450, periode:'', delai:8, envoi:'lrar'}))])(ctxBail('ba_j'))"), [450,true]);
t('J3 Relevé ventilé : colonne Autres, part prescrite signalée', R_("(h=>[/<th class=\"num\">Autres<\\/th>/.test(h), /prescrites si la prescription est invoquée/.test(h)])(releveHtml(ctxBail('ba_j'), compteLocatif(byId('baux','ba_j'))))"), [true,true]);
t('J6 Relance : pas de menace de frais', R_("/frais à votre charge/.test(DOCS.relance.gen(ctxBail('ba_j'),{niveau:'2', montant:100, envoi:'simple'}))"), false);
R_("byId('baux','ba_j').jugement={issue:'resiliation', date:'2026-05-20', resilieLe:'2026-06-01', indemnite:600};");
t('J4 Après la résiliation : indemnité d occupation', R_("(c=>[c.lignes.filter(l=>l.indemnite).map(l=>l.key).slice(0,2), c.lignes.find(l=>l.key==='2026-07'&&l.kind==='loyer').montant, c.lignes.some(l=>l.key==='2026-06'&&l.indemnite)])(compteLocatif(byId('baux','ba_j')))"), [['2026-07','2026-08'],600,false]);
t('J4 Reçu d indemnité, pas de quittance', R_("(h=>[/Reçu — indemnité d'occupation/.test(h), /Quittance de loyer<\\/h1>/.test(h), /ni conclusion d'un nouveau bail/.test(h)])(DOCS.quittance.gen(ctxBail('ba_j'),{mois:'2026-08'}))"), [true,false,true]);
t('J4 Alertes : résiliation signalée, plus de révision', R_("(A=>[A.some(a=>a.bailId==='ba_j'&&/Bail résilié — Faire signifier le jugement/.test(a.titre)), A.some(a=>a.bailId==='ba_j'&&/évision/.test(a.titre))])(computeAlerts())"), [true,false]);
R_("byId('baux','ba_j').jugement={issue:'delais', date:'2026-07-10', debut:'2026-08-01', nb:24, mensualite:100, dette:1000};");
t('J4 Délais du juge : mensualités suivies', R_("(d=>[d.echues, d.attendu, d.respecte, d.fini])(delaisJudiciaires(byId('baux','ba_j')))"), [3,700,false,false]);
t('J4 Délais non respectés : alerte', R_("computeAlerts().some(a=>a.bailId==='ba_j'&&/Délais du juge non respectés/.test(a.titre))"), true);
R_("delete byId('baux','ba_j').jugement;");
t('J8 Retenue refusée si sortie conforme ou sans état des lieux', R_("(x=>[/conforme à l'entrée/.test((DOCS.restitution_depot.valid(x,{conforme:'oui', retenues:'Peinture;200'})||{}).msg), /Aucun état des lieux de sortie/.test((DOCS.restitution_depot.valid(x,{conforme:'non', retenues:'Peinture;200'})||{}).msg), DOCS.restitution_depot.valid(x,{conforme:'non', constatCJ:true, retenues:'Peinture;200'})])(ctxBail('ba_j'))"), [true,true,null]);
t('J9 État des lieux sans le locataire : mention de l article 3-2', R_("[/État des lieux non contradictoire/.test(DOCS.etat_lieux_sortie.gen(ctxBail('ba1'),{rooms:[], contradictoire:'absent'})), /Établi contradictoirement/.test(DOCS.etat_lieux_sortie.gen(ctxBail('ba1'),{rooms:[]}))]"), [true,true]);
t('J9 Lettre au commissaire de justice pour le constat', R_("(h=>[/article 3-2/.test(h), /sept jours/.test(h), /partagés par moitié/.test(h)])(DOCS.constat_edl.gen(ctxBail('ba_j'),{cj:'Maître X', sens:'sortie'}))"), [true,true,true]);
t('J10 Paiement modifié : ancienne version gardée', R_("(p=>{ journaliserModifPaiement(p,{date:'2026-01-03', montant:100, mode:'virement'}); return [p.historique.length, p.historique[0].avant]; })({id:'pz', date:'2026-01-01', montant:100, mode:'virement'})"), [1,{date:'2026-01-01'}]);
t('J11 Motif légitime vague refusé, faits datés acceptés', R_("(x=>[/faits précis et datés/.test((DOCS.conge_bailleur.valid(x,{motif:'legitime', motifTexte:'retards'})||{}).msg), /faits précis et datés/.test((DOCS.conge_bailleur.valid(x,{motif:'legitime', motifTexte:'Loyers de mars, avril et juin 2026 payés avec plus de trente jours de retard malgré deux relances.'})||{}).msg)])(ctxBail('ba_j'))"), [true,false]);
R_("STATE.docs.push({id:'dmd_j', type:'mise_en_demeure', bailId:'ba_j', bienId:'bi_j', createdAt:'2026-03-01', data:{}, envois:[]});");
t('J11 Congé pour motif légitime : courriers antérieurs cités', R_("/signalés par : mise en demeure de payer du 1er mars 2026/.test(DOCS.conge_bailleur.gen(ctxBail('ba_j'),{motif:'legitime', motifTexte:'Retards répétés en 2026', envoi:'lrar'}))"), true);
t('J14 Assurance : mise en demeure avec assurance pour compte', R_("(x=>[/pour votre compte/.test(DOCS.demande_assurance.gen(x,{niveau:'pourcompte'})), /vaut renonciation/.test(DOCS.demande_assurance.gen(x,{niveau:'pourcompte'})), /vaut renonciation/.test(DOCS.demande_assurance.gen(x,{niveau:'demande', envoi:'simple'}))])(ctxBail('ba_j'))"), [true,true,false]);
t('J13 Lettre ancienne non envoyée : remise à la date du jour proposée', R_("[lettreAncienne({type:'relance', createdAt:'2026-09-01', envois:[]}), lettreAncienne({type:'relance', createdAt:'2026-09-01', envois:[{canal:'lrar', date:'2026-09-02T10:00:00Z'}]}), lettreAncienne({type:'relance', createdAt:'2026-09-30', envois:[]}), lettreAncienne({type:'quittance', createdAt:'2026-01-01', envois:[]})]"), [true,false,false,false]);
R_("STATE.docs=STATE.docs.filter(d=>d.bailId!=='ba_j'); STATE.baux=STATE.baux.filter(b=>b.id!=='ba_j'); STATE.biens=STATE.biens.filter(b=>b.id!=='bi_j');");
// 2.12.0 — audit « commissaire de justice »
R_(`STATE.bailleurs.push({id:'bl_h', type:'indivision', raison:'Indivision Durand', nom:'', indivisaires:'Claire Durand\\nMarc Durand', adresse:'1 rue A', cp:'69003', ville:'Lyon'});
  STATE.biens.push({id:'bi_h', bailleurId:'bl_h', statut:'actif', adresse:'13 rue H', cp:'69007', ville:'Lyon', surface:60, pieces:3, dpe:{classe:'D'}, diagnostics:{}, zoneTendue:false});
  STATE.baux.push({id:'ba_h', bienId:'bi_h', bailleurId:'bl_h', statut:'actif', type:'vide', dateSignature:'2025-01-10', dateDebut:'2025-01-10', jourPaiement:1, terme:'echoir', loyerHC:900, charges:100, chargesType:'provision', depot:900, revision:false,
    historiqueLoyer:[{du:'2025-01-10', loyerHC:900, charges:100}], locataires:[{nom:'Martin', prenom:'Paul', tel:'0600000000', dateNaissance:'1990-04-12', lieuNaissance:'Lyon', employeur:'Société X'},{nom:'Roux', prenom:'Inès'}],
    conjointLocataire:{nom:'Marc Roux', lien:'mariage'}, garants:[{type:'personne', nom:'Caution', prenom:'Jean', adresse:'2 rue C, Dijon'}]});
  STATE.paiements.push({id:'p_h', bailId:'ba_h', date:'2026-06-01', montant:16000});
  STATE.docs.push({id:'dch', type:'conge_bailleur', bailId:'ba_h', bienId:'bi_h', createdAt:'2026-09-15', data:{motif:'legitime'}, envois:[]});
  byId('baux','ba_h').congeBailleur={docId:'dch', motif:'legitime', echeance:'2028-01-09', effet:'2028-01-09', limite:'2027-07-09', creeLe:'2026-09-15'};`);
const nbDest=h=>(h.match(/class="l-dest"/g)||[]).length;
t('H1 Congé : un exemplaire par colocataire et pour le conjoint', R_(`(x=>[(DOCS.conge_bailleur.gen(x,{motif:'legitime', motifTexte:'Loyers de mars, avril et juin 2026 payés avec plus de trente jours de retard.', envoi:'lrar'}).match(/class="l-dest"/g)||[]).length, (DOCS.mise_en_demeure.gen(x,{montant:100, periode:'', delai:8, envoi:'lrar'}).match(/class="l-dest"/g)||[]).length, destinatairesActe(x.bail)])(ctxBail('ba_h'))`), [3,3,['Paul Martin','Inès Roux','Marc Roux']]);
t('H1 Une seule réception ne suffit pas : préavis en attente', R_(`(r=>[r.ok, r.attente, byId('baux','ba_h').statut])(noterReceptions(byId('docs','dch'), [{nom:'Paul Martin', date:'2026-09-20'}]))`), [false,['Inès Roux','Marc Roux'],'actif']);
t('H2 Pli non réclamé : ne vaut pas réception', R_(`(r=>[r.nonReclame, byId('baux','ba_h').statut, !byId('docs','dch').recuLe, /ne vaut pas réception/.test(conseilNonReclame(byId('docs','dch'))), byId('docs','dch').envois.some(e=>e.canal==='nonreclame')])(noterReceptions(byId('docs','dch'), [{nom:'Inès Roux', nonReclame:true}]))`), [['Inès Roux'],'actif',true,true,true]);
t('H3 Congé signifié à l étude : la date de l acte compte ; préavis à la dernière réception', R_(`(()=>{ const d=byId('docs','dch'); noterSignification(d,{date:'2026-09-28', remise:'etude', qui:'Inès Roux', etude:'SCP Exemple', refActe:'A-12'}); const avant=byId('baux','ba_h').statut; noterReceptions(d,[{nom:'Marc Roux', date:'2026-09-25'}]); const b=byId('baux','ba_h'); return [avant, b.statut, b.fin&&b.fin.congeRecuLe, d.recuLe, d.envois.some(e=>e.canal==='cj' && /étude/.test(e.detail) && /A-12/.test(e.detail))]; })()`), ['actif','preavis','2026-09-28','2026-09-28',true]);
R_(`(b=>{ b.statut='actif'; b.fin=null; delete b.congeBailleur; })(byId('baux','ba_h'))`);
t('H4 Délais : report au jour ouvrable (Ascension, Toussaint), sans report un vendredi', R_(`[finDelai('2026-04-02',{semaines:6}), finDelai('2026-09-01',{mois:2}), finDelai('2026-09-25',{semaines:6}), paquesISO(2026), jourOuvrable('2026-12-25')]`), ['2026-05-15','2026-11-02','2026-11-06','2026-04-05',false]);
R_(`byId('baux','ba_h').procedure={commandementLe:'2026-09-21'};`);
t('H4 Commandement : échéance et dénonciation rappelée au 10e jour', R_(`(e=>[e.fin, e.denonceLimite, computeAlerts().some(a=>a.bailId==='ba_h' && /Dénonciation à la caution avant le 6 octobre 2026/.test(a.titre)), computeAlerts().some(a=>a.bailId==='ba_h' && /Commandement en cours jusqu'au 2 novembre 2026/.test(a.titre))])(etatProcedure(byId('baux','ba_h')))`), ['2026-11-02','2026-10-06',true,true]);
R_(`byId('baux','ba_h').procedure={commandementLe:'2026-09-25'};`);
t('H4 Pas de rappel de dénonciation avant le 10e jour', R_(`computeAlerts().some(a=>a.bailId==='ba_h' && /Dénonciation/.test(a.titre))`), false);
R_(`byId('baux','ba_h').procedure={commandementLe:'2026-07-01', denonceLe:'2026-07-08'};`);
t('H4 Délai expiré, dette restante : assignation proposée', R_(`(e=>[e.fin, e.expire, e.detteFin>0, computeAlerts().some(a=>a.bailId==='ba_h' && /Délai du commandement expiré/.test(a.titre))])(etatProcedure(byId('baux','ba_h')))`), ['2026-08-12',true,true,true]);
R_(`byId('baux','ba_h').procedure={commandementLe:'2026-07-01', denonceLe:'2026-07-08', assignationLe:'2026-09-01', audienceLe:'2026-11-05'};`);
t('H4 Audience : notification au préfet six semaines avant', R_(`(e=>[e.prefetLimite, computeAlerts().some(a=>a.bailId==='ba_h' && /Notification au préfet avant le 24 septembre 2026/.test(a.titre))])(etatProcedure(byId('baux','ba_h')))`), ['2026-09-24',true]);
t('H4 Demande à l étude sans commandement noté : rappel après 3 semaines', R_(`(b=>{ b.procedure={demandeLe:'2026-09-01'}; const r=computeAlerts().some(a=>a.bailId==='ba_h' && /date à noter/.test(a.titre)); b.procedure={demandeLe:'2026-09-25'}; return [r, computeAlerts().some(a=>a.bailId==='ba_h' && /date à noter/.test(a.titre))]; })(byId('baux','ba_h'))`), [true,false]);
t('H5 et H12 Saisine : fiche des parties, chacun, solidarité, signatures des indivisaires', R_(`(h=>[/Fiche des parties/.test(h), /séparément à chacun de ses destinataires : Paul Martin ; Inès Roux ; Marc Roux/.test(h), /clause de solidarité à vérifier/.test(h), /le 12 avril 1990 à Lyon/.test(h), /Société X/.test(h), /dénoncer le commandement à la caution/.test(h), (h.match(/class="l-sign"/g)||[]).length])(DOCS.mandat_commissaire.gen(ctxBail('ba_h'),{objet:'payer', cj:'SCP Exemple', montant:1000}))`), [true,true,true,true,true,true,2]);
t('H6 Saisine à objet choisi : congé, assurance, petite créance plafonnée', R_(`(x=>[/Demande de signification d'un congé/.test(DOCS.mandat_commissaire.gen(x,{objet:'conge', congeDoc:'dch'})), /justifier de cette assurance/.test(DOCS.mandat_commissaire.gen(x,{objet:'assurer'})), /5 000 €/.test((DOCS.mandat_commissaire.valid(x,{objet:'petite_creance', montant:6000})||{}).msg), DOCS.mandat_commissaire.valid(x,{objet:'petite_creance', montant:3000}), /saisie des rémunérations/.test(DOCS.mandat_commissaire.gen(x,{objet:'execution', dateJugement:'2026-09-01', montant:500}))])(ctxBail('ba_h'))`), [true,true,true,null,true]);
t('H6 Saisine : la demande de commandement ouvre le suivi', R_(`(b=>{ delete b.procedure; DOCS.mandat_commissaire.after(ctxBail('ba_h'),{objet:'payer', cj:'SCP Exemple', montant:1000}); return [b.procedure.demandeLe, b.procedure.etude]; })(byId('baux','ba_h'))`), ['2026-10-02','SCP Exemple']);
R_(`delete byId('baux','ba_h').procedure; byId('baux','ba_h').extras=[{id:'ex_h', date:'2026-09-10', libelle:'Frais du commandement de payer', montant:160, nature:'autre'}];`);
t('H7 Frais de commandement : jamais réclamés au locataire', R_(`(c=>[natureExtra({libelle:'Frais du commandement de payer', nature:'autre'}), c.fraisProcedure, c.nonLocatif, r2(c.soldeLocataire-c.reclamable), DOCS.mise_en_demeure.f(ctxBail('ba_h')).find(f=>f.n==='autres').v, /ne sont pas réclamés au locataire/.test(DOCS.mise_en_demeure.f(ctxBail('ba_h')).find(f=>f.n==='infoCaf').l)])(compteLocatif(byId('baux','ba_h')))`), ['procedure',160,0,160,'',true]);
R_(`byId('baux','ba_h').procedure={commandementLe:'2026-09-21'};`);
t('H8 Plan d apurement : reconnaissance de dette, pas de renonciation au commandement', R_(`(h=>[/reconnaît devoir/.test(h), /article 2240/.test(h), /ne vaut pas renonciation du bailleur à ce commandement/.test(h), /n'est pas un titre exécutoire/.test(h)])(DOCS.echeancier.gen(ctxBail('ba_h'),{montant:1200, nb:6, debut:'2026-11-01'}))`), [true,true,true,true]);
R_(`delete byId('baux','ba_h').procedure;`);
t('H9 Après le jugement : appel, commandement de quitter, trêve', R_(`(b=>{ b.jugement={issue:'resiliation', date:'2026-06-01', resilieLe:'2026-06-15'}; const a=prochaineEtapeExpulsion(b).titre; b.jugement.signifieLe='2026-07-03'; b.jugement.cqlLe='2026-09-15'; const e=etapesExpulsion(b); const r=[a, e.appelFin, e.delaiFin, e.auPlusTot, e.etape, apresTreve('2026-10-20')]; delete b.jugement; return r; })(byId('baux','ba_h'))`), ['Faire signifier le jugement','2026-08-03','2026-11-16','2027-04-01','attente','2026-10-20']);
t('H9 Concours de la force publique sans réponse : refus implicite', R_(`(b=>{ b.jugement={issue:'resiliation', date:'2026-03-01', resilieLe:'2026-03-15', signifieLe:'2026-03-20', cqlLe:'2026-04-01', concoursLe:'2026-07-15'}; const e=etapesExpulsion(b); const r=[e.refusImplicite, e.etape, /indemnisation/.test(prochaineEtapeExpulsion(b).texte)]; delete b.jugement; return r; })(byId('baux','ba_h'))`), ['2026-09-15','refus',true]);
R_(`STATE.docs.push({id:'dmd_h', type:'mise_en_demeure', bailId:'ba_h', bienId:'bi_h', createdAt:'2026-08-01', recuLe:'2026-08-04', data:{}, envois:[]});`);
t('H13 Relevé : point de départ des intérêts au taux légal', R_(`(h=>[/reçue le 4 août 2026 : point de départ des intérêts au taux légal/.test(h), /dont frais de commissaire de justice/.test(h)])(releveHtml(ctxBail('ba_h'), compteLocatif(byId('baux','ba_h'))))`), [true,true]);
t('H13 Mise en demeure : réception notée', R_(`typeof DOCS.mise_en_demeure.recu==='function' && DOCS.mise_en_demeure.recu(ctxBail('ba_h'), byId('docs','dmd_h'), '2026-08-04').ok`), true);
R_(`STATE.docs=STATE.docs.filter(d=>d.bailId!=='ba_h'); STATE.paiements=STATE.paiements.filter(p=>p.bailId!=='ba_h'); STATE.baux=STATE.baux.filter(b=>b.id!=='ba_h'); STATE.biens=STATE.biens.filter(b=>b.id!=='bi_h'); STATE.bailleurs=STATE.bailleurs.filter(b=>b.id!=='bl_h');`);
t('Envoi noté à 0 h 30 : daté du jour local, pas de la veille (UTC)', R_("[jourLocal(new Date(2026,11,6,0,30).toISOString()), fdateCourt(new Date(2026,11,6,0,30).toISOString()), jourLocal('2026-12-06'), jourLocal('')]"), ['2026-12-06','06/12/2026','2026-12-06','']);
// audit « propriétaire débutant » n° 2 du 6 décembre 2026 (B1 à B11)
R_(`STATE.biens.push({id:'bi_db', bailleurId:'bl1', statut:'actif', adresse:'8 rue D', cp:'44000', ville:'Nantes', surface:35, pieces:2, dpe:{classe:'D'}, diagnostics:{dpe:'2025-06-01', erp:'2026-05-20'}, zoneTendue:true});
  STATE.baux.push({id:'ba_db', bienId:'bi_db', bailleurId:'bl1', statut:'actif', type:'meuble', dateSignature:'2026-06-01', dateDebut:'2026-06-15', jourPaiement:5, terme:'echoir', loyerHC:750, charges:50, chargesType:'provision', depot:1500, revision:true, irl:{trimestre:'2025-T4'},
    historiqueLoyer:[{du:'2026-06-15', loyerHC:750, charges:50}], locataires:[{nom:'Moreau', prenom:'Lucas'}], garants:[]});`);
const e1D=R_(`echeancesBail(byId('baux','ba_db'),'2026-07-15')[0].montant`);
R_(`STATE.paiements.push({id:'p_db0', bailId:'ba_db', date:'2026-06-15', montant:r2(1500+${e1D}), origine:'locataire', mode:'virement'}); ['2026-07-05','2026-08-05','2026-09-05'].forEach((d,i)=>STATE.paiements.push({id:'p_db'+(i+1), bailId:'ba_db', date:d, montant:800, origine:'locataire'}));`);
const alertesD=re=>R_(`computeAlerts().filter(a=>a.bailId==='ba_db').map(a=>a.titre)`).some(x=>re.test(x));
t('B1 Virement dépôt + 1er loyer : compté comme loyer, question posée', [R_(`etatMois(byId('baux','ba_db'),'2026-10').etat`), R_(`(paiementAvecDepot(byId('baux','ba_db'))||{}).id`), alertesD(/contient-il le dépôt de garantie/)], ['paye','p_db0',true]);
R_(`noterDepot(byId('baux','ba_db'), {montant:1500, date:'2026-06-15', mode:'virement', paiementId:'p_db0'})`);
t('B1 Dépôt mis à part : paiement corrigé, octobre n est plus payé d avance, plus de question', [R_(`byId('paiements','p_db0').montant`), R_(`depotRecu(byId('baux','ba_db')).montant`), R_(`etatMois(byId('baux','ba_db'),'2026-10').etat`), R_(`!!DOCS.quittance.valid(ctxBail('ba_db'),{mois:'2026-10'})`), alertesD(/dépôt de garantie/i)], [e1D,1500,'avenir',true,false]);
t('B2 Entré sans état des lieux : alerte urgente', R_(`computeAlerts().filter(a=>a.bailId==='ba_db' && /État des lieux d'entrée manquant/.test(a.titre)).map(a=>a.niv)`), [1]);
t('B3 Bail actif sans contrat : alerte ; brouillon : préalable « contrat »', [alertesD(/Contrat de bail absent/), R_(`prerequisSignature(Object.assign({}, byId('baux','ba_db'), {statut:'brouillon'}), byId('biens','bi_db')).some(p=>p.k==='contrat')`)], [true,true]);
t('B11 Parcours toujours affiché tant que l état des lieux manque', R_(`parcoursVisible(byId('biens','bi_db'))`), true);
R_(`STATE.docs.push({id:'dcb_d', type:'contrat_bail', bailId:'ba_db', bienId:'bi_db', createdAt:'2026-06-01', data:{}, envois:[]}); STATE.docs.push({id:'ded_d', type:'etat_lieux_entree', bailId:'ba_db', bienId:'bi_db', createdAt:'2026-06-15', data:{}, envois:[]});`);
t('B2 et B3 Contrat et état des lieux faits : plus d alerte', [alertesD(/État des lieux d'entrée manquant/), alertesD(/Contrat de bail absent/)], [false,false]);
t('B4 Meublé : recettes déclarées charges comprises', R_(`(b=>{ const s=simulationRegimes(b); const r=b.biens[0]; return [s.meuble.loyers===r2(r.loyers+r.charges), r.charges>0, s.meuble.micro===r2(s.meuble.loyers/2)]; })(bilanAnnee('2026','bi_db'))`), [true,true,true]);
t('B9 Zone tendue, pas de locataire depuis 18 mois : plus d avertissement', [R_(`controlesBail(byId('baux','ba_db'), byId('biens','bi_db')).some(c=>/précédent locataire/.test(c.t))`), R_(`controlesBail(Object.assign({}, byId('baux','ba_db'), {sansLocatairePrecedent:true}), byId('biens','bi_db')).some(c=>/précédent locataire|ancien locataire/.test(c.t))`)], [true,false]);
R_(`STATE.biens.push({id:'bi_dc', bailleurId:'bl1', statut:'actif', adresse:'9 rue D', cp:'44000', ville:'Nantes', surface:30, pieces:1, dpe:{classe:'D'}, diagnostics:{}, zoneTendue:false});
  STATE.baux.push({id:'ba_dc', bienId:'bi_dc', bailleurId:'bl1', statut:'actif', type:'vide', dateDebut:'2026-08-01', jourPaiement:1, terme:'echoir', loyerHC:750, charges:50, chargesType:'provision', depot:750, historiqueLoyer:[{du:'2026-08-01', loyerHC:750, charges:50}], locataires:[{nom:'Petit', prenom:'Ana'}], garants:[]});
  STATE.paiements.push({id:'p_dc1', bailId:'ba_dc', date:'2026-08-01', montant:800, origine:'locataire'});`);
t('B1 Premier loyer seul : pas de question sur le dépôt', R_(`paiementAvecDepot(byId('baux','ba_dc'))`), null);
R_(`STATE.paiements.push({id:'p_dc2', bailId:'ba_dc', date:'2026-08-03', montant:750, origine:'locataire'});`);
t('B1 Dépôt versé à part deux jours après : repéré', R_(`(paiementAvecDepot(byId('baux','ba_dc'))||{}).id`), 'p_dc2');
R_(`STATE.paiements=STATE.paiements.filter(p=>p.bailId!=='ba_dc'); STATE.paiements.push({id:'p_dc3', bailId:'ba_dc', date:'2026-08-01', montant:1600, origine:'locataire'});`);
t('B1 Montant arrondi (dépôt + loyer en un virement) : repéré', R_(`(paiementAvecDepot(byId('baux','ba_dc'))||{}).id`), 'p_dc3');
R_(`STATE.paiements=STATE.paiements.filter(p=>p.bailId!=='ba_dc'); STATE.baux=STATE.baux.filter(b=>b.id!=='ba_dc'); STATE.biens=STATE.biens.filter(b=>b.id!=='bi_dc');`);
R_(`STATE.docs=STATE.docs.filter(d=>d.bailId!=='ba_db'); STATE.paiements=STATE.paiements.filter(p=>p.bailId!=='ba_db'); STATE.corbeille=STATE.corbeille.filter(e=>!(e.item&&e.item.bailId==='ba_db')); STATE.baux=STATE.baux.filter(b=>b.id!=='ba_db'); STATE.biens=STATE.biens.filter(b=>b.id!=='bi_db');`);
// audit « avocat » du 6 décembre 2026 (A1 à A12)
R_(`STATE.biens.push({id:'bi_a', bailleurId:'bl1', statut:'actif', adresse:'21 rue A', cp:'69008', ville:'Lyon', surface:30, pieces:1, dpe:{classe:'G'}, diagnostics:{dpe:'2024-01-10'}, zoneTendue:false});
  STATE.baux.push({id:'ba_a', bienId:'bi_a', bailleurId:'bl1', statut:'actif', type:'vide', dateSignature:'2025-01-01', dateDebut:'2025-01-01', jourPaiement:1, terme:'echoir', loyerHC:500, charges:50, chargesType:'provision', depot:500, revision:false,
    historiqueLoyer:[{du:'2025-01-01', loyerHC:500, charges:50}], locataires:[{nom:'Leroy', prenom:'Anna'},{nom:'Petit', prenom:'Hugo'}], garants:[{type:'personne', nom:'Garant', prenom:'Luc', adresse:'Dijon'}]});
  STATE.paiements.push({id:'p_a', bailId:'ba_a', date:'2025-01-01', montant:9900});`);
const alertesA=re=>R_(`computeAlerts().filter(a=>a.bailId==='ba_a').map(a=>a.titre)`).some(x=>re.test(x));
t('A1 Caution en colocation : colocataire garanti nommé, article 8-1 VI', R_(`(h=>[/Le colocataire garanti :<\\/b> Hugo Petit/.test(h), /8-1/.test(h)])(DOCS.acte_caution.gen(ctxBail('ba_a'), {pourLoc:'1', montantMax:5000, duree:'indeterminee'}))`), [true,true]);
R_(`STATE.docs.push({id:'dac_a', type:'acte_caution', bailId:'ba_a', bienId:'bi_a', createdAt:'2025-01-01', data:{}, envois:[]});`);
t('A1 Ancien acte sans colocataire désigné : à refaire', [R_(`cautionsColocARefaire(byId('baux','ba_a')).length`), alertesA(/Acte de caution à refaire/)], [1,true]);
t('A3 Plan d apurement : somme en lettres, « Bon pour », exemplaires originaux', R_(`(h=>[/Bon pour reconnaissance/.test(h), /exemplaires originaux/.test(h), /mille/.test(h)])(DOCS.echeancier.gen(ctxBail('ba_a'), {montant:1200, mensualite:100, nb:12, debut:'2026-11-01'}))`), [true,true,true]);
t('A5 Logement classé G : avertissement de décence avant la procédure', R_(`[infoDecence(ctxBail('ba_a')).length, DOCS.mise_en_demeure.f(ctxBail('ba_a')).some(f=>f.n==='infoDecence'), /décence/.test(risqueDecence(ctxBail('ba_a')))]`), [1,true,true]);
R_(`byId('baux','ba_a').surendettement={recevableLe:'2026-09-01'};`);
t('A6 Surendettement recevable : alerte et déclaration de créance', [alertesA(/Surendettement du locataire/), R_(`/Commission de surendettement|commission de surendettement/i.test(DOCS.creance_surendettement.gen(ctxBail('ba_a'), {}))`)], [true,true]);
const soldeA0=R_(`compteLocatif(byId('baux','ba_a')).solde`);
R_(`Object.assign(byId('baux','ba_a').surendettement, {issue:'effacement', effaceLe:'2026-09-20', montantEfface:500});`);
t('A6 Effacement : la dette effacée sort du compte', R_(`r2(${soldeA0}-compteLocatif(byId('baux','ba_a')).solde)`), 500);
R_(`delete byId('baux','ba_a').surendettement; STATE.docs.push({id:'drt_a', type:'reponse_travaux', bailId:'ba_a', bienId:'bi_a', createdAt:'2026-05-01', data:{}, envois:[{canal:'lrar', date:'2026-05-02T10:00:00Z', detail:'1A2B'}]});`);
t('A4 et A8 Dossier : pièces en défense, note de synthèse', R_(`(d=>[d.pieces.some(p=>p.sect==='defense' && p.doc && p.doc.type==='reponse_travaux'), d.pieces.some(p=>/Diagnostic de performance énergétique \\(classe G\\)/.test(p.l)), /article 700/i.test(d.note), /article 514/.test(d.note), /avis de réception à joindre/.test(d.html)])(dossierContentieux('ba_a'))`), [true,true,true,true,true]);
R_(`STATE.pieces.push({id:'pc_ar', bienId:'bi_a', bailId:'ba_a', docId:'drt_a', categorie:'preuve', nom:'ar.jpg', fichier:'pj_ar', date:'2026-05-05'});`);
t('A7 Avis de réception joint à la lettre', R_(`[preuvesJointes(byId('docs','drt_a')).length, /preuve jointe/.test(dossierContentieux('ba_a').html), dossierContentieux('ba_a').pieces.filter(p=>p.fichiers&&p.fichiers.some(f=>f.id==='pc_ar')).length]`), [1,true,0]);
t('A7 Archive ZIP : en-têtes et somme de contrôle', R_(`(()=>{ const parts=zipParts([{name:'a.txt', data:new Uint8Array([104,105])}]); const tot=parts.reduce((s,a)=>s+a.length,0); const dv=new DataView(parts[0].buffer); return [dv.getUint32(0,true)===0x04034b50, crc32(new Uint8Array([104,105])).toString(16), tot]; })()`), [true,'d8932aac',30+5+2+46+5+22]);
// A2 : fin du bail sans départ constaté
R_(`(b=>{ b.statut='preavis'; b.fin={date:'2026-09-15', motif:'Congé'}; cycleDeVie(); })(byId('baux','ba_a'))`);
t('A2 Préavis échu : départ non présumé, question posée', R_(`(b=>[b.statut, !!b.fin.aConfirmer, b.fin.remiseCles||null])(byId('baux','ba_a'))`).concat([alertesA(/est-il parti/)]), ['preavis',true,null,true]);
R_(`noterDepart(byId('baux','ba_a'), {parti:false});`);
t('A2 Resté dans les lieux : indemnité d occupation chaque mois, mise en demeure de partir', [R_(`byId('baux','ba_a').maintien.depuis`), R_(`echeancesBail(byId('baux','ba_a'),'2026-11-30').filter(e=>e.indemnite && e.key>='2026-10').length`), alertesA(/Occupant sans droit ni titre/), R_(`!!DOCS.quitter_lieux.show(ctxBail('ba_a'))`), R_(`/indemnité d'occupation/.test(DOCS.quitter_lieux.gen(ctxBail('ba_a'), {delai:8}))`)], ['2026-09-16',2,true,true,true]);
R_(`noterDepart(byId('baux','ba_a'), {parti:true, date:'2026-10-01'});`);
t('A2 Parti ensuite : sortie, fin de l indemnité', R_(`(b=>[b.statut, b.maintien.quitteLe, b.fin.remiseCles, echeancesBail(b,'2026-12-31').filter(e=>e.key>'2026-10').length])(byId('baux','ba_a'))`), ['sortie','2026-10-01','2026-10-01',0]);
t('A9 Commandement de quitter les lieux : exécution provisoire de droit', R_(`(b=>{ b.jugement={issue:'resiliation', date:'2026-06-01', resilieLe:'2026-06-15', signifieLe:'2026-07-03'}; const a=prochaineEtapeExpulsion(b); b.jugement.execProvEcartee=true; const c=prochaineEtapeExpulsion(b); delete b.jugement; return [a.titre, /article 514/.test(a.texte), /écarte l'exécution provisoire/.test(c.texte)]; })(byId('baux','ba_a'))`), ['Commandement de quitter les lieux',true,true]);
R_(`STATE.docs=STATE.docs.filter(d=>d.bailId!=='ba_a'); STATE.pieces=STATE.pieces.filter(p=>p.bailId!=='ba_a'); STATE.paiements=STATE.paiements.filter(p=>p.bailId!=='ba_a'); STATE.baux=STATE.baux.filter(b=>b.id!=='ba_a'); STATE.biens=STATE.biens.filter(b=>b.id!=='bi_a');`);
// 2.15.0 : envoi mensuel par e-mail (avis d'échéance, quittances, lettre type selon la situation)
R_(`STATE.biens.push({id:'bi_ml', bailleurId:'bl1', statut:'actif', adresse:'3 rue M', cp:'69007', ville:'Lyon', surface:30, pieces:1});
  STATE.baux.push({id:'ba_ml', bienId:'bi_ml', bailleurId:'bl1', statut:'actif', type:'vide', dateSignature:'2026-07-20', dateDebut:'2026-08-01', jourPaiement:1, terme:'echoir', loyerHC:600, charges:50, chargesType:'provision', depot:600,
    historiqueLoyer:[{du:'2026-08-01', loyerHC:600, charges:50}], modePaiement:'virement', iban:'FR7630001007941234567890185', locataires:[{civilite:'Madame', nom:'Leroy', prenom:'Anne', email:'anne@exemple.fr'}], garants:[]});
  STATE.paiements.push({id:'p_ml1', bailId:'ba_ml', date:'2026-08-01', montant:650, origine:'locataire'},{id:'p_ml2', bailId:'ba_ml', date:'2026-09-01', montant:650, origine:'locataire'});`);
t('M1 Mois proposé : celui en cours avant le 15, le suivant ensuite', R_(`[moisEnvoiDefaut('2026-10-02'), moisEnvoiDefaut('2026-10-20'), emailValide('a@b.fr'), emailValide('a@b')]`), ['2026-10','2026-11',true,false]);
t('M2 Premier envoi : première demande, avis + quittance du mois payé', R_(`(s=>[s.kind, s.avisDu, s.quittances.map(q=>q.mois+':'+q.kind), s.arr, bauxMensuelsAEnvoyer('2026-10').some(z=>z.bail.id==='ba_ml')])(situationMensuelle(byId('baux','ba_ml'),'2026-10'))`), ['initiale',true,['2026-09:quittance'],0,true]);
t('M3 Lettre de première demande personnalisée : civilité, montant, IBAN, accord article 21', R_(`(x=>{ const s=situationMensuelle(x.bail,'2026-10'); const l=lettreMensuelle(x, s, {avis:true, quittances:s.quittances}); return [/^Bonjour Madame Leroy,/.test(l.c), /650,00/.test(l.c), /FR76 3000 1007/.test(l.c), /article 21/.test(l.c), /LOYER 2026-10 LEROY/.test(l.c), /quittance de loyer de septembre 2026/.test(l.c), /^Avis d'échéance — loyer d'octobre 2026 et quittance de septembre 2026$/.test(l.o)]; })(ctxBail('ba_ml'))`), [true,true,true,true,true,true,true]);
t('M4 Alerte de l accueil : avis du mois à envoyer par e-mail', R_(`computeAlerts().some(a=>/Avis d'échéance d'octobre 2026 à envoyer par e-mail/.test(a.titre))`), true);
R_(`(x=>{ const s=situationMensuelle(x.bail,'2026-10'); const d=docsMensuels(x, s, {avis:true, quittances:s.quittances}); enregistrerCourriel(d, {to:'anne@exemple.fr', objet:'Avis', corps:'Bonjour', situation:'initiale', mois:'2026-10', canal:'eml'}); })(ctxBail('ba_ml'))`);
t('M5 E-mail gardé sur chaque PDF joint, documents créés une seule fois', R_(`(d=>[d.length, d.map(z=>z.type).sort().join(','), d.every(z=>z.courriels.length===1 && z.envois.some(e=>e.canal==='mail' && e.cid===z.courriels[0].id)), courrielsTous('ba_ml').length, courrielsTous('ba_ml')[0].pj.length])(STATE.docs.filter(z=>z.bailId==='ba_ml'))`), [2,'avis_echeance,quittance',true,1,2]);
t('M6 Après l envoi : marqué envoyé, quittance plus reproposée, alerte retirée', R_(`(s=>[!!s.envoyeLe, s.quittances.length, bauxMensuelsAEnvoyer('2026-10').some(z=>z.bail.id==='ba_ml')])(situationMensuelle(byId('baux','ba_ml'),'2026-10'))`), [true,0,false]);
R_(`STATE.paiements.push({id:'p_ml4', bailId:'ba_ml', date:'2026-10-02', montant:650, origine:'locataire'});`);
t('M6 Mois suivant, rien de dû : avis habituel avec la quittance d octobre', R_(`(s=>[s.kind, s.quittances.map(q=>q.mois)])(situationMensuelle(byId('baux','ba_ml'),'2026-11'))`), ['normal',['2026-10']]);
R_(`STATE.paiements=STATE.paiements.filter(p=>p.id!=='p_ml2'); STATE.paiements.push({id:'p_ml3', bailId:'ba_ml', date:'2026-09-03', montant:300, origine:'locataire'});`);
t('M7 Mois précédent payé en partie : rappel d impayé et reçu partiel', R_(`(s=>[s.kind, s.arr, s.quittances.map(q=>q.kind), s.escalade])(situationMensuelle(byId('baux','ba_ml'),'2026-11'))`), ['relance',350,['recu'],false]);
t('M8 Lettre de rappel : sommes dues, aides, pas encore de menace', R_(`(x=>{ const s=situationMensuelle(x.bail,'2026-11'); const l=lettreMensuelle(x, s, {avis:true, quittances:[]}); return [/^Rappel : loyer impayé/.test(l.o), /loyer d'octobre 2026 : 350,00/.test(l.c.replace(/\\u202f|\\u00a0/g,' ')), /FSL/.test(l.c), /mise en demeure/.test(l.c)]; })(ctxBail('ba_ml'))`), [true,true,true,false]);
R_(`(x=>{ const s=situationMensuelle(x.bail,'2026-11'); const d=docsMensuels(x, s, {avis:true, quittances:[]}); enregistrerCourriel(d, {to:'anne@exemple.fr', objet:'Rappel', corps:'x', situation:'relance', mois:'2026-11'}); })(ctxBail('ba_ml'))`);
t('M9 Second rappel : ton plus ferme, recommandé conseillé', R_(`(x=>{ const s=situationMensuelle(x.bail,'2026-11'); const l=lettreMensuelle(x, s, {avis:true, quittances:[]}); return [s.relances, s.escalade, /^Second rappel/.test(l.o), /mise en demeure par lettre recommandée/.test(l.c)]; })(ctxBail('ba_ml'))`), [1,true,true,true]);
t('M10 Fichier .eml : brouillon, objet encodé, PDF joint en base64', R_(`(e=>[/^X-Unsent: 1\\r\\n/.test(e), /Subject: =\\?UTF-8\\?B\\?/.test(e), e.includes('JVBERg=='), e.includes('filename="avis.pdf"'), e.includes(base64Bytes(utf8Bytes('Bonjour é'))), base64Bytes(utf8Bytes('é')), /--\\r\\n$/.test(e)])(emlMessage({to:['a@b.fr'], objet:'Avis d\\'échéance', corps:'Bonjour é', pieces:[{nom:'avis.pdf', bytes:new Uint8Array([37,80,68,70])}]}))`), [true,true,true,true,true,'w6k=',true]);
t('M11 Sur papier pour ce bail : plus proposé', R_(`(b=>{ b.envoiMensuel='non'; const r=bauxMensuelsAEnvoyer('2026-12').some(z=>z.bail.id==='ba_ml'); delete b.envoiMensuel; return r; })(byId('baux','ba_ml'))`), false);
R_(`STATE.docs=STATE.docs.filter(d=>d.bailId!=='ba_ml'); STATE.paiements=STATE.paiements.filter(p=>p.bailId!=='ba_ml'); STATE.baux=STATE.baux.filter(b=>b.id!=='ba_ml'); STATE.biens=STATE.biens.filter(b=>b.id!=='bi_ml');`);
// documents : génération sans erreur
const types=Object.keys(R_('DOCS')).filter(k=>!['solde','conge'].includes(k));
let genErr=[];
R_(`byId('baux','ba1').fin=null; byId('baux','ba1').garants=[{type:'personne', nom:'Martin', prenom:'Jean', adresse:'Dijon'}];`);
for(const k of types){ try{ const html=R_(`DOCS['${k}'].gen(ctxBail('ba1'), {decompteId:'dc1', mois:'2026-07', annee:'2025', niveau:'1', montant:100, nouveau:690, effet:'2026-11-01', motif:'vente', prix:200000, remiseCles:'2026-07-01', retenues:'Peinture ; 100', typeAtt:'loyer_caf', rooms:[], dateReception:'2026-09-20', objet:'x', texte:'y', faits:'z', nature:'w', demande:'d', reponse:'accord', expose:'e', dateEffet:'2026-12-31', nb:3, debut:'2026-11-01', garant:0, plafond:20000, duree:'determinee', dateFin:'2029-03-10', items:'a\\nb'})`); if(!html || html.length<200) genErr.push(k); }catch(e){ genErr.push(k+': '+e.message); } }
t('Tous les modèles se génèrent ('+types.length+')', genErr, []);
(async()=>{
  await R_('window.__conv');
  t('Rapide : fiche devenue logement suivi', R_("(()=>{ const b=STATE.baux.find(x=>x.locataires&&x.locataires[0]&&x.locataires[0].nom==='Petit'); return !!b && STATE.docs.filter(d=>d.bailId===b.id).length>=4 && STATE.decomptes.some(d=>d.bienId===b.bienId) && !STATE.fiches.some(f=>f.id==='fi_t1'); })()"), true);
  console.log(`Tests : ${ok} réussis, ${ko} en échec.`);
  process.exit(ko?1:0);
})();
