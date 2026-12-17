/* =====================================================================================
   INTERFACE — navigation, écrans principaux. Principe : chaque écran répond à
   « qu'est-ce que je dois faire ? » ; les actions sont à un geste ; les termes juridiques
   sont expliqués au moment où on en a besoin.
   ===================================================================================== */
let UI = {view:'accueil', p:{}};
const NAV = [
  {k:'accueil', l:'Accueil', ic:'🏠'}, {k:'biens', l:'Mes biens', ic:'🔑'}, {k:'loyers', l:'Loyers', ic:'💶'},
  {k:'courriers', l:'Courriers', ic:'✉️'}, {k:'bilan', l:'Bilan & impôts', ic:'📊'}, {k:'aide', l:'Aide & guides', ic:'🧭'}, {k:'reglages', l:'Réglages', ic:'⚙️'}
];
const NAV_MOBILE = ['accueil','biens','loyers','courriers','plus'];

function go(view, p){ UI={view, p:p||{}}; try{ sessionStorage.setItem('cem-ui', JSON.stringify(UI)); }catch(e){} render(); window.scrollTo(0,0); }
function refresh(){ render(true); }
function render(keepScroll){
  const y=window.scrollY;
  const app=document.getElementById('app');
  const active = UI.view==='bien' ? 'biens' : UI.view;
  app.innerHTML = `
    <aside class="sidebar" aria-label="Menu">
      <div class="brand"><div class="mark" aria-hidden="true">🗝️</div><div><div class="name">Clef en Main</div><div class="sub">Gestion locative</div></div></div>
      <nav>${NAV.map(n=>`<button class="navitem ${active===n.k?'active':''}" onclick="go('${n.k}')" ${active===n.k?'aria-current="page"':''}><span aria-hidden="true">${n.ic}</span>${n.l}</button>`).join('')}</nav>
      <div class="sidebar-foot">${savedLabel()}<br>Version ${APP_VERSION} · règles du ${fdateCourt(REG.version)}</div>
    </aside>
    <main class="main" id="main"></main>
    <nav class="tabbar" aria-label="Menu principal">${NAV_MOBILE.map(k=>{ const n=NAV.find(x=>x.k===k)||{k:'plus', l:'Plus', ic:'☰'}; const on = k==='plus' ? ['bilan','aide','reglages'].includes(active) : active===k;
      return `<button class="${on?'on':''}" onclick="${k==='plus'?'openPlus()':`go('${k}')`}" ${on?'aria-current="page"':''}><span aria-hidden="true">${n.ic}</span>${n.l}</button>`; }).join('')}</nav>`;
  const m=document.getElementById('main');
  const screens={accueil:scrAccueil, biens:scrBiens, bien:scrBien, loyers:scrLoyers, courriers:scrCourriers, bilan:scrBilan, aide:scrAide, reglages:scrReglages};
  try{ (screens[UI.view]||scrAccueil)(m); }catch(e){ console.error(e); m.innerHTML=`<div class="card"><h2>Oups</h2><p>Cet écran n'a pas pu s'afficher.</p><button class="btn btn-ghost" onclick="go('accueil')">Retour à l'accueil</button></div>`; }
  bindAlertButtons(m);
  try{ annoterLexique(m); }catch(e){}
  const si=m.querySelector('#stockInfo'); if(si) etatStockageHtml().then(h=>si.innerHTML=h);
  if(UI.view==='aide' && UI.p.lexique) setTimeout(()=>{ const l=document.getElementById('lexique'); if(l) l.scrollIntoView(); }, 50);
  if(keepScroll) window.scrollTo(0,y);
}
function savedLabel(){ const s=STATE.settings.lastBackup; return s ? 'Dernière copie de sécurité : '+fdateCourt(s.slice(0,10)) : '<span class="warnc">Aucune copie de sécurité</span>'; }
function openPlus(){
  openModal({title:'Plus', body:`<div class="menu-list">${['bilan','aide','reglages'].map(k=>{const n=NAV.find(x=>x.k===k); return `<button class="menu-item" data-k="${k}"><span>${n.ic}</span>${n.l}</button>`;}).join('')}
    <button class="menu-item" data-k="sauvegarde"><span>💾</span>Copie de sécurité / autre appareil</button></div>`,
    onOpen:(bg,close)=>bg.querySelectorAll('.menu-item').forEach(b=>b.onclick=()=>{ close(); b.dataset.k==='sauvegarde'?openSauvegarde():go(b.dataset.k); })});
}
function pill(txt, c){ return `<span class="pill pill-${c||'grey'}">${txt}</span>`; }
function aideBtn(k){ return `<button class="helpbtn" onclick="openGuide('${k}')" aria-label="Aide" title="Comment ça marche ?">?</button>`; }
function head(t, sub, right, aide){ return `<div class="pagehead"><div><h1>${t}${aide?' '+aideBtn(aide):''}</h1>${sub?`<p>${sub}</p>`:''}</div>${right?`<div class="ph-right">${right}</div>`:''}</div>`; }
function bindAlertButtons(root){ root.querySelectorAll('[data-afn]').forEach(b=>b.onclick=()=>{ const f=ALERT_FN[b.dataset.afn]; if(f) f(); }); }
function alertCard(a, i){
  let acts=a.actions.map((ac,j)=>{ const k='a'+i+'_'+j; ALERT_FN[k]=ac.fn; return `<button class="btn btn-sm ${j===0?'btn-teal':'btn-ghost'}" data-afn="${k}">${ac.l}</button>`; }).join('');
  if(a.niv>1 && a.key){ const k='a'+i+'_tard'; ALERT_FN[k]=()=>{ reporterAlerte(a.key, 7); toast('Reporté de 7 jours.'); refresh(); }; acts+=`<button class="btn btn-sm btn-ghost alert-tard" data-afn="${k}" title="Masquer ce point pendant 7 jours">Plus tard</button>`; }
  return `<div class="alert lv${a.niv}"><div class="alert-dot" aria-hidden="true"></div><div class="alert-body"><div class="alert-t">${esc(a.titre)}</div><div class="alert-d">${esc(a.texte)}</div>${acts?`<div class="btnrow">${acts}</div>`:''}</div></div>`;
}

/* Trois blocs : urgent (argent, délais légaux) toujours ouvert ; « à traiter » ouvert ; « plus tard » replié.
   Dans chaque bloc, les points d'un même logement se suivent. Index global pour ALERT_FN. */
function alertesGroupees(alerts){
  let i=0; const ordre=a=>(a.bienId?nomBien(byId('biens',a.bienId)||{}):'~');
  const bloc=(niv, titre, ouvert)=>{ const L=alerts.filter(a=>a.niv===niv).sort((a,b)=>ordre(a).localeCompare(ordre(b))); if(!L.length) return '';
    const cartes=L.map(a=>alertCard(a, i++)).join('');
    return ouvert ? `<h3 class="alert-grp lv${niv}">${titre} <span class="muted">(${L.length})</span></h3><div class="alerts">${cartes}</div>`
      : `<details class="alert-plus"><summary class="alert-grp lv${niv}">${titre} <span class="muted">(${L.length})</span></summary><div class="alerts">${cartes}</div></details>`; };
  return bloc(1,'Urgent',true) + bloc(2,'À traiter',true) + bloc(3,'Plus tard', alerts.length<=6);
}

/* =====================================================================================
   ACCUEIL
   ===================================================================================== */
function scrAccueil(m){
  const t=todayISO(); const mk=monthKey(t);
  if(!STATE.bailleurs.length && !STATE.biens.length && !STATE.fiches.length){ return scrBienvenue(m); }
  const baux=bauxEnCours();
  let attendu=0, recu=0, impTot=0;
  const rows=baux.map(b=>{ const l=b.dateDebut&&b.dateDebut>monthLast(mk)?null:etatMois(b, mk); const c=compteLocatif(b); if(l){ attendu+=l.montant; recu+=l.paye; } const ret=impayeEnRetard(b); if(ret>0) impTot+=ret; return {b, l, c}; });
  const alerts=computeAlerts();
  const urg=alerts.filter(a=>a.niv===1).length;
  m.innerHTML = head('Bonjour'+(STATE.bailleurs[0]&&STATE.bailleurs[0].prenom?' '+esc(STATE.bailleurs[0].prenom):''), fdate(t).replace(/^./,c=>c.toUpperCase())) + bandeauInstallation() + bandeauCopie() + accueilParcoursHtml() + `
    <div class="kpis">
      <div class="kpi"><div class="k">Loyers de ${MOIS[parseISO(t).getMonth()]}</div><div class="v">${eur0(recu)} <small>/ ${eur0(attendu)}</small></div><div class="bar"><span style="width:${attendu?Math.min(100,recu/attendu*100):0}%"></span></div></div>
      <div class="kpi ${impTot>0?'bad':''}"><div class="k">Impayés en cours</div><div class="v">${eur0(impTot)}</div><div class="s">${impTot>0?'Voir les actions ci-dessous':'Tout est à jour'}</div></div>
      <div class="kpi"><div class="k">Biens</div><div class="v">${baux.length} loué${baux.length>1?'s':''} <small>/ ${biensActifs().length}</small></div><div class="s">${MAX_BIENS-biensActifs().length} emplacement(s) libre(s)</div></div>
    </div>
    <section><h2 class="sect">À faire ${urg?`<span class="badge">${urg} urgent${urg>1?'s':''}</span>`:''}</h2>
      ${alerts.length? alertesGroupees(alerts) : `<div class="card empty small"><div class="ic">✅</div><p>Rien d'urgent. Tout est en ordre.</p></div>`}
    </section>
    ${rows.length?`<section><h2 class="sect">Ce mois-ci</h2><div class="card list">
      ${rows.map(({b,l,c})=>{ const bien=bienDe(b); const pasEntre=b.dateDebut&&b.dateDebut>t; let et=l?l.etat:'avenir'; if(et==='impaye'&&l&&l.due&&diffDays(l.due,t)<3) et='avenir';
        return `<div class="lrow"><div class="lmain" onclick="go('bien',{id:'${bien.id}',tab:'loyers'})"><b>${esc(nomsLocataires(b))}</b><span>${esc(nomBien(bien))}${pasEntre?' · entrée prévue le '+fdate(b.dateDebut):''}</span></div>
          <div class="lamt">${l?eur(l.montant):'—'}</div><div>${l?etatPill(et):pill('Pas encore entré','grey')}</div>
          <div class="lact">${!l?'':et!=='paye'?`<button class="btn btn-sm btn-teal" onclick="quickEncaisser('${b.id}','${mk}')">Encaissé</button>`:`<button class="btn btn-sm btn-ghost" onclick="openDoc('quittance','${b.id}',{mois:'${mk}'})">Quittance</button>`}</div></div>`; }).join('')}
    </div></section>`:''}
    <section><h2 class="sect">Raccourcis</h2><div class="grid3">
      ${tile('amber','⚡','Courrier rapide','Quittance, relance, avis, attestation… sans enregistrer de logement.', "openExpress()")}
      ${tile('teal','💶','Encaisser un loyer','Noter un paiement reçu.', "openPaiement()")}
      ${tile('teal','🧾','Faire une quittance','Pour le mois payé.', "pickBail(id=>openDoc('quittance',id))")}
      ${tile('amber','➕','Ajouter un bien', biensActifs().length+' / '+MAX_BIENS+' emplacements utilisés.', "openBienForm()")}
      ${tile('brick','⏰','Relancer un impayé','Rappel, relance, mise en demeure.', "pickBail(id=>openDoc('relance',id))")}
      ${tile('teal','🧮','Ajouter une dépense','Taxe foncière, travaux, copropriété…', "openDepense()")}
      ${tile('amber','💾','Sauvegarder / autre appareil','Copie à ranger dans votre Drive / iCloud.', "openSauvegarde()")}
      ${tile('teal','📅','Mes échéances dans l\'agenda','Révisions, congés, assurances, impôts : rappels 7 jours avant.', "exporterEcheances()")}
    </div></section>`;
}
function scrBienvenue(m){
  m.innerHTML = `<div class="hero">
    <div class="hero-ic" aria-hidden="true">🗝️</div>
    <h1>Gérez vos locations sans agence, sereinement</h1>
    <p>Contrats établis d'après les textes en vigueur, quittances, relances, révision du loyer, fin de bail, impôts : l'application vous guide pas à pas, par des questions simples. Jusqu'à ${MAX_BIENS} logements.</p>
    <ol class="steps big"><li><b>Vos coordonnées</b> de propriétaire (elles apparaissent sur les documents).</li><li><b>Votre logement</b> : adresse, surface, diagnostics.</li><li><b>La location</b> : l'assistant prépare le bail et vérifie qu'il respecte la loi.</li></ol>
    <div class="btnrow center"><button class="btn btn-amber btn-lg" onclick="openBailleurForm()">Commencer</button>
    <button class="btn btn-teal" onclick="openExpress()">⚡ Juste un courrier ou une quittance</button>
    
    <button class="btn btn-ghost" onclick="openSauvegarde('import')">Restaurer une copie de sécurité</button></div>
    <p class="center"><button class="linkbtn" onclick="openGuide('premiere')">Je loue pour la première fois : l'essentiel en 6 étapes</button><br><button class="linkbtn" onclick="openGuide('mobile')">Pas à pas : installer et utiliser l'appli sur iPhone et Android</button></p>
    <p class="hint center">Vos données restent sur votre appareil. Rien n'est envoyé sur Internet.<br>Outil d'aide à la rédaction : il ne remplace pas le conseil d'un professionnel du droit. <button class="linkbtn" onclick="openGuide('mentions')">Mentions légales et conditions d'utilisation</button></p></div>`;
}
function tile(c, ic, t, d, on){ return `<button class="actiontile ${c}" onclick="${on}"><div class="ic" aria-hidden="true">${ic}</div><div class="t">${t}</div><div class="d">${d}</div></button>`; }
function etatPill(et){ return {paye:pill('Payé','teal'), partiel:pill('Partiel','amber'), impaye:pill('Impayé','brick'), avenir:pill('À venir','grey'), avoir:pill('Avoir','teal')}[et]||''; }
function pickBail(cb, filtre){
  const baux=(filtre? STATE.baux.filter(filtre) : bauxEnCours().concat(STATE.baux.filter(b=>b.statut==='sortie')));
  if(!baux.length){ toast('Aucun bail en cours.'); return; }
  if(baux.length===1) return cb(baux[0].id);
  openModal({title:'Quel locataire ?', body:`<div class="menu-list">${baux.map(b=>`<button class="menu-item" data-id="${b.id}"><span>🏠</span><div><b>${esc(nomsLocataires(b))}</b><br><small>${esc(nomBien(bienDe(b)))}</small></div></button>`).join('')}</div>`,
    onOpen:(bg,close)=>bg.querySelectorAll('.menu-item').forEach(x=>x.onclick=()=>{ close(); cb(x.dataset.id); })});
}

/* =====================================================================================
   MES BIENS — 6 emplacements
   ===================================================================================== */
function scrBiens(m){
  const actifs=biensActifs(); const arch=STATE.biens.filter(b=>b.statut==='archive');
  const slots=[];
  actifs.forEach(b=>slots.push(bienCard(b)));
  for(let i=actifs.length;i<MAX_BIENS;i++) slots.push(`<button class="slot-empty" onclick="openBienForm()"><span>＋</span>Emplacement libre<small>Ajouter un logement</small></button>`);
  m.innerHTML = head('Mes biens'+' '+aideBtn('emplacements'), `${actifs.length} sur ${MAX_BIENS} emplacements utilisés. Un emplacement correspond à un logement : quand un bail se termine, le logement reste et peut être reloué ; l'ancien bail est archivé dans son historique.`) +
    `<div class="slots">${slots.join('')}</div>
    ${arch.length?`<details class="card arch"><summary>Biens archivés (${arch.length}) — vendus ou retirés de la location</summary><div class="list">${arch.map(b=>`<div class="lrow"><div class="lmain" onclick="go('bien',{id:'${b.id}'})"><b>${esc(nomBien(b))}</b><span>${esc(adresseBien(b))}</span></div><div class="lact"><button class="btn btn-sm btn-ghost" onclick="reactiverBien('${b.id}')">Réactiver</button></div></div>`).join('')}</div></details>`:''}`;
}
function bienCard(b){
  const bail=bailCourant(b.id); const st=bail?STATUTS_BAIL[bail.statut]:{l:'Libre',c:'amber'};
  let info='';
  if(bail && ['actif','preavis'].includes(bail.statut)){ const c=compteLocatif(bail); info=`<div class="bc-meta"><span>${eur(totalMensuel(bail))}/mois</span>${c.soldeLocataire>0.01?`<span class="neg">Dû : ${eur(c.soldeLocataire)}</span>`:'<span class="pos">À jour</span>'}</div>`; }
  return `<div class="bcard" onclick="go('bien',{id:'${b.id}'})" tabindex="0" role="button" onkeydown="if(event.key==='Enter')this.click()">
    <div class="bc-top"><div class="bc-ic" aria-hidden="true">${b.type==='Maison'?'🏡':'🏢'}</div><div class="bc-tags">${dpeClasse(b)?`<span class="dpe dpe-${dpeClasse(b)}" title="Classe DPE ${dpeClasse(b)}" aria-label="Classe DPE ${dpeClasse(b)}">${dpeClasse(b)}</span>`:''}${pill(st.l, st.c)}</div></div>
    <h3>${esc(nomBien(b))}</h3><div class="bc-addr">${esc(adresseBien(b))}</div>
    <div class="bc-loc">${bail?'👤 '+esc(nomsLocataires(bail))+' · '+TYPES_BAIL[bail.type].court:'Aucun locataire'}</div>${info}</div>`;
}
async function reactiverBien(id){
  if(biensActifs().length>=MAX_BIENS){ toast('Les 6 emplacements sont occupés : archivez d\'abord un autre bien.'); return; }
  const b=byId('biens',id); b.statut='actif'; upsert('biens',b); refresh();
}

/* =====================================================================================
   FICHE D'UN BIEN
   ===================================================================================== */
const BIEN_TABS=[['location','Location'],['loyers','Loyers'],['charges','Charges'],['docs','Documents'],['depenses','Dépenses'],['infos','Le logement'],['historique','Historique']];
function scrBien(m){
  const bien=byId('biens', UI.p.id); if(!bien){ go('biens'); return; }
  const tab=UI.p.tab||'location'; const bail=bailCourant(bien.id);
  m.innerHTML = `<button class="btn btn-ghost btn-sm back" onclick="go('biens')">← Mes biens</button>`+
    head(esc(nomBien(bien)), esc(adresseBien(bien))+(bien.statut==='archive'?' · '+pill('Archivé','grey'):''), bail?pill(STATUTS_BAIL[bail.statut].l, STATUTS_BAIL[bail.statut].c):pill('Libre','amber')) +
    `<div class="tabs" role="tablist">${BIEN_TABS.map(([k,l])=>`<button role="tab" aria-selected="${tab===k}" class="${tab===k?'on':''}" onclick="go('bien',{id:'${bien.id}',tab:'${k}'})">${l}</button>`).join('')}</div><div id="tabArea"></div>`;
  const a=m.querySelector('#tabArea');
  ({location:tabLocation, loyers:tabLoyers, charges:tabCharges, docs:tabDocs, depenses:tabDepenses, infos:tabInfos, historique:tabHistorique}[tab]||tabLocation)(a, bien, bail);
}
function tabLocation(a, bien, bail){
  if(!bail || parcoursVisible(bien)){ setTimeout(()=>bindParcours(a, bien), 0); }
  if(!bail){
    const ctl=controlesBail({type:'vide', dateDebut:todayISO(), loyerHC:0, depot:0, bailleurId:bien.bailleurId}, bien).filter(c=>c.lv!=='ok' && !/Dépôt|loyer/i.test(c.t));
    a.innerHTML = (parcoursVisible(bien)?parcoursHtml(bien):'') + `<div class="card cta"><div><h2>Ce logement est libre</h2><p>L'assistant vous pose quelques questions simples, choisit le bon type de bail (vide, meublé, étudiant, mobilité), vérifie le loyer, le dépôt de garantie et les diagnostics, puis prépare tous les documents.</p></div>
      <button class="btn btn-amber btn-lg" onclick="startAssistantBail('${bien.id}')">Louer ce logement</button></div>
      ${ctl.length?`<div class="card"><h3>Avant de louer, vérifiez</h3><ul class="checks">${ctl.map(c=>`<li class="${c.lv}">${esc(c.t)}</li>`).join('')}</ul><button class="btn btn-ghost btn-sm" onclick="go('bien',{id:'${bien.id}',tab:'infos'})">Compléter la fiche du logement</button></div>`:''}
      <div class="card"><h3>Le logement est-il décent ?</h3><p class="small">Avant toute location (décret n° 2002-120), vérifiez :</p><ul class="checks">${DECENCE.map(c=>`<li>${esc(c)}</li>`).join('')}</ul></div>
      <div class="card"><h3>Trouver un locataire</h3><div class="btnrow"><button class="btn btn-teal btn-sm" onclick="openAnnonce('${bien.id}')">📣 Rédiger l'annonce (mentions obligatoires)</button></div><p>Pièces que vous pouvez demander au candidat (et aucune autre) :</p><ul>${REG.piecesCandidat.map(p=>'<li>'+esc(p)+'</li>').join('')}</ul>
      <details><summary>Pièces interdites (amende jusqu'à 3 000 €)</summary><ul>${REG.piecesInterdites.map(p=>'<li>'+esc(p)+'</li>').join('')}</ul></details>
      <p class="hint">La sélection ne doit reposer sur aucun critère discriminatoire (origine, sexe, situation de famille, état de santé…). Pensez à la garantie Visale (gratuite, Action Logement) ou à la caution. Le bail ou l'acte de caution peut aussi être signé chez un notaire : il devient un titre exécutoire (saisie des sommes dues sans jugement), moyennant les émoluments du notaire (tarif réglementé).</p></div>`;
    return;
  }
  const x=ctxBail(bail.id); const c=compteLocatif(bail); const rv=revisionInfo(bail); const ech=echeanceBail(bail); const cg=dateLimiteCongeBailleur(bail);
  const l=loyerA(bail, todayISO());
  const pc=parcoursVisible(bien)?parcoursHtml(bien):''; /* bail signé : le parcours passe après les informations utiles */
  a.innerHTML = (bail.statut==='brouillon'?pc:'') + `${bail.statut==='brouillon'?`<div class="infobox warn"><b>Bail en préparation.</b> Imprimez-le, signez-le avec le locataire, puis indiquez-le ici : les loyers commenceront à être suivis. <div class="btnrow"><button class="btn btn-teal btn-sm" onclick="marquerSigne('${bail.id}')">Le bail est signé</button><button class="btn btn-ghost btn-sm" onclick="openDoc('contrat_bail','${bail.id}')">Imprimer le bail</button><button class="btn btn-ghost btn-sm" onclick="editBail('${bail.id}')">Modifier</button><button class="btn btn-ghost btn-sm" onclick="supprimerBail('${bail.id}')">Abandonner</button></div></div>`:''}
    ${bail.statut==='sortie'?`<div class="card cta brick"><div><h2>Le locataire est parti</h2><p>Dernières étapes : état des lieux de sortie, restitution du dépôt (${restitutionInfo(bail)?'avant le '+fdate(restitutionInfo(bail).limite):'1 mois, ou 2 mois en cas de dégradations'}), solde du compte. Le bail sera ensuite archivé automatiquement ; le logement est déjà disponible pour un nouveau bail.</p></div>
      <div class="btnrow"><button class="btn btn-ghost" onclick="openEDL('${bail.id}','sortie')">État des lieux</button><button class="btn btn-ghost" onclick="openDoc('restitution_depot','${bail.id}')">Restituer le dépôt</button><button class="btn btn-brick" onclick="clotureManuelle('${bail.id}')">Clôturer le bail</button><button class="btn btn-amber" onclick="startAssistantBail('${bien.id}')">Préparer le bail suivant</button></div></div>`:''}
    <div class="grid2">
      <div class="card"><h3>Le bail</h3><dl class="dl">
        <dt>Locataire(s)</dt><dd>${x.locs.map(lo=>esc(nomPersonne(lo))+(lo.tel?' · '+esc(lo.tel):'')+(lo.email?` · <a href="mailto:${esc(lo.email)}">${esc(lo.email)}</a>`:'')).join('<br>')}</dd>
        <dt>Type</dt><dd>${TYPES_BAIL[bail.type].l}</dd>
        <dt>Début</dt><dd>${fdate(bail.dateDebut)}</dd>
        <dt>${bail.statut==='sortie'?'Fin du bail':reconductible(bail)?'Prochaine échéance':'Fin du bail'}</dt><dd>${fdate(bail.statut==='sortie'&&bail.fin?bail.fin.date:ech)}${cg&&bail.statut==='actif'?(congeBailleurEnCours(bail)?`<br><small><b>Congé du bailleur préparé</b> : notez sa date de réception (fenêtre « Envoyer » du congé).</small>`:cg.decale?`<br><small>Délai de congé dépassé pour cette échéance : prochain congé possible pour le ${fdate(cg.echeance)}, à faire recevoir au plus tard le ${fdate(cg.limite)}.</small>`:`<br><small>Congé du bailleur : à faire recevoir au plus tard le ${fdate(cg.limite)}</small>`):''}</dd>
        ${bail.statut==='preavis'?`<dt>Départ prévu</dt><dd><b>${fdate(bail.fin.date)}</b> (${esc(bail.fin.motif||'')})</dd>`:''}
        <dt>Garant(s)</dt><dd>${(bail.garants||[]).map(g=>g.type==='visale'?'Visale'+(g.visa?' n° '+esc(g.visa):''):esc(nomPersonne(g)||g.libelle||'—')).join(', ')||'Aucun'}</dd>
        <dt>Assurance du locataire</dt><dd>${bail.assuranceEcheance?(bail.assuranceEcheance<todayISO()?'<span class="neg">Expirée le '+fdate(bail.assuranceEcheance)+'</span>':'Valable jusqu\'au '+fdate(bail.assuranceEcheance)):'<span class="neg">Non fournie</span>'} <button class="linkbtn" onclick="openAssurance('${bail.id}')">mettre à jour</button></dd>
        ${(bail.locatairesSortis||[]).length?`<dt>Colocataire(s) sorti(s)</dt><dd>${bail.locatairesSortis.map(s=>esc(nomPersonne(s))+' — parti le '+fdate(s.sortiLe)+(s.solidariteJusquau>=todayISO()?`<br><small>Reste solidaire des loyers jusqu'au ${fdate(s.solidariteJusquau)}</small>`:'')).join('<br>')}</dd>`:''}
      </dl><div class="btnrow"><button class="btn btn-ghost btn-sm" onclick="editBail('${bail.id}')">Modifier les informations</button>${bail.statut!=='brouillon'&&!bail.express?`<button class="btn btn-ghost btn-sm" onclick="corrigerSaisie('${bail.id}')" title="Loyer, charges, dépôt ou date mal saisis dans l'appli">Corriger une erreur de saisie</button>`:''}${(bail.garants||[]).some(g=>g.type==='visale')?`<button class="btn btn-ghost btn-sm" onclick="openVisale('${bail.id}')">Visale</button>`:''}${x.locs.length>=2&&['actif','preavis'].includes(bail.statut)?`<button class="btn btn-ghost btn-sm" onclick="openDepartColoc('${bail.id}')">Un colocataire part</button>`:''}<button class="btn btn-ghost btn-sm" onclick="exporterDonneesLocataire('${bail.id}')" title="Droit d\'accès du locataire (RGPD)">Données du locataire</button>${bail.statut!=='brouillon'&&contentieuxPossible(bail)?`<button class="btn btn-ghost btn-sm" onclick="openDossierAvocat('${bail.id}')" title="Note de synthèse, bordereau de pièces numérotées et dossier complet pour l\'avocat, le commissaire de justice ou le tribunal">Dossier pour l\'avocat</button>${bail.fin&&bail.fin.date&&(departAConfirmer(bail)||bail.maintien)?`<button class="btn btn-ghost btn-sm" onclick="openDepart('${bail.id}')">Départ du locataire</button>`:''}${bail.procedure||compteLocatif(bail).detteClause>0?`<button class="btn btn-ghost btn-sm" onclick="openProcedure('${bail.id}')">Suivi de la procédure</button>`:''}${contentieuxPossible(bail)?`<button class="btn btn-ghost btn-sm" onclick="openJugement('${bail.id}')">${bail.jugement?'Décision du juge (modifier)':'Décision du juge'}</button>`:''}`:''}</div></div>
      <div class="card"><h3>L'argent</h3><dl class="dl">
        <dt>Loyer hors charges</dt><dd>${eur(l.loyerHC)}</dd>
        <dt>${bail.chargesType==='forfait'?'Forfait de charges':'Provision pour charges'}</dt><dd>${eur(l.charges)}</dd>
        <dt>Total mensuel</dt><dd><b>${eur(l.loyerHC+l.charges)}</b> — le ${esc(bail.jourPaiement||1)} du mois</dd>
        <dt>Dépôt de garantie</dt><dd>${eur(bail.depot)}${num(bail.depot)>0&&bail.statut!=='brouillon'?(depotRecu(bail)?' · reçu le '+fdate(depotRecu(bail).date)+' <button class="linkbtn" onclick="openDepot(\''+bail.id+'\')">modifier</button>':' · <button class="linkbtn" onclick="openDepot(\''+bail.id+'\')">noter sa réception</button>'):''}</dd>
        <dt>Solde du compte</dt><dd>${c.cafAttendue>0.01?`<small>Aide CAF/MSA attendue : ${eur(c.cafAttendue)}</small><br>`:''}${c.soldeLocataire>0.01?`<span class="neg">${eur(c.soldeLocataire)} dus par le locataire</span>`:c.solde>0.01?'<span class="pos">Part du locataire réglée</span>':c.solde>0.01?`<span class="neg">${eur(c.solde)} dus</span>`:c.solde<-0.01?`<span class="pos">${eur(-c.solde)} d'avance</span>`:'<span class="pos">À jour</span>'}</dd>
        <dt>Révision IRL</dt><dd>${rv.possible?(rv.dejaFaite?'Faite cette année':(rv.publie?`Possible ${rv.enRetard?'dès maintenant':'le '+fdate(rv.anniversaire)} : ${eur(rv.nouveau)}`:'Possible le '+fdate(rv.anniversaire)+' (indice pas encore publié)')):esc(rv.raison)} <button class="linkbtn" onclick="openGuide('revision')">comment ?</button></dd>
      </dl><div class="btnrow"><button class="btn btn-teal btn-sm" onclick="openPaiement('${bail.id}')">Encaisser</button><button class="btn btn-ghost btn-sm" onclick="go('bien',{id:'${bien.id}',tab:'loyers'})">Compte détaillé</button></div></div>
    </div>
    ${bail.statut!=='brouillon'?pc:''}
    <h2 class="sect">Que voulez-vous faire ?</h2>
    ${evolutionsHtml(bail)}
    ${bail.statut==='preavis'?`<div class="btnrow"><button class="btn btn-ghost btn-sm" onclick="openAnnonce('${bien.id}')">📣 Rédiger l'annonce pour le prochain locataire</button></div>`:''}
    ${docsLibraryHtml(bail)}
    <h2 class="sect">E-mails types</h2>
    <div class="chips">${Object.keys(MAILS).map(k=>`<button class="chip" onclick="openMailType('${bail.id}','${k}')">${MAILS[k].l}</button>`).join('')}</div>
    ${['actif','preavis'].includes(bail.statut)?`<h2 class="sect">Fin du bail</h2><div class="grid3">
      ${tile('brick','📩','Le locataire donne congé','Calcule la date de départ et organise la sortie.', `openDoc('accuse_conge','${bail.id}')`)}
      ${reconductible(bail)?tile('brick','📤','Je veux récupérer le logement','Vente, reprise, motif sérieux : délais vérifiés.', `openDoc('conge_bailleur','${bail.id}')`):''}
      ${tile('brick','🤝','Départ d\'un commun accord','Résiliation amiable à une date choisie.', `openDoc('resiliation_amiable','${bail.id}')`)}
      ${tile('brick','🕯️','Décès ou abandon du logement','Ce que prévoit la loi (transfert du bail, procédure).', "openGuide('deces')")}
    </div>`:''}`;
}
function docsLibraryHtml(bail){
  const x=ctxBail(bail.id);
  return GROUPES_DOCS.map(([g,l,c])=>{
    const items=Object.keys(DOCS).filter(k=>DOCS[k].g===g && !['solde','conge'].includes(k) && (!DOCS[k].show || DOCS[k].show(x)));
    if(!items.length) return '';
    return `<details class="docgroup" ${['mois','incident'].includes(g)&&['actif','preavis'].includes(bail.statut)?'open':''}${g==='entree'&&bail.statut==='brouillon'?' open':''}${g==='sortie'&&bail.statut==='sortie'?' open':''}><summary>${l} <small>(${items.length})</small></summary><div class="grid3">${items.map(k=>tile(c, DOCS[k].ic, DOCS[k].l, DOCS[k].d, `openDoc('${k}','${bail.id}')`)).join('')}</div></details>`;
  }).join('');
}
async function marquerSigne(bailId){
  const b=byId('baux',bailId); const bien=byId('biens',b.bienId)||{};
  const decenceFaite=!!(bien.parcours||{}).decence;
  const errs=controlesBail(b, bien).filter(c=>c.lv==='err');
  const pre=prerequisSignature(b, bien);
  const champs=[{n:'dateSignature', l:'Date de signature', t:'date', v:b.dateSignature||todayISO()}];
  if(pre.length) champs.push({n:'force', t:'check', v:false, l:'Je signe quand même, en sachant que ces éléments manquent au dossier', h:'Le locataire pourrait contester le bail ou demander des dommages et intérêts. Mieux vaut compléter d\'abord.'});
  if(!decenceFaite) champs.push({n:'decence', t:'check', v:false, l:'Je certifie que le logement est décent : surface d\'au moins 9 m², pas de risque pour la sécurité ou la santé, chauffage, eau chaude, sanitaires, aération, électricité et gaz sans danger, détecteur de fumée (décret n° 2002-120).', h:'Obligatoire avant de louer : un logement non décent ouvre droit à des travaux imposés et à une baisse du loyer.'});
  champs.push({n:'info', t:'info', l:'Dès maintenant : faites l\'<b>état des lieux d\'entrée</b> (sans lui, vous ne pourrez rien retenir sur le dépôt à la sortie), remettez les annexes contre récépissé, demandez l\'attestation d\'assurance et notez le dépôt de garantie à part du premier loyer.'});
  const alerte = errs.length ? `<div class="infobox warn"><b>Ce bail comporte ${plural(errs.length,'point non conforme','points non conformes')}.</b> Les clauses contraires à la loi sont sans effet, et un loyer ou un dépôt trop élevés devront être rendus. Corrigez-le par avenant si besoin :<ul>${errs.map(e=>'<li>'+esc(e.t)+'</li>').join('')}</ul></div>` : '';
  const avant = pre.length ? `<div class="infobox warn"><b>Avant de signer, il manque ${pre.length===1?'un élément':pre.length+' éléments'} :</b><ul>${pre.map(p=>`<li>${esc(p.t)} <button type="button" class="linkbtn" data-prefix="${p.fix}">compléter</button></li>`).join('')}</ul></div>` : '';
  const md=openModal({title:'Le bail est signé', body:avant+alerte+formHtml(champs),
    actions:[{label:'Annuler'},{label:'Confirmer', cls:'btn-teal', onClick:(c,bg)=>{ const v=formValues(bg);
      if(!decenceFaite && !v.decence){ erreurForm('Cochez d\'abord la case : le logement doit être décent pour être loué.', 'decence'); return false; }
      if(pre.length && !v.force){ erreurForm('Complétez d\'abord les éléments manquants, ou cochez « Je signe quand même ».', 'force'); return false; }
      if(!decenceFaite){ bien.parcours=Object.assign(bien.parcours||{}, {decence:true}); upsert('biens', bien); }
      b.dateSignature=v.dateSignature; b.statut='actif'; upsert('baux',b); toast('Bail en cours : les loyers sont suivis.'); refresh(); }}]});
  md.el.querySelectorAll('[data-prefix]').forEach(x=>x.onclick=()=>{ md.close(); ouvrirPrerequis(x.dataset.prefix, b); });
}
async function supprimerBail(bailId){
  const b=byId('baux',bailId);
  if(!(await confirmBox('Abandonner ce bail ?', 'Le bail en préparation et ses documents seront placés dans la corbeille (récupérables 30 jours). Le logement redevient libre.', 'Abandonner', true))) return;
  STATE.docs.filter(d=>d.bailId===bailId).forEach(d=>softDelete('docs', d.id, 'Document'));
  softDelete('baux', bailId, 'Bail '+nomsLocataires(b)); refresh();
}
async function clotureManuelle(bailId){
  const b=byId('baux',bailId); const c=compteLocatif(b);
  const pb=[]; if(!STATE.docs.some(d=>d.bailId===bailId && d.type==='etat_lieux_sortie')) pb.push('aucun état des lieux de sortie enregistré'); if(!(b.fin||{}).depotRestitueLe && b.type!=='mobilite' && num(b.depot)>0) pb.push('dépôt de garantie non restitué'); if(Math.abs(c.solde)>=0.01) pb.push('compte non soldé ('+eur(c.solde)+')');
  if(await confirmBox('Clôturer et archiver ce bail ?', (pb.length?'<p class="neg">Attention : '+pb.join(', ')+'.</p>':'')+'<p>Le bail passe dans l\'<b>historique</b> du logement : rien n\'est effacé (documents, paiements, photos restent consultables et dans vos sauvegardes). Conservez-les au moins '+R('conservBail')+' ans (prescription) et '+R('conservFiscal')+' ans pour les pièces fiscales.</p>', 'Clôturer')){ cloturerBail(b); toast('Bail archivé.'); refresh(); }
}

/* ---- Onglet Loyers d'un bien ---- */
function tabLoyers(a, bien, bail){
  const baux=bauxDuBien(bien.id).filter(b=>b.statut!=='brouillon');
  const sel = UI.p.bail ? byId('baux', UI.p.bail) : (bail && bail.statut!=='brouillon' ? bail : baux[0]);
  if(!sel){ a.innerHTML='<div class="card empty"><p>Aucun bail signé pour ce logement.</p></div>'; return; }
  const c=compteLocatif(sel);
  const lignes=[...c.lignes].reverse();
  a.innerHTML = `${baux.length>1?`<div class="field inline"><label>Bail</label><select onchange="go('bien',{id:'${bien.id}',tab:'loyers',bail:this.value})">${baux.map(b=>`<option value="${b.id}" ${b.id===sel.id?'selected':''}>${esc(nomsLocataires(b))} — depuis ${fdateCourt(b.dateDebut)} (${STATUTS_BAIL[b.statut].l})</option>`).join('')}</select></div>`:''}
    <div class="kpis"><div class="kpi"><div class="k">Total dû à ce jour</div><div class="v">${eur(c.du)}</div></div><div class="kpi"><div class="k">Total payé</div><div class="v">${eur(c.paye)}</div></div>
      <div class="kpi ${c.solde>0.01?'bad':''}"><div class="k">Solde</div><div class="v">${c.solde>0.01?eur(c.solde)+' dus':c.solde<-0.01?eur(-c.solde)+' d\'avance':'À jour'}</div></div></div>
    <div class="btnrow"><button class="btn btn-teal" onclick="openPaiement('${sel.id}')">+ Encaisser un paiement</button><button class="btn btn-ghost" onclick="openExtra('${sel.id}')">+ Somme due ou avoir</button><button class="btn btn-ghost" onclick="printReleve('${sel.id}')">🖨️ Relevé de compte</button></div>
    <div class="card list tablewrap"><table class="tbl"><thead><tr><th>Échéance</th><th class="num">Loyer</th><th class="num">Charges</th><th class="num">Dû</th><th class="num">Payé</th><th>État</th><th></th></tr></thead><tbody>
      ${lignes.map(l=>`<tr><td>${esc(l.label)}<br><small>exigible le ${fdateCourt(l.due)}</small></td><td class="num">${l.kind==='loyer'?eur(l.loyerHC):''}</td><td class="num">${eur(l.charges)}</td><td class="num">${eur(l.montant)}</td><td class="num">${eur(l.paye)}</td><td>${etatPill(l.etat)}</td>
        <td class="right">${l.kind==='loyer'&&l.etat==='paye'?`<button class="btn btn-sm btn-ghost" onclick="openDoc('quittance','${sel.id}',{mois:'${l.key}'})">Quittance</button>`:''}${l.kind==='loyer'&&['impaye','partiel'].includes(l.etat)?`<button class="btn btn-sm btn-teal" onclick="quickEncaisser('${sel.id}','${l.key}')">Encaissé</button>`:''}${l.kind==='extra'?`<button class="linkbtn" onclick="delExtra('${sel.id}','${l.id}')">retirer</button>`:''}</td></tr>`).join('')||'<tr><td colspan="7">Aucune échéance.</td></tr>'}
    </tbody></table></div>
    <h3 class="sect">Paiements reçus</h3>
    <div class="card list">${c.paiements.length?[...c.paiements].reverse().map(p=>`<div class="lrow"><div class="lmain"><b>${eur(p.montant)}</b><span>${fdate(p.date)} · ${esc(p.mode||'')}${p.origine&&p.origine!=='locataire'?' · '+esc({caf:'CAF/MSA',garant:'Caution',visale:'Visale'}[p.origine]||p.origine):''}${p.note?' · '+esc(p.note):''}</span></div><div class="lact"><button class="linkbtn" onclick="openPaiement('${sel.id}','${p.id}')">modifier</button></div></div>`).join(''):'<p class="muted pad">Aucun paiement enregistré.</p>'}</div>
    <p class="hint">Les paiements sont imputés sur les échéances les plus anciennes (article 1342-10 du Code civil). Aucune pénalité de retard ni frais de relance ne peuvent être facturés au locataire (article 4 de la loi de 1989).</p>`;
}
function quickEncaisser(bailId, mk){
  const b=byId('baux',bailId); const l=etatMois(b, mk) || echeancesBail(b, monthLast(mk)).find(e=>e.key===mk);
  let reste = l ? (l.reste!==undefined? l.reste : l.montant) : totalMensuel(b);
  // tiers payant : le locataire ne verse que la part non couverte par l'aide CAF/MSA encore attendue
  if(b.aplTiersPayant){ const ca=compteLocatif(b).cafAttendue; reste=Math.max(0, r2(reste - Math.min(num(b.aplMontant), ca))); if(!(reste>0)){ toast('La part du locataire est réglée ; il reste l\'aide CAF/MSA à recevoir (bouton « Aide CAF reçue »).', 5000); return; } }
  upsert('paiements', {id:uid('pa'), bailId, date:todayISO(), montant:r2(reste), mode:b.modePaiement||'virement', origine:'locataire', note:'Loyer '+monthLabel(mk)});
  toast('Paiement de '+eur(reste)+' enregistré.');
  refresh();
  setTimeout(()=>{ const e=etatMois(b, mk); if(e && e.etat==='paye') toastAction('Envoyer la quittance de '+monthLabel(mk)+' ?', 'Quittance', ()=>openDoc('quittance', bailId, {mois:mk})); }, 300);
}
function toastAction(msg, label, fn){
  const t=document.createElement('div'); t.className='toast withact'; t.innerHTML=`<span>${esc(msg)}</span><button>${esc(label)}</button>`;
  t.querySelector('button').onclick=()=>{ t.remove(); fn(); }; document.body.appendChild(t); setTimeout(()=>t.remove(), 7000);
}
function openPaiement(bailId, payId, preset){
  if(!bailId) return pickBail(id=>openPaiement(id)); preset=preset||{};
  const b=byId('baux',bailId); const p=payId?byId('paiements',payId):null; const c=compteLocatif(b);
  const prochaine = c.lignes.filter(l=>l.montant>0 && l.reste>0.005).sort((a,b)=>a.due.localeCompare(b.due))[0];
  const def = p ? p.montant : preset.montant!==undefined ? preset.montant : (c.soldeLocataire>0 ? c.soldeLocataire : c.solde>0 ? c.solde : prochaine ? prochaine.reste : totalMensuel(b));
  openModal({title:p?'Modifier le paiement':'Encaisser un paiement', body:`<p class="muted">${esc(nomsLocataires(b))} — solde actuel : ${c.solde>0?eur(c.solde)+' dus':'à jour'}${c.cafAttendue>0.01?' (dont '+eur(c.cafAttendue)+' d\'aide CAF/MSA attendue)':''}</p>`+formHtml([
    {n:'montant', l:'Montant reçu (€)', t:'number', v:def, req:true, col:2}, {n:'date', l:'Date de réception', t:'date', v:p?p.date:todayISO(), req:true, col:2},
    {n:'mode', l:'Mode', t:'select', v:p?p.mode:(b.modePaiement||'virement'), o:[['virement','Virement'],['prélèvement','Prélèvement'],['chèque','Chèque'],['espèces','Espèces'],['autre','Autre']], col:2},
    {n:'origine', l:'Payé par', t:'select', v:p?p.origine:(preset.origine||'locataire'), o:[['locataire','Le locataire'],['caf','CAF / MSA (aide au logement)'],['garant','La caution'],['visale','Visale'],['autre','Autre']], col:2},
    ...((b.locataires||[]).length>1?[{n:'payePar', l:'Colocataire qui a payé', t:'select', v:p?(p.payePar||''):'', o:[['','Non précisé (paiement commun)']].concat(b.locataires.map(l=>[nomPersonne(l), nomPersonne(l)])), col:2, h:'Permet de lui remettre un reçu de sa part.'}]:[]),
    {n:'impute', l:'Ce paiement règle', t:'select', v:p?(p.impute||''):(preset.impute||''), o:[['','Les sommes les plus anciennes (par défaut)']].concat(moisOptions(b).map(([k,l])=>[k,'Le loyer de '+l.toLowerCase()])), col:2, h:'Si le locataire indique le mois qu\'il paie, la loi impose de respecter son choix (article 1342-10 du Code civil).'},
    ...(!p && num(b.depot)>0 && !depotRecu(b) ? [{n:'partDepot', l:'Dont dépôt de garantie (€)', t:'number', v:'', col:2, h:'Si ce versement contient aussi le dépôt de garantie ('+eur(b.depot)+'), indiquez-le : il sera noté à part, jamais compté comme loyer.'}] : []),
    {n:'note', l:'Note (facultatif)', t:'text', v:p?p.note:''}
    ],'pa'),
    actions:[ ...(p?[{label:'Supprimer', cls:'btn-ghost danger', onClick:async()=>{ const qt=quittancesTouchees(p); if(await confirmBox('Supprimer ce paiement ?',(qt.length?avertQuittances(qt):'')+'Il ira dans la corbeille (récupérable 30 jours).','Supprimer',true)){ softDelete('paiements', p.id, 'Paiement '+eur(p.montant)); refresh(); } }}]:[]),
      {label:'Annuler'}, {label:'Enregistrer', cls:'btn-teal', onClick:async(cl,bg)=>{ if(!formCheckRequired(bg)) return false; const v=formValues(bg); if(!(num(v.montant)>0)){ erreurForm('Indiquez un montant supérieur à 0.', 'montant'); return false; }
        if(p && (r2(num(v.montant))!==r2(num(p.montant)) || v.date!==p.date)){ const qt=quittancesTouchees(p); if(qt.length && !(await confirmBox('Modifier un paiement déjà quittancé ?', avertQuittances(qt)+'L\'ancienne version (date, montant) reste notée dans l\'historique du paiement.', 'Modifier quand même'))) return false; }
        const dep=r2(num(v.partDepot)); if(dep>0){ if(dep>r2(num(v.montant))+0.005){ erreurForm('Le dépôt ne peut pas dépasser le montant reçu.', 'partDepot'); return false; } noterDepot(b, {montant:dep, date:v.date, mode:v.mode}); v.montant=r2(num(v.montant)-dep); if(!(v.montant>0)){ toast('Dépôt de garantie noté.'); refresh(); return; } }
        if(p) journaliserModifPaiement(p, {date:v.date, montant:r2(num(v.montant)), mode:v.mode, origine:v.origine, impute:v.impute||'', payePar:v.payePar||''});
        upsert('paiements', Object.assign(p||{id:uid('pa'), bailId}, {montant:r2(num(v.montant)), date:v.date, mode:v.mode, origine:v.origine, note:v.note, impute:v.impute||'', payePar:v.payePar||''})); toast('Paiement enregistré.'); refresh(); }} ]});
}
/* Départ d'un colocataire (article 8-1 de la loi du 6 juillet 1989) : sa solidarité cesse à l'arrivée d'un remplaçant
   inscrit au bail, et au plus tard 6 mois après la date d'effet de son congé. */
function openDepartColoc(bailId){
  const b=byId('baux',bailId); const L=b.locataires||[]; if(L.length<2) return;
  const m=openModal({title:'Un colocataire part', wide:true, body:`<form onsubmit="return false">${formHtml([
    {n:'qui', l:'Colocataire qui part', t:'select', v:'0', o:L.map((l,i)=>[String(i), nomPersonne(l)])},
    {n:'dateFin', l:'Date d\'effet de son congé (fin du préavis)', t:'date', v:todayISO(), req:true, col:2},
    {n:'remplace', l:'Un nouveau colocataire le remplace et sera inscrit au bail', t:'check', v:false},
    {n:'n_civilite', l:'Civilité', t:'select', v:'', o:[['',''],['Madame','Madame'],['Monsieur','Monsieur']], col:3}, {n:'n_prenom', l:'Prénom', t:'text', col:3}, {n:'n_nom', l:'Nom', t:'text', col:3},
    {n:'n_email', l:'E-mail', t:'text', col:2}, {n:'n_entree', l:'Date d\'entrée au bail', t:'date', v:todayISO(), col:2},
    {n:'i', t:'info', l:'À enregistrer à la date du départ effectif. Sans remplaçant, le colocataire sortant (et sa caution) reste tenu des loyers impayés jusqu\'à 6 mois après la fin de son préavis. Un avenant au bail est ensuite proposé, à signer par tous.'}],'dc')}</form>`,
    actions:[{label:'Annuler'},{label:'Enregistrer le départ', cls:'btn-teal', onClick:(c,bg)=>{ if(!formCheckRequired(bg)) return false; const v=formValues(bg);
      const i=num(v.qui), s=L[i]; if(!s) return false;
      if(v.remplace && !(v.n_prenom&&v.n_nom)){ erreurForm('Indiquez le prénom et le nom du nouveau colocataire.', 'n_prenom'); return false; }
      const fin=v.dateFin, solid = v.remplace ? (v.n_entree||fin) : addMonths(fin, 6);
      b.locatairesSortis=b.locatairesSortis||[]; b.locatairesSortis.push(Object.assign({}, s, {sortiLe:fin, solidariteJusquau:solid, remplacePar: v.remplace?(v.n_prenom+' '+v.n_nom):''}));
      b.locataires=L.filter((x,j)=>j!==i);
      const nouveau = v.remplace ? {id:uid('lo'), civilite:v.n_civilite, prenom:v.n_prenom, nom:v.n_nom, email:v.n_email, entreLe:v.n_entree} : null;
      if(nouveau) b.locataires.push(nouveau);
      upsert('baux', b); toast(nomPersonne(s)+' retiré(e) du bail'+(nouveau?' ; '+nomPersonne(nouveau)+' ajouté(e)':'')+'.', 4500); refresh();
      setTimeout(()=>openDoc('avenant', b.id, {objet:'Départ de '+nomPersonne(s)+(nouveau?' et entrée de '+nomPersonne(nouveau):''),
        texte:`${nomPersonne(s)} quitte le logement ; son congé prend effet le ${fdate(fin)}. `+(nouveau?`${nomPersonne(nouveau)} devient colocataire à compter du ${fdate(v.n_entree)}, aux mêmes conditions, et est tenu(e) solidairement avec les autres colocataires.`:`Conformément à l'article 8-1 de la loi du 6 juillet 1989, sa solidarité au titre des loyers et charges prend fin au plus tard le ${fdate(solid)}.`)+' Les autres clauses du bail restent inchangées.', effet: fin}), 350); }}]});
  const t=()=>{ const on=m.el.querySelector('[name=remplace]').checked; ['n_civilite','n_prenom','n_nom','n_email','n_entree'].forEach(n=>{ const f=m.el.querySelector(`[data-fname=${n}]`); if(f) f.style.display=on?'':'none'; }); };
  m.el.addEventListener('change', t); t();
}
function openExtra(bailId){
  openModal({title:'Ajouter une somme due ou un avoir', body:formHtml([
    {n:'sens', l:'Type', t:'radio', v:'du', o:[['du','Somme due par le locataire'],['avoir','Avoir / remboursement en sa faveur']]},
    {n:'libelle', l:'Libellé', t:'text', req:true, ph:'Ex. : régularisation de charges 2025, réparation facturée…'}, {n:'montant', l:'Montant (€)', t:'number', req:true, col:2}, {n:'date', l:'Date', t:'date', v:todayISO(), col:2},
    {n:'nature', l:'Nature de la somme', t:'select', v:'charges', o:[['charges','Charges (régularisation, taxe d\'ordures ménagères…)'],['reparation','Réparations locatives, dégradations'],['procedure','Frais de commissaire de justice ou de procédure'],['autre','Autre somme']], h:'Seuls le loyer, les charges et le dépôt de garantie relèvent de la clause résolutoire (article 24) : les autres sommes sont réclamées à part. Les frais de commissaire de justice (commandement, signification) ne sont jamais réclamés au locataire avant le jugement : le juge décide qui les paie.'},
    {n:'info', t:'info', l:'Interdit : pénalités de retard, frais de relance, frais de quittance, amendes (article 4 de la loi de 1989).'}],'ex'),
    actions:[{label:'Annuler'},{label:'Ajouter', cls:'btn-teal', onClick:(c,bg)=>{ if(!formCheckRequired(bg)) return false; const v=formValues(bg); const interdit=v.sens!=='avoir' && sommeInterdite(v.libelle); if(interdit){ erreurForm('Somme interdite : '+interdit, 'libelle'); return false; } const b=byId('baux',bailId); b.extras=b.extras||[]; b.extras.push({id:uid('ex'), date:v.date, libelle:v.libelle, nature:v.sens==='avoir'?'charges':(v.nature||'autre'), montant: v.sens==='avoir'?-Math.abs(num(v.montant)):Math.abs(num(v.montant))}); upsert('baux',b); refresh(); }}]});
}
function delExtra(bailId, id){ const b=byId('baux',bailId); b.extras=(b.extras||[]).filter(e=>e.id!==id); upsert('baux',b); refresh(); }
function printReleve(bailId){
  const x=ctxBail(bailId); const c=compteLocatif(x.bail);
  previewDoc(releveHtml(x, c), 'Relevé de compte');
}

/* ---- Documents d'un bien ---- */
function tabDocs(a, bien){
  const docs=STATE.docs.filter(d=>d.bienId===bien.id || bauxDuBien(bien.id).some(b=>b.id===d.bailId)).sort((x,y)=>(y.createdAt+y.id).localeCompare(x.createdAt+x.id));
  const q=(UI.p.q||'').toLowerCase();
  const list=docs.filter(d=>!q || ((DOCS[d.type]||{}).l||'').toLowerCase().includes(q) || nomsLocataires(byId('baux',d.bailId)||{}).toLowerCase().includes(q));
  a.innerHTML = piecesHtml(bien) + `<h3 class="sect">Documents faits avec l'appli</h3><div class="field"><input type="search" placeholder="Rechercher un document…" value="${esc(UI.p.q||'')}" oninput="UI.p.q=this.value; clearTimeout(window._qt); window._qt=setTimeout(()=>{refresh(); const s=document.querySelector('input[type=search]'); if(s){s.focus(); s.setSelectionRange(s.value.length,s.value.length);}},350)" aria-label="Rechercher"></div>
    ${list.length?`<div class="doclist">${list.map(d=>docRow(d)).join('')}</div>`:'<div class="card empty"><div class="ic">🗂️</div><p>Aucun document pour l\'instant.</p></div>'}`;
}
function docRow(d){
  const def=DOCS[d.type]||{l:d.type, ic:'📄'}; const b=byId('baux',d.bailId) || (isXp(d.bailId) ? (ctxBail(d.bailId)||{}).bail : null);
  const env=(d.envois||[]).slice(-1)[0];
  return `<div class="docrow"><div class="di"><div class="swatch" aria-hidden="true">${def.ic}</div><div><div class="t">${esc(def.l)}${d.data&&d.data.mois?' — '+monthLabel(d.data.mois):''}${d.data&&d.data.annee?' '+esc(d.data.annee):''}</div>
    <div class="s">${b?esc(nomsLocataires(b))+' · ':''}${fdate(d.createdAt)}${env?' · envoyé ('+esc({mail:'e-mail',lrar:'recommandé',simple:'courrier',main:'main propre',pdf:'PDF',print:'imprimé',cj:'commissaire'}[env.canal]||env.canal)+') le '+fdateCourt(jourLocal(env.date)):' · <span class="warnc">pas encore envoyé</span>'}</div></div></div>
    <div class="btnrow nowrap"><button class="btn btn-sm btn-teal" onclick="openEnvoi('${d.id}')">Ouvrir / envoyer</button><button class="linkbtn" onclick="delDoc('${d.id}')" aria-label="Supprimer">🗑</button></div></div>`;
}
async function delDoc(id){ const d=byId('docs',id); if(!d) return;
  const env=(d.envois||[]).filter(e=>['mail','lrar','simple','main','cj','recu','nonreclame'].includes(e.canal));
  if(env.length || d.recuLe){ if(!(await confirmBox('Ce document a été envoyé','<p class="neg">'+(d.recuLe?'Reçu le '+fdate(d.recuLe):'Envoyé le '+fdate(jourLocal(env[0].date)))+' : c\'est une <b>preuve</b> (envoi, réception, délais qui en découlent).</p><p>S\'il contient une erreur, ne le supprimez pas : établissez un nouveau document qui le rectifie, et gardez les deux. Le supprimer efface aussi son historique d\'envoi et la date de réception.</p>','Supprimer quand même',true))) return; }
  if(await confirmBox('Supprimer ce document ?','Il sera placé dans la corbeille pendant 30 jours. Les documents envoyés servent de preuve : ne les supprimez qu\'en cas d\'erreur.','Supprimer',true)){ softDelete('docs', id, (DOCS[d.type]||{}).l||'Document'); refresh(); } }

/* ---- Dépenses ---- */
function tabDepenses(a, bien){
  const an=UI.p.annee||String(parseISO(todayISO()).getFullYear());
  const deps=STATE.depenses.filter(d=>d.bienId===bien.id && (d.date||'').slice(0,4)===an).sort((x,y)=>y.date.localeCompare(x.date));
  const tot=deps.reduce((s,d)=>s+num(d.montant),0), rec=deps.reduce((s,d)=>s+partRecuperable(d),0);
  const years=[...new Set(STATE.depenses.filter(d=>d.bienId===bien.id).map(d=>d.date.slice(0,4)).concat([an, String(parseISO(todayISO()).getFullYear())]))].sort().reverse();
  a.innerHTML = `<div class="btnrow"><select onchange="go('bien',{id:'${bien.id}',tab:'depenses',annee:this.value})" aria-label="Année">${years.map(y=>`<option ${y===an?'selected':''}>${y}</option>`).join('')}</select><button class="btn btn-teal" onclick="openDepense('${bien.id}')">+ Ajouter une dépense</button></div>
    <div class="kpis"><div class="kpi"><div class="k">Dépenses ${an}</div><div class="v">${eur(tot)}</div></div><div class="kpi"><div class="k">dont récupérable sur le locataire</div><div class="v">${eur(rec)}</div></div><div class="kpi"><div class="k">À votre charge</div><div class="v">${eur(tot-rec)}</div></div></div>
    <div class="card list">${deps.length?deps.map(d=>`<div class="lrow"><div class="lmain" onclick="openDepense('${bien.id}','${d.id}')"><b>${esc((CAT_DEPENSES[d.categorie]||{}).l||d.categorie)}</b><span>${fdate(d.date)}${d.libelle?' · '+esc(d.libelle):''}${partRecuperable(d)?' · récupérable : '+eur(partRecuperable(d)):''}</span></div><div class="lamt">${eur(d.montant)}</div></div>`).join(''):'<p class="muted pad">Aucune dépense en '+an+'. Enregistrez taxe foncière, charges de copropriété, assurance, travaux, intérêts d\'emprunt : elles servent à la régularisation des charges et à votre déclaration de revenus.</p>'}</div>
    <p class="hint">Conservez les factures ${R('conservFiscal')} ans (contrôle fiscal). Charges récupérables : liste limitative du décret n° 87-713 (eau, entretien des parties communes et ascenseur, TEOM, chauffage collectif…).</p>`;
}
function openDepense(bienId, depId){
  if(!bienId){ const bs=biensActifs(); if(!bs.length){ toast('Ajoutez d\'abord un bien.'); return; } if(bs.length===1) return openDepense(bs[0].id);
    return openModal({title:'Pour quel bien ?', body:`<div class="menu-list">${bs.map(b=>`<button class="menu-item" data-id="${b.id}"><span>🏠</span>${esc(nomBien(b))}</button>`).join('')}</div>`, onOpen:(bg,close)=>bg.querySelectorAll('.menu-item').forEach(x=>x.onclick=()=>{ close(); openDepense(x.dataset.id); })}); }
  const d=depId?byId('depenses',depId):null;
  const m=openModal({title:d?'Modifier la dépense':'Nouvelle dépense', body:formHtml([
    {n:'categorie', l:'Nature', t:'select', v:d?d.categorie:'taxe_fonciere', o:Object.keys(CAT_DEPENSES).map(k=>[k, CAT_DEPENSES[k].l])},
    {n:'montant', l:'Montant TTC (€)', t:'number', v:d?d.montant:'', req:true, col:2}, {n:'date', l:'Date de paiement', t:'date', v:d?d.date:todayISO(), req:true, col:2},
    {n:'recupPct', l:'Part récupérable sur le locataire (%)', t:'number', v:d&&d.recupPct!==undefined?d.recupPct:'', h:'Laisser vide pour la valeur habituelle. Charges de copropriété : indiquez la part récupérable figurant sur le décompte du syndic (souvent 40 à 70 %).', col:2},
    {n:'libelle', l:'Détail (facultatif)', t:'text', v:d?d.libelle:'', col:2}],'dp'),
    actions:[ ...(d?[{label:'Supprimer', cls:'btn-ghost danger', onClick:async()=>{ if(await confirmBox('Supprimer cette dépense ?','Elle ira dans la corbeille.','Supprimer',true)){ softDelete('depenses', d.id, 'Dépense'); refresh(); } }}]:[]),
      {label:'Annuler'}, {label:'Enregistrer', cls:'btn-teal', onClick:(c,bg)=>{ if(!formCheckRequired(bg)) return false; const v=formValues(bg);
        upsert('depenses', Object.assign(d||{id:uid('dp'), bienId}, {categorie:v.categorie, montant:r2(num(v.montant)), date:v.date, recupPct:v.recupPct===''?undefined:num(v.recupPct), libelle:v.libelle})); toast('Dépense enregistrée.'); refresh(); }} ]});
  const sel=m.el.querySelector('[name=categorie]'); const pct=m.el.querySelector('[name=recupPct]');
  const upd=()=>{ if(!d || d.recupPct===undefined) pct.placeholder = (CAT_DEPENSES[sel.value].recup===null?'à préciser':CAT_DEPENSES[sel.value].recup+' %'); }; sel.onchange=upd; upd();
}

/* ---- Historique ---- */
function tabHistorique(a, bien){
  const baux=bauxDuBien(bien.id);
  a.innerHTML = `<p class="hint">Tous les baux de ce logement, en cours et terminés. Un bail terminé n'est jamais effacé automatiquement : il reste consultable ici (documents, paiements, photos) et figure dans vos sauvegardes.</p>
    <div class="card list">${baux.length?baux.map(b=>{ const c=compteLocatif(b); return `<div class="lrow"><div class="lmain" onclick="go('bien',{id:'${bien.id}',tab:'loyers',bail:'${b.id}'})"><b>${esc(nomsLocataires(b))}</b><span>${TYPES_BAIL[b.statut==='brouillon'?b.type:b.type].court} · du ${fdateCourt(b.dateDebut)}${b.fin&&b.fin.date?' au '+fdateCourt(b.fin.date):''} · ${STATE.docs.filter(d=>d.bailId===b.id).length} document(s)${Math.abs(c.solde)>0.01?' · solde '+eur(c.solde):''}</span></div><div>${pill(STATUTS_BAIL[b.statut].l, STATUTS_BAIL[b.statut].c)}</div>
      <div class="lact">${b.statut==='termine'?`<button class="linkbtn" onclick="supprimerBailArchive('${b.id}')">supprimer…</button>`:''}</div></div>`; }).join(''):'<p class="muted pad">Aucun bail.</p>'}</div>`;
}
async function supprimerBailArchive(id){
  const b=byId('baux',id); const fin=(b.fin&&(b.fin.clotureLe||b.fin.date))||b.dateDebut; const ans=diffDays(fin, todayISO())/365.25;
  const msg = ans<R('conservBail') ? `<p class="neg">Ce bail s'est terminé il y a moins de ${R('conservBail')} ans : un litige reste possible (loyers, dépôt, dégradations). Il est conseillé de le garder.</p>` : `<p>Ce bail est terminé depuis plus de ${R('conservBail')} ans. Gardez néanmoins les pièces fiscales ${R('conservFiscal')} ans.</p>`;
  if(await confirmBox('Supprimer ce bail archivé ?', msg+'<p>Le bail, ses paiements et documents iront dans la corbeille (30 jours), puis seront définitivement effacés de cet appareil. Les copies de sauvegarde déjà faites les contiennent encore.</p>', 'Supprimer', true)){
    STATE.docs.filter(d=>d.bailId===id).forEach(d=>softDelete('docs', d.id, 'Document'));
    STATE.paiements.filter(p=>p.bailId===id).forEach(p=>softDelete('paiements', p.id, 'Paiement'));
    softDelete('baux', id, 'Bail '+nomsLocataires(b)); refresh();
  }
}

/* =====================================================================================
   LOYERS — vue mensuelle de tous les biens
   ===================================================================================== */
function scrLoyers(m){
  const mk=UI.p.mois||monthKey(todayISO());
  const baux=STATE.baux.filter(b=>b.statut!=='brouillon' && b.dateDebut && monthKey(b.dateDebut)<=mk && (!finEffective(b) || monthKey(finEffective(b))>=mk));
  const rows=baux.map(b=>{ const c=compteLocatif(b); const arr=r2(c.lignes.filter(x=>x.key<mk && x.due<=todayISO() && x.reste>0.005).reduce((s,x)=>s+x.reste,0)); const arrMois=c.lignes.filter(x=>x.key<mk && x.due<=todayISO() && x.reste>0.005).map(x=>monthLabel(x.key)); return {b, l:etatMois(b,mk), arr, arrMois}; }).filter(r=>r.l);
  const att=rows.reduce((s,r)=>s+r.l.montant,0), rec=rows.reduce((s,r)=>s+r.l.paye,0), arrTot=r2(rows.reduce((s,r)=>s+r.arr,0));
  m.innerHTML = head('Loyers', 'Suivi du mois : notez les paiements reçus, envoyez les quittances.', '', 'loyers') + `
    <div class="monthnav"><button class="btn btn-ghost" onclick="go('loyers',{mois:'${prevMonthKey(mk)}'})" aria-label="Mois précédent">‹</button><b>${monthLabelCap(mk)}</b><button class="btn btn-ghost" onclick="go('loyers',{mois:'${nextMonthKey(mk)}'})" aria-label="Mois suivant">›</button></div>
    <div class="kpis"><div class="kpi"><div class="k">Attendu</div><div class="v">${eur(att)}</div></div><div class="kpi"><div class="k">Reçu</div><div class="v">${eur(rec)}</div></div><div class="kpi ${att-rec>0.01&&mk<=monthKey(todayISO())?'bad':''}"><div class="k">Reste</div><div class="v">${eur(att-rec)}</div>${arrTot>0.01?`<div class="s neg">+ ${eur(arrTot)} d'arriérés des mois précédents</div>`:''}</div></div>
    ${rows.length?`<div class="card list">${rows.map(({b,l,arr,arrMois})=>`<div class="lrow"><div class="lmain" onclick="go('bien',{id:'${b.bienId}',tab:'loyers'})"><b>${esc(nomsLocataires(b))}</b><span>${esc(nomBien(bienDe(b)))} · exigible le ${fdateCourt(l.due)}</span></div>
      <div class="lamt">${eur(l.montant)}${l.paye>0&&l.etat!=='paye'?`<small>reçu ${eur(l.paye)}</small>`:''}${arr>0.01?`<small class="neg">+ ${eur(arr)} d'arriéré (${esc(arrMois.join(', '))})</small>`:''}</div><div>${etatPill(l.etat)}</div>
      <div class="lact">${l.etat==='paye'?`<button class="btn btn-sm btn-ghost" onclick="openDoc('quittance','${b.id}',{mois:'${mk}'})">Quittance</button>`:`<button class="btn btn-sm btn-teal" onclick="quickEncaisser('${b.id}','${mk}')">Encaissé</button><button class="btn btn-sm btn-ghost" onclick="openPaiement('${b.id}')">Autre montant</button>${b.aplTiersPayant&&num(b.aplMontant)>0?`<button class="btn btn-sm btn-ghost" onclick="openPaiement('${b.id}',null,{origine:'caf',montant:${num(b.aplMontant)}})">Aide CAF reçue</button>`:''}`}</div></div>`).join('')}</div>
      <div class="btnrow"><button class="btn btn-teal" onclick="openEnvoiMensuel('${mk}')">📧 Avis et quittances de ${monthLabel(mk)} par e-mail</button><button class="btn btn-ghost" onclick="openEnvoiMensuel('${nextMonthKey(mk)}')">📧 Avis de ${monthLabel(nextMonthKey(mk))} par e-mail</button></div>
      ${rows.some(r=>r.l.etat==='paye')?`<div class="btnrow"><button class="btn btn-ghost" onclick="quittancesDuMois('${mk}')">🧾 Préparer toutes les quittances de ${monthLabel(mk)}</button><button class="btn btn-ghost" onclick="avisDuMois('${nextMonthKey(mk)}')">📅 Avis d'échéance de ${monthLabel(nextMonthKey(mk))}</button></div>`:''}`
    : '<div class="card empty"><p>Aucun loyer attendu ce mois-ci.</p></div>'}`;
}
function quittancesDuMois(mk){
  let n=0; STATE.baux.forEach(b=>{ const l=etatMois(b,mk); if(l && l.etat==='paye' && !STATE.docs.some(d=>d.bailId===b.id && d.type==='quittance' && (d.data||{}).mois===mk)){ const x=ctxBail(b.id); const doc={id:uid('doc'), type:'quittance', bailId:b.id, bienId:b.bienId, ref:('QUI-'+Date.now().toString(36)+n).toUpperCase(), createdAt:todayISO(), data:{mois:mk, apl:b.aplTiersPayant?num(b.aplMontant):''}, envois:[]}; x._ref=doc.ref; doc.html=DOCS.quittance.gen(x, doc.data); upsert('docs', doc); n++; } });
  toast(n? plural(n,'quittance')+' préparée(s) : envoyez-les depuis Courriers › Documents de chaque bien.' : 'Toutes les quittances du mois existent déjà.', 4500);
  if(n) go('courriers',{vue:'aenvoyer'});
}
function avisDuMois(mk){
  let n=0; bauxEnCours().forEach(b=>{ if(!STATE.docs.some(d=>d.bailId===b.id && d.type==='avis_echeance' && (d.data||{}).mois===mk)){ const x=ctxBail(b.id); const doc={id:uid('doc'), type:'avis_echeance', bailId:b.id, bienId:b.bienId, ref:('AVI-'+Date.now().toString(36)+n).toUpperCase(), createdAt:todayISO(), data:{mois:mk}, envois:[]}; x._ref=doc.ref; doc.html=DOCS.avis_echeance.gen(x, doc.data); upsert('docs', doc); n++; } });
  toast(n? plural(n,'avis')+' préparé(s).' : 'Déjà préparés.'); if(n) go('courriers',{vue:'aenvoyer'});
}

/* =====================================================================================
   COURRIERS — bibliothèque complète, documents à envoyer, outils
   ===================================================================================== */
function scrCourriers(m){
  const vue=UI.p.vue||(STATE.baux.some(b=>b.statut!=='termine')?'modeles':'rapide');
  const baux=STATE.baux.filter(b=>b.statut!=='termine');
  const sel=UI.p.bail ? byId('baux',UI.p.bail) : baux[0];
  const aEnv=STATE.docs.filter(d=>!(d.envois||[]).length).sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
  m.innerHTML = head('Courriers', 'Tous les documents de la vie du bail, pré-remplis et conformes, prêts à imprimer ou à envoyer.') +
    `<div class="tabs"><button class="${vue==='rapide'?'on':''}" onclick="go('courriers',{vue:'rapide'})">⚡ Courrier rapide</button><button class="${vue==='modeles'?'on':''}" onclick="go('courriers',{vue:'modeles'})">Modèles</button><button class="${vue==='aenvoyer'?'on':''}" onclick="go('courriers',{vue:'aenvoyer'})">À envoyer ${aEnv.length?`<span class="badge">${aEnv.length}</span>`:''}</button><button class="${vue==='envoyes'?'on':''}" onclick="go('courriers',{vue:'envoyes'})">📨 Envoyés</button><button class="${vue==='tous'?'on':''}" onclick="go('courriers',{vue:'tous'})">Tous les documents</button><button class="${vue==='outils'?'on':''}" onclick="go('courriers',{vue:'outils'})">Outils de calcul</button></div><div id="cArea"></div>`;
  const a=m.querySelector('#cArea');
  if(vue==='aenvoyer'){ a.innerHTML = `<div class="btnrow"><button class="btn btn-teal" onclick="openEnvoiMensuel()">📧 Avis et quittances du mois par e-mail</button></div>`+(aEnv.length?`<div class="doclist">${aEnv.map(docRow).join('')}</div>`:'<div class="card empty"><div class="ic">📭</div><p>Tous vos documents ont été envoyés ou remis.</p></div>'); return; }
  if(vue==='tous'){ const all=[...STATE.docs].sort((x,y)=>y.createdAt.localeCompare(x.createdAt)); a.innerHTML = all.length?`<div class="doclist">${all.slice(0,200).map(docRow).join('')}</div>`:'<div class="card empty"><p>Aucun document.</p></div>'; return; }
  if(vue==='outils'){ return outilsHtml(a); }
  if(vue==='envoyes'){ return envoyesHtml(a, UI.p.bail); }
  if(vue==='rapide'){ a.innerHTML=rapideHtml(); return; }
  if(!sel){ a.innerHTML='<div class="card empty"><p>Aucun bail suivi pour l\'instant. Pour un document ponctuel, utilisez le <b>courrier rapide</b> : pas besoin d\'enregistrer de logement.</p><div class="btnrow center"><button class="btn btn-amber" onclick="openExpress()">⚡ Courrier rapide</button><button class="btn btn-ghost" onclick="go(\'biens\')">Mes biens</button></div></div>'; return; }
  a.innerHTML = `${baux.length>1?`<div class="field inline"><label>Pour</label><select onchange="go('courriers',{vue:'modeles',bail:this.value})">${baux.map(b=>`<option value="${b.id}" ${b.id===sel.id?'selected':''}>${esc(nomsLocataires(b))} — ${esc(nomBien(bienDe(b)))}</option>`).join('')}</select></div>`:''}
    ${docsLibraryHtml(sel)}<h2 class="sect">E-mails types</h2><div class="chips">${Object.keys(MAILS).map(k=>`<button class="chip" onclick="openMailType('${sel.id}','${k}')">${MAILS[k].l}</button>`).join('')}</div>`;
  a.querySelectorAll('details.docgroup').forEach(d=>d.open=true);
}
function outilsHtml(a){
  const dern=irlDernier();
  a.innerHTML = `<div class="grid2">
    <div class="card"><h3>📈 Calcul de révision IRL</h3>${formHtml([{n:'loyer', l:'Loyer actuel HC (€)', t:'number', col:2},{n:'trim', l:'Trimestre de référence du bail', t:'select', v:irlMemeTrimestreAnneeSuivante(dern.trimestre).replace(/^(\d+)/,y=>String(num(y)-2)), o:Object.keys(REG.params.irl.serie).sort().reverse().map(k=>[k, trimestreLabel(k)+' — '+REG.params.irl.serie[k]]), col:2}],'ir')}<div id="irRes" class="result"></div><p class="hint">Dernier indice publié : ${trimestreLabel(dern.trimestre)} = ${dern.valeur}. Prochaine publication : ${fdate(REG.params.irl.prochaine)}.</p></div>
    <div class="card"><h3>📆 Date de fin de préavis</h3>${formHtml([{n:'rec', l:'Date de réception du congé', t:'date', v:todayISO(), col:2},{n:'mois', l:'Préavis', t:'select', v:'3', o:[['1','1 mois (meublé, zone tendue, cas réduits)'],['3','3 mois (location vide)'],['6','6 mois (congé du bailleur, vide)']], col:2}],'pr')}<div id="prRes" class="result"></div></div>
    <div class="card"><h3>🧱 Vétusté (part à la charge du locataire)</h3>${formHtml([{n:'el', l:'Élément', t:'select', o:VETUSTE.map(v=>[v.k, v.l+' (durée de vie '+v.vie+' ans)'])},{n:'cout', l:'Coût de la réparation (€)', t:'number', col:2},{n:'age', l:'Âge de l\'élément (ans)', t:'number', col:2}],'ve')}<div id="veRes" class="result"></div><p class="hint">Grille indicative inspirée des accords collectifs. Seule une grille annexée au bail s'impose aux parties ; à défaut, elle sert d'argument de bonne foi.</p></div>
    <div class="card"><h3>📏 Prorata du premier ou dernier mois</h3>${formHtml([{n:'tot', l:'Loyer + charges (€)', t:'number', col:2},{n:'d', l:'Date d\'entrée ou de sortie', t:'date', v:todayISO(), col:2},{n:'s', l:'Cas', t:'select', o:[['in','Entrée : du jour au fin de mois'],['out','Sortie : du 1er au jour inclus']]}],'pt')}<div id="ptRes" class="result"></div></div>
  </div>`;
  const calc=()=>{
    const ir=formValues(a.querySelector('#ir_loyer').closest('.card')); const v0=irlValeur(ir.trim), t1=irlMemeTrimestreAnneeSuivante(ir.trim), v1=irlValeur(t1);
    a.querySelector('#irRes').innerHTML = num(ir.loyer)&&v0 ? (v1?`Nouveau loyer maximum : <b>${eur(r2(num(ir.loyer)*v1/v0))}</b> (${eur(ir.loyer)} × ${v1} / ${v0}, +${((v1/v0-1)*100).toFixed(2).replace('.',',')} %)`:`L'indice du ${trimestreLabel(t1)} n'est pas encore publié.`) : '';
    const pr=formValues(a.querySelector('#pr_rec').closest('.card')); a.querySelector('#prRes').innerHTML = pr.rec? `Fin du bail : <b>${fdate(addDays(addMonths(pr.rec, num(pr.mois)),-1))}</b>` : '';
    const ve=formValues(a.querySelector('#ve_el').closest('.card')); a.querySelector('#veRes').innerHTML = num(ve.cout)? `Part imputable au locataire : <b>${eur(partLocataireVetuste(ve.cout, ve.el, ve.age))}</b> sur ${eur(ve.cout)}` : '';
    const pt=formValues(a.querySelector('#pt_tot').closest('.card')); if(num(pt.tot)&&pt.d){ const mk=monthKey(pt.d), dim=daysInMonth(mk), j=pt.s==='in'? dim-num(pt.d.slice(8))+1 : num(pt.d.slice(8)); a.querySelector('#ptRes').innerHTML=`${j} jours sur ${dim} : <b>${eur(r2(num(pt.tot)*j/dim))}</b>`; }
  };
  a.addEventListener('input', calc); a.addEventListener('change', calc);
}

/* =====================================================================================
   BILAN ANNUEL ET IMPÔTS
   ===================================================================================== */
function scrBilan(m){
  const an=UI.p.annee||String(parseISO(todayISO()).getFullYear()-(todayISO().slice(5,7)<'07'?1:0));
  const bil=bilanAnnee(an); const sim=simulationRegimes(bil);
  const years=[]; for(let y=parseISO(todayISO()).getFullYear(); y>=parseISO(todayISO()).getFullYear()-6; y--) years.push(String(y));
  m.innerHTML = head('Bilan & impôts', 'Vos chiffres de l\'année, prêts pour la déclaration de revenus et votre comptable.', `<select onchange="go('bilan',{annee:this.value})" aria-label="Année">${years.map(y=>`<option ${y===an?'selected':''}>${y}</option>`).join('')}</select>`, 'fiscalite') + `
    <div class="kpis"><div class="kpi"><div class="k">Loyers encaissés (hors charges)</div><div class="v">${eur(bil.tot.loyers)}</div></div><div class="kpi"><div class="k">Charges encaissées</div><div class="v">${eur(bil.tot.charges)}</div></div><div class="kpi"><div class="k">Dépenses à votre charge</div><div class="v">${eur(bil.tot.deductible)}</div></div></div>
    <div class="card list tablewrap"><table class="tbl"><thead><tr><th>Bien</th><th class="num">Loyers HC</th><th class="num">Charges reçues</th><th class="num">Dépenses</th><th class="num">dont récup.</th><th class="num">Résultat</th></tr></thead><tbody>
      ${bil.biens.map(r=>`<tr><td>${esc(nomBien(r.bien))}<br><small>${r.meuble?'Meublé (BIC)':'Vide (revenus fonciers)'}</small></td><td class="num">${eur(r.loyers)}</td><td class="num">${eur(r.charges)}</td><td class="num">${eur(r.depenses)}</td><td class="num">${eur(r.recup)}</td><td class="num"><b>${eur(r.loyers+r.charges-r.depenses)}</b></td></tr>`).join('')}
      <tr class="tot"><td>Total</td><td class="num">${eur(bil.tot.loyers)}</td><td class="num">${eur(bil.tot.charges)}</td><td class="num">${eur(bil.tot.depenses)}</td><td class="num">${eur(bil.tot.recup)}</td><td class="num">${eur(bil.tot.loyers+bil.tot.charges-bil.tot.depenses)}</td></tr></tbody></table></div>
    <div class="grid2">
      ${sim.vide?`<div class="card"><h3>Location vide — revenus fonciers</h3>
        <p><b>Micro-foncier</b> (si loyers ≤ ${eur0(sim.vide.plafond)}) : abattement de ${sim.vide.abattement} %. ${sim.vide.micro!==null?`Revenu imposable : <b>${eur(sim.vide.micro)}</b>. Case 4BE de la déclaration 2042 : <b>${eur0(sim.vide.loyers)}</b>.`:'<span class="neg">Plafond dépassé : régime réel obligatoire.</span>'}</p>
        <p><b>Régime réel</b> (déclaration 2044) : loyers ${eur(sim.vide.loyers)} − charges déductibles ${eur(sim.vide.loyers-sim.vide.reel-sim.vide.forfait)} − frais de gestion forfaitaires ${eur(sim.vide.forfait)} = <b>${eur(sim.vide.reel)}</b>${sim.vide.reel<0?' (déficit foncier imputable sur le revenu global jusqu\'à '+eur0(R('deficitFoncierPlafond',an+'-12-31'))+', hors intérêts ; 21 400 € pour des travaux de rénovation énergétique faisant passer le logement des classes E, F ou G aux classes A à D, dépenses payées de 2023 à 2027)':''}.</p>
        <p class="hint">${!(sim.vide.loyers>0) || !(bil.tot.deductible>0) ? 'Saisissez vos loyers encaissés et vos dépenses de l\'année pour comparer les deux régimes : sans eux, la comparaison n\'a pas de sens.' : sim.vide.micro!==null&&sim.vide.reel<sim.vide.micro?'💡 Le réel semble plus avantageux cette année. Attention : l\'option est irrévocable 3 ans ; faites confirmer ce choix (centre des impôts, ADIL ou comptable).':'Le micro-foncier semble suffisant cette année.'} Les intérêts d'emprunt doivent être saisis dans les dépenses. Prélèvements sociaux : ${R('prelevementsSociaux',an+'-12-31')} %.</p>
        <details><summary>Où reporter les montants sur la 2044 ?</summary><ul class="small">${Object.entries(bil.biens.filter(b=>!b.meuble).reduce((o,b)=>{ for(const k in b.parLigne) o[k]=(o[k]||0)+b.parLigne[k]; return o; },{})).map(([k,v])=>`<li>Ligne ${esc(k)} : ${eur(v)}</li>`).join('')||'<li>Aucune dépense saisie.</li>'}<li>Ligne 211 (loyers bruts) : ${eur(sim.vide.loyers)}</li><li>Ligne 222 (frais de gestion forfaitaires) : ${eur(sim.vide.forfait)}</li></ul></details></div>`:''}
      ${sim.meuble?`<div class="card"><h3>Location meublée — BIC (LMNP)</h3>
        <p><b>Micro-BIC</b> (recettes ≤ ${eur0(sim.meuble.plafond)}) : abattement de ${sim.meuble.abattement} %. ${sim.meuble.micro!==null?`Revenu imposable : <b>${eur(sim.meuble.micro)}</b> — recettes à déclarer sur la 2042-C-PRO (case 5ND) : <b>${eur0(sim.meuble.loyers)}</b>, loyers et charges encaissés (en meublé, les recettes s'entendent charges comprises).`:'<span class="neg">Plafond dépassé : régime réel.</span>'}</p>
        <p><b>Régime réel</b> : recettes (charges comprises) − charges payées, récupérables ou non = ${eur(sim.meuble.reelAvantAmort)} <i>avant amortissements</i> (le bien et le mobilier s'amortissent : le résultat est souvent nul). Liasse 2031 : un expert-comptable ou un logiciel spécialisé est recommandé.</p>${R('lmnpReintegrationAmortissements')?'<p class="hint"><b>À la revente</b> : depuis le 15 février 2025 (loi de finances pour 2025, art. 84), les amortissements déduits sur le logement sont réintégrés dans la plus-value imposable (le mobilier n\'est pas concerné ; résidences services exclues). Un amortissement qui réduit l\'impôt aujourd\'hui peut augmenter l\'impôt de la vente : faites chiffrer la plus-value par votre notaire.</p>':''}
        ${sim.meuble.lmp?'<p class="neg">Recettes > '+eur0(R('seuilLMP',an+'-12-31'))+' : vérifiez si vous devenez loueur professionnel (LMP).</p>':''}
        <p class="hint">Obligations du loueur meublé : immatriculation (numéro SIRET via le guichet unique de l'INPI) dans les 15 jours du début de l'activité, CFE chaque année (exonération sous ${eur0(R('cfeExoneration',an+'-12-31'))} de recettes). Prélèvements sociaux : ${String(R('prelevementsSociauxMeuble',an+'-12-31')).replace('.',',')} %.</p></div>`:''}
    </div>
    ${chargesBilanHtml(an)}
    <div class="btnrow"><button class="btn btn-ghost" onclick="exportCSV('${an}')">📥 Exporter pour le comptable (tableur)</button><button class="btn btn-ghost" onclick="printBilan('${an}')">🖨️ Imprimer le bilan</button><button class="btn btn-ghost" onclick="printEtatLocatif()">🏦 État locatif (banque, notaire, acheteur)</button></div>
    <p class="hint">Estimation fournie à titre d'aide : les revenus sont comptés à l'encaissement, charges et dépenses à la date de paiement. Les règles fiscales évoluent chaque année (loi de finances) : vérifiez sur impots.gouv.fr ou auprès d'un professionnel avant de déclarer.</p>`;
}
function exportCSV(an){
  const rows=[['Type','Date','Bien','Locataire','Libellé','Catégorie','Montant','Récupérable']];
  STATE.paiements.filter(p=>p.date.slice(0,4)===an).forEach(p=>{ const b=byId('baux',p.bailId)||{}; rows.push(['Encaissement',p.date,nomBien(bienDe(b)),nomsLocataires(b),p.note||'Loyer',p.origine||'',String(p.montant).replace('.',','),'']); });
  STATE.depenses.filter(d=>d.date.slice(0,4)===an).forEach(d=>rows.push(['Dépense',d.date,nomBien(byId('biens',d.bienId)||{}),'',d.libelle||'',(CAT_DEPENSES[d.categorie]||{}).l||d.categorie,String(d.montant).replace('.',','),String(partRecuperable(d)).replace('.',',')]));
  const csv='﻿'+rows.map(r=>r.map(c=>'"'+String(c===undefined?'':c).replace(/"/g,'""')+'"').join(';')).join('\r\n');
  downloadBlob(new Blob([csv],{type:'text/csv;charset=utf-8'}), 'clef-en-main-bilan-'+an+'.csv');
}
function printBilan(an){
  const bil=bilanAnnee(an); const bl=STATE.bailleurs[0]||{};
  printHtml(`<div class="docsheet">${papier({bl},{nature:'Bilan annuel '+an})}<h1>Bilan locatif ${an}</h1><table><tr><th>Bien</th><th class="num">Loyers HC</th><th class="num">Charges</th><th class="num">Dépenses</th><th class="num">Récupérable</th></tr>${bil.biens.map(r=>`<tr><td>${esc(nomBien(r.bien))}</td><td class="num">${eur(r.loyers)}</td><td class="num">${eur(r.charges)}</td><td class="num">${eur(r.depenses)}</td><td class="num">${eur(r.recup)}</td></tr>`).join('')}<tr class="tot"><td>Total</td><td class="num">${eur(bil.tot.loyers)}</td><td class="num">${eur(bil.tot.charges)}</td><td class="num">${eur(bil.tot.depenses)}</td><td class="num">${eur(bil.tot.recup)}</td></tr></table>
    ${bil.biens.map(r=>r.deps.length?`<h2>${esc(nomBien(r.bien))} — détail des dépenses</h2><table>${r.deps.map(d=>`<tr><td>${fdateCourt(d.date)}</td><td>${esc((CAT_DEPENSES[d.categorie]||{}).l)} ${esc(d.libelle||'')}</td><td class="num">${eur(d.montant)}</td></tr>`).join('')}</table>`:'').join('')}</div>`);
}

/* =====================================================================================
   RÉGLAGES
   ===================================================================================== */
function scrReglages(m){
  const regJ=REG.journal.slice(0,8);
  m.innerHTML = head('Réglages') + `
    <div class="card"><h3>👤 Propriétaire(s)</h3><p class="hint">Les coordonnées qui figurent sur vos documents. Ajoutez une SCI ou une indivision si un de vos biens leur appartient.</p>
      <div class="list">${STATE.bailleurs.map(b=>`<div class="lrow"><div class="lmain" onclick="openBailleurForm('${b.id}')"><b>${esc(nomBailleur(b))}</b><span>${esc({physique:'Personne physique',indivision:'Indivision',sci:'SCI familiale',morale:'Société'}[b.type]||'')} · ${esc(adresseBailleur(b))}</span></div></div>`).join('')}</div>
      <button class="btn btn-ghost btn-sm" onclick="openBailleurForm()">+ Ajouter un propriétaire</button></div>
    <div class="card"><h3>💾 Copie de sécurité et changement d'appareil</h3><p>${savedLabel()}</p><p class="hint">Toutes vos données sont enregistrées automatiquement <b>sur cet appareil</b>. Pour les retrouver sur votre téléphone, tablette ou ordinateur, ou les protéger d'une perte, faites une copie et ouvrez-la sur l'autre appareil : les informations sont fusionnées.</p>
      <div class="btnrow"><button class="btn btn-teal" onclick="openSauvegarde()">Faire une copie de sécurité</button><button class="btn btn-ghost" onclick="openSauvegarde('import')">Restaurer une copie</button><button class="btn btn-ghost" onclick="rappelCalendrier()">📅 Rappel mensuel dans mon agenda</button></div></div>
    <div class="card"><h3>📦 Stockage sur cet appareil</h3><div id="stockInfo"><p class="small muted">…</p></div>${bandeauInstallation()}</div>
    <div class="card"><h3>⚖️ Règles légales et veille</h3><p>Référentiel du <b>${fdate(REG.version)}</b> · dernier IRL : ${trimestreLabel(irlDernier().trimestre)} (${irlDernier().valeur}).${STATE.settings.regCheck?' Vérifié en ligne le '+fdateCourt(STATE.settings.regCheck.slice(0,10))+'.':''}</p>
      <p class="hint">Chaque mois, une veille met à jour les indices et les règles. À l'ouverture, l'appli récupère les nouveautés et les applique d'elle-même aux baux concernés (vide, meublé, étudiant, mobilité) ; vous êtes prévenu sur l'accueil.</p>
      <div class="btnrow"><button class="btn btn-ghost" onclick="majRegles()">Rechercher les mises à jour</button><button class="btn btn-ghost" onclick="voirRegles()">Voir toutes les règles appliquées</button></div>
      <h4>Dernières évolutions</h4><ul class="journal">${regJ.map(j=>`<li><b>${fdateCourt(j.date)}</b> — ${esc(j.titre)} <small>(${j.types.map(t=>t==='tous'?'tous les baux':TYPES_BAIL[t]?.court).join(', ')})</small></li>`).join('')}</ul></div>
    <div class="card"><h3>📲 Installer l'application</h3><div class="btnrow"><button class="btn btn-teal btn-sm" onclick="openGuide('mobile')">Pas à pas iPhone et Android</button></div><ul class="small"><li><b>iPhone / iPad</b> (Safari) : bouton Partager › « Sur l'écran d'accueil ».</li><li><b>Android</b> (Chrome) : menu ⋮ › « Installer l'application » ou « Ajouter à l'écran d'accueil ».</li><li><b>Ordinateur</b> (Chrome, Edge) : icône d'installation dans la barre d'adresse.</li></ul><p class="hint">Une fois installée, elle fonctionne sans connexion.</p>${window._installPrompt?'<button class="btn btn-teal btn-sm" onclick="window._installPrompt.prompt()">Installer maintenant</button>':''}</div>
    <div class="card"><h3>🗑️ Corbeille</h3>${STATE.corbeille.length?`<p class="hint">Les éléments supprimés restent 30 jours, puis sont effacés définitivement de cet appareil.</p><div class="list">${STATE.corbeille.map((e,i)=>`<div class="lrow"><div class="lmain"><b>${esc(e.label||e.coll)}</b><span>supprimé le ${fdateCourt(jourLocal(e.deletedAt))}</span></div><div class="lact"><button class="btn btn-sm btn-ghost" onclick="if(restoreFromCorbeille(${i})!==false){toast('Restauré.');refresh();}">Restaurer</button></div></div>`).join('')}</div><button class="btn btn-ghost btn-sm danger" onclick="viderCorbeille()">Vider la corbeille</button>`:'<p class="muted">La corbeille est vide.</p>'}</div>
    <div class="card"><h3>🔒 Données personnelles</h3><p class="small">Vous traitez des données personnelles de vos locataires (RGPD) : ne collectez que le nécessaire, ne demandez aucune pièce interdite, conservez les données le temps du bail puis le temps des prescriptions (${R('conservBail')} ans ; ${R('conservFiscal')} ans pour les pièces comptables), et informez vos locataires (mention prévue sur la lettre d'accueil). Cette application ne transmet aucune donnée : tout reste sur vos appareils et dans vos copies. Protégez vos copies par un mot de passe si vous les rangez dans un service en ligne.</p></div>
    <div class="card"><h3>ℹ️ À propos et limites</h3><p class="small">Clef en Main ${APP_VERSION}. Outil d'aide à la gestion locative pour les propriétaires qui louent sans agence des logements à usage de résidence principale (loi du 6 juillet 1989), en France métropolitaine. Ne couvre pas : locations saisonnières ou touristiques, baux commerciaux ou professionnels, logements conventionnés (APL/ANAH) dont les plafonds de loyer ne sont pas contrôlés, Alsace-Moselle et Outre-mer pour certaines règles particulières. Les documents suivent les textes en vigueur au ${fdate(REG.version)} mais ne remplacent pas le conseil d'un professionnel du droit : en cas de doute ou de litige, consultez gratuitement l'ADIL de votre département (0 805 160 075, www.anil.org).</p>
      <p><button class="linkbtn" onclick="openGuide('mentions')">Mentions légales et conditions d'utilisation</button></p>
      <button class="btn btn-ghost btn-sm danger" onclick="toutEffacer()">Effacer toutes les données de cet appareil…</button></div>`;
}
async function viderCorbeille(){ if(await confirmBox('Vider la corbeille ?','Les éléments seront effacés définitivement de cet appareil (pas de vos copies de sauvegarde).','Vider',true)){ await purgeCorbeille(true); refresh(); } }
async function toutEffacer(){
  if(!(await confirmBox('Tout effacer ?','<p>Toutes vos données (biens, baux, documents, photos) seront effacées de cet appareil. <b>Faites d\'abord une copie de sauvegarde</b> si vous voulez les garder.</p>','Continuer',true))) return;
  const w=await promptBox('Confirmation','Tapez EFFACER pour confirmer',''); if(w!=='EFFACER') return;
  STATE=emptyState(); await saveNow(); if(DB){ const tx=DB.transaction('photos','readwrite'); tx.objectStore('photos').clear(); }
  toast('Données effacées.'); go('accueil');
}
async function majRegles(){ toast('Recherche des mises à jour…'); const r=await regCheckOnline(true); if(r.ok) toast(r.nouveau?'Règles mises à jour au '+fdateCourt(r.version)+'.':'Vous avez déjà les règles les plus récentes ('+fdateCourt(r.version)+').', 4000); else if(r.offline) toast('Ouvrez l\'appli depuis son adresse Internet pour recevoir les mises à jour.'); else toast('Pas de connexion : réessayez plus tard.'); refresh(); }
function voirRegles(){
  const byCat={}; for(const k in REG.params){ const p=REG.params[k]; (byCat[p.cat]=byCat[p.cat]||[]).push([k,p]); }
  openModal({title:'Règles appliquées', wide:true, body:Object.keys(REG.categories).map(c=>`<h3 class="fsect">${esc(REG.categories[c])}</h3><table class="tbl small">${(byCat[c]||[]).map(([k,p])=>{ const v=p.kind==='serie'?irlDernier().valeur+' ('+trimestreLabel(irlDernier().trimestre)+')':R(k); const vs=Array.isArray(v)?v.map(x=>x.nom).join(', '):(v===true?'oui':v); return `<tr><td>${esc(p.label)}${p.note?`<br><small class="muted">${esc(p.note)}</small>`:''}</td><td class="num nowrap">${esc(vs)} ${p.unit&&!['texte','règle','liste','date','classe'].includes(p.unit)?esc(p.unit):''}${p.src?` <a href="${esc(p.src)}" target="_blank" rel="noopener">source</a>`:''}</td></tr>`; }).join('')}</table>`).join('')+'<p class="hint">Types concernés par chaque règle et dates d\'effet : voir regles.js.</p>', actions:[{label:'Fermer'}]});
}

/* ---- Fenêtre de sauvegarde / synchronisation ---- */
function openSauvegarde(mode){
  const m=openModal({title:'💾 Copie de sécurité', wide:true, body:`
    <div class="grid2">
      <div class="card flat"><h3>1. Faire une copie de sécurité</h3><p class="small">Crée un fichier unique avec <b>tout</b> (biens, baux, paiements, documents, photos). Sur téléphone, choisissez « Enregistrer dans Fichiers », Google Drive ou iCloud Drive ; sur ordinateur, il est téléchargé.</p>
        ${formHtml([{n:'chiffrer', l:'Protéger la copie par un mot de passe (conseillé si vous la rangez en ligne)', t:'check', v:false},{n:'pass', l:'Mot de passe (à ne pas perdre : il n\'est stocké nulle part)', t:'text'}],'sv')}
        <button class="btn btn-teal" id="svGo">Faire la copie</button></div>
      <div class="card flat"><h3>2. Restaurer une copie</h3><p class="small">Sur l'autre appareil : ouvrez Clef en Main, puis choisissez la copie. Les données sont <b>fusionnées</b> fiche par fiche (la version modifiée le plus récemment l'emporte ; rien n'est perdu). Accepte aussi les sauvegardes de l'ancienne version (.json).</p>
        <label class="btn btn-ghost">Choisir le fichier…<input type="file" accept=".clef,.json,application/json" hidden id="svFile"></label>
        <label class="check small"><input type="checkbox" id="svReplace"> Remplacer entièrement les données de cet appareil (au lieu de fusionner)</label></div>
    </div>
    <div class="infobox"><b>Pour utiliser l'appli sur plusieurs appareils :</b> faites la copie sur l'appareil où vous venez de travailler, ouvrez-la sur l'autre. Prenez l'habitude d'une copie par mois (l'accueil vous le rappelle) : c'est aussi votre protection en cas de perte ou de panne.</div>`});
  const p=m.el.querySelector('#sv_pass').closest('.field'); const ch=m.el.querySelector('#sv_chiffrer'); p.style.display='none'; ch.onchange=()=>p.style.display=ch.checked?'':'none';
  m.el.querySelector('#svGo').onclick=async()=>{ const v=formValues(m.el); if(v.chiffrer && (v.pass||'').length<6){ toast('Mot de passe : 6 caractères minimum.'); return; } try{ const ok=await exportBackup(v.chiffrer?v.pass:null); if(ok){ toast('Copie faite. Rangez-la en lieu sûr.'); m.close(); refresh(); } }catch(e){ console.error(e); toast('La copie a échoué.'); } };
  m.el.querySelector('#svFile').onchange=async(e)=>{
    const f=e.target.files[0]; if(!f) return;
    try{ const p=await readBackupFile(f); const rep=m.el.querySelector('#svReplace').checked;
      if(rep){
        /* copie plus ancienne que les données actuelles ? on le dit avant d'écraser (paiements saisis entre-temps) */
        const ps=(p.state&&p.state.paiements)||[], local=STATE.paiements||[];
        const derLocal=local.map(x=>x.date).sort().pop()||'', derFich=ps.map(x=>x.date).sort().pop()||'';
        const plusVieux = (p.exportedAt && STATE.settings.lastBackup && jourLocal(p.exportedAt) < STATE.settings.lastBackup) || derFich < derLocal || ps.length < local.length;
        const avert = plusVieux ? `<div class="infobox warn"><b>Cette copie semble plus ancienne que vos données actuelles.</b><br>Copie du ${p.exportedAt?fdate(jourLocal(p.exportedAt)):'(date inconnue)'} : ${ps.length} paiement(s), dernier le ${derFich?fdate(derFich):'—'}.<br>Cet appareil : ${local.length} paiement(s), dernier le ${derLocal?fdate(derLocal):'—'}.<br>Ce qui a été saisi depuis sera perdu. Préférez la fusion (décochez « Remplacer »).</div>` : '';
        if(!(await confirmBox('Remplacer toutes les données ?', avert+'Les données actuelles de cet appareil seront remplacées par celles du fichier.','Remplacer',true))) return;
      }
      const st= rep ? await replaceWithPayload(p) : await mergePayload(p);
      m.close(); toast(rep?'Données remplacées.':`Fusion terminée : ${st.ajouts} ajout(s), ${st.majs} mise(s) à jour.`, 4500);
      if(biensActifs().length>MAX_BIENS) toast('Attention : plus de 6 biens actifs après fusion. Archivez ceux que vous ne louez plus.', 6000);
      cycleDeVie(); go('accueil');
    }catch(err){ toast(err.message||'Import impossible.', 4500); }
  };
  if(mode==='import') setTimeout(()=>m.el.querySelector('#svFile').click(), 200);
}

/* ---- Charges dans le bilan : provisions encaissées, charges récupérables payées, régularisations ---- */
function chargesBilanHtml(an){
  const rows=[]; let T={prov:0, recup:0, regul:0, vac:0};
  STATE.biens.forEach(bien=>{
    const bil=bilanAnnee(an, bien.id).biens[0]; if(!bil) return;
    const regs=STATE.baux.filter(b=>b.bienId===bien.id).flatMap(b=>(b.extras||[]).filter(e=>/gularisation des charges/.test(e.libelle||'') && (e.date||'').slice(0,4)===an)).reduce((s,e)=>s+num(e.montant),0);
    // jours sans locataire dans l'année : les charges de cette période restent à la charge du propriétaire
    const d0=an+'-01-01', d1=an+'-12-31'; const jours=diffDays(d0,d1)+1;
    const occ=Math.min(jours, STATE.baux.filter(b=>b.bienId===bien.id && b.statut!=='brouillon').reduce((s,b)=>s+occupationPeriode(b,d0,d1).jours,0));
    const vac=r2(bil.recup*(jours-occ)/jours);
    if(!bil.charges && !bil.recup && !regs) return;
    rows.push({bien, prov:bil.charges, recup:bil.recup, regul:r2(regs), vac, vacJ:jours-occ});
    T.prov+=bil.charges; T.recup+=bil.recup; T.regul+=regs; T.vac+=vac;
  });
  if(!rows.length) return '';
  return `<div class="card"><h3>Charges locatives ${an}</h3><div class="tablewrap"><table class="tbl small"><thead><tr><th>Bien</th><th class="num">Provisions / forfaits encaissés</th><th class="num">Charges récupérables payées</th><th class="num">Régularisations facturées</th><th class="num">dont période vacante</th></tr></thead><tbody>
    ${rows.map(r=>`<tr><td>${esc(nomBien(r.bien))}</td><td class="num">${eur(r.prov)}</td><td class="num">${eur(r.recup)}</td><td class="num">${eur(r.regul)}</td><td class="num">${r.vacJ?eur(r.vac)+' ('+r.vacJ+' j)':'—'}</td></tr>`).join('')}
    <tr class="tot"><td>Total</td><td class="num">${eur(T.prov)}</td><td class="num">${eur(T.recup)}</td><td class="num">${eur(T.regul)}</td><td class="num">${eur(T.vac)}</td></tr></tbody></table></div>
    ${rows.some(r=>bilanAnnee(an, r.bien.id).biens[0].meuble)?'<p class="small"><b>Location meublée</b> : les provisions, forfaits et régularisations de charges font partie des recettes à déclarer (ils sont inclus dans le montant du cadre « Location meublée »), et au régime réel toutes les charges payées se déduisent. Le paragraphe suivant ne concerne que la location vide.</p>':''}
    <p class="small"><b>Location vide</b> — traitement fiscal : les charges récupérables que vous payez pour le compte du locataire ne sont pas déductibles, et les sommes qu'il vous rembourse (provisions, régularisations) ne sont pas imposables — elles sont exclues des « loyers » ci-dessus. Restent déductibles au régime réel : les charges non récupérables, les charges récupérables d'une période sans locataire, et celles que vous n'avez pas pu récupérer au départ d'un locataire (ligne 225 de la 2044). En copropriété, déclarez les provisions versées au syndic (ligne 229) puis, l'année suivante, retranchez la part non déductible (ligne 230).</p></div>`;
}
/* ---- État locatif (un par propriétaire) et dossier pour le notaire (un logement) ---- */
function derniereRevision(b){ const h=(b.historiqueLoyer||[]).filter(x=>/Révision/i.test(x.motif||'')).sort((a,c)=>a.du.localeCompare(c.du)).pop(); return h ? {du:h.du, indice:h.irlTrim?trimestreLabel(h.irlTrim):''} : null; }
function situationFinBail(b){ const cge=congeBailleurEnCours(b);
  if(b.statut==='preavis' && b.fin && b.fin.date) return (b.fin.motif||'Préavis')+' — fin le '+fdate(b.fin.date);
  if(cge) return 'Congé du bailleur préparé le '+fdate(cge.creeLe)+' (réception non notée), échéance '+fdate(cge.echeance);
  return ''; }
function proceduresBail(b){ const T={mise_en_demeure:'Mise en demeure de payer', mandat_commissaire:'Saisine du commissaire de justice', signalement_caf:'Signalement d\'impayé à la CAF/MSA', conge_bailleur:'Congé du bailleur', troubles_voisinage:'Mise en demeure (troubles)', manquement:'Mise en demeure (manquement au bail)', echeancier:'Plan d\'apurement'};
  return STATE.docs.filter(d=>d.bailId===b.id && T[d.type]).sort((a,c)=>(a.createdAt||'').localeCompare(c.createdAt||'')).map(d=>T[d.type]+' du '+fdate(d.createdAt)+(d.recuLe?' (reçu le '+fdate(d.recuLe)+')':'')); }
function printEtatLocatif(bailleurId){
  const t=todayISO(); const bls=STATE.bailleurs.filter(bl=>!bailleurId || bl.id===bailleurId);
  const feuilles=bls.map(bl=>{ const biens=STATE.biens.filter(b=>b.statut!=='archive' && b.bailleurId===bl.id); if(!biens.length) return '';
    const tot={loyer:0, charges:0, depot:0};
    const rows=biens.map(bien=>{ const b=bailCourant(bien.id); const l=b?loyerA(b,t):null; const c=b&&b.statut!=='brouillon'?compteLocatif(b):null; const rv=b?derniereRevision(b):null; const fin=b?situationFinBail(b):'';
      if(l){ tot.loyer+=l.loyerHC; tot.charges+=l.charges; tot.depot+=num(b.depot); }
      return `<tr><td>${esc(adresseBien(bien))}<br><small>${esc(bien.type||'')} ${esc(bien.surface||'')} m² · DPE ${esc(dpeClasse(bien)||'—')}${bien.usufruit?' · usufruit':''}${bien.dateAcquisition?' · acquis le '+fdateCourt(bien.dateAcquisition):''}</small></td>
        <td>${b?esc(TYPES_BAIL[b.type].court)+' depuis le '+fdateCourt(b.dateDebut)+(reconductible(b)?'<br><small>échéance '+fdateCourt(echeanceBail(b))+'</small>':'')+(fin?'<br><small><b>'+esc(fin)+'</b></small>':''):'Libre'}</td>
        <td class="num">${l?eur(l.loyerHC):'—'}${b&&num(b.complementLoyer)>0?'<br><small>dont complément '+eur(b.complementLoyer)+'</small>':''}${rv?'<br><small>révisé le '+fdateCourt(rv.du)+(rv.indice?' ('+esc(rv.indice)+')':'')+'</small>':b?'<br><small>jamais révisé</small>':''}</td>
        <td class="num">${l?eur(l.charges):'—'}</td><td class="num">${b?eur(b.depot):'—'}</td>
        <td><small>${b?esc(garantiesTxt(b)):'—'}${b&&b.aplTiersPayant?'<br>aide au logement versée au bailleur : '+eur(b.aplMontant):''}</small></td>
        <td class="num">${c?(c.soldeLocataire>0.01?eur(c.soldeLocataire):'à jour')+(c.cafAttendue>0.01?'<br><small>+ '+eur(c.cafAttendue)+' attendus de la CAF/MSA</small>':''):'—'}${b&&proceduresBail(b).filter(p=>!/^Congé/.test(p)).length?'<br><small>procédure : voir dossier</small>':''}</td></tr>`; }).join('');
    return `<div class="docsheet">${papier({bl},{nature:'Arrêté au '+fdate(t)})}<h1>État locatif</h1>
      <p class="small">${esc(nomBailleur(bl))} — ${esc(qualiteBailleur(bl))}</p>
      <table><tr><th>Logement</th><th>Bail</th><th class="num">Loyer HC</th><th class="num">Charges</th><th class="num">Dépôt</th><th>Garanties</th><th class="num">Dû par le locataire</th></tr>${rows}
      <tr><th colspan="2">Total des logements loués</th><th class="num">${eur(tot.loyer)}</th><th class="num">${eur(tot.charges)}</th><th class="num">${eur(tot.depot)}</th><th colspan="2"></th></tr></table>
      <p class="small">Loyers et charges mensuels en vigueur au ${fdate(t)}. Document établi par le propriétaire à partir de ses registres de gestion, pour information (banque, notaire, acquéreur). Les noms et coordonnées des locataires n'y figurent pas.</p>
      <div class="sigrow"><div class="sigbox">Fait le ${fdate(t)}<div class="line">Signature</div></div><div class="sigbox"></div></div></div>`; }).filter(Boolean);
  if(!feuilles.length) return toast('Aucun logement à présenter.');
  printHtml(feuilles.join(''));
}
function printDossierNotaire(bienId){
  const bien=byId('biens', bienId); if(!bien) return; const bl=byId('bailleurs', bien.bailleurId)||{}; const t=todayISO();
  const b=bailCourant(bienId); const x=b?ctxBail(b.id):null; const dg=bien.diagnostics||{};
  const ligne=(k,v)=>v?`<tr><th>${k}</th><td>${v}</td></tr>`:'';
  const diags=(REG.diagnostics||[]).map(d=>{ const dt=dg[d.k]; const fin=dt&&d.ans?addMonths(dt, Math.round(d.ans*12)):null; return `<tr><td>${esc(d.l)}</td><td>${dt?fdateCourt(dt):'—'}</td><td>${dt?(d.ans?(fin<t?'<b>expiré</b>':'jusqu\'au '+fdateCourt(fin)):'illimité'):'à fournir s\'il est requis'}</td></tr>`; }).join('');
  let bailHtml='<p>Logement libre de toute location à ce jour.</p>';
  if(b && x){ const l=loyerA(b,t); const c=b.statut!=='brouillon'?compteLocatif(b):null; const rv=derniereRevision(b); const cg=dateLimiteCongeBailleur(b); const imp=c?moisImpayes(b):[]; const proc=proceduresBail(b); const cj=conjointLocataire(b); const fin=situationFinBail(b);
    bailHtml=`<table class="kv">
      ${ligne('Type de bail', esc(TYPES_BAIL[b.type].l)+(b.statut==='brouillon'?' (en préparation, non signé)':''))}
      ${ligne('Locataire(s)', esc(x.locs.map(nomPersonne).join(', ')||'—')+(cj?'<br>'+(cj.lien==='pacs'?'Partenaire de PACS':'Conjoint(e)')+' cotitulaire connu(e) : '+esc(cj.nom):''))}
      ${ligne('Prise d\'effet', fdate(b.dateDebut)+(b.dateSignature?' (signé le '+fdate(b.dateSignature)+')':''))}
      ${reconductible(b)?ligne('Échéance en cours', fdate(echeanceBail(b))+(cg&&b.statut==='actif'&&!congeBailleurEnCours(b)?' — congé possible s\'il est reçu au plus tard le '+fdate(cg.limite)+' (échéance du '+fdate(cg.echeance)+')':'')):ligne('Fin du bail', fdate(echeanceBail(b)))}
      ${ligne('Congé, préavis', esc(fin))}
      ${ligne('Loyer actuel', eur(l.loyerHC)+' hors charges + '+eur(l.charges)+' de charges'+(num(b.complementLoyer)>0?' (dont complément de loyer '+eur(b.complementLoyer)+')':''))}
      ${ligne('Révision', b.revision===false?'Pas de clause de révision':((b.irl||{}).trimestre?'IRL, trimestre de référence '+esc(trimestreLabel(b.irl.trimestre)):'IRL')+(rv?' — dernière révision le '+fdate(rv.du)+(rv.indice?' ('+esc(rv.indice)+')':''):' — jamais révisé'))}
      ${ligne('Dépôt de garantie', eur(b.depot)+' (à transférer à l\'acquéreur avec le bail en cas de vente du logement occupé)')}
      ${ligne('Garanties', esc(garantiesTxt(b)))}
      ${ligne('Aide au logement', b.aplTiersPayant?'Versée directement au bailleur (tiers payant) : '+eur(b.aplMontant)+' par mois':'')}
      ${c?ligne('Compte du locataire', (c.soldeLocataire>0.01?'<b>'+eur(c.soldeLocataire)+' dus</b>'+(imp.length?' ('+(imp.length>4?imp.length+' mois, de '+monthLabel(imp[0].key)+' à '+monthLabel(imp[imp.length-1].key):imp.map(m=>monthLabel(m.key)).join(', '))+')':''):'à jour')+(c.cafAttendue>0.01?' ; '+eur(c.cafAttendue)+' attendus de la CAF/MSA':'')):''}
      ${ligne('Courriers et procédures', proc.map(esc).join('<br>'))}
      ${ligne('Zone et encadrement', (bien.zoneTendue?'Zone tendue':bien.zoneTendue===false?'Hors zone tendue':'Zone tendue à vérifier')+((bien.encadrement||{}).actif?' ; encadrement des loyers (référence majorée '+esc(bien.encadrement.loyerRefMaj||'?')+' €/m²)':''))}
    </table>`; }
  printHtml(`<div class="docsheet">${papier({bl, bien},{nature:'Dossier arrêté au '+fdate(t), cartouche:false})}<h1>Dossier locatif pour le notaire</h1>
    <h2>Propriétaire</h2><table class="kv">
      ${ligne('Bailleur', esc(nomBailleur(bl))+' — '+esc(qualiteBailleur(bl))+(estSociete(bl)&&bl.representant?', représentée par '+esc(bl.representant):''))}
      ${ligne('Indivisaires', esc(indivisairesListe(bl).join(', ')))}
      ${ligne('Adresse', esc(adresseBailleur(bl)))}
      ${ligne('Propriété', (bien.dateAcquisition?esc({achat:'Achat',donation:'Donation',succession:'Succession',construction:'Construction'}[bien.origine]||'Acquisition')+' le '+fdate(bien.dateAcquisition):'Date d\'acquisition non renseignée')+(bien.bienCommun?' ; bien commun'+(bien.conjointBailleur?' avec '+esc(bien.conjointBailleur):''):'')+(bien.usufruit?' ; le bailleur est usufruitier, nu-propriétaire : '+esc(bien.nuProprietaire||'à préciser'):''))}
    </table>
    <h2>Logement</h2><table class="kv">
      ${ligne('Adresse', esc(adresseBien(bien))+(bien.etage?', étage '+esc(bien.etage):'')+(bien.porte?', porte / lot '+esc(bien.porte):''))}
      ${ligne('Description', esc([bien.type, bien.surface?bien.surface+' m²':'', bien.pieces?bien.pieces+' pièce(s)':'', bien.anneeConstruction?'construit en '+bien.anneeConstruction:''].filter(Boolean).join(', ')))}
      ${ligne('Immeuble', bien.regime==='copro'?'Copropriété':'Mono-propriété')}
      ${ligne('Annexes', esc(bien.annexes||''))}
      ${ligne('DPE', dpeClasse(bien)?'Classe '+dpeClasse(bien)+(dg.dpe?' (établi le '+fdate(dg.dpe)+')':''):'À renseigner')}
    </table>
    <h3>Diagnostics enregistrés</h3><table><tr><th>Diagnostic</th><th>Date</th><th>Validité</th></tr>${diags}</table>
    <h2>Location</h2>${bailHtml}
    <h2>Pièces à remettre au notaire</h2><ul class="checks"><li>Bail signé et ses avenants${b&&(b.garants||[]).some(g=>g.type==='personne')?', acte(s) de cautionnement':''}</li><li>États des lieux d'entrée (et inventaire du mobilier en meublé)</li><li>Dernières quittances ou relevé du compte locatif, dernière régularisation des charges</li><li>Lettres de révision du loyer${b&&congeBailleurEnCours(b)||b&&b.congeBailleur?', congé délivré et preuve de sa réception':''}</li><li>Dossier de diagnostic technique, attestation d'assurance du locataire</li></ul>
    <p class="small">${b&&b.type==='vide'?'Vente du logement occupé : le bail se poursuit avec l\'acquéreur, sans droit de préemption du locataire (sauf première vente après division d\'un immeuble, article 10 de la loi du 31 décembre 1975). ':''}Document établi par le propriétaire à partir de ses registres de gestion, à vérifier sur pièces.</p>
    <div class="sigrow"><div class="sigbox">Fait le ${fdate(t)}<div class="line">Signature</div></div><div class="sigbox"></div></div></div>`);
}

function avertQuittances(qt){ return '<p class="neg">Ce paiement a servi à établir '+(qt.length>1?qt.length+' quittances':'une quittance')+' ('+qt.map(d=>monthLabel(d.data.mois)).join(', ')+'). Une quittance remise vaut preuve du paiement pour le locataire : si elle a déjà été envoyée, elle reste valable même si vous corrigez le paiement ici.</p>'; }
/* Suivi de la procédure confiée au commissaire de justice (audit H4) : commandement, dénonciation, assignation, audience */
function openProcedure(bailId){
  const b=byId('baux',bailId); if(!b) return; const p=b.procedure||{}; const ep=etatProcedure(b); const caution=(b.garants||[]).some(g=>g.type==='personne'); const morale=bailleurDe(b).type==='morale';
  const risques=risquesProcedure(ep);
  const resume = ep&&ep.commandementLe ? `<div class="infobox">Commandement du ${fdate(ep.commandementLe)} : délai de ${ep.delaiTxt}, jusqu'au <b>${fdate(ep.fin)}</b> inclus (reporté au premier jour ouvrable s'il finit un samedi, un dimanche ou un jour férié).${caution?` Dénonciation à la caution au plus tard le <b>${fdate(ep.denonceLimite)}</b>${p.denonceLe?' (faite le '+fdate(p.denonceLe)+(ep.denonceTardive?', hors délai : la caution n\'est pas tenue des pénalités et intérêts de retard':'')+')':''}.`:''} Reçu depuis le commandement : ${eur(ep.payeDansDelai)}. ${ep.expire?(ep.regle?'<b>Dette réglée dans le délai</b> : la clause résolutoire ne joue pas.':'<b>Restait dû à l\'échéance : '+eur(ep.detteFin)+'</b>.'):'Loyers et charges dus aujourd\'hui : '+eur(ep.detteActuelle)+'.'}${ep.prefetLimite?` Notification au préfet au plus tard le <b>${fdate(ep.prefetLimite)}</b>.`:''}</div>`
    : '<p class="small">Notez chaque acte dès que l\'étude vous le transmet : l\'appli calcule les délais et vous prévient.</p>';
  const avert=risques.map(r=>`<div class="infobox warn"><b>${esc(r.titre)}.</b> ${esc(r.texte)}</div>`).join('');
  openModal({title:'Suivi de la procédure', wide:true, body:`${resume}${avert}<form onsubmit="return false">${formHtml([
    {n:'etude', l:'Étude (commissaire de justice)', t:'textarea', v:p.etude||''},
    {n:'demandeLe', l:'Étude saisie le', t:'date', v:p.demandeLe||'', col:2},
    {n:'commandementLe', l:'Commandement de payer signifié le', t:'date', v:p.commandementLe||'', col:2},
    {n:'montant', l:'Montant du commandement (€)', t:'number', v:p.montant||'', col:2},
    ...(caution?[{n:'denonceLe', l:'Dénoncé à la caution le', t:'date', v:p.denonceLe||'', col:2, h:'Dans les 15 jours du commandement (article 24 de la loi du 6 juillet 1989).'}]:[]),
    ...(morale?[{n:'ccapexLe', l:'CCAPEX saisie le', t:'date', v:p.ccapexLe||'', col:2, h:'Bailleur société (hors SCI familiale) : l\'assignation n\'est recevable que deux mois après (article 24 II de la loi du 6 juillet 1989).'}]:[]),
    {n:'assignationLe', l:'Assignation délivrée le', t:'date', v:p.assignationLe||'', col:3, h:'Après la fin du délai du commandement.'},
    {n:'audienceLe', l:'Date d\'audience', t:'date', v:p.audienceLe||'', col:3},
    {n:'prefetLe', l:'Notifiée au préfet le', t:'date', v:p.prefetLe||'', col:3, h:'Au moins six semaines avant l\'audience, comptées depuis la veille, sans report.'},
    {n:'sSur', t:'info', l:'<b>Surendettement du locataire</b> : à remplir si vous recevez un courrier de la commission de surendettement de la Banque de France.'},
    {n:'sdRecevable', l:'Dossier déclaré recevable le', t:'date', v:(b.surendettement||{}).recevableLe||'', col:2},
    {n:'sdNumero', l:'Numéro du dossier', t:'text', v:(b.surendettement||{}).numero||'', col:2},
    {n:'sdIssue', l:'Issue', t:'select', v:(b.surendettement||{}).issue||'', o:[['','en cours'],['plan','plan ou mesures imposées'],['effacement','effacement des dettes (rétablissement personnel)']], col:2},
    {n:'sdEffaceLe', l:'Effacement décidé le', t:'date', v:(b.surendettement||{}).effaceLe||'', col:2},
    {n:'sdMontant', l:'Montant effacé (€)', t:'number', v:(b.surendettement||{}).montantEfface||'', col:2, h:'Il est retiré du compte du locataire : il ne peut plus être réclamé.'},
    {n:'i', t:'info', l:'Pendant le délai du commandement, chaque paiement compte : s\'il couvre toute la dette visée avant l\'échéance, la clause résolutoire ne joue pas. Après l\'audience, enregistrez le jugement dans « Décision du juge » : l\'appli suit ensuite la signification, le commandement de quitter les lieux et l\'expulsion.'}],'pr')}</form>`,
    actions:[ ...(b.procedure?[{label:'Effacer', cls:'btn-ghost danger', onClick:async()=>{ if(await confirmBox('Effacer le suivi de la procédure ?','Les dates notées seront perdues.','Effacer',true)){ delete b.procedure; upsert('baux',b); refresh(); } }}]:[]),
      {label:'Annuler'}, {label:'Enregistrer', cls:'btn-teal', onClick:(c,bg)=>{ const v=formValues(bg); const t=todayISO();
        const fut=['demandeLe','commandementLe','denonceLe','ccapexLe','assignationLe','prefetLe'].filter(k=>v[k]&&v[k]>t);
        if(fut.length){ erreurForm('La date d\'un acte déjà fait ne peut pas être dans le futur.', fut[0]); return false; }
        if(v.denonceLe && v.commandementLe && v.denonceLe<v.commandementLe){ erreurForm('La dénonciation à la caution suit le commandement.', 'denonceLe'); return false; }
        if(v.assignationLe && v.commandementLe && v.assignationLe<v.commandementLe){ erreurForm('L\'assignation suit le commandement de payer.', 'assignationLe'); return false; }
        if(v.audienceLe && v.assignationLe && v.audienceLe<=v.assignationLe){ erreurForm('L\'audience a lieu après l\'assignation.', 'audienceLe'); return false; }
        if(v.prefetLe && v.assignationLe && v.prefetLe<v.assignationLe){ erreurForm('C\'est l\'assignation qui est notifiée au préfet : la date suit celle de l\'assignation.', 'prefetLe'); return false; }
        if(v.prefetLe && v.audienceLe && v.prefetLe>v.audienceLe){ erreurForm('La notification au préfet précède l\'audience.', 'prefetLe'); return false; }
        b.procedure=Object.assign({}, p, {etude:v.etude, demandeLe:v.demandeLe||'', commandementLe:v.commandementLe||'', montant:num(v.montant)||'', denonceLe:v.denonceLe||'', assignationLe:v.assignationLe||'', audienceLe:v.audienceLe||'', prefetLe:v.prefetLe||'', ccapexLe:morale?(v.ccapexLe||''):(p.ccapexLe||'')});
        if(!Object.keys(b.procedure).some(k=>k!=='etude' && b.procedure[k])) delete b.procedure;
        if(v.sdRecevable){ if(v.sdRecevable>t || (v.sdEffaceLe && v.sdEffaceLe>t)){ erreurForm('La date ne peut pas être dans le futur.', 'sdRecevable'); return false; }
          b.surendettement=Object.assign({}, b.surendettement||{}, {recevableLe:v.sdRecevable, numero:v.sdNumero||'', issue:v.sdIssue||'', effaceLe:v.sdIssue==='effacement'?(v.sdEffaceLe||''):'', montantEfface:v.sdIssue==='effacement'&&num(v.sdMontant)>0?r2(num(v.sdMontant)):''}); }
        else delete b.surendettement;
        upsert('baux',b); const rq=risquesProcedure(etatProcedure(b)); toast(rq.length?'Procédure mise à jour. Attention : '+rq.map(r=>r.titre.toLowerCase()).join(' ; ')+' (voir les alertes).':'Procédure mise à jour.', rq.length?9000:undefined); refresh(); }} ]});
}
/* Décision du juge (J4) : résiliation du bail (indemnité d'occupation ensuite) ou délais de paiement (article 24 V) */
function openJugement(bailId){
  const b=byId('baux',bailId); if(!b) return; const j=b.jugement||{}; const c=compteLocatif(b);
  const m=openModal({title:'Décision du juge', wide:true, body:`<form onsubmit="return false">${formHtml([
    {n:'date', l:'Date du jugement', t:'date', v:j.date||'', req:true, col:2},
    {n:'issue', l:'Le juge a', t:'select', v:j.issue||'resiliation', o:[['resiliation','constaté ou prononcé la résiliation du bail'],['delais','accordé des délais de paiement (bail maintenu)'],['rejet','rejeté la demande']], col:2},
    {n:'resilieLe', l:'Bail résilié à compter du', t:'date', v:j.resilieLe||'', col:2, h:'Date fixée par le jugement (souvent la fin du délai du commandement).'},
    {n:'indemnite', l:'Indemnité d\'occupation mensuelle (€)', t:'number', v:j.indemnite||'', col:2, h:'Montant fixé par le juge ; à défaut, le loyer et les charges en cours.'},
    {n:'dette', l:'Dette retenue par le juge (€)', t:'number', v:j.dette!==undefined?j.dette:(c.soldeLocataire||''), col:3},
    {n:'mensualite', l:'Mensualité en plus du loyer (€)', t:'number', v:j.mensualite||'', col:3},
    {n:'nb', l:'Nombre de mensualités', t:'number', v:j.nb||'', col:3, h:'36 au plus (article 24 V).'},
    {n:'debut', l:'Première mensualité le', t:'date', v:j.debut||'', col:2},
    {n:'sApres', t:'info', l:'<b>Après le jugement de résiliation</b> : notez chaque acte du commissaire de justice : l\'appli calcule le délai d\'appel, la date au plus tôt de l\'expulsion (trêve hivernale comprise) et le refus implicite du préfet.'},
    {n:'signifieLe', l:'Jugement signifié le', t:'date', v:j.signifieLe||'', col:2, h:'Un jugement ne s\'exécute qu\'une fois signifié (article 503 du code de procédure civile). Appel possible pendant un mois (article 538), mais l\'appel ne suspend pas l\'exécution, sauf si le jugement écarte l\'exécution provisoire.'},
    {n:'execProvEcartee', l:'Le jugement écarte l\'exécution provisoire (rare)', t:'check', v:!!j.execProvEcartee, h:'Par défaut, le jugement s\'exécute même en cas d\'appel (article 514 du code de procédure civile).'},
    {n:'cqlLe', l:'Commandement de quitter les lieux le', t:'date', v:j.cqlLe||'', col:2, h:'Deux mois avant l\'expulsion (article L412-1 du code des procédures civiles d\'exécution).'},
    {n:'delaiReduit', l:'Le juge a réduit ou supprimé le délai de deux mois', t:'check', v:!!j.delaiReduit},
    {n:'concoursLe', l:'Concours de la force publique demandé le', t:'date', v:j.concoursLe||'', col:2, h:'Sans réponse du préfet dans les deux mois : refus, indemnisable par l\'État.'},
    {n:'repriseLe', l:'Logement repris le', t:'date', v:j.repriseLe||'', col:2, h:'Départ du locataire ou procès-verbal d\'expulsion : l\'indemnité d\'occupation s\'arrête, le bail passe en sortie.'},
    {n:'iMeubles', t:'info', l:'<b>Meubles et affaires laissés dans le logement</b> : ne les jetez pas, ne les gardez pas, ne les vendez pas. Le commissaire de justice les inventorie dans son procès-verbal et indique au locataire le délai pour les retirer ; ensuite, il en est disposé selon le code des procédures civiles d\'exécution (articles L433-1 et suivants).'},
    ...(()=>{ const e=etapesExpulsion(b); if(!e) return []; const L=[e.appelFin?'appel possible jusqu\'au '+fdate(e.appelFin):'', e.auPlusTot?'expulsion possible à partir du <b>'+fdate(e.auPlusTot)+'</b>'+(e.auPlusTot!==e.delaiFin?' (trêve hivernale)':''):'', e.refusImplicite?'refus implicite du préfet le '+fdate(e.refusImplicite):''].filter(Boolean); const pe=prochaineEtapeExpulsion(b); return [{n:'iEtapes', t:'info', cls:'warn', l:(pe?'<b>'+pe.titre+'</b>. ':'')+(L.length?'Dates : '+L.join(' ; ')+'.':'')}]; })(),
    {n:'i', t:'info', l:'<b>Résiliation</b> : l\'appli remplace le loyer par une indemnité d\'occupation après la date de résiliation et délivre des reçus, pas des quittances. L\'expulsion passe ensuite par un commandement de quitter les lieux signifié par commissaire de justice (deux mois, article L412-1 du code des procédures civiles d\'exécution), hors trêve hivernale du 1er novembre au 31 mars.<br><b>Délais</b> : tant que le locataire paie le loyer courant et les mensualités, la clause résolutoire est suspendue ; l\'appli vous alerte s\'il prend du retard.'}],'jg')}</form>`,
    actions:[ ...(b.jugement?[{label:'Effacer', cls:'btn-ghost danger', onClick:async()=>{ if(await confirmBox('Effacer la décision enregistrée ?','Le compte redevient celui du bail.','Effacer',true)){ delete b.jugement; upsert('baux',b); refresh(); } }}]:[]),
      {label:'Annuler'}, {label:'Enregistrer', cls:'btn-teal', onClick:(cl,bg)=>{ if(!formCheckRequired(bg)) return false; const v=formValues(bg);
        if(v.issue==='resiliation' && !v.resilieLe){ erreurForm('Indiquez la date de résiliation fixée par le jugement.', 'resilieLe'); return false; }
        if(v.issue==='delais' && !(num(v.nb)>0 && num(v.nb)<=36 && v.debut)){ erreurForm('Indiquez le nombre de mensualités (36 au plus) et la date de la première.', 'nb'); return false; }
        const R=v.issue==='resiliation'; const fut=['signifieLe','cqlLe','concoursLe','repriseLe'].filter(k=>R && v[k] && v[k]>todayISO());
        if(fut.length){ erreurForm('La date d\'un acte déjà fait ne peut pas être dans le futur.', fut[0]); return false; }
        b.jugement={date:v.date, issue:v.issue, resilieLe:R?v.resilieLe:'', indemnite:R&&num(v.indemnite)>0?r2(num(v.indemnite)):'', dette:v.issue==='delais'&&num(v.dette)>0?r2(num(v.dette)):0, mensualite:v.issue==='delais'?r2(num(v.mensualite)):'', nb:v.issue==='delais'?num(v.nb):'', debut:v.issue==='delais'?v.debut:'',
          signifieLe:R?v.signifieLe:'', cqlLe:R?v.cqlLe:'', delaiReduit:R&&!!v.delaiReduit, execProvEcartee:R&&!!v.execProvEcartee, concoursLe:R?v.concoursLe:'', repriseLe:R?v.repriseLe:''};
        if(R && v.repriseLe){ b.fin=Object.assign(b.fin||{}, {date:v.repriseLe, motif:'Reprise des lieux après jugement de résiliation', remiseCles:v.repriseLe}); if(['actif','preavis'].includes(b.statut)) b.statut='sortie'; }
        upsert('baux',b); toast(R&&v.repriseLe?'Décision enregistrée : le bail passe en sortie (état des lieux, dépôt de garantie imputé sur la dette).':'Décision enregistrée.'); refresh(); }} ]});
  const t=()=>{ const is=m.el.querySelector('[name=issue]').value; const R=is==='resiliation'; const show={resilieLe:R, indemnite:R, dette:is==='delais', mensualite:is==='delais', nb:is==='delais', debut:is==='delais', signifieLe:R, execProvEcartee:R, cqlLe:R, delaiReduit:R, concoursLe:R, repriseLe:R, iMeubles:R, iEtapes:R, sApres:R};
    Object.keys(show).forEach(n=>{ const f=m.el.querySelector(`[data-fname=${n}]`); if(f) f.style.display=show[n]?'':'none'; }); };
  m.el.addEventListener('change', t); t();
}
/* ---- Copie de sécurité : proposée après une action importante (une fois par jour au plus) ---- */
function proposerCopie(){
  const lb=STATE.settings.lastBackup; if(lb && jourLocal(lb)===todayISO()) return;
  if(STATE.settings.copieProposee===todayISO()) return;
  STATE.settings.copieProposee=todayISO(); save();
  setTimeout(()=>toastAction('Document enregistré sur cet appareil. Faire une copie de sécurité ?', 'Faire la copie', ()=>openSauvegarde()), 1500);
}
/* ---- Rappel mensuel dans l'agenda du téléphone (fichier .ics) ---- */
function rappelCalendrier(){
  const d=new Date(); const y=d.getFullYear(), m=String(d.getMonth()+2>12?1:d.getMonth()+2).padStart(2,'0'), yy=d.getMonth()+2>12?y+1:y;
  const ics=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Clef en Main//FR','BEGIN:VEVENT','UID:clef-en-main-rappel-'+Date.now()+'@clef-en-main','DTSTAMP:'+new Date().toISOString().replace(/[-:]/g,'').slice(0,15)+'Z',
    'DTSTART:'+yy+m+'01T190000','DURATION:PT15M','RRULE:FREQ=MONTHLY;BYMONTHDAY=1','SUMMARY:Clef en Main : loyers du mois et copie de sécurité',
    'DESCRIPTION:Ouvrir Clef en Main : vérifier les loyers reçus\, envoyer les quittances\, puis faire la copie de sécurité (☰ Plus › Copie de sécurité).',
    'BEGIN:VALARM','TRIGGER:PT0M','ACTION:DISPLAY','DESCRIPTION:Clef en Main','END:VALARM','END:VEVENT','END:VCALENDAR'].join('\r\n');
  downloadBlob(new Blob([ics],{type:'text/calendar'}), 'rappel-clef-en-main.ics');
  toast('Ouvrez le fichier téléchargé pour ajouter le rappel (le 1er de chaque mois à 19 h) à votre agenda.', 5000);
}

/* =====================================================================================
   AUDIT « AVOCAT » DU 6 DÉCEMBRE 2026 — écrans
   ===================================================================================== */
/* A2 — Fin du bail : le locataire est-il parti ? */
function openDepart(bailId){
  const b=byId('baux',bailId); if(!b||!b.fin) return; const mt=b.maintien;
  openModal({title:'Fin du bail : le locataire est-il parti ?', body:`<p>Le bail a pris fin le <b>${fdate(b.fin.date)}</b>.${mt?' Vous avez noté que le locataire est resté dans les lieux.':''}</p><form onsubmit="return false">${formHtml([
    {n:'rep', l:'Réponse', t:'select', v:mt?'parti':'parti', o:[['parti','Il est parti : les clés m\'ont été rendues'],...(mt?[]:[['reste','Il est resté dans le logement']])]},
    {n:'date', l:'Clés rendues le', t:'date', v:mt?todayISO():b.fin.date, h:'Le délai de restitution du dépôt de garantie court de cette date (un mois si l\'état des lieux est conforme, deux mois sinon).'},
    {n:'i', t:'info', l:'S\'il est resté, il occupe le logement <b>sans droit ni titre</b> : il doit une indemnité d\'occupation (l\'appli la compte, égale au loyer et aux charges). Ne relouez pas, ne changez pas les serrures, n\'enlevez pas ses affaires : seul le juge peut ordonner l\'expulsion.'}],'dp')}</form>`,
    actions:[{label:'Annuler'},{label:'Enregistrer', cls:'btn-teal', onClick:(c,bg)=>{ const v=formValues(bg);
      if(v.rep==='parti'){ if(!v.date){ erreurForm('Indiquez la date de remise des clés.', 'date'); return false; } if(v.date>todayISO()){ erreurForm('La date ne peut pas être dans le futur.', 'date'); return false; } }
      noterDepart(b, v.rep==='parti'?{parti:true, date:v.date}:{parti:false});
      toast(v.rep==='parti'?'Départ noté : le bail passe en sortie (état des lieux, dépôt de garantie).':'Maintien dans les lieux noté : indemnité d\'occupation comptée chaque mois.', 6000); refresh(); }}],
    onOpen:(bg)=>{ const t=()=>{ const r=bg.querySelector('[name=rep]').value; const f=bg.querySelector('[data-fname=date]'); if(f) f.style.display=r==='parti'?'':'none'; }; bg.addEventListener('change', t); t(); }});
}
/* A4, A7, A8 — Dossier pour l'avocat ou le tribunal : impression, ou archive ZIP avec toutes les pièces */
function printDossierContentieux(bailId){
  const d=dossierContentieux(bailId); if(!d) return;
  const SP='<div class="saut-page"></div>'; printHtml(d.note+SP+d.html+SP+d.releve);
}
function openDossierAvocat(bailId){
  const x=ctxBail(bailId); if(!x) return;
  openModal({title:'Dossier pour l\'avocat ou le tribunal', body:`<p>Le dossier réunit une <b>note de synthèse</b> (chronologie, dette, demandes possibles, points de vigilance), le <b>bordereau de pièces</b> numérotées (en demande, puis en défense) et le <b>relevé du compte</b>.</p>
    <ul class="small"><li><b>Imprimer</b> : la note, le bordereau et le relevé, à remettre avec les pièces.</li><li><b>Télécharger le dossier complet</b> : une archive ZIP avec chaque pièce en PDF, numérotée comme au bordereau, les fichiers du coffre-fort et les avis de réception joints. À transmettre à l'avocat ou à l'étude.</li></ul>
    <p class="hint">Les pièces que l'appli n'a pas (acte original du commandement, bail signé s'il n'est pas scanné) restent marquées « à joindre ».</p>`,
    actions:[{label:'Fermer'},{label:'🖨️ Imprimer', cls:'btn-ghost', onClick:()=>{ printDossierContentieux(bailId); return false; }},{label:'Télécharger le dossier complet', cls:'btn-teal', onClick:()=>{ exporterDossierAvocat(bailId); return false; }}]});
}
const _slug=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^A-Za-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,60)||'piece';
async function exporterDossierAvocat(bailId){
  const d=dossierContentieux(bailId); if(!d) return;
  toast('Préparation du dossier (une pièce après l\'autre)…', 8000);
  const files=[]; const u8=async bl=>new Uint8Array(await bl.arrayBuffer());
  const ext=n=>(String(n).match(/\.[A-Za-z0-9]{1,5}$/)||[''])[0];
  const manque=[];
  try{
    files.push({name:'00 - Note de synthese et bordereau.pdf', data:await u8(await pdfBlob(d.note+'<div class="saut-page"></div>'+d.html, {title:'Dossier locatif'}))});
    for(const p of d.pieces){
      const nn=String(p.n).padStart(2,'0')+' - '+_slug(p.l);
      if(p.releve){ files.push({name:nn+'.pdf', data:await u8(await pdfBlob(d.releve, {title:p.l}))}); continue; }
      if(p.doc){ files.push({name:nn+'.pdf', data:await u8(await pdfBlob(await renderDocHtml(p.doc), {title:p.l}))});
        let k=0; for(const pj of preuvesJointes(p.doc)){ const bl=await pieceBlob(pj); if(bl) files.push({name:nn+' - preuve '+(++k)+ext(pj.nom), data:await u8(bl)}); else manque.push(pj.nom); } }
      let k=0; for(const f of (p.fichiers||[])){ const bl=await pieceBlob(f); if(bl) files.push({name:nn+(p.fichiers.length>1?' - '+(++k):'')+ext(f.nom), data:await u8(bl)}); else manque.push(f.nom); }
    }
  }catch(e){ console.error(e); toast('Le dossier n\'a pas pu être préparé ici : utilisez « Imprimer » et joignez les pièces vous-même.', 6000); return; }
  downloadBlob(zipBlob(files), 'dossier-'+_slug(nomsLocataires(d.x.bail)).toLowerCase()+'-'+todayISO()+'.zip');
  toast(plural(files.length,'fichier','fichiers')+' dans le dossier.'+(manque.length?' Introuvables sur cet appareil : '+manque.join(', ')+'.':''), 7000);
}

/* B1 — Dépôt de garantie reçu : noté à part du compte des loyers */
function openDepot(bailId){
  const b=byId('baux',bailId); if(!b) return; const d=depotRecu(b)||{};
  const pays=paiementsBail(b.id).filter(p=>num(p.montant)>=num(b.depot)-0.005).slice(0,12);
  openModal({title:'Dépôt de garantie', body:`<p class="small">Le dépôt n'est pas un loyer : il ne donne pas lieu à quittance, ne porte pas intérêt et se rend dans le mois (ou les deux mois) qui suivent la remise des clés, moins les sommes justifiées.</p><form onsubmit="return false">${formHtml([
    {n:'montant', l:'Montant reçu (€)', t:'number', v:d.montant||b.depot, req:true, col:2}, {n:'date', l:'Reçu le', t:'date', v:d.date||todayISO(), req:true, col:2},
    {n:'mode', l:'Mode', t:'select', v:d.mode||b.modePaiement||'virement', o:[['virement','Virement'],['chèque','Chèque'],['espèces','Espèces'],['autre','Autre']], col:2},
    ...(!d.montant && pays.length?[{n:'paiementId', l:'Déjà enregistré dans un paiement ?', t:'select', v:'', o:[['','Non, versé à part']].concat(pays.map(p=>[p.id,'Oui : retirer du paiement de '+eur(p.montant)+' du '+fdateCourt(p.date)])), col:2, h:'Si le dépôt est arrivé dans le même virement que le loyer, l\'appli le retire de ce paiement.'}]:[])],'dg')}</form>`,
    actions:[{label:'Annuler'},{label:'Enregistrer', cls:'btn-teal', onClick:(c,bg)=>{ if(!formCheckRequired(bg)) return false; const v=formValues(bg);
      if(v.date>todayISO()){ erreurForm('La date ne peut pas être dans le futur.', 'date'); return false; }
      if(!noterDepot(b, v)){ erreurForm('Le montant dépasse celui du paiement choisi.', 'montant'); return false; }
      toast('Dépôt de garantie noté.'); refresh(); }}]});
}

/* C2 (2.16.0) — corriger une erreur de saisie sur un bail en cours */
function corrigerSaisie(bailId){
  const b=byId('baux',bailId); if(!b) return;
  const m=openModal({title:'Corriger une erreur de saisie', wide:true, body:`<div class="infobox warn">À utiliser seulement si vous vous êtes trompé <b>en saisissant</b> le bail dans l'appli : le contrat signé prévoit déjà les bonnes valeurs. Pour changer ce qui a été signé (nouveau loyer, autres charges), il faut un <b>avenant</b> signé par tous, ou la révision annuelle.</div><form onsubmit="return false">${formHtml([
    {n:'loyerHC', l:'Loyer hors charges (€)', t:'number', v:b.loyerHC, col:3}, {n:'charges', l:'Charges mensuelles (€)', t:'number', v:b.charges, col:3},
    {n:'chargesType', l:'Les charges sont…', t:'select', v:b.chargesType, o:[['provision','Une provision régularisée'],['forfait','Un forfait']], col:3},
    {n:'depot', l:'Dépôt de garantie (€)', t:'number', v:b.depot, col:3}, {n:'dateDebut', l:'Date de prise d\'effet', t:'date', v:b.dateDebut, col:3}, {n:'jourPaiement', l:'Jour de paiement', t:'number', v:b.jourPaiement, col:3},
    {n:'ok', t:'check', v:false, l:'Je confirme qu\'il s\'agit d\'une erreur de saisie : le bail signé prévoit bien ces valeurs.'}])}</form>`,
    actions:[{label:'Annuler'},{label:'Corriger', cls:'btn-teal', onClick:(c,bg)=>{ const v=formValues(bg);
      if(!v.ok){ erreurForm('Cochez la case de confirmation.', 'ok'); return false; }
      if(!(num(v.loyerHC)>0)){ erreurForm('Indiquez le loyer.', 'loyerHC'); return false; }
      if(!v.dateDebut){ erreurForm('Indiquez la date de prise d\'effet.', 'dateDebut'); return false; }
      delete v.ok; const r=appliquerCorrectionSaisie(b, v);
      if(!Object.keys(r.apres).length){ toast('Rien n\'a changé.'); return; }
      upsert('baux', b); r.refaits.forEach(d=>upsert('docs', d)); refresh();
      if(r.envoyes.length) openModal({title:'Correction enregistrée', body:`<p>${plural(r.refaits.length,'document non envoyé a été refait','documents non envoyés ont été refaits')} avec les bonnes valeurs.</p><div class="infobox warn"><b>${plural(r.envoyes.length,'document est déjà parti','documents sont déjà partis')}</b> avec les anciennes valeurs :<ul>${r.envoyes.map(d=>'<li>'+esc((DOCS[d.type]||{l:d.type}).l)+((d.data||{}).mois?' — '+esc(monthLabel((d.data||{}).mois)):'')+' (créé le '+fdate(d.createdAt)+')</li>').join('')}</ul>Prévenez le locataire et, si besoin, envoyez-lui un document corrigé (refaites-le depuis l'onglet Courriers).</div>`, actions:[{label:'Compris', cls:'btn-teal'}]});
      else toast('Correction enregistrée'+(r.refaits.length?' ; '+plural(r.refaits.length,'document refait','documents refaits'):'')+'.'); }}]});
}
/* C4 (2.16.0) — Visale : visa et contrat de cautionnement signé avant le bail */
function openVisale(bailId){
  const b=byId('baux',bailId); if(!b) return; const g=(b.garants||[]).find(x=>x.type==='visale'); if(!g) return;
  openModal({title:'Garantie Visale', body:`<p class="small">Le locataire obtient son visa sur visale.fr. Vous, bailleur, créez votre espace sur visale.fr, acceptez ce visa et <b>signez en ligne le contrat de cautionnement Visale avant de signer le bail</b>. Signé après le bail, il ne vous couvre pas. Le visa doit être valide à la signature du bail.</p><form onsubmit="return false">${formHtml([
    {n:'visa', l:'N° de visa', t:'text', v:g.visa||'', col:2}, {n:'contratLe', l:'Contrat de cautionnement Visale signé le', t:'date', v:g.contratSigne||'', col:2},
    {n:'i', t:'info', l:'<a href="https://www.visale.fr/" target="_blank" rel="noopener">Ouvrir visale.fr</a>'}])}</form>`,
    actions:[{label:'Annuler'},{label:'Enregistrer', cls:'btn-teal', onClick:(c,bg)=>{ const v=formValues(bg);
      if(v.contratLe && b.dateSignature && v.contratLe>b.dateSignature && b.statut!=='brouillon') toast('Attention : un contrat Visale signé après le bail ne couvre pas les impayés. Contactez Visale.', 8000);
      g.visa=String(v.visa||'').trim(); g.contratSigne=v.contratLe||''; upsert('baux', b); refresh(); }}]});
}

/* C10 (2.16.0) — outils contentieux seulement quand ils servent */
function contentieuxPossible(bail){ return !!(bail.procedure || bail.jugement || (bail.fin&&bail.fin.date&&bail.statut!=='actif') || compteLocatif(bail).soldeLocataire>0.01 || STATE.docs.some(d=>d.bailId===bail.id && ['mise_en_demeure','commandement','mandat_commissaire','manquement','troubles_voisinage'].includes(d.type))); }
