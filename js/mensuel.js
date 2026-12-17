/* =====================================================================================
   ENVOI MENSUEL PAR E-MAIL : avis d'échéance et quittances en PDF joint, avec une lettre type
   choisie selon la situation du locataire (première demande, avis habituel, rappel d'impayé,
   quittance seule). Aperçu avant envoi, trace de chaque e-mail dans l'historique des courriers.
   ===================================================================================== */
const SITU_MENSUELLE={
  initiale:{l:'Première demande', ic:'📨', d:'Premier avis envoyé par e-mail : la lettre explique le fonctionnement et, si besoin, demande l\'accord pour les quittances par e-mail.'},
  normal:{l:'Avis d\'échéance', ic:'📅', d:'Envoi habituel : montant du mois, détail et date limite.'},
  relance:{l:'Rappel d\'impayé', ic:'⚠️', d:'Un ou plusieurs mois précédents restent dus : la lettre les rappelle, avec le nouvel avis.'},
  quittance:{l:'Quittance seule', ic:'🧾', d:'Le mois est déjà réglé : seule la quittance (ou le reçu) est envoyée.'}
};
const CANAUX_ENVOI=['mail','lrar','simple','main','cj'];
/* mois proposé : à partir du 15, on prépare l'avis du mois suivant */
function moisEnvoiDefaut(t){ t=t||todayISO(); return +t.slice(8,10)>=15 ? nextMonthKey(monthKey(t)) : monthKey(t); }
function emailValide(e){ return /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]{2,}$/.test(String(e||'').trim()); }
function emailsBail(bail){ return (bail.locataires||[]).map(l=>String(l.email||'').trim()).filter(emailValide); }
function docEnvoye(d){ return (d.envois||[]).some(e=>CANAUX_ENVOI.includes(e.canal)); }
function docMois(bail, type, mk){ return STATE.docs.filter(d=>d.bailId===bail.id && d.type===type && (d.data||{}).mois===mk && !(d.data||{}).pour).pop() || null; }
/* reçu partiel déjà envoyé et toujours valable (aucun nouveau paiement depuis) */
function recuAJour(d, l){ return !!d && docEnvoye(d) && (d.data||{}).complet===false && l && l.reste>0.005 && Math.abs(num((d.data||{}).paye)-l.paye)<0.01; }
function bauxEnvoiMensuel(mk){
  const prev=prevMonthKey(mk);
  return STATE.baux.filter(b=>!b.express && b.statut!=='brouillon' && b.dateDebut && monthKey(b.dateDebut)<=mk && (!finEffective(b) || monthKey(finEffective(b))>=prev));
}
/* courriels gardés dans l'historique (un même e-mail peut porter sur plusieurs documents) */
function courrielsTous(bailId){
  const vus={}, out=[];
  STATE.docs.forEach(d=>{ if(bailId && d.bailId!==bailId) return; (d.courriels||[]).forEach(c=>{ if(!vus[c.id]){ vus[c.id]=1; out.push(Object.assign({bailId:d.bailId}, c)); } }); });
  return out.sort((a,b)=>String(b.date).localeCompare(String(a.date)));
}

/* Situation d'un bail pour l'envoi du mois mk */
function situationMensuelle(bail, mk){
  const t=todayISO(), prev=prevMonthKey(mk), deb=monthKey(bail.dateDebut);
  const c=compteLocatif(bail, monthFirst(mk)>t ? monthFirst(mk) : t);
  const lM=c.lignes.find(l=>l.kind==='loyer' && l.key===mk) || echeancesBail(bail, monthLast(mk)).find(e=>e.kind==='loyer' && e.key===mk) || null;
  const mPaye = !!(lM && lM.paye>0.005 && lM.reste<=0.005);
  const avisDu = !!lM && num(lM.montant)>0 && !mPaye;
  // quittances à joindre : mois précédent (payé en tout ou partie), mois appelé s'il est déjà réglé
  const quittances=[];
  [prev, mk].forEach(k=>{ if(k<deb) return; const l=c.lignes.find(x=>x.kind==='loyer' && x.key===k); if(!l || !(l.paye>0.005)) return;
    if(k===mk && !mPaye) return;
    const d=docMois(bail, 'quittance', k); const complet=l.reste<=0.005;
    if(d && docEnvoye(d) && ((d.data||{}).complet!==false || recuAJour(d, l))) return;   // déjà envoyée
    quittances.push({mois:k, kind:complet?'quittance':'recu', paye:l.paye, reste:l.reste, montant:l.montant}); });
  const arrL=c.lignes.filter(l=>l.key<mk && l.due<=t && l.reste>0.005);
  const arr=r2(arrL.reduce((s,l)=>s+l.reste,0));
  const avisMail=STATE.docs.filter(d=>d.bailId===bail.id && d.type==='avis_echeance' && (d.envois||[]).some(e=>e.canal==='mail'));
  const plusVieux=arrL.length? arrL[0].due : null;
  const relances=plusVieux ? courrielsTous(bail.id).filter(r=>r.situation==='relance' && jourLocal(r.date)>=plusVieux) : [];
  let kind=null;
  if(avisDu) kind = arr>0.005 ? 'relance' : (avisMail.length ? 'normal' : 'initiale');
  else if(quittances.length) kind='quittance';
  // déjà envoyé ce mois-ci par e-mail
  const avisDoc=docMois(bail, 'avis_echeance', mk);
  const dejaAvis=avisDoc ? (avisDoc.envois||[]).filter(e=>e.canal==='mail').map(e=>e.date).sort().pop() : null;
  const envoyeLe = avisDu ? dejaAvis : null;
  const cEnv = envoyeLe ? courrielsTous(bail.id).find(r=>r.mois===mk && (r.pj||[]).some(p=>p.type==='avis_echeance')) : null;
  const reserve=clauseSousReserve(bail); const sousReserve=!!(reserve && monthLast(mk)>=reserve.depuis);
  if(sousReserve && kind==='relance') kind='normal';
  return { reserve:sousReserve?reserve:null, bail, mk, prev, avisDu, ligne:lM, quittances, arr, arrL, arrMois:arrL.map(l=>monthLabel(l.key)), kind, relances:relances.length, derniereRelance:relances.length?relances[0].date:null,
    envoyeLe, kindEnvoye:cEnv&&cEnv.situation||null, emails:emailsBail(bail), accord:bail.accordDemat===true, escalade: kind==='relance' && (relances.length>=1 || arrL.filter(l=>l.kind==='loyer').length>=2) };
}

/* ---------- Lettre type (texte de l'e-mail) ---------- */
function salutationLocataires(bail){
  const n=(bail.locataires||[]).map(l=> l.civilite&&l.nom ? l.civilite+' '+l.nom : [l.prenom,l.nom].filter(Boolean).join(' ')).filter(Boolean);
  return 'Bonjour'+(n.length?' '+n.join(', ').replace(/, ([^,]*)$/,' et $1'):'')+',';
}
function montantMensuelTxt(x, mk){
  const a=avisCalc(x, {mois:mk}); const L=[];
  L.push('- Loyer hors charges : '+eur(a.l.loyerHC));
  if(num(a.l.charges)>0) L.push('- '+(x.bail.chargesType==='forfait'?'Forfait de charges':'Provision pour charges')+' : '+eur(a.l.charges));
  if(a.apl) L.push('- Aide au logement versée directement par la CAF/MSA : − '+eur(a.apl));
  if(Math.abs(a.solde)>0.01) L.push(a.solde>0 ? '- Reste dû sur les mois précédents'+(a.apl?' (votre part)':'')+' : '+eur(a.solde) : '- Avance en votre faveur : − '+eur(-a.solde));
  return {a, txt:(a.apl?'Reste à votre charge, à régler avant le ':'Montant à régler avant le ')+fdate(a.l.due)+' : '+eur(a.total)+'\n'+L.join('\n')};
}
function reglementTxt(x, mk){
  const mode=x.bail.modePaiement||'virement'; const iban=String(x.bail.iban||x.bl.iban||'').replace(/\s+/g,'');
  const rs=clauseSousReserve(x.bail); const lib=((rs && monthLast(mk)>=rs.depuis?'INDEMNITE ':'LOYER ')+mk+' '+String(x.loc.nom||'').toUpperCase()).trim();
  if(/virement/i.test(mode)) return 'Règlement par virement'+(iban?' sur le compte IBAN '+iban.replace(/(.{4})/g,'$1 ').trim():'')+(nomBailleur(x.bl)!=='—'?' (bénéficiaire : '+nomBailleur(x.bl)+')':'')+', libellé « '+lib+' ». Si vous avez un virement permanent, vérifiez simplement que son montant correspond.';
  return 'Règlement par '+mode+(/ch[eè]que/i.test(mode)?', à l\'ordre de '+nomBailleur(x.bl):'')+'.';
}
function quittanceTxt(q){
  return q.kind==='quittance' ? 'votre quittance de loyer '+deMois(q.mois)+' (merci pour votre règlement)'
    : 'le reçu des '+eur(q.paye)+' reçus pour '+monthLabel(q.mois)+' (il ne vaut pas quittance : il reste '+eur(q.reste)+' à régler, la quittance suivra le paiement complet)';
}
/* o : {kind, avis:bool, quittances:[...]} — renvoie {o, c} avant habillage (signature et références ajoutées ensuite) */
function lettreMensuelle(x, s, o){
  o=o||{}; let kind=o.kind||s.kind; const mk=s.mk; const qs=o.quittances||[]; const avis=o.avis!==false && s.avisDu;
  const P=[salutationLocataires(x.bail)];
  if((x.bail.locataires||[]).length>1) P.push('Ce message est adressé à chacun d\'entre vous, colocataires du logement.');
  const mt=avis?montantMensuelTxt(x, mk):null;
  const qTxt=qs.length ? qs.map(quittanceTxt).join(' ; ') : '';
  let objet;
  if(kind==='quittance' && avis) kind='normal';
  if(kind==='relance'){ /* traité plus bas */ }
  else if(!avis || kind==='quittance') kind='quittance';
  if(kind==='initiale'){
    P.push('Désormais, je vous adresserai chaque mois par e-mail l\'avis d\'échéance de votre loyer, au format PDF. Il indique le montant à régler, son détail et la date limite de paiement.');
    P.push('Vous trouverez ci-joint l\'avis d\'échéance '+deMois(mk)+'.');
    P.push(mt.txt); P.push(reglementTxt(x, mk));
    if(qTxt) P.push('Vous trouverez également ci-joint '+qTxt+'.');
    P.push(s.accord ? 'Votre quittance vous sera envoyée de la même façon, gratuitement, après chaque paiement complet.'
      : 'Je peux aussi vous envoyer votre quittance de loyer par e-mail chaque mois, une fois le loyer réglé. La loi demande votre accord pour cela (article 21 de la loi du 6 juillet 1989) : si cela vous convient, répondez simplement à ce message « J\'accepte de recevoir mes quittances par e-mail ». Sinon, elles vous seront remises sur papier. Elles sont toujours gratuites.');
    P.push('Pensez à ajouter mon adresse à vos contacts pour que ces messages n\'arrivent pas dans les courriers indésirables. Je reste à votre disposition pour toute question.');
    objet='Avis d\'échéance — loyer '+deMois(mk);
  } else if(kind==='relance'){
    P.push('Sauf erreur de ma part, je n\'ai pas encore reçu la totalité des sommes suivantes :\n'+s.arrL.map(l=>'- '+(l.kind==='loyer'?'loyer '+deMois(l.key):(l.label||'somme due'))+' : '+eur(l.reste)+' restant dus (échéance du '+fdate(l.due)+')').join('\n')+'\nTotal restant dû à ce jour : '+eur(s.arr)+'.');
    if(s.relances>=1) P.push('Ce rappel fait suite à mon précédent message du '+fdate(jourLocal(s.derniereRelance))+', resté sans effet.');
    P.push('Je vous remercie de régler cette somme dès que possible. Si votre paiement est déjà parti, ne tenez pas compte de ce rappel.');
    P.push('Si vous traversez une difficulté passagère, parlons-en : nous pouvons convenir d\'un échéancier. Vous pouvez aussi vous adresser à la CAF ou à la MSA, au Fonds de solidarité pour le logement (FSL) de votre département, ou à l\'ADIL, qui conseille gratuitement.');
    if(avis){ P.push('Vous trouverez ci-joint l\'avis d\'échéance '+deMois(mk)+' ; le montant ci-dessous comprend la somme restant due.'); P.push(mt.txt); P.push(reglementTxt(x, mk)); }
    if(qTxt) P.push('Vous trouverez également ci-joint '+qTxt+'.');
    if(s.relances>=1) P.push('Sans règlement ni nouvelle de votre part sous huit jours, je serai dans l\'obligation de vous adresser une mise en demeure par lettre recommandée.');
    objet=(s.relances>=1?'Second rappel':'Rappel')+' : loyer impayé'+(avis?' — avis d\'échéance '+deMois(mk):'');
  } else if(kind==='quittance' || !avis){
    P.push(qTxt ? 'Vous trouverez ci-joint '+qTxt+'.' : 'Vous trouverez ci-joint le document annoncé.');
    if(!qs.some(q=>q.kind==='recu')) P.push('Merci pour votre règlement.');
    objet=qs.length===1 ? (qs[0].kind==='quittance'?'Quittance de loyer — ':'Reçu de paiement — ')+monthLabel(qs[0].mois) : 'Quittances de loyer';
  } else {
    P.push('Veuillez trouver ci-joint l\'avis d\'échéance de votre loyer '+deMois(mk)+'.');
    P.push(mt.txt); P.push(reglementTxt(x, mk));
    if(qTxt) P.push('Vous trouverez également ci-joint '+qTxt+'.');
    P.push('Je reste à votre disposition pour toute question.');
    objet='Avis d\'échéance — loyer '+deMois(mk);
  }
  if(s.reserve){ P.splice(P.length-1, 0, reserveClauseTxt(s.reserve)); objet=objet.replace(/loyer /,'échéance ').replace(/Quittances? de loyer/,'Reçu'); }
  if(avis && qs.length) objet+=' et '+(!s.reserve&&qs.every(q=>q.kind==='quittance')?'quittance':'reçu')+' '+deMois(qs[qs.length-1].mois);
  if(x.bail.aplTiersPayant && avis) P.push('L\'aide au logement que la CAF ou la MSA me verse directement est déduite du montant ci-dessus.');
  P.push('Bien cordialement,');
  return {o:objet.charAt(0).toUpperCase()+objet.slice(1), c:P.join('\n\n')};
}

/* ---------- Documents joints (créés à l'envoi, réutilisés s'ils existent déjà) ---------- */
function docMensuel(x, type, mois, extra){
  let d=docMois(x.bail, type, mois);
  if(d && docEnvoye(d) && !(type==='quittance' && (d.data||{}).complet===false)) return d;   // déjà envoyé : on ne touche pas à l'original
  if(d && docEnvoye(d)) d=null;   // reçu partiel déjà parti : le nouveau document s'y ajoute, l'ancien reste intact
  if(!d) d={id:uid('doc'), type, bailId:x.bail.id, bienId:x.bien.id, ref:((type==='quittance'?'QUI-':'AVI-')+Date.now().toString(36)+Math.floor(Math.random()*1e3).toString(36)).toUpperCase(), createdAt:todayISO(), data:{mois}, envois:[], _nouveau:true};
  else if(!docEnvoye(d)) d.createdAt=todayISO();
  Object.assign(d.data, extra||{});
  if(type==='quittance'){ const l=etatMois(x.bail, mois); d.data.complet=!!(l && l.reste<=0.005); d.data.paye=l?l.paye:0; }
  try{ x._ref=d.ref; d.html=DOCS[type].gen(x, d.data); }catch(e){ console.error(e); }
  return d;
}
function docsMensuels(x, s, o){
  const out=[]; if(o.avis!==false && s.avisDu) out.push(docMensuel(x, 'avis_echeance', s.mk));
  (o.quittances||[]).forEach(q=>out.push(docMensuel(x, 'quittance', q.mois, {apl:x.bail.aplTiersPayant?num(x.bail.aplMontant):''})));
  return out;
}
/* Trace d'un e-mail : gardée sur chaque document joint, avec le texte exact envoyé */
function enregistrerCourriel(docs, rec){
  const id=uid('cml'); const r=Object.assign({id, date:new Date().toISOString(), pj:docs.map(d=>({docId:d.id, ref:d.ref, type:d.type, mois:(d.data||{}).mois||'', nom:docFileName(d)}))}, rec);
  docs.forEach(d=>{ delete d._nouveau; d.courriels=(d.courriels||[]).concat([r]); journaliserEnvoi(d, 'mail', rec.to||''); const e=d.envois[d.envois.length-1]; if(e) e.cid=id; upsert('docs', d); });
  return r;
}

/* ---------- Fichier .eml : brouillon d'e-mail avec les PDF joints (Outlook, Thunderbird, Courrier) ---------- */
function utf8Bytes(s){ const u=unescape(encodeURIComponent(String(s))); const a=new Uint8Array(u.length); for(let i=0;i<u.length;i++) a[i]=u.charCodeAt(i); return a; }
const B64C='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
function base64Bytes(a){ let o=''; for(let i=0;i<a.length;i+=3){ const n=(a[i]<<16)|((i+1<a.length?a[i+1]:0)<<8)|(i+2<a.length?a[i+2]:0); o+=B64C[n>>18&63]+B64C[n>>12&63]+(i+1<a.length?B64C[n>>6&63]:'=')+(i+2<a.length?B64C[n&63]:'='); } return o; }
function wrap76(s){ return s.replace(/.{1,76}/g,'$&\r\n'); }
function motEncode(s){ s=String(s||''); if(/^[\x20-\x7e]*$/.test(s)) return s;
  const mots=[]; let cur=''; for(const ch of s){ if(utf8Bytes(cur+ch).length>45){ mots.push(cur); cur=''; } cur+=ch; } if(cur) mots.push(cur);
  return mots.map(m=>'=?UTF-8?B?'+base64Bytes(utf8Bytes(m))+'?=').join('\r\n '); }
function emlMessage(o){
  const b='=_ClefEnMain_'+Date.now().toString(36);
  const h=[...(o.brouillon!==false?['X-Unsent: 1']:['Date: '+new Date(o.date||Date.now()).toUTCString()]), ...(o.from?['From: '+o.from]:[]), 'To: '+(o.to||[]).join(', '), ...(o.cc&&o.cc.length?['Cc: '+o.cc.join(', ')]:[]),
    'Subject: '+motEncode(o.objet), 'MIME-Version: 1.0', 'Content-Type: multipart/mixed; boundary="'+b+'"'];
  let s=h.join('\r\n')+'\r\n\r\n';
  s+='--'+b+'\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n'+wrap76(base64Bytes(utf8Bytes(String(o.corps||'').replace(/\r?\n/g,'\r\n'))));
  (o.pieces||[]).forEach(p=>{ const n=String(p.nom||'document.pdf').replace(/[^\w.\-]/g,'_');
    s+='--'+b+'\r\nContent-Type: application/pdf; name="'+n+'"\r\nContent-Disposition: attachment; filename="'+n+'"\r\nContent-Transfer-Encoding: base64\r\n\r\n'+wrap76(base64Bytes(p.bytes)); });
  return s+'--'+b+'--\r\n';
}
function expediteurMail(bl){ const e=String((bl||{}).email||'').trim(); if(!emailValide(e)) return ''; const n=nomBailleur(bl); return n&&n!=='—' ? motEncode(n)+' <'+e+'>' : e; }

/* =====================================================================================
   ÉCRANS
   ===================================================================================== */
function bauxMensuelsAEnvoyer(mk){ return bauxEnvoiMensuel(mk).filter(b=>b.envoiMensuel!=='non').map(b=>situationMensuelle(b, mk)).filter(s=>s.kind && !s.reserve && s.avisDu && !s.envoyeLe && s.emails.length); }
function openEnvoiMensuel(mk){
  mk=mk||moisEnvoiDefaut();
  const tous=bauxEnvoiMensuel(mk).map(b=>situationMensuelle(b, mk));
  const rows=tous.filter(s=>s.kind || s.envoyeLe);
  const ligne=s=>{ const b=s.bail, S=SITU_MENSUELLE[s.kindEnvoye||s.kind]||{l:'Déjà réglé', ic:'✔️'}; const off=b.envoiMensuel==='non';
    const pieces=[s.avisDu?'avis d\'échéance '+deMois(s.mk)+(s.ligne?' ('+eur(avisCalc(ctxBail(b.id),{mois:s.mk}).total)+')':''):'', ...s.quittances.map(q=>(q.kind==='quittance'?'quittance ':'reçu ')+deMois(q.mois)+(s.accord?'':' — accord e-mail non noté'))].filter(Boolean);
    const manque=(b.locataires||[]).map((l,i)=>emailValide(l.email)?'':`<span class="mlmiss">${formHtml([{n:'em_'+b.id+'_'+i, l:'E-mail de '+([l.prenom,l.nom].filter(Boolean).join(' ')||'locataire'), t:'email', v:l.email||'', ph:'adresse@exemple.fr'}],'em')}</span>`).join('');
    return `<div class="lrow mlrow${off?' muted':''}" data-bail="${b.id}"><div class="lmain"><b>${esc(nomsLocataires(b))}</b><span>${esc(nomBien(bienDe(b)))}</span>
      <span>${S.ic} <b>${esc(S.l)}</b>${pieces.length?' · '+esc(pieces.join(' + ')):''}</span>
      ${s.envoyeLe?`<span class="okc">Envoyé le ${fdateCourt(jourLocal(s.envoyeLe))}</span>`:''}
      ${s.reserve?`<span class="neg">Procédure en cours (commandement expiré le ${fdateCourt(s.reserve.ep.fin)}) : l'avis appelle une indemnité d'occupation, sous réserves ; pas de rappel au locataire, passez par votre avocat ou l'étude.</span>`:''}
      ${s.kind==='relance'?`<span class="neg">${eur(s.arr)} restant dus (${esc(s.arrMois.join(', '))})${s.relances?' · '+plural(s.relances,'rappel déjà envoyé','rappels déjà envoyés'):''}</span>`:''}
      ${manque?`<div class="mlmissbox">${manque}<button class="btn btn-sm btn-ghost" data-em="${b.id}">Enregistrer l'adresse</button></div>`:''}
      ${off?'<span class="small">Avis remis sur papier pour ce bail. <button class="linkbtn" data-on="'+b.id+'">Proposer de nouveau l\'e-mail</button></span>':''}</div>
      <div class="lact">${off||!s.kind?'':`<button class="btn btn-sm ${s.envoyeLe?'btn-ghost':'btn-teal'}" data-go="${b.id}">${s.envoyeLe?'Renvoyer':'Voir et envoyer'}</button>`}${!off&&s.kind?`<button class="btn btn-sm btn-ghost" data-off="${b.id}" title="Pour ce bail, je remets les avis sur papier">Sur papier</button>`:''}</div></div>`; };
  const m=openModal({title:'📧 Avis et quittances par e-mail', wide:true, body:`
    <div class="monthnav"><button class="btn btn-ghost" data-mois="${prevMonthKey(mk)}" aria-label="Mois précédent">‹</button><b>Loyer ${deMois(mk)}</b><button class="btn btn-ghost" data-mois="${nextMonthKey(mk)}" aria-label="Mois suivant">›</button></div>
    <div class="infobox"><b>Comment ça marche ?</b> Pour chaque locataire, l'appli prépare un e-mail avec la bonne lettre (première demande, avis habituel ou rappel d'impayé), l'<b>avis d'échéance en PDF</b> et, si le mois précédent est réglé, la <b>quittance en PDF</b>. Vous relisez l'e-mail et les PDF, vous l'envoyez depuis votre messagerie, et l'appli le garde dans <b>Courriers › Envoyés</b>.<br><span class="small">Le bon moment : 8 à 10 jours avant la date de paiement. Les montants viennent du bail et des paiements notés dans « Loyers » : notez d'abord les paiements reçus.</span> <button type="button" class="linkbtn" onclick="openGuide('emailMensuel')">Le guide pas à pas</button></div>
    ${rows.length?`<div class="card list">${rows.map(ligne).join('')}</div>`:`<div class="card empty"><p>Aucun loyer à appeler ni quittance à envoyer pour ${monthLabel(mk)}.</p></div>`}
    <p class="hint">La quittance n'est envoyée par e-mail qu'avec l'accord du locataire (article 21 de la loi du 6 juillet 1989) ; sans cet accord, la lettre de première demande le lui propose. Un e-mail ne prouve pas la réception : après un rappel sans effet, passez à la lettre recommandée.</p>`, actions:[{label:'Fermer'}]});
  m.el.querySelectorAll('[data-mois]').forEach(bt=>bt.onclick=()=>{ m.close(); openEnvoiMensuel(bt.dataset.mois); });
  m.el.querySelectorAll('[data-go]').forEach(bt=>bt.onclick=()=>{ m.close(); openApercuMensuel(bt.dataset.go, mk); });
  m.el.querySelectorAll('[data-off],[data-on]').forEach(bt=>bt.onclick=()=>{ const b=byId('baux', bt.dataset.off||bt.dataset.on); if(!b) return; if(bt.dataset.off) b.envoiMensuel='non'; else delete b.envoiMensuel; upsert('baux', b); m.close(); refresh(); openEnvoiMensuel(mk); });
  m.el.querySelectorAll('[data-em]').forEach(bt=>bt.onclick=()=>{ const b=byId('baux', bt.dataset.em); if(!b) return; let bad=false;
    (b.locataires||[]).forEach((l,i)=>{ const el=m.el.querySelector(`[name="em_${b.id}_${i}"]`); if(!el) return; const v=el.value.trim(); if(!v) return; if(!emailValide(v)){ bad=true; return; } l.email=v; });
    if(bad){ toast('Adresse e-mail incomplète : vérifiez le @ et le point.'); return; } upsert('baux', b); toast('Adresse enregistrée dans le bail.'); m.close(); refresh(); openEnvoiMensuel(mk); });
}

async function openApercuMensuel(bailId, mk){
  const b=byId('baux', bailId); const x=ctxBail(bailId); if(!b||!x) return;
  const s=situationMensuelle(b, mk); if(!s.kind && !s.envoyeLe){ toast('Rien à envoyer pour '+monthLabel(mk)+'.'); return; }
  let kind=s.kind||'normal';
  const qDispo=s.quittances.length ? s.quittances : (()=>{ const d=docMois(b,'quittance',s.prev); const l=etatMois(b, s.prev); return l&&l.paye>0.005 ? [{mois:s.prev, kind:l.reste<=0.005?'quittance':'recu', paye:l.paye, reste:l.reste}] : []; })();
  const moi=String(x.bl.email||'').trim();
  const opts=[...(s.avisDu?[{n:'jAvis', l:'Avis d\'échéance '+deMois(mk)+' (PDF)', t:'check', v:true}]:[]),
    ...qDispo.map((q,i)=>({n:'jQ'+i, l:(q.kind==='quittance'?'Quittance ':'Reçu de paiement partiel ')+deMois(q.mois)+' (PDF)'+(s.accord?'':' — accord du locataire non noté'), t:'check', v:s.accord}))];
  const m=openModal({title:'📧 E-mail à '+nomsLocataires(b), wide:true, body:`
    <p class="muted">${esc(nomBien(x.bien))} · loyer ${deMois(mk)}</p>
    ${s.envoyeLe?`<div class="infobox">Déjà envoyé par e-mail le ${fdate(jourLocal(s.envoyeLe))}. Un nouvel envoi sera gardé à part dans l'historique.</div>`:''}
    <div id="mlWarn"></div>
    ${formHtml([{n:'kind', l:'Lettre type', t:'select', v:kind, o:Object.keys(SITU_MENSUELLE).filter(k=>k==='quittance'?qDispo.length:s.avisDu).map(k=>[k, SITU_MENSUELLE[k].ic+' '+SITU_MENSUELLE[k].l+(k===s.kind?' (conseillée)':'')]), h:(SITU_MENSUELLE[kind]||{}).d}],'mk')}
    <h3 class="fsect">Pièces jointes</h3><div id="mlPj">${formHtml(opts,'mj')}</div>
    ${qDispo.length && !s.accord?`<div class="infobox warn" id="mlAcc">La quittance ne peut être envoyée par e-mail qu'avec l'<b>accord exprès</b> du locataire (article 21 de la loi du 6 juillet 1989). Sans accord, remettez-la sur papier (gratuitement).<div class="btnrow"><button class="btn btn-ghost" id="mlAccOk">Le locataire a donné son accord écrit</button><button class="btn btn-ghost" id="mlQPrint">🖨️ Imprimer la quittance</button></div></div>`:''}
    <div id="mlVoir" class="btnrow"></div>
    <h3 class="fsect">Le message</h3>
    ${formHtml([{n:'to', l:'À', t:'text', v:s.emails.join(', '), ph:'adresse@exemple.fr', h:'Plusieurs adresses : séparez-les par une virgule.'}, ...(emailValide(moi)?[{n:'cc', l:'M\'envoyer une copie ('+moi+')', t:'check', v:true}]:[]),
      {n:'objet', l:'Objet', t:'text', v:''}, {n:'corps', l:'Texte (modifiable)', t:'textarea', rows:12, v:''}],'mt')}
    <h3 class="fsect">Aperçu de l'e-mail</h3><div class="mailprev" id="mlPrev"></div>
    <h3 class="fsect">Envoyer</h3><div id="mlSend"></div>
    <div class="infobox ok" id="mlDone" hidden><b>L'e-mail est-il parti ?</b> Confirmez pour le garder dans l'historique (Courriers › Envoyés) avec les PDF.<div class="btnrow"><button class="btn btn-teal" id="mlOk">✔ Oui, il est envoyé</button><button class="btn btn-ghost" id="mlNo">Pas encore</button></div></div>`, actions:[{label:'Fermer'}]});
  const el=m.el; const $=sel=>el.querySelector(sel);
  let docs=[], fichiers=null, prepa=0;
  const choix=()=>{ const v=formValues(el); return {kind:v.kind, avis:s.avisDu && !!v.jAvis, quittances:qDispo.filter((q,i)=>!!v['jQ'+i])}; };
  const dests=()=>String($('[name=to]').value||'').split(/[,;\s]+/).map(z=>z.trim()).filter(Boolean);
  const copie=()=>{ const c=$('[name=cc]'); return c&&c.checked&&emailValide(moi) ? [moi] : []; };
  const avert=()=>{ const w=[], c=choix(); const to=dests();
    if(!to.length) w.push(['err','Aucune adresse e-mail : ajoutez celle du locataire dans « À » (elle sera gardée dans le bail).']);
    else if(to.some(e=>!emailValide(e))) w.push(['err','Adresse e-mail incomplète : '+to.filter(e=>!emailValide(e)).join(', ')]);
    if(!c.avis && !c.quittances.length) w.push(['err','Aucune pièce jointe cochée.']);
    if(c.avis && /virement/i.test(b.modePaiement||'virement') && !String(b.iban||x.bl.iban||'').trim()) w.push(['warn','Votre IBAN n\'est pas renseigné (bail ou fiche bailleur) : le locataire ne saura pas où virer le loyer.', 'iban']);
    const manq=[...(c.avis?mentionsManquantes('avis_echeance', x):[]), ...(c.quittances.length?mentionsManquantes('quittance', x):[])].filter(z=>z.obl).filter((z,i,a)=>a.findIndex(y=>y.l===z.l)===i);
    if(manq.length) w.push(['warn','Mentions obligatoires laissées en blanc : '+manq.map(z=>z.l).join(', ')+'. Complétez la fiche bailleur ou le bail, puis rouvrez cet aperçu.']);
    if(s.reserve) w.push(['warn','Procédure en cours : le délai du commandement a expiré le '+fdate(s.reserve.ep.fin)+'. L\'avis et les reçus appellent une indemnité d\'occupation, sous toutes réserves, pour ne pas laisser croire que vous renoncez à la clause résolutoire. N\'envoyez pas de rappel d\'impayé : la suite passe par votre avocat ou l\'étude.']);
    if(c.kind==='relance' && s.reserve) w.push(['err','Pas de rappel d\'impayé pendant la procédure : choisissez « Avis d\'échéance ».']);
    if(c.kind==='relance' && s.escalade) w.push(['warn','Un e-mail ne prouve pas que le locataire l\'a reçu. '+(s.relances?'Un rappel est déjà resté sans effet : ':'Plusieurs mois sont dus : ')+'adressez la relance écrite par lettre recommandée avec avis de réception, puis, si rien ne bouge, la mise en demeure et le commandement de payer.', 'relance']);
    if(c.kind==='relance' && (b.garants||[]).some(g=>g.type==='personne')) w.push(['info','Une personne s\'est portée caution : elle doit être informée du premier incident de paiement.', 'caution']);
    if(c.kind!=='relance' && s.arr>0.005 && !s.reserve) w.push(['warn','Des sommes restent dues ('+eur(s.arr)+') : la lettre « Rappel d\'impayé » est conseillée.']);
    if(!emailValide(moi)) w.push(['info','Votre adresse e-mail n\'est pas notée dans votre fiche bailleur : le locataire pourra quand même vous répondre, mais vous ne recevrez pas de copie.']);
    $('#mlWarn').innerHTML=w.map(([n,t,k])=>`<div class="infobox ${n==='err'?'warn':n==='info'?'':'warn'}">${esc(t)}${k==='relance'?' <button class="btn btn-sm btn-ghost" data-doc="relance">Relance écrite</button><button class="btn btn-sm btn-ghost" data-doc="mise_en_demeure">Mise en demeure</button>':''}${k==='caution'?' <button class="btn btn-sm btn-ghost" data-doc="info_caution">Lettre à la caution</button>':''}</div>`).join('');
    $('#mlWarn').querySelectorAll('[data-doc]').forEach(bt=>bt.onclick=()=>{ m.close(); openDoc(bt.dataset.doc, bailId); });
    return !w.some(z=>z[0]==='err'); };
  const pjNoms=()=>docs.map(d=>{ const def=DOCS[d.type]; return def.l+((d.data||{}).mois?' '+monthLabel(d.data.mois):'')+(d.type==='quittance'&&(d.data||{}).complet===false?' (reçu partiel)':''); });
  const texte=()=>{ const c=choix(); const t=lettreMensuelle(x, s, c); const h=habillerMail(x, t, {pj:pjNoms().join(', ')+' (PDF)', ref:docs.map(d=>d.ref).join(', ')}); $('[name=objet]').value=h.o; $('[name=corps]').value=h.c; };
  const apercu=()=>{ const to=dests(); $('#mlPrev').innerHTML=`<div class="mphead"><div><span>De</span>${esc(emailValide(moi)?nomBailleur(x.bl)+' <'+moi+'>':nomBailleur(x.bl)+' (votre messagerie)')}</div><div><span>À</span>${esc(to.join(', ')||'—')}</div>${copie().length?`<div><span>Cc</span>${esc(moi)}</div>`:''}<div><span>Objet</span><b>${esc($('[name=objet]').value)}</b></div></div>
      <div class="mpbody">${esc($('[name=corps]').value)}</div><div class="mppj">${docs.map((d,i)=>`<button type="button" class="chip" data-voir="${i}">📎 ${esc(docFileName(d))}</button>`).join('')}</div>`;
    $('#mlPrev').querySelectorAll('[data-voir]').forEach(bt=>bt.onclick=()=>previewDoc(docs[+bt.dataset.voir].html, DOCS[docs[+bt.dataset.voir].type].l));
    $('#mlVoir').innerHTML=docs.map((d,i)=>`<button type="button" class="btn btn-ghost btn-sm" data-voir2="${i}">👁️ Voir ${esc(pjNoms()[i])}</button>`).join('');
    $('#mlVoir').querySelectorAll('[data-voir2]').forEach(bt=>bt.onclick=()=>previewDoc(docs[+bt.dataset.voir2].html, DOCS[docs[+bt.dataset.voir2].type].l)); };
  const preparerPdf=async()=>{ const n=++prepa; fichiers=null; majBoutons();
    try{ const f=[]; for(const d of docs){ const bl=await pdfBlob(d.html, pdfMeta(d)); f.push(new File([bl], docFileName(d), {type:'application/pdf'})); } if(n===prepa){ fichiers=f; majBoutons(); } }
    catch(e){ console.error(e); if(n===prepa){ fichiers=false; majBoutons(); } } };
  const mobile=isMobile();
  const majBoutons=()=>{ const pret=fichiers&&fichiers.length; const etat=fichiers===null?'<span class="small">Préparation des PDF…</span>':fichiers===false?'<span class="small neg">PDF impossible sur cet appareil : utilisez « Voir » puis Imprimer › Enregistrer en PDF.</span>':'<span class="small okc">✔ '+plural(fichiers.length,'PDF prêt','PDF prêts')+'</span>';
    $('#mlSend').innerHTML = mobile ? `${etat}<div class="btnrow"><button class="btn btn-teal" id="mlShare" ${pret?'':'disabled'}>📤 Envoyer avec les PDF (Mail, Gmail…)</button><button class="btn btn-ghost" id="mlCopyTo">Copier l'adresse</button><button class="btn btn-ghost" id="mlCopyObj">Copier l'objet</button></div>
        <ol class="steps small"><li>Touchez « Copier l'adresse ».</li><li>Touchez « Envoyer avec les PDF », puis choisissez <b>Mail</b> (ou Gmail, Outlook) : le texte et les PDF sont déjà dans le message.</li><li>Collez l'adresse dans « À », vérifiez l'objet (bouton « Copier l'objet » si besoin), puis envoyez.</li><li>Revenez ici et confirmez l'envoi.</li></ol>`
      : `${etat}<div class="btnrow"><button class="btn btn-teal" id="mlEml" ${pret?'':'disabled'}>📨 Ouvrir l'e-mail prêt, PDF joints (Outlook, Thunderbird, Courrier)</button><button class="btn btn-ghost" id="mlWeb" ${pret?'':'disabled'}>🌐 Gmail, Yahoo, webmail…</button><button class="btn btn-ghost" id="mlCopy">📋 Copier le texte</button></div>
        <p class="hint"><b>Outlook, Thunderbird ou Courrier</b> : l'appli télécharge un fichier « .eml » ; ouvrez-le (double-clic) : l'e-mail s'ouvre avec le destinataire, l'objet, le texte et les PDF joints. Dans Thunderbird, choisissez « Modifier comme nouveau message ».<br><b>Messagerie en ligne</b> (Gmail, Yahoo, Orange…) : l'appli télécharge les PDF et ouvre un nouveau message prérempli ; ajoutez-y les PDF téléchargés (trombone).</p>`;
    const bind=(id,fn)=>{ const z=$(id); if(z) z.onclick=fn; };
    bind('#mlShare', async()=>{ if(!avert()) return; try{ if(navigator.canShare && !navigator.canShare({files:fichiers})) throw new Error('share');
        await navigator.share({files:fichiers, title:$('[name=objet]').value, text:$('[name=corps]').value}); fini('partage'); }
      catch(e){ if(e&&e.name==='AbortError') return; toast('Le partage de fichiers n\'est pas disponible : les PDF sont téléchargés, joignez-les à votre e-mail.', 6000); fichiers.forEach(f=>downloadBlob(f, f.name)); mailto(); fini('mailto'); } });
    bind('#mlCopyTo', ()=>copier(dests().join(', '), 'Adresse copiée.'));
    bind('#mlCopyObj', ()=>copier($('[name=objet]').value, 'Objet copié.'));
    bind('#mlEml', async()=>{ if(!avert()) return; const pieces=[]; for(const f of fichiers) pieces.push({nom:f.name, bytes:new Uint8Array(await f.arrayBuffer())});
      const eml=emlMessage({from:expediteurMail(x.bl), to:dests(), cc:copie(), objet:$('[name=objet]').value, corps:$('[name=corps]').value, pieces});
      downloadBlob(new Blob([eml], {type:'message/rfc822'}), slug('loyer '+mk+' '+(x.loc.nom||''))+'.eml'); fini('eml'); });
    bind('#mlWeb', ()=>{ if(!avert()) return; fichiers.forEach(f=>downloadBlob(f, f.name)); mailto(); fini('webmail'); });
    bind('#mlCopy', ()=>copier('Objet : '+$('[name=objet]').value+'\n\n'+$('[name=corps]').value, 'Texte copié : collez-le dans votre messagerie.')); };
  const copier=async(t,msg)=>{ try{ await navigator.clipboard.writeText(t); toast(msg); }catch(e){ prompt('Copiez ce texte :', t); } };
  const mailto=()=>{ const cc=copie(); location.href='mailto:'+encodeURIComponent(dests().join(','))+'?'+(cc.length?'cc='+encodeURIComponent(cc.join(','))+'&':'')+'subject='+encodeURIComponent($('[name=objet]').value)+'&body='+encodeURIComponent($('[name=corps]').value); };
  let canal='';
  const fini=c=>{ canal=c; const d=$('#mlDone'); d.hidden=false; d.scrollIntoView({behavior:'smooth', block:'center'}); };
  const reconstruire=()=>{ docs=docsMensuels(x, s, choix()); texte(); apercu(); avert(); preparerPdf(); };
  $('[name=kind]').onchange=()=>{ const h=el.querySelector('[data-fname=kind] .hint'); if(h) h.textContent=(SITU_MENSUELLE[$('[name=kind]').value]||{}).d||''; texte(); apercu(); avert(); };
  $('#mlPj').addEventListener('change', reconstruire);
  ['[name=objet]','[name=corps]','[name=to]'].forEach(z=>$(z).addEventListener('input', ()=>{ apercu(); }));
  $('[name=to]').addEventListener('change', avert); const cc=$('[name=cc]'); if(cc) cc.onchange=apercu;
  const acc=$('#mlAccOk'); if(acc) acc.onclick=()=>{ b.accordDemat=true; b.accordDematLe=todayISO(); upsert('baux', b); toast('Accord noté sur le bail.'); m.close(); openApercuMensuel(bailId, mk); };
  const qp=$('#mlQPrint'); if(qp) qp.onclick=()=>{ const q=qDispo[qDispo.length-1]; const d=docMensuel(x, 'quittance', q.mois, {apl:b.aplTiersPayant?num(b.aplMontant):''}); delete d._nouveau; journaliserEnvoi(d, 'print'); printHtml(d.html); };
  $('#mlNo').onclick=()=>{ $('#mlDone').hidden=true; };
  $('#mlOk').onclick=()=>{ const to=dests(); const c=choix();
    // l'adresse saisie ici est gardée dans le bail
    if(to.length && !emailsBail(b).length && emailValide(to[0]) && b.locataires && b.locataires[0]){ b.locataires[0].email=to[0]; upsert('baux', b); }
    enregistrerCourriel(docs, {to:to.join(', '), cc:copie().join(', '), objet:$('[name=objet]').value, corps:$('[name=corps]').value, situation:c.kind, mois:mk, canal});
    toast('E-mail gardé dans Courriers › Envoyés.', 4000); m.close(); refresh(); openEnvoiMensuel(mk); };
  if(!s.accord) qDispo.forEach((q,i)=>{ const c=$(`[name=jQ${i}]`); if(c) c.disabled=true; });
  reconstruire();
}

/* Un e-mail gardé dans l'historique : texte exact, destinataires, pièces jointes */
function openCourriel(cid){
  const c=courrielsTous().find(z=>z.id===cid); if(!c) return; const b=byId('baux', c.bailId);
  const m=openModal({title:'📨 E-mail du '+fdate(jourLocal(c.date)), wide:true, body:`
    <div class="mailprev"><div class="mphead"><div><span>Envoyé le</span>${fdate(jourLocal(c.date))} à ${new Date(c.date).toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'})}${c.canal?' <span class="small">('+esc({partage:'partage depuis le téléphone', eml:'e-mail préparé avec les PDF', webmail:'messagerie en ligne', mailto:'messagerie', mail:'messagerie'}[c.canal]||c.canal)+')</span>':''}</div><div><span>À</span>${esc(c.to||'—')}</div>${c.cc?`<div><span>Cc</span>${esc(c.cc)}</div>`:''}<div><span>Objet</span><b>${esc(c.objet||'')}</b></div>${c.situation&&SITU_MENSUELLE[c.situation]?`<div><span>Lettre</span>${esc(SITU_MENSUELLE[c.situation].l)}</div>`:''}</div>
    <div class="mpbody">${esc(c.corps||'')}</div><div class="mppj">${(c.pj||[]).map(p=>`<button type="button" class="chip" data-doc="${p.docId}">📎 ${esc(p.nom||p.ref)}</button>`).join('')}</div></div>
    <p class="hint">Cet e-mail et ses pièces sont gardés dans l'appli et dans vos copies de sécurité. L'envoi a été confirmé par vous : gardez aussi le message dans le dossier « Envoyés » de votre messagerie.</p>`,
    actions:[{label:'Fermer'},{label:'💾 Archiver (.eml)', cls:'btn-ghost', onClick:async()=>{ try{ const pieces=[]; for(const p of (c.pj||[])){ const d=byId('docs', p.docId); if(!d) continue; const bl=await pdfBlob(await renderDocHtml(d), pdfMeta(d)); pieces.push({nom:p.nom, bytes:new Uint8Array(await bl.arrayBuffer())}); }
        const eml=emlMessage({brouillon:false, date:c.date, from:expediteurMail(b?bailleurDe(b):{}), to:String(c.to||'').split(/,\s*/).filter(Boolean), cc:String(c.cc||'').split(/,\s*/).filter(Boolean), objet:c.objet, corps:c.corps, pieces});
        downloadBlob(new Blob([eml], {type:'message/rfc822'}), jourLocal(c.date)+'-'+slug(c.objet||'email').slice(0,40)+'.eml'); }catch(e){ console.error(e); toast('Archive impossible sur cet appareil.'); } return false; }}]});
  m.el.querySelectorAll('[data-doc]').forEach(bt=>bt.onclick=()=>openEnvoi(bt.dataset.doc));
}
/* Onglet « Envoyés » de Courriers : tout ce qui est parti, du plus récent au plus ancien */
function envoyesHtml(a, bailId){
  const L=[];
  STATE.docs.forEach(d=>{ if(bailId && d.bailId!==bailId) return; const vus={};
    (d.envois||[]).forEach(e=>{ if(!CANAUX_ENVOI.includes(e.canal) && e.canal!=='print') return; if(e.cid){ if(vus[e.cid]) return; vus[e.cid]=1; } L.push({date:e.date, canal:e.canal, detail:e.detail, cid:e.cid, doc:d}); }); });
  const dedup={}; const lignes=L.filter(z=>!z.cid || !dedup[z.cid] && (dedup[z.cid]=1)).sort((p,q)=>String(q.date).localeCompare(String(p.date)));
  const baux=STATE.baux.filter(b=>STATE.docs.some(d=>d.bailId===b.id && (d.envois||[]).length));
  const lab={mail:'E-mail',lrar:'Recommandé AR',simple:'Courrier simple',main:'Remis en main propre',cj:'Signifié',print:'Imprimé'};
  a.innerHTML=`${baux.length>1?`<div class="field inline"><label>Locataire</label><select id="envF"><option value="">Tous</option>${baux.map(b=>`<option value="${b.id}" ${b.id===bailId?'selected':''}>${esc(nomsLocataires(b))} — ${esc(nomBien(bienDe(b)))}</option>`).join('')}</select></div>`:''}
    <div class="btnrow"><button class="btn btn-teal" onclick="openEnvoiMensuel()">📧 Envoyer les avis et quittances du mois</button></div>
    ${lignes.length?`<div class="card list">${lignes.slice(0,300).map(z=>{ const def=DOCS[z.doc.type]||{l:z.doc.type, ic:'📄'}; const c=z.cid?(z.doc.courriels||[]).find(r=>r.id===z.cid):null; const b=byId('baux', z.doc.bailId)||(ctxBail(z.doc.bailId)||{}).bail;
      return `<div class="lrow" ${c?`data-cid="${c.id}"`:`data-doc="${z.doc.id}"`} style="cursor:pointer"><div class="lmain"><b>${c?esc(c.objet||def.l):esc(def.l+((z.doc.data||{}).mois?' — '+monthLabel(z.doc.data.mois):''))}</b><span>${b?esc(nomsLocataires(b))+' · ':''}${esc(lab[z.canal]||z.canal)}${z.detail?' · '+esc(z.detail):''}${c&&c.pj&&c.pj.length>1?' · '+c.pj.length+' pièces jointes':''}</span></div><div class="lamt">${fdateCourt(jourLocal(z.date))}</div></div>`; }).join('')}</div>`
      :'<div class="card empty"><div class="ic">📭</div><p>Aucun courrier envoyé pour l\'instant. Chaque e-mail, courrier ou remise que vous notez apparaît ici, avec le texte envoyé.</p></div>'}
    <p class="hint">Tout est gardé dans l'appli et dans vos copies de sécurité (Réglages › Sauvegarde).</p>`;
  const f=a.querySelector('#envF'); if(f) f.onchange=()=>go('courriers',{vue:'envoyes', bail:f.value||undefined});
  a.querySelectorAll('[data-cid]').forEach(r=>r.onclick=()=>openCourriel(r.dataset.cid));
  a.querySelectorAll('.lrow[data-doc]').forEach(r=>r.onclick=()=>openEnvoi(r.dataset.doc));
}
