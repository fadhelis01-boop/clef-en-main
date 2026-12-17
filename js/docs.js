/* =====================================================================================
   DOCUMENTS — tous les actes et courriers de la vie du bail.
   Chaque modèle déclare : libellé, groupe, icône, envoi conseillé, champs (pré-remplis),
   génération HTML (impression / PDF) et e-mail type d'accompagnement.
   ===================================================================================== */
function ctxBail(bailId){
  if(isXp(bailId) && !EXPRESS.baux[bailId] && typeof expressRestaurer==='function') expressRestaurer(bailId);
  const bail=byId('baux',bailId); if(!bail) return null;
  const bien=bienDe(bail), bl=bailleurDe(bail);
  return {bail, bien, bl, locs:bail.locataires||[], loc:(bail.locataires||[])[0]||{}, garants:bail.garants||[]};
}
function villeSignature(x){ return x.bail.lieuSignature || x.bl.ville || x.bien.ville || ''; }
function adresseBailleur(bl){ return [bl.adresse, [bl.cp, bl.ville].filter(Boolean).join(' ')].filter(Boolean).join(', '); }
function destLocataire(x){
  const nouvelle = x.bail.fin && x.bail.fin.adresseNouvelle && ['sortie','termine'].includes(x.bail.statut);
  // Adresse postale selon la norme AFNOR XPZ 10-011 : appartement et étage, puis bâtiment, puis voie, puis code postal et ville.
  const bi=x.bien||{};
  const lignes=[ [bi.porte?'Appartement '+bi.porte:'', etageTexte(bi.etage)].filter(Boolean).join(', '), bi.complement||'', bi.adresse||'', [bi.cp,(bi.ville||'').toUpperCase()].filter(Boolean).join(' ') ].filter(Boolean);
  const noms=(x.bail.locataires||[]).map(nomPersonne).join(' et ') || nomsLocataires(x.bail);
  return {nom:noms, adresse: nouvelle ? esc(x.bail.fin.adresseNouvelle).replace(/\n/g,'<br>') : lignes.map(esc).join('<br>')};
}
function blocExp(bl){
  return `<b>${esc(nomBailleur(bl))}</b>${(bl.type==='sci'||bl.type==='morale')&&bl.representant?'<br>représentée par '+esc(bl.representant):''}<br>${esc(bl.adresse||'')}<br>${esc([bl.cp,bl.ville].filter(Boolean).join(' '))}${bl.tel?'<br>Tél. '+esc(bl.tel):''}${bl.email?'<br>'+esc(bl.email):''}${bl.siret?'<br>SIREN/SIRET '+esc(bl.siret):''}`;
}
/* ---- Papier à en-tête commun : monogramme, identité du bailleur, cartouche du logement, pied de page ---- */
function estSociete(bl){ return bl.type==='sci'||bl.type==='morale'; }
function initialesBailleur(bl){
  const ini=w=>(w||'').trim().charAt(0);
  if(estSociete(bl) || (bl.type==='indivision' && bl.raison && !bl.nom)){
    const mots=String(bl.raison||'').replace(/^\s*(SCI|SARL|SAS|SASU|SA|EURL|SNC)\b\.?\s*/i,'').split(/[\s'’-]+/).filter(m=>m && !/^(les?|la|des?|du|et|d|l|en|aux?)$/i.test(m));
    return (mots.slice(0,2).map(ini).join('') || ini(bl.raison) || '').toUpperCase();
  }
  return (ini(bl.prenom)+ini(bl.nom)).toUpperCase() || ini(bl.raison).toUpperCase();
}
function monogramme(bl){
  if(!bl || bl.monogramme===false) return '';
  const ini=initialesBailleur(bl); if(!ini) return '';
  const fs=ini.length>2?17:ini.length===2?22:26;
  return `<svg class="mono" viewBox="0 0 64 64" width="56" height="56" aria-hidden="true"><circle cx="32" cy="32" r="30.5" fill="none" stroke="#1E2A38" stroke-width="1.3"/><circle cx="32" cy="32" r="27" fill="none" stroke="#9C7C4A" stroke-width=".6"/><text x="32" y="${32+fs*0.34}" text-anchor="middle" font-family="Palatino Linotype, Book Antiqua, Palatino, Georgia, serif" font-style="italic" font-size="${fs}" fill="#1E2A38">${esc(ini)}</text></svg>`;
}
function qualiteBailleur(bl){ return bl.type==='sci'?'Société civile immobilière, bailleur':bl.type==='morale'?'Bailleur personne morale':bl.type==='indivision'?'Propriétaires bailleurs en indivision':'Propriétaire bailleur'; }
function lignesBailleur(bl){
  return [ estSociete(bl)&&bl.representant?'Représentée par '+bl.representant:'', bl.adresse||'', [bl.cp,bl.ville].filter(Boolean).join(' '),
    [bl.tel?'Tél. '+bl.tel:'', bl.email||''].filter(Boolean).join('  ·  '), bl.siret?'SIREN / SIRET '+bl.siret:'' ].filter(Boolean);
}
function etageTexte(e){ const s=String(e||'').trim(); if(!s) return ''; if(/^0$|^rdc$|rez/i.test(s)) return 'rez-de-chaussée'; if(/^\d+$/.test(s)) return s==='1'?'1er étage':s+'e étage'; return /étage/i.test(s)?s:'étage '+s; }
function adresseLogementComplete(bien){
  if(!bien) return '—';
  return [bien.adresse, bien.complement, etageTexte(bien.etage), bien.porte?'porte '+bien.porte:'', [bien.cp,bien.ville].filter(Boolean).join(' ')].filter(Boolean).join(', ');
}
// En-tête : identité du bailleur à gauche, nature du document, référence et date à droite.
function enTete(x, o){
  o=o||{}; const bl=x.bl||{};
  const droite = o.lettre ? '' : `<div class="ent-doc">${o.nature?`<div class="ent-t">${esc(o.nature)}</div>`:''}${o.ref?`<div>Réf. ${esc(o.ref)}</div>`:''}${o.date!==false?`<div>${esc(o.lieu||(x.bail?villeSignature(x):bl.ville||''))}${(o.lieu||(x.bail?villeSignature(x):bl.ville))?', le ':'Le '}${fdate(o.date||todayISO())}</div>`:''}${o.dest?`<div class="ent-dest">À l'attention de : ${esc(o.dest)}</div>`:''}</div>`;
  return `<header class="ent${o.lettre?' ent-lettre':''}"><div class="ent-id">${monogramme(bl)}<div><div class="ent-n">${esc(nomBailleur(bl))}</div><div class="ent-q">${qualiteBailleur(bl)}</div><div class="ent-c">${lignesBailleur(bl).map(esc).join('<br>')}</div></div></div>${droite}</header><div class="filet"></div>`;
}
// Cartouche : le logement loué, le ou les locataires, le bail.
function cartouche(x, o){
  if(!x.bail || !x.bien) return '';
  o=o||{}; const b=x.bail, bi=x.bien; const n=(b.locataires||[]).length;
  const desc=[bi.type, estMeuble(b)?'meublé':'non meublé', bi.surface?String(bi.surface).replace('.',',')+' m²':'', bi.pieces?bi.pieces+' pièce'+(num(bi.pieces)>1?'s':''):''].filter(Boolean).join(' · ');
  const T=TYPES_BAIL[b.type]||{l:'Bail'};
  return `<div class="cartouche${o.compact?' compact':''}"><div><span>Logement loué</span>${esc(adresseLogementComplete(bi))}${!o.compact&&desc?`<small>${esc(desc)}</small>`:''}</div><div><span>Locataire${n>1?'s':''}</span>${esc((b.locataires||[]).map(nomPersonne).join(', ')||'—')}</div><div><span>Bail</span>${esc(T.l)}${b.dateDebut?' du '+fdate(b.dateDebut):''}${b.ref?`<small>Réf. ${esc(b.ref)}</small>`:''}</div></div>`;
}
// Données du pied de page, reprises à l'impression et dans le PDF sur chaque page.
function piedData(x, o){
  o=o||{}; const bl=x.bl||{};
  const g=[nomBailleur(bl), adresseBailleur(bl)].filter(s=>s&&s!=='—').join(' · ');
  const d=[x.bien?'Logement : '+adresseLogementComplete(x.bien):'', o.ref?'Réf. '+o.ref:''].filter(Boolean).join(' · ');
  return `<div class="pied-data" hidden data-g="${esc(g)}" data-d="${esc(d)}"${o.paraphe?' data-paraphe="1"':''}></div>`;
}
function papier(x, o){ o=Object.assign({ref:x._ref}, o||{}); return enTete(x,o) + (o.cartouche===false?'':cartouche(x,o)) + piedData(x,o); }
const ENVOIS = {lrar:'Lettre recommandée avec accusé de réception', simple:'Lettre simple', main:'Remise en main propre contre émargement', mail:'Envoi par courrier électronique', cj:'Acte de commissaire de justice'};
function envoiField(def, choix){ return {n:'envoi', l:'Comment l\'envoyer ?', t:'select', v:def, o:(choix||['lrar','simple','main','mail']).map(k=>[k,ENVOIS[k]]), h: def==='lrar'?'La lettre recommandée avec accusé de réception (ou la remise en main propre contre signature) vous donne une preuve datée : indispensable en cas de litige.':''}; }
function lettre(x, o){
  const d = o.dest || destLocataire(x);
  const sig = o.signataires && o.signataires.length>1
    ? `<div class="l-signs">${o.signataires.map(n=>`<div class="l-sign">${esc(n).replace(/\n/g,'<br>')}<div class="sigspace">Signature</div></div>`).join('')}</div>`
    : `<div class="l-sign">${esc(nomBailleur(x.bl))}${(x.bl.type==='sci'||x.bl.type==='morale')&&x.bl.representant?'<br>'+esc(x.bl.representant):''}<div class="sigspace">Signature</div></div>`;
  return `<div class="docsheet lettre${o.classe?' '+o.classe:''}">
    ${enTete(x,{lettre:true})}${piedData(x,{ref:o.ref||x._ref})}
    <div class="l-dest">${esc(d.nom)}<br>${d.adresse}</div>
    <div class="l-date">${esc(villeSignature(x))}, le ${fdate(o.date||todayISO())}</div>
    ${o.envoi && o.envoi!=='simple' && o.envoi!=='mail' ? `<div class="l-envoi">${ENVOIS[o.envoi]}${o.envoi==='lrar'?' n° ______________':''}</div>`:''}
    ${(o.ref||x._ref)?`<div class="l-vref">Nos réf. : ${esc(o.ref||x._ref)}</div>`:''}
    <div class="l-objet"><b>Objet :</b> ${o.objet}</div>
    ${cartouche(x,{compact:true})}
    <div class="l-corps">${o.politesseDebut===false?'':'<p>'+(o.civ||'Madame, Monsieur,')+'</p>'}${o.corps}
      <p>${o.politesse||'Je vous prie d\'agréer, Madame, Monsieur, l\'expression de mes salutations distinguées.'}</p></div>
    ${sig}
    ${o.pj&&o.pj.length?`<div class="l-pj"><b>Pièce(s) jointe(s) :</b> ${o.pj.map(esc).join(' ; ')}</div>`:''}
    ${o.envoi==='main'?`<div class="emarg">Remis en main propre le ____ / ____ / ________ &nbsp;&nbsp; Nom et signature du destinataire :</div>`:''}
    ${o.legal?`<div class="legal">${o.legal}</div>`:''}
    ${o.annexe||''}
  </div>`;
}
/* Conjoint ou partenaire de PACS du locataire dont le bailleur connaît l'existence : cotitulaire du bail
   (article 1751 du code civil), il doit recevoir son propre exemplaire des congés et des actes de procédure,
   sinon ils ne lui sont pas opposables (article 9-1 de la loi du 6 juillet 1989). */
function conjointLocataire(bail){ const c=bail&&bail.conjointLocataire; return c && String(c.nom||'').trim() ? c : null; }
function lettreEtConjoint(x, o){
  const locs=(x.bail.locataires||[]);
  const note = locs.length>1 && !o.dest ? '<p class="small"><i>Un exemplaire est adressé séparément à chacun des locataires : '+locs.map(l=>esc(nomPersonne(l))).join(', ')+'.</i></p>' : '';
  const h = note ? locs.map((l,i)=>lettre(x, Object.assign({}, o, {classe:((o.classe||'')+(i?' copie-coloc':'')).trim(), dest:{nom:nomPersonne(l), adresse:destLocataire(x).adresse}, corps:note+o.corps}))).join('') : lettre(x,o);
  const cj=conjointLocataire(x.bail); if(!cj) return h;
  const adr = String(cj.adresse||'').trim() ? esc(cj.adresse).replace(/\n/g,'<br>') : destLocataire(x).adresse;
  return h + lettre(x, Object.assign({}, o, {classe:'copie-conjoint', dest:{nom:cj.nom, adresse:adr},
    corps:'<p class="small"><i>Exemplaire adressé séparément à '+esc(cj.nom)+', '+(cj.lien==='pacs'?'partenaire de PACS':'conjoint(e)')+' de '+esc(nomsLocataires(x.bail))+', cotitulaire du bail (article 1751 du code civil, article 9-1 de la loi du 6 juillet 1989).</i></p>'+o.corps}));
}
/* Destinataires d'un acte (congé, mise en demeure, commandement) : chaque locataire, puis le conjoint ou partenaire connu.
   Un avis de réception signé par l'un ne prouve pas que l'autre a reçu l'acte : chacun a son exemplaire (audit H1). */
function destinatairesActe(bail){ const L=(bail&&bail.locataires||[]).map(nomPersonne).filter(n=>n&&n!=='—'); const cj=conjointLocataire(bail); if(cj) L.push(cj.nom); return L; }
/* Mise en demeure de payer la plus ancienne : sa réception fait courir les intérêts au taux légal (articles 1231-6 et 1344-1 du code civil) */
function miseEnDemeureRef(bail){ return STATE.docs.filter(d=>d.bailId===bail.id && d.type==='mise_en_demeure').sort((a,b)=>(a.createdAt||'').localeCompare(b.createdAt||''))[0]||null; }
function interetsTxt(bail){ const md=miseEnDemeureRef(bail); if(!md) return '';
  return md.recuLe ? 'Mise en demeure de payer reçue le '+fdate(md.recuLe)+' : point de départ des intérêts au taux légal sur les sommes qu\'elle réclamait (articles 1231-6 et 1344-1 du code civil).'
    : 'Mise en demeure de payer du '+fdate(md.createdAt)+' : sa date de réception, à noter dans la fenêtre « Envoyer », fait courir les intérêts au taux légal (articles 1231-6 et 1344-1 du code civil).'; }
/* Fiche des parties jointe à la saisine du commissaire de justice (audit H5) */
function ficheParties(x){
  const b=x.bail, t=todayISO(), adr=adresseLogementComplete(x.bien);
  const row=(l,v)=>v?`<tr><th>${l}</th><td>${v}</td></tr>`:'';
  const naiss=p=>p.dateNaissance||p.lieuNaissance ? [p.dateNaissance?'le '+fdate(p.dateNaissance):'', p.lieuNaissance?'à '+esc(p.lieuNaissance):''].filter(Boolean).join(' ') : '<i>non communiqué</i>';
  const pers=(p, qual, adresse, extra)=>`<h3>${esc(nomPersonne(p))} <small>— ${qual}</small></h3><table class="kv">${row('Adresse', esc(adresse||adr))}${row('Né(e)', naiss(p))}${row('Téléphone', esc(p.tel||''))}${row('E-mail', esc(p.email||''))}${row('Employeur', esc(p.employeur||''))}${extra||''}</table>`;
  const locs=b.locataires||[]; const contrat=STATE.docs.some(d=>d.bailId===b.id && d.type==='contrat_bail');
  const sortis=(b.locatairesSortis||[]).filter(s=>s.solidariteJusquau);
  const cj=conjointLocataire(b);
  const cautions=(x.garants||[]).map((g,i)=>({g,i})).filter(o=>o.g.type==='personne');
  const engagement=i=>{ const a=STATE.docs.filter(d=>d.bailId===b.id && d.type==='acte_caution' && String((d.data||{}).garant)===String(i)).pop(); if(!a) return row('Engagement','<i>acte de cautionnement à joindre</i>'); const d=a.data||{};
    return row('Engagement', (d.solidaire!==false?'Caution solidaire':'Caution simple')+(num(d.plafond)>0?', dans la limite de '+eur(d.plafond):'')+(d.duree==='indeterminee'?', durée indéterminée':d.dateFin?', jusqu\'au '+fdate(d.dateFin):'')+' (acte du '+fdate(a.createdAt)+')'); };
  return `<div class="docsheet">${papier(x,{nature:'Fiche des parties'})}<h1>Fiche des parties</h1><p class="small">Établie le ${fdate(t)} pour l'étude. Logement : ${esc(adr)}.</p>
    <h2>Bailleur</h2><p>${esc(nomBailleur(x.bl))}${x.bl.type==='indivision'&&indivisairesListe(x.bl).length?' — indivisaires : '+indivisairesListe(x.bl).map(esc).join(', '):''}<br>${esc(adresseBailleur(x.bl))}${x.bl.tel?' · '+esc(x.bl.tel):''}${x.bl.email?' · '+esc(x.bl.email):''}</p>
    <h2>${locs.length>1?'Locataires':'Locataire'}</h2>${locs.map(l=>pers(l, 'locataire'+(b.dateDebut?' depuis le '+fdate(b.dateDebut):''))).join('')}
    ${locs.length>1?`<p>${contrat?'Le bail prévoit que les locataires sont tenus <b>solidairement et indivisiblement</b>.':'Plusieurs locataires : <b>clause de solidarité à vérifier dans le bail</b>.'}</p>`:''}
    ${cj?pers({nom:cj.nom}, (cj.lien==='pacs'?'partenaire de PACS':'conjoint(e)')+' d\'un locataire, cotitulaire du bail (article 1751 du code civil)', cj.adresse):''}
    ${sortis.length?'<h2>Anciens colocataires</h2>'+sortis.map(s=>pers(s, 'parti le '+fdate(s.sortiLe), s.adresseNouvelle||'<i>adresse à rechercher</i>', row('Solidarité', (s.solidariteJusquau>=t?'tenu(e) solidairement jusqu\'au ':'solidarité éteinte le ')+fdate(s.solidariteJusquau)+' (article 8-1 de la loi du 6 juillet 1989)'))).join(''):''}
    ${cautions.length?'<h2>Cautions</h2>'+cautions.map(o=>pers(o.g, 'caution', o.g.adresse||'<i>adresse à compléter</i>', engagement(o.i))).join(''):''}
    <h2>Bail</h2><table class="kv">${row('Type', esc((TYPES_BAIL[b.type]||{l:'Bail'}).l))}${row('Signé le', fdate(b.dateSignature||b.dateDebut))}${row('Loyer et charges', eur(totalMensuel(b))+' par mois')}${row('Dépôt de garantie', num(b.depot)>0?eur(b.depot):'')}${row('Aide au logement', b.aplTiersPayant?'versée au bailleur (tiers payant)'+(b.numAllocataire?', allocataire n° '+esc(b.numAllocataire):''):'')}${row('Mise en demeure', esc(interetsTxt(b)))}</table></div>`;
}
/* Congé pour motif légitime : des faits datés, et les reproches déjà adressés par écrit */
function aDesDates(t){ return /\b\d{1,2}[\/.\-]\d{1,2}|\b(1er|\d{1,2}) (janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre)|(janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre) \d{4}|\b(19|20)\d{2}\b/i.test(String(t||'')); }
function courriersReproches(bail){ const T={relance:'relance',mise_en_demeure:'mise en demeure de payer',troubles_voisinage:'mise en demeure pour troubles de voisinage',manquement:'mise en demeure pour manquement au bail',demande_assurance:'demande d\'attestation d\'assurance'};
  return STATE.docs.filter(z=>z.bailId===bail.id && T[z.type]).sort((a,b)=>(a.createdAt||'').localeCompare(b.createdAt||'')).map(z=>({l:T[z.type], date:z.recuLe||z.createdAt})); }
function detailChargesHtml(bail, montantCharges){
  const det=detailCharges(bail); const tot=det.reduce((s,l)=>s+num(l.montant),0);
  if(!det.length || !(tot>0) || !(num(montantCharges)>0)) return '';
  const k=num(montantCharges)/tot;
  return '<p class="small">Détail des charges : '+det.map(l=>esc(natureCharge(l.nature).l.toLowerCase())+' '+eur(r2(num(l.montant)*k))).join(' ; ')+'.</p>';
}
/* Tiers payant : la part de l'aide au logement encore attendue de la CAF/MSA n'est jamais réclamée au locataire */
function detteLoc(c){ const v=c.reclamable!==undefined?c.reclamable:c.soldeLocataire; return v>0.005 ? v : ''; }
function detteClauseLoc(c){ return c.detteClause>0.005 ? c.detteClause : ''; }
function horsCaf(bail){ const c=compteLocatif(bail); return c.cafAttendue>0.01 ? ', hors '+eur(c.cafAttendue)+' d\'aide au logement attendue, versée directement au bailleur par la CAF/MSA' : ''; }
/* C3 — diagnostics à remettre selon le logement (année de construction, installations) */
function annexesDiagnostics(bien, bail){
  const an=num(bien.anneeConstruction), dg=bien.diagnostics||{}, pc=bien.parcours||{}, ref=+String((bail&&(bail.dateSignature||bail.dateDebut))||todayISO()).slice(0,4), out=[];
  if(dg.crep || !an || an<1949) out.push('Constat de risque d\'exposition au plomb (CREP)'+(an?'':' (si l\'immeuble date d\'avant 1949)'));
  if(dg.elec || (!pc.elecRecent && (!an || an<=ref-15))) out.push('État de l\'installation intérieure d\'électricité'+(dg.elec||an?'':' (si elle a plus de 15 ans)'));
  if(dg.gaz || (/gaz/i.test(bien.chauffageDetail||'') && !pc.pasDeGaz)) out.push('État de l\'installation intérieure de gaz');
  if(dg.bruit) out.push('Diagnostic bruit (zone de bruit d\'aérodrome)');
  if(dg.amiante || (an && an<1997)) out.push('Repérage amiante des parties privatives (DAPP) : tenu à disposition');
  if(bien.permisLouer) out.push('Autorisation ou récépissé de déclaration de mise en location (permis de louer)');
  return out;
}
function deMois(mk){ const m=monthLabel(mk); return (/^[aeiouyéèêàâîôûh]/i.test(m)?'d\'':'de ')+m; }
function avisCalc(x,d){ const l=etatMois(x.bail,d.mois)||echeancesBail(x.bail, monthLast(d.mois)).find(e=>e.key===d.mois)||{};
  const c=compteLocatif(x.bail, addDays(l.due||monthFirst(d.mois),-1)); const apl=x.bail.aplTiersPayant ? num(x.bail.aplMontant) : 0;
  const solde = (d.soldeAnterieur!==undefined && String(d.soldeAnterieur).trim()!=='') ? num(d.soldeAnterieur) : (apl && c.solde>0 ? c.soldeLocataire : c.solde);
  return {l, apl, solde, total:r2(num(l.montant)-apl+(solde||0))}; }
/* Colocataires sortis encore tenus solidairement (article 8-1) : ils sont informés des impayés */
function solidairesSortis(bail){ const t=todayISO(); return (bail.locatairesSortis||[]).filter(s=>s.solidariteJusquau && s.solidariteJusquau>=t); }
function champCopieSortis(x){ const s=solidairesSortis(x.bail); return s.length ? [{n:'copieSortis', l:'Adresser aussi une copie à '+s.map(nomPersonne).join(', ')+' (ancien colocataire encore solidaire)', t:'check', v:true}] : []; }
function copieSortisHtml(x,d){ const s=solidairesSortis(x.bail); if(!d.copieSortis || !s.length) return ''; return '<p class="small">Copie adressée à '+s.map(p=>esc(nomPersonne(p))+', solidaire jusqu\'au '+fdate(p.solidariteJusquau)).join(' ; ')+' (article 8-1 de la loi du 6 juillet 1989).</p>'; }
function periodeTxt(p){ return String(p||'').trim() ? ' ('+esc(String(p).trim())+')' : ''; }
function infoCaf(c, clause){ const L=[];
  if(c.cafAttendue>0.01) L.push('Montant hors '+eur(c.cafAttendue)+' d\'aide CAF/MSA attendue : cette part vous est versée directement et ne peut pas être réclamée au locataire.');
  if(c.prescrit>0.01) L.push('<b>'+eur(c.prescrit)+' ne sont pas comptés</b> : ils correspondent à des échéances antérieures au '+fdate(c.limitePrescription)+', prescrites si le locataire ou la caution l\'invoque (article 7-1 de la loi du 6 juillet 1989, '+R('prescriptionLoyers')+' ans).');
  if(c.fraisProcedure>0.01) L.push('<b>'+eur(c.fraisProcedure)+' de frais de commissaire de justice ou de procédure ne sont pas réclamés au locataire</b> : sans décision du juge, ils restent à votre charge (article L111-8 du code des procédures civiles d\'exécution). Demandez-les au juge, qui les met d\'habitude à la charge du locataire au titre des dépens.');
  if(clause && c.nonLocatif>0.01) L.push('<b>'+eur(c.nonLocatif)+' de sommes autres que le loyer et les charges</b> (réparations, frais…) figurent à part : la clause résolutoire ne joue que pour le loyer, les charges et le dépôt de garantie (article 24).');
  return L.length ? [{n:'infoCaf', t:'info', l:L.join('<br>')}] : []; }
function tableau(rows, foot){ return `<table>${rows.map(r=>`<tr><td>${r[0]}</td><td class="num">${r[1]}</td></tr>`).join('')}${foot?`<tr class="tot"><td>${foot[0]}</td><td class="num">${foot[1]}</td></tr>`:''}</table>`; }
function sigrow(a,b){ return `<div class="sigrow"><div class="sigbox">${a}<div class="line">Signature précédée de « Lu et approuvé »</div></div><div class="sigbox">${b}<div class="line">Signature précédée de « Lu et approuvé »</div></div></div>`; }
function moisOptions(bail, n){
  const out=[]; let mk=monthKey(addMonths(todayISO(),1));
  for(let i=0;i<(n||24);i++){ if(bail.dateDebut && mk<monthKey(bail.dateDebut)) break; out.push([mk, monthLabelCap(mk)]); mk=prevMonthKey(mk); }
  return out;
}

/* =====================================================================================
   CONTRAT DE BAIL (contrat type — décret 2015-587 modifié par le décret 2026-596)
   ===================================================================================== */
function genBail(x){
  const {bail,bien,bl,locs}=x; const meuble=estMeuble(bail); const T=TYPES_BAIL[bail.type];
  const ver=R('contratType', bail.dateSignature||bail.dateDebut||todayISO());
  const loyer=num(bail.loyerHC), ch=num(bail.charges);
  const dpe=bien.dpe||{}; const dg=bien.diagnostics||{};
  const ech=echeanceBail(bail, bail.dateDebut);
  const duree = bail.type==='vide' ? (bail.dureeReduite? `${bail.dureeMois} mois (durée réduite, article 11 de la loi du 6 juillet 1989). Événement justifiant la reprise : ${esc(bail.motifDureeReduite)}. Le bailleur confirmera la réalisation de cet événement au moins deux mois avant le terme.` : `${dureeLegale(bail)/12} ans, renouvelable par tacite reconduction`)
    : bail.type==='meuble' ? '1 an, renouvelable par tacite reconduction'
    : bail.type==='etudiant' ? '9 mois. Le bail n\'est pas reconduit tacitement : il prend fin à son terme'
    : `${bail.dureeMois} mois (bail mobilité, non renouvelable et non reconductible)`;
  const prem = echeancesBail(Object.assign({}, bail, {statut:'actif'}), bail.dateDebut)[0];
  const multi = locs.length>1;
  const enc=bien.encadrement||{};
  const annexes=[
    'Dossier de diagnostic technique : DPE'+(dg.crep||num(bien.anneeConstruction)&&num(bien.anneeConstruction)<1949?', constat de risque d\'exposition au plomb':'')+(dg.elec?', état de l\'installation électrique':'')+(dg.gaz?', état de l\'installation de gaz':'')+', état des risques et pollutions'+(dg.bruit?', diagnostic bruit':''),
    'Notice d\'information relative aux droits et obligations des locataires et des bailleurs ('+(R('noticeInformation', bail.dateSignature||bail.dateDebut||todayISO())||'arrêté du 29 mai 2015, JO du 31 mai 2015')+')',
    'État des lieux d\'entrée'+(meuble?' et inventaire détaillé du mobilier':''),
    bien.regime==='copro'?'Extraits du règlement de copropriété concernant la destination de l\'immeuble, la jouissance et l\'usage des parties privatives et communes, et la quote-part des charges':null,
    (bail.garants||[]).some(g=>g.type==='personne')?'Acte(s) de cautionnement':null,
    enc.actif?'Référence aux loyers de référence (encadrement)':null,
    bien.permisLouer?'Autorisation préalable ou récépissé de déclaration de mise en location':null,
    bail.type==='vide' || bail.type==='meuble' ? 'Grille de vétusté (si convenue entre les parties)' : null,
    'Attestation d\'assurance du locataire contre les risques locatifs (à fournir à la remise des clés)'
  ].filter(Boolean);
  return `<div class="docsheet bail">${papier(x,{nature:'Contrat de location', ref:bail.ref||x._ref, cartouche:false, paraphe:true, date:false})}
  <h1 class="center">Contrat de location<br><small>${meuble?'Logement meublé':'Logement nu'} — usage de résidence principale${bail.type==='mobilite'?' — BAIL MOBILITÉ':''}${bail.type==='etudiant'?' — location à un étudiant (9 mois)':''}</small></h1>
  <p class="small center">Soumis au titre Ier${meuble?' bis':''}${bail.type==='mobilite'?' ter':''} de la loi n° 89-462 du 6 juillet 1989 tendant à améliorer les rapports locatifs. Établi selon le contrat type défini par le décret n° 2015-587 du 29 mai 2015${ver==='2026-10'?', dans sa rédaction issue du décret n° 2026-596 du 6 juillet 2026':''}.</p>
  <p class="small">Modalités d'application du contrat : le régime de droit commun en matière de baux d'habitation est défini principalement par la loi n° 89-462 du 6 juillet 1989. L'ensemble de ces dispositions étant d'ordre public, elles s'imposent aux parties qui, en principe, ne peuvent pas y renoncer.</p>

  <h2>I. Désignation des parties</h2>
  <p>Le présent contrat est conclu entre les soussignés :</p>
  <p><b>Le bailleur :</b> ${esc(nomBailleur(bl))}${bl.type==='indivision'&&(bl.indivisaires||'').trim()?' — en indivision : '+esc(bl.indivisaires.split('\n').map(s=>s.trim()).filter(Boolean).join(', '))+', propriétaires indivis, tenus solidairement':''}${bl.type==='physique'||bl.type==='indivision'?', personne(s) physique(s)':bl.type==='sci'?', société civile immobilière familiale':', personne morale'}${bl.siret?' (SIREN '+esc(bl.siret)+')':''}${(bl.type==='sci'||bl.type==='morale')&&bl.representant?', représentée par '+esc(bl.representant):''}, domicilié(e) ${esc(adresseBailleur(bl))}${bl.email?', courriel : '+esc(bl.email):''}${ver==='2026-10'&&bl.tel?', téléphone portable : '+esc(bl.tel):''}.${bien.usufruit?` Le bailleur agit en qualité d'usufruitier du logement${bien.nuProprietaire?", dont la nue-propriété appartient à "+esc(bien.nuProprietaire):""} (bail consenti dans la limite de l'article 595 du code civil).`:""}<br>Le bail est conclu directement entre les parties, sans mandataire ni intermédiaire.</p>
  <p><b>${multi?'Les locataires':'Le locataire'} :</b> ${locs.map(l=>`${esc(nomPersonne(l))}${l.email?', courriel : '+esc(l.email):''}${ver==='2026-10'&&l.tel?', téléphone portable : '+esc(l.tel):''}`).join(' ; ')}.</p>
  <p>Désigné(s) ci-après « le locataire ».</p>

  <h2>II. Objet du contrat</h2>
  <p>Le présent contrat a pour objet la location d'un logement ainsi déterminé :</p>
  <h3>A. Consistance du logement</h3>
  <table>
    <tr><td>Localisation</td><td>${esc(adresseBien(x.bien))}${bien.etage?', étage : '+esc(bien.etage):''}${bien.porte?', porte : '+esc(bien.porte):''}</td></tr>
    <tr><td>Type d'habitat</td><td>${bien.type==='Maison'?'Individuel':'Immeuble collectif'} — ${esc(bien.type||'')}</td></tr>
    <tr><td>Régime juridique de l'immeuble</td><td>${bien.regime==='copro'?'Copropriété':'Mono-propriété'}</td></tr>
    <tr><td>Période de construction</td><td>${esc(bien.anneeConstruction||'—')}</td></tr>
    <tr><td>Surface habitable</td><td>${esc(bien.surface||'—')} m²</td></tr>
    <tr><td>Nombre de pièces principales</td><td>${esc(bien.pieces||'—')}</td></tr>
    <tr><td>Autres parties du logement</td><td>${esc(bien.autresParties||'Néant')}</td></tr>
    <tr><td>Éléments d'équipement</td><td>${esc(bien.equipements||'Cuisine, salle d\'eau, WC')}</td></tr>
    <tr><td>Production de chauffage</td><td>${esc(bien.chauffage==='collectif'?'Collective':'Individuelle')}${bien.chauffageDetail?' — '+esc(bien.chauffageDetail):''}${bien.chauffage==='collectif'?' (répartition : '+esc(bien.repartitionChauffage||'selon tantièmes')+')':''}</td></tr>
    <tr><td>Production d'eau chaude sanitaire</td><td>${esc(bien.eauChaude==='collectif'?'Collective':'Individuelle')}</td></tr>
    <tr><td>Performance énergétique (DPE)</td><td>Classe énergie <b>${esc(dpe.classe||'—')}</b>${dpe.ges?', classe climat '+esc(dpe.ges):''}${dg.dpe?' — DPE du '+fdateCourt(dg.dpe):''}</td></tr>
    <tr><td>Dépenses annuelles d'énergie estimées</td><td>${dpe.coutMin||dpe.coutMax?`Entre ${eur0(dpe.coutMin)} et ${eur0(dpe.coutMax)} par an (prix de l'énergie indexés au ${/^\d{4}$/.test(String(dpe.anneeRef||'').trim())?'1er janvier '+String(dpe.anneeRef).trim():esc(dpe.anneeRef||'1er janvier de l\'année de référence du DPE')}), pour un usage standard`:'Montant indiqué dans le DPE annexé'}</td></tr>
  </table>
  <h3>B. Destination des locaux</h3><p>${bail.usageMixte?'Usage mixte professionnel et d\'habitation.':'Usage d\'habitation exclusivement.'} Le logement constitue la résidence principale du locataire.</p>${bien.servitudeRP?'<p>Servitude de résidence principale : le logement objet du présent contrat est soumis à l\'obligation prévue à l\'article L. 151-14-1 du code de l\'urbanisme ; il est à usage exclusif de résidence principale, au sens de l\'article 2 de la loi du 6 juillet 1989 susmentionnée.</p>':''}
  <h3>C. Locaux et équipements accessoires à usage privatif</h3><p>${esc(bien.annexes||'Néant')}</p>
  <h3>D. Parties et équipements communs</h3><p>${esc(bien.partiesCommunes||(bien.regime==='copro'?'Accès aux parties communes de l\'immeuble selon le règlement de copropriété':'Néant'))}</p>
  <h3>E. Équipements d'accès aux technologies de l'information et de la communication</h3><p>${esc(bien.tic||'Raccordement au réseau téléphonique / fibre selon desserte de l\'immeuble')}</p>

  <h2>III. Date de prise d'effet et durée du contrat</h2>
  <p>Date de prise d'effet : <b>${fdate(bail.dateDebut)}</b>.<br>Durée du contrat : ${duree}.${ech&&!reconductible(bail)?' Terme : '+fdate(ech)+'.':''}</p>
  ${bail.type==='mobilite'?`<p>Le locataire justifie, à la date de prise d'effet, être <b>${esc(bail.motifMobilite)}</b> (article 25-12 de la loi du 6 juillet 1989). Le bail mobilité ne peut être ni renouvelé ni reconduit ; sa durée peut être modifiée une fois par avenant sans que la durée totale excède dix mois. Si, au terme, les parties concluent un nouveau bail portant sur le même logement, ce nouveau bail est soumis au titre Ier bis.</p>`:''}
  <p>Le locataire peut mettre fin au bail à tout moment, après avoir donné congé, avec un préavis ${bail.type==='vide'?(bien.zoneTendue?'d\'un mois, le logement étant situé en zone tendue (article 15 de la loi)':'de trois mois, réduit à un mois dans les cas prévus à l\'article 15 de la loi (mutation, perte d\'emploi, raisons de santé, RSA ou AAH, logement social…)'):'d\'un mois'}. ${reconductible(bail)?`Le bailleur peut donner congé pour la fin du bail, avec un préavis de ${bail.type==='vide'?'six':'trois'} mois, uniquement pour reprendre le logement, le vendre${bail.type==='meuble'?'':' (avec droit de préemption du locataire)'} ou pour un motif légitime et sérieux.`:''}</p>

  <h2>IV. Conditions financières</h2>
  <h3>A. Loyer</h3>
  <p>Montant du loyer mensuel : <b>${eur(loyer)}</b> hors charges${num(bail.complementLoyer)>0?`, dont un complément de loyer de ${eur(bail.complementLoyer)} justifié par : ${esc(bail.complementMotif)}`:''}.</p>
  ${bien.zoneTendue?`<p>Le logement est situé dans une zone d'urbanisation continue de plus de 50 000 habitants où s'applique le décret fixant annuellement le montant maximum d'évolution des loyers à la relocation.</p>`:''}
  ${enc.actif?`<p>Le loyer est soumis à l'encadrement : ${num(enc.loyerRef)&&num(enc.loyerRefMaj)?`loyer de référence ${eur(enc.loyerRef)}/m², loyer de référence majoré ${eur(enc.loyerRefMaj)}/m² (soit ${eur(r2(num(enc.loyerRefMaj)*num(bien.surface)))} pour ${esc(bien.surface)} m²)`:'loyer de référence ________ €/m², loyer de référence majoré ________ €/m² (à compléter avant signature)'}.</p>`:''}
  ${num(bail.dernierLoyer)?`<p>Informations relatives au loyer du dernier locataire : montant du dernier loyer acquitté ${eur(bail.dernierLoyer)}${bail.dernierLoyerDate?', versé le '+fdate(bail.dernierLoyerDate):''}${bail.derniereRevisionPrec?', date de la dernière révision : '+fdate(bail.derniereRevisionPrec):''}.</p>`:(bail.sansLocatairePrecedent?'<p>Informations relatives au loyer du dernier locataire : sans objet, le logement n\'a pas été loué au cours des dix-huit derniers mois.</p>':(x.bien.zoneTendue?'<p>Informations relatives au loyer du dernier locataire : montant du dernier loyer acquitté ____________ €, versé le ____________, date de la dernière révision ____________.</p>':''))}
  ${bail.type!=='mobilite' && bail.revision!==false?`<p>Révision du loyer : le loyer sera révisé chaque année à la date anniversaire du contrat${bail.dateRevisionBase&&bail.dateRevisionBase!==bail.dateDebut?' (le '+fdate(bail.dateRevisionBase).replace(/ \d{4}$/,'')+')':''}, en fonction de la variation de l'indice de référence des loyers (IRL) publié par l'INSEE${irlZoneCp(bien.cp)!=='metropole'?' — '+IRL_NOM[irlZoneCp(bien.cp)]+', applicable à ce logement':''}. Trimestre de référence : <b>${trimestreLabel((bail.irl||{}).trimestre)}</b>${(bail.irl||{}).valeur?' (valeur '+String(bail.irl.valeur).replace('.',',')+')':''}. ${['F','G'].includes(dpeClasse(bien))?'Le logement étant classé '+dpeClasse(bien)+', le loyer ne peut faire l\'objet d\'aucune révision tant que cette classe n\'est pas améliorée.':''}</p>`:'<p>Le loyer n\'est pas révisable en cours de bail.</p>'}
  <h3>B. Charges récupérables</h3>
  <p>${bail.chargesType==='forfait'?`Forfait de charges : <b>${eur(ch)}</b> par mois. Il ne donne lieu à aucune régularisation${bail.type!=='mobilite'?' et peut être révisé chaque année dans les mêmes conditions que le loyer':''}.`:`Provision sur charges : <b>${eur(ch)}</b> par mois. Elle fait l'objet d'une régularisation annuelle : un mois avant, le bailleur communique le décompte par nature de charges et, en copropriété, le mode de répartition ; les pièces justificatives sont tenues à disposition du locataire pendant six mois.`}</p>
  ${detailCharges(bail).length?`<p>Estimation des charges par nature (montants mensuels) : ${detailCharges(bail).map(l=>esc(natureCharge(l.nature).l.toLowerCase())+' '+eur(l.montant)).join(' ; ')}.</p>`:''}
  ${bail.chargesType!=='forfait'?`<p>Charges récupérables au sens du décret n° 87-713 du 26 août 1987 (liste limitative).${bien.regime==='copro'?' Répartition entre copropriétaires selon les tantièmes du règlement de copropriété.':''}</p>`:''}
  <h3>C. Modalités de paiement</h3>
  <table>
    <tr><td>Périodicité</td><td>Mensuelle, ${bail.terme==='echu'?'à terme échu':'à terme à échoir (d\'avance)'}</td></tr>
    <tr><td>Date de paiement</td><td>Le ${esc(bail.jourPaiement||1)} de chaque mois</td></tr>
    <tr><td>Mode de paiement</td><td>${esc(bail.modePaiement||'Virement')}${bail.iban?' — '+esc(bail.iban):''}</td></tr>
    <tr><td>Montant mensuel total</td><td><b>${eur(loyer+ch)}</b> (loyer ${eur(loyer)} + charges ${eur(ch)})</td></tr>
    ${prem && prem.prorata<1?`<tr><td>Première échéance (prorata)</td><td>${eur(prem.montant)} pour la période du ${fdate(prem.debut)} au ${fdate(prem.fin)}</td></tr>`:''}
  </table>
  <p>Le bailleur remet gratuitement une quittance au locataire qui en fait la demande. Aucuns frais d'envoi ou de quittance ne peuvent être exigés.</p>

  <h2>V. Travaux</h2>
  <p>Travaux d'amélioration ou de mise en conformité effectués depuis la fin du dernier contrat ou le dernier renouvellement : ${esc(bail.travauxDepuis||'néant')}.</p>
  ${bail.travauxBailleur?`<p>Travaux à la charge du bailleur convenus en cours de bail : ${esc(bail.travauxBailleur)}.</p>`:''}

  <h2>VI. Garanties</h2>
  <p>${bail.type==='mobilite'?'Aucun dépôt de garantie ne peut être exigé (article 25-17 de la loi). ':`Dépôt de garantie : <b>${eur(bail.depot)}</b>, soit au plus ${bail.type==='vide'?'un mois':'deux mois'} de loyer hors charges. Il ne porte pas intérêt et ne peut être révisé. Il est restitué dans un délai d'un mois à compter de la remise des clés si l'état des lieux de sortie est conforme à l'état des lieux d'entrée, de deux mois dans le cas contraire, déduction faite des sommes restant dues et dûment justifiées. À défaut, le montant dû est majoré de 10 % du loyer mensuel hors charges pour chaque période mensuelle commencée en retard. `}
  ${(bail.garants||[]).length?'Garantie(s) : '+(bail.garants||[]).map(g=>g.type==='visale'?'garantie Visale (Action Logement)'+(g.visa?' — visa n° '+esc(g.visa):''):g.type==='personne'?'cautionnement de '+esc(nomPersonne(g))+' (acte séparé annexé)':esc(g.libelle||'autre garantie')).join(' ; ')+'.':''}</p>

  <h2>VII. Clause de solidarité</h2>
  ${multi?`<p>Les locataires sont tenus solidairement et indivisiblement de l'exécution des obligations du présent contrat. En cas de départ de l'un d'eux, sa solidarité (et celle de la personne qui s'est portée caution pour lui) cesse lorsqu'un nouveau colocataire figure au bail ou, à défaut, à l'expiration d'un délai de six mois après la date d'effet de son congé.</p>`:'<p>Sans objet (un seul locataire).</p>'}

  <h2>VIII. Clause résolutoire</h2>
  <p>Le contrat de location est résilié de plein droit pour défaut de paiement du loyer ou des charges aux termes convenus${bail.type==='mobilite'?'':' ou pour non versement du dépôt de garantie'}. La clause de résiliation de plein droit ne produit effet que ${delaiCommandement(bail).txt} après la date d'un commandement de payer demeuré infructueux.</p>
  <p>Modalités de résiliation de plein droit du contrat pour des motifs autres que le défaut de paiement du loyer ou des charges${bail.type==='mobilite'?'':' ou le non versement du dépôt de garantie'} : le contrat est également résilié de plein droit pour la non-souscription d'une assurance des risques locatifs, la clause ne produisant effet qu'un mois après commandement demeuré infructueux, et pour le non-respect de l'obligation d'user paisiblement des locaux loués, résultant de troubles de voisinage constatés par une décision de justice passée en force de chose jugée${bien.servitudeRP?" ; ainsi que, le logement étant soumis à l'obligation prévue à l'article L. 151-14-1 du code de l'urbanisme, pour le non-respect de l'obligation de l'occuper exclusivement à titre de résidence principale. Dans ce dernier cas, la clause ne peut produire effet qu'à l'expiration d'un délai de mise en demeure fixé par le maire conformément au II de l'article L. 481-4 du code de l'urbanisme":''}.</p>

  <h2>IX. Honoraires de location</h2>
  <p>Le bail étant conclu sans intermédiaire, aucun honoraire n'est dû par le locataire.</p>

  <h2>X. Autres conditions particulières</h2>
  <p>${esc(bail.conditionsParticulieres||'Néant.')}</p>
  ${bail.type!=='mobilite'?`<p>Visites : en cas de congé ou de mise en vente, le locataire laisse visiter le logement, sur rendez-vous convenu à l'avance, dans la limite de deux heures par jour ouvrable (hors dimanches et jours fériés), conformément à l'article 4 a) de la loi du 6 juillet 1989.</p>`:''}
  <p>Transmission dématérialisée : ${bail.accordDemat?`le locataire accepte expressément de recevoir ses quittances et avis d'échéance par courrier électronique${(bail.locataires||[]).some(l=>l.email)?' à l\'adresse indiquée ci-dessus':''} (article 21 de la loi du 6 juillet 1989). Il peut revenir sur cet accord à tout moment, sur simple demande.`:'les quittances et avis d\'échéance sont remis sur papier. Ils ne peuvent être transmis par courrier électronique qu\'avec l\'accord exprès du locataire (article 21 de la loi du 6 juillet 1989).'}</p>
  <p class="small">Le locataire est tenu de s'assurer contre les risques locatifs et d'en justifier lors de la remise des clés puis chaque année. ${meuble?'':'À défaut, le bailleur peut, un mois après une mise en demeure restée sans effet, souscrire une assurance pour le compte du locataire et en récupérer le montant majoré de 10 % au plus. '}Sont réputées non écrites les clauses interdites par l'article 4 de la loi du 6 juillet 1989 (pénalités de retard, frais de relance, prélèvement automatique imposé, interdiction d'héberger ses proches, responsabilité collective, etc.).</p>

  <p class="small">Détecteur de fumée : le logement est équipé d'au moins un détecteur avertisseur autonome de fumée (DAAF) normalisé, installé par le bailleur ; ${meuble?'le bailleur en assure l\'entretien et le remplacement (location meublée)':'le locataire en assure l\'entretien et le remplacement des piles'} (articles R. 142-1 et suivants du code de la construction et de l'habitation).</p>
  <p class="small">Données personnelles : les informations recueillies pour la conclusion et la gestion du bail sont utilisées par le bailleur pour l'exécution du contrat et le respect de ses obligations légales (quittances, déclarations fiscales). Elles sont conservées pendant la durée du bail puis le temps des prescriptions légales (trois ans, six ans pour les pièces comptables). Le locataire dispose d'un droit d'accès, de rectification et d'effacement auprès du bailleur, et peut saisir la CNIL.</p>

  <h2>XI. Annexes</h2>
  <ul>${annexes.map(a=>'<li>'+esc(a)+'</li>').join('')}</ul>

  <p>Fait à ${esc(villeSignature(x))}, le ${fdate(bail.dateSignature||todayISO())}, en ${locs.length+1} exemplaires originaux, dont un remis à chaque partie qui le reconnaît.</p>
  <div class="sigrow multi">
    ${(bl.type==='indivision' && (bl.indivisaires||'').trim() ? bl.indivisaires.split('\n').map(s=>s.trim()).filter(Boolean) : ['Le bailleur\n'+nomBailleur(bl)]).map(n=>`<div class="sigbox">${esc(n).replace('\n','<br>')}<div class="line">Signature précédée de « Lu et approuvé »</div></div>`).join('')}
    ${locs.map(l=>`<div class="sigbox">Le locataire<br>${esc(nomPersonne(l))}<div class="line">Signature précédée de « Lu et approuvé »</div></div>`).join('')}
  </div>
  <div class="legal">Chaque page doit être paraphée par toutes les parties. Ce contrat reprend la structure et les mentions du contrat type réglementaire ; la rédaction officielle du modèle est consultable sur Légifrance (décret n° 2015-587 et ses annexes). En cas de doute, l'ADIL de votre département vous conseille gratuitement.</div>
  </div>`;
}

/* ---- Acte de cautionnement (article 22-1 de la loi du 6 juillet 1989) ---- */
// Montant en toutes lettres (orthographe traditionnelle), exigé par l'article 2297 du Code civil.
function nombreEnLettres(n){
  n=Math.floor(Math.abs(num(n)));
  const U=['zéro','un','deux','trois','quatre','cinq','six','sept','huit','neuf','dix','onze','douze','treize','quatorze','quinze','seize'];
  const D={2:'vingt',3:'trente',4:'quarante',5:'cinquante',6:'soixante'};
  const sous100=(k,fin)=>{ if(k<17) return U[k]; if(k<20) return 'dix-'+U[k-10];
    const d=Math.floor(k/10), u=k%10;
    if(d===7||d===9){ const base=d===7?'soixante':'quatre-vingt'; const r=k-(d===7?60:80); return base+(r===11&&d===7?' et ':'-')+sous100(r); }
    if(d===8) return u?'quatre-vingt-'+U[u]:'quatre-vingt'+(fin?'s':'');
    return D[d]+(u===0?'':u===1?' et un':'-'+U[u]); };
  const sous1000=(k,fin)=>{ const c=Math.floor(k/100), r=k%100; let s='';
    if(c) s=(c>1?U[c]+' ':'')+'cent'+(c>1&&!r&&fin?'s':'');
    if(r) s+=(s?' ':'')+sous100(r,fin);
    return s; };
  if(n===0) return 'zéro';
  const parts=[]; const mi=Math.floor(n/1e6), th=Math.floor(n%1e6/1000), r=n%1000;
  if(mi) parts.push(sous1000(mi,true)+' million'+(mi>1?'s':''));
  if(th) parts.push(th===1?'mille':sous1000(th,false)+' mille');
  if(r) parts.push(sous1000(r,true));
  return parts.join(' ');
}
function eurosEnLettres(v){
  const t=Math.round(num(v)*100), e=Math.floor(t/100), c=t%100;
  let s=nombreEnLettres(e)+(e%1e6===0&&e>0?' d\'euros':' euro'+(e>1?'s':''));
  if(c) s+=' et '+nombreEnLettres(c)+' centime'+(c>1?'s':'');
  return s;
}
function genCaution(x, d){
  const g=(x.garants||[])[num(d.garant)||0] || {};
  const {bail}=x; const loyer=num(bail.loyerHC), ch=num(bail.charges);
  const indet = d.duree==='indeterminee';
  const locs=bail.locataires||[]; const coloc=locs.length>1; const garanti=coloc ? nomPersonne(locs[num(d.pourLoc)||0]||locs[0]) : nomsLocataires(bail);
  return `<div class="docsheet bail">${papier(x,{nature:'Acte de cautionnement', paraphe:true, date:false})}
  <h1 class="center">Acte de cautionnement<br><small>${d.solidaire!==false?'Caution solidaire':'Caution simple'} — bail d'habitation</small></h1>
  <p><b>La caution :</b> ${esc(nomPersonne(g))}${g.dateNaissance?', née le '+fdate(g.dateNaissance):''}, demeurant ${esc(g.adresse||'—')}.</p>
  <p><b>Le bailleur (créancier) :</b> ${esc(nomBailleur(x.bl))}, ${esc(adresseBailleur(x.bl))}.</p>
  <p><b>${coloc?'Le colocataire garanti':'Le(s) locataire(s) garanti(s)'} :</b> ${esc(garanti)}${coloc?' (colocation avec '+esc(locs.filter((l,i)=>i!==(num(d.pourLoc)||0)).map(nomPersonne).join(', '))+')':''}.</p>
  <p><b>Le bail :</b> logement situé ${esc(adresseBien(x.bien))}, bail ${esc(TYPES_BAIL[bail.type].l.toLowerCase())} prenant effet le ${fdate(bail.dateDebut)}${bail.dateSignature?', signé le '+fdate(bail.dateSignature):''}.</p>
  <h2>Engagement</h2>
  <p>Je soussigné(e) ${esc(nomPersonne(g))} déclare me porter caution ${d.solidaire!==false?'solidaire, en renonçant aux bénéfices de discussion et de division,':''} pour le paiement du loyer, des charges, des réparations locatives et, le cas échéant, des indemnités d'occupation, frais de procédure et intérêts dus par ${coloc?esc(garanti)+', colocataire,':'le locataire'} au titre du bail désigné ci-dessus.</p>
  ${coloc?`<p><b>Colocation (article 8-1 VI de la loi du 6 juillet 1989) :</b> le présent engagement garantit les obligations de ${esc(garanti)}. Si ${esc(garanti)} donne congé, l'engagement de la caution prend fin à la date d'effet du congé dès lors qu'un nouveau colocataire figure au bail ; à défaut, au plus tard six mois après cette date.</p>`:''}
  <table>
    <tr><td>Montant du loyer mensuel à la signature</td><td class="num">${eur(loyer)}</td></tr>
    <tr><td>Charges mensuelles</td><td class="num">${eur(ch)}</td></tr>
    <tr><td>Conditions de révision du loyer</td><td>${bail.type==='mobilite'||bail.revision===false?'Loyer non révisable':'Révision annuelle à la date anniversaire selon l\'indice de référence des loyers (IRL) — trimestre de référence : '+trimestreLabel((bail.irl||{}).trimestre)}</td></tr>
    <tr><td>Montant maximal de l'engagement</td><td class="num"><b>${eur(d.plafond)}</b></td></tr>
    <tr><td>Durée de l'engagement</td><td>${indet?'Durée indéterminée':'Jusqu\'au '+fdate(d.dateFin)+' (durée déterminée)'}</td></tr>
  </table>
  <p>Je reconnais avoir parfaitement connaissance de la nature et de l'étendue de mon engagement, et avoir reçu un exemplaire du contrat de location.</p>
  <h2>Reproduction de l'avant-dernier alinéa de l'article 22-1 de la loi du 6 juillet 1989</h2>
  <p class="small">« Lorsque le cautionnement d'obligations résultant d'un contrat de location conclu en application du présent titre ne comporte aucune indication de durée ou lorsque la durée du cautionnement est stipulée indéterminée, la caution peut le résilier unilatéralement. La résiliation prend effet au terme du contrat de location, qu'il s'agisse du contrat initial ou d'un contrat reconduit ou renouvelé, au cours duquel le bailleur reçoit notification de la résiliation. »</p>
  <h2>Mention à recopier par la caution elle-même</h2>
  <p class="small">Article 2297 du Code civil et article 22-1 de la loi du 6 juillet 1989 : <b>à peine de nullité du cautionnement</b>, la caution écrit elle-même la mention ci-dessous (à la main, ou par une signature électronique qui garantit qu'elle en est l'auteur), avec le montant en chiffres et en toutes lettres. Le bailleur lui remet un exemplaire du bail.</p>
  <p class="cadre">« Je m'engage en qualité de caution à payer au bailleur, ${esc(nomBailleur(x.bl))}, ce que lui doit ${esc(garanti)} en cas de défaillance de sa part, dans la limite de la somme de ${eurosEnLettres(d.plafond)} (${eur(d.plafond)}) couvrant le paiement du principal et des accessoires, ${indet?'pour une durée indéterminée':'jusqu\'au '+fdate(d.dateFin)}.${d.solidaire!==false?' Je reconnais ne pouvoir exiger du bailleur qu\'il poursuive d\'abord le locataire ou qu\'il divise ses poursuites entre les cautions.':''} »</p>
  ${x.bien.gli?'<p class="small"><b>Rappel :</b> un bailleur assuré contre les loyers impayés ne peut exiger de caution, sauf si le locataire est étudiant ou apprenti.</p>':''}
  <p>Fait à ${esc(villeSignature(x))}, le ${fdate(d.date||todayISO())}, en deux exemplaires.</p>
  <div class="sigrow"><div class="sigbox">La caution<div class="line">Mention ci-dessus apposée par la caution elle-même, puis signature</div></div><div class="sigbox">Le bailleur<div class="line">Signature</div></div></div>
  </div>`;
}

/* ---- Récépissé de remise des annexes ---- */
function genRemiseAnnexes(x, d){
  const items = (d.items||'').split('\n').filter(Boolean);
  return `<div class="docsheet">${papier(x,{nature:'Récépissé', date:d.date})}
  <h1>Récépissé de remise des documents annexés au bail</h1>
  <p>${plu(x,'Je soussigné(e)','Nous soussignés')} ${esc(nomsLocataires(x.bail))}, ${plu(x,'locataire','locataires')} du logement situé ${esc(adresseBien(x.bien))}, ${plu(x,'reconnais','reconnaissons')} avoir reçu de ${esc(nomBailleur(x.bl))}, le ${fdate(d.date)}, les documents suivants :</p>
  <ul class="checks">${items.map(i=>'<li>☐ '+esc(i)+'</li>').join('')}</ul>
  <p>Ainsi que ${esc(d.cles||'les clés')}.</p>
  <div class="sigrow"><div class="sigbox">Le bailleur<div class="line">Signature</div></div><div class="sigbox">Le(s) locataire(s)<div class="line">Signature</div></div></div>
  </div>`;
}

/* ---- État des lieux (entrée / sortie, avec comparaison et photos) ---- */
function genEtatLieux(x, d, sens){
  const entree = sens==='sortie' ? STATE.docs.filter(o=>o.bailId===x.bail.id && o.type==='etat_lieux_entree').sort((a,b)=>b.createdAt.localeCompare(a.createdAt))[0] : null;
  const refEtat = (ri, label)=>{ if(!entree) return null; const r=(entree.data.rooms||[])[ri]; if(!r) return null; const it=(r.items||[]).find(i=>i.label===label); return it? it.etat : null; };
  const rooms=(d.rooms||[]).map((r,ri)=>{
    const rows=(r.items||[]).map(it=>{ const e0=refEtat(ri,it.label); const diff = e0 && e0!==it.etat;
      return `<tr${diff?' class="diff"':''}><td>${esc(it.label)}</td>${sens==='sortie'?`<td>${esc(e0||'—')}</td>`:''}<td>${esc(it.etat||'—')}</td><td>${esc(it.obs||'')}</td></tr>`; }).join('');
    const ph=[]; (r.items||[]).forEach(it=>(it.photos||[]).forEach(p=>ph.push({p, l:it.label})));
    return `<h3>${esc(r.name)}</h3><table><tr><th>Élément</th>${sens==='sortie'?'<th>À l\'entrée</th>':''}<th>${sens==='sortie'?'À la sortie':'État'}</th><th>Observations</th></tr>${rows||'<tr><td colspan="4">—</td></tr>'}</table>
      ${ph.length?`<div class="photogrid">${ph.map(o=>`<div class="photobox"><img data-ph="${esc(o.p)}" alt=""><div class="cap">${esc(o.l)}</div></div>`).join('')}</div>`:''}`;
  }).join('');
  const meuble=estMeuble(x.bail);
  const inv = meuble && d.inventaire ? `<h2>Inventaire et état du mobilier</h2><table><tr><th>Équipement</th><th>Qté</th><th>État</th><th>Observations</th></tr>${d.inventaire.map(i=>`<tr${i.entree&&i.entree!==i.etat?' class="diff"':''}><td>${esc(i.label)}${i.entree&&i.entree!==i.etat?' <small>(entrée : '+esc(i.entree)+')</small>':''}</td><td>${esc(i.qte||'')}</td><td>${esc(i.etat||'')}</td><td>${esc(i.obs||'')}</td></tr>`).join('')}</table>`:'';
  return `<div class="docsheet">${papier(x,{nature:sens==='sortie'?'État des lieux de sortie':'État des lieux d\'entrée', paraphe:true, date:d.date})}
  <h1>État des lieux ${sens==='sortie'?'de sortie':'d\'entrée'}${meuble?' et inventaire du mobilier':''}</h1>
  ${d.contradictoire==='absent'||d.contradictoire==='refus' ? `<div class="legal"><b>État des lieux non contradictoire</b> : le locataire ${d.contradictoire==='absent'?'ne s\'est pas présenté':'a refusé de signer'}. Ce document n'a pas la valeur d'un état des lieux établi contradictoirement ; à défaut d'accord, l'état des lieux est établi par un commissaire de justice, à frais partagés par moitié, les parties étant avisées au moins sept jours à l'avance par lettre recommandée (article 3-2 de la loi du 6 juillet 1989).</div>` : '<p class="small">Établi contradictoirement entre les parties (article 3-2 de la loi du 6 juillet 1989, décret n° 2016-382 du 30 mars 2016).</p>'}
  <table>
    <tr><td>Date de l'état des lieux</td><td>${fdate(d.date)}${d.heure?' à '+esc(d.heure):''}</td></tr>
    <tr><td>Logement</td><td>${esc(adresseBien(x.bien))} — ${esc(x.bien.type||'')} ${meuble?'meublé':'non meublé'}, ${esc(x.bien.surface||'—')} m², ${esc(x.bien.pieces||'—')} pièce(s)</td></tr>
    <tr><td>Bailleur</td><td>${esc(nomBailleur(x.bl))}, ${esc(adresseBailleur(x.bl))}${d.representant?' — représenté par '+esc(d.representant):''}</td></tr>
    <tr><td>Locataire(s)</td><td>${esc(nomsLocataires(x.bail))}${sens==='sortie'&&d.nouvelleAdresse?' — nouvelle adresse : '+esc(d.nouvelleAdresse):''}</td></tr>
    <tr><td>Date d'entrée dans les lieux</td><td>${fdate(x.bail.dateDebut)}</td></tr>
  </table>
  <h2>Relevés des compteurs</h2>
  <table><tr><th>Compteur</th><th>N° / référence</th><th>Relevé</th></tr>
    <tr><td>Électricité</td><td>${esc(d.elecNum||'')}</td><td>${esc(d.compteurElec||'—')}</td></tr>
    <tr><td>Gaz</td><td>${esc(d.gazNum||'')}</td><td>${esc(d.compteurGaz||'—')}</td></tr>
    <tr><td>Eau froide</td><td></td><td>${esc(d.compteurEau||'—')}</td></tr>
    <tr><td>Eau chaude</td><td></td><td>${esc(d.compteurEauChaude||'—')}</td></tr>
  </table>
  <p>Chauffage : ${esc(d.chauffageEtat||'—')} ${d.chaudiereEntretien?' — dernier entretien de la chaudière : '+fdate(d.chaudiereEntretien):''}</p>
  <h2>Pièces et équipements</h2>${rooms}
  ${inv}
  <h2>Clés et moyens d'accès remis</h2><p>${esc(d.cles||'—')}</p>
  <h2>Observations générales${sens==='sortie'?' et réserves':''}</h2><p>${esc(d.observations||'Néant.')}</p>
  ${sens==='sortie'&&entree?'<p class="small">Les lignes surlignées signalent un état différent de celui constaté à l\'entrée. Seules les dégradations imputables au locataire, au-delà de l\'usure normale (vétusté), peuvent être retenues sur le dépôt de garantie.</p>':''}
  ${sens==='entree'?'<p class="small">Le locataire peut demander à compléter cet état des lieux dans les 10 jours suivant son établissement, et, pour les éléments de chauffage, durant le premier mois de la période de chauffe.</p>':''}
  <div class="legal">Le présent état des lieux, établi en autant d'exemplaires que de parties, fait foi entre elles. ${d.photosAnnexe!==false?'Les photographies datées font partie intégrante du document.':''}</div>
  ${edlSignaturesHtml(x, d)}
  </div>`;
}

/* ---- Quittance (paiement intégral) ou reçu (paiement partiel) — article 21 ---- */
function paiementsPart(bail, qui, mk){ return paiementsBail(bail.id).filter(p=>p.payePar===qui && monthKey(p.date)===mk); }
/* Colocation : reçu de la part payée par un colocataire (preuve à son nom pour la CAF, un employeur…) */
function genRecuPart(x, d){
  const ps=paiementsPart(x.bail, d.pour, d.mois); const tot=r2(ps.reduce((s,p)=>s+num(p.montant),0)); const l=etatMois(x.bail, d.mois)||{};
  return `<div class="docsheet quittance">${papier(x,{nature:'Reçu de paiement', ref:x._ref||('R-'+d.mois)})}
    <h1>Reçu de paiement — part de ${esc(d.pour)}</h1><p class="q-periode">${monthLabelCap(d.mois)}</p>
    <p>Je soussigné(e) <b>${esc(nomBailleur(x.bl))}</b>, bailleur du logement désigné ci-dessus, reconnais avoir reçu de <b>${esc(d.pour)}</b>, colocataire, la somme de <b>${eur(tot)}</b> (${eurosEnLettres(tot)}) à valoir sur le loyer et les charges de ${monthLabel(d.mois)}${l.montant?', dont le montant total pour le logement est de '+eur(l.montant):''}.</p>
    ${tableau(ps.map(p=>['Paiement du '+fdate(p.date)+(p.mode?' ('+esc(p.mode)+')':''), eur(p.montant)]), ['Total reçu de '+esc(d.pour), eur(tot)])}
    <div class="legal">Ce reçu atteste les sommes versées par ce colocataire. Il ne vaut pas quittance pour le logement, qui est délivrée à l'ensemble des colocataires une fois le mois entièrement réglé (article 21 de la loi du 6 juillet 1989).</div>
    <div class="q-sign"><div>Fait à ${esc(villeSignature(x))}, le ${fdate(todayISO())}</div><div class="q-acquit">Le bailleur,</div><div class="q-nom">${esc(nomBailleur(x.bl))}</div></div>
  </div>`;
}
function genQuittance(x, d){
  if(d.pour && !x.bail.express) return genRecuPart(x, d);
  const ligne = etatMois(x.bail, d.mois) || {loyerHC:0, charges:0, montant:0, paye:0, debut:monthFirst(d.mois), fin:monthLast(d.mois)};
  const integral = ligne.reste<=0.005 && ligne.montant>0;
  if(ligne.indemnite){ const jg=bailResilie(x.bail)||{};
    return `<div class="docsheet quittance">${papier(x,{nature:'Reçu', ref:x._ref||('R-'+d.mois)})}<h1>Reçu — indemnité d'occupation</h1><p class="q-periode">Période du ${fdate(ligne.debut)} au ${fdate(ligne.fin)}</p>
      <p>Je soussigné(e) <b>${esc(nomBailleur(x.bl))}</b> reconnais avoir reçu de <b>${esc(nomsLocataires(x.bail))}</b> la somme de <b>${eur(ligne.paye)}</b> (${eurosEnLettres(ligne.paye)}) au titre de l'indemnité d'occupation de ${monthLabel(d.mois)}${ligne.reste>0.005?', sur un total de '+eur(ligne.montant)+' (reste dû : '+eur(ligne.reste)+')':''}.</p>
      <div class="legal">${jg.resilieLe?`Le bail a été résilié au ${fdate(jg.resilieLe)} par jugement du ${fdate(jg.date)}.`:`Le bail a pris fin le ${fdate((x.bail.fin||{}).date)} ; l'occupant se maintient dans les lieux.`} Ce reçu porte sur une indemnité d'occupation : il ne vaut ni quittance de loyer, ni renonciation ${jg.resilieLe?'au bénéfice du jugement':'au congé ou à la fin du bail'}, ni conclusion d'un nouveau bail.</div>
      <div class="q-sign"><div>Fait à ${esc(villeSignature(x))}, le ${fdate(todayISO())}</div><div class="q-nom">${esc(nomBailleur(x.bl))}</div></div></div>`; }
  const rs=clauseSousReserve(x.bail);
  if(rs && ligne.fin>=rs.depuis && ligne.paye>0.005){
    return `<div class="docsheet quittance">${papier(x,{nature:'Reçu', ref:x._ref||('R-'+d.mois)})}<h1>Reçu — indemnité d'occupation, sous toutes réserves</h1><p class="q-periode">Période du ${fdate(ligne.debut)} au ${fdate(ligne.fin)}</p>
      <p>Je soussigné(e) <b>${esc(nomBailleur(x.bl))}</b> reconnais avoir reçu de <b>${esc(nomsLocataires(x.bail))}</b> la somme de <b>${eur(ligne.paye)}</b> (${eurosEnLettres(ligne.paye)}) pour la période ${monthLabel(d.mois)}${ligne.reste>0.005?', sur un total de '+eur(ligne.montant)+' (reste dû : '+eur(ligne.reste)+')':''}, à titre d'indemnité d'occupation.</p>
      ${ligne.payeLe?`<p class="small">Paiement reçu le ${fdate(d.datePaiement||ligne.payeLe)}.</p>`:''}
      <div class="legal">${esc(reserveClauseTxt(rs))} Ce reçu ne vaut pas quittance de loyer.</div>
      <div class="q-sign"><div>Fait à ${esc(villeSignature(x))}, le ${fdate(todayISO())}</div><div class="q-nom">${esc(nomBailleur(x.bl))}</div></div></div>`; }
  const apl = num(d.apl);
  const loc = nomsLocataires(x.bail);
  const numero = 'Q-'+d.mois+(x.bail.ref?'-'+x.bail.ref:'');
  const periode = `du ${fdate(ligne.debut)} au ${fdate(ligne.fin)}`;
  const signe = `<div class="q-sign"><div>Fait à ${esc(villeSignature(x))}, le ${fdate(todayISO())}</div><div class="q-acquit">${integral?'Pour acquit,':'Le bailleur,'}</div><div class="q-nom">${esc(nomBailleur(x.bl))}${estSociete(x.bl)&&x.bl.representant?'<br><small>'+esc(x.bl.representant)+'</small>':''}</div></div>`;
  if(!integral){
    return `<div class="docsheet quittance">${papier(x,{nature:'Reçu de paiement', ref:x._ref||numero})}
      <h1>Reçu de paiement partiel</h1><p class="q-periode">Période ${periode}</p>
      <p>Je soussigné(e) <b>${esc(nomBailleur(x.bl))}</b>, bailleur du logement désigné ci-dessus, reconnais avoir reçu de <b>${esc(loc)}</b> la somme de <b>${eur(ligne.paye)}</b> (${eurosEnLettres(ligne.paye)}) à valoir sur le loyer et les charges de ${monthLabel(d.mois)}, dont le montant total est de ${eur(ligne.montant)}.</p>
      ${tableau([['Loyer hors charges dû', eur(ligne.loyerHC)], ['Charges dues', eur(ligne.charges)], ['Total dû', eur(ligne.montant)], ['Montant reçu', eur(ligne.paye)]], ['Reste à payer', eur(ligne.reste)])}
      ${apl>0 && ligne.reste<=apl+0.005 ? `<p><b>Votre part (${eur(r2(ligne.montant-apl))}) est réglée.</b> Le reste à payer correspond à l'aide au logement que la CAF/MSA me verse directement : il ne vous est pas réclamé.</p>` : ''}
      ${ligne.payeLe?`<p class="small">Paiement reçu le ${fdate(d.datePaiement||ligne.payeLe)}${(d.modePaiement||ligne.mode)?' — mode : '+esc(d.modePaiement||ligne.mode):''}.</p>`:''}
      <div class="legal">Ce document n'est pas une quittance : en cas de paiement partiel, le bailleur délivre un reçu (article 21 de la loi du 6 juillet 1989). La quittance sera remise après paiement intégral.</div>
      ${signe}
    </div>`;
  }
  return `<div class="docsheet quittance">${papier(x,{nature:'Quittance de loyer', ref:x._ref||numero})}
    <h1>Quittance de loyer</h1><p class="q-periode">Période ${periode}</p>
    <p>Je soussigné(e) <b>${esc(nomBailleur(x.bl))}</b>, bailleur du logement désigné ci-dessus, déclare avoir reçu de <b>${esc(loc)}</b> la somme de <b>${eur(ligne.montant)}</b> (${eurosEnLettres(ligne.montant)}) au titre du loyer et des charges de la période ${periode}, et lui en donne quittance, sous réserve de tous mes droits.</p>
    ${tableau([['Loyer hors charges', eur(ligne.loyerHC)], [(x.bail.chargesType==='forfait'?'Forfait de charges':'Provision pour charges'), eur(ligne.charges)]].concat(apl?[['dont aide au logement versée directement au bailleur (CAF/MSA)', eur(apl)],['dont part payée par le locataire', eur(ligne.montant-apl)]]:[]), ['Total payé', eur(ligne.montant)])}
    ${detailChargesHtml(x.bail, ligne.charges)}
    ${ligne.payeLe?`<p class="small">Paiement reçu le ${fdate(d.datePaiement||ligne.payeLe)}${(d.modePaiement||ligne.mode)?' — mode : '+esc(d.modePaiement||ligne.mode):''}.</p>`:''}
    ${signe}
    <div class="legal">Quittance délivrée gratuitement (article 21 de la loi n° 89-462 du 6 juillet 1989). Elle vaut reçu des sommes indiquées pour la période mentionnée ; le paiement de cette période ne présume pas du paiement des termes antérieurs. À conserver par le locataire : elle justifie du paiement du loyer (aides au logement, recherche d'un nouveau logement).</div>
  </div>`;
}

/* =====================================================================================
   MENTIONS OBLIGATOIRES — vérifiées à partir du bail renseigné avant chaque document.
   « obl » : mention exigée par un texte (son absence peut rendre l'acte contestable) ;
   sinon : conseillée pour un document professionnel et sans ambiguïté.
   ===================================================================================== */
const MENTIONS = {
  bl_nom:{l:'Nom du propriétaire ou dénomination de la société', obl:1, fix:'bailleur', ok:x=>nomBailleur(x.bl)!=='—'},
  bl_adresse:{l:'Adresse complète du propriétaire (domicile ou siège)', obl:1, fix:'bailleur', ok:x=>!!(x.bl.adresse&&x.bl.cp&&x.bl.ville)},
  bl_rep:{l:'Représentant de la société (gérant)', obl:1, fix:'bailleur', ok:x=>!estSociete(x.bl)||!!x.bl.representant},
  bl_contact:{l:'Téléphone ou e-mail du propriétaire', fix:'bailleur', ok:x=>!!(x.bl.tel||x.bl.email)},
  bi_adresse:{l:'Adresse complète du logement loué', obl:1, fix:'bien', ok:x=>!!(x.bien.adresse&&x.bien.cp&&x.bien.ville)},
  bi_porte:{l:'Étage ou numéro de porte (immeuble collectif)', fix:'bien', ok:x=>x.bien.regime==='mono'&&!/appart|studio/i.test(x.bien.type||'') || !!(x.bien.etage||x.bien.porte)},
  bi_surface:{l:'Surface habitable et nombre de pièces principales', obl:1, fix:'bien', ok:x=>!!(num(x.bien.surface)&&num(x.bien.pieces))},
  bi_dpe:{l:'Classe énergie et date du DPE', obl:1, fix:'bien', ok:x=>!!(dpeClasse(x.bien)&&(x.bien.diagnostics||{}).dpe)},
  bi_energie:{l:'Dépenses annuelles d\'énergie estimées (DPE) et année de référence', obl:1, fix:'bien', ok:x=>!!(((x.bien.dpe||{}).coutMin||(x.bien.dpe||{}).coutMax)&&(x.bien.dpe||{}).anneeRef)},
  bi_erp:{l:'État des risques (ERP) de moins de 6 mois à la signature', obl:1, fix:'bien', ok:x=>{ const e=(x.bien.diagnostics||{}).erp; const s=x.bail.dateSignature||x.bail.dateDebut||todayISO(); return !!e && addMonths(e,6)>=s; }},
  bi_zone:{l:'Zone tendue ou non (préavis du locataire, loyer de relocation)', obl:1, fix:'bien', ok:x=>x.bail.type==='mobilite' || x.bien.zoneTendue===true || x.bien.zoneTendue===false},
  ga_adresse:{l:'Nom et adresse complète de chaque caution', obl:1, fix:'bail', ok:x=>(x.garants||[]).filter(g=>g.type==='personne').every(g=>g.nom&&g.adresse)},
  bi_enc:{l:'Loyers de référence de l\'encadrement (€/m²)', obl:1, fix:'bien', ok:x=>!(x.bien.encadrement||{}).actif || !!(num((x.bien.encadrement||{}).loyerRef)&&num((x.bien.encadrement||{}).loyerRefMaj))},
  lo_nom:{l:'Nom et prénom de chaque locataire', obl:1, fix:'bail', ok:x=>x.locs.length>0 && x.locs.every(l=>l.nom&&l.prenom)},
  lo_civ:{l:'Civilité de chaque locataire (adresse postale, actes)', fix:'bail', ok:x=>x.locs.every(l=>l.civilite)},
  ba_debut:{l:'Date de prise d\'effet du bail', obl:1, fix:'bail', ok:x=>!!x.bail.dateDebut},
  ba_loyer:{l:'Montant du loyer hors charges et des charges', obl:1, fix:'bail', ok:x=>num(x.bail.loyerHC)>0},
  ba_paiement:{l:'Date et mode de paiement du loyer', obl:1, fix:'bail', ok:x=>!!(x.bail.jourPaiement&&x.bail.modePaiement)},
  ba_irl:{l:'Trimestre de référence de l\'IRL (révision)', obl:1, fix:'bail', ok:x=>x.bail.revision===false || x.bail.type==='mobilite' || !!(x.bail.irl||{}).trimestre},
  ba_dernierLoyer:{l:'Loyer du précédent locataire (zone tendue)', obl:1, fix:'bail', ok:x=>x.bien.zoneTendue!==true || x.bail.type==='mobilite' || !!x.bail.sansLocatairePrecedent || num(x.bail.dernierLoyer)>0},
  ba_signature:{l:'Date et lieu de signature du bail', fix:'bail', ok:x=>!!(x.bail.dateSignature&&(x.bail.lieuSignature||x.bl.ville))},
  ba_iban:{l:'IBAN pour le virement du loyer', fix:'bail', ok:x=>!/virement/i.test(x.bail.modePaiement||'virement') || !!(x.bail.iban||x.bl.iban)},
  ba_allocataire:{l:'Numéro d\'allocataire CAF/MSA du locataire', obl:1, fix:'bail', ok:x=>!!x.bail.numAllocataire},
  ga_caution:{l:'Nom et adresse de la caution', obl:1, fix:'bail', ok:x=>(x.garants||[]).some(g=>g.type==='personne'&&g.nom&&g.adresse)}
};
const MENTIONS_BASE=['bl_nom','bl_adresse','bl_rep','bl_contact','bi_adresse','bi_porte','lo_nom','lo_civ'];
const MENTIONS_DOC={
  contrat_bail:['bi_surface','bi_dpe','bi_energie','bi_erp','bi_zone','bi_enc','ga_adresse','ba_debut','ba_loyer','ba_paiement','ba_irl','ba_dernierLoyer','ba_signature'],
  acte_caution:['ga_caution','ga_adresse','ba_debut','ba_loyer','ba_irl'], info_caution:['ga_caution'],
  remise_annexes:['bi_dpe','bi_erp'], lettre_bienvenue:['ba_loyer','ba_paiement','ba_iban'],
  avis_echeance:['ba_loyer','ba_paiement','ba_iban'], quittance:['ba_loyer'], revision_irl:['ba_debut','ba_loyer','ba_irl'],
  signalement_caf:['ba_allocataire'], echeancier:['ba_loyer'], conge_bailleur:['ba_debut'], relance:['ba_loyer'], mise_en_demeure:['ba_loyer','ba_debut'],
  attestation:['ba_debut','ba_loyer'], mandat_commissaire:['ba_debut','ba_loyer'], avenant:['ba_debut'],
  resiliation_amiable:['ba_debut'], accuse_conge:['ba_debut']
};
function mentionsManquantes(type, x){
  if(!x || !x.bail || x.bail.express) return [];
  const keys=[...new Set(MENTIONS_BASE.concat(MENTIONS_DOC[type]||[]))];
  return keys.map(k=>Object.assign({k}, MENTIONS[k])).filter(m=>{ try{ return !m.ok(x); }catch(e){ return false; } });
}
function mentionsHtml(manq){
  if(!manq.length) return '<div class="infobox ok mentions"><b>Mentions obligatoires : tout est renseigné.</b> Le document reprend les informations du bail.</div>';
  const obl=manq.filter(m=>m.obl), cons=manq.filter(m=>!m.obl);
  const li=m=>`<li>${esc(m.l)} <button type="button" class="linkbtn" data-fixm="${m.fix}">compléter</button></li>`;
  return `<div class="infobox ${obl.length?'warn':''} mentions">${obl.length?`<b>Mentions obligatoires manquantes</b> : le document les laisserait en blanc.<ul>${obl.map(li).join('')}</ul>`:''}${cons.length?`<b>${obl.length?'À compléter aussi':'Pour un document complet'}</b> :<ul>${cons.map(li).join('')}</ul>`:''}</div>`;
}
function ouvrirCorrectionMention(fix, x){
  if(fix==='bailleur') return openBailleurForm(x.bl.id);
  if(fix==='bien') return openBienForm(x.bien.id);
  return editBail(x.bail.id);
}

/* =====================================================================================
   REGISTRE DES MODÈLES
   groupe : entree | mois | an | incident | sortie | attest
   ===================================================================================== */
const DOCS = {
  contrat_bail: { l:'Contrat de bail', g:'entree', ic:'📜', envoi:'main', d:'Le contrat complet au modèle officiel, avec toutes les mentions obligatoires.',
    direct:true, gen:(x)=>genBail(x),
    mail:x=>({o:'Votre contrat de location — '+adresseBien(x.bien,true), c:`Bonjour,\n\nVous trouverez ci-joint le projet de contrat de location du logement situé ${adresseBien(x.bien)}, qui prendra effet le ${fdate(x.bail.dateDebut)}.\n\nMerci de le relire ; nous le signerons ensemble lors de la remise des clés (chaque page paraphée).\n\nBien cordialement,\n${nomBailleur(x.bl)}`}) },
  acte_caution: { l:'Acte de cautionnement', g:'entree', ic:'🤝', envoi:'main', d:'L\'engagement écrit de la personne qui se porte garante.',
    show:x=>x.garants.some(g=>g.type==='personne'),
    f:(x)=>[ {n:'garant', l:'Caution', t:'select', o:x.garants.map((g,i)=>[i, nomPersonne(g)||'Garant '+(i+1)]).filter((_,i)=>x.garants[i].type==='personne')},
      ...(x.locs.length>1?[{n:'pourLoc', l:'Colocataire garanti', t:'select', v:'0', o:x.locs.map((l,i)=>[String(i), nomPersonne(l)]), h:'En colocation, l\'acte doit désigner le colocataire garanti, sous peine de nullité (article 8-1 VI de la loi du 6 juillet 1989). Faites un acte par colocataire garanti.'}]:[]),
      {n:'solidaire', l:'Caution solidaire (recommandé : vous pouvez réclamer directement à la caution)', t:'check', v:true},
      {n:'plafond', l:'Montant maximal garanti (€)', t:'number', v:r2(totalMensuel(x.bail)*36), h:'Usuellement 3 ans de loyers et charges. Ce montant doit figurer dans l\'acte.', req:true, col:2},
      {n:'duree', l:'Durée', t:'select', v:'determinee', o:[['determinee','Durée déterminée'],['indeterminee','Durée indéterminée (résiliable par la caution)']], col:2},
      {n:'dateFin', l:'Fin de l\'engagement (si durée déterminée)', t:'date', v:addMonths(x.bail.dateDebut||todayISO(), 36+ (x.bail.type==='vide'?36:0)), h:'Couvrir au moins le bail initial et un renouvellement.'} ],
    gen:genCaution,
    mail:x=>({o:'Acte de cautionnement — location '+adresseBien(x.bien,true), c:`Bonjour,\n\nVous avez accepté de vous porter caution pour ${nomsLocataires(x.bail)}. Vous trouverez ci-joint l'acte de cautionnement ainsi que le contrat de location.\n\nMerci de recopier vous-même, à la main, la mention encadrée (elle est obligatoire pour que votre engagement soit valable), de signer et de me retourner un exemplaire.\n\nBien cordialement,\n${nomBailleur(x.bl)}`}) },
  remise_annexes: { l:'Récépissé de remise des annexes', g:'entree', ic:'🗂️', envoi:'main', d:'Preuve que le locataire a reçu diagnostics, notice et clés.',
    f:(x)=>[ {n:'date', l:'Date', t:'date', v:x.bail.dateDebut||todayISO(), col:2}, {n:'cles', l:'Clés remises', t:'text', v:'2 clés de la porte d\'entrée, 1 badge, 1 clé de boîte aux lettres', col:2},
      {n:'items', l:'Documents remis (un par ligne)', t:'textarea', rows:7, v:['Contrat de location','Notice d\'information ('+(R('noticeInformation', x.bail.dateSignature||x.bail.dateDebut||todayISO())||'arrêté du 29 mai 2015')+')','Diagnostic de performance énergétique (DPE)','État des risques et pollutions (ERP)', ...annexesDiagnostics(x.bien, x.bail),'État des lieux d\'entrée'+(estMeuble(x.bail)?' et inventaire':''),(x.bien.regime==='copro'?'Extraits du règlement de copropriété':'')].filter(Boolean).join('\n')} ],
    gen:genRemiseAnnexes },
  lettre_bienvenue: { l:'Lettre d\'accueil du locataire', g:'entree', ic:'👋', envoi:'mail', d:'Informations pratiques : paiement, contacts, assurance, compteurs, urgences.',
    f:(x)=>[ {n:'urgences', l:'Contacts utiles (syndic, plombier, gardien…)', t:'textarea', v:x.bien.contacts||''}, {n:'infos', l:'Informations pratiques (poubelles, chauffage, parking…)', t:'textarea', v:''} ],
    gen:(x,d)=>lettre(x,{envoi:'simple', objet:'Bienvenue dans votre logement', corps:`<p>Je vous souhaite la bienvenue dans votre nouveau logement. Voici quelques informations utiles :</p>
      <ul><li><b>Loyer :</b> ${eur(totalMensuel(x.bail))} par mois${x.bail.aplTiersPayant&&num(x.bail.aplMontant)>0?` ; l'aide au logement de ${eur(x.bail.aplMontant)} m'étant versée directement par la CAF/MSA, <b>votre part est de ${eur(r2(totalMensuel(x.bail)-num(x.bail.aplMontant)))}</b>`:''}, à régler le ${esc(x.bail.jourPaiement||1)} de chaque mois par ${esc(x.bail.modePaiement||'virement')}${x.bail.iban?' (IBAN '+esc(x.bail.iban)+')':''}. Une quittance vous est remise gratuitement sur simple demande.</li>
      <li><b>Assurance habitation :</b> merci de me transmettre votre attestation dès maintenant, puis chaque année à son renouvellement.</li>
      <li><b>Compteurs :</b> pensez à ouvrir vos contrats d'électricité${x.bien.chauffage!=='collectif'?' et de gaz':''} à votre nom avec les relevés de l'état des lieux.</li>
      <li><b>Aide au logement :</b> ${x.bail.aplTiersPayant?'elle m\'est versée directement et vient en déduction de votre loyer. Signalez-moi tout changement de votre situation déclarée à la CAF/MSA.':'vous pouvez faire une demande auprès de la CAF ou de la MSA ; je compléterai l\'attestation de loyer.'}</li>
      <li><b>Détecteur de fumée :</b> testez-le une fois par mois (bouton) et changez la pile si besoin${estMeuble(x.bail)?' ; en location meublée, prévenez-moi en cas de panne':''}. Pensez à le signaler à votre assureur.</li>
      <li><b>Vos données :</b> vos coordonnées servent uniquement à la gestion du bail (quittances, courriers, obligations fiscales) et sont conservées le temps du bail puis des délais légaux. Vous pouvez y accéder ou les faire corriger sur simple demande.</li>
      <li><b>Réparations :</b> signalez-moi rapidement toute fuite ou panne ; l'entretien courant et les menues réparations restent à votre charge (décret n° 87-712).</li>
      ${d.urgences?'<li><b>Contacts utiles :</b> '+esc(d.urgences).replace(/\n/g,'<br>')+'</li>':''}${d.infos?'<li><b>Informations pratiques :</b> '+esc(d.infos).replace(/\n/g,'<br>')+'</li>':''}</ul>
      <p>Je reste à votre disposition pour toute question.</p>`, politesse:'Bien cordialement.'}),
    mail:x=>({o:'Bienvenue dans votre logement', c:`Bonjour,\n\nBienvenue dans votre nouveau logement ! Vous trouverez ci-joint un récapitulatif des informations pratiques (paiement du loyer, assurance, compteurs, contacts).\n\nN'hésitez pas à me contacter pour toute question.\n\nBien cordialement,\n${nomBailleur(x.bl)}`}) },

  /* ---------------- Chaque mois ---------------- */
  avis_echeance: { l:'Avis d\'échéance', g:'mois', ic:'📅', envoi:'mail', d:'Le montant à payer pour le mois, avant le paiement.',
    f:(x,p)=>[ {n:'mois', l:'Mois', t:'select', v:p.mois||monthKey(addMonths(todayISO(),1)), o:moisOptions(x.bail)}, ...(x.bail.express?[{n:'soldeAnterieur', l:'Solde antérieur restant dû (€, facultatif)', t:'number', v:'', h:'Négatif pour une avance en faveur du locataire.'}]:[]) ],
    gen:(x,d)=>{ const {l, apl, solde, total}=avisCalc(x,d); const rs=clauseSousReserve(x.bail); const io_=rs && monthLast(d.mois)>=rs.depuis;
      return lettre(x,{envoi:'simple', politesseDebut:false, objet:'Avis d\'échéance — '+monthLabel(d.mois)+(io_?' — indemnité d\'occupation':''), corps:`${io_?'<p><b>'+esc(reserveClauseTxt(rs))+'</b></p>':''}${tableau([[io_?'Indemnité d\'occupation (montant du loyer hors charges)':'Loyer hors charges', eur(l.loyerHC)],[(io_?'Indemnité d\'occupation (montant des charges)':x.bail.chargesType==='forfait'?'Forfait de charges':'Provision pour charges'), eur(l.charges)]].concat(apl?[['Aide au logement versée directement au bailleur par la CAF/MSA', '− '+eur(apl)]]:[]).concat(Math.abs(solde)>0.01?[[solde>0?'Solde antérieur restant dû'+(apl?' (votre part)':''):'Avance / crédit en votre faveur', eur(solde)]]:[]), [(apl?'Reste à votre charge, à payer avant le ':'Total à payer avant le ')+fdate(l.due), eur(total)])}
        ${detailChargesHtml(x.bail, l.charges)}${(()=>{ const mode=x.bail.modePaiement||'virement'; const iban=x.bail.iban||x.bl.iban||''; const lib=(io_?'INDEMNITE ':'LOYER ')+d.mois+' '+String(((x.bail.locataires||[])[0]||{}).nom||'').toUpperCase();
          return /virement/i.test(mode)
            ? `<div class="cartouche compact"><div><span>Règlement par virement</span>${iban?'IBAN '+esc(iban.replace(/\s+/g,'').replace(/(.{4})/g,'$1 ').trim()):'Coordonnées bancaires communiquées avec le bail'}${x.bl&&nomBailleur(x.bl)!=='—'?`<small>Bénéficiaire : ${esc(nomBailleur(x.bl))}</small>`:''}</div><div><span>Libellé à indiquer</span>${esc(lib.trim())}</div></div>`
            : `<p>Règlement par ${esc(mode)}${/ch[eè]que/i.test(mode)?' à l\'ordre de '+esc(nomBailleur(x.bl)):''}.</p>`; })()}`, legal:'Cet avis n\'est pas une quittance. La quittance est délivrée gratuitement après paiement intégral.', politesse:'Avec mes salutations.'}); },
    mail:(x,d)=>{ const a=avisCalc(x,d); const rs=clauseSousReserve(x.bail); if(rs && monthLast(d.mois)>=rs.depuis) return {o:'Échéance '+deMois(d.mois)+' (indemnité d\'occupation)', c:`Bonjour,\n\nVoici l'avis d'échéance ${deMois(d.mois)} : ${eur(a.total)} à régler avant le ${fdate(a.l.due)}.\n\n${reserveClauseTxt(rs)}\n\nBien cordialement,\n${nomBailleur(x.bl)}`};
      return {o:'Loyer '+deMois(d.mois), c:`Bonjour,\n\nVoici l'avis d'échéance pour le loyer ${deMois(d.mois)} : ${eur(a.total)} à régler avant le ${fdate(a.l.due)}${a.apl?` (votre part, l'aide au logement de ${eur(a.apl)} m'étant versée directement)`:''}${a.solde>0.01?`, dont ${eur(a.solde)} restant dus sur les mois précédents`:''}.\n\nBien cordialement,\n${nomBailleur(x.bl)}`}; } },
  quittance: { l:'Quittance de loyer', g:'mois', ic:'🧾', envoi:'mail', d:'Après paiement complet. Reçu automatique si le paiement est partiel.',
    f:(x,p)=>[ {n:'mois', l:'Mois', t:'select', v:p.mois||monthKey(todayISO()), o:moisOptions(x.bail)},
      ...(x.bail.express?[{n:'montantRecu', l:'Montant reçu pour ce mois (€)', t:'number', v:'', h:'Laisser vide si le mois est payé en entier. Un montant inférieur produit un reçu de paiement partiel, pas une quittance.', col:2},{n:'datePaiement', l:'Date du paiement', t:'date', v:todayISO(), col:2},{n:'moisFin', l:'Jusqu\'au mois (pour plusieurs quittances d\'un coup)', t:'select', v:'', o:[['','Ce mois seulement']].concat(moisOptions(x.bail))}]:[]),
      {n:'apl', l:'Part payée par la CAF/MSA directement à vous (€)', t:'number', v:x.bail.aplTiersPayant?num(x.bail.aplMontant):'', h:'Laisser vide si l\'aide est versée au locataire.'},
      ...(!x.bail.express && (x.bail.locataires||[]).length>1?[{n:'pour', l:'Établir', t:'select', v:'', o:[['','La quittance du logement (tous les colocataires)']].concat(x.bail.locataires.map(l=>[nomPersonne(l), 'Un reçu de la part payée par '+nomPersonne(l)])), h:'Le reçu individuel reprend les paiements du mois notés « payé par » ce colocataire dans « Encaisser ».'}]:[]),
      {n:'info', t:'info', l:'La quittance est établie à partir des paiements enregistrés dans « Loyers ». Si le mois n\'est pas entièrement payé, l\'appli produit un reçu de paiement partiel (une quittance ne doit jamais être remise pour un paiement incomplet).'} ],
    valid:(x,d)=>{ if(x.bail.express) return null;
      if(d.pour) return paiementsPart(x.bail, d.pour, d.mois).length ? null : {msg:'Aucun paiement de '+d.pour+' n\'est noté pour '+monthLabel(d.mois)+'. Dans « Encaisser », indiquez le colocataire qui a payé.', champ:'pour'};
      const l=etatMois(x.bail, d.mois); return (l && l.paye>0.005) ? null : {msg:'Aucun paiement n\'est enregistré pour '+monthLabel(d.mois)+' : ni quittance ni reçu ne peuvent être établis. Enregistrez d\'abord le paiement dans « Loyers ».', champ:'mois'}; },
    gen:genQuittance,
    mail:(x,d)=>{ const l=etatMois(x.bail, d.mois); const q=!d.pour && !!(l && l.reste<=0.005 && l.montant>0) || (x.bail.express && !(num(d.montantRecu)>0));
      return {o:(q?'Quittance de loyer — ':'Reçu de paiement — ')+monthLabel(d.mois), c:`Bonjour,\n\n${q?`Vous trouverez ci-joint votre quittance de loyer pour ${monthLabel(d.mois)}.\n\nMerci pour votre règlement.`:`Vous trouverez ci-joint le reçu des sommes reçues pour ${monthLabel(d.mois)}${d.pour?' ('+d.pour+')':''}. Il ne vaut pas quittance : celle-ci sera établie une fois le mois entièrement réglé.`}\n\nBien cordialement,\n${nomBailleur(x.bl)}`}; } },

  /* ---------------- Chaque année ---------------- */
  revision_irl: { l:'Révision annuelle du loyer (IRL)', g:'an', ic:'📈', envoi:'lrar', d:'Calcul automatique avec l\'indice INSEE du contrat (métropole, Corse ou Outre-mer).',
    f:(x)=>{ const rv=revisionInfo(x.bail); if(!rv.possible) return [{n:'info', t:'info', cls:'warn', l:rv.raison}];
      if(!rv.publie) return [{n:'info', t:'info', cls:'warn', l:`L'indice du ${trimestreLabel(rv.prochainTrim)} n'est pas encore publié par l'INSEE (prochaine publication : ${fdate(REG.params.irl.prochaine)}). La lettre sera préparée automatiquement dès sa parution.`}];
      return [ {n:'info', t:'info', l:`${rv.nomIndice} de référence : ${trimestreLabel(rv.ref)} = ${rv.vRef} — nouvel indice : ${trimestreLabel(rv.prochainTrim)} = ${rv.vNew}.<br>Loyer actuel ${eur(rv.actuel)} × ${rv.vNew} / ${rv.vRef} = <b>${eur(rv.nouveau)}</b> (${rv.hausse>=0?'+':''}${eur(rv.hausse)}).${rv.enRetard?'<br>La date anniversaire est passée : le nouveau loyer n\'est dû qu\'à partir de votre demande (aucun rattrapage), et ce droit est perdu le '+fdate(rv.limite)+'.':''}`},
        {n:'nouveau', l:'Nouveau loyer hors charges (€)', t:'number', v:rv.nouveau, req:true, col:2, h:'Vous pouvez demander moins que le maximum, jamais plus.'},
        {n:'effet', l:rv.enRetard?'Applicable au plus tôt le':'Applicable à partir du', t:'date', v:rv.enRetard? effetRevisionTardive(todayISO()) : rv.anniversaire, col:2, h:rv.enRetard?'Si la lettre part plus tard, l\'appli reporte la date au jour de l\'envoi.':'Date anniversaire du bail.'},
        ...(rv.forfaitNouveau?[{n:'forfaitNouveau', l:'Réviser aussi le forfait de charges : nouveau forfait (€)', t:'number', v:rv.forfaitNouveau, h:'Le forfait de charges se révise chaque année dans les mêmes conditions que le loyer. Laisser vide pour ne pas le modifier.'}]:[]),
        {n:'quand', l:'Mise à jour du loyer dans l\'appli', t:'select', v:'envoi', o:[['envoi','Dès que j\'aurai noté l\'envoi ou la remise de la lettre (conseillé)'],['maintenant','Maintenant (lettre déjà remise au locataire)'],['non','Ne pas modifier le loyer']]},
        envoiField('lrar',['lrar','simple','main','mail']) ]; },
    prepare:(x,d)=>{ const rv=revisionInfo(x.bail); Object.assign(d, {ref:rv.ref, vRef:rv.vRef, prochainTrim:rv.prochainTrim, vNew:rv.vNew, actuel:rv.actuel, forfaitActuel:rv.forfaitActuel, nomIndice:rv.nomIndice, enRetard:rv.enRetard}); },
    gen:(x,d)=>{ const v=s=>String(s).replace('.',','); const ch = num(d.forfaitNouveau)>0 ? num(d.forfaitNouveau) : (d.forfaitActuel!==undefined?d.forfaitActuel:loyerA(x.bail,todayISO()).charges);
      return lettre(x,{envoi:d.envoi, date:d.dateLettre, objet:'Révision annuelle du loyer', corps:`<p>Conformément à l'article 17-1 de la loi du 6 juillet 1989 et à la clause de révision de votre bail, le loyer est révisé chaque année en fonction de la variation de l'indice de référence des loyers publié par l'INSEE${d.nomIndice&&d.nomIndice!=='IRL'?' ('+esc(d.nomIndice)+', applicable à ce logement)':''}.</p>
      ${tableau([['Loyer actuel hors charges', eur(d.actuel)],['Indice de référence — '+trimestreLabel(d.ref), v(d.vRef)],['Nouvel indice — '+trimestreLabel(d.prochainTrim), v(d.vNew)],['Calcul', eur(d.actuel)+' × '+v(d.vNew)+' / '+v(d.vRef)]], ['Nouveau loyer hors charges', eur(d.nouveau)])}
      ${num(d.forfaitNouveau)>0?`<p>Le forfait de charges est révisé dans les mêmes conditions : il passe de ${eur(d.forfaitActuel)} à <b>${eur(d.forfaitNouveau)}</b>.</p>`:`<p>Les charges ne sont pas modifiées par cette révision (${eur(ch)} par mois).</p>`}
      <p>${d.enRetard?`La date anniversaire de votre bail étant passée, ce nouveau loyer s'applique à compter de la réception de la présente demande, sans effet rétroactif : il sera dû à partir du loyer ${deMois(monthKey(d.effet))} (période commençant le <b>${fdate(d.effet)}</b>).`:`Ce nouveau loyer s'applique à compter du <b>${fdate(d.effet)}</b>, date anniversaire de votre bail.`} Le montant mensuel total sera donc de <b>${eur(num(d.nouveau)+ch)}</b>.${x.bail.modePaiement&&/virement/i.test(x.bail.modePaiement)?' Je vous remercie de bien vouloir modifier votre virement permanent.':''}</p>`}); },
    after:(x,d)=>{ if(d.quand==='maintenant') appliquerRevision(x.bail, d, d.effet); else if(d.quand!=='non') d.enAttente=true; },
    mail:(x,d)=>({o:'Révision annuelle de votre loyer', c:`Bonjour,\n\nComme prévu par votre bail, le loyer est révisé chaque année selon l'indice INSEE. Le loyer hors charges passe à ${eur(d.nouveau)} à partir du ${fdate(d.effet)}. Le détail du calcul figure dans le courrier joint.\n\nBien cordialement,\n${nomBailleur(x.bl)}`}) },
  demande_assurance: { l:'Demande d\'attestation d\'assurance', g:'an', ic:'🛡️', envoi:'simple', d:'Rappel annuel, puis mise en demeure avec assurance souscrite pour le compte du locataire.',
    f:()=>[ {n:'niveau', l:'Étape', t:'radio', v:'demande', o:[['demande','Demande simple'],['pourcompte','Mise en demeure : sinon, j\'assure le logement pour son compte']]},
      {n:'info', t:'info', l:'Sans attestation, deux voies (article 7 g de la loi du 6 juillet 1989) : <b>1.</b> mise en demeure, puis, un mois après, assurance souscrite pour le compte du locataire (responsabilité locative seulement), la prime lui étant refacturée par douzième ; cette mise en demeure vaut renonciation à la clause résolutoire pour défaut d\'assurance. <b>2.</b> Commandement délivré par un commissaire de justice : la clause résolutoire joue un mois après s\'il reste sans effet.'},
      envoiField('simple')],
    gen:(x,d)=>d.niveau==='pourcompte' ? lettre(x,{envoi:d.envoi==='simple'?'lrar':d.envoi, objet:'Mise en demeure — attestation d\'assurance habitation', corps:`<p>Malgré ma demande, je n'ai pas reçu l'attestation d'assurance contre les risques locatifs que l'article 7 g) de la loi du 6 juillet 1989 et votre bail vous obligent à fournir.</p><p><b>Je vous mets en demeure de me la remettre dans un délai d'un mois</b> à compter de la réception de ce courrier.</p><p>À défaut, je souscrirai une assurance pour votre compte, limitée à votre responsabilité locative. Le montant de la prime annuelle, éventuellement majoré dans la limite fixée par décret, vous sera refacturé par douzième avec chaque échéance de loyer. Conformément à l'article 7 g), la présente mise en demeure vaut renonciation à la clause de résiliation du bail pour défaut d'assurance.</p>`}) : lettre(x,{envoi:d.envoi, objet:'Attestation d\'assurance habitation', corps:`<p>L'article 7 g) de la loi du 6 juillet 1989 et votre bail vous obligent à vous assurer contre les risques locatifs (incendie, dégât des eaux, explosion) et à en justifier chaque année.</p><p>Je vous remercie de me faire parvenir, dans les meilleurs délais, l'attestation d'assurance en cours de validité pour le logement.</p>`}),
    mail:x=>({o:'Attestation d\'assurance habitation', c:`Bonjour,\n\nPourriez-vous m'envoyer votre attestation d'assurance habitation en cours de validité pour le logement ${adresseBien(x.bien,true)} ? C'est une obligation annuelle prévue par le bail.\n\nMerci d'avance,\n${nomBailleur(x.bl)}`}) },

  /* ---------------- Problèmes et litiges ---------------- */
  relance: { l:'Relance de loyer impayé', g:'incident', ic:'⏰', envoi:'simple', d:'Rappel amiable puis relance ferme.',
    f:(x,p)=>{ const c=compteLocatif(x.bail); const imp=moisImpayes(x.bail);
      return [ {n:'niveau', l:'Niveau', t:'radio', v:String(p.niveau||1), o:[['1','Rappel amiable'],['2','Relance ferme']]},
        {n:'montant', l:'Montant dû (€)', t:'number', v:detteLoc(c), req:true, col:2},
        {n:'periode', l:'Période(s) concernée(s)', t:'text', v:imp.map(l=>monthLabel(l.key)).join(', '), col:2}, ...infoCaf(c), ...infoSurendettement(x), ...champCopieSortis(x), envoiField(p.niveau>1?'lrar':'simple') ]; },
    gen:(x,d)=>lettre(x,{envoi:d.envoi, objet:d.niveau==='2'?'Relance — loyer impayé':'Rappel — loyer non reçu', corps: d.niveau==='2'
      ? `<p>Malgré mon précédent rappel, je constate que la somme de <b>${eur(d.montant)}</b>, due au titre du loyer et des charges${periodeTxt(d.periode)}${horsCaf(x.bail)}, reste impayée à ce jour.</p><p>Je vous demande de régulariser cette situation sous 8 jours. Si vous rencontrez des difficultés, contactez-moi sans attendre : un échéancier peut être envisagé. Vous pouvez également solliciter le Fonds de solidarité pour le logement (FSL) de votre département, la CAF/MSA ou l'ADIL.</p><p>À défaut de règlement ou de proposition, je serai contraint(e) d'engager la procédure prévue par le bail.</p>`
      : `<p>Sauf erreur ou omission de ma part, je n'ai pas reçu le règlement de <b>${eur(d.montant)}</b> correspondant au loyer et aux charges${periodeTxt(d.periode)}${horsCaf(x.bail)}.</p><p>Il s'agit peut-être d'un simple oubli : je vous remercie de bien vouloir effectuer ce paiement dès que possible. Si vous rencontrez une difficulté passagère, n'hésitez pas à m'en parler afin que nous trouvions ensemble une solution.</p><p>Si votre règlement a été effectué entre-temps, merci de ne pas tenir compte de ce courrier.</p>${copieSortisHtml(x,d)}`}),
    mail:(x,d)=>({o:d.niveau==='2'?'Relance : loyer impayé':'Petit rappel : loyer non reçu', c:d.niveau==='2'?`Bonjour,\n\nMalgré mon précédent message, le montant de ${eur(d.montant)}${periodeTxt(d.periode).replace(/&#39;/g,"'")}${horsCaf(x.bail)} n'est toujours pas réglé. Merci de régulariser sous 8 jours ou de me contacter rapidement pour convenir d'un échéancier.\n\nCordialement,\n${nomBailleur(x.bl)}`:`Bonjour,\n\nSauf erreur de ma part, je n'ai pas encore reçu ${eur(d.montant)} au titre du loyer${periodeTxt(d.periode).replace(/&#39;/g,"'")}${horsCaf(x.bail)}. Il s'agit sans doute d'un oubli : pouvez-vous vérifier ? Si vous avez une difficulté, parlons-en.\n\nBien cordialement,\n${nomBailleur(x.bl)}`}) },
  mise_en_demeure: { l:'Mise en demeure de payer', g:'incident', ic:'⚠️', envoi:'lrar', d:'Dernière étape amiable avant le commissaire de justice.',
    f:(x)=>{ const c=compteLocatif(x.bail); const imp=moisImpayes(x.bail);
      return [ {n:'montant', l:'Loyers et charges dus (€)', t:'number', v:detteClauseLoc(c), req:true, col:2}, {n:'periode', l:'Période(s)', t:'text', v:imp.filter(l=>l.due>=c.limitePrescription).map(l=>monthLabel(l.key)).join(', '), col:2},
        {n:'autres', l:'Autres sommes dues : réparations (€)', t:'number', v:c.nonLocatif>0.005?c.nonLocatif:'', col:2, h:'Mentionnées à part : hors clause résolutoire. Jamais les frais de commissaire de justice, qui se demandent au juge.'},
        {n:'delai', l:'Délai laissé (jours)', t:'number', v:8, col:2}, ...infoCaf(c, true), ...infoDecence(x), ...infoSurendettement(x), ...champCopieSortis(x), envoiField('lrar',['lrar','main']) ]; },
    gen:(x,d)=>lettreEtConjoint(x,{envoi:d.envoi, objet:'Mise en demeure de payer', corps:`<p>${introRelances(x)}la somme de <b>${eur(d.montant)}</b>, correspondant aux loyers et charges impayés${periodeTxt(d.periode)}${horsCaf(x.bail)}, demeure due à ce jour.</p>
      <p><b>Par la présente, je vous mets en demeure de me régler cette somme dans un délai de ${esc(d.delai||8)} jours</b> à compter de la réception de ce courrier.</p>
      <p>À défaut, je mandaterai un commissaire de justice pour vous délivrer un commandement de payer visant la clause résolutoire du bail. Si les sommes ne sont pas réglées dans les ${delaiCommandement(x.bail).txt} suivant ce commandement, le bail pourra être résilié et votre expulsion demandée au juge des contentieux de la protection. ${(x.garants||[]).some(g=>g.type==='personne')?'La caution sera également informée et appelée en paiement.':''}</p>
      ${num(d.autres)>0?`<p>Vous restez par ailleurs redevable de ${eur(d.autres)} au titre d'autres sommes (réparations locatives), dont je vous demande également le règlement ; elles ne relèvent pas de la clause résolutoire.</p>`:''}<p>Je reste disposé(e) à examiner une proposition d'échéancier écrite. Vous pouvez aussi vous rapprocher du Fonds de solidarité pour le logement (FSL), de votre CAF/MSA ou de l'ADIL pour être accompagné(e).</p>${copieSortisHtml(x,d)}`}),
    recuAide:'Notez la date de signature de l\'avis de réception (ou de la remise en main propre) : elle fait courir les intérêts au taux légal sur la dette (articles 1231-6 et 1344-1 du code civil) et figure dans le dossier pour le tribunal.',
    recu:(x,doc,date)=>({ok:true, msg:'Réception notée : les intérêts au taux légal courent à compter du '+fdate(date)+'.'}),
    mail:x=>({o:'Mise en demeure — loyers impayés', c:`Bonjour,\n\nJe vous adresse ce jour par lettre recommandée une mise en demeure concernant les loyers impayés. Une copie est jointe à ce message.\n\nJe reste ouvert(e) à une proposition d'échéancier écrite.\n\n${nomBailleur(x.bl)}`}) },
  info_caution: { l:'Information de la caution', g:'incident', ic:'📨', envoi:'lrar', d:'Prévenir la caution d\'un impayé et l\'appeler en paiement.',
    show:x=>x.garants.some(g=>g.type==='personne'),
    f:(x)=>{ const c=compteLocatif(x.bail); return [ {n:'garant', l:'Caution', t:'select', o:x.garants.map((g,i)=>[i, nomPersonne(g)]).filter((_,i)=>x.garants[i].type==='personne')},
      {n:'montant', l:'Montant dû (€)', t:'number', v:detteLoc(c), col:2}, {n:'appel', l:'Objet', t:'select', v:'info', o:[['info','Information du premier incident'],['appel','Appel en paiement de la caution']], col:2}, envoiField('lrar') ]; },
    gen:(x,d)=>{ const g=x.garants[num(d.garant)]||{}; return lettre(x,{envoi:d.envoi, dest:{nom:nomPersonne(g), adresse:esc(g.adresse||'')}, objet: d.appel==='appel'?'Appel en paiement de la caution':'Information de la caution — incident de paiement',
      corps:`<p>Vous vous êtes porté(e) caution${g.solidaire!==false?' solidaire':''} des engagements de ${esc(nomsLocataires(x.bail))}, ${plu(x,'locataire','locataires')} du logement situé ${esc(adresseBien(x.bien))}.</p>
      <p>Je vous informe qu'à ce jour, la somme de <b>${eur(d.montant)}</b> reste impayée par ${plu(x,'le locataire','les locataires')} au titre des loyers et charges${horsCaf(x.bail)}.</p>
      ${d.appel==='appel'?`<p>En application de votre engagement, je vous demande de bien vouloir me régler cette somme dans un délai de 15 jours.</p>`:`<p>Je vous adresse cette information afin que vous puissiez, le cas échéant, intervenir auprès du locataire. À défaut de régularisation, je serai amené(e) à faire appel à votre garantie.</p>`}`}); },
    mail:(x,d)=>({o:'Information caution — '+adresseBien(x.bien,true), c:`Bonjour,\n\nEn tant que caution de ${nomsLocataires(x.bail)}, je vous informe d'un impayé de ${eur(d.montant)}. Le courrier joint détaille la situation.\n\nCordialement,\n${nomBailleur(x.bl)}`}) },
  echeancier: { l:'Plan d\'apurement (échéancier amiable)', g:'incident', ic:'🗓️', envoi:'main', d:'Accord écrit pour rembourser la dette en plusieurs fois.',
    f:(x)=>{ const c=compteLocatif(x.bail); return [ {n:'montant', l:'Dette totale (€)', t:'number', v:detteLoc(c), req:true, col:3}, {n:'nb', l:'Nombre de mensualités', t:'number', v:6, col:3}, {n:'debut', l:'Première mensualité le', t:'date', v:monthFirst(nextMonthKey(monthKey(todayISO()))), col:3}, ...(c.fraisProcedure>0.01?[{n:'infoFrais', t:'info', l:eur(c.fraisProcedure)+' de frais de procédure ne sont pas inclus : sans jugement, ils restent à votre charge.'}]:[]), {n:'infoTitre', t:'info', l:'Le locataire y reconnaît la dette, ce qui interrompt la prescription. L\'accord n\'est pas un titre exécutoire : s\'il n\'est pas respecté, il faudra un jugement ; pour une dette de 5 000 € au plus, un commissaire de justice peut aussi proposer la procédure des petites créances.'} ]; },
    gen:(x,d)=>{ const n=Math.max(1,num(d.nb)); const m=r2(num(d.montant)/n); const rows=[]; for(let i=0;i<n;i++) rows.push([fdate(addMonths(d.debut,i)), eur(i===n-1? r2(num(d.montant)-m*(n-1)) : m)]);
      return `<div class="docsheet">${papier(x,{nature:'Protocole d\'accord', paraphe:true})}<h1>Protocole d'accord — plan d'apurement de la dette locative</h1>
      <p>Entre ${esc(nomBailleur(x.bl))}, bailleur, et ${esc(nomsLocataires(x.bail))}, ${plu(x,'locataire','locataires')} du logement situé ${esc(adresseBien(x.bien))}.</p>
      <p>${plu(x,'Le locataire <b>reconnaît devoir</b>','Les locataires <b>reconnaissent devoir</b>')} au bailleur, à la date du ${fdate(todayISO())}, la somme de <b>${eur(d.montant)}</b> (${eurosEnLettres(d.montant)}) au titre des loyers et charges${horsCaf(x.bail)}. Cette reconnaissance interrompt la prescription (article 2240 du code civil).</p>
      <p>${plu(x,'Le locataire s\'engage','Les locataires s\'engagent')} à régler cette dette <b>en plus du loyer courant</b>, selon l'échéancier suivant :</p>${tableau(rows,['Total', eur(d.montant)])}
      <p>En cas de non-respect d'une seule échéance ou de non-paiement du loyer courant, et quinze jours après une mise en demeure restée sans effet, la totalité du solde deviendra immédiatement exigible et le bailleur pourra reprendre la procédure de recouvrement.</p>
      ${(()=>{ const ep=etatProcedure(x.bail); return ep&&ep.commandementLe?`<p>Un commandement de payer visant la clause résolutoire a été signifié le ${fdate(ep.commandementLe)}. Le présent accord ne vaut pas renonciation du bailleur à ce commandement ni au bénéfice de la clause résolutoire.</p>`:''; })()}
      <p>Ce protocole n'est pas un titre exécutoire : en cas de défaillance, le bailleur devra saisir le juge. Les parties peuvent aussi lui demander de l'homologuer pour le rendre exécutoire (articles 1565 et 1567 du code de procédure civile).</p>
      <h2>Mention à écrire de la main ${(x.bail.locataires||[]).length>1?'de chaque locataire':'du locataire'}</h2><p class="small">Article 1376 du code civil : la somme due s'écrit en chiffres et en toutes lettres, de la main de celui qui s'engage. Modèle :</p><p class="cadre">« Bon pour reconnaissance de la somme de ${eurosEnLettres(d.montant)} (${eur(d.montant)}). »</p>
      <p>Fait à ${esc(villeSignature(x))}, le ${fdate(todayISO())}, en ${(x.bail.locataires||[]).length+1} exemplaires originaux, dont un remis à chaque partie (article 1375 du code civil).</p>
      ${sigrow('Le bailleur','Le(s) locataire(s)<br><span class="small">mention manuscrite ci-dessus, puis signature</span>')}</div>`; } },
  signalement_caf: { l:'Signalement d\'impayé à la CAF/MSA', g:'incident', ic:'🏛️', envoi:'lrar', d:'Obligatoire si l\'aide au logement vous est versée directement.',
    f:(x)=>{ const c=compteLocatif(x.bail); return [ {n:'organisme', l:'Organisme', t:'select', v:'CAF', o:[['CAF','CAF'],['MSA','MSA']], col:2}, {n:'allocataire', l:'N° d\'allocataire du locataire', t:'text', v:x.bail.numAllocataire||'', col:2}, {n:'montant', l:'Dette du locataire, hors aide attendue (€)', t:'number', v:detteLoc(c), col:2}, {n:'nbMois', l:'Nombre d\'échéances impayées', t:'number', v:moisImpayes(x.bail).length, col:2}, {n:'adresseOrg', l:'Adresse de l\'organisme', t:'textarea', v:''}, envoiField('lrar') ]; },
    gen:(x,d)=>lettre(x,{envoi:d.envoi, dest:{nom:d.organisme+' — service des aides au logement', adresse:esc(d.adresseOrg||'').replace(/\n/g,'<br>')}, objet:'Signalement d\'un impayé de loyer — allocataire n° '+esc(d.allocataire||'…'),
      corps:`<p>Je perçois directement l'aide au logement de ${esc(nomsLocataires(x.bail))} (allocataire n° ${esc(d.allocataire||'…')}) pour le logement situé ${esc(adresseBien(x.bien))}.</p><p>Je vous signale un impayé de loyer : <b>${eur(d.montant)}</b>, correspondant à ${esc(d.nbMois)} échéance(s) non réglée(s) (part restant à la charge du locataire).</p><p>Le décompte de la dette est joint. Je reste à votre disposition pour la mise en place d'un plan d'apurement.</p>`, pj:['Décompte de la dette (relevé du compte locatif)']}) },
  mandat_commissaire: { l:'Saisine d\'un commissaire de justice', g:'incident', ic:'🏛️', envoi:'simple', d:'Commandement de payer ou d\'assurer, signification d\'un congé, constat, abandon du logement, petite créance, exécution du jugement.',
    valid:(x,d)=>{
      if(d.objet==='petite_creance' && num(d.montant)+num(d.autres)>5000) return {msg:'La procédure simplifiée de recouvrement des petites créances est limitée à 5 000 € (article L125-1 du code des procédures civiles d\'exécution). Au-delà : injonction de payer ou assignation.', champ:'montant'};
      if(d.objet==='conge' && !d.congeDoc) return {msg:'Choisissez le congé à faire signifier (préparez-le d\'abord dans « Courriers »).', champ:'congeDoc'};
      if(['constat','abandon'].includes(d.objet) && !String(d.faits||'').trim()) return {msg:d.objet==='abandon'?'Indiquez ce qui laisse penser que le logement est abandonné.':'Décrivez ce qu\'il faut constater.', champ:'faits'};
      if(d.objet==='execution' && !d.dateJugement) return {msg:'Indiquez la date du jugement.', champ:'dateJugement'};
      return null; },
    f:(x, pre)=>{ const c=compteLocatif(x.bail); const dc=delaiCommandement(x.bail); const P=['payer','petite_creance','execution'];
      const conges=STATE.docs.filter(z=>z.bailId===x.bail.id && z.type==='conge_bailleur').sort((a,b)=>(b.createdAt||'').localeCompare(a.createdAt||''));
      const jg=x.bail.jugement||{}; const empl=(x.bail.locataires||[]).map(l=>l.employeur?nomPersonne(l)+' : '+l.employeur:'').filter(Boolean).join(' ; ');
      return [ {n:'objet', l:'Que demandez-vous à l\'étude ?', t:'select', v:(pre&&pre.objet)||'payer', o:[['payer','Commandement de payer visant la clause résolutoire'],['assurer','Commandement de justifier de l\'assurance (article 7 g)'],['conge','Signifier un congé'],['constat','Constat (troubles, dégradations, occupation)'],['abandon','Logement abandonné (article 14-1)'],['petite_creance','Recouvrement d\'une petite créance (5 000 € au plus)'],['execution','Exécution d\'un jugement'],['maintien','Locataire resté après la fin du bail']]},
        {n:'cj', l:'Nom et adresse de l\'étude', t:'textarea', v:(x.bail.procedure||{}).etude||''},
        {n:'montant', l:'Loyers et charges dus (€)', t:'number', v:detteClauseLoc(c), col:2, quand:P},
        {n:'autres', l:'Autres sommes : réparations… (€)', t:'number', v:c.nonLocatif>0.005?c.nonLocatif:'', col:2, quand:P, h:'Hors frais de commissaire de justice : ceux-là sont demandés au juge.'},
        ...infoCaf(c, true).map(f=>Object.assign(f,{quand:['payer']})),
        {n:'infoPayer', t:'info', quand:['payer'], l:'Le commandement de payer est délivré par un commissaire de justice (ex-huissier). Vous avancez ses frais ; le juge peut ensuite les mettre à la charge du locataire au titre des dépens. Il est signifié à chaque locataire et dénoncé à la caution dans les 15 jours. Délai à mentionner pour ce bail : <b>'+dc.txt+'</b>'+(dc.ancien?' (bail conclu avant le 29 juillet 2023 : la loi du 27 juillet 2023 ne s\'applique pas aux baux en cours, avis de la Cour de cassation du 13 juin 2024).':'.')+' Une fois le commandement délivré, notez sa date dans « Suivi de la procédure » (fiche du bail).'},
        {n:'infoAssurer', t:'info', quand:['assurer'], l:'Le commandement oblige le locataire à justifier de son assurance dans le mois ; à défaut, la clause résolutoire du bail joue (article 7 g et article 24 de la loi du 6 juillet 1989). Vous pouvez aussi souscrire l\'assurance pour son compte (Demande d\'attestation › mise en demeure).'+(x.bail.assuranceEcheance?' Dernière attestation : valable jusqu\'au '+fdate(x.bail.assuranceEcheance)+'.':' Aucune attestation enregistrée.')},
        {n:'congeDoc', l:'Congé à signifier', t:'select', quand:['conge'], v:(pre&&pre.congeDoc)||(conges[0]||{}).id||'', o:[['','— choisir —']].concat(conges.map(z=>[z.id, 'Congé préparé le '+fdate(z.createdAt)+((z.data||{}).motif?' ('+({vente:'vente',reprise:'reprise',legitime:'motif légitime'}[z.data.motif]||z.data.motif)+')':'')]))},
        {n:'infoConge', t:'info', quand:['conge'], l:'La signification vaut même si le locataire est absent : l\'acte est remis à un proche ou déposé à l\'étude, avec un avis de passage. C\'est la date de l\'acte qui compte. Le commissaire de justice signifie un acte à chaque locataire et au conjoint ou partenaire connu.'+(x.bail.congeBailleur&&x.bail.congeBailleur.limite?' À faire recevoir au plus tard le <b>'+fdate(x.bail.congeBailleur.limite)+'</b> : prévenez l\'étude de cette date.':'')},
        {n:'faits', l:'Ce qu\'il faut constater : faits, dates, heures, témoins', t:'textarea', rows:4, quand:['constat','abandon'], h:'Logement abandonné : courrier qui s\'accumule, compteurs coupés, voisins qui ne voient plus le locataire, loyers impayés…'},
        {n:'infoAbandon', t:'info', quand:['abandon'], l:'Article 14-1 de la loi du 6 juillet 1989 : le commissaire de justice met le locataire en demeure de justifier qu\'il occupe le logement. Sans réponse dans le mois, il constate l\'abandon par procès-verbal, puis le juge ordonne la reprise des lieux. Ne reprenez jamais le logement sans cette décision.'},
        {n:'infoPetite', t:'info', quand:['petite_creance'], l:'Procédure simplifiée de recouvrement des petites créances (article L125-1 du code des procédures civiles d\'exécution) : 5 000 € au plus, sans juge, mais seulement si le débiteur accepte l\'accord proposé par le commissaire de justice. Elle ne permet pas de résilier le bail.'},
        {n:'dateJugement', l:'Date du jugement', t:'date', v:jg.date||'', col:2, quand:['execution']},
        {n:'tribunal', l:'Tribunal (ville)', t:'text', v:'', col:2, quand:['execution']},
        {n:'banque', l:'Banque du locataire, si vous la connaissez', t:'text', v:'', col:2, quand:['execution'], h:'D\'après ses virements ou prélèvements.'},
        {n:'employeur', l:'Employeur connu', t:'text', v:empl, col:2, quand:['execution'], h:'Depuis le 1er juillet 2025, la saisie des rémunérations est conduite par le commissaire de justice.'},
        ...infoDecence(x), ...infoSurendettement(x),
        ...(x.bl.type==='indivision'?[{n:'infoIndiv', t:'info', l:'Indivision : la lettre est signée par les indivisaires. L\'ordre doit être donné par ceux qui détiennent au moins les deux tiers des droits indivis (article 815-3 du code civil) ; à défaut, par tous.'}]:[]) ]; },
    gen:(x,d)=>{ const o=d.objet||'payer'; const b=x.bail; const t=todayISO();
      const locs=(b.locataires||[]).map(nomPersonne); const cj=conjointLocataire(b); const dest=locs.concat(cj?[cj.nom]:[]);
      const chacun = dest.length>1 ? `<p>Je vous remercie de signifier l'acte séparément à chacun de ses destinataires : ${dest.map(esc).join(' ; ')}${cj?' ('+(cj.lien==='pacs'?'partenaire de PACS':'conjoint')+' du locataire, cotitulaire du bail, article 9-1 de la loi du 6 juillet 1989)':''}.</p>` : '';
      const cautions=(x.garants||[]).filter(g=>g.type==='personne');
      const sortis=solidairesSortis(b);
      const qui = `${esc(locs.join(', '))}, ${locs.length>1?'locataires':'locataire'} du logement situé ${esc(adresseLogementComplete(x.bien))}`;
      let objet, corps, pj=['Fiche des parties (ci-jointe)','Copie du bail et de ses avenants'];
      if(o==='payer'){
        objet='Demande de délivrance d\'un commandement de payer visant la clause résolutoire';
        corps=`<p>Je vous remercie de bien vouloir délivrer un commandement de payer visant la clause résolutoire à ${qui}, pour une dette de loyers et charges de <b>${eur(d.montant)}</b> arrêtée au ${fdate(t)}${num(d.autres)>0?`, à laquelle s'ajoutent ${eur(d.autres)} d'autres sommes (réparations) qui ne relèvent pas de la clause résolutoire`:''}.</p><p>Le bail a été conclu le ${fdate(b.dateSignature||b.dateDebut)} : ${delaiCommandement(b).ancien?'antérieur à la loi du 27 juillet 2023, il reste soumis au délai de <b>deux mois</b> prévu par sa clause résolutoire (avis de la Cour de cassation du 13 juin 2024, n° 24-70.002)':'le délai est de <b>six semaines</b>'}. Montant mensuel actuel du loyer et des charges : ${eur(totalMensuel(b))}.</p>`+chacun
          +(sortis.length?`<p>${sortis.map(s=>esc(nomPersonne(s))+', ancien colocataire parti le '+fdate(s.sortiLe)+', reste tenu solidairement jusqu\'au '+fdate(s.solidariteJusquau)).join(' ; ')} (article 8-1 de la loi du 6 juillet 1989), pour les sommes nées avant cette date.</p>`:'')
          +(cautions.length?`<p>Je vous remercie de dénoncer le commandement à ${cautions.length>1?'chacune des cautions':'la caution'} dans les quinze jours : ${cautions.map(g=>esc(nomPersonne(g)+', '+(g.adresse||''))).join(' ; ')}.</p>`:'')
          +`<p>Merci de m'indiquer la date de signification${cautions.length?' et celle de la dénonciation':''} : je suis le délai à partir de ces dates.</p>`;
        pj=pj.concat(['Décompte détaillé de la dette','Copies des relances et de la mise en demeure'], cautions.length?['Acte(s) de cautionnement']:[]);
      } else if(o==='assurer'){
        objet='Demande de délivrance d\'un commandement de justifier de l\'assurance des risques locatifs';
        corps=`<p>${qui}, ${locs.length>1?'ne m\'ont pas':'ne m\'a pas'} justifié de l'assurance des risques locatifs${b.assuranceEcheance?' depuis le '+fdate(b.assuranceEcheance):''}, malgré ma demande. Je vous remercie de lui délivrer un commandement d'avoir à justifier de cette assurance, visant la clause résolutoire du bail (article 7 g et article 24 de la loi du 6 juillet 1989) : à défaut de justification dans le mois, la clause résolutoire sera acquise.</p>`+chacun;
        pj=pj.concat(['Copie de la demande d\'attestation restée sans réponse']);
      } else if(o==='conge'){
        const z=byId('docs', d.congeDoc)||{}; const cg=b.congeBailleur&&(!b.congeBailleur.docId||b.congeBailleur.docId===z.id)?b.congeBailleur:null;
        objet='Demande de signification d\'un congé';
        corps=`<p>Je vous remercie de bien vouloir signifier à ${qui}, le congé ci-joint, établi le ${fdate(z.createdAt||t)}${cg&&cg.echeance?', pour l\'échéance du bail au '+fdate(cg.effet||cg.echeance):''}.</p>${cg&&cg.limite?`<p><b>Il doit être reçu au plus tard le ${fdate(cg.limite)}</b>${t>cg.limite?' : cette date est passée, merci de me dire si le congé peut encore valoir pour l\'échéance suivante':''}.</p>`:''}${(z.envois||[]).some(e=>e.canal==='nonreclame')?'<p>Le pli recommandé m\'est revenu sans avoir été retiré : il ne vaut pas réception.</p>':''}`+(chacun||'<p>Merci de m\'indiquer la date de l\'acte et le mode de remise.</p>');
        pj=['Congé à signifier'+(dest.length>1?' ('+dest.length+' exemplaires)':''),'Copie du bail'].concat((z.data||{}).motif==='vente'&&b.type==='vide'?['Notice et texte de l\'article 15-II annexés au congé']:[]);
      } else if(o==='constat'){
        objet='Demande de procès-verbal de constat';
        corps=`<p>Je vous remercie de bien vouloir dresser un procès-verbal de constat concernant le logement situé ${esc(adresseLogementComplete(x.bien))}, loué à ${esc(locs.join(', '))} :</p><p>${esc(d.faits).replace(/\n/g,'<br>')}</p><p>Les troubles se produisant à certains moments, je vous remercie de me faire connaître vos disponibilités ; un constat dressé au moment des faits a seul une force probante certaine devant le juge.</p>`;
        pj=['Copie du bail','Plaintes ou attestations des voisins, le cas échéant','Copie des mises en demeure déjà adressées'];
      } else if(o==='abandon'){
        objet='Logement paraissant abandonné : procédure de l\'article 14-1 de la loi du 6 juillet 1989';
        corps=`<p>Le logement loué à ${qui}, paraît abandonné : ${esc(d.faits).replace(/\n/g,'<br>')}</p><p>Je vous remercie de mettre en œuvre la procédure de l'article 14-1 : mise en demeure du locataire de justifier qu'il occupe le logement, puis, sans réponse dans le délai d'un mois, procès-verbal des circonstances de l'abandon, en vue de la reprise des lieux ordonnée par le juge.</p>`+chacun;
        pj=pj.concat(['Décompte des loyers impayés, le cas échéant']);
      } else if(o==='petite_creance'){
        objet='Recouvrement d\'une petite créance (article L125-1 du code des procédures civiles d\'exécution)';
        corps=`<p>${qui}, ${locs.length>1?'restent':'reste'} me devoir <b>${eur(num(d.montant)+num(d.autres))}</b> arrêtés au ${fdate(t)}${num(d.autres)>0?' (dont '+eur(d.autres)+' d\'autres sommes que le loyer et les charges)':''}. Je vous remercie de mettre en œuvre la procédure simplifiée de recouvrement des petites créances. Je sais qu'elle suppose l'accord du débiteur ; à défaut, je saisirai le juge.</p>`;
        pj=pj.concat(['Décompte détaillé de la dette','Copies des relances et de la mise en demeure']);
      } else if(o==='maintien'){
        const f=b.fin||{}, cg=b.congeBailleur||{};
        objet='Locataire se maintenant dans les lieux après la fin du bail';
        corps=`<p>Le bail de ${qui}, a pris fin le <b>${fdate(f.date)}</b>${cg.recuLe?' par l\'effet du congé reçu le '+fdate(cg.recuLe)+(cg.motif?' (motif : '+({vente:'vente',reprise:'reprise',legitime:'motif légitime et sérieux'}[cg.motif]||cg.motif)+')':''):f.motif?' ('+esc(String(f.motif).toLowerCase())+')':''}. Le locataire se maintient dans les lieux sans droit ni titre.</p><p>Je vous remercie de lui signifier une sommation de quitter les lieux, puis de m'indiquer la suite à donner : assignation devant le juge des contentieux de la protection afin de faire constater la fin du bail, ordonner l'expulsion et fixer l'indemnité d'occupation.</p>`+chacun;
        pj=pj.concat(['Congé et preuve de sa réception','Mise en demeure de quitter les lieux, le cas échéant','Décompte des indemnités d\'occupation']);
      } else {
        const jg=b.jugement||{}; const depuis=paiementsBail(b.id).filter(p=>d.dateJugement && p.date>=d.dateJugement); const tot=r2(depuis.reduce((s,p)=>s+num(p.montant),0));
        objet='Exécution d\'un jugement';
        corps=`<p>Par jugement du ${fdate(d.dateJugement)}${d.tribunal?', le juge des contentieux de la protection du tribunal judiciaire de '+esc(d.tribunal):''}${jg.issue==='resiliation'?' a constaté la résiliation du bail au '+fdate(jg.resilieLe)+' et condamné le locataire au paiement d\'une indemnité d\'occupation':' a statué sur ma demande'}, concernant ${qui}.</p>
          <p>Je vous remercie de bien vouloir ${jg.signifieLe?'':'le faire signifier, puis '}procéder à son exécution${jg.issue==='resiliation'&&!jg.repriseLe?' : commandement de quitter les lieux, puis expulsion si nécessaire, en dehors de la trêve hivernale':''} ; et recouvrer les sommes dues par toute voie utile (saisie sur compte, saisie des rémunérations).</p>
          <p>Décompte arrêté au ${fdate(t)} : <b>${eur(num(d.montant)+num(d.autres))}</b>${tot>0?', après déduction de '+eur(tot)+' reçus depuis le jugement':''}. ${num(b.depot)>0&&!(b.fin&&b.fin.depotRestitueLe)?'Le dépôt de garantie ('+eur(b.depot)+') sera imputé sur la dette lors du décompte de sortie.':''}</p>
          ${d.banque||d.employeur?`<p>Renseignements connus : ${[d.banque?'banque : '+esc(d.banque):'', d.employeur?'employeur : '+esc(d.employeur):''].filter(Boolean).join(' ; ')}.</p>`:''}`;
        pj=['Copie exécutoire du jugement','Fiche des parties (ci-jointe)','Décompte détaillé arrêté à ce jour'];
      }
      return lettre(x,{envoi:'simple', dest:{nom:'Maître', adresse:esc(d.cj||'').replace(/\n/g,'<br>')}, civ:'Maître,', politesse:'Je vous prie d\'agréer, Maître, l\'expression de mes salutations distinguées.', objet,
        signataires:signatairesBailleur(x.bl, x.bien), corps, pj}) + (o==='constat'?'':ficheParties(x)); },
    after:(x,d)=>{ const p=x.bail.procedure=x.bail.procedure||{}; if(String(d.cj||'').trim()) p.etude=d.cj; if((d.objet||'payer')==='payer' && !p.commandementLe){ p.demandeLe=todayISO(); p.montant=num(d.montant); } upsert('baux', x.bail); } },
  quitter_lieux: { l:'Mise en demeure de quitter les lieux', g:'sortie', ic:'🚪', envoi:'lrar', d:'Le bail a pris fin mais le locataire reste : indemnité d\'occupation, départ demandé.',
    show:x=>!!maintienDansLesLieux(x.bail),
    f:(x)=>[ {n:'delai', l:'Délai laissé (jours)', t:'number', v:8, col:2}, {n:'info', t:'info', l:'Cette lettre ne permet pas d\'expulser : seul le juge peut ordonner l\'expulsion, exécutée par un commissaire de justice. Ne changez pas les serrures et ne coupez ni l\'eau ni l\'électricité : c\'est un délit.'}, envoiField('lrar',['lrar','cj','main']) ],
    gen:(x,d)=>{ const b=x.bail, f=b.fin||{}, cg=b.congeBailleur||{};
      return lettreEtConjoint(x,{envoi:d.envoi, objet:'Mise en demeure de quitter les lieux — bail expiré le '+fdate(f.date), corps:`<p>Votre bail a pris fin le <b>${fdate(f.date)}</b>${cg.recuLe?', par l\'effet du congé que vous avez reçu le '+fdate(cg.recuLe):f.motif?' ('+esc(String(f.motif).toLowerCase())+')':''}. Vous occupez depuis lors le logement sans droit ni titre.</p>
        <p>Vous êtes redevable, jusqu'à la libération effective des lieux et la restitution des clés, d'une indemnité d'occupation mensuelle de <b>${eur(totalMensuel(b))}</b>, égale au loyer et aux charges, sous réserve de sa fixation par le juge. Les sommes que vous versez sont reçues à ce titre et ne valent pas conclusion d'un nouveau bail.</p>
        <p><b>Je vous mets en demeure de libérer les lieux et de me restituer les clés dans un délai de ${esc(d.delai||8)} jours</b> à compter de la réception de ce courrier, après un état des lieux de sortie dont nous conviendrons de la date.</p>
        <p>À défaut, je saisirai le juge des contentieux de la protection afin qu'il constate la fin du bail et ordonne votre expulsion, et je demanderai la condamnation au paiement des indemnités d'occupation.</p>`}); },
    mail:x=>({o:'Fin du bail — libération du logement', c:`Bonjour,\n\nVotre bail a pris fin le ${fdate((x.bail.fin||{}).date)}. Je vous adresse ce jour par lettre recommandée une mise en demeure de libérer le logement ; une copie est jointe.\n\n${nomBailleur(x.bl)}`}) },
  creance_surendettement: { l:'Déclaration de créance (surendettement)', g:'incident', ic:'📑', envoi:'lrar', d:'Le dossier de surendettement du locataire est recevable : déclarez la dette à la commission.',
    show:x=>!!surendettement(x.bail),
    f:(x)=>{ const s=x.bail.surendettement||{}; const c=compteLocatif(x.bail, s.recevableLe||todayISO());
      return [ {n:'dossier', l:'N° du dossier de surendettement', t:'text', v:s.numero||'', col:2}, {n:'montant', l:'Dette à la date de recevabilité (€)', t:'number', v:c.reclamable>0.005?c.reclamable:'', col:2},
        {n:'adresseCom', l:'Adresse du secrétariat de la commission (Banque de France)', t:'textarea', v:'', h:'Elle figure sur le courrier de la commission qui vous informe de la recevabilité.'},
        {n:'info', t:'info', l:'Déclarez toutes les sommes nées avant la recevabilité ; joignez le décompte. Le loyer courant reste dû après cette date. Vous pouvez contester l\'état des dettes ou les mesures dans les délais indiqués par la commission.'}, envoiField('lrar') ]; },
    gen:(x,d)=>{ const s=x.bail.surendettement||{};
      return lettre(x,{envoi:d.envoi, dest:{nom:'Commission de surendettement des particuliers', adresse:esc(d.adresseCom||'').replace(/\n/g,'<br>')}, objet:'Déclaration de créance'+(d.dossier?' — dossier n° '+esc(d.dossier):'')+' — '+esc(nomsLocataires(x.bail)),
        corps:`<p>Je suis le bailleur de ${esc(nomsLocataires(x.bail))}, ${plu(x,'locataire','locataires')} du logement situé ${esc(adresseLogementComplete(x.bien))}, en vertu d'un bail du ${fdate(x.bail.dateSignature||x.bail.dateDebut)}.</p>
        <p>Informé(e) de la recevabilité de son dossier${s.recevableLe?' le '+fdate(s.recevableLe):''}, je déclare une créance de <b>${eur(d.montant)}</b> au titre des loyers et charges impayés arrêtés à cette date, selon le décompte joint.</p>
        <p>Le loyer mensuel en cours, de ${eur(totalMensuel(x.bail))} charges comprises, reste dû à chaque échéance. Je vous remercie de me tenir informé(e) des suites données au dossier.</p>`, pj:['Décompte détaillé de la dette','Copie du bail']}); } },
  troubles_voisinage: { l:'Mise en demeure — troubles de voisinage', g:'incident', ic:'🔊', envoi:'lrar', d:'Bruit, nuisances, plaintes de voisins.',
    f:()=>[ {n:'faits', l:'Faits constatés (dates, nature)', t:'textarea', req:true, rows:4}, {n:'infoConstat', t:'info', l:'Des faits que vous rapportez seul pèsent peu devant le juge. Rassemblez les plaintes écrites des voisins et faites dresser un constat par un commissaire de justice au moment des troubles (Saisine d\'un commissaire de justice › Constat).'}, envoiField('lrar') ],
    gen:(x,d)=>lettreEtConjoint(x,{envoi:d.envoi, objet:'Troubles de voisinage — mise en demeure', corps:`<p>Mon attention a été attirée sur les faits suivants : ${esc(d.faits)}.</p><p>Je vous rappelle que l'article 7 b) de la loi du 6 juillet 1989 vous oblige à user paisiblement du logement. Le bailleur est lui-même tenu de faire cesser les troubles causés aux voisins par ses locataires.</p><p>Je vous mets en demeure de faire cesser ces troubles immédiatement. À défaut, je pourrai demander au juge la résiliation du bail.</p>`}) },
  manquement: { l:'Mise en demeure — manquement au bail', g:'incident', ic:'📋', envoi:'lrar', d:'Défaut d\'entretien, sous-location, travaux non autorisés, usage non conforme…',
    f:()=>[ {n:'motif', l:'Manquement', t:'select', o:[['entretien','Défaut d\'entretien du logement'],['souslocation','Sous-location sans accord écrit (y compris location touristique)'],['travaux','Transformation des lieux sans accord écrit'],['usage','Usage non conforme à la destination (activité commerciale…)'],['acces','Refus d\'accès pour travaux urgents ou nécessaires'],['autre','Autre']]},
      {n:'faits', l:'Faits constatés', t:'textarea', req:true}, envoiField('lrar') ],
    gen:(x,d)=>{ const t={entretien:'l\'article 7 c) et d) de la loi du 6 juillet 1989 (entretien courant et menues réparations, décret n° 87-712)', souslocation:'l\'article 8 de la loi du 6 juillet 1989 qui interdit toute sous-location sans l\'accord écrit du bailleur, y compris sur le prix', travaux:'l\'article 7 f) de la loi du 6 juillet 1989 (pas de transformation sans accord écrit ; remise en état possible à vos frais)', usage:'l\'article 7 b) de la loi du 6 juillet 1989 (usage paisible suivant la destination prévue au bail)', acces:'l\'article 7 e) de la loi du 6 juillet 1989 (obligation de laisser exécuter les travaux nécessaires)', autre:'les obligations prévues à votre bail'}[d.motif];
      return lettre(x,{envoi:d.envoi, objet:'Mise en demeure de respecter vos obligations locatives', corps:`<p>J'ai constaté les faits suivants : ${esc(d.faits)}.</p><p>Ces faits contreviennent à ${t}.</p><p>Je vous mets en demeure d'y remédier dans un délai de 15 jours à compter de la réception de ce courrier. À défaut, je me réserve la possibilité de saisir le juge des contentieux de la protection.</p>`}); } },
  avis_travaux: { l:'Information de travaux dans le logement', g:'incident', ic:'🛠️', envoi:'lrar', d:'Prévenir le locataire avant des travaux (nature, dates, accès).',
    f:()=>[ {n:'nature', l:'Nature des travaux', t:'textarea', req:true}, {n:'debut', l:'Début', t:'date', col:3}, {n:'duree', l:'Durée estimée (jours)', t:'number', col:3}, {n:'acces', l:'Horaires d\'accès', t:'text', v:'du lundi au vendredi, 9 h – 17 h', col:3}, envoiField('lrar',['lrar','main','simple','mail']) ],
    gen:(x,d)=>lettre(x,{envoi:d.envoi, objet:'Information préalable — travaux dans votre logement', corps:`<p>Conformément à l'article 7 e) de la loi du 6 juillet 1989, je vous informe que des travaux seront réalisés dans le logement : ${esc(d.nature)}.</p><p>Ils débuteront le ${fdate(d.debut)} pour une durée estimée de ${esc(d.duree||'—')} jour(s). L'accès au logement sera nécessaire ${esc(d.acces)} ; aucun travail ne sera réalisé les samedis, dimanches et jours fériés sans votre accord.</p>${num(d.duree)>21?'<p>Ces travaux durant plus de 21 jours, le loyer sera diminué à proportion du temps et de la partie du logement dont vous serez privé(e).</p>':''}`}) },
  visites: { l:'Organisation de visites (vente / relocation)', g:'incident', ic:'🚪', envoi:'simple', d:'Visites limitées à 2 heures par jour ouvrable.',
    f:(x)=>[ {n:'motif', l:'Motif', t:'select', o:(congeEnCours(x.bail)?[['relocation','Relocation (pendant le préavis)']]:[]).concat([['vente','Vente du logement']]), h:congeEnCours(x.bail)?'':'Relocation : seulement une fois un congé donné (par le locataire ou par vous). Sans congé ni projet de vente, le locataire n\'a pas à laisser visiter.'}, {n:'creneaux', l:'Créneaux proposés', t:'textarea', v:'Du lundi au vendredi, de 17 h à 19 h'}, envoiField('simple') ],
    gen:(x,d)=>lettre(x,{envoi:d.envoi, objet:'Organisation des visites du logement', corps:`<p>${d.motif==='vente'?'Je vous informe de mon projet de vendre le logement que vous occupez.':visitesMotifTxt(x)} ${x.bail.clauseVisites?'Comme le prévoit votre bail, je vous remercie de laisser visiter le logement':'Je vous remercie de bien vouloir permettre ces visites'}, dans la limite de deux heures par jour ouvrable, hors dimanches et jours fériés (article 4 a) de la loi du 6 juillet 1989).</p><p>Je vous propose les créneaux suivants : ${esc(d.creneaux).replace(/\n/g,'<br>')}. Je vous préviendrai à l'avance de chaque visite et reste ouvert(e) à vos propositions.</p>`}) },
  reponse_travaux: { l:'Réponse à une demande de réparation du locataire', g:'incident', ic:'🔧', envoi:'simple', d:'Accord, intervention planifiée, ou réparation locative à sa charge.',
    f:()=>[ {n:'demande', l:'Demande reçue (objet, date)', t:'text', req:true}, {n:'reponse', l:'Réponse', t:'select', o:[['accord','J\'interviens (réparation à ma charge)'],['locative','Réparation locative à la charge du locataire'],['visite','Je dois d\'abord constater sur place']]}, {n:'detail', l:'Précisions (date d\'intervention, artisan…)', t:'textarea'}, envoiField('simple') ],
    gen:(x,d)=>lettre(x,{envoi:d.envoi, objet:'Votre demande : '+esc(d.demande), corps:{accord:`<p>J'ai bien reçu votre demande concernant : ${esc(d.demande)}. Cette réparation m'incombe : ${esc(d.detail||'je vous recontacte très vite pour fixer l\'intervention')}.</p>`, locative:`<p>J'ai bien reçu votre demande concernant : ${esc(d.demande)}. Il s'agit d'une réparation locative ou d'un entretien courant à la charge du locataire, selon la liste du décret n° 87-712 du 26 août 1987. ${esc(d.detail||'')}</p><p>Il en irait autrement si la panne venait de la vétusté, d'une malfaçon, d'un vice de construction, d'un cas fortuit ou d'un cas de force majeure (article 7 d) de la loi du 6 juillet 1989) : dans ce cas, dites-le-moi, la réparation serait à ma charge. Je reste disponible pour vous indiquer un artisan si besoin.</p>`, visite:`<p>J'ai bien reçu votre demande concernant : ${esc(d.demande)}. Afin de déterminer les travaux nécessaires, je vous propose de passer constater sur place ${esc(d.detail||'dans les 15 prochains jours : merci de m\'indiquer vos disponibilités')}. S'il s'avère que le logement ne répond plus aux critères de décence (humidité, chauffage, sécurité…), les travaux nécessaires seront à ma charge.</p>`}[d.reponse]}) },
  avenant: { l:'Avenant au bail', g:'incident', ic:'✍️', envoi:'main', d:'Modifier le bail d\'un commun accord (colocataire, charges, durée mobilité…).',
    f:()=>[ {n:'objet', l:'Objet de l\'avenant', t:'text', req:true, ph:'Ex. : départ d\'un colocataire et entrée de …'}, {n:'texte', l:'Clauses modifiées', t:'textarea', rows:6, req:true}, {n:'effet', l:'Date d\'effet', t:'date', v:todayISO()} ],
    gen:(x,d)=>`<div class="docsheet bail">${papier(x,{nature:'Avenant au bail', paraphe:true})}<h1 class="center">Avenant au contrat de location</h1>
      <p>Entre ${esc(nomBailleur(x.bl))}, bailleur, et ${esc(nomsLocataires(x.bail))}, ${plu(x,'locataire','locataires')}, concernant le bail du logement situé ${esc(adresseBien(x.bien))}, prenant effet le ${fdate(x.bail.dateDebut)}.</p>
      <h2>Objet</h2><p>${esc(d.objet)}</p><h2>Modifications</h2><p>${esc(d.texte).replace(/\n/g,'<br>')}</p>
      <p>Date d'effet : ${fdate(d.effet)}. Toutes les autres clauses du bail demeurent inchangées.</p>
      <p>Fait à ${esc(villeSignature(x))}, le ${fdate(todayISO())}, en autant d'exemplaires que de parties.</p>${sigrow('Le bailleur','Le(s) locataire(s)')}</div>` },
  saisine_cdc: { l:'Saisine de la commission de conciliation', g:'incident', ic:'🤝', envoi:'lrar', d:'Litige (dépôt, charges, réparations, loyer) : démarche gratuite avant le juge.',
    f:()=>[ {n:'objet', l:'Objet du litige', t:'select', o:[['depot','Dépôt de garantie'],['charges','Charges locatives'],['edl','État des lieux'],['reparations','Réparations'],['loyer','Loyer (révision, réévaluation, complément)'],['decence','Décence du logement'],['conge','Congé'],['autre','Autre']]}, {n:'expose', l:'Exposé du litige', t:'textarea', rows:6, req:true}, {n:'adresseCdc', l:'Adresse de la commission (préfecture / DDETS)', t:'textarea'}, envoiField('lrar') ],
    gen:(x,d)=>lettre(x,{envoi:d.envoi, dest:{nom:'Commission départementale de conciliation', adresse:esc(d.adresseCdc||'').replace(/\n/g,'<br>')}, objet:'Saisine de la commission départementale de conciliation',
      corps:`<p>Je souhaite saisir la commission départementale de conciliation d'un litige m'opposant à ${esc(nomsLocataires(x.bail))}, ${plu(x,'locataire','locataires')} du logement situé ${esc(adresseBien(x.bien))}, concernant : <b>${esc({depot:'le dépôt de garantie',charges:'les charges locatives',edl:'l\'état des lieux',reparations:'des réparations',loyer:'le loyer',decence:'la décence du logement',conge:'un congé',autre:'un autre point'}[d.objet])}</b>.</p><p>${esc(d.expose).replace(/\n/g,'<br>')}</p><p>Coordonnées de l'autre partie : ${esc(nomsLocataires(x.bail))}, ${esc(x.bail.fin&&x.bail.fin.adresseNouvelle||adresseBien(x.bien))}.</p>`, pj:['Copie du bail','Pièces justificatives du litige']}) },

  /* ---------------- Fin du bail ---------------- */
  accuse_conge: { l:'Réponse au congé du locataire', g:'sortie', ic:'📩', envoi:'simple', d:'Accuse réception, calcule la date de départ, organise la sortie.',
    f:(x)=>[ {n:'dateReception', l:'Date de réception du congé', t:'date', v:todayISO(), req:true, col:2},
      {n:'reduit', l:'Préavis réduit à 1 mois invoqué (vide)', t:'select', v:x.bien.zoneTendue?'zone':'non', o:[['non','Non — préavis de droit commun'],['zone','Logement en zone tendue'],['mutation','Mutation professionnelle'],['premier','Premier emploi'],['emploi','Perte d\'emploi ou nouvel emploi après une perte'],['violences','Ordonnance de protection ou violences conjugales (poursuites, condamnation)'],['sante','Raison de santé (certificat médical)'],['rsa','Bénéficiaire du RSA ou de l\'AAH'],['social','Attribution d\'un logement social']], col:2, show:()=>x.bail.type==='vide'},
      {n:'adresseNouvelle', l:'Nouvelle adresse du locataire (si connue)', t:'text', v:(x.bail.fin||{}).adresseNouvelle||''},
      {n:'edl', l:'Rendez-vous proposé pour l\'état des lieux de sortie', t:'text', ph:'Ex. : le 30 juin à 10 h'}, envoiField('simple') ],
    gen:(x,d)=>{ const m = x.bail.type==='vide' ? (d.reduit&&d.reduit!=='non'?R('preavisLocReduit'):R('preavisLocVide')) : R('preavisLocMeuble'); const fin=addDays(addMonths(d.dateReception,m),-1);
      return lettre(x,{envoi:d.envoi, objet:'Accusé de réception de votre congé', corps:`<p>J'accuse réception de votre congé, reçu le ${fdate(d.dateReception)}.</p><p>Le préavis applicable étant de ${m} mois${d.reduit&&d.reduit!=='non'?(d.reduit==='zone'?' (préavis réduit, le logement étant situé en zone tendue)':' (préavis réduit — sous réserve du justificatif correspondant)'):''}, votre bail prendra fin le <b>${fdate(fin)}</b>. Le loyer et les charges restent dus jusqu'à cette date, sauf si un nouveau locataire entre dans les lieux plus tôt avec mon accord.</p>
        <p>${d.edl?'Je vous propose de réaliser l\'état des lieux de sortie '+esc(d.edl)+'.':'Je vous contacterai pour fixer la date de l\'état des lieux de sortie.'} Merci de me communiquer votre nouvelle adresse afin de vous restituer le dépôt de garantie dans les délais légaux (un mois si l'état des lieux de sortie est conforme, deux mois sinon).</p>
        <p>Pendant le préavis, je vous remercie ${x.bail.clauseVisites?'de permettre, comme le prévoit votre bail,':'de bien vouloir permettre'} la visite du logement en vue de sa relocation, sur rendez-vous, dans la limite de deux heures par jour ouvrable.</p>`}); },
    after:(x,d)=>{ const m = x.bail.type==='vide' ? (d.reduit&&d.reduit!=='non'?R('preavisLocReduit'):R('preavisLocVide')) : R('preavisLocMeuble');
      x.bail.statut='preavis'; x.bail.fin=Object.assign(x.bail.fin||{}, {date:addDays(addMonths(d.dateReception,m),-1), motif:'Congé du locataire', recuLe:d.dateReception, adresseNouvelle:d.adresseNouvelle||(x.bail.fin||{}).adresseNouvelle}); upsert('baux', x.bail); },
    mail:x=>({o:'Votre congé — fin de bail', c:`Bonjour,\n\nJ'ai bien reçu votre congé. Vous trouverez ci-joint l'accusé de réception avec la date de fin du bail et les prochaines étapes (état des lieux, restitution du dépôt).\n\nBien cordialement,\n${nomBailleur(x.bl)}`}) },
  conge_bailleur: { l:'Congé donné par le bailleur', g:'sortie', ic:'📤', envoi:'lrar', d:'Vente, reprise pour habiter ou motif sérieux — délais contrôlés.',
    show:x=>reconductible(x.bail),
    valid:(x,d)=>{
      if(d.motif==='reprise' && x.bl.type==='morale') return {msg:'Une société (autre qu\'une SCI familiale) ne peut pas donner congé pour reprise : la reprise est réservée aux personnes physiques et aux SCI constituées entre parents et alliés jusqu\'au 4e degré (article 15 de la loi du 6 juillet 1989).', champ:'motif'};
      if(d.motif==='reprise' && !String(d.beneficiaire||'').trim()) return {msg:'Indiquez le nom du bénéficiaire de la reprise.', champ:'beneficiaire'};
      if(d.motif==='reprise' && !String(d.beneficiaireAdresse||'').trim()) return {msg:'Indiquez l\'adresse actuelle du bénéficiaire de la reprise : c\'est une mention obligatoire.', champ:'beneficiaireAdresse'};
      if(d.motif==='reprise' && !String(d.caractere||'').trim()) return {msg:'Justifiez le caractère réel et sérieux de la reprise : c\'est une mention obligatoire.', champ:'caractere'};
      if(d.motif==='vente' && x.bail.type==='vide' && !(num(d.prix)>0)) return {msg:'Indiquez le prix de vente : en location vide, le congé vaut offre de vente au locataire.', champ:'prix'};
      if(d.motif==='legitime' && String(d.motifTexte||'').trim() && (String(d.motifTexte).trim().length<60 || !aDesDates(d.motifTexte))) return {msg:'Le juge exige des faits précis et datés : décrivez chaque manquement avec sa date (ex. : « loyers de mars, avril et juin 2026 payés avec plus de 30 jours de retard »). Un motif vague rend le congé nul.', champ:'motifTexte'};
      if(d.motif==='legitime' && !String(d.motifTexte||'').trim()) return {msg:'Exposez le motif légitime et sérieux.', champ:'motifTexte'};
      return null; },
    f:(x)=>{ const cg=dateLimiteCongeBailleur(x.bail)||{}; const cgV=dateLimiteCongeBailleur(x.bail,{motif:'vente'})||{}; const cgR=dateLimiteCongeBailleur(x.bail,{motif:'reprise'})||{};
      const bl=x.bl, vide=x.bail.type==='vide', en=congeBailleurEnCours(x.bail);
      const motifs=[['vente','Vente du logement']].concat(bl.type==='morale'?[]:[['reprise','Reprise pour y habiter ('+(bl.type==='sci'?'un associé de la SCI':'moi ou un proche')+')']]).concat([['legitime','Motif légitime et sérieux']]);
      const liens = bl.type==='sci' ? [['associe','Associé de la SCI (parent ou allié jusqu\'au 4e degré)']]
        : [['bailleur',bl.type==='indivision'?'Un des indivisaires':'Moi-même'],['conjoint','Conjoint, partenaire de PACS, concubin notoire depuis 1 an au moins'],['ascendant','Ascendant (du bailleur ou de son conjoint, partenaire, concubin)'],['descendant','Descendant (du bailleur ou de son conjoint, partenaire, concubin)']];
      return [ {n:'info', t:'info', l:`${cg.decale?'⚠️ Le délai pour donner congé à l\'échéance en cours est dépassé : le bail sera reconduit. Ce congé vaut pour l\'<b>échéance suivante</b>.<br>':''}Échéance visée : <b>${fdate(cg.echeance)}</b>. Le congé doit être <b>reçu</b> par le locataire au plus tard le <b>${fdate(cg.limite)}</b> (${cg.mois} mois avant). Envoyez-le par lettre recommandée AR, par commissaire de justice ou remettez-le en main propre contre signature : la date de réception compte, pas celle de l'envoi.${diffDays(todayISO(),cg.limite)<10?'<br>⚠️ Délai très court : passez par un commissaire de justice pour une date certaine.':''}${cgV.note?'<br><b>Vente</b> : '+esc(cgV.note):''}${cgR.note?'<br><b>Reprise</b> : '+esc(cgR.note):''}${vide&&!x.bien.dateAcquisition?'<br>Logement acheté alors qu\'il était déjà loué ? Renseignez la date d\'acquisition dans la fiche du logement : les délais en dépendent.':''}${en?'<br>⚠️ Un congé a déjà été préparé le '+fdate(en.creeLe)+' et sa réception n\'est pas notée.':''}`},
        {n:'motif', l:'Motif du congé', t:'radio', v:'vente', o:motifs},
        {n:'prix', l:'Prix de vente proposé au locataire (€)', t:'number', h:vide?'Location vide : le congé vaut offre de vente au locataire, qui a 2 mois pour l\'accepter (droit de préemption).':'Location meublée : pas de droit de préemption du locataire.', col:2},
        {n:'conditions', l:'Conditions de la vente', t:'text', v:'Vente libre, paiement comptant', col:2},
        {n:'beneficiaire', l:bl.type==='sci'?'Associé bénéficiaire de la reprise (nom)':'Bénéficiaire de la reprise (nom)', t:'text', col:2}, {n:'lien', l:'Lien avec le bailleur', t:'select', o:liens, col:2},
        {n:'beneficiaireAdresse', l:'Adresse actuelle du bénéficiaire', t:'text', h:'Mention obligatoire (article 15-I).'},
        {n:'caractere', l:'Caractère réel et sérieux de la reprise (justification)', t:'textarea', h:'Obligatoire depuis la loi ALUR : expliquez pourquoi la reprise est nécessaire.'},
        {n:'motifTexte', l:'Motif légitime et sérieux : faits précis et datés', t:'textarea', h:'Chaque manquement avec sa date : retards de paiement répétés, troubles constatés, défaut d\'assurance… Le juge apprécie leur gravité ; des faits déjà reprochés par écrit au locataire pèsent davantage.'+(courriersReproches(x.bail).length?' Courriers déjà envoyés (cités dans la lettre) : '+courriersReproches(x.bail).map(z=>z.l+' du '+fdate(z.date)).join(' ; ')+'.':' <b>Aucune mise en demeure n\'est enregistrée pour ce bail.</b>')},
        {n:'ageLoc', l:'Le locataire (ou une personne de plus de 65 ans à sa charge) a plus de 65 ans, ou perçoit l\'allocation journalière de présence parentale, avec des ressources sous le plafond du logement conventionné', t:'check', h:'Dans ce cas, vous devez lui proposer un relogement correspondant à ses besoins et possibilités (sauf si vous avez vous-même plus de 65 ans ou des ressources sous ce plafond). Âges appréciés à l\'échéance du bail, ressources à la date du congé.'},
        {n:'info2', t:'info', l:[bl.type==='indivision'?'Indivision : le congé est signé par les indivisaires (accord de ceux qui détiennent au moins les deux tiers des droits, article 815-3 du code civil) ; la vente du logement exigera ensuite l\'accord de tous.':'',
          x.bien.bienCommun?'Bien commun du couple : le congé pour vendre est signé par les deux époux.':'',
          x.bien.usufruit?'Usufruit : seul le congé pour reprise ou pour motif légitime relève de l\'usufruitier ; le congé pour vendre est signé aussi par le nu-propriétaire, qui doit consentir à la vente.':'',
          conjointLocataire(x.bail)?'Le conjoint ou partenaire de PACS du locataire ('+esc(x.bail.conjointLocataire.nom)+') recevra son propre exemplaire : envoyez-le-lui séparément.':'Le locataire est marié ou pacsé et vous le savez ? Indiquez-le dans le bail (Modifier le bail) : son conjoint doit recevoir son propre congé.',
          'Une procédure d\'insalubrité ou de péril en cours suspend la possibilité de donner congé.'].filter(Boolean).join('<br>')},
        envoiField('lrar',['lrar','cj','main']) ]; },
    gen:(x,d)=>{ const cg=dateLimiteCongeBailleur(x.bail,{motif:d.motif})||{}; const vide=x.bail.type==='vide';
      const terme=`<p>Je vous donne congé pour le terme de votre bail, soit le <b>${fdate(cg.echeance)}</b>`;
      const corps = d.motif==='vente' ? `${terme}, en raison de ma décision de <b>vendre le logement</b>.</p>${vide?`<p>Conformément à l'article 15-II de la loi du 6 juillet 1989, ce congé vaut <b>offre de vente</b> à votre profit, au prix de <b>${eur(d.prix)}</b>, aux conditions suivantes : ${esc(d.conditions)}. Cette offre porte sur les locaux loués et leurs dépendances, tels que désignés au bail : ${esc(adresseLogementComplete(x.bien))}${x.bien.annexes?' ; dépendances : '+esc(x.bien.annexes):''}. Elle est valable pendant les deux premiers mois du préavis. Si vous l'acceptez en déclarant recourir à un prêt, le délai de réalisation de la vente est porté à quatre mois.</p><p>Les cinq premiers alinéas du II de l'article 15 de la loi sont reproduits intégralement ci-après.</p>`:''}`
        : d.motif==='reprise' ? `${terme}${cg.effet!==cg.echeance?`. Le logement ayant été acquis le ${fdate(x.bien.dateAcquisition)}, ce congé ne prendra effet que le <b>${fdate(cg.effet)}</b>, deux ans après l'acquisition (article 15-I de la loi du 6 juillet 1989)`:''}, afin de <b>reprendre le logement pour l'habiter</b> au profit de : ${esc(d.beneficiaire)}, demeurant ${esc(d.beneficiaireAdresse)} (${esc({bailleur:x.bl.type==='indivision'?'indivisaire':'le bailleur lui-même',conjoint:'conjoint / partenaire de PACS / concubin notoire',ascendant:'ascendant',descendant:'descendant',associe:'associé de la société civile immobilière bailleresse'}[d.lien]||'')}). Il l'occupera à titre de résidence principale.</p><p>Caractère réel et sérieux de cette décision : ${esc(d.caractere)}</p>`
        : `${terme}, pour le motif légitime et sérieux suivant : ${esc(d.motifTexte)}</p>${courriersReproches(x.bail).length?`<p>Ces manquements vous ont été signalés par : ${courriersReproches(x.bail).map(z=>esc(z.l)+' du '+fdate(z.date)).join(' ; ')}.</p>`:''}`;
      const notice = vide && d.motif!=='legitime';
      return lettreEtConjoint(x,{envoi:d.envoi, signataires:signatairesBailleur(x.bl, x.bien, {vente:d.motif==='vente'}), objet:'Congé pour '+({vente:'vente',reprise:'reprise',legitime:'motif légitime et sérieux'}[d.motif])+' — fin du bail au '+fdate(cg.effet||cg.echeance), corps: corps+`${d.ageLoc?'<p>Compte tenu de votre âge et de vos ressources, je vous propose un relogement correspondant à vos besoins et possibilités, dans les limites géographiques prévues à l\'article 13 bis de la loi du 1er septembre 1948 : (à préciser).</p>':''}<p>À l'expiration du délai de préavis, vous serez déchu(e) de plein droit de tout titre d'occupation. ${notice?'Vous trouverez en annexe la notice d\'information relative aux obligations du bailleur et aux voies de recours et d\'indemnisation du locataire (arrêté du 13 décembre 2017).':''} Pendant le délai de préavis, vous n\'êtes redevable du loyer et des charges que pour le temps où vous occupez réellement le logement.</p>`,
        pj: notice?['Notice d\'information jointe au congé délivré par le bailleur (arrêté du 13 décembre 2017), reproduite en annexe']:[],
        annexe: (d.motif==='vente'&&vide ? texteOfficielHtml('art15_II_5') : '') + (notice ? notice2017Html() : ''),
        legal: (d.motif==='vente'&&vide ? 'Les cinq premiers alinéas du II de l\'article 15 de la loi n° 89-462 du 6 juillet 1989 sont reproduits en annexe du présent congé, comme l\'exige ce même article. ' : '') + (notice ? 'La notice d\'information prévue par l\'arrêté du 13 décembre 2017 est reproduite intégralement en annexe. ' : '') + 'Un congé frauduleux expose le bailleur à une amende pénale pouvant atteindre 6 000 € (30 000 € pour une personne morale) et à des dommages-intérêts.'}); },
    /* le bail ne passe en préavis qu'une fois la réception du congé notée (voir « recu ») */
    after:(x,d,doc)=>{ const cg=dateLimiteCongeBailleur(x.bail,{motif:d.motif})||{};
      x.bail.congeBailleur={docId:doc&&doc.id, motif:d.motif, echeance:cg.echeance, effet:cg.effet||cg.echeance, limite:cg.limite, creeLe:todayISO()}; upsert('baux', x.bail); },
    recu:(x,doc,date)=>{ let c=x.bail.congeBailleur && (!doc || !x.bail.congeBailleur.docId || x.bail.congeBailleur.docId===doc.id) ? x.bail.congeBailleur : null;
      /* congé enregistré avant la 2.10.0 : le bail était mis en préavis dès l'enregistrement ; on reconstitue le congé */
      if(!c && doc && doc.data && !x.bail.congeBailleur && congeAncien(x.bail)){ const cg=dateLimiteCongeBailleur(x.bail,{motif:doc.data.motif, ref:doc.createdAt})||{};
        c=x.bail.congeBailleur={docId:doc.id, motif:doc.data.motif, echeance:cg.echeance, effet:cg.effet||cg.echeance, limite:cg.limite, creeLe:doc.createdAt, ancien:true}; }
      if(!c) return {ok:false, msg:'Ce congé n\'est plus celui en cours sur le bail.'};
      c.recuLe=date;
      if(date>c.limite){ c.horsDelai=true; if(c.ancien && congeAncien(x.bail)){ x.bail.statut='actif'; x.bail.fin=null; } upsert('baux', x.bail); return {ok:false, msg:'Reçu le '+fdate(date)+', après le '+fdate(c.limite)+' : ce congé est tardif. Il ne met pas fin au bail au '+fdate(c.echeance)+', qui est reconduit. Pour l\'échéance suivante, il faudra donner un nouveau congé dans les délais.'}; }
      x.bail.statut='preavis'; x.bail.fin=Object.assign(x.bail.fin||{}, {date:c.effet, motif:'Congé du bailleur ('+({vente:'vente',reprise:'reprise',legitime:'motif légitime et sérieux'}[c.motif]||c.motif)+')', congeRecuLe:date}); upsert('baux', x.bail);
      return {ok:true, msg:'Réception notée : le bail prendra fin le '+fdate(c.effet)+'.'}; } },
  restitution_depot: { l:'Restitution du dépôt de garantie', g:'sortie', ic:'💶', envoi:'lrar', d:'Décompte des retenues justifiées, délai et pénalités calculés.',
    show:x=>x.bail.type!=='mobilite',
    valid:(x,d)=>{ const ret=(d.retenues||'').split('\n').map(s=>s.split(';').map(t=>t.trim())).filter(a=>a[0] && num(a[1])>0);
      if(ret.length && d.conforme==='oui') return {msg:'Vous avez indiqué un état des lieux de sortie conforme à l\'entrée : aucune retenue pour réparation n\'est alors justifiée. Si des dégradations ont été constatées, choisissez « Différences constatées ».', champ:'retenues'};
      if(ret.length && !d.constatCJ && !STATE.docs.some(z=>z.bailId===x.bail.id && z.type==='etat_lieux_sortie')) return {msg:'Aucun état des lieux de sortie n\'est enregistré pour ce bail : sans lui, le juge n\'admettra aucune retenue pour dégradation (article 22). Faites l\'état des lieux de sortie, ou cochez la case si un commissaire de justice en a dressé le constat.', champ:'retenues'};
      const c=num(d.copro); if(!(c>0)) return null;
      if(x.bien.regime!=='copro') return {msg:'La retenue provisoire pour charges n\'est possible qu\'en copropriété.', champ:'copro'};
      const max=r2(num(x.bail.depot)*R('depotRetenueCopro')/100); return c>max+0.005 ? {msg:'La retenue provisoire pour charges de copropriété est limitée à '+R('depotRetenueCopro')+' % du dépôt, soit '+eur(max)+' (article 22 de la loi du 6 juillet 1989).', champ:'copro'} : null; },
    f:(x)=>{ const f=x.bail.fin||{}; const c=compteLocatif(x.bail);
      return [ {n:'remiseCles', l:'Date de remise des clés', t:'date', v:f.remiseCles||f.date||todayISO(), req:true, col:2}, {n:'conforme', l:'État des lieux de sortie', t:'select', v:f.edlConforme===false?'non':'oui', o:[['oui','Conforme à l\'entrée → 1 mois'],['non','Différences constatées → 2 mois']], col:2},
        {n:'adresseNouvelle', l:'Nouvelle adresse du locataire', t:'text', v:f.adresseNouvelle||'', req:true},
        {n:'impayes', l:'Loyers et charges restant dus (€)', t:'number', v:detteLoc(c)||0, col:2, h:'Repris du compte locatif.'},
        {n:'copro', l:'Retenue provisoire pour charges de copropriété (€)', t:'number', v:0, col:2, h:x.bien.regime==='copro'?'20 % du dépôt au maximum, régularisés dans le mois suivant l\'approbation des comptes.':'Uniquement en copropriété.'},
        {n:'constatCJ', l:'L\'état des lieux de sortie a été dressé par un commissaire de justice (constat)', t:'check'},
        {n:'retenues', l:'Retenues pour réparations (une par ligne : description ; montant ; justificatif)', t:'textarea', rows:4, ph:'Trou dans le mur du séjour ; 120 ; devis n°…\nNettoyage du four ; 45 ; facture', h:'Chaque retenue doit être justifiée (devis, facture, constat) et tenir compte de la vétusté — voir l\'outil « Vétusté » dans Courriers.'},
        envoiField('lrar',['lrar','simple','mail']) ]; },
    gen:(x,d)=>{ const lignes=(d.retenues||'').split('\n').map(s=>s.split(';').map(t=>t.trim())).filter(a=>a[0]);
      const tot=r2(lignes.reduce((s,a)=>s+num(a[1]),0)+num(d.impayes)+num(d.copro)); const depot=num(x.bail.depot);
      const mois = d.conforme==='non'?R('depotDelaiNonConforme'):R('depotDelaiConforme'); const limite=addMonths(d.remiseCles, mois);
      let retard=0; if(todayISO()>limite){ let t=limite; while(t<todayISO()){ retard++; t=addMonths(t,1);} } const pen=r2(retard*num(loyerA(x.bail,d.remiseCles).loyerHC)*R('depotPenalite')/100);
      const net=r2(depot-tot+pen);
      return lettre(x,{envoi:d.envoi, dest:{nom:nomsLocataires(x.bail), adresse:esc(d.adresseNouvelle||'')}, objet:'Restitution du dépôt de garantie', corps:`<p>Suite à votre départ du logement et à la remise des clés le ${fdate(d.remiseCles)}, voici le décompte de restitution de votre dépôt de garantie (article 22 de la loi du 6 juillet 1989) :</p>
        ${tableau([['Dépôt de garantie versé', eur(depot)]].concat(num(d.impayes)?[['Loyers et charges restant dus', '− '+eur(d.impayes)]]:[]).concat(lignes.map(a=>[esc(a[0])+(a[2]?' <span class="small">('+esc(a[2])+')</span>':''), '− '+eur(a[1])])).concat(num(d.copro)?[['Retenue provisoire — charges de copropriété (régularisation à l\'approbation des comptes)', '− '+eur(d.copro)]]:[]).concat(pen?[['Majoration légale pour restitution tardive ('+retard+' mois × 10 % du loyer)', '+ '+eur(pen)]]:[]), [net>=0?'Montant restitué':'Reste dû par le locataire', eur(Math.abs(net))])}
        <p>${net>=0?`La somme de <b>${eur(net)}</b> vous est restituée ${x.bail.iban?'par virement':'par le moyen de votre choix'} le ${fdate(todayISO())}.`:`Le dépôt ne couvre pas les sommes dues : je vous remercie de me régler le solde de ${eur(-net)}.`}${lignes.length?' Les justificatifs des retenues sont joints.':''}</p>`, pj: lignes.length?['Justificatifs des retenues (devis, factures)','Copie des états des lieux d\'entrée et de sortie']:[]}); },
    after:(x,d)=>{ x.bail.fin=Object.assign(x.bail.fin||{}, {remiseCles:d.remiseCles, edlConforme:d.conforme!=='non', adresseNouvelle:d.adresseNouvelle, depotRestitueLe:todayISO()}); if(x.bail.statut!=='termine'&&x.bail.statut!=='sortie'){ x.bail.statut='sortie'; x.bail.fin.date=x.bail.fin.date||d.remiseCles; } upsert('baux', x.bail); },
    mail:x=>({o:'Restitution de votre dépôt de garantie', c:`Bonjour,\n\nVous trouverez ci-joint le décompte de restitution de votre dépôt de garantie.\n\nBien cordialement,\n${nomBailleur(x.bl)}`}) },
  resiliation_amiable: { l:'Résiliation amiable du bail', g:'sortie', ic:'🤝', envoi:'main', d:'Fin du bail d\'un commun accord, à une date convenue.',
    f:()=>[ {n:'dateEffet', l:'Date de fin convenue', t:'date', v:todayISO(), req:true}, {n:'conditions', l:'Conditions particulières (préavis supprimé, etc.)', t:'textarea'} ],
    gen:(x,d)=>`<div class="docsheet">${papier(x,{nature:'Protocole'})}<h1>Protocole de résiliation amiable du bail</h1>
      <p>Entre ${esc(nomBailleur(x.bl))}, bailleur, et ${esc(nomsLocataires(x.bail))}, ${plu(x,'locataire','locataires')} du logement situé ${esc(adresseBien(x.bien))}, en vertu d'un bail ayant pris effet le ${fdate(x.bail.dateDebut)}.</p>
      <p>Les parties conviennent, d'un commun accord, de mettre fin au bail le <b>${fdate(d.dateEffet)}</b>. Le loyer et les charges sont dus jusqu'à cette date. Un état des lieux de sortie contradictoire sera établi à cette date ; le dépôt de garantie sera restitué dans les conditions de l'article 22 de la loi du 6 juillet 1989.</p>
      ${d.conditions?'<p>'+esc(d.conditions).replace(/\n/g,'<br>')+'</p>':''}
      <p>Fait à ${esc(villeSignature(x))}, le ${fdate(todayISO())}, en autant d'exemplaires que de parties.</p>${sigrow('Le bailleur — « Bon pour accord »','Le(s) locataire(s) — « Bon pour accord »')}</div>`,
    after:(x,d)=>{ x.bail.statut='preavis'; x.bail.fin=Object.assign(x.bail.fin||{}, {date:d.dateEffet, motif:'Résiliation amiable'}); upsert('baux', x.bail); } },

  /* ---------------- Attestations ---------------- */
  attestation: { l:'Attestation pour le locataire', g:'attest', ic:'📄', envoi:'mail', d:'Loyer (CAF, Action Logement), domicile, paiements à jour, relevé annuel, dépôt, fin de bail, remise des clés…',
    f:(x,p)=>[ {n:'typeAtt', l:'Que doit-elle attester ?', t:'select', v:p.typeAtt||'loyer_caf', o:ATTESTATIONS.filter(a=>!(x.bail.express && a.k==='releve_annuel')).map(a=>[a.k, a.l])},
      {n:'annee', l:'Année (relevé annuel)', t:'select', v:String(parseISO(todayISO()).getFullYear()-1), o:[0,1,2,3].map(i=>{const y=String(parseISO(todayISO()).getFullYear()-i); return [y,y];}), h:'Utilisé seulement pour le relevé annuel des sommes payées.', col:2},
      {n:'destinataire', l:'Destinataire (facultatif)', t:'text', ph:'Ex. : CAF du Rhône, EDF, banque, futur bailleur…', col:2},
      {n:'complement', l:'Complément (facultatif)', t:'textarea'},
      {n:'info', t:'info', l:'Toutes ces attestations sont gratuites. Seule la quittance est une obligation légale sur demande du locataire ; les autres attestations ne peuvent pas vous être imposées, mais les refuser sans raison peut bloquer ses démarches (aides, logement social, futur bailleur). N\'attestez jamais un fait inexact (article 441-7 du Code pénal).'} ],
    gen:(x,d)=>{ const A=ATTESTATIONS.find(a=>a.k===d.typeAtt)||ATTESTATIONS[0]; const corps=A.texte(x,d);
      return `<div class="docsheet">${papier(x,{nature:'Attestation', dest:d.destinataire})}<h1>${A.titre||A.l}</h1>
        <p>Je soussigné(e) ${esc(nomBailleur(x.bl))}${(x.bl.type==='sci'||x.bl.type==='morale')&&x.bl.representant?', représentée par '+esc(x.bl.representant):''}, propriétaire bailleur du logement situé ${esc(adresseBien(x.bien))},</p>${corps}
        ${d.complement?'<p>'+esc(d.complement)+'</p>':''}<p>Attestation établie à la demande de l'intéressé(e), pour servir et valoir ce que de droit.</p>
        <div class="sigrow"><div class="sigbox">Fait à ${esc(villeSignature(x))}, le ${fdate(todayISO())}<div class="line">${esc(nomBailleur(x.bl))}</div></div><div class="sigbox"></div></div>
        <div class="legal">Le fait d'établir une attestation faisant état de faits matériellement inexacts est puni d'un an d'emprisonnement et de 15 000 € d'amende (article 441-7 du Code pénal).</div></div>`; },
    mail:x=>({o:'Votre attestation', c:`Bonjour,\n\nVous trouverez ci-joint l'attestation demandée.\n\nBien cordialement,\n${nomBailleur(x.bl)}`}) },

  autorisation_travaux: { l:'Autorisation de travaux du locataire', g:'attest', ic:'🛠️', envoi:'main', d:'Accord écrit pour des aménagements demandés par le locataire, avec conditions.',
    f:()=>[ {n:'travaux', l:'Travaux autorisés (nature précise)', t:'textarea', req:true},
      {n:'conditions', l:'Conditions', t:'textarea', v:'Travaux réalisés par un professionnel qualifié et assuré, à vos frais, dans le respect des règles de l\'art et du règlement de copropriété.'},
      {n:'remise', l:'À votre départ', t:'select', o:[['conserves','Les aménagements resteront acquis au logement, sans indemnité'],['remise','Vous devrez remettre les lieux dans leur état d\'origine'],['choix','Le bailleur pourra choisir de les conserver ou d\'exiger la remise en état']]},
      {n:'info', t:'info', l:'Sans votre accord écrit, le locataire ne peut pas transformer le logement (article 7 f). Pour une adaptation au handicap ou à la perte d\'autonomie, ou certains travaux de rénovation énergétique, votre silence pendant 2 mois vaut accord.'} ],
    gen:(x,d)=>`<div class="docsheet">${papier(x,{nature:'Autorisation'})}
      <h1>Autorisation de travaux</h1><p>Je soussigné(e) ${esc(nomBailleur(x.bl))}, bailleur, autorise ${esc(nomsLocataires(x.bail))}, ${plu(x,'locataire','locataires')} du logement situé ${esc(adresseBien(x.bien))}, à réaliser les travaux suivants :</p><p><b>${esc(d.travaux).replace(/\n/g,'<br>')}</b></p>
      <p>Conditions : ${esc(d.conditions).replace(/\n/g,'<br>')}</p>
      <p>À la fin du bail : ${esc({conserves:'les aménagements resteront acquis au logement, sans indemnité pour le locataire.',remise:'le locataire remettra les lieux dans leur état d\'origine, à ses frais.',choix:'le bailleur pourra soit conserver les aménagements sans indemnité, soit exiger la remise des lieux en l\'état d\'origine aux frais du locataire.'}[d.remise])}</p>
      <p>Cette autorisation ne vaut que pour les travaux décrits ci-dessus. Les autorisations administratives éventuelles (urbanisme, copropriété) restent à la charge du locataire.</p>${sigrow('Le bailleur','Le(s) locataire(s)')}</div>` },

  autorisation_sous_location: { l:'Autorisation de sous-location', g:'attest', ic:'🔁', envoi:'main', d:'Accord écrit obligatoire, prix compris (article 8).',
    f:(x)=>[ {n:'sousLocataire', l:'Sous-locataire', t:'text', req:true}, {n:'partie', l:'Partie du logement sous-louée', t:'text', v:'Une chambre meublée'},
      {n:'prix', l:'Loyer de la sous-location (€ / mois)', t:'number', req:true, col:2}, {n:'duree', l:'Durée ou dates', t:'text', col:2},
      {n:'info', t:'info', l:`Le prix au m² de la sous-location ne peut pas dépasser celui du loyer principal (${x.bien.surface?eur(r2(loyerA(x.bail,todayISO()).loyerHC/num(x.bien.surface)))+' / m²':'à calculer'}). Le locataire principal reste seul tenu envers vous. Le sous-locataire n'a aucun droit au maintien dans les lieux à la fin du bail principal. La location touristique (type Airbnb) d'un logement loué en résidence principale reste soumise à votre accord et aux règles de la commune.`} ],
    gen:(x,d)=>`<div class="docsheet">${papier(x,{nature:'Autorisation'})}
      <h1>Autorisation de sous-location</h1><p>Je soussigné(e) ${esc(nomBailleur(x.bl))}, bailleur du logement situé ${esc(adresseBien(x.bien))}, autorise ${esc(nomsLocataires(x.bail))}, ${plu(x,'locataire','locataires')}, à sous-louer ${esc(d.partie)} à ${esc(d.sousLocataire)}, pour un loyer de <b>${eur(d.prix)}</b> par mois${d.duree?', '+esc(d.duree):''}, conformément à l'article 8 de la loi du 6 juillet 1989.</p>
      <p>Le locataire s'engage à remettre au sous-locataire une copie de la présente autorisation et du bail en cours. Il demeure seul responsable envers le bailleur du paiement du loyer et des charges et de l'exécution du bail. Le sous-locataire ne peut se prévaloir d'aucun droit à l'encontre du bailleur ni d'aucun titre d'occupation à l'expiration du bail principal.</p>${sigrow('Le bailleur','Le locataire')}</div>` },

  demande_justificatif: { l:'Demande de justificatif au locataire', g:'attest', ic:'📥', envoi:'simple', d:'Entretien de chaudière, ramonage, justificatif de préavis réduit, nouvelle adresse et RIB…',
    f:(x)=>[ {n:'quoi', l:'Document demandé', t:'select', o:[...(appareilIndividuelCombustion(x.bien)?[['chaudiere','Attestation d\'entretien annuel de la chaudière / du chauffe-eau']]:[]),['ramonage','Certificat de ramonage'],...(x.bien.zoneTendue===true?[]:[['preavis','Justificatif du préavis réduit (mutation, emploi, santé, RSA/AAH…)']]),['adresse','Nouvelle adresse et RIB (restitution du dépôt)'],['compteurs','Relevés de compteurs'],['occupants','Conjoint ou partenaire de PACS, nouveau colocataire (pas les personnes hébergées)']]}, {n:'delai', l:'Délai souhaité', t:'text', v:'sous 15 jours'}, envoiField('simple') ],
    gen:(x,d)=>{ if(!d.quoi) d=Object.assign({}, d, {quoi:appareilIndividuelCombustion(x.bien)?'chaudiere':'ramonage'}); const t={chaudiere:['l\'attestation d\'entretien annuel de la chaudière ou du chauffe-eau','L\'entretien annuel des appareils de chauffage individuels est obligatoire (décret n° 2009-649) et à la charge du locataire (décret n° 87-712). Il conditionne aussi la prise en charge par les assurances en cas de sinistre.'],
        ramonage:['le certificat de ramonage','Le ramonage des conduits de fumée est à la charge du locataire au titre de l\'entretien courant, selon la fréquence fixée par le règlement sanitaire départemental.'],
        preavis:['le justificatif permettant de bénéficier du préavis réduit d\'un mois','L\'article 15 de la loi de 1989 impose de préciser le motif et de le justifier au moment de l\'envoi du congé ; à défaut, le préavis de droit commun s\'applique.'],
        adresse:['votre nouvelle adresse postale et un RIB','Ces informations sont nécessaires pour vous restituer le dépôt de garantie et vous adresser la régularisation des charges dans les délais légaux.'],
        compteurs:['un relevé daté des compteurs (eau, électricité, gaz)','Ces relevés sont nécessaires pour la répartition des charges.'],
        occupants:['le nom de votre conjoint ou partenaire de PACS, s\'il habite le logement, et celui de tout nouveau colocataire','Votre conjoint est cotitulaire du bail (article 1751 du Code civil), votre partenaire de PACS peut le devenir sur demande conjointe, et un nouveau colocataire doit être inscrit au bail par avenant. Cette demande ne concerne pas les personnes que vous hébergez : vous restez libre d\'accueillir les personnes de votre choix (article 4 de la loi du 6 juillet 1989).']}[d.quoi];
      return lettre(x,{envoi:d.envoi, objet:'Demande de justificatif', corps:`<p>Je vous remercie de bien vouloir me transmettre ${t[0]} ${esc(d.delai||'')}.</p><p>${t[1]}</p><p>Vous pouvez me l'adresser par courrier ou par e-mail${x.bl.email?' ('+esc(x.bl.email)+')':''}.</p>`, politesse:'Avec mes remerciements, je vous prie d\'agréer mes salutations distinguées.'}); } },
  /* N8 — vente, donation ou succession du logement loué : le bail continue avec le nouveau propriétaire */
  constat_edl: { l:'Constat d\'état des lieux par commissaire de justice', g:'sortie', ic:'🔍', envoi:'simple', d:'Si le locataire est absent ou refuse l\'état des lieux (article 3-2).',
    show:x=>!x.bail.express,
    f:(x)=>[ {n:'cj', l:'Nom et adresse de l\'étude', t:'textarea', v:''}, {n:'sens', l:'État des lieux', t:'select', v:['preavis','sortie'].includes(x.bail.statut)?'sortie':'entree', o:[['entree','d\'entrée'],['sortie','de sortie']], col:2}, {n:'quand', l:'Date souhaitée', t:'text', ph:'Ex. : semaine du 12 janvier', col:2},
      {n:'info', t:'info', l:'Le commissaire de justice avise lui-même les parties au moins sept jours à l\'avance par lettre recommandée. Son coût, fixé par décret, est partagé par moitié entre bailleur et locataire.'} ],
    gen:(x,d)=>lettre(x,{envoi:'simple', dest:{nom:'Maître', adresse:esc(d.cj||'').replace(/\n/g,'<br>')}, civ:'Maître,', politesse:'Je vous prie d\'agréer, Maître, l\'expression de mes salutations distinguées.', objet:'Demande de constat d\'état des lieux '+(d.sens==='sortie'?'de sortie':'d\'entrée')+' (article 3-2 de la loi du 6 juillet 1989)',
      corps:`<p>L'état des lieux ${d.sens==='sortie'?'de sortie':'d\'entrée'} du logement situé ${esc(adresseBien(x.bien))}, loué à ${esc(nomsLocataires(x.bail))}${x.bail.dateDebut?' depuis le '+fdate(x.bail.dateDebut):''}, n'a pas pu être établi contradictoirement et amiablement.</p><p>Je vous remercie de bien vouloir l'établir, conformément à l'article 3-2 de la loi du 6 juillet 1989, en avisant les parties au moins sept jours à l'avance par lettre recommandée avec demande d'avis de réception${d.quand?', si possible '+esc(d.quand):''}. Les frais sont partagés par moitié entre le bailleur et le locataire, au tarif réglementé.</p><p>Coordonnées du locataire : ${esc(nomsLocataires(x.bail))}, ${esc(adresseBien(x.bien))}${(x.locs[0]||{}).tel?', tél. '+esc(x.locs[0].tel):''}.</p>`, pj:['Copie du bail', d.sens==='sortie'?'Copie de l\'état des lieux d\'entrée':''].filter(Boolean)}) },
  changement_proprietaire: { l:'Changement de propriétaire', g:'sortie', ic:'🔑', envoi:'lrar', d:'Vente, donation ou succession du logement loué : le bail continue, le locataire est informé.',
    show:x=>!x.bail.express && ['actif','preavis'].includes(x.bail.statut),
    valid:(x,d)=>!d.nouveau ? {msg:'Choisissez le nouveau propriétaire (créez-le d\'abord dans « Propriétaires » s\'il n\'existe pas).', champ:'nouveau'} : !d.date ? {msg:'Indiquez la date de l\'acte ou du décès.', champ:'date'} : null,
    f:(x)=>{ const autres=STATE.bailleurs.filter(b=>b.id!==x.bl.id);
      return [ {n:'info', t:'info', l:'Le bail se poursuit de plein droit avec le nouveau propriétaire (article 1743 du code civil) : loyer, durée et échéance ne changent pas. C\'est désormais lui qui restituera le dépôt de garantie (article 22 de la loi du 6 juillet 1989).'+(autres.length?'':'<br><b>Créez d\'abord le nouveau propriétaire</b> (menu Propriétaires), puis rouvrez ce courrier.')},
        {n:'nature', l:'Nature de la mutation', t:'select', v:'vente', o:[['vente','Vente'],['donation','Donation'],['succession','Succession (décès du propriétaire)'],['apport','Apport à une société (SCI)']], col:2},
        {n:'date', l:'Date de l\'acte (ou du décès)', t:'date', v:todayISO(), req:true, col:2},
        {n:'nouveau', l:'Nouveau propriétaire', t:'select', o:[['','— choisir —']].concat(autres.map(b=>[b.id, nomBailleur(b)])), req:true, col:2},
        {n:'notaire', l:'Notaire ayant reçu l\'acte (facultatif)', t:'text', col:2},
        {n:'iban', l:'IBAN du nouveau propriétaire pour les loyers', t:'text', h:'Laissé vide : celui enregistré dans sa fiche.'} ]; },
    gen:(x,d)=>{ const nb=byId('bailleurs', d.nouveau)||{}; const x2=Object.assign({}, x, {bl:nb}); const c=compteLocatif(x.bail, d.date);
      const iban=d.iban||nb.iban||''; const ancien=nomBailleur(x.bl);
      const origine={vente:'de la vente consentie par '+esc(ancien), donation:'de la donation consentie par '+esc(ancien), succession:'de la succession de '+esc(ancien), apport:'de l\'apport réalisé par '+esc(ancien)}[d.nature]||'';
      return lettreEtConjoint(x2, {envoi:d.envoi||'lrar', objet:'Changement de propriétaire du logement que vous louez',
        signataires: signatairesBailleur(nb, {}).concat(d.nature!=='succession' ? [ancien+'\nancien propriétaire, pour accord'] : []),
        corps:`<p>Par acte du ${fdate(d.date)}${d.notaire?' reçu par '+esc(d.notaire):''}, à la suite ${origine}, je suis devenu(e) propriétaire du logement que vous louez.</p>
        <p><b>Votre bail se poursuit aux mêmes conditions</b> (article 1743 du code civil) : loyer, charges, durée et échéance sont inchangés.</p>
        <p>À compter de cette date, merci de régler vos loyers et charges à ${esc(nomBailleur(nb))}${iban?', par virement sur le compte '+esc(iban):''}${adresseBailleur(nb)?', '+esc(adresseBailleur(nb)):''}. ${c.soldeLocataire>0.01?`Votre compte arrêté au ${fdate(d.date)} présente un solde dû de ${eur(c.soldeLocataire)}, à régler ${d.nature==='succession'?'aux héritiers':'à '+esc(ancien)} selon ce qui a été convenu dans l'acte.`:`Votre compte est à jour au ${fdate(d.date)}.`}</p>
        <p>Votre dépôt de garantie de ${eur(x.bail.depot)} vous sera restitué par moi-même à votre départ : la loi met cette restitution à la charge du nouveau propriétaire (article 22 de la loi du 6 juillet 1989).</p>
        <p>Merci de m'adresser votre attestation d'assurance habitation à la prochaine échéance, et de me signaler désormais toute demande concernant le logement.</p>`}); },
    after:(x,d)=>{ const b=byId('baux', x.bail.id), bien=byId('biens', x.bien.id); if(!b||!bien||!d.nouveau) return;
      const c=compteLocatif(b, d.date);
      b.mutations=(b.mutations||[]).concat([{date:d.date, nature:d.nature, ancienBailleurId:x.bl.id, nouveauBailleurId:d.nouveau, soldeArrete:r2(c.soldeLocataire||0), depot:num(b.depot), notaire:d.notaire||''}]);
      if(b.bailleurId) b.bailleurId=d.nouveau; if(d.iban) b.iban=d.iban; else if((byId('bailleurs',d.nouveau)||{}).iban) b.iban=byId('bailleurs',d.nouveau).iban;
      delete b.congeBailleur; upsert('baux', b);
      Object.assign(bien, {bailleurId:d.nouveau, dateAcquisition:d.date, origine:{vente:'achat',donation:'donation',succession:'succession',apport:'autre'}[d.nature]||'autre', bienCommun:false, conjointBailleur:'', usufruit:false, nuProprietaire:''}); upsert('biens', bien);
      toast('Le logement est rattaché au nouveau propriétaire. Complétez sa fiche « Propriété » si besoin (bien commun, usufruit).', 6000); } },
  /* N12 — décès du locataire (article 14 de la loi du 6 juillet 1989) */
  deces_locataire: { l:'Décès du locataire', g:'sortie', ic:'🕊️', envoi:'lrar', d:'Transfert du bail à un proche, ou fin du bail et dépôt rendu à la succession.',
    show:x=>!x.bail.express && ['actif','preavis'].includes(x.bail.statut),
    valid:(x,d)=>{ if(!d.date) return {msg:'Indiquez la date du décès.', champ:'date'};
      if(d.issue==='transfert' && !String(d.beneficiaire||'').trim()) return {msg:'Indiquez le nom de la personne qui reprend le bail.', champ:'beneficiaire'};
      if(d.issue==='resiliation' && !String(d.adresseAyants||'').trim()) return {msg:'Indiquez à qui écrire (héritiers ou notaire chargé de la succession) et leur adresse.', champ:'adresseAyants'};
      if(d.issue==='cotitulaire' && (x.bail.locataires||[]).length<2 && !conjointLocataire(x.bail)) return {msg:'Aucun autre titulaire n\'est enregistré sur ce bail : choisissez le transfert à un proche ou la fin du bail.', champ:'issue'};
      return null; },
    f:(x)=>{ const locs=x.bail.locataires||[];
      return [ {n:'info', t:'info', l:'Le bail est transféré (article 14 de la loi du 6 juillet 1989) au conjoint survivant, au partenaire de PACS, ou, s\'ils vivaient avec le locataire depuis au moins un an à la date du décès, au concubin notoire, aux descendants, aux ascendants ou aux personnes à charge. S\'il reste un autre titulaire du bail (époux, colocataire), le bail continue avec lui. Sinon, le bail est résilié de plein droit par le décès.'},
        {n:'defunt', l:'Locataire décédé', t:'select', v:'0', o:locs.map((l,i)=>[String(i), nomPersonne(l)]), col:2}, {n:'date', l:'Date du décès', t:'date', req:true, col:2},
        {n:'issue', l:'Que devient le bail ?', t:'radio', v:locs.length>1?'cotitulaire':'transfert', o:[['cotitulaire','Il continue avec l\'autre titulaire (époux cotitulaire, colocataire)'],['transfert','Il est transféré à un proche qui vivait dans le logement'],['resiliation','Il prend fin : personne ne remplit les conditions']]},
        {n:'beneficiaire', l:'Personne qui reprend le bail (nom et prénom)', t:'text', col:2}, {n:'lien', l:'Lien avec le défunt', t:'select', o:[['conjoint','Conjoint(e) survivant(e)'],['pacs','Partenaire de PACS'],['concubin','Concubin(e) notoire depuis 1 an au moins'],['descendant','Descendant vivant avec lui depuis 1 an au moins'],['ascendant','Ascendant vivant avec lui depuis 1 an au moins'],['charge','Personne à charge vivant avec lui depuis 1 an au moins']], col:2},
        {n:'adresseAyants', l:'Héritiers ou notaire chargé de la succession (nom et adresse)', t:'textarea', h:'Pour la fin du bail : la lettre leur est adressée, et le dépôt de garantie leur sera restitué.'},
        {n:'remiseCles', l:'Date prévue de libération des lieux et de remise des clés', t:'date', col:2},
        envoiField('lrar',['lrar','simple','main']) ]; },
    gen:(x,d)=>{ const locs=x.bail.locataires||[]; const def=locs[+d.defunt||0]||{}; const nd=nomPersonne(def);
      const cond='<p>Je vous adresse mes sincères condoléances.</p>';
      if(d.issue==='resiliation'){ const lignes=String(d.adresseAyants||'').split('\n'); const destN=lignes.shift()||('Ayants droit de '+nd);
        return lettre(x,{envoi:d.envoi, dest:{nom:destN, adresse:lignes.map(esc).join('<br>')}, objet:'Logement loué par '+nd+' — fin du bail à la suite du décès',
          corps:`${cond}<p>${esc(nd)}, locataire du logement situé ${esc(adresseBien(x.bien))}, est décédé(e) le ${fdate(d.date)}. Aucune personne ne remplissant les conditions de l'article 14 de la loi du 6 juillet 1989 pour bénéficier du transfert du bail, celui-ci est <b>résilié de plein droit</b> par le décès.</p>
          <p>Le loyer et les charges restent dus par la succession jusqu'à la libération des lieux et la remise des clés${d.remiseCles?', prévue le '+fdate(d.remiseCles):''}. Je vous propose de convenir d'un rendez-vous pour l'état des lieux de sortie. Les meubles et effets personnels du défunt appartiennent à la succession : il revient aux héritiers de les retirer, je ne peux pas en disposer.</p>
          <p>Le dépôt de garantie de ${eur(x.bail.depot)} sera restitué à la succession${/notaire|ma[iî]tre/i.test(d.adresseAyants)?', entre les mains du notaire,':''} dans les délais légaux suivant la remise des clés, déduction faite des sommes restant dues, justificatifs à l'appui.</p>`}); }
      if(d.issue==='transfert'){ const lien={conjoint:'conjoint(e) survivant(e)',pacs:'partenaire de PACS',concubin:'concubin(e) notoire',descendant:'descendant(e)',ascendant:'ascendant(e)',charge:'personne à charge'}[d.lien]||'';
        return lettre(x,{envoi:d.envoi, dest:{nom:d.beneficiaire, adresse:destLocataire(x).adresse}, objet:'Transfert du bail à la suite du décès de '+nd,
          corps:`${cond}<p>À la suite du décès de ${esc(nd)} le ${fdate(d.date)}, le bail du logement que vous occupez vous est <b>transféré</b> à compter de cette date, en qualité de ${esc(lien)} (article 14 de la loi du 6 juillet 1989)${['concubin','descendant','ascendant','charge'].includes(d.lien)?', sous réserve que vous viviez dans le logement depuis au moins un an à la date du décès : merci de m\'en adresser un justificatif':''}.</p>
          <p>Le bail se poursuit aux mêmes conditions (loyer, charges, durée, échéance) ; le dépôt de garantie versé reste acquis au bail. Je vous propose de signer un avenant constatant ce transfert et de m'adresser une attestation d'assurance habitation à votre nom.</p>`}); }
      const autres=locs.filter((l,i)=>i!==(+d.defunt||0)).map(nomPersonne); const cj=conjointLocataire(x.bail);
      return lettre(x,{envoi:d.envoi, dest:{nom:(autres.length?autres:[cj?cj.nom:'']).join(' et '), adresse:destLocataire(x).adresse}, objet:'Votre bail à la suite du décès de '+nd,
        corps:`${cond}<p>À la suite du décès de ${esc(nd)} le ${fdate(d.date)}, le bail du logement se poursuit avec vous${autres.length>1?', ses cotitulaires':', en qualité de cotitulaire'}, aux mêmes conditions. Le dépôt de garantie reste acquis au bail.</p>
        <p>Merci de m'adresser une attestation d'assurance habitation à jour à votre nom. Je reste à votre disposition si vous souhaitez en parler.</p>`}); },
    after:(x,d)=>{ const b=byId('baux', x.bail.id); if(!b) return; const i=+d.defunt||0; const def=(b.locataires||[])[i]||{};
      b.deces=(b.deces||[]).concat([{date:d.date, nom:nomPersonne(def), issue:d.issue, beneficiaire:d.beneficiaire||'', lien:d.lien||''}]);
      if(d.issue==='transfert'){ const p=String(d.beneficiaire||'').trim().split(/\s+/); b.locataires[i]={civilite:'', prenom:p.length>1?p.slice(0,-1).join(' '):'', nom:p.length>1?p[p.length-1]:p[0]||'', email:'', tel:''}; }
      else if(d.issue==='cotitulaire'){ if(b.locataires.length>1) b.locataires.splice(i,1); else { const cj=conjointLocataire(b); if(cj){ const p=cj.nom.trim().split(/\s+/); b.locataires[i]={civilite:'', prenom:p.length>1?p.slice(0,-1).join(' '):'', nom:p.length>1?p[p.length-1]:p[0]}; delete b.conjointLocataire; } } }
      else { b.statut='preavis'; b.fin=Object.assign(b.fin||{}, {date:d.remiseCles||d.date, motif:'Décès du locataire (bail résilié de plein droit le '+fdate(d.date)+')', adresseNouvelle:d.adresseAyants||''}); }
      upsert('baux', b); } },
};
/* Attestations remises au locataire (registre : clé, libellé, titre, texte) */
const ATTESTATIONS = [
  {k:'loyer_caf', l:'Attestation de loyer (CAF, MSA, Action Logement)', titre:'Attestation de loyer', texte:(x)=>{ const l=loyerA(x.bail,todayISO()); return `<p>atteste que <b>${esc(nomsLocataires(x.bail))}</b> ${plu(x,'est locataire','sont locataires')} de ce logement depuis le ${fdate(x.bail.dateDebut)}, à titre de résidence principale, en vertu d'un bail ${esc(TYPES_BAIL[x.bail.type].l.toLowerCase())}.</p>${tableau([['Loyer mensuel hors charges', eur(l.loyerHC)],[(x.bail.chargesType==='forfait'?'Forfait de charges':'Provision pour charges'), eur(l.charges)]],['Total mensuel', eur(l.loyerHC+l.charges)])}<p>Surface habitable : ${esc(x.bien.surface||'—')} m² — ${esc(x.bien.pieces||'—')} pièce(s) principale(s) — logement ${estMeuble(x.bail)?'meublé':'vide'}.${x.bail.aplTiersPayant?' L\'aide au logement est versée directement au bailleur.':''}</p><p class="small">La CAF propose aussi la saisie de l'attestation de loyer en ligne par le bailleur (espace « Partenaires / bailleurs » de caf.fr).</p>`; }},
  {k:'domicile', l:'Attestation de location (justificatif de domicile)', titre:'Attestation de location', texte:(x)=>`<p>atteste que <b>${esc(nomsLocataires(x.bail))}</b> ${plu(x,'occupe ce logement en qualité de locataire','occupent ce logement en qualité de locataires')} depuis le ${fdate(x.bail.dateDebut)}${['actif','preavis'].includes(x.bail.statut)?', en vertu d\'un bail en cours':', en vertu d\'un bail ayant pris fin le '+fdate((x.bail.fin||{}).date)}.</p><p class="small">L'hébergement à titre gratuit d'un tiers s'atteste par l'occupant lui-même (attestation d'hébergement), et non par le bailleur.</p>`},
  {k:'a_jour', l:'Attestation de paiements à jour (pour un futur bailleur)', titre:'Attestation de paiement des loyers', texte:(x)=>{ const c=compteLocatif(x.bail); return c.soldeLocataire<=0.01 ? `<p>atteste que <b>${esc(nomsLocataires(x.bail))}</b>, ${plu(x,'locataire','locataires')} depuis le ${fdate(x.bail.dateDebut)}, ${plu(x,'est à jour du paiement de ses loyers','sont à jour du paiement de leurs loyers')} et charges à la date du ${fdate(todayISO())}${c.cafAttendue>0.01?' (part restant à sa charge, l\'aide au logement étant versée directement au bailleur)':''}.</p>` : `<p class="neg">Le compte locatif présente un solde dû par le locataire de ${eur(c.soldeLocataire)} : une attestation de paiements à jour ne peut pas être établie. Utilisez plutôt le relevé annuel ou le relevé de compte.</p>`; }},
  {k:'releve_annuel', l:'Relevé annuel des sommes payées', titre:'Récapitulatif annuel des loyers et charges', texte:(x,d)=>{ const an=d.annee; const c=compteLocatif(x.bail, an+'-12-31'); const ls=c.lignes.filter(l=>l.kind==='loyer' && l.key.slice(0,4)===an);
    const payes=c.paiements.filter(p=>p.date.slice(0,4)===an); const tot=payes.reduce((s,p)=>s+num(p.montant),0);
    return `<p>atteste avoir reçu de <b>${esc(nomsLocataires(x.bail))}</b>, au titre de l'année ${an}, les sommes suivantes :</p><table><tr><th>Période</th><th class="num">Loyer</th><th class="num">Charges</th><th class="num">Total dû</th><th>État</th></tr>${ls.map(l=>`<tr><td>${monthLabelCap(l.key)}</td><td class="num">${eur(l.loyerHC)}</td><td class="num">${eur(l.charges)}</td><td class="num">${eur(l.montant)}</td><td>${{paye:'payé',partiel:'partiel',impaye:'impayé',avenir:'à venir'}[l.etat]||''}</td></tr>`).join('')}<tr class="tot"><td>Total</td><td class="num">${eur(ls.reduce((s,l)=>s+l.loyerHC,0))}</td><td class="num">${eur(ls.reduce((s,l)=>s+l.charges,0))}</td><td class="num">${eur(ls.reduce((s,l)=>s+l.montant,0))}</td><td></td></tr></table><p>Montant total des paiements reçus en ${an} : <b>${eur(tot)}</b>${x.bail.aplTiersPayant?' (aide au logement versée au bailleur incluse)':''}.</p>`; }},
  {k:'depot', l:'Attestation de versement du dépôt de garantie', titre:'Attestation de dépôt de garantie', texte:(x)=>`<p>atteste avoir reçu de <b>${esc(nomsLocataires(x.bail))}</b> la somme de <b>${eur(x.bail.depot)}</b> à titre de dépôt de garantie, pour le bail ayant pris effet le ${fdate(x.bail.dateDebut)}. Cette somme ne porte pas intérêt ; elle sera restituée dans les conditions de l'article 22 de la loi du 6 juillet 1989.</p>`},
  {k:'fin_bail', l:'Attestation de fin de bail et de libération des lieux', titre:'Attestation de fin de bail', texte:(x)=>{ const c=compteLocatif(x.bail); const f=x.bail.fin||{}; return `<p>atteste que <b>${esc(nomsLocataires(x.bail))}</b> ${plu(x,'a été locataire','ont été locataires')} de ce logement du ${fdate(x.bail.dateDebut)} au ${fdate(f.date)}${f.remiseCles?', et '+plu(x,'a','ont')+' restitué les clés le '+fdate(f.remiseCles):''}.</p><p>${c.solde<=0.01?'Le compte locatif est soldé : le locataire ne reste redevable d\'aucune somme au titre des loyers et charges.':`À la date de la présente, le compte locatif présente un solde restant dû de ${eur(c.solde)}.`}${f.depotRestitueLe?' Le décompte du dépôt de garantie a été établi le '+fdate(f.depotRestitueLe)+'.':''}</p>`; }},
  {k:'remise_cles', l:'Attestation de remise des clés', titre:'Attestation de remise des clés', texte:(x)=>{ const f=x.bail.fin||{}; const sortie=['sortie','termine'].includes(x.bail.statut); return `<p>atteste ${sortie?`avoir reçu de <b>${esc(nomsLocataires(x.bail))}</b> les clés du logement le ${fdate(f.remiseCles||f.date||todayISO())}`:`avoir remis à <b>${esc(nomsLocataires(x.bail))}</b> les clés du logement le ${fdate(x.bail.dateDebut)}`}.</p><p>Détail des clés et moyens d'accès : ________________________________________________</p>`; }},
  {k:'fournisseur', l:'Attestation pour un fournisseur (énergie, eau, internet, assurance)', titre:'Attestation d\'occupation', texte:(x)=>`<p>atteste que <b>${esc(nomsLocataires(x.bail))}</b> ${plu(x,'est locataire et occupant','sont locataires et occupants')} de ce logement depuis le ${fdate(x.bail.dateDebut)}, et ${plu(x,'est à ce titre habilité(e)','sont à ce titre habilités')} à souscrire en son nom les contrats d'énergie, d'eau, de communications et d'assurance afférents au logement.</p>`},
  {k:'bon_voisinage', l:'Attestation de bon voisinage', titre:'Attestation de bon voisinage', texte:(x)=>`<p>atteste que <b>${esc(nomsLocataires(x.bail))}</b>, ${plu(x,'locataire','locataires')} depuis le ${fdate(x.bail.dateDebut)}, ${plu(x,'n\'a','n\'ont')} fait l'objet, à ma connaissance, d'aucune plainte pour trouble de voisinage ni de manquement à ses obligations locatives.</p>`}
];
/* les deux états des lieux passent par l'éditeur de pièces */
/* Décompte pour le juge (J7) : loyer, charges et autres sommes séparés, échéances prescrites signalées */
function releveHtml(x, c){
  let cumul=0; const evts=[]; c.lignes.filter(l=>l.due<=todayISO()).forEach(l=>{ const autre=l.kind==='extra' && l.nature!=='charges' && l.montant>0;
    evts.push({d:l.due, lib:l.label+(l.due<c.limitePrescription && l.reste>0.005?' *':''), loyer:l.kind!=='extra'&&l.montant>0?l.loyerHC:0, charges:!autre&&l.montant>0?(l.kind==='extra'?l.montant:l.charges):0, autres:autre?l.montant:0, credit:l.montant<0?-l.montant:0}); });
  c.paiements.forEach(p=>evts.push({d:p.date, lib:(p.origine==='caf'?'Aide au logement versée par la CAF/MSA':p.origine==='garant'?'Paiement de la caution':p.origine==='visale'?'Indemnisation Visale':'Paiement '+(p.mode||'')), loyer:0, charges:0, autres:0, credit:num(p.montant)})); evts.sort((a,b)=>a.d.localeCompare(b.d));
  const v=n=>n?eur(n):'';
  const regul = exercicesARegulariser(x.bail);
  return `<div class="docsheet">${papier(x,{nature:'Relevé de compte'})}<h1>Relevé du compte locatif</h1><p class="small">Arrêté au ${fdate(todayISO())}</p>
    <table><tr><th>Date</th><th>Libellé</th><th class="num">Loyer</th><th class="num">Charges</th><th class="num">Autres</th><th class="num">Payé</th><th class="num">Solde</th></tr>${evts.map(e=>{ cumul=r2(cumul+e.loyer+e.charges+e.autres-e.credit); return `<tr><td>${fdateCourt(e.d)}</td><td>${esc(e.lib)}</td><td class="num">${v(e.loyer)}</td><td class="num">${v(e.charges)}</td><td class="num">${v(e.autres)}</td><td class="num">${v(e.credit)}</td><td class="num">${eur(cumul)}</td></tr>`; }).join('')}
    <tr class="tot"><td colspan="6">${c.solde>0?'Reste dû':'Solde'}</td><td class="num">${eur(c.solde)}</td></tr>${c.cafAttendue>0.01?`
    <tr><td colspan="6">dont aide au logement attendue de la CAF/MSA (versée directement au bailleur)</td><td class="num">${eur(c.cafAttendue)}</td></tr>`:''}${c.prescrit>0.01?`
    <tr><td colspan="6">dont échéances antérieures au ${fdate(c.limitePrescription)} (*), prescrites si la prescription est invoquée (article 7-1, ${R('prescriptionLoyers')} ans)</td><td class="num">${eur(c.prescrit)}</td></tr>`:''}${c.nonLocatif>0.01?`
    <tr><td colspan="6">dont sommes autres que le loyer et les charges (hors clause résolutoire)</td><td class="num">${eur(c.nonLocatif)}</td></tr>`:''}${c.fraisProcedure>0.01?`
    <tr><td colspan="6">dont frais de commissaire de justice ou de procédure, avancés par le bailleur : à demander au juge (dépens), non réclamés au locataire</td><td class="num">${eur(c.fraisProcedure)}</td></tr>`:''}${c.cafAttendue>0.01||c.prescrit>0.01||c.fraisProcedure>0.01?`
    <tr class="tot"><td colspan="6">Reste dû par le locataire${c.prescrit>0.01?', hors part prescrite':''}${c.fraisProcedure>0.01?', hors frais de procédure':''}</td><td class="num">${eur(c.reclamable)}</td></tr>`:''}</table>
    ${interetsTxt(x.bail)?`<p class="small">${esc(interetsTxt(x.bail))}</p>`:''}
    ${x.bail.chargesType!=='forfait'?`<p class="small">Les charges facturées sont des provisions${regul&&regul.length?' ; <b>'+plural(regul.length,'exercice')+' pas encore régularisé'+(regul.length>1?'s':'')+'</b> : le juge peut réduire la part des provisions non justifiée (article 23 de la loi du 6 juillet 1989)':', régularisées chaque année sur justificatifs (article 23)'}.</p>`:''}</div>`;
}
DOCS.etat_lieux_entree = { l:'État des lieux d\'entrée', g:'entree', ic:'🔑', envoi:'main', d:'Pièce par pièce, avec photos'+' et inventaire si meublé.', edl:'entree', gen:(x,d)=>genEtatLieux(x,d,'entree') };
DOCS.etat_lieux_sortie = { l:'État des lieux de sortie', g:'sortie', ic:'🚪', envoi:'main', d:'Comparé automatiquement à l\'entrée.', edl:'sortie', gen:(x,d)=>genEtatLieux(x,d,'sortie') };
const GROUPES_DOCS = [
  ['entree','Mise en location','amber'], ['mois','Chaque mois','teal'], ['an','Chaque année','teal'],
  ['incident','Problèmes, impayés, travaux, litiges','brick'], ['sortie','Fin du bail','brick'], ['attest','Attestations','teal']
];
/* types de la v1 */
DOCS.solde = DOCS.restitution_depot; DOCS.conge = DOCS.accuse_conge;
/* =====================================================================================
   DOSSIER POUR LE TRIBUNAL ET L'AVOCAT (audit « avocat » A4, A7, A8)
   Bordereau numéroté (pièces en demande, puis pièces en défense), note de synthèse,
   et liste des fichiers à joindre (documents de l'appli, pièces du coffre-fort).
   ===================================================================================== */
function garantiesTxt(b){ const g=(b.garants||[]).map(x=>x.type==='visale'?'Visale':x.type==='personne'?'caution '+[x.prenom,x.nom].filter(Boolean).join(' '):x.type).filter(Boolean); if(bienDe(b).gli) g.push('assurance loyers impayés'); return g.join(', ')||'aucune'; }
const CANAUX_PREUVE={mail:'e-mail',lrar:'lettre recommandée AR',simple:'lettre simple',main:'remise en main propre',cj:'commissaire de justice'};
function preuvesJointes(doc){ return (STATE.pieces||[]).filter(p=>p.docId===doc.id); }
function preuveEnvoi(d){ const e=(d.envois||[]).filter(z=>CANAUX_PREUVE[z.canal]);
  const aj=preuvesJointes(d).length;
  return (e.length?e.map(z=>CANAUX_PREUVE[z.canal]+' le '+fdateCourt(jourLocal(z.date))+(z.detail?(z.canal==='lrar'?' (n° '+esc(z.detail)+')':' ('+esc(z.detail)+')'):'')).join(' ; '):'<span class="neg">envoi non enregistré</span>')
    +(d.recuLe?' ; reçu le '+fdateCourt(d.recuLe):'')+((d.envois||[]).some(z=>z.canal==='lrar'||z.canal==='cj')?(aj?' ; <b>preuve jointe</b>':' ; <i>avis de réception à joindre</i>'):''); }
function dossierContentieux(bailId){
  const x=ctxBail(bailId); if(!x) return null; const b=x.bail; const c=compteLocatif(b); const t=todayISO();
  const docs=STATE.docs.filter(d=>d.bailId===b.id).sort((a,z)=>(a.createdAt||'').localeCompare(z.createdAt||''));
  const de=(...types)=>docs.filter(d=>types.includes(d.type));
  const pieces=[];
  const ajoute=(l, d, note, sect)=>pieces.push({l, date:d?d.createdAt:'', preuve:d?preuveEnvoi(d):'', note:note||'', doc:d||null, sect:sect||'demande'});
  const contrat=de('contrat_bail')[0]; const scan=(typeof piecesDuBien==='function'?piecesDuBien(b.bienId):[]).filter(p=>p.categorie==='bail' && (!p.bailId || p.bailId===b.id));
  pieces.push({l:'Contrat de bail'+(b.dateSignature?' signé le '+fdate(b.dateSignature):''), date:b.dateSignature||b.dateDebut, preuve:'', note:scan.length?'exemplaire signé : coffre-fort':'à joindre (exemplaire signé)', doc:scan.length?null:contrat||null, fichiers:scan, sect:'demande'});
  de('avenant').forEach(d=>ajoute('Avenant au bail', d));
  de('acte_caution').forEach(d=>ajoute('Acte de cautionnement', d, (b.locataires||[]).length>1 && !(d.data&&d.data.pourLoc!==undefined&&d.data.pourLoc!=='')?'colocataire garanti non désigné (article 8-1 VI)':''));
  const edlE=de('etat_lieux_entree')[0]; pieces.push({l:'État des lieux d\'entrée', date:edlE?edlE.createdAt:'', preuve:'', note:edlE?((edlE.data||{}).contradictoire&&edlE.data.contradictoire!=='present'?'non contradictoire':''):'à joindre', doc:edlE||null, sect:'demande'});
  de('etat_lieux_sortie').forEach(d=>ajoute('État des lieux de sortie', d, (d.data||{}).contradictoire&&d.data.contradictoire!=='present'?'non contradictoire':''));
  pieces.push({l:'Relevé du compte locatif arrêté au '+fdate(t)+' (joint)', date:t, preuve:'', note:'', releve:true, sect:'demande'});
  de('revision_irl').forEach(d=>ajoute('Révision du loyer', d));
  de('demande_assurance').forEach(d=>ajoute((d.data||{}).niveau==='pourcompte'?'Mise en demeure : attestation d\'assurance':'Demande d\'attestation d\'assurance', d));
  de('relance','mise_en_demeure','info_caution','signalement_caf','echeancier','troubles_voisinage','manquement','demande_justificatif','saisine_cdc','mandat_commissaire','constat_edl','conge_bailleur','accuse_conge','quitter_lieux','creance_surendettement').forEach(d=>ajoute((DOCS[d.type]||{}).l||d.type, d));
  const pr=b.procedure||{}; const ep=etatProcedure(b);
  pieces.push({l:'Commandement de payer délivré par le commissaire de justice', date:pr.commandementLe||'', preuve:ep&&ep.commandementLe?'délai jusqu\'au '+fdateCourt(ep.fin):'', note:'à joindre (acte original)'+((b.garants||[]).some(g=>g.type==='personne')?', avec sa dénonciation à la caution'+(pr.denonceLe?' du '+fdate(pr.denonceLe):''):''), sect:'demande'});
  if(pr.assignationLe) pieces.push({l:'Assignation', date:pr.assignationLe, preuve:pr.prefetLe?'notifiée au préfet le '+fdateCourt(pr.prefetLe):'', note:'à joindre', sect:'demande'});
  if(b.aplTiersPayant || c.cafAttendue>0.01) pieces.push({l:'Échanges avec la CAF/MSA (signalement de l\'impayé, maintien de l\'aide)', date:'', preuve:'', note:'à joindre', sect:'demande'});
  /* Pièces en défense : ce que le locataire opposera (décence, travaux, charges, assurance) */
  const bi=x.bien||{}; const dg=bi.diagnostics||{};
  const cl=typeof dpeClasse==='function'?dpeClasse(bi):'';
  pieces.push({l:'Diagnostic de performance énergétique'+(cl?' (classe '+cl+')':''), date:dg.dpe||'', preuve:'', note:risqueDecence(x)?'logement non décent d\'après ce DPE : voir la note':'', sect:'defense'});
  (REG.diagnostics||[]).filter(dd=>dd.k!=='dpe' && dg[dd.k]).forEach(dd=>pieces.push({l:dd.l, date:dg[dd.k], preuve:'', note:'', sect:'defense'}));
  de('avis_travaux','reponse_travaux','autorisation_travaux').forEach(d=>ajoute((DOCS[d.type]||{}).l||d.type, d, '', 'defense'));
  de('regularisation_charges').forEach(d=>ajoute('Régularisation des charges'+((d.data||{}).annee?' '+d.data.annee:''), d, 'avec les justificatifs des dépenses', 'defense'));
  if(b.assuranceEcheance) pieces.push({l:'Attestation d\'assurance du locataire (valable jusqu\'au '+fdate(b.assuranceEcheance)+')', date:'', preuve:'', note:'', sect:'defense'});
  (typeof piecesDuBien==='function'?piecesDuBien(b.bienId):[]).filter(p=>(!p.bailId || p.bailId===b.id) && p.categorie!=='bail' && !p.docId)
    .forEach(p=>pieces.push({l:(CAT_PIECES[p.categorie]||'Pièce')+' : '+p.nom, date:p.date, preuve:'', note:'coffre-fort', fichiers:[p], sect:'defense'}));
  pieces.forEach((p,i)=>p.n=i+1);
  const ligne=p=>`<tr><td>${p.n}</td><td>${esc(p.l)}${p.note?' <i class="small">— '+esc(p.note)+'</i>':''}</td><td>${p.date?fdateCourt(p.date):''}</td><td class="small">${p.preuve}</td></tr>`;
  const dc=delaiCommandement(b); const imp=moisImpayes(b).filter(m=>!m.due || m.due>=c.limitePrescription);
  const html=`<div class="docsheet">${papier(x,{nature:'Bordereau de pièces'})}<h1>Dossier locatif — bordereau de pièces</h1><p class="small">Arrêté au ${fdate(t)}</p>
    <h2>Résumé</h2><table class="kv">
      <tr><th>Bail</th><td>${esc(TYPES_BAIL[b.type].l)} conclu le ${fdate(b.dateSignature||b.dateDebut)}, prise d'effet le ${fdate(b.dateDebut)} — délai du commandement pour ce bail : ${dc.txt}${dc.ancien?' (bail antérieur au 29 juillet 2023)':''}</td></tr>
      <tr><th>Loyer et charges actuels</th><td>${eur(totalMensuel(b))} par mois</td></tr>
      <tr><th>Dette de loyers et charges</th><td><b>${eur(c.detteClause)}</b>${imp.length?' ('+(imp.length>4?imp.length+' échéances, de '+monthLabel(imp[0].key)+' à '+monthLabel(imp[imp.length-1].key):imp.map(m=>monthLabel(m.key)).join(', '))+')':''}</td></tr>
      ${c.nonLocatif>0.01?`<tr><th>Autres sommes</th><td>${eur(c.nonLocatif)} (réparations : hors clause résolutoire)</td></tr>`:''}
      ${c.prescrit>0.01?`<tr><th>Part prescrite</th><td>${eur(c.prescrit)} antérieurs au ${fdate(c.limitePrescription)}, non réclamés</td></tr>`:''}
      ${c.cafAttendue>0.01?`<tr><th>Aide au logement attendue</th><td>${eur(c.cafAttendue)} (non réclamés au locataire)</td></tr>`:''}
      ${c.fraisProcedure>0.01?`<tr><th>Frais de procédure avancés</th><td>${eur(c.fraisProcedure)} (à demander au titre des dépens)</td></tr>`:''}
      ${ep&&ep.commandementLe?`<tr><th>Commandement de payer</th><td>signifié le ${fdate(ep.commandementLe)}, délai jusqu'au ${fdate(ep.fin)}${ep.expire?(ep.regle?' : dette réglée dans le délai':' : '+eur(ep.detteFin)+' restaient dus à l\'échéance'):''} ; reçu depuis : ${eur(ep.payeDansDelai)}</td></tr>`:''}
      ${interetsTxt(b)?`<tr><th>Intérêts</th><td>${esc(interetsTxt(b))}</td></tr>`:''}
      ${risqueDecence(x)?`<tr><th>Décence</th><td class="neg">${esc(risqueDecence(x))}</td></tr>`:''}
      ${surendettementTxt(b)?`<tr><th>Surendettement</th><td>${esc(surendettementTxt(b))}</td></tr>`:''}
      <tr><th>Garanties</th><td>${esc(garantiesTxt(b))}</td></tr>
    </table>
    <h2>Pièces</h2><table><tr><th>N°</th><th>Pièce</th><th>Date</th><th>Envoi et réception</th></tr>${pieces.filter(p=>p.sect==='demande').map(ligne).join('')}
      <tr><td colspan="4"><b>Pièces en défense</b> <span class="small">— ce que le locataire peut opposer : décence, travaux, charges, assurance</span></td></tr>${pieces.filter(p=>p.sect==='defense').map(ligne).join('')}</table>
    <p class="small">Joignez les avis de réception des lettres recommandées et les actes du commissaire de justice. Personnes morales (hors SCI familiale) : saisine de la CCAPEX deux mois avant l'assignation ; dans tous les cas, l'assignation est notifiée au préfet au moins six semaines avant l'audience (article 24 de la loi du 6 juillet 1989).</p></div>`;
  return {x, c, html, note:noteAvocatHtml(x, c), releve:releveHtml(x, c), pieces};
}
/* Note de synthèse pour l'avocat (A8) : chronologie, dette, demandes possibles, points de vigilance */
function noteAvocatHtml(x, c){
  const b=x.bail, t=todayISO(); c=c||compteLocatif(b);
  const ev=[]; const add=(d,l)=>{ if(d) ev.push({d:String(d).slice(0,10), l}); };
  add(b.dateSignature||b.dateDebut, 'Signature du bail ('+(TYPES_BAIL[b.type]||{l:'bail'}).l.toLowerCase()+'), prise d\'effet le '+fdate(b.dateDebut));
  const imp=moisImpayes(b); if(imp.length) add(imp[0].due, 'Première échéance restée impayée : '+monthLabel(imp[0].key));
  STATE.docs.filter(d=>d.bailId===b.id && ['relance','mise_en_demeure','info_caution','signalement_caf','echeancier','conge_bailleur','mandat_commissaire','troubles_voisinage','manquement','quitter_lieux','creance_surendettement','saisine_cdc'].includes(d.type))
    .forEach(d=>add(d.createdAt, ((DOCS[d.type]||{}).l||d.type)+((d.envois||[]).some(e=>CANAUX_PREUVE[e.canal])?'':' (envoi non noté)')+(d.recuLe?', reçu le '+fdate(d.recuLe):'')));
  const p=b.procedure||{}; add(p.commandementLe,'Commandement de payer signifié'); add(p.denonceLe,'Dénonciation à la caution'); add(p.assignationLe,'Assignation'); add(p.prefetLe,'Notification au préfet'); add(p.audienceLe,'Audience');
  if(b.fin&&b.fin.date&&b.maintien) add(b.fin.date,'Fin du bail ; le locataire se maintient dans les lieux');
  const sd=surendettement(b); if(sd){ add(sd.recevableLe,'Dossier de surendettement recevable'); add(sd.effaceLe,'Effacement des dettes'); }
  const j=b.jugement||{}; add(j.date,'Jugement'); add(j.signifieLe,'Signification du jugement'); add(j.cqlLe,'Commandement de quitter les lieux');
  ev.sort((a,z)=>a.d.localeCompare(z.d));
  const six=addMonths(t,-6); const recents=paiementsBail(b.id).filter(z=>z.date>=six);
  const ep=etatProcedure(b);
  const md=miseEnDemeureRef(b);
  const vd=ventilationDette(b, t); const risques=risquesProcedure(ep); const regulNon=exercicesARegulariser(b, t);
  const demandes=[
    ep&&ep.assignationPrematuree&&ep.expire&&!ep.regle ? 'Résiliation judiciaire du bail pour manquement grave et répété à l\'obligation de payer le loyer (articles 1224 et 1741 du code civil, article 7 de la loi du 6 juillet 1989) ; à titre subsidiaire, constat de l\'acquisition de la clause résolutoire au '+fdate(addDays(ep.fin,1))+' (l\'assignation ayant été délivrée avant l\'échéance du commandement, ce constat est fragile)' :
    ep&&ep.expire&&!ep.regle ? 'Constat de l\'acquisition de la clause résolutoire au '+fdate(addDays(ep.fin,1))+' (lendemain de l\'échéance du commandement), à titre subsidiaire résiliation judiciaire' : (b.maintien?'Validation du congé et constat que le locataire est occupant sans droit ni titre depuis le '+fdate(b.maintien.depuis):'Résiliation du bail (clause résolutoire après commandement, ou résiliation judiciaire)'),
    'Expulsion du locataire et de tout occupant de son chef, au besoin avec le concours de la force publique ; sort des meubles selon les articles L433-1 et suivants du code des procédures civiles d\'exécution',
    'Indemnité d\'occupation mensuelle égale au loyer et aux charges ('+eur(totalMensuel(b))+'), jusqu\'à la libération effective des lieux',
    (vd ? 'Arriéré de loyers et charges au '+fdate(vd.fin)+' (fin du délai du commandement) : '+eur(vd.arriere)+(vd.indemnites>0.01?' ; indemnités d\'occupation échues depuis le '+fdate(vd.acquisLe)+' : '+eur(vd.indemnites)+' arrêtées au '+fdate(t):'')+' ; total '+eur(vd.total) : 'Arriéré de loyers et charges : '+eur(c.detteClause)+' arrêtés au '+fdate(t))+(c.nonLocatif>0.01?' ; autres sommes : '+eur(c.nonLocatif):''),
    'Intérêts au taux légal'+(md&&md.recuLe?' à compter du '+fdate(md.recuLe)+' (réception de la mise en demeure)':' à compter de la mise en demeure ou de l\'assignation')+', avec capitalisation (article 1343-2 du code civil)',
    'Article 700 du code de procédure civile (frais d\'avocat et autres frais non compris dans les dépens)',
    'Dépens, dont le coût du commandement de payer'+(c.fraisProcedure>0.01?' ('+eur(c.fraisProcedure)+' avancés)':''),
  ];
  return `<div class="docsheet">${papier(x,{nature:'Note de synthèse'})}<h1>Note de synthèse pour l'avocat</h1><p class="small">Établie le ${fdate(t)} à partir des données de l'appli ; dates et montants à vérifier sur les pièces.</p>
    <h2>Chronologie</h2><table>${ev.map(e=>`<tr><td>${fdateCourt(e.d)}</td><td>${esc(e.l)}</td></tr>`).join('')||'<tr><td colspan="2">—</td></tr>'}</table>
    <h2>Dette</h2><p>Loyers et charges : <b>${eur(c.detteClause)}</b>${vd?` (dont arriéré locatif au ${fdate(vd.fin)} : ${eur(vd.arriere)}${vd.indemnites>0.01?' ; indemnités d\'occupation depuis le '+fdate(vd.acquisLe)+' : '+eur(vd.indemnites):''} ; les paiements reçus depuis sont imputés sur l'arriéré le plus ancien)`:''}${c.nonLocatif>0.01?' ; autres sommes : '+eur(c.nonLocatif):''}${c.fraisProcedure>0.01?' ; frais de procédure avancés : '+eur(c.fraisProcedure):''}${c.prescrit>0.01?' ; part prescrite écartée : '+eur(c.prescrit):''}${c.cafAttendue>0.01?' ; aide CAF attendue : '+eur(c.cafAttendue):''}.</p>
    <p>Paiements des six derniers mois : ${recents.length?recents.map(z=>fdateCourt(z.date)+' : '+eur(z.montant)).join(' ; '):'aucun'}. <span class="small">Le juge en tient compte pour accorder des délais (jusqu'à trois ans si le locataire a repris le paiement du loyer courant).</span></p>
    <h2>Demandes possibles</h2><ul>${demandes.map(d=>'<li>'+esc(d)+'</li>').join('')}</ul>
    <h2>Points de vigilance</h2><ul>
      ${risques.map(r=>'<li><b>'+esc(r.titre)+'.</b> '+esc(r.texte)+'</li>').join('')}
      <li>Le jugement est exécutoire par provision, de droit (article 514 du code de procédure civile) : l'appel ne suspend pas l'exécution, sauf décision contraire.</li>
      ${risqueDecence(x)?'<li>'+esc(risqueDecence(x))+'</li>':''}
      ${surendettementTxt(b)?'<li>'+esc(surendettementTxt(b))+'</li>':''}
      ${cautionsColocARefaire(b).length?'<li>Acte de cautionnement en colocation sans colocataire désigné : nullité possible (article 8-1 VI de la loi du 6 juillet 1989).</li>':''}
      ${regulNon.length?'<li>Charges : '+plural(regulNon.length,'exercice')+' non régularisé'+(regulNon.length>1?'s':'')+' (clos le '+regulNon.map(e=>fdateCourt(e.au)).join(', le ')+') : les provisions non justifiées sont contestables et le juge peut les écarter de la dette, voire en ordonner le remboursement (article 23 de la loi du 6 juillet 1989). Régularisez avant l\'audience si possible.</li>':''}
      <li>Assignation notifiée au préfet au moins six semaines avant l'audience, comptées à partir de la veille et sans report (avis de la Cour de cassation du 6 novembre 2025)${ep&&ep.prefetLimite?' : au plus tard le '+fdate(ep.prefetLimite):''} ; bailleur personne morale (hors SCI familiale) : CCAPEX saisie deux mois avant.</li></ul></div>`;
}

/* C6 (2.16.0) — cadres de signature de l'état des lieux, avec les signatures tracées sur place */
function edlSignaturesHtml(x, d){
  const sg=d.signatures||{}, le=d.signesLe||{};
  const cadre=(k, titre)=>`<div class="sigbox">${esc(titre)}<div class="line">${sg[k]?`<img src="${sg[k]}" alt="Signature" style="max-width:100%;height:70px;object-fit:contain"><br><span class="small">Signé sur place${le[k]?' le '+fdate(jourLocal(le[k]))+' à '+new Date(le[k]).toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'}):''}</span>`:'Signature'}</div></div>`;
  if(!Object.keys(sg).length) return `<div class="sigrow"><div class="sigbox">Le bailleur<div class="line">Signature</div></div><div class="sigbox">Le(s) locataire(s)<div class="line">Signature</div></div></div>`;
  return `<div class="sigrow multi">${cadre('bailleur','Le bailleur')}${(x.locs||[]).map((l,i)=>cadre('loc'+i, 'Le locataire '+nomPersonne(l))).join('')}</div>`;
}

/* 2.17.0 — audit locataire n° 2 */
function plu(x, s, p){ return (((x&&x.bail&&x.bail.locataires)||[]).filter(l=>l&&(l.nom||l.prenom)).length>1) ? p : s; }
/* T3 : la mise en demeure ne parle de relances que si elles ont réellement été envoyées */
function relancesEnvoyees(bail){
  return STATE.docs.filter(d=>d.bailId===bail.id).map(d=>d.type==='relance' ? ((d.envois||[]).map(e=>jourLocal(e.date)).sort().pop()||'')
    : ((d.courriels||[]).filter(c=>c.situation==='relance').map(c=>jourLocal(c.date)).sort().pop()||'')).filter(Boolean).sort();
}
function introRelances(x){ const r=[...new Set(relancesEnvoyees(x.bail))]; if(!r.length) return 'Sauf erreur de ma part, ';
  return r.length>1 ? 'Malgré mes relances, dont la dernière du '+fdate(r[r.length-1])+', ' : 'Malgré ma relance du '+fdate(r[0])+', '; }
/* T4 : visites pour relouer seulement si un congé a été donné */
function congeEnCours(bail){ const f=bail.fin||{}; return !!(f.date && (bail.statut==='preavis' || /cong/i.test(f.motif||''))); }
function visitesMotifTxt(x){ const f=x.bail.fin||{};
  if(!congeEnCours(x.bail)) return 'Je dois organiser la recherche d\'un nouveau locataire.';
  return /locataire/i.test(f.motif||'') ? `Suite à votre congé${f.recuLe?', reçu le '+fdate(f.recuLe):''}, le bail prend fin le ${fdate(f.date)} : je dois organiser la recherche d'un nouveau locataire.`
    : `Le bail prenant fin le ${fdate(f.date)} à la suite du congé que je vous ai délivré, je dois organiser la recherche d'un nouveau locataire.`; }
/* T5 : entretien annuel d'une chaudière ou d'un chauffe-eau à combustion, à la charge du locataire seulement s'il est individuel */
function appareilIndividuelCombustion(bien){ const det=String(bien.chauffageDetail||'')+' '+String(bien.eauChaudeDetail||'');
  const indiv = bien.chauffage!=='collectif' || bien.eauChaude==='individuel';
  if(!indiv) return false;
  if(/gaz|fioul|fuel|bois|granul|poêle|chaudi/i.test(det)) return true;
  return !/électri|electri|pompe à chaleur|pac\b|réseau de chaleur|collectif/i.test(det); }
