/* =====================================================================================
   PIÈCES JOINTES (coffre-fort de chaque logement) : bail signé scanné, diagnostics,
   attestations d'assurance, factures, décomptes du syndic, courriers reçus, photos.
   Fichiers rangés sur l'appareil (IndexedDB, comme les photos) et inclus dans les copies
   de sécurité. Rien n'est envoyé sur Internet.
   ===================================================================================== */
const CAT_PIECES = {
  bail:'Bail signé et avenants', edl:'États des lieux signés', diag:'Diagnostics', assurance:'Assurances (locataire, PNO)', locataire:'Dossier du locataire retenu', caution:'Acte de cautionnement signé',
  copro:'Copropriété (décomptes, PV d\'assemblée)', facture:'Factures et devis', courrier:'Courriers reçus', fiscal:'Impôts (taxe foncière…)', photo:'Photos', preuve:'Avis de réception et actes', sinistre:'Sinistres (constat, photos, échanges)', autre:'Autre'
};
const PIECE_MAX = 15*1048576;
function piecesDuBien(bienId){ return (STATE.pieces||[]).filter(p=>p.bienId===bienId).sort((a,b)=>(b.date||'').localeCompare(a.date||'')); }
function lireFichier(f){ return new Promise((res,rej)=>{ const r=new FileReader(); r.onload=()=>res(r.result); r.onerror=()=>rej(r.error); r.readAsDataURL(f); }); }
async function ajouterPieces(bienId, files, categorie, bailId, docId){
  let n=0;
  for(const f of files){
    if(f.size>PIECE_MAX){ toast('« '+f.name+' » dépasse 15 Mo : réduisez-le (scan en noir et blanc, 150 ppp) avant de l\'ajouter.', 6000); continue; }
    try{
      const data = /^image\//.test(f.type) ? await compressImage(f, 1800, 0.8) : await lireFichier(f);
      const fichier='pj_'+Date.now().toString(36)+Math.random().toString(36).slice(2,8);
      await idbPut('photos', fichier, data);
      upsert('pieces', {id:uid('pc'), bienId, bailId:bailId||null, docId:docId||null, categorie, nom:f.name, mime:/^image\//.test(f.type)?'image/jpeg':(f.type||'application/octet-stream'), taille:Math.round(data.length*0.75), fichier, date:todayISO()});
      n++;
    }catch(e){ console.error(e); toast('Impossible de lire « '+f.name+' ».'); }
  }
  if(n){ toast(plural(n,'pièce ajoutée','pièces ajoutées')+'. Pensez à votre copie de sécurité.'); refresh(); }
}
async function pieceBlob(p){ const data=await idbGet('photos', p.fichier); if(!data) return null; return (await fetch(data)).blob(); }
async function voirPiece(id){ const p=byId('pieces',id); const b=p&&await pieceBlob(p); if(!b){ toast('Fichier introuvable sur cet appareil (restaurez une copie de sécurité qui le contient).', 5000); return; }
  const url=URL.createObjectURL(b); const w=window.open(url,'_blank'); if(!w) downloadBlob(b, p.nom); setTimeout(()=>URL.revokeObjectURL(url), 60000); }
async function telechargerPiece(id){ const p=byId('pieces',id); const b=p&&await pieceBlob(p); if(b) downloadBlob(b, p.nom); else toast('Fichier introuvable sur cet appareil.'); }
async function supprimerPiece(id){ const p=byId('pieces',id); if(await confirmBox('Supprimer cette pièce ?','« '+esc(p.nom)+' » ira dans la corbeille (30 jours).','Supprimer',true)){ softDelete('pieces', id, 'Pièce jointe '+p.nom); refresh(); } }
function piecesHtml(bien){
  const ps=piecesDuBien(bien.id); const bail=bailCourant(bien.id);
  const tot=ps.reduce((s,p)=>s+(p.taille||0),0);
  return `<div class="card"><h3>📎 Pièces jointes</h3><p class="small">Gardez ici vos justificatifs : bail signé scanné, diagnostics, attestations d'assurance, factures, décomptes du syndic… Ils restent sur cet appareil et sont inclus dans vos copies de sécurité. Sur téléphone, « Ajouter » permet aussi de photographier un document.</p>
    <div class="btnrow"><select id="pjCat" aria-label="Catégorie">${Object.keys(CAT_PIECES).map(k=>`<option value="${k}">${esc(CAT_PIECES[k])}</option>`).join('')}</select>
      <label class="btn btn-teal btn-sm">+ Ajouter<input type="file" hidden multiple accept="image/*,application/pdf,.pdf,.doc,.docx,.xls,.xlsx,.odt" onchange="ajouterPieces('${bien.id}', [...this.files], document.getElementById('pjCat').value, ${bail?`'${bail.id}'`:'null'}); this.value=''"></label></div>
    ${ps.length?`<div class="list">${ps.map(p=>`<div class="lrow"><div class="lmain" onclick="voirPiece('${p.id}')"><b>${/pdf/.test(p.mime)?'📄':/image/.test(p.mime)?'🖼️':'📎'} ${esc(p.nom)}</b><span>${esc(CAT_PIECES[p.categorie]||p.categorie)} · ${fdateCourt(p.date)} · ${(p.taille/1048576).toFixed(1).replace('.',',')} Mo</span></div><div class="lact"><button class="btn btn-sm btn-ghost" onclick="telechargerPiece('${p.id}')">Télécharger</button><button class="linkbtn" onclick="supprimerPiece('${p.id}')" aria-label="Supprimer">🗑</button></div></div>`).join('')}</div><p class="hint">${plural(ps.length,'pièce')} · ${(tot/1048576).toFixed(1).replace('.',',')} Mo. Données du locataire : ne gardez que le dossier du locataire retenu, le temps du bail (RGPD).</p>`:'<p class="muted small">Aucune pièce jointe.</p>'}</div>`;
}
