/* =====================================================================================
   ENVOI DES DOCUMENTS — impression, PDF, e-mail (partage avec pièce jointe sur téléphone,
   messagerie pré-remplie sur ordinateur), courrier simple / recommandé, remise en main
   propre. Chaque envoi est consigné dans le journal du document (preuve et suivi).
   ===================================================================================== */
let _pdfLib=null;
function loadPdfLib(){
  if(_pdfLib) return _pdfLib;
  _pdfLib = new Promise((res,rej)=>{ const s=document.createElement('script'); s.src='js/vendor/html2pdf.bundle.min.js'; s.onload=()=>res(window.html2pdf); s.onerror=()=>{ _pdfLib=null; rej(new Error('pdf')); }; document.head.appendChild(s); });
  return _pdfLib;
}
async function renderDocHtml(doc){
  if(doc.html) return doc.html;
  const def=DOCS[doc.type]; const x=ctxBail(doc.bailId);
  if(!def || !x) return '<div class="docsheet"><p>Document introuvable.</p></div>';
  try{ x._ref=doc.ref; return def.gen(x, doc.data||{}); }catch(e){ console.error(e); return '<div class="docsheet"><p>Ce document ne peut pas être affiché.</p></div>'; }
}
/* Pied de page repris sur chaque page : bailleur, logement, référence, pagination, paraphes (bail, actes). */
function piedDoc(root){
  const p=root && root.querySelector('.pied-data'); if(!p) return null;
  return {g:p.dataset.g||'', d:p.dataset.d||'', paraphe:!!p.dataset.paraphe};
}
function cssChaine(s){ return '"'+String(s||'').replace(/\\/g,'\\\\').replace(/"/g,'\\"').replace(/\n/g,' ')+'"'; }
async function printHtml(html){
  const pa=document.getElementById('printArea'); pa.innerHTML=html; await hydratePhotos(pa);
  const p=piedDoc(pa); let st=document.getElementById('printPied');
  if(!st){ st=document.createElement('style'); st.id='printPied'; document.head.appendChild(st); }
  const box='font-family:"Palatino Linotype",Palatino,Georgia,serif;font-size:7.5pt;color:#6b6f74;';
  st.textContent = p ? `@page{margin:14mm 12mm 17mm;
    @bottom-left{content:${cssChaine(p.g)} "\\A" ${cssChaine(p.d)};white-space:pre;${box}text-align:left;vertical-align:top;padding-top:3mm}
    ${p.paraphe?`@bottom-center{content:"Paraphes : ______  ______";${box}vertical-align:top;padding-top:3mm;white-space:nowrap}`:''}
    @bottom-right{content:"Page " counter(page) " / " counter(pages);${box}text-align:right;vertical-align:top;padding-top:3mm}}` : '';
  setTimeout(()=>window.print(), 150);
}
async function pdfBlob(html, meta){
  const lib=await loadPdfLib();
  const host=document.createElement('div'); host.className='pdfhost'; host.innerHTML='<div class="pdfwrap">'+html+'</div>'; document.body.appendChild(host);
  await hydratePhotos(host);
  const p=piedDoc(host);
  try{
    return await lib().set({ margin:[12,12,17,12], image:{type:'jpeg', quality:0.85}, html2canvas:{scale:1.6, useCORS:true, backgroundColor:'#ffffff'},
      jsPDF:{unit:'mm', format:'a4', orientation:'portrait', compress:true}, pagebreak:{mode:['css','legacy'], before:['.copie-coloc','.copie-conjoint','.saut-page'], avoid:['tr','.sigrow','.photobox','h2','h3','.cartouche','.q-sign','.l-sign']} })
      .from(host.firstElementChild).toPdf().get('pdf').then(pdf=>{ if(p) piedPdf(pdf, p); if(meta) pdf.setProperties(Object.assign({creator:'Clef en Main'}, meta)); }).outputPdf('blob');
  } finally { host.remove(); }
}
function piedPdf(pdf, p){
  const n=pdf.internal.getNumberOfPages(), W=pdf.internal.pageSize.getWidth(), H=pdf.internal.pageSize.getHeight();
  const net=s=>String(s||'').replace(/[‘’]/g,"'").replace(/[“”]/g,'"').replace(/…/g,'...').replace(/[^\x00-\xFFŒœ€]/g,'');
  for(let i=1;i<=n;i++){
    pdf.setPage(i);
    pdf.setDrawColor(156,124,74); pdf.setLineWidth(0.2); pdf.line(12, H-13.5, W-12, H-13.5);
    pdf.setFont('times','normal'); pdf.setFontSize(7); pdf.setTextColor(107,111,116);
    const g=pdf.splitTextToSize(net(p.g), W-24-40)[0]||'', d=pdf.splitTextToSize(net(p.d), W-24-40)[0]||'';
    pdf.text(g, 12, H-10); pdf.text(d, 12, H-7);
    pdf.text('Page '+i+' / '+n, W-12, H-10, {align:'right'});
    if(p.paraphe){ pdf.text('Paraphes :', W-12-38, H-7); pdf.line(W-12-24, H-7, W-12, H-7); }
  }
}
// Nom de pièce jointe lisible et triable : date, nature, locataire, logement (ex. 2026-11-quittance-loyer-testeur-24-rue-paul-bert.pdf)
function docFileName(doc){
  const def=DOCS[doc.type]||{l:'document'}; const x=ctxBail(doc.bailId);
  const quand=doc.data&&doc.data.mois?doc.data.mois:(doc.createdAt||todayISO());
  const qui=x?slug((x.locs[0]||{}).nom||nomsLocataires(x.bail)).slice(0,20):'';
  const ou=x?slug(x.bien.adresse||'').slice(0,24):'';
  return [quand, slug(def.l).slice(0,32), qui, ou].filter(Boolean).join('-')+'.pdf';
}
// Propriétés du PDF (visibles dans le lecteur et la messagerie du locataire)
function pdfMeta(doc){
  const def=DOCS[doc.type]||{l:'Document'}; const x=ctxBail(doc.bailId); if(!x) return {title:def.l};
  return { title:def.l+(doc.data&&doc.data.mois?' — '+MOIS[+doc.data.mois.slice(5,7)-1]+' '+doc.data.mois.slice(0,4):'')+' — '+nomsLocataires(x.bail),
    subject:'Logement : '+adresseBien(x.bien)+(doc.ref?' — Réf. '+doc.ref:''), author:nomBailleur(x.bl), keywords:['bail', x.bail.ref||'', doc.ref||''].filter(Boolean).join(', ') };
}
function journaliserEnvoi(doc, canal, detail){
  doc.envois=doc.envois||[]; doc.envois.push({date:new Date().toISOString(), canal, detail:detail||''});
  // révision du loyer : appliquée dès que la lettre est réellement envoyée ou remise
  if(doc.type==='revision_irl' && doc.data && doc.data.enAttente && !doc.data.applique && ['mail','lrar','simple','main','cj'].includes(canal)){
    const b=byId('baux', doc.bailId); const t=todayISO(); const effet = (doc.data.effet>=t && !doc.data.enRetard) ? doc.data.effet : [doc.data.effet||t, effetRevisionTardive(t)].sort().pop();
    if(b){ appliquerRevision(b, doc.data, effet); toast('Nouveau loyer de '+eur(doc.data.nouveau)+' appliqué à partir du '+fdate(effet)+'.', 4500); }
  }
  upsert('docs', doc);
}
/* Date de réception d'un acte dont le délai court à réception (congé du bailleur) */
function noterReception(doc, date){
  const def=DOCS[doc.type]; const x=ctxBail(doc.bailId); if(!def||!def.recu||!x) return null;
  doc.recuLe=date; doc.envois=doc.envois||[]; doc.envois.push({date:new Date().toISOString(), canal:'recu', detail:'reçu par le locataire le '+fdateCourt(date)}); upsert('docs', doc);
  const r=def.recu(x, doc, date)||{}; if(r.msg) toast(r.msg, r.ok?4500:9000); return r;
}
/* Réception par destinataire (audit H1) : chaque locataire et le conjoint connu reçoivent leur exemplaire ;
   le délai court de la dernière réception. Pli avisé et non réclamé (H2) : il ne vaut pas réception. */
function destinatairesDoc(doc){ const b=byId('baux', doc.bailId); const def=DOCS[doc.type]||{}; return b && def.recu ? destinatairesActe(b) : []; }
function noterNonReclame(doc, nom){
  doc.envois=doc.envois||[]; doc.envois.push({date:new Date().toISOString(), canal:'nonreclame', detail:(nom?nom+' : ':'')+'pli avisé et non réclamé'});
  if(nom){ doc.recus=Object.assign({}, doc.recus||{}); if(!(doc.recus[nom]&&doc.recus[nom].date)) doc.recus[nom]={nonReclame:true}; }
  upsert('docs', doc); return {ok:false, attente:[nom].filter(Boolean), nonReclame:[nom]};
}
function noterReceptions(doc, liste){
  const noms=destinatairesDoc(doc); liste=liste||[];
  if(noms.length<=1){ const r=liste.find(z=>z.date); if(r) return noterReception(doc, r.date); if(liste.some(z=>z.nonReclame)) return noterNonReclame(doc, noms[0]||''); return null; }
  doc.recus=Object.assign({}, doc.recus||{}); doc.envois=doc.envois||[];
  liste.forEach(z=>{ if(!noms.includes(z.nom)) return;
    if(z.date){ doc.recus[z.nom]={date:z.date, mode:z.mode||''}; doc.envois.push({date:new Date().toISOString(), canal:'recu', detail:z.nom+' : reçu le '+fdateCourt(z.date)+(z.mode?' ('+z.mode+')':'')}); }
    else if(z.nonReclame && !(doc.recus[z.nom]&&doc.recus[z.nom].date)){ doc.recus[z.nom]={nonReclame:true}; doc.envois.push({date:new Date().toISOString(), canal:'nonreclame', detail:z.nom+' : pli avisé et non réclamé'}); } });
  const manque=noms.filter(n=>!(doc.recus[n]&&doc.recus[n].date));
  if(!manque.length) return noterReception(doc, noms.map(n=>doc.recus[n].date).sort().pop());
  upsert('docs', doc); return {ok:false, attente:manque, nonReclame:manque.filter(n=>doc.recus[n]&&doc.recus[n].nonReclame)};
}
function conseilNonReclame(doc){
  const x=ctxBail(doc.bailId); if(!x) return ''; const cg=doc.type==='conge_bailleur' && x.bail.congeBailleur; const t=todayISO();
  return 'Un pli recommandé avisé et non réclamé <b>ne vaut pas réception</b> : le délai ne court pas contre ce destinataire.'
    +(cg&&cg.limite?' Le congé doit être reçu au plus tard le <b>'+fdate(cg.limite)+'</b>'+(t<=cg.limite?' (reste '+plural(diffDays(t,cg.limite),'jour')+').':' : cette date est passée.'):'')
    +' Faites signifier l\'acte par un commissaire de justice : la signification vaut même en l\'absence du destinataire (remise à domicile ou à l\'étude, avec avis de passage).';
}
/* Acte signifié par un commissaire de justice (H3) : la date de l'acte vaut date de réception */
const REMISES={personne:'à personne', domicile:'à domicile', etude:'à l\'étude (avis de passage)', pv659:'procès-verbal de recherches (article 659 du code de procédure civile)'};
function noterSignification(doc, v){
  const noms=destinatairesDoc(doc); const un=v.qui && v.qui!=='tous';
  journaliserEnvoi(doc, 'cj', ['acte du '+fdateCourt(v.date), REMISES[v.remise]||'', un?v.qui:'', v.etude||'', v.refActe?'réf. '+v.refActe:''].filter(Boolean).join(', '));
  const def=DOCS[doc.type]; if(!def || !def.recu) return null;
  if(noms.length>1) return noterReceptions(doc, (un?[v.qui]:noms).map(n=>({nom:n, date:v.date, mode:'signifié'})));
  return noterReception(doc, v.date);
}
/* une lettre de révision préparée à l'avance est remise à la date du jour avant l'envoi (pas d'effet rétroactif) */
function actualiserRevision(doc){
  const d=doc.data||{}; if(doc.type!=='revision_irl' || !d.enAttente || d.applique) return;
  const t=todayISO(); if((d.dateLettre||doc.createdAt)>=t) return;
  if(d.effet<t || d.enRetard){ const e=effetRevisionTardive(t); if(!(d.effet>=e)) d.effet=e; d.enRetard=true; }
  d.dateLettre=t; const x=ctxBail(doc.bailId); if(x){ x._ref=doc.ref; doc.html=DOCS.revision_irl.gen(x,d); upsert('docs', doc); }
}
const isMobile = ()=>/Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.maxTouchPoints>1 && /Macintosh/.test(navigator.userAgent));

/* E-mails : signature complète du bailleur et rappel du logement, du bail et de la pièce jointe. */
function signatureMail(bl){
  bl=bl||{};
  return [nomBailleur(bl), qualiteBailleur(bl), estSociete(bl)&&bl.representant?'Représentée par '+bl.representant:'', adresseBailleur(bl), [bl.tel?'Tél. '+bl.tel:'', bl.email||''].filter(Boolean).join(' · ')].filter(s=>s&&s!=='—').join('\n');
}
function referenceMail(x, o){
  o=o||{}; const b=x.bail||{}, T=TYPES_BAIL[b.type]||{l:'Bail'};
  return ['———', x.bien?'Logement loué : '+adresseLogementComplete(x.bien):'', b.locataires&&b.locataires.length?'Locataire'+(b.locataires.length>1?'s':'')+' : '+nomsLocataires(b):'',
    b.dateDebut?T.l+' du '+fdate(b.dateDebut)+(b.ref?' (réf. '+b.ref+')':''):'', o.pj?'Pièce jointe : '+o.pj+(o.ref?' (réf. '+o.ref+')':''):''].filter(Boolean).join('\n');
}
function habillerMail(x, t, o){
  const nom=nomBailleur(x.bl); let c=String(t.c||'').replace(/\s+$/,'');
  if(c.endsWith('\n'+nom)) c=c.slice(0, c.length-nom.length).replace(/\s+$/,'');
  c+='\n\n'+signatureMail(x.bl)+'\n\n'+referenceMail(x, o);
  let objet=String(t.o||''); const court=x.bien?adresseBien(x.bien,true):'';
  if(court && !objet.includes(court)) objet+=' — '+court+(x.bien.ville?', '+x.bien.ville:'');
  return {o:objet, c};
}
/* Fenêtre « Envoyer » d'un document enregistré */
const LETTRES_DATABLES=['relance','mise_en_demeure','info_caution','signalement_caf','demande_assurance','troubles_voisinage','manquement','avis_travaux','visites','reponse_travaux','demande_justificatif','mandat_commissaire','constat_edl'];
function lettreAncienne(doc){ return LETTRES_DATABLES.includes(doc.type) && doc.createdAt && addDays(doc.createdAt, 7)<todayISO() && !(doc.envois||[]).some(e=>['mail','lrar','simple','main','cj'].includes(e.canal)); }
async function openEnvoi(docId){
  const doc=byId('docs', docId); if(!doc) return;
  try{ actualiserRevision(doc); }catch(e){ console.error(e); }
  const def=DOCS[doc.type]||{l:'Document'}; const x=ctxBail(doc.bailId); if(!x) return;
  const mailTpl0 = def.mail ? def.mail(x, doc.data||{}) : {o:def.l, c:`Bonjour,\n\nVous trouverez ci-joint : ${def.l.toLowerCase()}.\n\nBien cordialement,\n${nomBailleur(x.bl)}`};
  const mailTpl = habillerMail(x, mailTpl0, {pj:def.l, ref:doc.ref});
  const destMail = doc.data && doc.data.destEmail || (x.locs.concat(doc.data && doc.data.copieSortis && typeof solidairesSortis==='function' ? solidairesSortis(x.bail) : []).map(l=>l.email).filter(Boolean).join(','));
  const conseil = (doc.data&&doc.data.envoi) || def.envoi || 'mail';
  const aSigner=['contrat_bail','acte_caution'].includes(doc.type);
  const noms=destinatairesDoc(doc); const multi=noms.length>1; const nonRecl=!doc.recuLe && (doc.envois||[]).some(e=>e.canal==='nonreclame');
  const journal = (doc.envois||[]).map(e=>`<li>${fdateCourt(jourLocal(e.date))} — ${esc({mail:'E-mail',lrar:'Recommandé AR',simple:'Courrier simple',main:'Remis en main propre',pdf:'PDF téléchargé',print:'Imprimé',cj:'Signifié par commissaire de justice',recu:'Réception',nonreclame:'Pli non réclamé'}[e.canal]||e.canal)}${e.detail?' : '+esc(e.detail):''}</li>`).join('');
  const m=openModal({ title: def.ic+' '+def.l, wide:true, body:`
    <p class="muted">${esc(nomsLocataires(x.bail))} — ${esc(nomBien(x.bien))} · créé le ${fdate(doc.createdAt)}${doc.ref?' · réf. '+esc(doc.ref):''}</p>
    ${conseil==='lrar'?`<div class="infobox warn">Pour ce document, <b>la lettre recommandée avec accusé de réception</b> (ou la remise en main propre contre signature) est conseillée : elle prouve la date de réception. L'e-mail seul ne suffit pas en cas de litige.</div>`:''}
    <div class="sendgrid">
      <button class="sendtile" data-s="view"><span>👁️</span><b>Voir</b><small>Aperçu à l'écran</small></button>
      <button class="sendtile" data-s="print"><span>🖨️</span><b>Imprimer</b><small>ou « Enregistrer en PDF »</small></button>
      <button class="sendtile" data-s="pdf"><span>📄</span><b>PDF</b><small>Télécharger le fichier</small></button>
      <button class="sendtile" data-s="mail"><span>📧</span><b>Par e-mail</b><small>${isMobile()?'Avec le PDF en pièce jointe':'Ouvre votre messagerie'}</small></button>
      ${aSigner?'':`<button class="sendtile" data-s="poste"><span>📮</span><b>Par courrier</b><small>Simple ou recommandé</small></button>
      <button class="sendtile" data-s="main"><span>✋</span><b>En main propre</b><small>Contre signature</small></button>
      <button class="sendtile" data-s="cj"><span>⚖️</span><b>Signifié</b><small>Par commissaire de justice</small></button>`}
    </div>
    ${aSigner?`<div class="infobox ok" id="signBox"><b>Faire signer ${doc.type==='acte_caution'?'l\'acte de cautionnement':'le bail'}</b><ul>
      <li><b>Sur papier</b> : imprimez ${doc.type==='acte_caution'?'deux exemplaires (un pour la caution, un pour vous)':'un exemplaire par signataire (bailleur et chaque locataire) avec les annexes'} ; chacun paraphe chaque page et signe la dernière${doc.type==='acte_caution'?' ; la caution écrit elle-même la mention encadrée avant de signer':' en précédant sa signature de « Lu et approuvé »'}.</li>
      <li><b>À distance</b> : envoyez le PDF à un service de signature électronique (Yousign, Docusign…)${doc.type==='acte_caution'?' : la caution y appose elle-même la mention':''}. Un simple e-mail ou un PDF annoté ne vaut pas signature.</li>
      ${doc.type==='acte_caution'?'<li>Remettez à la caution un exemplaire du bail signé (article 22-1 de la loi du 6 juillet 1989).</li>':''}
      <li>Rangez ensuite l\'exemplaire signé (scan ou PDF signé) dans le coffre-fort.</li></ul>
      ${doc.type==='contrat_bail'&&x.bail.statut==='brouillon'?`<div class="btnrow"><button class="btn btn-teal btn-sm" id="sgDone">Le bail est signé</button></div>`:''}</div>`:''}
    ${lettreAncienne(doc)?`<div class="infobox warn" id="dateBox">Cette lettre est datée du ${fdate(doc.createdAt)} et n'a pas encore été envoyée. Une lettre datée bien avant son envoi affaiblit votre dossier (délais annoncés, montants). <button class="btn btn-sm btn-teal" id="reDate">Mettre la lettre à la date du jour</button><br><span class="small">Vérifiez ensuite le montant : il reste celui saisi à la création.</span></div>`:''}
    <div id="sendPanel"></div>
    ${def.recu&&!x.bail.express?`<div class="card" id="recuBox"><h3>Réception ${multi?'par chaque destinataire':'par le locataire'}</h3>${doc.recuLe?`<p>Reçu le <b>${fdate(doc.recuLe)}</b>${multi?' (dernière réception)':''}.</p>`:`<p class="small">${def.recuAide||'Le délai se compte à partir de la <b>réception</b> : date de signature de l\'avis de réception, de la signification par le commissaire de justice ou de la remise en main propre. Le bail ne passe en préavis qu\'une fois cette date notée.'}${multi?' Chaque destinataire a son propre exemplaire : le délai court de la <b>dernière</b> réception.':''}</p>
      ${nonRecl?`<div class="infobox warn">${conseilNonReclame(doc)}${doc.type==='conge_bailleur'?' <button class="btn btn-sm btn-teal" id="rcCj">Lettre à l\'étude : signifier le congé</button>':''}</div>`:''}
      ${(multi?noms:['']).map((n,i)=>{ const r=(doc.recus||{})[n]||{}; return r.date?`<p class="small">${esc(n)} : reçu le ${fdate(r.date)}</p>`:formHtml([{n:'recu_'+i, l:multi?'Reçu par '+n+' le':'Reçu par le locataire le', t:'date', v:'', col:2},{n:'nr_'+i, l:'Pli revenu sans avoir été retiré'+(r.nonReclame?' (déjà noté)':''), t:'check', v:false, col:2}],'rc'+i); }).join('')}
      <div class="btnrow"><button class="btn btn-teal" id="rcSave">Noter</button></div>`}</div>`:''}
    ${journal?`<h3 class="fsect">Historique des envois</h3><ul class="journal">${journal}</ul>`:''}
    ${(doc.envois||[]).some(e=>['lrar','cj','main','simple'].includes(e.canal))?`<div class="card" id="pjBox"><h3>Preuve de l'envoi</h3><p class="small">Photographiez ou scannez l'avis de réception signé, la preuve de dépôt ou l'acte du commissaire de justice : il sera rangé avec la lettre et repris dans le dossier pour l'avocat.${preuvesJointes(doc).length?' <b>'+plural(preuvesJointes(doc).length,'preuve jointe','preuves jointes')+'.</b>':''}</p><label class="btn btn-ghost">Joindre l'avis de réception (photo ou PDF)<input type="file" id="pjAr" accept="image/*,application/pdf" multiple hidden></label></div>`:''}`});
  const panel=m.el.querySelector('#sendPanel');
  const sgd=m.el.querySelector('#sgDone'); if(sgd) sgd.onclick=()=>{ m.close(); marquerSigne(doc.bailId); };
  const pja=m.el.querySelector('#pjAr'); if(pja) pja.onchange=async()=>{ if(!pja.files.length) return; await ajouterPieces(doc.bienId||x.bien.id, [...pja.files], 'preuve', doc.bailId, doc.id); m.close(); openEnvoi(doc.id); };
  const rd=m.el.querySelector('#reDate'); if(rd) rd.onclick=()=>{ try{ x._ref=doc.ref; doc.html=def.gen(x, doc.data||{}); doc.createdAt=todayISO(); upsert('docs', doc); toast('Lettre remise à la date du jour.'); m.close(); refresh(); openEnvoi(doc.id); }catch(e){ console.error(e); toast('Impossible de régénérer cette lettre.'); } };
  const rc=m.el.querySelector('#rcSave'); if(rc) rc.onclick=()=>{ const v=formValues(m.el.querySelector('#recuBox'));
    const liste=(multi?noms:['']).map((n,i)=>({nom:multi?n:(noms[0]||''), date:v['recu_'+i]||'', nonReclame:!!v['nr_'+i]})).filter(z=>z.date||z.nonReclame);
    if(!liste.length){ toast('Indiquez une date de réception, ou cochez « Pli revenu sans avoir été retiré ».'); return; }
    if(liste.some(z=>z.date>todayISO())){ toast('La date de réception ne peut pas être dans le futur.'); return; }
    const r=noterReceptions(doc, liste); m.close(); refresh();
    if(r && r.nonReclame && r.nonReclame.length){ toast('Pli non réclamé noté : il ne vaut pas réception.', 6000); openEnvoi(doc.id); }
    else if(r && r.attente && r.attente.length) toast('Réception notée. En attente : '+r.attente.join(', ')+'.', 6000); };
  const rcj=m.el.querySelector('#rcCj'); if(rcj) rcj.onclick=()=>{ m.close(); openDoc('mandat_commissaire', doc.bailId, {objet:'conge', congeDoc:doc.id}); };
  m.el.querySelectorAll('.sendtile').forEach(b=>b.onclick=async()=>{
    const s=b.dataset.s; const html=await renderDocHtml(doc);
    if(s==='view'){ return previewDoc(html, def.l); }
    if(s==='print'){ journaliserEnvoi(doc,'print'); return printHtml(html); }
    if(s==='pdf'){ toast('Préparation du PDF…'); try{ const bl=await pdfBlob(html, pdfMeta(doc)); downloadBlob(bl, docFileName(doc)); journaliserEnvoi(doc,'pdf'); }catch(e){ toast('PDF impossible ici : utilisez « Imprimer » puis « Enregistrer au format PDF ».', 5000); } return; }
    if(s==='mail'){
      panel.innerHTML = `<h3 class="fsect">E-mail</h3>${formHtml([
        {n:'to', l:'Destinataire(s)', t:'text', v:destMail, ph:'adresse@exemple.fr'},
        {n:'objet', l:'Objet', t:'text', v:mailTpl.o}, {n:'corps', l:'Message', t:'textarea', rows:8, v:mailTpl.c}],'ml')}
        <div class="btnrow">${isMobile()?'':'<button class="btn btn-teal" id="mlEml">📨 E-mail prêt avec le PDF (Outlook, Thunderbird, Courrier)</button>'}<button class="btn ${isMobile()?'btn-teal':'btn-ghost'}" id="mlSend">${isMobile()?'Partager avec le PDF':'🌐 Gmail, webmail : ouvrir ma messagerie'}</button>${isMobile()?'<button class="btn btn-ghost" id="mlTxt">Sans pièce jointe</button>':''}</div>
        <p class="hint">${isMobile()?'Choisissez Gmail, Mail, Outlook… dans la liste : le PDF est joint automatiquement. Sur iPhone, ajoutez l\'adresse du destinataire dans « À ».':'« E-mail prêt » télécharge un fichier .eml : ouvrez-le, le message s\'ouvre avec le PDF joint. Pour une messagerie en ligne, le PDF est téléchargé en même temps : ajoutez-le au message (trombone).'} Le texte envoyé est gardé dans Courriers › Envoyés.${doc.type==='quittance'?' Les quittances par e-mail nécessitent l\'accord du locataire (article 21).':''}</p>`;
      if(doc.type==='quittance' && !x.bail.express && x.bail.accordDemat!==true){
        panel.insertAdjacentHTML('afterbegin', `<div class="infobox warn" id="mlAccordBox"><b>Accord du locataire non noté.</b> La loi n'autorise l'envoi de la quittance par e-mail qu'avec l'accord exprès du locataire (article 21 de la loi du 6 juillet 1989). Sans cet accord, remettez-la imprimée ou par courrier.<div class="btnrow"><button class="btn btn-ghost" id="mlAccord">Le locataire a donné son accord écrit</button></div></div>`);
        panel.querySelector('#mlAccord').onclick=()=>{ const b=byId('baux', x.bail.id); b.accordDemat=true; b.accordDematLe=todayISO(); upsert('baux', b); x.bail.accordDemat=true; panel.querySelector('#mlAccordBox').remove(); toast('Accord noté sur le bail.'); };
      }
      const send=async(withPdf)=>{
        const v=formValues(panel);
        let ok=false;
        if(withPdf && isMobile() && navigator.canShare){
          try{ toast('Préparation du PDF…'); const bl=await pdfBlob(html, pdfMeta(doc)); const f=new File([bl], docFileName(doc), {type:'application/pdf'});
            if(navigator.canShare({files:[f]})){ await navigator.share({files:[f], title:v.objet, text:v.corps}); ok=true; } }
          catch(e){ if(e&&e.name==='AbortError') return; }
        }
        if(!ok){
          if(withPdf && !isMobile()){ try{ toast('Préparation du PDF…'); const bl=await pdfBlob(html, pdfMeta(doc)); downloadBlob(bl, docFileName(doc)); }catch(e){ toast('PDF indisponible : imprimez en PDF puis joignez-le.', 4500); } }
          location.href='mailto:'+encodeURIComponent(v.to||'')+'?subject='+encodeURIComponent(v.objet)+'&body='+encodeURIComponent(v.corps);
        }
        enregistrerCourriel([doc], {to:v.to||'', objet:v.objet, corps:v.corps, canal:withPdf?(isMobile()?'partage':'webmail'):'mailto'}); toast('Envoi noté : texte gardé dans Courriers › Envoyés.');
      };
      const eb=panel.querySelector('#mlEml'); if(eb) eb.onclick=async()=>{ const v=formValues(panel);
        try{ toast('Préparation du PDF…'); const bl=await pdfBlob(html, pdfMeta(doc)); const eml=emlMessage({from:expediteurMail(x.bl), to:String(v.to||'').split(/[,;\s]+/).filter(Boolean), objet:v.objet, corps:v.corps, pieces:[{nom:docFileName(doc), bytes:new Uint8Array(await bl.arrayBuffer())}]});
          downloadBlob(new Blob([eml], {type:'message/rfc822'}), docFileName(doc).replace(/\.pdf$/,'.eml')); enregistrerCourriel([doc], {to:v.to||'', objet:v.objet, corps:v.corps, canal:'eml'}); toast('Ouvrez le fichier .eml téléchargé : l\'e-mail est prêt, PDF joint.', 6000); }
        catch(e){ console.error(e); toast('PDF indisponible ici : utilisez « Imprimer » puis « Enregistrer en PDF ».', 5000); } };
      panel.querySelector('#mlSend').onclick=()=>send(true);
      const t=panel.querySelector('#mlTxt'); if(t) t.onclick=()=>send(false);
      return;
    }
    if(s==='poste'){
      panel.innerHTML = `<h3 class="fsect">Envoi par la Poste</h3>
        <ol class="steps"><li>Imprimez le document (bouton ci-dessous) — l'adresse est placée pour une <b>enveloppe à fenêtre</b> (format DL, 110 × 220 mm).</li>
        <li>Signez-le et gardez une copie.</li>
        <li>Recommandé avec AR : au bureau de poste, ou en ligne sans vous déplacer (<a href="https://www.laposte.fr/lettre-recommandee-en-ligne" target="_blank" rel="noopener">lettre recommandée en ligne de La Poste</a> : vous déposez le PDF, La Poste imprime et distribue).</li>
        <li>Notez le numéro de suivi ci-dessous et conservez l'accusé de réception.</li></ol>
        <p class="hint">Lettre recommandée <b>électronique</b> (LRE, reçue par e-mail) : elle ne vaut envoi au locataire, particulier, que s'il a accepté par écrit, au préalable, de recevoir des recommandés électroniques (article L100 du code des postes et des communications électroniques). Sans cet accord, utilisez le recommandé papier, même déposé en ligne.</p>
        ${formHtml([{n:'mode', l:'Type d\'envoi', t:'select', v:conseil==='lrar'?'lrar':'simple', o:[['lrar','Recommandé avec accusé de réception'],['simple','Lettre simple']], col:2},{n:'suivi', l:'N° de suivi / recommandé', t:'text', col:2}],'po')}
        <div class="btnrow"><button class="btn btn-ghost" id="poPrint">🖨️ Imprimer</button><button class="btn btn-ghost" id="poPdf">📄 PDF pour l'envoi en ligne</button><button class="btn btn-teal" id="poSave">Noter l'envoi</button></div>`;
      panel.querySelector('#poPrint').onclick=()=>printHtml(html);
      panel.querySelector('#poPdf').onclick=async()=>{ try{ const bl=await pdfBlob(html, pdfMeta(doc)); downloadBlob(bl, docFileName(doc)); }catch(e){ toast('PDF indisponible : utilisez Imprimer › Enregistrer en PDF.'); } };
      panel.querySelector('#poSave').onclick=()=>{ const v=formValues(panel); journaliserEnvoi(doc, v.mode, v.suivi); toast('Envoi enregistré.'); m.close(); refresh(); };
      return;
    }
    if(s==='main'){
      panel.innerHTML = `<h3 class="fsect">Remise en main propre</h3><p>Imprimez <b>deux exemplaires</b> : le destinataire signe et date le vôtre (« reçu le … »). C'est une preuve aussi valable que le recommandé pour un congé ou un état des lieux.</p>
        ${formHtml([{n:'date', l:'Date de remise', t:'date', v:todayISO()}],'mp')}<div class="btnrow"><button class="btn btn-ghost" id="mpPrint">🖨️ Imprimer</button><button class="btn btn-teal" id="mpSave">Noter la remise</button></div>`;
      panel.querySelector('#mpPrint').onclick=()=>printHtml(html);
      if(multi) panel.querySelector('[data-fname=date]').insertAdjacentHTML('afterend', formHtml([{n:'qui', l:'Remis à', t:'select', v:noms[0], o:noms.map(n=>[n,n]).concat([['tous','Tous les destinataires (chacun signe son exemplaire)']])}],'mpq'));
      panel.querySelector('#mpSave').onclick=()=>{ const v=formValues(panel); journaliserEnvoi(doc,'main', 'le '+fdateCourt(v.date)+(multi&&v.qui!=='tous'?', à '+v.qui:''));
        if(def.recu && !doc.recuLe && v.date){ if(multi) noterReceptions(doc, (v.qui==='tous'?noms:[v.qui]).map(n=>({nom:n, date:v.date, mode:'en main propre'}))); else noterReception(doc, v.date); } else toast('Remise enregistrée.'); m.close(); refresh(); };
    }
    if(s==='cj'){
      panel.innerHTML = `<h3 class="fsect">Acte signifié par un commissaire de justice</h3><p class="small">Notez l'acte dès que l'étude vous le transmet. La date de l'acte vaut date de réception, même si le destinataire était absent (remise à domicile ou à l'étude).</p>
        ${formHtml([{n:'date', l:'Date de l\'acte', t:'date', v:todayISO(), col:2},{n:'remise', l:'Mode de remise', t:'select', v:'personne', o:Object.entries(REMISES), col:2},
          ...(multi?[{n:'qui', l:'Destinataire', t:'select', v:'tous', o:[['tous','Tous les destinataires (un acte chacun)']].concat(noms.map(n=>[n,n]))}]:[]),
          {n:'etude', l:'Étude', t:'text', v:String((x.bail.procedure||{}).etude||'').split('\n')[0], col:2},{n:'refActe', l:'Référence de l\'acte', t:'text', col:2}],'cj')}
        <div class="btnrow"><button class="btn btn-teal" id="cjSave">Noter la signification</button></div>`;
      panel.querySelector('#cjSave').onclick=()=>{ const v=formValues(panel); if(!v.date){ toast('Indiquez la date de l\'acte.'); return; } if(v.date>todayISO()){ toast('La date de l\'acte ne peut pas être dans le futur.'); return; }
        noterSignification(doc, v); if(!def.recu) toast('Signification notée.'); m.close(); refresh(); };
    }
  });
}
async function previewDoc(html, title){
  const m=openModal({title:title||'Aperçu', wide:true, body:`<div class="preview">${html}</div>`, actions:[{label:'Fermer'},{label:'🖨️ Imprimer', cls:'btn-teal', onClick:()=>{ printHtml(html); return false; }}]});
  await hydratePhotos(m.el);
}

/* =====================================================================================
   CRÉATION D'UN DOCUMENT : formulaire pré-rempli → aperçu → enregistrement → envoi
   ===================================================================================== */
function openDoc(type, bailId, preset){
  const def=DOCS[type]; let x=ctxBail(bailId); if(!def||!x) return;
  if(def.edl) return openEDL(bailId, def.edl);
  preset=preset||{};
  /* document sans questions (contrat de bail) : créé tout de suite s'il ne manque aucune mention obligatoire,
     sinon on passe par la fenêtre ci-dessous, qui les liste avec leurs boutons « compléter » */
  if(def.direct && (x.bail.express || !mentionsManquantes(type, x).some(m=>m.obl))) return saveDoc(type, x, {}, true);
  const fields=(def.f? def.f(x, preset) : []).filter(f=>!f.show || f.show());
  fields.forEach(f=>{ if(preset[f.n]!==undefined && f.t!=='info') f.v=preset[f.n]; });
  const blocked = fields.length===1 && fields[0].t==='info' && fields[0].cls==='warn';
  const mentionsBox=()=>{ const xx=ctxBail(bailId)||x; return x.bail.express||blocked?'':`<div class="mentions-zone">${mentionsHtml(mentionsManquantes(type, xx))}</div>`; };
  const avert = STATE.settings.avertiDoc ? '' : `<div class="infobox" id="avertDoc">Les modèles suivent les textes en vigueur au ${fdate(REG.version)}, mais l'appli ne connaît que ce que vous y avez saisi. Relisez chaque document avant de l'envoyer ; en cas de litige, faites-vous conseiller (ADIL, gratuit, ou avocat). <button type="button" class="linkbtn" onclick="STATE.settings.avertiDoc=todayISO(); save(); this.closest('.infobox').remove()">Compris</button></div>`;
  openModal({ title:def.ic+' '+def.l, wide:true, body:`<p class="muted">${esc(nomsLocataires(x.bail))} — ${esc(nomBien(x.bien))}</p>${avert}${mentionsBox()}<form class="docform" onsubmit="return false">${formHtml(fields,'d')}</form>`,
    actions: blocked ? [{label:'Fermer'}] : [
      {label:'Annuler'},
      {label:'👁️ Aperçu', cls:'btn-ghost', onClick:(c,bg)=>{ x=ctxBail(bailId)||x; const f=bg.querySelector('form'); const d=Object.assign({}, preset, formValues(f)); if(x.bail.express) expressAvantGen(type, x, d, true); if(def.prepare) def.prepare(x,d); if(docInvalide(def,x,d)) return false; previewDoc(def.gen(x,d), def.l); return false; }},
      {label:'Enregistrer et envoyer', cls:'btn-teal', onClick:async(c,bg)=>{ const f=bg.querySelector('form'); if(!formCheckRequired(f)) return false; x=ctxBail(bailId)||x;
        if(docInvalide(def,x,Object.assign({}, preset, formValues(f)))) return false;
        const manq=mentionsManquantes(type, x).filter(m=>m.obl);
        if(manq.length && !(await confirmBox('Mentions obligatoires manquantes', `<p>Le document laissera en blanc :</p><ul>${manq.map(m=>'<li>'+esc(m.l)+'</li>').join('')}</ul><p>Un document incomplet peut être contesté par le locataire. Vous pouvez annuler, compléter le dossier avec les boutons « compléter », puis revenir.</p>`, 'Créer quand même'))) return false;
        const d=Object.assign({}, preset, formValues(f)); saveDoc(type, x, d); }}
    ],
    onOpen:(bg)=>{
      const qf=fields.filter(f=>f.quand); if(qf.length){ const majQ=()=>{ const el=bg.querySelector('[name=objet]'); const v=el?el.value:''; qf.forEach(f=>{ const w=bg.querySelector(`[data-fname="${f.n}"]`); if(w) w.style.display=f.quand.includes(v)?'':'none'; }); }; bg.addEventListener('change', majQ); majQ(); }
      const zone=()=>bg.querySelector('.mentions-zone');
      const maj=()=>{ const z=zone(); if(!z||!document.body.contains(bg)) return; z.outerHTML=mentionsBox(); };
      bg.addEventListener('click', e=>{ const t=e.target.closest('[data-fixm]'); if(!t) return; e.preventDefault(); ouvrirCorrectionMention(t.dataset.fixm, ctxBail(bailId)||x); });
      const obs=new MutationObserver(muts=>{ if(!document.body.contains(bg)){ obs.disconnect(); return; } if(muts.some(m=>[...m.removedNodes].some(n=>n!==bg && n.classList && n.classList.contains('modalbg')))) maj(); });
      obs.observe(document.body, {childList:true});
    }});
}
function saveDoc(type, x, data, openSend){
  const def=DOCS[type];
  if(x.bail.express && typeof expressAvantGen==='function'){ const r=expressAvantGen(type, x, data); if(r==='multi') return; }
  const doc={ id:uid('doc'), type, bailId:x.bail.id, bienId:x.bien.id, ref:(type.slice(0,3)+'-'+Date.now().toString(36)).toUpperCase(), createdAt:todayISO(), data, envois:[] };
  if(x.bail.express){ doc.express=true; doc.ficheId=x.bail.ficheId; doc.ficheSnap=expressSnapshot(x.bail.ficheId); }
  try{ x._ref=doc.ref; if(def.prepare) def.prepare(x, data); doc.html = def.gen(x, data); }catch(e){ console.error(e); toast('Erreur lors de la création du document.'); return; }
  upsert('docs', doc);
  // le contrat généré par l'appli contient la clause de visites : les courriers suivants peuvent s'y référer
  if(type==='contrat_bail' && !x.bail.express && x.bail.type!=='mobilite'){ const b=byId('baux', x.bail.id); if(b && !b.clauseVisites){ b.clauseVisites=true; upsert('baux', b); } }
  if(def.after && !x.bail.express){ try{ def.after(x, data, doc); }catch(e){ console.error(e); } }
  toast(x.bail.express?'Document enregistré dans « Courriers › Courrier rapide ».':'Document enregistré dans le dossier du bail.');
  refresh();
  openEnvoi(doc.id);
  if(typeof proposerCopie==='function') proposerCopie();
  return doc;
}

/* =====================================================================================
   E-MAILS TYPES (sans document) — messages courants prêts à envoyer
   ===================================================================================== */
const MAILS = {
  paiement_recu:{l:'Confirmer la réception d\'un paiement', f:x=>({o:'Loyer bien reçu', c:`Bonjour,\n\nJe vous confirme la bonne réception de votre loyer. Merci !\n\nVotre quittance est disponible sur simple demande.\n\nBien cordialement,\n${nomBailleur(x.bl)}`})},
  rdv_edl:{l:'Fixer le rendez-vous d\'état des lieux', f:x=>({o:'Rendez-vous pour l\'état des lieux', c:`Bonjour,\n\nJe vous propose de réaliser l'état des lieux le [date] à [heure], au logement ${adresseBien(x.bien)}. Prévoyez environ une heure.\n\nMerci de me confirmer cette date ou de m'en proposer une autre.\n\nBien cordialement,\n${nomBailleur(x.bl)}`})},
  nouvelle_adresse:{l:'Demander la nouvelle adresse (départ)', f:x=>({o:'Votre nouvelle adresse', c:`Bonjour,\n\nAfin de vous restituer votre dépôt de garantie dans les délais légaux, pourriez-vous me communiquer votre nouvelle adresse postale ainsi que vos coordonnées bancaires (RIB) ?\n\nMerci d'avance,\n${nomBailleur(x.bl)}`})},
  releves:{l:'Demander les relevés de compteurs', f:x=>({o:'Relevés de compteurs', c:`Bonjour,\n\nPourriez-vous m'envoyer une photo des compteurs (eau, électricité${x.bien.chauffage!=='collectif'?', gaz':''}) avec la date du relevé ? C'est nécessaire pour [motif].\n\nMerci,\n${nomBailleur(x.bl)}`})},
  intervention:{l:'Annoncer une intervention (artisan, syndic)', f:x=>({o:'Intervention prévue dans le logement', c:`Bonjour,\n\nUne intervention est prévue le [date] entre [heure] et [heure] pour [nature des travaux], par [entreprise].\n\nPourriez-vous me confirmer que l'accès au logement sera possible ? Si ce créneau ne vous convient pas, proposez-m'en un autre.\n\nMerci,\n${nomBailleur(x.bl)}`})},
  entretien_chaudiere:{l:'Rappeler l\'entretien annuel de la chaudière', f:x=>({o:'Entretien annuel de la chaudière', c:`Bonjour,\n\nPetit rappel : l'entretien annuel de la chaudière est obligatoire et à la charge du locataire. Merci de me transmettre l'attestation d'entretien une fois réalisé.\n\nBien cordialement,\n${nomBailleur(x.bl)}`})},
  demande_quittance:{l:'Proposer l\'envoi des quittances par e-mail', f:x=>({o:'Envoi de vos quittances par e-mail', c:`Bonjour,\n\nAcceptez-vous de recevoir désormais vos quittances de loyer par e-mail, au format PDF ? Il vous suffit de répondre « oui » à ce message (votre accord est nécessaire, article 21 de la loi du 6 juillet 1989).\n\nBien cordialement,\n${nomBailleur(x.bl)}`})},
  difficulte:{l:'Proposer de l\'aide en cas de difficulté de paiement', f:x=>({o:'Votre situation — trouvons une solution', c:`Bonjour,\n\nJe constate un retard dans le paiement du loyer. Si vous traversez une difficulté, je préfère que nous en parlions pour trouver une solution (échéancier).\n\nVous pouvez aussi être aidé(e) par :\n- la CAF ou la MSA (aide au logement),\n- le Fonds de solidarité pour le logement (FSL) de votre département,\n- l'ADIL (conseil gratuit) : 0 805 160 075 ou www.anil.org.\n\nBien cordialement,\n${nomBailleur(x.bl)}`})}
};
function openMailType(bailId, key){
  const x=ctxBail(bailId); const m=MAILS[key]; if(!x||!m) return; const t=habillerMail(x, m.f(x));
  openModal({title:'📧 '+m.l, wide:true, body:`<form onsubmit="return false">${formHtml([{n:'to', l:'Destinataire(s)', t:'text', v:x.locs.map(l=>l.email).filter(Boolean).join(',')},{n:'objet', l:'Objet', t:'text', v:t.o},{n:'corps', l:'Message (complétez les [crochets])', t:'textarea', rows:10, v:t.c}],'mt')}</form>`,
    actions:[{label:'Annuler'},{label:'Copier le texte', onClick:(c,bg)=>{ const v=formValues(bg); navigator.clipboard&&navigator.clipboard.writeText(v.corps).then(()=>toast('Texte copié.')); return false; }},
      {label:'Ouvrir ma messagerie', cls:'btn-teal', onClick:(c,bg)=>{ const v=formValues(bg); if(/\[[^\]]+\]/.test(v.corps) && !confirm('Le message contient encore des [crochets] à compléter. Envoyer quand même ?')) return false; location.href='mailto:'+encodeURIComponent(v.to||'')+'?subject='+encodeURIComponent(v.objet)+'&body='+encodeURIComponent(v.corps); }}]});
}
/* Contrôle propre à un modèle (def.valid renvoie un message, ou {msg, champ}) : erreur affichée dans la fenêtre */
function docInvalide(def, x, d){ const e=def.valid ? def.valid(x,d) : null; if(!e) return false; erreurForm(e.msg||e, e.champ); return true; }
/* Archive ZIP sans compression (méthode « stockée ») : dossier de pièces pour l'avocat (audit A7) */
const CRC_TABLE=(()=>{ const t=new Uint32Array(256); for(let n=0;n<256;n++){ let c=n; for(let k=0;k<8;k++) c = c&1 ? 0xEDB88320^(c>>>1) : c>>>1; t[n]=c>>>0; } return t; })();
function crc32(u8){ let c=0xFFFFFFFF; for(let i=0;i<u8.length;i++) c=CRC_TABLE[(c^u8[i])&0xFF]^(c>>>8); return (c^0xFFFFFFFF)>>>0; }
function zipParts(files){
  const enc=s=>new Uint8Array(unescape(encodeURIComponent(s)).split('').map(ch=>ch.charCodeAt(0)));
  const now=new Date(); const dt=((now.getFullYear()-1980)<<9)|((now.getMonth()+1)<<5)|now.getDate(); const tm=(now.getHours()<<11)|(now.getMinutes()<<5)|(now.getSeconds()>>1);
  const parts=[], central=[]; let off=0;
  for(const f of files){ const nm=enc(f.name), crc=crc32(f.data), sz=f.data.length;
    const h=new DataView(new ArrayBuffer(30)); h.setUint32(0,0x04034b50,true); h.setUint16(4,20,true); h.setUint16(6,0x0800,true); h.setUint16(10,tm,true); h.setUint16(12,dt,true); h.setUint32(14,crc,true); h.setUint32(18,sz,true); h.setUint32(22,sz,true); h.setUint16(26,nm.length,true);
    parts.push(new Uint8Array(h.buffer), nm, f.data);
    const c=new DataView(new ArrayBuffer(46)); c.setUint32(0,0x02014b50,true); c.setUint16(4,20,true); c.setUint16(6,20,true); c.setUint16(8,0x0800,true); c.setUint16(12,tm,true); c.setUint16(14,dt,true); c.setUint32(16,crc,true); c.setUint32(20,sz,true); c.setUint32(24,sz,true); c.setUint16(28,nm.length,true); c.setUint32(42,off,true);
    central.push(new Uint8Array(c.buffer), nm); off+=30+nm.length+sz; }
  const csz=central.reduce((s,a)=>s+a.length,0);
  const e=new DataView(new ArrayBuffer(22)); e.setUint32(0,0x06054b50,true); e.setUint16(8,files.length,true); e.setUint16(10,files.length,true); e.setUint32(12,csz,true); e.setUint32(16,off,true);
  return parts.concat(central, [new Uint8Array(e.buffer)]);
}
function zipBlob(files){ return new Blob(zipParts(files), {type:'application/zip'}); }
