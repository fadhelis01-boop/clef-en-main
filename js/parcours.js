/* =====================================================================================
   PARCOURS « MA PREMIÈRE LOCATION » (audit du 3 décembre 2026)
   Le propriétaire débutant voit, pour chaque logement, toutes les étapes dans l'ordre,
   cochées automatiquement quand l'appli peut le constater, avec le bon bouton à chaque fois.
   + guides pour débutant, alertes métier complémentaires, export des échéances (agenda).
   ===================================================================================== */
function diagnosticsAFaire(bien){
  const an=num(bien.anneeConstruction), dg=bien.diagnostics||{}, out=[];
  out.push({k:'dpe', l:'DPE (performance énergétique)', ok:!!dg.dpe&&!!dpeClasse(bien), pourquoi:'toujours obligatoire'});
  out.push({k:'erp', l:'État des risques (ERP)', ok:!!dg.erp && diffDays(dg.erp, todayISO())<=183, pourquoi:'toujours, daté de moins de 6 mois à la signature'});
  if(!an || an<1949) out.push({k:'crep', l:'Constat plomb (CREP)', ok:!!dg.crep, pourquoi: an?'immeuble d\'avant 1949':'si l\'immeuble date d\'avant 1949 (année inconnue)'});
  if(!an || an<1997) out.push({k:'amiante', l:'Amiante des parties privatives (DAPP)', ok:!!dg.amiante, pourquoi: an?'permis de construire avant juillet 1997':'si le permis date d\'avant juillet 1997'});
  out.push({k:'elec', l:'Électricité', ok:!!dg.elec || (bien.parcours||{}).elecRecent, pourquoi:'si l\'installation a plus de 15 ans'});
  if(!/électri|electri|pompe|pac/i.test(bien.chauffageDetail||'') || /gaz/i.test(bien.chauffageDetail||'')) out.push({k:'gaz', l:'Gaz', ok:!!dg.gaz || (bien.parcours||{}).pasDeGaz, pourquoi:'si une installation de gaz a plus de 15 ans'});
  return out;
}
function etapesLocation(bien){
  const bail=bailCourant(bien.id) && bailCourant(bien.id).statut!=='termine' ? bailCourant(bien.id) : null;
  const p=bien.parcours||{}, bl=byId('bailleurs',bien.bailleurId)||{};
  const diags=diagnosticsAFaire(bien), diagsOk=diags.every(d=>d.ok);
  const docs=t=>bail && STATE.docs.some(d=>d.bailId===bail.id && d.type===t);
  const meuble = bail ? estMeuble(bail) : p.choixMeuble==='meuble';
  return [
    {k:'dpe', t:'Faire réaliser le DPE', d:'Un diagnostiqueur certifié mesure la performance énergétique. La classe conditionne le droit de louer (G interdit) et figure obligatoirement dans l\'annonce et le bail.', ok:!!(bien.diagnostics||{}).dpe && !!dpeClasse(bien), act:{l:'Saisir le DPE', fn:()=>openBienForm(bien.id)}},
    {k:'diags', t:bail&&bail.statut!=='brouillon'&&!diagsOk?'Régulariser : faire établir et remettre les diagnostics manquants':'Commander les autres diagnostics', d:'À annexer au bail : '+diags.filter(x=>x.k!=='dpe').map(x=>x.l+' ('+x.pourquoi+')'+(x.ok?' ✓':'')).join(' ; ')+'. Demandez un devis groupé au même diagnostiqueur.', ok:diagsOk, act:{l:'Saisir les dates', fn:()=>openBienForm(bien.id)}, manuel:'Ce logement n\'a ni gaz ni installation électrique de plus de 15 ans'},
    {k:'decence', t:'Vérifier que le logement est décent', d:'Surface, sécurité, chauffage, eau chaude, sanitaires, aération, détecteur de fumée… Un logement non décent ne peut pas être loué.', ok:!!p.decence, guide:'decence', manuel:'C\'est vérifié'},
    {k:'regles', t:'Vérifier les règles de votre commune', d:'Zone tendue (préavis, loyer à la relocation), encadrement des loyers (plafond), permis de louer (autorisation en mairie).', ok: (bien.zoneTendue===true||bien.zoneTendue===false) && (!!bien.permisLouerConnu || bien.permisLouer===true), act:{l:'Renseigner', fn:()=>openBienForm(bien.id)}},
    {k:'pno', t:'Assurer le logement (assurance propriétaire non occupant)', d:'Obligatoire en copropriété, vivement conseillée partout : elle vous couvre quand le locataire n\'est pas responsable ou n\'est pas assuré.', ok:!!(bien.pno||{}).assureur || !!p.pno, act:{l:'Indiquer l\'assureur', fn:()=>openBienForm(bien.id)}, manuel:'C\'est fait'},
    {k:'choix', t:'Choisir : location vide ou meublée', d:'Durée du bail, préavis, dépôt de garantie, fiscalité et obligations (immatriculation, CFE) diffèrent.', ok:!!bail || !!p.choixMeuble, guide:'vide_meuble', choix:true},
    {k:'loyer', t:'Fixer le loyer et les charges', d:'Comparez avec les annonces du quartier, respectez l\'encadrement et la règle de la zone tendue ; estimez les charges récupérables (eau, entretien, ordures ménagères).', ok:!!bail || !!p.loyer, guide:'loyer', manuel:'Loyer fixé'},
    {k:'annonce', t:'Publier l\'annonce', d:'Mentions obligatoires : loyer et charges, surface, DPE et dépenses d\'énergie, dépôt de garantie, encadrement le cas échéant.', ok:!!p.annonce, passe:!!bail && !p.annonce, act:{l:'Rédiger l\'annonce', fn:()=>{ openAnnonce(bien.id); bien.parcours=Object.assign(bien.parcours||{}, {annonce:true}); upsert('biens', bien); }}},
    {k:'candidats', t:'Choisir le locataire et sa garantie', d:'Pièces autorisées uniquement, vérification des documents (DossierFacile), garantie Visale gratuite ou caution, ou assurance loyers impayés.', ok:!!bail || !!p.candidats, guide:'candidats', manuel:'Locataire choisi'},
    {k:'bail', t:'Préparer le bail', d:'L\'assistant choisit le bon contrat, vérifie dépôt, loyer et diagnostics, et prépare l\'acte de caution.', ok:!!bail, act:{l:'Préparer le bail', fn:()=>startAssistantBail(bien.id)}},
    ...(bail && (bail.garants||[]).some(g=>g.type==='personne') ? [{k:'caution', t:'Faire signer l\'acte de cautionnement', d:'La caution appose elle-même la mention de son engagement (montant, durée), à la main ou par signature électronique, puis signe (article 2297 du Code civil). Sans cet acte écrit, elle n\'est pas tenue de payer. Remettez-lui un exemplaire de l\'acte et un exemplaire du bail (article 22-1 de la loi du 6 juillet 1989).', ok:docs('acte_caution') || (!!bail && (!!bail.cautionHors || aPiece(bail,['caution']))), act:{l:'Préparer l\'acte', fn:()=>openDoc('acte_caution', bail.id)}}] : []),
    {k:'edl', t:'Faire l\'état des lieux d\'entrée (avec photos)', d:'Ensemble, sur place, à la remise des clés. C\'est votre seule preuve en cas de dégradation à la sortie.', ok:docs('etat_lieux_entree') || (!!bail && (!!bail.edlHors || aPiece(bail,['edl']))), act: bail?{l:'Faire l\'état des lieux', fn:()=>openEDL(bail.id,'entree')}:null},
    {k:'signature', t:'Signer le bail et remettre les annexes', d:'Sur papier : autant d\'originaux que de parties, chaque page paraphée. À distance : signature électronique par un service qui identifie chaque signataire et horodate l\'acte (une signature scannée ou collée dans un PDF ne vaut pas signature électronique). Remettez diagnostics, notice d\'information et état des lieux contre récépissé. Gardez un scan du bail signé dans les pièces jointes.', ok:!!bail && bail.statut!=='brouillon', act: bail&&bail.statut==='brouillon'?{l:'Le bail est signé', fn:()=>marquerSigne(bail.id)}:null},
    {k:'assurance', t:'Recevoir l\'attestation d\'assurance du locataire', d:'Obligatoire à la remise des clés, puis chaque année.', ok:!!bail && !!bail.assuranceEcheance, act: bail?{l:'Enregistrer', fn:()=>openAssurance(bail.id)}:null},
    {k:'argent', t:'Encaisser le dépôt de garantie et le premier loyer', d:'Le premier loyer est calculé au prorata si l\'entrée a lieu en cours de mois. Notez le dépôt à part (« Encaisser » › « dont dépôt de garantie ») : il n\'est pas un loyer, ne porte pas intérêt et ne doit pas servir de dernier loyer.', ok:!!bail && ((paiementsBail(bail.id).length>0 && (!(num(bail.depot)>0) || !!depotRecu(bail) || !!bail.depotQuestion)) || !!p.argent), act: bail?{l:'Encaisser', fn:()=>openPaiement(bail.id)}:null},
    ...(meuble?[{k:'siret', t:'Location meublée : vous immatriculer et déclarer la CFE', d:'Dans les 15 jours du début de la location : formulaire en ligne sur le guichet unique (formalites.entreprises.gouv.fr) pour obtenir un numéro SIRET. Puis déclaration initiale de CFE (formulaire 1447-C) avant le 31 décembre de la première année.', ok:!!bl.siret || !!p.siret, lien:'https://formalites.entreprises.gouv.fr/', manuel:'C\'est fait'}]:[]),
    {k:'impots', t:'Noter vos obligations fiscales', d:'Déclaration des loyers au printemps (2044 ou micro-foncier ; 2042-C-PRO en meublé), déclaration d\'occupation sur impots.gouv.fr avant le 1er juillet si l\'occupant a changé, taxe foncière en octobre. Exportez ces dates dans votre agenda.', ok:!!p.impots, act:{l:'Ajouter à mon agenda', fn:()=>{ exporterEcheances(); bien.parcours=Object.assign(bien.parcours||{}, {impots:true}); upsert('biens', bien); refresh(); }}, manuel:'Noté'},
    {k:'copie', t:'Faire une copie de sécurité', d:'Vos données ne sont que sur cet appareil : une copie dans iCloud, Drive ou vos e-mails les protège.', ok:!!STATE.settings.lastBackup, act:{l:'Faire la copie', fn:()=>openSauvegarde()}}
  ];
}
function parcoursVisible(bien){
  if((bien.parcours||{}).masque) return false;
  const bail=bailCourant(bien.id);
  if(!bail) return true;
  if(bail.statut==='brouillon') return true;
  // bail repris « en cours » dans l'appli : le parcours de première location n'a pas de sens
  if(bail.suiviDepuis || bail.reprisV1) return false;
  const E=etapesLocation(bien);
  /* reste affiché tant qu'une étape essentielle manque (état des lieux, assurance, dépôt…), même après 120 jours */
  return (diffDays(bail.dateDebut||todayISO(), todayISO())<120 && E.some(e=>!e.ok && !e.passe)) || E.some(e=>ETAPES_ESSENTIELLES.includes(e.k) && !e.ok);
}
let PARCOURS_FN={};
function parcoursHtml(bien){
  const E=etapesLocation(bien).map(e=>e.passe&&!e.ok?Object.assign(e,{ok:true, passee:true}):e); const n=E.filter(e=>e.ok).length; PARCOURS_FN={};
  const prochaine=E.find(e=>!e.ok);
  const titre = STATE.baux.some(b=>b.bienId===bien.id && ['sortie','termine'].includes(b.statut)) ? 'Relouer ce logement' : 'Ma première location';
  return `<div class="card parcours"><div class="pc-head"><h3>🧭 ${titre} — ${n}/${E.length} étapes</h3><button class="linkbtn" data-pc="masquer">masquer</button></div>
    <div class="kpi"><div class="bar"><span style="width:${Math.round(n/E.length*100)}%"></span></div></div>
    ${prochaine?`<p class="small">Prochaine étape : <b>${esc(prochaine.t)}</b></p>`:'<p class="pos">Toutes les étapes sont faites. Bravo !</p>'}
    <ol class="pc-list">${E.map((e,i)=>{ const id='pc'+i; if(e.act) PARCOURS_FN[id]=e.act.fn;
      return `<li class="${e.ok?'ok':''} ${e.passee?'passee':''} ${e===prochaine?'next':''}"><span class="pc-st" aria-hidden="true">${e.passee?'–':e.ok?'✓':i+1}</span><div><b>${esc(e.t)}</b>${e.passee?' <span class="small muted">(étape passée)</span>':''}<div class="small">${esc(e.d)}</div>
        ${e.ok?'':`<div class="btnrow">${e.act?`<button class="btn btn-sm btn-teal" data-pc="${id}">${esc(e.act.l)}</button>`:''}${e.guide?`<button class="btn btn-sm btn-ghost" onclick="openGuide('${e.guide}')">Comment faire ?</button>`:''}${e.lien?`<a class="btn btn-sm btn-ghost" href="${e.lien}" target="_blank" rel="noopener">Site officiel</a>`:''}${e.choix?`<button class="btn btn-sm btn-ghost" data-pcm="choixMeuble:vide">Ce sera vide</button><button class="btn btn-sm btn-ghost" data-pcm="choixMeuble:meuble">Ce sera meublé</button>`:''}${e.manuel?`<button class="btn btn-sm btn-ghost" data-pcm="${e.k==='diags'?'elecRecent':e.k}:1">${esc(e.manuel)}</button>`:''}</div>`}</div></li>`; }).join('')}</ol></div>`;
}
function bindParcours(root, bien){
  root.querySelectorAll('[data-pc]').forEach(b=>b.onclick=async()=>{ const k=b.dataset.pc;
    if(k==='masquer'){ if(await confirmBox('Masquer le parcours ?','Il ne s\'affichera plus pour ce logement. Vous pourrez le retrouver dans « Le logement ».','Masquer')){ bien.parcours=Object.assign(bien.parcours||{}, {masque:true}); upsert('biens', bien); refresh(); } return; }
    const f=PARCOURS_FN[k]; if(f) f(); });
  root.querySelectorAll('[data-pcm]').forEach(b=>b.onclick=()=>{ const [k,v]=b.dataset.pcm.split(':'); const o={}; o[k]= v==='1'?true:v; if(k==='elecRecent'){ o.pasDeGaz=true; } bien.parcours=Object.assign(bien.parcours||{}, o); upsert('biens', bien); refresh(); });
}
function accueilParcoursHtml(){
  const bs=biensActifs().filter(parcoursVisible); if(!bs.length) return '';
  return bs.map(b=>{ const E=etapesLocation(b).map(e=>e.passe&&!e.ok?Object.assign(e,{ok:true}):e), n=E.filter(e=>e.ok).length, next=E.find(e=>!e.ok);
    return `<div class="card cta"><div><h2>🧭 ${esc(nomBien(b))} : ${n}/${E.length} étapes</h2><p>Prochaine étape : <b>${esc(next?next.t:'—')}</b></p></div><button class="btn btn-amber" onclick="go('bien',{id:'${b.id}'})">Continuer</button></div>`; }).join('');
}

/* ---- alertes métier complémentaires ---- */
function alertesSupplementaires(L){
  const t=todayISO();
  // logement vide depuis longtemps : taxe sur les logements vacants
  biensActifs().forEach(bien=>{ if(bailOccupe(bien.id)) return; const fins=STATE.baux.filter(b=>b.bienId===bien.id).map(b=>(b.fin||{}).date).filter(Boolean).sort(); const depuis=fins.pop()||bien.createdAt;
    if(depuis && diffDays(depuis,t)>270) alerte(L,3,bien,null,'Logement vide depuis '+Math.round(diffDays(depuis,t)/30)+' mois : '+nomBien(bien), 'Un logement inoccupé plus d\'un an peut être soumis à la taxe sur les logements vacants (zones tendues) ou à la taxe d\'habitation sur les logements vacants, réunies en 2027 en une taxe unique. Les charges de la période vide restent à votre charge mais sont déductibles au régime réel.', [{l:'Relouer', fn:()=>go('bien',{id:bien.id})}]); });
  if(diffDays(REG.version, t)>75) alerte(L,3,null,null,'Règles légales à vérifier', `Les règles et indices de l'appli datent du ${fdate(REG.version)}. Recherchez les mises à jour (la veille mensuelle n'a peut-être pas pu tourner) ; en attendant, vérifiez l'indice des loyers sur insee.fr avant une révision.`, [{l:'Rechercher', fn:()=>majRegles()},{l:'Indice INSEE', fn:()=>window.open('https://www.insee.fr/fr/statistiques/serie/001515333','_blank','noopener')}]);
  bauxEnCours().forEach(b=>{ const bien=bienDe(b), bl=bailleurDe(b), nom=nomsLocataires(b);
    // entretien annuel de la chaudière (chauffage individuel à combustion)
    if(bien.chauffage!=='collectif' && /gaz|fioul|fuel|bois|granul|chaudi/i.test(bien.chauffageDetail||'') && diffDays(b.dateDebut, t)>300){
      const dernier=STATE.docs.filter(d=>d.bailId===b.id && d.type==='demande_justificatif' && (d.data||{}).quoi==='chaudiere').map(d=>d.createdAt).sort().pop();
      if(!dernier || diffDays(dernier,t)>365) alerte(L,3,bien,b,'Entretien annuel de la chaudière : '+nom,'Obligatoire chaque année, à la charge du locataire. Demandez l\'attestation : elle conditionne aussi la prise en charge des sinistres.', [{l:'Demander l\'attestation', fn:()=>openDoc('demande_justificatif', b.id, {quoi:'chaudiere'})}]);
    }
    // location meublée : immatriculation et CFE
    if(estMeuble(b) && !bl.siret && !(bien.parcours||{}).siret) alerte(L, diffDays(b.dateDebut,t)>15?1:2, bien, b, 'Location meublée : immatriculation obligatoire', 'Dans les 15 jours du début de la location : demande de numéro SIRET sur le guichet unique (formalites.entreprises.gouv.fr). Indiquez-le ensuite dans vos coordonnées de propriétaire.', [{l:'Guichet unique', fn:()=>window.open('https://formalites.entreprises.gouv.fr/','_blank','noopener')},{l:'Saisir mon SIRET', fn:()=>openBailleurForm(bl.id)}]);
  });
  const premiereAnneeMeuble = STATE.baux.filter(b=>estMeuble(b) && b.statut!=='brouillon').map(b=>b.dateDebut).sort()[0];
  if(premiereAnneeMeuble && premiereAnneeMeuble.slice(0,4)===t.slice(0,4) && t.slice(5,7)>='10') alerte(L,2,null,null,'CFE : déclaration initiale avant le 31 décembre', 'Première année de location meublée : déposez le formulaire 1447-C-SD auprès de votre service des impôts des entreprises (espace professionnel impots.gouv.fr) avant le 31 décembre.', [{l:'impots.gouv.fr', fn:()=>window.open('https://www.impots.gouv.fr/professionnel','_blank','noopener')}]);
}

/* ---- export des échéances vers l'agenda du téléphone (.ics) ---- */
function exporterEcheances(){
  const ev=[]; const add=(date, titre, desc)=>{ if(date && date>=todayISO()) ev.push({date, titre, desc}); };
  const y=parseISO(todayISO()).getFullYear();
  bauxEnCours().forEach(b=>{ const n=nomsLocataires(b)+' — '+nomBien(bienDe(b));
    const rv=revisionInfo(b); if(rv.possible && !rv.dejaFaite) add(rv.anniversaire, 'Révision du loyer : '+n, 'L\'appli prépare la lettre ; envoyez-la puis notez l\'envoi.');
    const cg=dateLimiteCongeBailleur(b); if(cg){ add(cg.limite, 'Dernier jour pour donner congé : '+n, 'Le congé du bailleur doit être reçu avant cette date (échéance le '+fdate(cg.echeance)+').'); add(cg.echeance, 'Échéance du bail : '+n, 'Sans congé, le bail est reconduit.'); }
    if(b.assuranceEcheance) add(b.assuranceEcheance, 'Assurance du locataire à renouveler : '+n, 'Demandez la nouvelle attestation.');
    if(b.fin&&b.fin.date) add(b.fin.date, 'Départ du locataire : '+n, 'État des lieux de sortie, clés, compteurs.');
  });
  STATE.baux.filter(b=>b.statut==='sortie').forEach(b=>{ const ri=restitutionInfo(b); if(ri && !(b.fin||{}).depotRestitueLe) add(ri.limite, 'Restitution du dépôt de garantie : '+nomsLocataires(b), 'Au-delà : pénalité de 10 % du loyer par mois de retard.'); });
  [y, y+1].forEach(an=>{ add(an+'-05-15','Déclaration des revenus locatifs','Clef en Main › Bilan & impôts.'); add(an+'-06-30','Déclaration d\'occupation des logements','impots.gouv.fr › Gérer mes biens immobiliers (si un occupant a changé'+(an>=2027?' ; depuis 2027, déclarez aussi le loyer hors charges de chaque logement loué, amende de 150 € sinon':'')+').'); add(an+'-10-10','Taxe foncière','Enregistrez-la dans les dépenses ; la part TEOM se récupère sur le locataire.');
    if(STATE.baux.some(b=>estMeuble(b) && ['actif','preavis'].includes(b.statut))) add(an+'-12-10','CFE (location meublée)','Paiement avant le 15 décembre.'); });
  const st=new Date().toISOString().replace(/[-:]/g,'').slice(0,15)+'Z'; const d=s=>s.replace(/-/g,'');
  const lignes=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Clef en Main//FR','CALSCALE:GREGORIAN'];
  ev.forEach((e,i)=>lignes.push('BEGIN:VEVENT','UID:cem-'+d(e.date)+'-'+i+'-'+Date.now()+'@clef-en-main','DTSTAMP:'+st,'DTSTART;VALUE=DATE:'+d(e.date),'DTEND;VALUE=DATE:'+d(addDays(e.date,1)),'SUMMARY:'+e.titre.replace(/[,;]/g,' '),'DESCRIPTION:'+e.desc.replace(/[,;]/g,' '),'BEGIN:VALARM','TRIGGER:-P7D','ACTION:DISPLAY','DESCRIPTION:'+e.titre.replace(/[,;]/g,' '),'END:VALARM','END:VEVENT'));
  lignes.push('BEGIN:VEVENT','UID:cem-mensuel-'+Date.now()+'@clef-en-main','DTSTAMP:'+st,'DTSTART;VALUE=DATE:'+d(monthFirst(nextMonthKey(monthKey(todayISO())))),'RRULE:FREQ=MONTHLY;BYMONTHDAY=1','SUMMARY:Clef en Main : loyers du mois et copie de sécurité','END:VEVENT','END:VCALENDAR');
  downloadBlob(new Blob([lignes.join('\r\n')],{type:'text/calendar'}), 'echeances-clef-en-main.ics');
  toast(plural(ev.length,'échéance')+' exportée(s) : ouvrez le fichier pour les ajouter à votre agenda (rappel 7 jours avant).', 6000);
}

/* ---- guides pour débutant ---- */
Object.assign(GUIDES, {
  premiere:{t:'Louer pour la première fois : l\'essentiel', c:()=>`<ol class="steps">
    <li><b>Avant l'annonce</b> : diagnostics (DPE, risques, plomb, amiante, électricité, gaz selon le logement), assurance propriétaire, vérification de la décence et des règles de la commune (zone tendue, encadrement, permis de louer).</li>
    <li><b>Le loyer</b> : comparez avec le quartier, respectez les plafonds ; ajoutez une provision pour charges récupérables.</li>
    <li><b>L'annonce et les visites</b> : mentions obligatoires, aucune discrimination, pièces autorisées seulement.</li>
    <li><b>Le bail</b> : contrat au modèle officiel, annexes, acte de caution ; signature en autant d'originaux que de parties.</li>
    <li><b>L'entrée</b> : état des lieux détaillé avec photos, relevés de compteurs, remise des clés contre récépissé, attestation d'assurance, dépôt et premier loyer.</li>
    <li><b>Ensuite</b> : quittances, révision annuelle, régularisation des charges, déclaration des revenus. L'appli vous rappelle chaque étape.</li></ol>
    <p>Le parcours « Ma première location » de chaque logement suit ces étapes une par une. Conseil gratuit et neutre : votre ADIL (0 805 160 075).</p>`},
  decence:{t:'Un logement décent : la liste à vérifier', c:()=>`<p>Un logement loué en résidence principale doit respecter le décret n° 2002-120. À défaut, le locataire peut exiger des travaux, la CAF peut suspendre l'aide au logement, et le juge peut réduire le loyer.</p><ul class="checks">${DECENCE.map(c=>'<li>'+esc(c)+'</li>').join('')}</ul>`},
  loyer:{t:'Fixer le loyer', c:()=>`<ul>
    <li><b>Regardez le marché</b> : annonces de logements comparables du quartier (surface, étage, état, extérieur), observatoires locaux des loyers (observatoires-des-loyers.org), ADIL.</li>
    <li><b>Encadrement des loyers</b> (Paris, Lyon, Lille, Bordeaux, Montpellier…) : le loyer hors charges ne peut dépasser le loyer de référence majoré × surface, sauf complément de loyer très encadré. Simulateur de la préfecture.</li>
    <li><b>Zone tendue</b> : à la relocation, le loyer ne peut pas dépasser celui de l'ancien locataire (sauf travaux importants ou loyer sous-évalué) ; si le logement est classé F ou G, aucune hausse n'est possible.</li>
    <li><b>Charges</b> : ajoutez une provision mensuelle pour les charges récupérables (eau, entretien des parties communes, ordures ménagères…), régularisée chaque année ; en meublé, un forfait est possible.</li>
    <li><b>Dépôt de garantie</b> : 1 mois de loyer hors charges en vide, 2 mois en meublé, aucun en bail mobilité.</li>
    <li><b>Interdit</b> : frais de dossier, pénalités de retard, frais de quittance.</li></ul>`},
  vide_meuble:{t:'Louer vide ou meublé ?', c:()=>`<table class="tbl small"><tr><th></th><th>Vide</th><th>Meublé</th></tr>
    <tr><td>Durée du bail</td><td>3 ans (6 ans pour une société)</td><td>1 an (9 mois étudiant, 1 à 10 mois bail mobilité)</td></tr>
    <tr><td>Préavis du locataire</td><td>3 mois (1 mois en zone tendue et cas prévus)</td><td>1 mois</td></tr>
    <tr><td>Congé du propriétaire</td><td>6 mois avant l'échéance</td><td>3 mois avant l'échéance</td></tr>
    <tr><td>Dépôt de garantie</td><td>1 mois de loyer HC</td><td>2 mois de loyer HC</td></tr>
    <tr><td>Équipement</td><td>—</td><td>Liste minimale obligatoire (literie, plaques, four ou micro-ondes, réfrigérateur et congélateur, vaisselle, table et chaises, rangements, luminaires, entretien, rideaux occultants)</td></tr>
    <tr><td>Charges</td><td>Provision régularisée (forfait seulement en colocation)</td><td>Provision ou forfait</td></tr>
    <tr><td>Impôts</td><td>Revenus fonciers : micro-foncier (abattement ${R('microFoncierAbattement')} % jusqu'à ${eur0(R('microFoncierPlafond'))}) ou réel</td><td>BIC (LMNP) : micro-BIC (abattement ${R('microBicAbattement')} %) ou réel avec amortissements</td></tr>
    <tr><td>Formalités</td><td>Aucune</td><td>Immatriculation (SIRET) dans les 15 jours, CFE chaque année</td></tr></table>
    <p class="small">Le meublé rapporte souvent un peu plus et se fiscalise mieux, mais le locataire change plus souvent et l'équipement s'use. Un conseil fiscal est utile avant de choisir.</p>`}
});
GUIDES.candidats.c = (prev=>()=>prev()+`<h3>Éviter les faux dossiers</h3><ul><li>Proposez au candidat <b>DossierFacile</b> (service public gratuit, dossierfacile.logement.gouv.fr) : les pièces y sont vérifiées.</li><li>Vérifiez l'avis d'imposition avec le service en ligne de vérification des avis (impots.gouv.fr).</li><li>Méfiez-vous des bulletins de salaire sans incohérence apparente mais aux montants ronds, des employeurs introuvables, et de toute demande de remise des clés avant signature et paiement.</li><li>Ne versez jamais d'argent et ne demandez jamais de chèque de réservation (interdit).</li></ul>
  <h3>Les garanties</h3><ul><li><b>Visale</b> (Action Logement) : gratuite, couvre les impayés ; le locataire demande son visa en ligne.</li><li><b>Caution</b> d'un proche : acte de cautionnement préparé par l'appli.</li><li><b>Assurance loyers impayés (GLI)</b> : payante (environ 2 à 4 % des loyers) ; incompatible avec une caution sauf étudiant ou apprenti ; déclarez un impayé dans le délai prévu au contrat.</li></ul>`)(GUIDES.candidats.c);
