// Galerie de contrôle : génère tous les documents avec des données fictives complètes,
// dans tools/galerie.html, pour relire la mise en page d'un coup d'œil.
//   node tools/galerie.js   puis ouvrir http://localhost:8792/tools/galerie.html
const fs=require('fs'), path=require('path'), vm=require('vm');
const root=path.join(__dirname,'..');
const ctx={console, setTimeout, clearTimeout, window:{addEventListener(){}}, document:{addEventListener(){}}, navigator:{userAgent:'test'}, location:{protocol:'file:'}, toast(){}};
vm.createContext(ctx);
for(const f of ['regles.js','js/core.js','js/store.js','js/metier.js','js/textes.js','js/docs.js','js/envoi.js','js/charges.js','js/assistant.js','js/plus.js','js/express.js','js/parcours.js','js/coffre.js']) vm.runInContext(fs.readFileSync(path.join(root,f),'utf8'), ctx, {filename:f});
const R_=(c)=>vm.runInContext(c, ctx);
R_(`
  STATE = emptyState(); save = function(){}; toast = function(){};
  todayISO = function(){ return '2026-12-04'; };
  STATE.bailleurs.push({id:'bl1', type:'physique', civilite:'Madame', nom:'Exemple', prenom:'Claire', adresse:'12 rue des Tilleuls', cp:'69003', ville:'Lyon', tel:'06 00 00 00 00', email:'claire.exemple@example.com'});
  STATE.biens.push({id:'bi1', bailleurId:'bl1', statut:'actif', surnom:'T2 Paul-Bert', adresse:'24 rue Paul Bert', etage:'2', porte:'21', cp:'69003', ville:'Lyon', type:'Appartement', regime:'copro', surface:45, pieces:2, anneeConstruction:'1965', chauffage:'individuel', chauffageDetail:'électrique', eauChaude:'individuel',
    dpe:{classe:'D', ges:'B', coutMin:700, coutMax:1000, anneeRef:'2023'}, diagnostics:{erp:'2026-11-20', dpe:'2024-03-15', elec:'2024-03-15'}, zoneTendue:true, encadrement:{actif:true, loyerRef:14.5, loyerRefMaj:17.4}, pno:{assureur:'Assureur Exemple'}, parcours:{decence:true}});
  STATE.baux.push({id:'ba1', ref:'BAIL-2025-01', bienId:'bi1', bailleurId:'bl1', statut:'actif', type:'vide', dateDebut:'2025-03-10', dateSignature:'2025-03-01', lieuSignature:'Lyon', jourPaiement:5, terme:'echoir', loyerHC:760, charges:60, chargesType:'provision', depot:760, modePaiement:'virement',
    irl:{trimestre:'2024-T4'}, revision:true, historiqueLoyer:[{du:'2025-03-10', loyerHC:760, charges:60}],
    locataires:[{civilite:'Monsieur', nom:'Testeur', prenom:'Julien', email:'julien.testeur@example.com', tel:'06 11 11 11 11'}], garants:[{type:'personne', prenom:'Martine', nom:'Testeur', adresse:'8 chemin des Vignes, 69290 Craponne'}]});
  echeancesBail(byId('baux','ba1'), '2026-12-31').forEach((e,i)=>{ if(e.due<='2026-12-04') STATE.paiements.push({id:'pa'+i, bailId:'ba1', date:e.due, montant:e.montant, mode:'virement', origine:'locataire'}); });
`);
const data={decompteId:'dc1', mois:'2026-11', annee:'2025', niveau:'1', montant:100, nouveau:790, effet:'2027-03-10', motif:'vente', prix:200000, remiseCles:'2026-07-01', retenues:'Peinture ; 100', typeAtt:'loyer_caf', rooms:[], dateReception:'2026-09-20', objet:'Départ d\'un colocataire', texte:'Texte de l\'avenant.', faits:'Faits constatés.', nature:'Nature', demande:'Demande', reponse:'accord', expose:'Exposé', dateEffet:'2026-12-31', nb:3, debut:'2026-11-01', garant:0, plafond:29520, duree:'determinee', dateFin:'2032-03-10', items:'Diagnostics\nNotice d\'information', envoi:'lrar'};
const types=Object.keys(R_('DOCS'));
let out='', toc='';
for(const k of types){
  let html; try{ const x=R_(`ctxBail('ba1')`); const def=R_(`DOCS['${k}']`); const d=Object.assign({}, data); if(def.f){ try{ (def.f(x, d)||[]).forEach(f=>{ if(f && f.n && d[f.n]===undefined && f.v!==undefined) d[f.n]=f.v; }); }catch(e){} }
    x._ref=(k.slice(0,3)+'-MX84AD71').toUpperCase(); if(def.prepare) def.prepare(x, d); html=def.gen(x, d); }catch(e){ html='<div class="docsheet"><p>ERREUR : '+String(e.message).replace(/</g,'&lt;')+'</p></div>'; }
  const l=R_(`DOCS['${k}'].l`);
  toc+=`<li><a href="#${k}">${l}</a> <small>${k}</small></li>`;
  out+=`<section id="${k}" class="gal"><h2 class="galh">${l} <small>(${k})</small></h2><div class="preview">${html}</div></section>`;
}
const page=`<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Galerie des documents</title><link rel="stylesheet" href="../app.css">
<style>body{background:#E9E7E1;padding:20px 8px;font-family:system-ui} .gal{margin:30px auto;max-width:860px} .galh{font:600 15px system-ui;color:#333} .galh small{color:#888;font-weight:400} ol{columns:2;max-width:860px;margin:auto;font-size:13px}</style></head>
<body><h1 style="text-align:center;font-family:Georgia">Galerie des documents (${types.length})</h1><ol>${toc}</ol>${out}</body></html>`;
fs.writeFileSync(path.join(__dirname,'galerie.html'), page);
console.log('Galerie : '+types.length+' documents → tools/galerie.html');
