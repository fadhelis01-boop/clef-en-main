/* =====================================================================================
   MÉTIER — règles de gestion : biens (6 maximum), cycle de vie du bail, compte locatif,
   contrôles de conformité, révision IRL, régularisation des charges, dépôt de garantie,
   alertes « à faire ». Toutes les valeurs légales viennent de R() (regles.js).
   ===================================================================================== */
const TYPES_BAIL = {
  vide:     {l:'Location vide', court:'Vide', meuble:false},
  meuble:   {l:'Location meublée', court:'Meublé', meuble:true},
  etudiant: {l:'Meublé étudiant (9 mois)', court:'Étudiant', meuble:true},
  mobilite: {l:'Bail mobilité (1 à 10 mois)', court:'Mobilité', meuble:true}
};
const STATUTS_BAIL = {
  brouillon:{l:'Brouillon', c:'grey'}, actif:{l:'En cours', c:'teal'}, preavis:{l:'Préavis en cours', c:'amber'},
  sortie:{l:'Parti — à solder', c:'brick'}, termine:{l:'Terminé (archivé)', c:'grey'}
};
const CLASSES = ['A','B','C','D','E','F','G'];

/* ---- Accès ---- */
function biensActifs(){ return STATE.biens.filter(b=>b.statut!=='archive'); }
function bauxDuBien(bienId){ return STATE.baux.filter(b=>b.bienId===bienId).sort((a,b)=>(b.dateDebut||'').localeCompare(a.dateDebut||'')); }
function bailCourant(bienId){ return STATE.baux.find(b=>b.bienId===bienId && ['brouillon','actif','preavis','sortie'].includes(b.statut)) || null; }
function bailOccupe(bienId){ return STATE.baux.find(b=>b.bienId===bienId && ['actif','preavis'].includes(b.statut)) || null; }
function bauxEnCours(){ return STATE.baux.filter(b=>['actif','preavis'].includes(b.statut)); }
function bailleurDe(x){ return byId('bailleurs', x.bailleurId) || (x.bienId && byId('bailleurs', (byId('biens',x.bienId)||{}).bailleurId)) || {}; }
function bienDe(bail){ return byId('biens', bail.bienId) || {}; }
function nomBailleur(bl){ if(!bl) return '—'; if(bl.type==='sci'||bl.type==='morale') return bl.raison||'Société';
  if(bl.type==='indivision'){ const l=indivisairesListe(bl); return bl.raison || (l.length ? l.join(', ').replace(/, ([^,]*)$/,' et $1') : '') || [bl.prenom, bl.nom].filter(Boolean).join(' ') || '—'; }
  return [bl.prenom, bl.nom].filter(Boolean).join(' ') || '—'; }
function indivisairesListe(bl){ return bl && bl.type==='indivision' ? String(bl.indivisaires||'').split('\n').map(s=>s.trim()).filter(Boolean) : []; }
/* Qui doit signer un acte du bailleur : chaque indivisaire, les deux époux pour un bien commun (vente),
   le nu-propriétaire avec l'usufruitier pour une vente */
function signatairesBailleur(bl, bien, o){
  o=o||{}; bien=bien||{};
  const base = bl.type==='indivision' && indivisairesListe(bl).length ? indivisairesListe(bl) : [nomBailleur(bl)+((bl.type==='sci'||bl.type==='morale')&&bl.representant?'\nreprésentée par '+bl.representant:'')];
  if(o.vente && bien.bienCommun && bien.conjointBailleur && bl.type==='physique') base.push(bien.conjointBailleur+'\népoux ou épouse, bien commun');
  if(o.vente && bien.usufruit && bien.nuProprietaire) base.push(bien.nuProprietaire+'\nnu-propriétaire');
  return base;
}
function nomPersonne(p){ return p ? [p.civilite, p.prenom, p.nom].filter(Boolean).join(' ') : '—'; }
function nomsLocataires(bail){ return (bail.locataires||[]).map(l=>[l.prenom,l.nom].filter(Boolean).join(' ')).join(' et ') || '—'; }
function adresseBien(bien, court){ if(!bien) return '—'; const a=[bien.adresse, bien.complement].filter(Boolean).join(', '); return court? a : a+', '+(bien.cp||'')+' '+(bien.ville||''); }
function nomBien(bien){ return bien.surnom || adresseBien(bien, true) || 'Bien sans adresse'; }
function estMeuble(bail){ return TYPES_BAIL[bail.type]?.meuble; }
function dpeClasse(bien){ return ((bien.dpe||{}).classe||'').toUpperCase(); }

/* ---- Durée, échéances ---- */
function dureeLegale(bail){
  const bl=bailleurDe(bail);
  if(bail.type==='vide') return bail.dureeReduite ? Math.max(num(bail.dureeMois), R('dureeReduiteMin')) : (bl.type==='morale' ? R('dureeVideMorale') : R('dureeVidePhysique'));
  if(bail.type==='meuble') return R('dureeMeuble');
  if(bail.type==='etudiant') return R('dureeEtudiant');
  return Math.min(Math.max(num(bail.dureeMois)||1,1), R('dureeMobiliteMax'));
}
function reconductible(bail){ return bail.type==='vide' || bail.type==='meuble'; }
/* fin de la période en cours (date incluse = veille de l'anniversaire) */
function echeanceBail(bail, refISO){
  if(!bail.dateDebut) return null;
  const ref=refISO||todayISO(); const d=num(bail.dureeMois)||dureeLegale(bail);
  let fin=addDays(addMonths(bail.dateDebut, d), -1);
  if(!reconductible(bail)) return fin;
  // reconduction tacite : vide = même durée (3 ou 6 ans ; durée réduite → 3 ans), meublé = 1 an
  const step = bail.type==='meuble' ? 12 : (bailleurDe(bail).type==='morale'?72:36);
  let debut=bail.dateDebut, n=0;
  while(fin < ref && n<40){ debut=addDays(fin,1); fin=addDays(addMonths(debut, step), -1); n++; }
  return fin;
}
/* Dernier jour de réception d'un congé : « terme le 15 juin → au plus tard le 15 décembre ; terme le 30 juin
   → au plus tard le 31 décembre » (notice de l'arrêté du 13 décembre 2017, art. 641 du code de procédure civile) */
function limitePreavis(ech, m){ const l=addMonths(ech, -m); return ech===monthLast(monthKey(ech)) ? monthLast(monthKey(l)) : l; }
/* Congé du bailleur : échéance visée, date limite de réception, date d'effet.
   - délai déjà passé pour l'échéance en cours → l'échéance suivante (le bail se reconduit) ;
   - location vide d'un logement acheté occupé (article 15) : congé pour vendre seulement au terme de la
     première reconduction si le terme en cours tombe moins de 3 ans après l'achat ; congé pour reprise
     effectif au plus tôt 2 ans après l'achat. */
function dateLimiteCongeBailleur(bail, o){
  o=o||{}; if(!bail || !bail.dateDebut || !reconductible(bail)) return null;
  const ref=o.ref||todayISO(); const vide=bail.type==='vide';
  const m = vide ? R('preavisBailleurVide') : R('preavisBailleurMeuble');
  const step = bail.type==='meuble' ? 12 : (bailleurDe(bail).type==='morale'?72:36);
  const suivante=e=>addDays(addMonths(addDays(e,1), step), -1);
  let ech=echeanceBail(bail, ref), decale=false, note='', effet=null;
  if(limitePreavis(ech,m) < ref){ ech=suivante(ech); decale=true; }
  const acq=vide && bienDe(bail).dateAcquisition;
  if(acq && acq>bail.dateDebut){
    const t0=echeanceBail(bail, acq);
    if(o.motif==='vente' && ech===t0 && t0<addMonths(acq, 12*R('congeVenteApresAchatAns'))){ ech=suivante(t0); note='Logement acheté occupé le '+fdate(acq)+' : le terme en cours tombe moins de '+R('congeVenteApresAchatAns')+' ans après l\'achat, le congé pour vendre ne vaut que pour le terme de la première reconduction ('+fdate(ech)+').'; }
    if(o.motif==='reprise' && ech===t0 && t0<addMonths(acq, 12*R('congeRepriseApresAchatAns'))){ effet=addMonths(acq, 12*R('congeRepriseApresAchatAns')); note='Logement acheté occupé le '+fdate(acq)+' : le congé pour reprise donné pour ce terme ne prendra effet que le '+fdate(effet)+', '+R('congeRepriseApresAchatAns')+' ans après l\'achat.'; }
  }
  return {echeance:ech, effet:effet||ech, limite:limitePreavis(ech,m), mois:m, decale, note};
}
/* Congé du bailleur envoyé mais réception pas encore notée */
/* Congé enregistré avant la 2.10.0 : bail mis en préavis sans date de réception */
function congeAncien(bail){ return !!bail && bail.statut==='preavis' && !!bail.fin && /^Congé du bailleur/.test(bail.fin.motif||'') && !bail.fin.congeRecuLe && !bail.fin.receptionVerifiee && (!bail.congeBailleur || !!bail.congeBailleur.ancien); }
function congeBailleurEnCours(bail){ const c=bail&&bail.congeBailleur; return c && !c.recuLe && !c.annule ? c : null; }
function preavisLocataire(bail, reduit){
  if(bail.type!=='vide') return R('preavisLocMeuble');
  return (reduit || bienDe(bail).zoneTendue) ? R('preavisLocReduit') : R('preavisLocVide');
}

/* ---- Loyer applicable ---- */
function loyerA(bail, iso){
  const h=(bail.historiqueLoyer&&bail.historiqueLoyer.length)? [...bail.historiqueLoyer].sort((a,b)=>a.du.localeCompare(b.du)) : [{du:bail.dateDebut, loyerHC:bail.loyerHC, charges:bail.charges}];
  let cur=h[0]; for(const x of h){ if(x.du<=iso) cur=x; }
  return {loyerHC:num(cur.loyerHC), charges:num(cur.charges)};
}
function totalMensuel(bail){ const l=loyerA(bail, todayISO()); return r2(l.loyerHC+l.charges); }
function finEffective(bail){ return (bail.fin&&bail.fin.date) || (!reconductible(bail)&&bail.dateDebut ? echeanceBail(bail) : null); }

/* =====================================================================================
   COMPTE LOCATIF : échéances mensuelles (prorata 1er et dernier mois), paiements imputés
   sur les dettes les plus anciennes (art. 1342-10 du Code civil), régularisations.
   ===================================================================================== */
function echeancesBail(bail, untilISO){
  const out=[]; if(!bail.dateDebut || bail.statut==='brouillon') return out;
  const until = untilISO || todayISO();
  const mt = bail.maintien && bail.fin && bail.fin.date ? bail.fin.date : null; // occupant resté après la fin du bail
  const fin = mt ? (bail.maintien.quitteLe||null) : finEffective(bail);
  // bail repris en cours de route : le suivi commence au mois choisi (pas d'échéances fictives depuis l'origine)
  const start = bail.suiviDepuis && bail.suiviDepuis > bail.dateDebut ? bail.suiviDepuis : bail.dateDebut;
  let mk = monthKey(start);
  const lastKey = monthKey(fin && fin<until ? fin : until);
  let guard=0;
  while(mk<=lastKey && guard<600){
    guard++;
    const debut = start > monthFirst(mk) ? start : monthFirst(mk);
    const finM = fin && fin < monthLast(mk) ? fin : monthLast(mk);
    if(finM >= debut){
      const jours = diffDays(debut, finM)+1, dim=daysInMonth(mk);
      const prorata = jours>=dim ? 1 : jours/dim;
      const l = loyerA(bail, debut);
      const loyerHC=r2(l.loyerHC*prorata), charges=r2(l.charges*prorata);
      const jour = Math.min(num(bail.jourPaiement)||1, 28);
      let due = bail.terme==='echu' ? addMonths(mk+'-'+String(jour).padStart(2,'0'), 1) : mk+'-'+String(jour).padStart(2,'0');
      if(bail.terme!=='echu' && start===bail.dateDebut && mk===monthKey(bail.dateDebut) && bail.dateDebut>due) due = bail.dateDebut;
      const jg=bailResilie(bail);
      if((jg && monthFirst(mk)>jg.resilieLe) || (mt && monthFirst(mk)>mt)){ const ind=r2(num((jg&&jg.indemnite)||(l.loyerHC+l.charges))*prorata);
        out.push({key:mk, kind:'loyer', indemnite:true, label:'Indemnité d\'occupation '+monthLabel(mk)+(prorata<1?' (prorata '+jours+' j)':''), debut, fin:finM, prorata, loyerHC:ind, charges:0, montant:ind, due}); }
      else out.push({key:mk, kind:'loyer', label:'Loyer '+monthLabel(mk)+(prorata<1?' (prorata '+jours+' j)':''), debut, fin:finM, prorata, loyerHC, charges, montant:r2(loyerHC+charges), due});
    }
    mk = nextMonthKey(mk);
  }
  const sd=bail.surendettement; if(sd && sd.issue==='effacement' && num(sd.montantEfface)>0 && sd.effaceLe && sd.effaceLe<=until) out.push({key:monthKey(sd.effaceLe), kind:'extra', id:'effacement', nature:'charges', label:'Dette effacée (surendettement, rétablissement personnel)', montant:-r2(num(sd.montantEfface)), loyerHC:0, charges:-r2(num(sd.montantEfface)), due:sd.effaceLe});
  (bail.extras||[]).forEach(x=>{ if(x.date<=until) out.push({key:monthKey(x.date), kind:'extra', id:x.id, nature:natureExtra(x), label:x.libelle, montant:r2(num(x.montant)), loyerHC:0, charges:r2(num(x.montant)), due:x.date}); });
  return out.sort((a,b)=>a.due.localeCompare(b.due));
}
function paiementsBail(bailId){ return (isXp(bailId)?EXPRESS.paiements:STATE.paiements).filter(p=>p.bailId===bailId).sort((a,b)=>a.date.localeCompare(b.date)); }
function compteLocatif(bail, untilISO){
  const until=untilISO||todayISO();
  const lignes = echeancesBail(bail, addMonths(until, 1)).map(e=>Object.assign({}, e, {paye:0}));
  const pays = paiementsBail(bail.id);
  // crédits = paiements + avoirs (montants négatifs : trop-perçu de charges, remise…)
  const credits = pays.map(p=>({date:p.date, montant:num(p.montant), p, alloc:[]}))
    .concat(lignes.filter(l=>l.montant<0).map(l=>({date:l.due, montant:-l.montant, avoir:true, alloc:[]})))
    .sort((a,b)=>a.date.localeCompare(b.date));
  const dettes = lignes.filter(l=>l.montant>0);
  // article 1342-10 du Code civil : le locataire peut désigner l'échéance qu'il entend payer ; à défaut, la plus ancienne
  const derniereCle=lignes.reduce((m,l)=>l.key>m?l.key:m,'');
  credits.forEach(cr=>{ cr.rest0=cr.montant; const k=cr.p&&cr.p.impute; if(!k) return;
    if(k>derniereCle){ cr.rest0=0; return; } // réservé à une échéance au-delà de la période calculée
    dettes.filter(l=>l.kind==='loyer' && l.key===k).forEach(l=>{ const need=r2(l.montant-l.paye); if(need<=0.0001 || cr.rest0<=0.0001) return;
      const a=r2(Math.min(need,cr.rest0)); l.paye=r2(l.paye+a); cr.rest0=r2(cr.rest0-a); cr.alloc.push({l,a}); l.payeLe=cr.date; l.mode=cr.p.mode; }); });
  let i=0;
  for(const cr of credits){
    let rest=cr.rest0;
    while(rest>0.0001 && i<dettes.length){
      const l=dettes[i]; const need=r2(l.montant-l.paye);
      if(need<=0.0001){ i++; continue; }
      const a=r2(Math.min(need,rest)); l.paye=r2(l.paye+a); rest=r2(rest-a); cr.alloc.push({l,a}); l.payeLe=cr.date; if(cr.p) l.mode=cr.p.mode;
      if(l.montant-l.paye<=0.0001) i++;
    }
    cr.reste=r2(rest);
  }
  lignes.forEach(l=>{
    if(l.montant<0) l.paye=l.montant;
    l.reste = r2(l.montant - l.paye);
    l.etat = l.montant<=0 ? 'avoir' : l.reste<=0.005 ? 'paye' : (l.due>until ? 'avenir' : (l.paye>0 ? 'partiel' : 'impaye'));
  });
  const echues = lignes.filter(l=>l.due<=until);
  const du = r2(echues.reduce((s,l)=>s+l.montant,0));
  const paye = r2(pays.filter(p=>p.date<=until).reduce((s,p)=>s+num(p.montant),0));
  const solde=r2(du - paye);
  // aide au logement versée au bailleur (tiers payant) : la part CAF/MSA pas encore reçue n'est pas une dette du locataire
  const caf=aideCafAttendue(bail, echues, pays.filter(p=>p.date<=until));
  const soldeLocataire=r2(Math.max(0, solde - Math.min(caf.attendue, Math.max(0,solde))));
  /* Ventilation pour le juge : part prescrite (échéances de plus de 3 ans, article 7-1), sommes qui ne sont
     ni loyer ni charges (réparations, autres : hors clause résolutoire, article 24), part visée par la clause */
  const lim=addMonths(until, -12*R('prescriptionLoyers'));
  const prescrit=r2(Math.min(soldeLocataire, echues.filter(l=>l.due<lim && l.reste>0.005).reduce((s,l)=>s+l.reste,0)));
  /* frais d'acte et de procédure : à demander au juge (dépens), jamais réclamés au locataire avant (article L111-8 du CPCE) */
  const fraisProcedure=r2(Math.min(r2(soldeLocataire-prescrit), echues.filter(l=>l.due>=lim && l.kind==='extra' && l.nature==='procedure' && l.reste>0.005).reduce((s,l)=>s+l.reste,0)));
  const nonLocatif=r2(Math.min(r2(soldeLocataire-prescrit-fraisProcedure), echues.filter(l=>l.due>=lim && l.kind==='extra' && l.nature!=='charges' && l.nature!=='procedure' && l.reste>0.005).reduce((s,l)=>s+l.reste,0)));
  const reclamable=r2(Math.max(0, soldeLocataire-prescrit-fraisProcedure));
  return { lignes, credits, du, paye, solde, avance: r2(credits.reduce((s,c)=>s+c.reste,0)), paiements:pays,
    cafAttendue: caf.attendue, cafRetardMois: caf.retardMois, soldeLocataire, prescrit, nonLocatif, fraisProcedure, reclamable, detteClause:r2(Math.max(0, reclamable-nonLocatif)), limitePrescription:lim };
}
/* Nature d'une somme ajoutée au compte : les anciennes, sans nature, sont classées d'après leur libellé */
function natureExtra(x){ if(estFraisProcedure(x)) return 'procedure'; return x.nature || (/charge|r[ée]gul|provision|ordures|teom|eau|chauffage/i.test(x.libelle||'') ? 'charges' : 'autre'); }
/* Délai laissé par le commandement de payer : six semaines pour les baux conclus depuis le 29 juillet 2023
   (loi n° 2023-668) ; deux mois pour les baux antérieurs (Cass. 3e civ., avis, 13 juin 2024, n° 24-70.002) */
function delaiCommandement(bail){ const d=(bail&&(bail.dateSignature||bail.dateDebut))||todayISO();
  return R('commandementDelai', d)===6 ? {txt:'six semaines', court:'6 semaines', ancien:false} : {txt:'deux mois', court:'2 mois', ancien:true}; }
/* Décision du juge : résiliation (indemnité d'occupation ensuite) ou délais de paiement */
function bailResilie(bail){ const j=bail&&bail.jugement; return j && j.issue==='resiliation' && j.resilieLe ? j : null; }
function delaisJudiciaires(bail, refISO){ const j=bail&&bail.jugement; if(!j || j.issue!=='delais' || !j.debut) return null;
  const t=refISO||todayISO(); const n=Math.max(1,num(j.nb)); let k=0; for(let i=0;i<n;i++){ if(addMonths(j.debut,i)<=t) k++; }
  const attendu=r2(Math.max(0, num(j.dette)-num(j.mensualite)*k)); const c=compteLocatif(bail, t);
  return {echues:k, nb:n, attendu, reel:c.soldeLocataire, respecte:c.soldeLocataire<=attendu+1, fini:k>=n}; }
/* Paiement modifié : l'ancienne version est gardée (date, montant), pour un décompte qui résiste à la contestation */
function journaliserModifPaiement(p, v){
  if(!p) return; const champs=['date','montant','mode','origine','impute','payePar'];
  const avant={}; champs.forEach(k=>{ if(v[k]!==undefined && String(v[k]??'')!==String(p[k]??'')) avant[k]=p[k]??''; });
  if(Object.keys(avant).length) p.historique=(p.historique||[]).concat([{le:new Date().toISOString(), avant}]);
}
/* Quittance ou reçu déjà établi pour les mois touchés par un paiement */
function quittancesTouchees(p){ if(!p) return []; const c=compteLocatif(byId('baux',p.bailId)||{}); const cr=(c.credits||[]).find(x=>x.p&&x.p.id===p.id);
  const mois=cr?[...new Set(cr.alloc.map(a=>a.l.key))]:[]; return STATE.docs.filter(d=>d.bailId===p.bailId && d.type==='quittance' && d.data && mois.includes(d.data.mois)); }
/* Tiers payant : la CAF/MSA verse l'aide au bailleur, en général début du mois suivant.
   attendue = parts d'aide des échéances échues pas encore reçues (au plus 2 mois : au-delà, c'est un retard de la CAF à signaler). */
function aideCafAttendue(bail, echues, pays){
  const apl=num(bail.aplMontant); if(!bail.aplTiersPayant || !(apl>0)) return {attendue:0, retardMois:0};
  const depuis=bail.aplDepuis||'';
  const n=echues.filter(l=>l.kind==='loyer' && l.due>=depuis).length;
  const recu=pays.filter(p=>p.origine==='caf' && p.date>=depuis).reduce((s,p)=>s+num(p.montant),0);
  const manque=Math.max(0, r2(n*apl - recu));
  return {attendue: r2(Math.min(manque, 2*apl)), retardMois: Math.floor((manque+0.005)/apl)};
}
/* Montant mensuel net de l'aide (base du seuil d'impayé à signaler à la CAF) */
function mensuelNetAide(bail){ return r2(totalMensuel(bail) - (bail.aplTiersPayant ? num(bail.aplMontant) : 0)); }
function etatMois(bail, mk){
  const c=compteLocatif(bail, monthLast(mk) > todayISO() ? todayISO() : monthLast(mk));
  return c.lignes.find(l=>l.kind==='loyer' && l.key===mk) || null;
}
function moisImpayes(bail){ return compteLocatif(bail).lignes.filter(l=>l.kind==='loyer' && ['impaye','partiel'].includes(l.etat)); }

/* ---- Révision IRL ---- */
function irlReference(bail){
  const h=(bail.historiqueLoyer||[]).filter(x=>x.irlTrim).sort((a,b)=>a.du.localeCompare(b.du));
  return h.length ? h[h.length-1].irlTrim : (bail.irl||{}).trimestre || null;
}
function revisionInfo(bail){
  const bien=bienDe(bail);
  if(bail.type==='mobilite') return {possible:false, raison:'Le bail mobilité ne se révise pas.'};
  if(bail.revision===false) return {possible:false, raison:'Le bail ne contient pas de clause de révision.'};
  const cl=dpeClasse(bien);
  if((cl==='F'||cl==='G') && R('gelLoyerFG')) return {possible:false, gel:true, raison:'Logement classé '+cl+' au DPE : toute hausse de loyer est interdite (loi Climat et résilience).'};
  const ref=irlReference(bail); if(!ref) return {possible:false, raison:'Trimestre IRL de référence non renseigné dans le bail.'};
  // date anniversaire : celle prévue au bail, sinon la date de prise d'effet
  const base = bail.dateRevisionBase || bail.dateDebut;
  let anniv = base; while(anniv <= todayISO()) anniv = addMonths(anniv, 12);
  const dernierAnniv = addMonths(anniv, -12);
  const derniereRev = (bail.historiqueLoyer||[]).filter(x=>x.irlTrim).map(x=>x.du).concat(bail.derniereRevision?[bail.derniereRevision]:[]).sort().pop();
  const prochainTrim = irlMemeTrimestreAnneeSuivante(ref);
  const zone=irlZoneCp(bien.cp);
  const vRef=irlValeur(ref, zone), vNew=irlValeur(prochainTrim, zone);
  const l=loyerA(bail, todayISO());
  const nouveau = vRef&&vNew ? r2(l.loyerHC * vNew / vRef) : null;
  const dejaFaite = derniereRev && derniereRev >= dernierAnniv;
  const enRetard = dernierAnniv > bail.dateDebut && !dejaFaite;
  const ch=loyerA(bail, todayISO()).charges;
  const forfaitNouveau = bail.chargesType==='forfait' && vRef && vNew ? r2(ch*vNew/vRef) : null;
  return { possible:true, zone, nomIndice:IRL_NOM[zone], forfaitActuel:ch, forfaitNouveau, ref, vRef, prochainTrim, vNew, publie:!!vNew, actuel:l.loyerHC, nouveau, hausse: nouveau? r2(nouveau-l.loyerHC):null,
    anniversaire: enRetard ? dernierAnniv : anniv, prochainAnniv:anniv, dernierAnniv, enRetard, dejaFaite,
    limite: enRetard ? addMonths(dernierAnniv,12) : addMonths(anniv,12) };
}

/* ---- Dépôt de garantie ---- */
function depotMax(bail){
  const l=num(bail.loyerHC);
  if(bail.type==='mobilite') return 0;
  return r2(l * (bail.type==='vide' ? R('depotMaxVide') : R('depotMaxMeuble')));
}
function restitutionInfo(bail){
  const f=bail.fin||{};
  if(!f.remiseCles) return null;
  const conforme = f.edlConforme!==false;
  const mois = conforme ? R('depotDelaiConforme') : R('depotDelaiNonConforme');
  const limite = addMonths(f.remiseCles, mois);
  const ref = f.depotRestitueLe || todayISO();
  let retard=0; if(ref>limite){ let d=limite; while(d<ref){ retard++; d=addMonths(d,1); } }
  const penalite = r2(retard * num(loyerA(bail, f.remiseCles).loyerHC) * R('depotPenalite')/100);
  return {limite, mois, conforme, retard, penalite};
}

/* ---- Contrôles de conformité d'un bail (avant création / signature) ---- */
function classeInterdite(classe, dateISO, bien){
  if(!classe) return null;
  if(bien && irlZoneCp(bien.cp)==='outremer'){ if((dateISO||todayISO())<'2028-01-01') return false; const mo=R('decenceDPEOutremer', dateISO); return CLASSES.indexOf(classe) > CLASSES.indexOf(mo) ? 'err' : false; }
  const min=R('decenceDPE', dateISO);
  if(min==='G+') return classe==='G' ? 'warn' : false;
  return CLASSES.indexOf(classe) > CLASSES.indexOf(min) ? 'err' : false;
}
// Repère, dans un texte libre, les clauses que la loi déclare nulles (art. 4 de la loi du 6 juillet 1989, art. 10 de la loi du 9 juillet 1970).
const CLAUSES_INTERDITES=[
  [/p[ée]nalit[ée]s?|amendes?|indemnit[ée]s? (de|pour) retard|majoration (de|pour) retard/i, 'les pénalités et amendes pour retard de paiement ou manquement sont interdites (art. 4 i de la loi de 1989).'],
  [/frais (de|d')\s*(relance|rappel|quittance|envoi|dossier|recouvrement)/i, 'aucun frais de relance, de quittance ou d\'envoi ne peut être facturé au locataire (art. 4 p).'],
  [/(animaux|animal)\s+(sont\s+|est\s+)?(interdits?|prohib[ée]s?|refus[ée]s?|non (admis|autoris[ée]s?|accept[ée]s?))|(interdiction|interdit|pas|aucun)\s+(de |d')?(d')?\s*(avoir |détenir |posséder )?(des |d')?\s*(animaux|animal|chiens?|chats?)/i, 'interdire la détention d\'un animal familier est nul (art. 10 de la loi du 9 juillet 1970), sauf les chiens d\'attaque.'],
  [/pr[ée]l[èe]vement[^.]{0,40}(obligatoire|impos[ée]|exig[ée])|pr[ée]lev[ée][^.]{0,30}salaire/i, 'le paiement par prélèvement automatique ou sur le salaire ne peut pas être imposé (art. 4 c et h).'],
  [/visites?[^.]{0,60}(dimanches?|week-?end|jours? f[ée]ri[ée]s?)|(à tout moment|sans (son |l')?(accord|pr[ée]venir))[^.]{0,40}(acc[èe]s|visite|entrer)|(acc[èe]s|visite|entrer)[^.]{0,40}(à tout moment|sans (son |l')?(accord|pr[ée]venir))/i, 'les visites ne peuvent avoir lieu ni les dimanches et jours fériés, ni plus de deux heures les jours ouvrables (art. 4 a).'],
  [/(interdit|interdiction|pas le droit|ne peut pas|ne pourra pas)[^.]{0,30}h[ée]berger/i, 'le locataire a le droit d\'héberger ses proches ; une interdiction serait nulle.'],
  [/responsabilit[ée] collective|solidairement responsables?[^.]{0,40}(d[ée]gradations|parties communes)/i, 'la responsabilité collective des locataires pour les dégradations des parties communes est interdite (art. 4 j).'],
  [/assur[^.]{0,40}(choisie|d[ée]sign[ée]e|impos[ée]e) par le bailleur|aupr[èe]s de l'assureur (du|choisi par le) bailleur/i, 'le bailleur ne peut pas imposer la compagnie d\'assurance du locataire (art. 4 b).'],
  [/activit[ée]s? (politiques?|syndicales?|associatives?|confessionnelles?)/i, 'interdire une activité politique, syndicale, associative ou confessionnelle est nul (art. 4 n).'],
  [/(retenue|d[ée]duction)[^.]{0,30}forfaitaire|forfait[^.]{0,30}(nettoyage|remise en [ée]tat|d[ée]gradations?)/i, 'aucune retenue forfaitaire sur le dépôt de garantie : seules les dégradations justifiées par l\'état des lieux et des devis ou factures peuvent être retenues.']
];
function clausesInterdites(texte){
  const t=String(texte||''); if(!t.trim()) return [];
  const out=[]; CLAUSES_INTERDITES.forEach(([re,msg])=>{ const m=t.match(re); if(m) out.push({m:m[0].trim(), t:msg.charAt(0).toUpperCase()+msg.slice(1)}); });
  return out;
}
function controlesBail(bail, bien){
  const out=[]; const add=(lv,t)=>out.push({lv,t});
  const d=bail.dateDebut||todayISO(); const cl=dpeClasse(bien);
  const loyer=num(bail.loyerHC);
  // décence énergétique
  if(!cl) add('warn','Classe DPE non renseignée : le DPE est obligatoire et sa classe conditionne la possibilité de louer.');
  else { const ci=classeInterdite(cl,d,bien);
    if(ci==='err') add('err',`Logement classé ${cl} : il n'est plus considéré comme décent à cette date (minimum ${irlZoneCp(bien.cp)==='outremer'?R('decenceDPEOutremer',d):R('decenceDPE',d)}). Aucun nouveau bail ni renouvellement possible avant travaux.`);
    else if(ci==='warn') add('warn','Logement classé G : vérifiez que la consommation est inférieure à 450 kWh/m²/an (sinon non décent).');
    else add('ok',`Classe DPE ${cl} : location autorisée à cette date.`);
    const futur = [['2028-01-01','E'],['2034-01-01','D']].find(([dt,mn])=>dt>d && CLASSES.indexOf(cl)>CLASSES.indexOf(mn));
    if(futur && ci!=='err') add('warn',`Attention : ce logement (${cl}) ne pourra plus être loué ni renouvelé à partir du ${fdate(futur[0])}. Anticipez les travaux.`);
  }
  const dpeDate=(bien.diagnostics||{}).dpe;
  if(dpeDate){ const fin=addMonths(dpeDate, 12*R('dpeValidite')); const an=dpeDate.slice(0,4);
    if(fin<d || an<'2018' || (dpeDate<'2021-07-01' && d>='2025-01-01')) add('err','Le DPE du '+fdateCourt(dpeDate)+' n\'est plus valable : faites réaliser un nouveau DPE.'); }
  // surface
  if(bien.surface && num(bien.surface)<R('surfaceMinDecence')) add('err',`Surface de ${bien.surface} m² inférieure au minimum de décence (${R('surfaceMinDecence')} m² ou 20 m³).`);
  // durée
  if(bail.type==='vide' && bail.dureeReduite){
    if(bailleurDe(bail).type==='morale') add('err','La durée réduite n\'est possible que pour un bailleur personne physique ou SCI familiale.');
    if(!bail.motifDureeReduite) add('err','Durée réduite : l\'événement précis (familial ou professionnel) qui justifie la reprise doit être indiqué dans le bail.');
    if(num(bail.dureeMois)<R('dureeReduiteMin')) add('err','La durée réduite ne peut pas être inférieure à 1 an.');
  }
  if(bail.type==='mobilite'){
    const m=num(bail.dureeMois); if(m<1||m>R('dureeMobiliteMax')) add('err','Le bail mobilité dure de 1 à 10 mois.');
    if(!bail.motifMobilite) add('err','Bail mobilité : précisez la situation du locataire (formation, études, stage, apprentissage, service civique, mutation, mission temporaire).');
    if(bail.chargesType!=='forfait') add('err','Bail mobilité : les charges sont obligatoirement forfaitaires.');
  }
  if(bail.type==='vide' && bail.chargesType==='forfait' && (bail.locataires||[]).length<2) add('err','Location vide : le forfait de charges n\'est permis qu\'en colocation. Prévoyez une provision avec régularisation annuelle.');
  if(bail.chargesType==='provision' && num(bail.charges)===0) add('warn','Aucune provision pour charges : vous ne pourrez récupérer les charges (eau, entretien, TEOM…) qu\'en une fois, lors de la régularisation annuelle.');
  // dépôt
  const dmax=depotMax(bail);
  if(num(bail.depot)>dmax+0.005) add('err', bail.type==='mobilite' ? 'Aucun dépôt de garantie ne peut être demandé dans un bail mobilité.' : `Dépôt de garantie trop élevé : ${eur(dmax)} maximum (${bail.type==='vide'?'1 mois':'2 mois'} de loyer hors charges).`);
  else if(bail.type!=='mobilite') add('ok',`Dépôt de garantie conforme (maximum ${eur(dmax)}).`);
  // zone tendue / relocation / gel F-G
  if(bien.zoneTendue && bail.type!=='mobilite'){
    const prec=num(bail.dernierLoyer);
    if(!prec){ if(!bail.sansLocatairePrecedent) add('warn','Zone tendue : indiquez le loyer du précédent locataire (mention obligatoire si départ depuis moins de 18 mois), ou cochez « Pas de locataire dans les 18 derniers mois ».'); }
    else if(loyer>prec+0.005 && !bail.justifHausse) add('err',`Zone tendue : le loyer (${eur(loyer)}) dépasse celui de l'ancien locataire (${eur(prec)}). Hausse possible seulement après travaux importants, révision non appliquée ou loyer sous-évalué — à justifier.`);
  }
  if((cl==='F'||cl==='G') && num(bail.dernierLoyer) && loyer>num(bail.dernierLoyer)+0.005) add('err',`Logement ${cl} : le loyer ne peut pas dépasser celui du locataire précédent (gel des loyers des passoires énergétiques).`);
  // encadrement
  const enc=bien.encadrement||{};
  if(enc.actif){
    const s=num(bien.surface), maj=num(enc.loyerRefMaj);
    if(!maj) add('warn','Encadrement des loyers : renseignez le loyer de référence majoré (€/m²) publié pour ce logement.');
    else if(s && loyer>r2(maj*s)+0.005){
      if(num(bail.complementLoyer)>0 && (cl==='F'||cl==='G')) add('err','Complément de loyer interdit pour un logement classé F ou G.');
      else if(num(bail.complementLoyer)>0 && bail.complementMotif) add('warn',`Loyer au-dessus du plafond (${eur(maj*s)}) avec complément de loyer : il doit être justifié par des caractéristiques exceptionnelles, le locataire peut le contester devant la commission de conciliation dans l'année qui suit la signature du bail.`);
      else add('err',`Encadrement : le loyer de base dépasse le plafond (${eur(r2(maj*s))} = ${String(maj).replace('.',',')} €/m² × ${String(s).replace('.',',')} m²).`);
    } else if(s) add('ok','Loyer inférieur au loyer de référence majoré.');
  }
  // garants
  if((bail.garants||[]).some(g=>g.type==='personne') && bien.gli && !['etudiant'].includes(bail.type) && !bail.locataireApprenti)
    add('err','Vous avez une assurance loyers impayés (GLI) : vous ne pouvez pas exiger en plus une caution personne physique (sauf étudiant ou apprenti).');
  // clauses interdites dans les conditions particulières
  clausesInterdites(bail.conditionsParticulieres).forEach(c=>add('err',`Conditions particulières : « ${c.m} » — ${c.t} Retirez cette clause des conditions particulières.`));
  // 2026 : servitude de résidence principale
  if(d>='2026-10-01' && !bien.servitudeRPConnue) add('warn','Vérifiez en mairie (service urbanisme) si le logement est soumis à une servitude de résidence principale prévue par le plan local d\'urbanisme : si c\'est le cas, le bail doit le mentionner (contrat type en vigueur depuis le 1er octobre 2026).');
  if(bien.regime==='copro' && !(bien.pno||{}).assureur) add('warn','Copropriété : l\'assurance propriétaire non occupant (PNO) est obligatoire.');
  if(bien.permisLouer) add('warn','Commune avec « permis de louer » : joignez l\'autorisation ou le récépissé de déclaration de mise en location.');
  if(TYPES_BAIL[bail.type]?.meuble) add('ok','Pensez à l\'inventaire du mobilier : la liste minimale d\'équipements (décret 2015-981) est proposée dans l\'état des lieux.');
  // diagnostics de base
  const dg=bien.diagnostics||{};
  if(!dg.erp) add('warn','État des risques (ERP) : obligatoire, daté de moins de 6 mois à la signature.');
  else if(diffDays(dg.erp, d)>183) add('err','L\'état des risques (ERP) a plus de 6 mois : à refaire avant la signature.');
  if(num(bien.anneeConstruction) && num(bien.anneeConstruction)<1949 && !dg.crep) add('warn','Immeuble d\'avant 1949 : constat plomb (CREP) obligatoire.');
  return out;
}
/* Ce qui doit être réglé AVANT de signer un nouveau bail (audit débutant du 5 décembre 2026).
   fix : 'bien' (fiche du logement), 'bail' (modifier le bail), 'caution' (acte à préparer). */
function prerequisSignature(bail, bien){
  const out=[]; if(!bail || !bien) return out;
  const dg=bien.diagnostics||{}, sig=bail.dateSignature||todayISO(), enc=bien.encadrement||{};
  if(!dpeClasse(bien) || !dg.dpe) out.push({k:'dpe', c:'DPE à saisir', fix:'bien', t:'DPE : classe énergie et date du diagnostic. Il est annexé au bail et conditionne le droit de louer.'});
  if(!dg.erp) out.push({k:'erp', c:'État des risques (ERP)', fix:'bien', t:'État des risques (ERP) : obligatoire, annexé au bail, daté de moins de 6 mois.'});
  else if(diffDays(dg.erp, sig)>183) out.push({k:'erp', c:'État des risques (ERP) à refaire', fix:'bien', t:'État des risques (ERP) de plus de 6 mois à la date de signature : à refaire.'});
  if(bail.type!=='mobilite' && bien.zoneTendue!==true && bien.zoneTendue!==false) out.push({k:'zone', c:'Zone tendue à vérifier', fix:'bien', t:'Zone tendue non renseignée : le préavis du locataire et le loyer de relocation en dépendent.'});
  if(enc.actif && !(num(enc.loyerRef)&&num(enc.loyerRefMaj))) out.push({k:'enc', c:'Plafonds de l\'encadrement', fix:'bien', t:'Encadrement des loyers : loyer de référence et loyer de référence majoré à indiquer (ils figurent dans le bail).'});
  // diagnostics que l'année de construction rend obligatoires (C3)
  const an=num(bien.anneeConstruction), pc=bien.parcours||{}, anSig=+String(sig).slice(0,4);
  if(an && an<1949 && !dg.crep) out.push({k:'crep', c:'Constat plomb (CREP)', fix:'bien', t:'Constat de risque d\'exposition au plomb (CREP) : obligatoire et annexé au bail, immeuble construit avant 1949.'});
  if(an && an<1997 && !dg.amiante) out.push({k:'amiante', c:'Repérage amiante (DAPP)', fix:'bien', t:'Repérage amiante des parties privatives (DAPP) : obligatoire (permis de construire antérieur à juillet 1997), à tenir à la disposition du locataire.'});
  if(!pc.elecRecent){ if(!dg.elec && an && an<=anSig-15) out.push({k:'elec', c:'Diagnostic électricité', fix:'bien', t:'État de l\'installation intérieure d\'électricité : obligatoire et annexé au bail si l\'installation a plus de 15 ans (immeuble de '+an+'). Si elle a été entièrement refaite depuis moins de 15 ans, indiquez-le dans le parcours.'});
    else if(dg.elec && diffDays(dg.elec, sig)>6*365+1) out.push({k:'elec', c:'Diagnostic électricité à refaire', fix:'bien', t:'État de l\'installation d\'électricité de plus de 6 ans à la signature : à refaire.'}); }
  if(/gaz/i.test(bien.chauffageDetail||'') && !pc.pasDeGaz){ if(!dg.gaz && an && an<=anSig-15) out.push({k:'gaz', c:'Diagnostic gaz', fix:'bien', t:'État de l\'installation intérieure de gaz : obligatoire et annexé au bail si l\'installation a plus de 15 ans.'});
    else if(dg.gaz && diffDays(dg.gaz, sig)>6*365+1) out.push({k:'gaz', c:'Diagnostic gaz à refaire', fix:'bien', t:'État de l\'installation de gaz de plus de 6 ans à la signature : à refaire.'}); }
  if(!bien.permisLouerConnu && !bien.permisLouer) out.push({k:'permis', c:'Permis de louer à vérifier', fix:'bien', t:'Permis de louer : vérifiez en mairie si votre commune impose une autorisation ou une déclaration préalable de mise en location, puis indiquez-le dans la fiche du logement.'});
  // Visale : visa et contrat de cautionnement signés avant le bail (C4)
  const vis=(bail.garants||[]).find(g=>g.type==='visale');
  if(vis && !String(vis.visa||'').trim()) out.push({k:'visa', c:'Numéro de visa Visale', fix:'visale', t:'Visale : numéro de visa du locataire à indiquer (sans visa valide à la signature, pas de garantie).'});
  if(vis && !vis.contratSigne) out.push({k:'visale', c:'Contrat de cautionnement Visale', fix:'visale', t:'Visale : acceptez le visa et signez en ligne le contrat de cautionnement Visale (visale.fr) avant de signer le bail. Signé après le bail, il ne vous couvre pas.'});
  const cautions=(bail.garants||[]).filter(g=>g.type==='personne');
  if(cautions.some(g=>!(g.nom&&g.adresse))) out.push({k:'caution_adr', c:'Adresse de la caution', fix:'bail', t:'Caution : nom et adresse complète à indiquer.'});
  if(contratManquant(bail)) out.push({k:'contrat', c:'Contrat de bail à établir', fix:'contrat', t:'Contrat de bail non établi : préparez-le dans l\'appli (ou ajoutez le scan du bail papier signé dans le coffre-fort, catégorie « Bail signé »).'});
  if(cautions.length && !STATE.docs.some(d=>d.bailId===bail.id && d.type==='acte_caution')) out.push({k:'caution', c:'Acte de cautionnement', fix:'caution', t:'Acte de cautionnement à préparer et à faire signer : sans lui, la caution n\'est pas engagée.'});
  return out;
}
function ouvrirPrerequis(fix, bail){
  if(fix==='bien') return openBienForm(bail.bienId);
  if(fix==='caution') return openDoc('acte_caution', bail.id);
  if(fix==='contrat') return openDoc('contrat_bail', bail.id);
  if(fix==='visale') return openVisale(bail.id);
  return editBail(bail.id);
}

/* =====================================================================================
   CYCLE DE VIE AUTOMATIQUE — appelé au démarrage et chaque jour
   - préavis échu → « Parti — à solder » (le bien redevient libre pour un nouveau bail)
   - bail étudiant / mobilité arrivé à son terme → idem
   - dépôt restitué et compte soldé → « Terminé » : archivé, consultable, rien n'est effacé
   ===================================================================================== */
/* ---- Révision automatique : la lettre est préparée seule à la date anniversaire (dès que l'indice
   est publié) ; le nouveau loyer s'applique quand l'envoi ou la remise de la lettre est noté. ---- */
/* Révision demandée après la date anniversaire : elle vaut à compter de la réception de la demande (article 17-1),
   donc pour la première période de loyer qui commence après (réception estimée 3 jours après l'envoi). */
function effetRevisionTardive(dateEnvoi){ return monthFirst(nextMonthKey(monthKey(addDays(dateEnvoi||todayISO(), 3)))); }
/* Droit d'accès (RGPD) : tout ce que l'appli détient sur le ou les locataires d'un bail, en un fichier */
function donneesLocataire(bailId){ const b=byId('baux',bailId); if(!b) return null; const bien=byId('biens',b.bienId)||{};
  return {exportLe:todayISO(), logement:adresseBien(bien), bail:{type:b.type, debut:b.dateDebut, fin:(b.fin||{}).date||null, loyerHC:b.loyerHC, charges:b.charges, depot:b.depot},
    locataires:b.locataires||[], colocatairesSortis:b.locatairesSortis||[], garants:b.garants||[], adresseNouvelle:(b.fin||{}).adresseNouvelle||null,
    paiements:paiementsBail(b.id).map(p=>({date:p.date, montant:p.montant, mode:p.mode||'', origine:p.origine||'locataire', payePar:p.payePar||''})),
    documents:(STATE.docs||[]).filter(d=>d.bailId===b.id).map(d=>({type:(DOCS[d.type]||{l:d.type}).l, cree:d.createdAt, ref:d.ref, envois:(d.envois||[]).map(e=>jourLocal(e.date)+' '+e.canal)}))}; }
function exporterDonneesLocataire(bailId){ const d=donneesLocataire(bailId); if(!d) return; const b=byId('baux',bailId);
  const bl=new Blob([JSON.stringify(d,null,2)], {type:'application/json'}); downloadBlob(bl, 'donnees-locataire-'+String(((b.locataires||[])[0]||{}).nom||'bail').toLowerCase().replace(/[^a-z0-9]+/g,'-')+'.json'); toast('Fichier des données du locataire téléchargé.'); }
async function effacerCoordonnees(bailId){ const b=byId('baux',bailId); if(!b) return;
  if(!(await confirmBox('Effacer les coordonnées ?', `<p>Les e-mails, téléphones, dates de naissance et adresses de ${esc(nomsLocataires(b))} et de ses garants seront effacés de cet appareil. Les noms et les montants restent (comptabilité).</p><p>Vos anciennes copies de sauvegarde ne sont pas modifiées.</p>`, 'Effacer', true))) return;
  const net=p=>{ ['email','tel','telephone','naissance','dateNaissance','lieuNaissance','adresse','cp','ville','adressePrecedente'].forEach(k=>{ if(p && k in p) delete p[k]; }); };
  (b.locataires||[]).forEach(net); (b.locatairesSortis||[]).forEach(net); (b.garants||[]).forEach(net); if(b.fin) delete b.fin.adresseNouvelle;
  b.donneesEffacees=todayISO(); upsert('baux', b); toast('Coordonnées effacées.'); if(typeof refresh==='function') refresh(); }
function appliquerRevision(bail, d, effet){
  if(d.applique) return;
  bail.historiqueLoyer=bail.historiqueLoyer||[];
  const ch=num(d.forfaitNouveau)>0?num(d.forfaitNouveau):loyerA(bail,effet).charges;
  bail.historiqueLoyer.push({du:effet, loyerHC:num(d.nouveau), charges:ch, motif:'Révision '+(d.nomIndice||'IRL'), irlTrim:d.prochainTrim});
  d.applique=effet; d.enAttente=false; upsert('baux', bail);
}
function revisionEnAttente(bailId){ return STATE.docs.find(d=>d.bailId===bailId && d.type==='revision_irl' && (d.data||{}).enAttente && !(d.data||{}).applique) || null; }
function preparerRevisionsAuto(){
  let n=0;
  bauxEnCours().forEach(b=>{
    if(b.revisionAuto===false) return;
    const rv=revisionInfo(b); if(!rv.possible || !rv.publie || rv.dejaFaite || !(rv.nouveau>rv.actuel) || b.revisionIgnoree===rv.prochainTrim) return;
    if(!rv.enRetard && diffDays(todayISO(), rv.anniversaire)>30) return;
    if(STATE.docs.some(d=>d.bailId===b.id && d.type==='revision_irl' && d.createdAt>=rv.dernierAnniv)) return;
    const x=ctxBail(b.id); const data={nouveau:rv.nouveau, effet: rv.enRetard?effetRevisionTardive(todayISO()):rv.anniversaire, forfaitNouveau:rv.forfaitNouveau||'', quand:'envoi', envoi:'lrar', auto:true};
    DOCS.revision_irl.prepare(x,data); data.dateLettre=todayISO();
    const doc={id:uid('doc'), type:'revision_irl', bailId:b.id, bienId:b.bienId, ref:('REV-'+Date.now().toString(36)+n).toUpperCase(), createdAt:todayISO(), data, envois:[]};
    x._ref=doc.ref; doc.html=DOCS.revision_irl.gen(x,data); data.enAttente=true; upsert('docs', doc); n++;
  });
  return n;
}
function cycleDeVie(){
  const t=todayISO(); let changed=false;
  try{ if(preparerRevisionsAuto()) changed=true; }catch(e){ console.error(e); }
  STATE.baux.forEach(b=>{
    if(['actif','preavis'].includes(b.statut)){
      const fin=finEffective(b);
      if(fin && fin<t){
        b.fin=Object.assign({date:fin, motif: b.statut==='preavis' ? (b.fin&&b.fin.motif)||'Congé' : 'Terme du bail'}, b.fin||{});
        /* le départ n'est jamais présumé (audit A2) : sans remise des clés notée, on demande au bailleur */
        if(b.fin.remiseCles || (b.maintien && b.maintien.quitteLe)){
          b.statut='sortie'; b.updatedAt=new Date().toISOString(); changed=true;
          resetParcoursRelocation(b); // relocation : les étapes liées au locataire précédent sont à refaire
        } else if(!b.maintien && !b.fin.aConfirmer){ b.fin.aConfirmer=true; b.updatedAt=new Date().toISOString(); changed=true; }
      }
    }
    if(b.statut==='sortie'){
      const c=compteLocatif(b);
      if(b.fin && b.fin.depotRestitueLe && Math.abs(c.solde)<0.01){ b.statut='termine'; b.fin.clotureLe=t; b.updatedAt=new Date().toISOString(); changed=true; }
    }
  });
  if(changed) save();
}
function cloturerBail(bail){
  bail.statut='termine'; bail.fin=bail.fin||{}; bail.fin.clotureLe=todayISO(); upsert('baux', bail);
}

/* =====================================================================================
   ALERTES « À FAIRE » (accueil) — chaque alerte porte une action en un geste.
   niveau : 1 urgent, 2 à faire bientôt, 3 information
   ===================================================================================== */
let ALERT_FN = {};
function alerte(list, niv, bien, bail, titre, texte, actions){ list.push({niv, bienId:bien?bien.id:null, bailId:bail?bail.id:null, titre, texte, actions:actions||[]}); }
function computeAlerts(){
  const L=[]; const t=todayISO(); ALERT_FN={};
  // sauvegarde
  const lb=STATE.settings.lastBackup;
  if(STATE.baux.length && (!lb || diffDays(jourLocal(lb), t)>30))
    alerte(L, lb?2:1, null, null, lb?'Faites une copie de sécurité':'Aucune copie de sécurité', lb?'Dernière copie le '+fdate(jourLocal(lb))+'. Une copie par mois protège vos données (perte du téléphone, changement d\'appareil).':'Vos données ne sont que sur cet appareil. Faites une copie et rangez-la dans votre Drive, iCloud ou vos e-mails.', [{l:'Faire la copie', fn:()=>openSauvegarde()}]);
  // avis d'échéance du mois à envoyer par e-mail (du 18 au 5 suivant)
  if(typeof bauxMensuelsAEnvoyer==='function'){ const j=+t.slice(8,10); const mkE = j>=18 ? nextMonthKey(monthKey(t)) : (j<=5 ? monthKey(t) : null);
    const ls = mkE && !(STATE.settings.mensuelVu||{})[mkE] ? bauxMensuelsAEnvoyer(mkE) : [];
    if(ls.length) alerte(L, 3, null, null, 'Avis d\'échéance '+deMois(mkE)+' à envoyer par e-mail', plural(ls.length,'locataire')+' : '+ls.map(s=>nomsLocataires(s.bail)).join(', ')+'. L\'appli prépare chaque e-mail avec la bonne lettre, l\'avis et la quittance en PDF ; vous relisez avant l\'envoi.',
      [{l:'Préparer les e-mails', fn:()=>openEnvoiMensuel(mkE)}, {l:'Pas ce mois-ci', fn:()=>{ STATE.settings.mensuelVu=Object.assign({}, STATE.settings.mensuelVu||{}, {[mkE]:true}); save(); refresh(); }}]); }
  // nouveautés réglementaires non lues
  const vu=STATE.settings.regVu||STATE.settings.createdAt||'2000-01-01';
  REG.journal.filter(j=>j.date>vu).slice(0,3).forEach(j=>{
    const concernes=bauxEnCours().filter(b=>j.types.includes('tous')||j.types.includes(b.type));
    alerte(L, 3, null, null, 'Nouveauté : '+j.titre, j.texte+(concernes.length?` — Concerne ${plural(concernes.length,'bail','baux')} en cours.`:''), [{l:'J\'ai compris', fn:()=>{ STATE.settings.regVu=REG.journal[0].date; save(); refresh(); }}, {l:'Source', fn:()=>window.open(j.src,'_blank','noopener')}]);
  });
  biensActifs().forEach(bien=>{
    const bail=bailCourant(bien.id);
    const cl=dpeClasse(bien);
    if(!bail){ alerte(L,3,bien,null,'Bien libre : '+nomBien(bien), 'Aucun bail en cours. Vous pouvez préparer la prochaine location.'+(bien.zoneTendue?' Zone tendue : un logement vide depuis plus d\'un an au 1er janvier peut être soumis à la taxe sur les logements vacants (article 232 du code général des impôts), sauf vacance indépendante de votre volonté.':''), [{l:'Louer ce bien', fn:()=>startAssistantBail(bien.id)}]); }
    // décence
    if(cl && classeInterdite(cl, t, bien)==='err') alerte(L,1,bien,bail,'Logement non décent ('+cl+') : '+nomBien(bien),'Ce logement ne peut plus faire l\'objet d\'un nouveau bail ni d\'un renouvellement. Le bail en cours continue, mais le locataire peut exiger des travaux.', [{l:'Voir le bien', fn:()=>go('bien',{id:bien.id, tab:'infos'})}]);
    else if(cl==='F') alerte(L,3,bien,bail,'DPE F : interdiction au 1er janvier 2028',nomBien(bien)+' — prévoyez les travaux (aides MaPrimeRénov\'). Loyer gelé en attendant.', []);
    // diagnostics expirés
    const dg=bien.diagnostics||{};
    (REG.diagnostics||[]).forEach(dd=>{ if(!dd.ans || !dg[dd.k] || dd.k==='erp') return; const fin=addMonths(dg[dd.k], Math.round(dd.ans*12)); if(fin<addDays(t,60)) alerte(L, fin<t?2:3, bien, bail, dd.l+(fin<t?' expiré':' bientôt expiré'), nomBien(bien)+' — valable jusqu\'au '+fdate(fin)+'.', [{l:'Mettre à jour', fn:()=>go('bien',{id:bien.id, tab:'infos'})}]); });
    if(bien.regime==='copro' && !(bien.pno||{}).assureur) alerte(L,bail&&bail.statut!=='brouillon'?2:3,bien,bail,'Assurance PNO à renseigner', nomBien(bien)+' : l\'assurance propriétaire non occupant est obligatoire en copropriété.', [{l:'Compléter', fn:()=>go('bien',{id:bien.id, tab:'infos'})}]);
    // charges : décompte annuel attendu, puis régularisation de chaque bail (y compris anciens locataires)
    const avecProv=STATE.baux.filter(b=>b.bienId===bien.id && b.statut!=='brouillon' && b.chargesType==='provision' && b.dateDebut);
    if(avecProv.length){
      const dcs=decomptesDuBien(bien.id); const lastAu=dcs.length?dcs[0].au:null;
      const attendu = lastAu ? addMonths(lastAu,12) : avecProv.map(b=>b.dateDebut).sort()[0].slice(0,4)+'-12-31';
      // tous les exercices en retard d'un coup (le plus ancien d'abord), avec la prescription de 3 ans
      const retard=[]; for(let e=attendu, g=0; addMonths(e,3)<=t && g<10; e=addMonths(e,12), g++) retard.push(e);
      if(retard.length>1) alerte(L, addMonths(retard[0], 12*R('prescriptionLoyers')-6)<=t?1:2, bien, null, plural(retard.length,'exercice')+' de charges à régulariser : '+nomBien(bien), `Exercices se terminant le ${retard.map(fdateCourt).join(', ')}. Commencez par le plus ancien : la récupération des charges se prescrit par ${R('prescriptionLoyers')} ans.`, [{l:'Saisir le décompte', fn:()=>openDecompte(bien.id)}]);
      else if(addMonths(attendu,3)<=t) alerte(L,2,bien,null,'Décompte des charges à saisir : '+nomBien(bien), `Saisissez les charges réelles de l'exercice ${lastAu?'qui suit le '+fdate(lastAu):'se terminant le '+fdate(attendu)} (décompte annuel du syndic, factures d'eau, TEOM…) : c'est la base de la régularisation des provisions.`, [{l:'Saisir le décompte', fn:()=>openDecompte(bien.id)}]);
      dcs.filter(dc=>diffDays(dc.au,t)<365*3).forEach(dc=>bauxDuDecompte(dc).forEach(b=>{
        if(regulFaite(b.id, dc.id)) return; const rc=regulCalc(b,dc);
        alerte(L, rc.tardive?1:2, bien, b, 'Régularisation des charges à envoyer : '+nomsLocataires(b), `Période du ${fdateCourt(dc.du)} au ${fdateCourt(dc.au)} : ${rc.solde>=0?'complément dû par le locataire : '+eur(rc.solde):'trop-perçu à lui rembourser : '+eur(-rc.solde)}${['sortie','termine'].includes(b.statut)?' — ancien locataire, envoi à sa nouvelle adresse':''}${rc.tardive?' — régularisation tardive : le locataire peut demander à payer en 12 mensualités':''}.`, [{l:'Faire la régularisation', fn:()=>openDoc('regularisation_charges', b.id, {decompteId:dc.id})}]);
      }));
    }
    if(!bail) return;
    const nom=nomsLocataires(bail);
    if(bail.statut==='brouillon'){
      /* ce qui manque avant la signature : une ligne par point, avec le bon bouton (urgent si la date d'entrée approche) */
      const pre=prerequisSignature(bail, bien); const proche=bail.dateDebut && diffDays(t, bail.dateDebut)<=30;
      pre.forEach(p=>alerte(L, proche?1:2, bien, bail, 'Avant la signature ('+nomBien(bien)+') : '+p.c, p.t, [{l:p.fix==='caution'?'Préparer l\'acte':'Compléter', fn:()=>ouvrirPrerequis(p.fix, bail)}]));
      alerte(L,2,bien,bail,'Bail à finaliser : '+nom, pre.length?'Le bail est préparé ; réglez les points ci-dessus, puis indiquez « Le bail est signé ».':'Le bail est préparé mais pas encore marqué comme signé.', [{l:'Ouvrir', fn:()=>go('bien',{id:bien.id})}]);
    }
    if(['actif','preavis'].includes(bail.statut)){
      // B2 : état des lieux d'entrée absent
      if(edlEntreeManquant(bail)) alerte(L,1,bien,bail,'État des lieux d\'entrée manquant : '+nom, `Le locataire est entré le ${fdate(bail.dateDebut)} et aucun état des lieux d'entrée n'est enregistré. Sans lui, le locataire est présumé avoir reçu le logement en bon état, mais vous ne pourrez rien prouver à la sortie : aucune retenue sur le dépôt de garantie ne sera défendable (article 1731 du code civil). Faites-le tout de suite, ensemble et avec photos. Le locataire peut demander à le compléter dans les 10 jours (le premier mois de chauffe pour le chauffage).`, [{l:'Faire l\'état des lieux', fn:()=>openEDL(bail.id,'entree')}, {l:'Il est fait sur papier', fn:()=>{ bail.edlHors=t; upsert('baux', bail); toast('Noté. Scannez-le dans le coffre-fort du logement (catégorie « États des lieux signés »).', 6000); go('bien',{id:bien.id, tab:'docs'}); }}]);
      // B3 : contrat de bail absent du dossier
      const scanBail={l:bail.signeHors?'Ajouter le scan du bail signé':'Bail papier : ajouter le scan', fn:()=>{ bail.contratHors=t; upsert('baux', bail); go('bien',{id:bien.id, tab:'docs'}); }};
      if(contratManquant(bail)) alerte(L,2,bien,bail,(bail.signeHors?'Scan du bail signé à ranger : ':'Contrat de bail absent du dossier : ')+nom, bail.signeHors?'Le bail a été signé hors de l\'appli : photographiez ou scannez l\'exemplaire signé (toutes les pages et les annexes) et rangez-le dans le coffre-fort, catégorie « Bail signé ». En cas de litige, c\'est la pièce que le juge demandera.':'Le bail est noté comme signé, mais le contrat n\'a pas été établi dans l\'appli et aucun scan n\'est rangé dans le coffre-fort. En cas de litige, le juge demandera l\'exemplaire signé.', bail.signeHors?[scanBail]:[{l:'Établir le contrat', fn:()=>openDoc('contrat_bail', bail.id)}, scanBail]);
      if(cautionManquante(bail)) alerte(L,2,bien,bail,'Acte de cautionnement absent du dossier : '+nom, 'Une caution est prévue, mais son acte de cautionnement n\'est ni établi dans l\'appli ni rangé dans le coffre-fort. Sans acte écrit et signé, la caution n\'est pas engagée : vous ne pourrez rien lui réclamer. Remettez-lui aussi un exemplaire du bail (article 22-1 de la loi du 6 juillet 1989).', [...(bail.signeHors?[]:[{l:'Préparer l\'acte', fn:()=>openDoc('acte_caution', bail.id)}]), {l:'Acte signé : ajouter le scan', fn:()=>{ bail.cautionHors=t; upsert('baux', bail); go('bien',{id:bien.id, tab:'docs'}); }}]);
      if(visaleAVerifier(bail)) alerte(L,2,bien,bail,'Visale : contrat de cautionnement signé ? '+nom, 'La garantie Visale ne joue que si vous avez signé en ligne le contrat de cautionnement Visale avant le bail, avec le visa du locataire. Vérifiez dans votre espace bailleur sur visale.fr et notez-le ici.', [{l:'Noter le contrat Visale', fn:()=>openVisale(bail.id)}, {l:'Espace Visale', fn:()=>window.open('https://www.visale.fr/','_blank','noopener')}]);
      // B1 : dépôt de garantie
      const pDep=paiementAvecDepot(bail);
      if(pDep) alerte(L,1,bien,bail,'Ce paiement contient-il le dépôt de garantie ? '+nom, `Paiement de ${eur(pDep.montant)} reçu le ${fdate(pDep.date)}, au début du bail. S'il comprend le dépôt de garantie (${eur(bail.depot)}), l'appli le compte pour l'instant comme du loyer : des mois non payés paraissent réglés, et une quittance pourrait être établie à tort. Le dépôt n'est pas un loyer : il se rend à la sortie.`, [{l:'Oui, mettre le dépôt à part', fn:()=>{ noterDepot(bail, {montant:bail.depot, date:pDep.date, mode:pDep.mode, paiementId:pDep.id}); toast('Dépôt de garantie noté à part ; le paiement est corrigé.', 5000); refresh(); }}, {l:'Non', fn:()=>{ bail.depotQuestion=t; upsert('baux', bail); refresh(); }}]);
      else if(num(bail.depot)>0 && !depotRecu(bail) && !bail.depotQuestion && !bailSuiviSansEntree(bail) && bail.dateDebut && bail.dateDebut<=t) alerte(L,2,bien,bail,'Dépôt de garantie reçu ? '+nom, `Le bail prévoit un dépôt de garantie de ${eur(bail.depot)}. Notez-le à part quand vous le recevez : il n'est pas un loyer, ne donne pas lieu à quittance et se rend à la sortie.`, [{l:'Noter le dépôt', fn:()=>openDepot(bail.id)}, {l:'Pas de dépôt versé', fn:()=>{ bail.depotQuestion=t; upsert('baux', bail); refresh(); }}]);
      // impayés
      const imp=moisImpayes(bail); const c=compteLocatif(bail); const dette=c.soldeLocataire;
      // tiers payant : aide de la CAF/MSA non reçue depuis plus de 2 mois → à réclamer à la CAF, pas au locataire
      if(bail.aplTiersPayant && c.cafRetardMois>2) alerte(L,2,bien,bail,'Aide au logement non reçue : '+nom, `Aucun versement de la CAF/MSA enregistré depuis ${c.cafRetardMois} mois (${eur(num(bail.aplMontant))} par mois). Vérifiez votre espace partenaire ou appelez la CAF ; si l'aide a été suspendue, le locataire doit désormais payer la totalité.`, [{l:'Aide reçue', fn:()=>openPaiement(bail.id, null, {origine:'caf', montant:num(bail.aplMontant)})}]);
      if(imp.length && dette>0.01){
        const plusVieux=imp[0]; const jours=diffDays(plusVieux.due, t);
        if(jours>=3){
          const niv = jours>30 ? 1 : (jours>10 ? 1 : 2);
          const relances=STATE.docs.filter(d=>d.bailId===bail.id && ['relance','mise_en_demeure'].includes(d.type) && d.createdAt>=plusVieux.due);
          const prochaine = relances.some(d=>d.type==='mise_en_demeure') ? 'commissaire' : relances.length>=2 ? 'mise_en_demeure' : 'relance';
          const acts=[{l:'Encaisser', fn:()=>openPaiement(bail.id)}];
          if(prochaine==='relance') acts.push({l:relances.length?'2e relance':'Relance amiable', fn:()=>openDoc('relance', bail.id, {niveau:relances.length?2:1})});
          if(prochaine==='mise_en_demeure') acts.push({l:'Mise en demeure', fn:()=>openDoc('mise_en_demeure', bail.id)});
          if(prochaine==='commissaire') acts.push({l:'Que faire ensuite ?', fn:()=>openGuide('impayes')});
          alerte(L, niv, bien, bail, 'Loyer impayé : '+nom, `${eur(dette)} dus par le locataire${c.cafAttendue>0.01?' (hors '+eur(c.cafAttendue)+' d\'aide CAF/MSA attendue)':''} — échéance la plus ancienne : ${monthLabel(plusVieux.key)} (${jours} jours de retard)${relances.length?' — '+plural(relances.length,'relance')+' envoyée(s)':''}.${(bail.locatairesSortis||[]).filter(s=>s.solidariteJusquau>=plusVieux.due).map(s=>' '+nomPersonne(s)+', colocataire sorti(e), reste solidaire jusqu\'au '+fdate(s.solidariteJusquau)+' : vous pouvez aussi lui réclamer ces sommes.').join('')}`, acts);
          // prescription (article 7-1) : dette ancienne déjà prescrite, ou qui va l'être dans les 3 mois
          if(c.prescrit>0.01) alerte(L,2,bien,bail,'Dette en partie prescrite : '+nom, `${eur(c.prescrit)} correspondent à des échéances de plus de ${R('prescriptionLoyers')} ans : si le locataire ou la caution invoque la prescription, le juge les écartera. Les courriers ne les réclament plus par défaut.`, [{l:'Que faire ?', fn:()=>openGuide('impayes')}]);
          const bientot=c.lignes.filter(l=>l.due>=c.limitePrescription && l.due<addMonths(c.limitePrescription,3) && l.reste>0.005 && l.due<=t);
          if(bientot.length) alerte(L,1,bien,bail,'Dette bientôt prescrite : '+nom, `${monthLabel(bientot[0].key)} sera prescrit le ${fdate(addMonths(bientot[0].due, 12*R('prescriptionLoyers')))}. Seule une action en justice (ou une reconnaissance de dette écrite du locataire, comme un plan d'apurement signé) interrompt la prescription.`, [{l:'Plan d\'apurement', fn:()=>openDoc('echeancier', bail.id)},{l:'Que faire ?', fn:()=>openGuide('impayes')}]);
          // impayé « constitué » au sens de la CAF : dette nette de l'aide ≥ 2 mois de loyer et charges nets de l'aide (règle cafSignalement)
          const seuilCaf=r2(2*mensuelNetAide(bail));
          if(bail.aplTiersPayant && seuilCaf>0 && dette>=seuilCaf-0.005 && !STATE.docs.some(d=>d.bailId===bail.id && d.type==='signalement_caf' && d.createdAt>=plusVieux.due))
            alerte(L,1,bien,bail,'Signalement CAF obligatoire : '+nom, `Impayé constitué : ${eur(dette)} dus, soit au moins 2 mois de loyer et charges nets de l'aide (${eur(seuilCaf)}). Signalez-le à la CAF/MSA dans les ${R('cafSignalement')} mois, sinon elle peut vous réclamer les aides versées.`, [{l:'Courrier CAF', fn:()=>openDoc('signalement_caf', bail.id)}]);
          // garanties Visale / assurance loyers impayés : la déclaration dans le délai du contrat conditionne l'indemnisation
          const visale=(bail.garants||[]).some(g=>g.type==='visale'), gli=!!bien.gli;
          if((visale||gli) && (jours>=10 || relances.length) && !(bail.sinistreDeclare && bail.sinistreDeclare>=plusVieux.due))
            alerte(L,1,bien,bail,(visale?'Déclarer l\'impayé à Visale : ':'Déclarer l\'impayé à l\'assurance loyers impayés : ')+nom, `${eur(dette)} impayés depuis le ${fdate(plusVieux.due)}. La garantie ne joue que si l'impayé est déclaré dans le délai fixé par ${visale?'le contrat de cautionnement Visale (espace bailleur sur visale.fr)':'votre contrat d\'assurance'} : faites-le sans attendre, avec le décompte des sommes dues.`,
              [...(visale?[{l:'Espace Visale', fn:()=>window.open('https://www.visale.fr/','_blank','noopener')}]:[]), {l:'C\'est déclaré', fn:()=>{ bail.sinistreDeclare=t; upsert('baux', bail); toast('Déclaration notée.'); refresh(); }}]);
          if((bail.garants||[]).some(g=>g.type==='personne') && imp.length>=1 && jours>15 && !STATE.docs.some(d=>d.bailId===bail.id && d.type==='info_caution' && d.createdAt>=plusVieux.due) && !((bail.procedure||{}).denonceLe>=plusVieux.due))
            alerte(L,2,bien,bail,'Informer la caution', 'La personne qui se porte caution doit être informée du premier incident de paiement.', [{l:'Lettre à la caution', fn:()=>openDoc('info_caution', bail.id)}]);
        }
      }
      // quittances non envoyées pour les mois soldés (3 derniers mois)
      const sans=c.lignes.filter(l=>l.kind==='loyer' && l.etat==='paye' && l.key>=prevMonthKey(prevMonthKey(monthKey(t))) && !STATE.docs.some(d=>d.bailId===bail.id && d.type==='quittance' && (d.data||{}).mois===l.key));
      if(sans.length) alerte(L,3,bien,bail,'Quittance à envoyer : '+nom, sans.map(l=>monthLabel(l.key)).join(', ')+' payé — la quittance est due si le locataire la demande (gratuite).', [{l:'Faire la quittance', fn:()=>openDoc('quittance', bail.id, {mois:sans[sans.length-1].key})}].concat(typeof emailsBail==='function' && emailsBail(bail).length && bail.accordDemat===true ? [{l:'Envoyer par e-mail', fn:()=>openApercuMensuel(bail.id, nextMonthKey(sans[sans.length-1].key))}] : []));
      // décision du juge : résiliation (expulsion) ou délais de paiement
      const resil=bailResilie(bail), dj=delaisJudiciaires(bail);
      if(resil){ const pe=prochaineEtapeExpulsion(bail); if(pe) alerte(L,pe.niv,bien,bail,'Bail résilié — '+pe.titre+' : '+nom, pe.texte, [{l:'Décision du juge', fn:()=>openJugement(bail.id)}]); }
      // fin du bail : départ à confirmer, maintien dans les lieux (audit A2)
      if(departAConfirmer(bail)) alerte(L,1,bien,bail,'Fin du bail le '+fdate(bail.fin.date)+' : le locataire est-il parti ? '+nom, `Le bail a pris fin le ${fdate(bail.fin.date)}. Notez la date de remise des clés : elle fait courir le délai de restitution du dépôt de garantie. Si le locataire est resté, il occupe le logement sans droit ni titre et doit une indemnité d'occupation : l'appli la compte, et vous ne devez pas relouer.`, [{l:'Répondre', fn:()=>openDepart(bail.id)}]);
      const mtl=maintienDansLesLieux(bail);
      if(mtl) alerte(L,1,bien,bail,'Occupant sans droit ni titre depuis le '+fdate(mtl.depuis)+' : '+nom, `Le bail a pris fin le ${fdate(bail.fin.date)} mais le locataire est resté. Il doit une indemnité d'occupation (comptée par l'appli, égale au loyer et aux charges tant que le juge ne l'a pas fixée). Mettez-le en demeure de partir, puis faites valider le congé et ordonner l'expulsion par le juge. Ne changez jamais les serrures vous-même.`, [{l:'Lettre : quitter les lieux', fn:()=>openDoc('quitter_lieux', bail.id)}, {l:'Lettre à l\'étude', fn:()=>openDoc('mandat_commissaire', bail.id, {objet:'maintien'})}, {l:'Il est parti', fn:()=>openDepart(bail.id)}]);
      // acte de caution en colocation sans colocataire désigné (audit A1)
      if(cautionsColocARefaire(bail).length) alerte(L,2,bien,bail,'Acte de caution à refaire (colocation) : '+nom, `En colocation, l'acte de cautionnement doit désigner le colocataire garanti, sous peine de nullité (article 8-1 VI de la loi du 6 juillet 1989). ${plural(cautionsColocARefaire(bail).length,'acte établi','actes établis')} avant la version 2.13.0 ne le font pas : faites signer un nouvel acte.`, [{l:'Nouvel acte', fn:()=>openDoc('acte_caution', bail.id)}]);
      // surendettement du locataire (audit A6)
      if(surendettement(bail) && !bail.surendettement.creanceDeclaree) alerte(L,2,bien,bail,'Surendettement du locataire : '+nom, surendettementTxt(bail), [{l:'Déclarer la créance', fn:()=>openDoc('creance_surendettement', bail.id)}, {l:'C\'est fait', fn:()=>{ bail.surendettement.creanceDeclaree=t; upsert('baux', bail); refresh(); }}]);
      // procédure confiée au commissaire de justice : commandement, dénonciation à la caution, échéance, audience
      const ep=!resil && etatProcedure(bail); const suivi=[{l:'Suivi de la procédure', fn:()=>openProcedure(bail.id)}];
      if(ep && !ep.commandementLe && ep.demandeLe && diffDays(ep.demandeLe, t)>=21) alerte(L,2,bien,bail,'Commandement de payer : date à noter : '+nom, `Vous avez saisi le commissaire de justice le ${fdate(ep.demandeLe)}. Dès qu'il vous transmet le commandement, notez sa date : l'appli calcule la fin du délai et le délai de dénonciation à la caution.`, suivi);
      if(ep && ep.commandementLe){
        if(ep.caution && !ep.p.denonceLe && t>=ep.denonceRappel) alerte(L,1,bien,bail, t<=ep.denonceLimite?'Dénonciation à la caution avant le '+fdate(ep.denonceLimite)+' : '+nom:'Dénonciation à la caution non notée : '+nom, t<=ep.denonceLimite?`Le commandement du ${fdate(ep.commandementLe)} doit être dénoncé à la caution dans les quinze jours ; sinon, elle n'est pas tenue des pénalités ni des intérêts de retard (article 24 de la loi du 6 juillet 1989). Vérifiez auprès de l'étude et notez la date.`:`Le délai de quinze jours a expiré le ${fdate(ep.denonceLimite)}. Sans dénonciation, la caution reste tenue de la dette, mais pas des pénalités ni des intérêts de retard échus depuis le commandement. Notez la date si elle a été faite.`, suivi);
        if(!ep.expire) alerte(L,3,bien,bail,'Commandement en cours jusqu\'au '+fdate(ep.fin)+' : '+nom, `Commandement du ${fdate(ep.commandementLe)} : le locataire a jusqu'au ${fdate(ep.fin)} inclus (${ep.delaiTxt}, reporté au premier jour ouvrable si besoin) pour régler les loyers et charges visés. Reçu depuis le commandement : ${eur(ep.payeDansDelai)}.`, suivi);
        else if(!ep.regle && !ep.p.assignationLe) alerte(L,1,bien,bail,'Délai du commandement expiré : '+nom, `Le délai a pris fin le ${fdate(ep.fin)} ; ${eur(ep.detteFin)} de loyers et charges restaient dus. Votre avocat ou le commissaire de justice peut assigner devant le juge des contentieux de la protection. ${bailleurDe(bail).type==='morale'?(ep.p.ccapexLe?'Société : CCAPEX saisie le '+fdate(ep.p.ccapexLe)+', assignation possible à partir du '+fdate(addMonths(ep.p.ccapexLe,2))+'. ':'Société : saisissez d\'abord la CCAPEX ; l\'assignation n\'est recevable que deux mois après (notez la date dans le suivi). '):''}L'assignation doit être notifiée au préfet au moins six semaines avant l'audience.`, suivi);
        if(!bail.jugement) risquesProcedure(ep).forEach(r=>alerte(L, r.niv, bien, bail, r.titre+' : '+nom, r.texte, suivi));
        if(ep.p.audienceLe && !ep.p.prefetLe && t<=ep.p.audienceLe) alerte(L, t>=addDays(ep.prefetLimite,-14)?1:3, bien, bail, 'Notification au préfet avant le '+fdate(ep.prefetLimite)+' : '+nom, `Audience le ${fdate(ep.p.audienceLe)} : l'assignation doit être notifiée au préfet au moins six semaines avant, comptées à partir de la veille de l'audience et sans report un samedi, un dimanche ou un jour férié, soit au plus tard le ${fdate(ep.prefetLimite)}, sinon la demande est irrecevable. Vérifiez auprès de l'étude ou de l'avocat et notez la date.`, suivi);
      }
      if(dj && !dj.respecte) alerte(L,1,bien,bail,'Délais du juge non respectés : '+nom, `Selon l'échéancier fixé par le juge, il devrait rester ${eur(dj.attendu)} à payer ; il reste ${eur(dj.reel)}. Si le jugement le prévoit, la clause résolutoire reprend effet : faites constater le manquement par votre commissaire de justice ou votre avocat.`, [{l:'Décision du juge', fn:()=>openJugement(bail.id)}]);
      // révision IRL
      const rv=revisionInfo(bail); const revDoc=revisionEnAttente(bail.id);
      if(resil){} else if(revDoc) alerte(L,2,bien,bail,'Lettre de révision du loyer prête : '+nom, `Nouveau loyer ${eur(revDoc.data.nouveau)} au lieu de ${eur(revDoc.data.actuel)} (${revDoc.data.nomIndice||'IRL'} ${trimestreLabel(revDoc.data.prochainTrim)}). Envoyez-la : le loyer sera mis à jour automatiquement dès que vous aurez noté l'envoi.${revDoc.data.enRetard?' Sans rattrapage du passé : ne tardez pas.':''}`, [{l:'Envoyer la lettre', fn:()=>openEnvoi(revDoc.id)},{l:'Ne pas réviser cette année', fn:async()=>{ if(await confirmBox('Renoncer à la révision ?','La lettre préparée sera supprimée. Vous pourrez toujours réviser plus tard dans l\'année (sans rattrapage).','Renoncer')){ bail.revisionIgnoree=revDoc.data.prochainTrim; upsert('baux', bail); softDelete('docs', revDoc.id, 'Lettre de révision'); refresh(); } }}]);
      else if(rv.possible && !rv.dejaFaite && !(bail.statut==='preavis' && bail.fin && bail.fin.date && diffDays(t, bail.fin.date)<=60)){ /* locataire sur le départ : révision sans intérêt */
        const dans=diffDays(t, rv.anniversaire);
        if(rv.enRetard && rv.publie) alerte(L,2,bien,bail,'Révision du loyer possible : '+nom, `Date anniversaire passée (${fdate(rv.dernierAnniv)}). Nouveau loyer possible : ${eur(rv.nouveau)} au lieu de ${eur(rv.actuel)}. Sans rétroactivité : la hausse s'applique à partir de votre demande, et le droit est perdu le ${fdate(rv.limite)}.`, [{l:'Réviser', fn:()=>openDoc('revision_irl', bail.id)}]);
        else if(!rv.enRetard && dans<=30 && rv.publie) alerte(L,3,bien,bail,'Révision annuelle le '+fdate(rv.anniversaire), `${nom} : nouveau loyer possible ${eur(rv.nouveau)} (IRL ${trimestreLabel(rv.prochainTrim)}).`, [{l:'Préparer la lettre', fn:()=>openDoc('revision_irl', bail.id)}]);
      }
      // assurance du locataire
      const jEntree=bail.dateDebut&&bail.dateDebut<=t ? diffDays(bail.dateDebut, t) : -1;
      if(!resil && (!bail.assuranceEcheance || bail.assuranceEcheance<t)) alerte(L, bail.assuranceEcheance?2:(jEntree>30?1:jEntree>=0?2:3), bien, bail, 'Attestation d\'assurance à demander : '+nom, (bail.assuranceEcheance?'L\'attestation enregistrée a expiré le '+fdate(bail.assuranceEcheance)+'.':'Aucune attestation enregistrée. Le locataire doit la fournir à la remise des clés, puis chaque année.')+(jEntree>30||bail.assuranceEcheance?' Sans attestation un mois après une mise en demeure, deux suites possibles : faire jouer la clause résolutoire du bail, ou souscrire une assurance pour son compte et en récupérer le coût sur le loyer (article 7 g de la loi du 6 juillet 1989).':' Un premier sinistre (dégât des eaux) sans assurance du locataire resterait à votre charge.'), [{l:'Demander', fn:()=>openDoc('demande_assurance', bail.id)}, {l:'J\'ai l\'attestation', fn:()=>openAssurance(bail.id)}]);
      // congé bailleur : fenêtre
      const cg=dateLimiteCongeBailleur(bail); const cge=congeBailleurEnCours(bail);
      if(!resil && cge && bail.statut==='actif'){ const hors=t>cge.limite; alerte(L,hors?1:2,bien,bail, hors?'Congé : réception non notée, délai dépassé':'Congé envoyé : notez sa date de réception', hors?`Le congé préparé le ${fdate(cge.creeLe)} devait être reçu au plus tard le ${fdate(cge.limite)}. S'il l'a été, notez la date de réception ; sinon il est tardif et le bail sera reconduit.`:`${nom} : le délai de préavis court à partir de la réception (avis de réception signé, signification ou remise en main propre). Le bail passera en préavis une fois la date notée.`, cge.docId?[{l:'Noter la réception', fn:()=>openEnvoi(cge.docId)}]:[]); }
      if(congeAncien(bail)){ const dc=STATE.docs.filter(d=>d.bailId===bail.id && d.type==='conge_bailleur').sort((a,b)=>(a.createdAt||'').localeCompare(b.createdAt||'')).pop();
        alerte(L,2,bien,bail,'Congé à vérifier : date de réception', `${nom} : ce congé a été enregistré avant la version 2.10.0, qui mettait le bail en préavis sans vérifier sa réception. Notez la date à laquelle le locataire l'a reçu : s'il l'a reçu trop tard, le bail redevient en cours.`, (dc?[{l:'Noter la réception', fn:()=>openEnvoi(dc.id)}]:[]).concat([{l:'Déjà vérifié', fn:()=>{ bail.fin.receptionVerifiee=true; upsert('baux', bail); refresh(); }}])); }
      if(bail.congeBailleur && bail.congeBailleur.horsDelai && !bail.congeBailleur.vu && bail.statut==='actif') alerte(L,2,bien,bail,'Congé reçu hors délai : '+nom, `Reçu le ${fdate(bail.congeBailleur.recuLe)}, après le ${fdate(bail.congeBailleur.limite)} : le bail est reconduit. Un nouveau congé sera possible pour l'échéance suivante.`, [{l:'Compris', fn:()=>{ bail.congeBailleur.vu=true; upsert('baux', bail); refresh(); }}]);
      if(!resil && cg && bail.statut==='actif' && !cge){ const j=diffDays(t, cg.limite); if(j>=0 && j<=90) alerte(L,3,bien,bail,'Échéance du bail le '+fdate(cg.echeance), `Si vous souhaitez vendre, reprendre le logement ou ne pas renouveler pour motif sérieux, le congé doit être REÇU par le locataire avant le ${fdate(cg.limite)} (${cg.mois} mois). Sinon le bail se renouvelle automatiquement.`, [{l:'Donner congé', fn:()=>openDoc('conge_bailleur', bail.id)}]); }
      if(!reconductible(bail)){ const fin=echeanceBail(bail); const j=diffDays(t, fin); if(j>=0 && j<=45) alerte(L,2,bien,bail,'Fin du bail le '+fdate(fin), `${TYPES_BAIL[bail.type].l} : il prend fin automatiquement. Organisez l'état des lieux de sortie.`, [{l:'État des lieux de sortie', fn:()=>openEDL(bail.id,'sortie')}]); }
      if(bail.statut==='preavis' && bail.fin && bail.fin.date){ const j=diffDays(t, bail.fin.date); if(j>=0 && j<=30) alerte(L,2,bien,bail,'Départ du locataire le '+fdate(bail.fin.date), nom+' : fixez le rendez-vous d\'état des lieux de sortie et demandez sa nouvelle adresse.', [{l:'État des lieux de sortie', fn:()=>openEDL(bail.id,'sortie')}]); }
    }
    if(bail.statut==='sortie'){
      const ri=restitutionInfo(bail);
      const hasEDL=STATE.docs.some(d=>d.bailId===bail.id && d.type==='etat_lieux_sortie');
      if(!hasEDL) alerte(L,1,bien,bail,'État des lieux de sortie à faire : '+nom,'Le locataire est parti (ou doit partir). L\'état des lieux de sortie est indispensable pour retenir quoi que ce soit sur le dépôt.', [{l:'Faire l\'état des lieux', fn:()=>openEDL(bail.id,'sortie')}]);
      if(ri && !bail.fin.depotRestitueLe){ const j=diffDays(t, ri.limite);
        alerte(L, j<10?1:2, bien, bail, 'Restituer le dépôt de garantie avant le '+fdate(ri.limite), `${nom} : ${eur(bail.depot)} versés. ${ri.retard?`En retard : pénalité de ${eur(ri.penalite)} déjà due (10 % du loyer par mois commencé).`:'Au-delà, pénalité de 10 % du loyer par mois de retard commencé.'}`, [{l:'Décompte de restitution', fn:()=>openDoc('restitution_depot', bail.id)}]); }
      if(bail.fin && bail.fin.depotRestitueLe){ const c=compteLocatif(bail); if(Math.abs(c.solde)>=0.01) alerte(L,2,bien,bail,'Compte à solder : '+nom, c.solde>0?`Reste dû par l'ancien locataire : ${eur(c.solde)}.`:`Vous devez encore ${eur(-c.solde)} à l'ancien locataire.`, [{l:'Voir le compte', fn:()=>go('bien',{id:bien.id, tab:'loyers'})}, {l:'Clôturer quand même', fn:async()=>{ if(await confirmBox('Clôturer le bail ?','Le bail sera archivé avec son compte non soldé. Toutes les données restent consultables dans l\'historique du bien.','Clôturer')){ cloturerBail(bail); refresh(); } }}]); }
    }
  });
  // échéances fiscales et déclaratives
  const mo=t.slice(5,7), y=t.slice(0,4);
  if(STATE.baux.length){
    if(['04','05'].includes(mo)) alerte(L,2,null,null,'Déclaration des revenus '+(num(y)-1)+' (avril-juin)', 'Les totaux de vos loyers et charges de l\'année sont prêts dans « Bilan ». Location vide : 2044 ou micro-foncier ; meublé : 2042-C-PRO.', [{l:'Ouvrir le bilan', fn:()=>go('bilan',{annee:String(num(y)-1)})}]);
    if(['05','06'].includes(mo)) alerte(L,3,null,null,'Déclaration d\'occupation des logements (avant le 1er juillet)', 'Sur impots.gouv.fr › « Gérer mes biens immobiliers » : à faire si l\'occupant d\'un de vos logements a changé depuis le 1er janvier précédent.'+(t>='2027-01-01'?' Depuis 2027, la loi n° 2026-1072 impose aussi d\'y déclarer le loyer hors charges de chaque logement loué (et le complément de loyer en zone d\'encadrement), sous peine d\'une amende de 150 €.':''), [{l:'impots.gouv.fr', fn:()=>window.open('https://www.impots.gouv.fr/particulier/gerer-mes-biens-immobiliers','_blank','noopener')}]);
    if(['09','10'].includes(mo)) alerte(L,3,null,null,'Taxe foncière (mi-octobre)', 'Pensez à l\'enregistrer dans les dépenses du bien : la part « ordures ménagères » (TEOM) se récupère sur le locataire.', [{l:'Ajouter une dépense', fn:()=>openDepense()}]);
    if(['11','12'].includes(mo) && t.slice(8)<='15' || mo==='11') { if(STATE.baux.some(b=>estMeuble(b) && ['actif','preavis'].includes(b.statut) && b.dateDebut && b.dateDebut<t.slice(0,4)+'-01-01')) alerte(L,3,null,null,'CFE des locations meublées (15 décembre)', 'La cotisation foncière des entreprises concerne les loueurs en meublé (exonération possible sous '+eur0(R('cfeExoneration'))+' de recettes). Elle n\'est pas due l\'année du début de la location.', []); }
  }
  // données personnelles d'un ancien locataire : à effacer une fois passés les délais de prescription (promesse du contrat)
  STATE.baux.filter(b=>b.statut==='termine' && !b.donneesEffacees).forEach(b=>{ const fin=(b.fin&&(b.fin.remiseCles||b.fin.date||b.fin.clotureLe))||''; if(!fin) return;
    const lim=addMonths(fin, 12*R('prescriptionLoyers')); if(lim>t) return; const bien=byId('biens', b.bienId);
    alerte(L,3,bien,b,'Données de l\'ancien locataire à effacer : '+nomsLocataires(b), `Bail terminé le ${fdate(fin)}. Les délais de prescription sont passés : effacez ses coordonnées (e-mail, téléphone, adresses), comme le prévoit le contrat. Son nom et les montants restent dans vos comptes (pièces comptables : 6 ans).`, [{l:'Exporter ses données', fn:()=>exporterDonneesLocataire(b.id)}, {l:'Effacer ses coordonnées', fn:()=>effacerCoordonnees(b.id)}]); });
  if(typeof alertesSupplementaires==='function'){ try{ alertesSupplementaires(L); }catch(e){ console.error(e); } }
  // points reportés par l'utilisateur (« Plus tard ») : masqués jusqu'à la date choisie ; jamais les urgents
  const rep=(STATE.settings&&STATE.settings.reportes)||{};
  L.forEach(x=>x.key=x.titre+'|'+(x.bailId||x.bienId||''));
  const out=L.filter(x=>x.niv===1 || !(rep[x.key] && rep[x.key]>t));
  out.sort((a,b)=>a.niv-b.niv);
  return out;
}
function reporterAlerte(key, jours){ STATE.settings.reportes=STATE.settings.reportes||{}; const r=STATE.settings.reportes; const t=todayISO(); for(const k in r) if(r[k]<=t) delete r[k]; r[key]=addDays(t, jours||7); save(); }

/* =====================================================================================
   BILAN ANNUEL — encaissements ventilés loyer / charges, dépenses par ligne fiscale
   ===================================================================================== */
const CAT_DEPENSES = {
  taxe_fonciere:{l:'Taxe foncière (hors ordures ménagères)', ligne:'227', recup:0},
  teom:{l:'Taxe d\'enlèvement des ordures ménagères (TEOM)', ligne:'récupérable', recup:100},
  copro:{l:'Charges de copropriété (appels de fonds)', ligne:'229', recup:null},
  assurance:{l:'Assurances (PNO, loyers impayés)', ligne:'223', recup:0},
  travaux:{l:'Travaux d\'entretien, réparation, amélioration', ligne:'224', recup:0},
  entretien_recup:{l:'Entretien récupérable (chaudière, parties communes, ascenseur…)', ligne:'récupérable', recup:100},
  eau_energie:{l:'Eau, chauffage collectif, électricité des communs', ligne:'récupérable', recup:100},
  gestion:{l:'Frais de gestion, procédure, commissaire de justice, avocat', ligne:'221', recup:0},
  interets:{l:'Intérêts et frais d\'emprunt', ligne:'250', recup:0},
  mobilier:{l:'Achat de mobilier / électroménager (meublé)', ligne:'amortissable', recup:0},
  autre:{l:'Autre dépense', ligne:'—', recup:0}
};
function partRecuperable(dep){ const c=CAT_DEPENSES[dep.categorie]||{}; const p = dep.recupPct!==undefined && dep.recupPct!=='' ? num(dep.recupPct) : (c.recup||0); return r2(num(dep.montant)*p/100); }
function bilanAnnee(annee, bienId){
  const biens = bienId ? [byId('biens',bienId)] : STATE.biens.filter(b=>b.statut!=='archive' || STATE.baux.some(x=>x.bienId===b.id));
  const res = {annee, biens:[], tot:{loyers:0, charges:0, encaisse:0, depenses:0, recup:0, deductible:0}};
  biens.forEach(bien=>{
    if(!bien) return;
    const r={bien, loyers:0, charges:0, encaisse:0, deps:[], depenses:0, recup:0, parLigne:{}, meuble:false, mois:0};
    STATE.baux.filter(b=>b.bienId===bien.id && b.statut!=='brouillon').forEach(bail=>{
      if(estMeuble(bail)) r.meuble=true;
      // ventilation loyer / charges des sommes ENCAISSÉES dans l'année (règle fiscale des encaissements)
      const c=compteLocatif(bail, annee+'-12-31');
      c.lignes.forEach(l=>{ if(l.kind==='loyer' && l.key.slice(0,4)===annee) r.mois++; });
      c.credits.filter(cr=>!cr.avoir && cr.date.slice(0,4)===annee).forEach(cr=>{
        r.encaisse += cr.montant;
        cr.alloc.forEach(({l,a})=>{ const pl = l.montant ? l.loyerHC/l.montant : 0; r.loyers += a*pl; r.charges += a*(1-pl); });
        r.loyers += cr.reste; // avance non encore imputée
      });
    });
    STATE.depenses.filter(d=>d.bienId===bien.id && (d.date||'').slice(0,4)===annee).forEach(d=>{
      r.deps.push(d); r.depenses+=num(d.montant); const rc=partRecuperable(d); r.recup+=rc;
      const ligne=(CAT_DEPENSES[d.categorie]||{}).ligne||'—';
      r.parLigne[ligne]=(r.parLigne[ligne]||0)+num(d.montant)-rc;
    });
    ['loyers','charges','encaisse','depenses','recup'].forEach(k=>r[k]=r2(r[k]));
    r.deductible = r2(r.depenses - r.recup - (r.parLigne['amortissable']||0));
    res.biens.push(r);
    ['loyers','charges','encaisse','depenses','recup','deductible'].forEach(k=>res.tot[k]=r2(res.tot[k]+r[k]));
  });
  return res;
}
function simulationRegimes(bil){
  const vide = bil.biens.filter(b=>!b.meuble), meub=bil.biens.filter(b=>b.meuble);
  const d=bil.annee+'-12-31';
  const lv=r2(vide.reduce((s,b)=>s+b.loyers,0)), dv=r2(vide.reduce((s,b)=>s+b.deductible,0));
  /* meublé (BIC) : les recettes s'entendent charges comprises (provisions, forfaits, régularisations), et au réel toutes les charges payées se déduisent */
  const lm=r2(meub.reduce((s,b)=>s+b.loyers+b.charges,0)), dm=r2(meub.reduce((s,b)=>s+b.depenses-(b.parLigne['amortissable']||0),0));
  const forfait = vide.length*R('fraisGestionForfait', d);
  return {
    vide: vide.length ? { loyers:lv, micro: lv<=R('microFoncierPlafond',d) ? r2(lv*(1-R('microFoncierAbattement',d)/100)) : null,
      reel: r2(lv - dv - forfait), plafond:R('microFoncierPlafond',d), abattement:R('microFoncierAbattement',d), forfait } : null,
    meuble: meub.length ? { loyers:lm, micro: lm<=R('microBicPlafond',d) ? r2(lm*(1-R('microBicAbattement',d)/100)) : null,
      reelAvantAmort: r2(lm - dm), plafond:R('microBicPlafond',d), abattement:R('microBicAbattement',d), lmp: lm>R('seuilLMP',d) } : null
  };
}

/* =====================================================================================
   CHARGES LOCATIVES ET RÉGULARISATION (article 23 de la loi de 1989, décret n° 87-713)
   - Décompte annuel des charges réelles d'un logement, ligne par ligne, par nature, sur la
     période de l'exercice (année civile ou exercice du syndic, ex. 1er juillet – 30 juin),
     avec une quote-part si la dépense concerne tout un immeuble.
   - Régularisation par bail : part récupérable × prorata de présence, moins les provisions
     appelées sur la même période ; exigible un mois après l'envoi du décompte ; étalement
     sur 12 mois à la demande du locataire si elle est faite après l'année civile suivante.
   ===================================================================================== */
function natureCharge(k){ return (REG.chargesNatures||[]).find(n=>n.k===k) || {k, l:k||'Autre', pct:0, ex:''}; }
function ligneTaux(l){ return (l.pct===''||l.pct===undefined||l.pct===null) ? natureCharge(l.nature).pct : num(l.pct); }
function decomptesDuBien(bienId){ return ((isXp(bienId)?EXPRESS.decomptes:STATE.decomptes)||[]).filter(d=>d.bienId===bienId).sort((a,b)=>(b.au||'').localeCompare(a.au||'')); }
function decompteTotaux(dc){
  const q=(dc.quotePart===''||dc.quotePart===undefined?100:num(dc.quotePart))/100;
  const lignes=(dc.lignes||[]).map(l=>{ const total=r2(num(l.total)*q); return Object.assign({}, l, {totalLot:total, taux:ligneTaux(l), recup:r2(total*ligneTaux(l)/100)}); });
  return { lignes, total:r2(lignes.reduce((s,l)=>s+l.totalLot,0)), recup:r2(lignes.reduce((s,l)=>s+l.recup,0)), q };
}
function occupationPeriode(bail, du, au){
  const debut = bail.dateDebut>du ? bail.dateDebut : du;
  const fe = (bail.fin&&bail.fin.date) || finEffective(bail);
  const fin = fe && fe<au ? fe : au;
  const jours = fin>=debut ? diffDays(debut, fin)+1 : 0;
  return {debut, fin, jours, prorata: jours/(diffDays(du,au)+1)};
}
/* provisions sur charges dues pour la période (calcul théorique sur l'historique du loyer :
   juste même si le suivi des loyers dans l'appli a commencé plus tard) */
function provisionsPeriode(bail, du, au){
  const o=occupationPeriode(bail, du, au); if(!o.jours) return 0;
  let s=0, mk=monthKey(o.debut);
  while(mk<=monthKey(o.fin)){
    const d0=o.debut>monthFirst(mk)?o.debut:monthFirst(mk), d1=o.fin<monthLast(mk)?o.fin:monthLast(mk);
    s += loyerA(bail, d0).charges * (diffDays(d0,d1)+1)/daysInMonth(mk);
    mk=nextMonthKey(mk);
  }
  return r2(s);
}
function regulCalc(bail, dc){
  const T=decompteTotaux(dc); const o=occupationPeriode(bail, dc.du, dc.au);
  const lignes=T.lignes.filter(l=>l.recup>0).map(l=>Object.assign({}, l, {part:r2(l.recup*o.prorata)}));
  const parts=r2(lignes.reduce((s,l)=>s+l.part,0));
  const provisions=provisionsPeriode(bail, dc.du, dc.au);
  const t=todayISO();
  return { dc, occ:o, lignes, parts, provisions, solde:r2(parts-provisions),
    nouvelleProvision: o.jours ? r2(T.recup/12) : 0,
    exigible: addMonths(t, R('regulPreavis')),
    tardive: t > (num(dc.au.slice(0,4))+1)+'-12-31',
    prescrite: diffDays(dc.au, t) > 365*R('prescriptionLoyers') };
}
function bauxDuDecompte(dc){ return STATE.baux.filter(b=>b.bienId===dc.bienId && b.statut!=='brouillon' && b.chargesType==='provision' && occupationPeriode(b, dc.du, dc.au).jours>0); }
function regulFaite(bailId, dcId){ return STATE.docs.find(d=>d.bailId===bailId && d.type==='regularisation_charges' && (d.data||{}).decompteId===dcId) || null; }
/* répartition mensuelle d'une provision (affichage) */
function detailCharges(bail){ return (bail.chargesDetail||[]).filter(l=>num(l.montant)>0); }

/* ---- Grille de vétusté indicative (accords collectifs de location) ---- */
const VETUSTE = [
  {k:'peinture', l:'Peintures, papiers peints', vie:9, franchise:2},
  {k:'moquette', l:'Moquette, revêtement souple', vie:9, franchise:2},
  {k:'parquet', l:'Parquet (vitrification)', vie:15, franchise:3},
  {k:'carrelage', l:'Carrelage, faïence', vie:25, franchise:5},
  {k:'sanitaire', l:'Sanitaires (lavabo, WC, baignoire)', vie:20, franchise:5},
  {k:'robinet', l:'Robinetterie', vie:12, franchise:3},
  {k:'electro', l:'Électroménager', vie:8, franchise:2},
  {k:'menuiserie', l:'Menuiseries intérieures, portes', vie:20, franchise:5},
  {k:'mobilier', l:'Mobilier (meublé)', vie:10, franchise:2},
  {k:'literie', l:'Literie', vie:8, franchise:2}
];
function partLocataireVetuste(cout, k, ageAns){
  const g=VETUSTE.find(x=>x.k===k); if(!g) return num(cout);
  const util = Math.max(0, num(ageAns)-g.franchise); const taux = Math.max(0, 1 - util/(g.vie-g.franchise));
  return r2(num(cout)*Math.min(1,taux));
}

/* =====================================================================================
   PROCÉDURE PAR COMMISSAIRE DE JUSTICE (audit du 5 décembre 2026, H4 et H9)
   Délais comptés selon les articles 641 et 642 du code de procédure civile : un délai en mois expire
   le jour du dernier mois qui porte le même quantième, un délai en semaines le jour de la dernière
   semaine qui porte le même nom ; s'il expire un samedi, un dimanche ou un jour férié, il est prorogé
   jusqu'au premier jour ouvrable suivant.
   ===================================================================================== */
function paquesISO(y){
  const a=y%19, b=Math.floor(y/100), c=y%100, d=Math.floor(b/4), e=b%4, f=Math.floor((b+8)/25), g=Math.floor((b-f+1)/3),
    h=(19*a+b-d-g+15)%30, i=Math.floor(c/4), k=c%4, l=(32+2*e+2*i-h-k)%7, m=Math.floor((a+11*h+22*l)/451),
    mo=Math.floor((h+l-7*m+114)/31), da=((h+l-7*m+114)%31)+1;
  return y+'-'+String(mo).padStart(2,'0')+'-'+String(da).padStart(2,'0');
}
function joursFeries(y){ const p=paquesISO(y); return [y+'-01-01', addDays(p,1), y+'-05-01', y+'-05-08', addDays(p,39), addDays(p,50), y+'-07-14', y+'-08-15', y+'-11-01', y+'-11-11', y+'-12-25']; }
function jourOuvrable(iso){ const j=new Date(iso+'T12:00:00Z').getUTCDay(); return j!==0 && j!==6 && !joursFeries(+iso.slice(0,4)).includes(iso); }
function finDelai(depart, o){ o=o||{}; let d=depart; if(o.mois) d=addMonths(d, o.mois); if(o.semaines) d=addDays(d, 7*o.semaines); if(o.jours) d=addDays(d, o.jours);
  let g=0; while(!jourOuvrable(d) && g++<10) d=addDays(d,1); return d; }
/* Trêve hivernale (article L412-6 du code des procédures civiles d'exécution) : pas d'expulsion du 1er novembre au 31 mars */
function enTreve(iso){ const md=iso.slice(5); return md>='11-01' || md<='03-31'; }
function apresTreve(iso){ if(!enTreve(iso)) return iso; const y=+iso.slice(0,4)+(iso.slice(5)>='11-01'?1:0); let d=y+'-04-01'; let g=0; while(!jourOuvrable(d) && g++<10) d=addDays(d,1); return d; }
/* Frais d'acte de commissaire de justice, de commandement, de procédure : sans titre exécutoire, ils restent à la charge
   du bailleur (article L111-8 du code des procédures civiles d'exécution) ; le juge les met d'habitude à la charge du
   locataire au titre des dépens. Ils ne sont donc pas réclamés au locataire avant le jugement. */
const RX_FRAIS_PROCEDURE=/commandement|commissaire de justice|huissier|signification|frais d'acte|frais de proc[ée]dure|d[ée]pens|\bacte d'huissier/i;
function estFraisProcedure(x){ return x && (x.nature==='procedure' || ((!x.nature || x.nature==='autre') && RX_FRAIS_PROCEDURE.test(x.libelle||''))); }
/* Procédure après la saisine de l'étude : commandement, dénonciation à la caution, échéance, assignation, audience */
function procedureBail(bail){ const p=bail && bail.procedure; return p && (p.commandementLe || p.demandeLe) ? p : null; }
function etatProcedure(bail, refISO){
  const p=procedureBail(bail); if(!p) return null; const t=refISO||todayISO();
  const caution=(bail.garants||[]).some(g=>g.type==='personne');
  const r={p, caution, demandeLe:p.demandeLe||'', commandementLe:p.commandementLe||''};
  if(!p.commandementLe) return r;
  const dc=delaiCommandement(bail);
  r.fin=finDelai(p.commandementLe, dc.ancien?{mois:2}:{semaines:6}); r.delaiTxt=dc.txt;
  r.expire=t>r.fin;
  r.denonceLimite=addDays(p.commandementLe, 15); r.denonceRappel=addDays(p.commandementLe, 10);
  r.denonceTardive=!!(p.denonceLe && p.denonceLe>r.denonceLimite);
  const pays=paiementsBail(bail.id).filter(z=>z.date>=p.commandementLe && z.date<=(r.expire?r.fin:t));
  r.payeDansDelai=r2(pays.reduce((s,z)=>s+num(z.montant),0));
  r.detteFin=r.expire ? compteLocatif(bail, r.fin).detteClause : null;
  r.detteActuelle=compteLocatif(bail, t).detteClause;
  r.regle=r.expire && r.detteFin<=0.01;
  /* JG2 — avis Cass. 3e civ. 6 nov. 2025 n° 25-70.018 : six semaines comptées depuis la veille de l'audience, sans report ; dernier jour utile = audience − 44 jours */
  if(p.audienceLe){ r.prefetLimite=addDays(p.audienceLe, -44); r.prefetTardif=!!(p.prefetLe && p.prefetLe>r.prefetLimite); }
  r.acquisLe = r.expire && !r.regle ? addDays(r.fin,1) : null;
  r.assignationPrematuree=!!(p.assignationLe && p.assignationLe<=r.fin);
  const bl=bailleurDe(bail); r.morale=bl.type==='morale';
  if(r.morale && p.assignationLe){ r.ccapexManquante=!p.ccapexLe; r.ccapexTardive=!!(p.ccapexLe && p.assignationLe<addMonths(p.ccapexLe,2)); }
  r.detteAuCommandement=compteLocatif(bail, p.commandementLe).detteClause;
  r.montantExcede=num(p.montant)>0 && num(p.montant)>r.detteAuCommandement+1;
  return r;
}
/* Points qui exposent la demande au juge (irrecevabilité, constat refusé, décompte contesté) — alertes, suivi et note de synthèse */
function risquesProcedure(ep){
  if(!ep || !ep.commandementLe) return []; const p=ep.p, out=[];
  if(ep.prefetTardif) out.push({niv:1, k:'prefet', titre:'Notification au préfet tardive', texte:`L'assignation a été notifiée au préfet le ${fdate(p.prefetLe)}, après la date limite du ${fdate(ep.prefetLimite)} (six semaines avant l'audience du ${fdate(p.audienceLe)}, comptées à partir de la veille, sans report un samedi, un dimanche ou un jour férié). La demande risque d'être déclarée irrecevable (article 24 III de la loi du 6 juillet 1989) : demandez à votre avocat de faire renvoyer l'audience ou de réassigner.`});
  if(ep.assignationPrematuree) out.push({niv:1, k:'assignation', titre:'Assignation délivrée avant la fin du délai du commandement', texte:`L'assignation du ${fdate(p.assignationLe)} précède la fin du délai du commandement (${fdate(ep.fin)}). À cette date, rien ne permettait de savoir si la clause résolutoire jouerait : le locataire pouvait encore payer. Le juge peut refuser de constater la résiliation (défaut d'intérêt né et actuel, Cass. 3e civ., 29 septembre 2004). Voyez avec votre avocat : demande de résiliation judiciaire à titre principal, ou nouvelle assignation.`});
  if(ep.ccapexManquante) out.push({niv:1, k:'ccapex', titre:'Saisine de la CCAPEX non notée', texte:`Bailleur société (hors SCI familiale) : l'assignation n'est recevable que deux mois après la saisine de la CCAPEX (article 24 II de la loi du 6 juillet 1989). Notez sa date dans « Suivi de la procédure », ou vérifiez avec votre avocat.`});
  if(ep.ccapexTardive) out.push({niv:1, k:'ccapex', titre:'Assignation moins de deux mois après la saisine de la CCAPEX', texte:`CCAPEX saisie le ${fdate(p.ccapexLe)}, assignation du ${fdate(p.assignationLe)} : il fallait attendre le ${fdate(addMonths(p.ccapexLe,2))}. La demande risque d'être déclarée irrecevable (article 24 II de la loi du 6 juillet 1989) : voyez avec votre avocat.`});
  if(ep.montantExcede) out.push({niv:2, k:'montant', titre:'Montant du commandement supérieur à la dette', texte:`Le commandement réclame ${eur(p.montant)} ; selon l'appli, les loyers et charges dus à sa date s'élevaient à ${eur(ep.detteAuCommandement)}. Le surplus (frais, sommes non locatives, échéances pas encore dues ou prescrites) ne peut pas fonder la clause résolutoire et sera contesté : vérifiez le décompte avec l'étude. Le commandement reste valable pour la part réellement due.`});
  return out;
}
/* JG6 — dette ventilée : arriéré locatif au jour de l'acquisition de la clause, puis indemnités d'occupation */
function ventilationDette(bail, refISO){
  const ep=etatProcedure(bail, refISO); if(!ep || !ep.acquisLe) return null; const t=refISO||todayISO();
  const apres=r2(paiementsBail(bail.id).filter(z=>z.date>ep.fin && z.date<=t).reduce((s,z)=>s+num(z.montant),0));
  const total=compteLocatif(bail, t).detteClause; const arriere=r2(Math.min(total, Math.max(0, ep.detteFin-apres)));
  return {acquisLe:ep.acquisLe, fin:ep.fin, arriere, indemnites:r2(Math.max(0,total-arriere)), total};
}
/* JG7 — après l'échéance du commandement restée impayée (et avant jugement) : sommes appelées à titre d'indemnité d'occupation, sous réserves */
function clauseSousReserve(bail, refISO){
  if(!bail || bailResilie(bail)) return null; const j=bail.jugement; if(j && ['delais','rejet'].includes(j.issue)) return null;
  const ep=etatProcedure(bail, refISO); if(!ep || !ep.commandementLe || !ep.expire || ep.regle) return null;
  return {ep, depuis:addDays(ep.fin,1)};
}
function reserveClauseTxt(r){ return `Les sommes appelées ou reçues depuis le ${fdate(r.depuis)} le sont à titre d'indemnité d'occupation, sous toutes réserves, notamment de l'acquisition de la clause résolutoire visée au commandement de payer du ${fdate(r.ep.commandementLe)}, dont le délai a expiré le ${fdate(r.ep.fin)} : leur appel et leur encaissement ne valent pas renonciation au bénéfice de cette clause.`; }
/* JG5 — exercices de charges non régularisés pour ce bail (décompte saisi sans régularisation, ou décompte jamais saisi) */
function exercicesARegulariser(bail, refISO){
  if(!bail || bail.chargesType!=='provision' || !bail.dateDebut) return []; const t=refISO||todayISO(); const out=[];
  const dcs=decomptesDuBien(bail.bienId);
  dcs.forEach(dc=>{ if(addMonths(dc.au,0)<=t && bauxDuDecompte(dc).some(b=>b.id===bail.id) && !regulFaite(bail.id, dc.id)) out.push({au:dc.au, etat:'a_envoyer'}); });
  const lastAu=dcs.length?dcs[0].au:null; const fin=finEffective(bail);
  for(let e=lastAu?addMonths(lastAu,12):bail.dateDebut.slice(0,4)+'-12-31', g=0; addMonths(e,3)<=t && g<10; e=addMonths(e,12), g++){ if(e>=bail.dateDebut && (!fin || addMonths(e,-12)<fin)) out.push({au:e, etat:'sans_decompte'}); }
  return out.sort((a,b)=>a.au.localeCompare(b.au));
}
/* Après un jugement de résiliation : signification, appel, commandement de quitter les lieux, trêve, force publique, reprise */
function etapesExpulsion(bail, refISO){
  const j=bailResilie(bail); if(!j) return null; const t=refISO||todayISO(); const e={j};
  if(j.signifieLe) e.appelFin=finDelai(j.signifieLe, {mois:1});
  if(j.cqlLe){ e.delaiFin = j.delaiReduit ? j.cqlLe : finDelai(j.cqlLe, {mois:2}); e.auPlusTot=apresTreve(e.delaiFin); }
  if(j.concoursLe) e.refusImplicite=addMonths(j.concoursLe, 2);
  e.etape = j.repriseLe ? 'repris' : !j.signifieLe ? 'signifier' : !j.cqlLe ? 'cql' : (t<e.auPlusTot ? 'attente' : !j.concoursLe ? 'concours' : (t<e.refusImplicite ? 'prefet' : 'refus'));
  return e;
}
function prochaineEtapeExpulsion(bail, refISO){
  const e=etapesExpulsion(bail, refISO); if(!e) return null; const j=e.j;
  const base='Résilié au '+fdate(j.resilieLe)+' (jugement du '+fdate(j.date)+'). Le locataire doit une indemnité d\'occupation'+(num(j.indemnite)>0?' ('+eur(j.indemnite)+' par mois)':'')+', pas un loyer. ';
  switch(e.etape){
    case 'signifier': return {niv:2, titre:'Faire signifier le jugement', texte:base+'Le jugement ne s\'exécute qu\'une fois signifié au locataire par un commissaire de justice (article 503 du code de procédure civile). Notez ensuite la date de signification : l\'appel est possible pendant un mois.'};
    case 'cql': return {niv:2, titre:'Commandement de quitter les lieux', texte:base+(e.appelFin?'Jugement signifié le '+fdate(j.signifieLe)+' (appel possible jusqu\'au '+fdate(e.appelFin)+'). ':'')+(j.execProvEcartee?'Le jugement écarte l\'exécution provisoire : attendez la fin du délai d\'appel, ou l\'arrêt de la cour en cas d\'appel. ':'L\'appel ne suspend pas l\'exécution : le jugement est exécutoire par provision, de droit (article 514 du code de procédure civile), sauf arrêt par le premier président de la cour d\'appel. N\'attendez pas la fin du délai d\'appel. ')+'Le commissaire de justice délivre le commandement de quitter les lieux ; l\'expulsion n\'est possible que deux mois après, sauf si le juge a réduit ou supprimé ce délai, et jamais du 1er novembre au 31 mars.'};
    case 'attente': return {niv:3, titre:'Expulsion possible à partir du '+fdate(e.auPlusTot), texte:base+'Commandement de quitter les lieux délivré le '+fdate(j.cqlLe)+(e.auPlusTot!==e.delaiFin?' ; le délai finit le '+fdate(e.delaiFin)+', pendant la trêve hivernale':'')+'. Ne reprenez jamais le logement vous-même.'};
    case 'concours': return {niv:2, titre:'Demander le concours de la force publique', texte:base+'Si le locataire ne part pas, le commissaire de justice demande au préfet le concours de la force publique. Notez la date de la demande : sans réponse dans les deux mois, c\'est un refus, qui ouvre droit à une indemnisation par l\'État.'};
    case 'prefet': return {niv:3, titre:'Concours de la force publique demandé', texte:base+'Demande faite le '+fdate(j.concoursLe)+'. Sans réponse du préfet au '+fdate(e.refusImplicite)+', la demande sera réputée refusée.'};
    case 'refus': return {niv:1, titre:'Refus du préfet : demandez l\'indemnisation', texte:base+'Pas de concours de la force publique deux mois après la demande du '+fdate(j.concoursLe)+' : c\'est un refus implicite. Demandez à la préfecture l\'indemnisation de votre préjudice (indemnités d\'occupation perdues), puis, en cas de rejet, saisissez le tribunal administratif.'};
    default: return null;
  }
}

/* =====================================================================================
   AUDIT « AVOCAT » DU 6 DÉCEMBRE 2026
   ===================================================================================== */
/* A2 — Fin du bail : on ne présume jamais le départ du locataire. S'il reste après un congé valable ou le terme,
   il est occupant sans droit ni titre et doit une indemnité d'occupation (par défaut égale au loyer et aux charges). */
function departAConfirmer(bail){ return !!(bail && bail.fin && bail.fin.aConfirmer && ['actif','preavis'].includes(bail.statut)); }
function maintienDansLesLieux(bail){ return bail && bail.maintien && !bail.maintien.quitteLe && bail.fin && bail.fin.date ? bail.maintien : null; }
function resetParcoursRelocation(b){ const bi=bienDe(b); if(bi && bi.id){ bi.parcours=bi.parcours||{}; ['annonce','candidats','loyer','choixMeuble','argent','impots','masque'].forEach(k=>delete bi.parcours[k]); bi.updatedAt=new Date().toISOString(); } }
/* Réponse du bailleur : parti (date de remise des clés) ou resté dans les lieux */
function noterDepart(bail, v){
  bail.fin=bail.fin||{}; delete bail.fin.aConfirmer;
  if(v.parti){
    bail.fin.remiseCles=v.date;
    if(bail.maintien){ bail.maintien.quitteLe=v.date; }
    else if(v.date && bail.fin.date && v.date<bail.fin.date) bail.fin.date=v.date;
    if(['actif','preavis'].includes(bail.statut)){ bail.statut='sortie'; resetParcoursRelocation(bail); }
  } else {
    bail.maintien={depuis:addDays(bail.fin.date,1), noteLe:todayISO()};
  }
  bail.updatedAt=new Date().toISOString(); upsert('baux', bail); return bail;
}
/* A5 — Décence : risque à connaître avant d'engager une procédure pour impayés */
function risqueDecence(x){
  const bien=x.bien||{}, t=todayISO(), cl=typeof dpeClasse==='function'?dpeClasse(bien):'';
  const L=[];
  if(cl && classeInterdite(cl, t, bien)==='err') L.push('Le logement est classé '+cl+' au DPE : il ne respecte plus le critère de performance énergétique de la décence (décret du 30 janvier 2002 modifié).');
  if(bien.decence===false) L.push('Vous avez noté que le logement ne respecte pas tous les critères de décence.');
  if(!L.length) return '';
  return L.join(' ')+' Le locataire peut l\'opposer à votre demande : réduction ou suspension du loyer, travaux ordonnés par le juge, dommages et intérêts ; avec le tiers payant, la CAF peut aussi conserver l\'aide au logement. Consultez l\'ADIL ou un avocat avant d\'engager des frais de procédure.';
}
function infoDecence(x){ const r=risqueDecence(x); return r?[{n:'infoDecence', t:'info', cls:'warn', l:'<b>Attention, décence du logement.</b> '+r}]:[]; }
/* A6 — Surendettement du locataire : recevabilité (suspension des procédures d'exécution), plan, effacement */
function surendettement(bail){ const s=bail&&bail.surendettement; return s && s.recevableLe ? s : null; }
function surendettementTxt(bail){ const s=surendettement(bail); if(!s) return '';
  if(s.issue==='effacement') return 'Le juge ou la commission a prononcé l\'effacement des dettes du locataire'+(s.effaceLe?' le '+fdate(s.effaceLe):'')+(num(s.montantEfface)>0?' ('+eur(s.montantEfface)+' effacés, retirés du compte)':'')+' : ces sommes ne peuvent plus être réclamées, ni au locataire par voie d\'exécution. Seuls les loyers nés après restent dus.';
  return 'Le dossier de surendettement du locataire a été déclaré recevable le '+fdate(s.recevableLe)+'. Les procédures d\'exécution sur ses biens sont suspendues ; '+(s.issue==='plan'?'les dettes antérieures se règlent selon le plan ou les mesures décidées':'les dettes antérieures seront traitées par la commission')+'. Le loyer courant reste dû. Déclarez votre créance à la commission ; le juge peut suspendre les effets de la clause résolutoire pendant le plan (article 24 de la loi du 6 juillet 1989).'; }
function infoSurendettement(x){ const t=surendettementTxt(x.bail); return t?[{n:'infoSurendettement', t:'info', cls:'warn', l:'<b>Surendettement.</b> '+t}]:[]; }
/* A1 — Caution en colocation : l'acte doit identifier le colocataire garanti (article 8-1 VI) */
function cautionsColocARefaire(bail){ if(!bail || (bail.locataires||[]).length<2) return []; return STATE.docs.filter(d=>d.bailId===bail.id && d.type==='acte_caution' && !(d.data && d.data.pourLoc!==undefined && d.data.pourLoc!=='')); }

/* =====================================================================================
   AUDIT « PROPRIÉTAIRE DÉBUTANT » N° 2 DU 6 DÉCEMBRE 2026
   ===================================================================================== */
/* B1 — Dépôt de garantie : noté à part, jamais compté comme loyer */
function depotRecu(bail){ return bail && bail.depotRecu && num(bail.depotRecu.montant)>0 ? bail.depotRecu : null; }
/* v : {montant, date, mode, paiementId} ; paiementId = paiement d'où l'on retire le dépôt (virement « dépôt + loyer ») */
function noterDepot(bail, v){
  const m=r2(num(v.montant)); if(!(m>0)) return false;
  if(v.paiementId){ const p=byId('paiements', v.paiementId); if(!p) return false; const reste=r2(num(p.montant)-m); if(reste<-0.005) return false;
    if(reste<0.005){ softDelete('paiements', p.id, 'Paiement '+eur(p.montant)+' (dépôt de garantie mis à part)'); }
    else { if(typeof journaliserModifPaiement==='function') journaliserModifPaiement(p, {date:p.date, montant:reste, mode:p.mode, origine:p.origine, impute:p.impute||'', payePar:p.payePar||''}); p.montant=reste; p.note=((p.note||'')+' (dépôt de garantie de '+eur(m)+' mis à part)').trim(); upsert('paiements', p); } }
  bail.depotRecu={montant:m, date:v.date||todayISO(), mode:v.mode||'', depuisPaiement:!!v.paiementId}; delete bail.depotQuestion;
  bail.updatedAt=new Date().toISOString(); upsert('baux', bail); return true;
}
/* Paiement de l'entrée qui contient (ou n'est que) le dépôt : il a été compté comme du loyer */
function paiementAvecDepot(bail){
  const dep=num(bail.depot); if(!(dep>0) || depotRecu(bail) || bail.depotQuestion || !bail.dateDebut) return null;
  /* le premier mois, les sommes reçues dépassent ce qui était dû d'au moins le dépôt : il a été saisi comme du loyer */
  const lim=addDays(bail.dateDebut,31);
  const pays=paiementsBail(bail.id).filter(p=>p.origine!=='caf' && p.date<=lim); if(!pays.length) return null;
  const der=pays.map(p=>p.date).sort().pop();
  const recu=pays.reduce((s,p)=>s+num(p.montant),0);
  const ech=echeancesBail(bail, lim).filter(l=>l.montant>0);
  const du=ech.filter((l,i)=>i===0 || (l.due||l.debut||'')<=der).reduce((s,l)=>s+num(l.montant),0);
  if(recu-du < dep-1) return null;
  const c=pays.filter(p=>num(p.montant)>=dep-0.01); return c.find(p=>Math.abs(num(p.montant)-dep)<0.01) || c.sort((a,b)=>num(b.montant)-num(a.montant))[0] || null;
}
/* B2 — état des lieux d'entrée ; B3 — contrat de bail : présents dans l'appli ou scannés dans le coffre-fort */
function aPiece(bail, cats){ return (STATE.pieces||[]).some(p=>cats.includes(p.categorie) && (p.bailId===bail.id || (!p.bailId && p.bienId===bail.bienId))); }
function bailSuiviSansEntree(bail){ return !!(bail.suiviDepuis || bail.reprisV1 || bail.express); }
function edlEntreeManquant(bail){ return !!bail && ['actif','preavis'].includes(bail.statut) && !bailSuiviSansEntree(bail) && !bail.edlHors && !!bail.dateDebut && bail.dateDebut<=todayISO()
  && !STATE.docs.some(d=>d.bailId===bail.id && d.type==='etat_lieux_entree') && !aPiece(bail, ['edl']); }
function cautionManquante(bail){ return !!bail && ['actif','preavis'].includes(bail.statut) && !bailSuiviSansEntree(bail) && (bail.garants||[]).some(g=>g.type==='personne') && !bail.cautionHors
  && !STATE.docs.some(d=>d.bailId===bail.id && d.type==='acte_caution') && !aPiece(bail, ['caution']); }
function visaleAVerifier(bail){ const v=(bail.garants||[]).find(g=>g.type==='visale'); return !!v && ['actif','preavis'].includes(bail.statut) && !bailSuiviSansEntree(bail) && !v.contratSigne && !v.sansContrat; }
function contratManquant(bail){ return !!bail && !bailSuiviSansEntree(bail) && !bail.contratHors && !STATE.docs.some(d=>d.bailId===bail.id && d.type==='contrat_bail') && !aPiece(bail, ['bail']); }
/* B11 — étapes sans lesquelles le parcours reste affiché */
const ETAPES_ESSENTIELLES=['caution','edl','signature','assurance','argent'];

/* C2 (2.16.0) — corriger une erreur de saisie sur un bail déjà en cours (pas un avenant : le bail signé
   prévoit déjà ces valeurs). Met à jour le bail et sa première ligne de loyer, refait les documents pas
   encore envoyés et liste ceux déjà partis (à rectifier auprès du locataire). */
const CHAMPS_CORRECTION=['loyerHC','charges','chargesType','depot','dateDebut','jourPaiement'];
function appliquerCorrectionSaisie(bail, v){
  const avant={}, apres={};
  CHAMPS_CORRECTION.forEach(k=>{ if(!(k in v)) return; let n=v[k];
    if(['loyerHC','charges','depot'].includes(k)) n=num(n);
    if(k==='jourPaiement') n=Math.min(28, Math.max(1, num(n)||1));
    if(String(bail[k]??'')!==String(n??'')){ avant[k]=bail[k]; apres[k]=n; } });
  if(!Object.keys(apres).length) return {avant, apres, refaits:[], envoyes:[]};
  const ancienDebut=bail.dateDebut;
  Object.assign(bail, apres);
  const h=(bail.historiqueLoyer||[]).slice().sort((a,b)=>String(a.du).localeCompare(String(b.du)))[0];
  if(h){ if('loyerHC' in apres) h.loyerHC=apres.loyerHC; if('charges' in apres) h.charges=apres.charges;
    if('dateDebut' in apres && (h.du===ancienDebut || h.du<apres.dateDebut)) h.du=apres.dateDebut; }
  if('dateDebut' in apres && bail.suiviDepuis && bail.suiviDepuis<apres.dateDebut) bail.suiviDepuis=apres.dateDebut;
  bail.corrections=(bail.corrections||[]).concat([{date:todayISO(), avant, apres}]);
  const refaits=[], envoyes=[];
  STATE.docs.filter(d=>d.bailId===bail.id).forEach(d=>{
    const parti=(d.envois||[]).some(e=>['mail','lrar','simple','main','cj','print','pdf'].includes(e.canal));
    if(parti){ envoyes.push(d); return; }
    const def=DOCS[d.type]; if(!def||!def.gen||!d.html) return;
    try{ const x=ctxBail(bail.id); x._ref=d.ref; d.html=def.gen(x, d.data||{}); refaits.push(d); }catch(e){ console.error(e); }
  });
  return {avant, apres, refaits, envoyes};
}
/* C5 (2.16.0) — impayé « en retard » : une échéance n'est comptée qu'après 3 jours de grâce (virement en route) */
function impayeEnRetard(bail){
  const c=compteLocatif(bail); if(!(c.soldeLocataire>0.005)) return 0;
  const lim=addDays(todayISO(), -3);
  const recent=c.lignes.filter(l=>l.kind==='loyer' && l.due && l.due>lim && l.due<=todayISO()).reduce((s,l)=>s+num(l.montant),0);
  return r2(Math.max(0, c.soldeLocataire-recent));
}

/* T8 (2.17.0) — sommes qu'on ne peut pas réclamer au locataire (article 4 de la loi de 1989) */
function sommeInterdite(libelle){ const t=String(libelle||''); const r=CLAUSES_INTERDITES.slice(0,2).find(([rx])=>rx.test(t)); return r ? r[1] : null; }
