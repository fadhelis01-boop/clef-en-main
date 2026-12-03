// Outil de développement : remplacement exact dans un fichier, insensible aux fins de ligne (CRLF/LF).
// Usage dans un script : const edit=require('./tools/ed.js'); edit('js/x.js', 'ancien', 'nouveau');
const fs=require('fs'), path=require('path');
const ROOT=path.join(__dirname,'..');
module.exports=function edit(f,a,b,opt){ const p=path.join(ROOT,f); const raw=fs.readFileSync(p,'utf8'); const crlf=raw.includes('\r\n'); let s=raw.replace(/\r\n/g,'\n');
  if(!s.includes(a)){ if(opt&&opt.skip) return false; throw new Error(f+' introuvable : '+a.slice(0,90)); }
  s=s.split(a).join(b); fs.writeFileSync(p, crlf? s.replace(/\n/g,'\r\n') : s); return true; };
