const express = require('express');
const mongoose = require('mongoose');
const path = require('path');
const fs = require('fs');
const QRCode = require('qrcode');
const app = express();
const PORT = process.env.PORT || 5003;

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

let LeadModel = null;
if (process.env.MONGO_URI) {
  mongoose.connect(process.env.MONGO_URI).catch(e => console.error(e.message));
  LeadModel = mongoose.model('LeadImmo', new mongoose.Schema({
    date: String, agence: String, bien: String, projet: String,
    nom: String, telephone: String, message: String, rgpdConsent: Boolean,
    createdAt: { type: Date, default: Date.now }
  }));
}

const DATA_FILE = path.join(__dirname, 'leads_immo.json');
if (!fs.existsSync(DATA_FILE)) fs.writeFileSync(DATA_FILE, '[]', 'utf8');

async function getLeads() {
  if (LeadModel && mongoose.connection.readyState === 1) return await LeadModel.find().sort({ createdAt: -1 }).limit(100);
  try { return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8')); } catch { return []; }
}
async function saveLead(d) {
  if (LeadModel && mongoose.connection.readyState === 1) return await LeadModel.create(d);
  const list = await getLeads(); list.unshift(d);
  fs.writeFileSync(DATA_FILE, JSON.stringify(list, null, 2), 'utf8');
}

app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'home.html')));
app.get('/qr.png', async (req, res) => {
  const u = req.query.u || `${req.protocol}://${req.get('host')}/scan`;
  res.type('png').send(await QRCode.toBuffer(u));
});
app.get('/scan', (req, res) => {
  const agence = req.query.agence || 'Agence Immobilière', bien = req.query.bien || 'Bien en vitrine', v3d = req.query.v3d || '';
  const btn3d = v3d ? `<a href="${v3d}" target="_blank" style="display:block;text-align:center;background:#10b981;color:#022c22;font-weight:800;padding:13px;border-radius:8px;text-decoration:none;margin-bottom:14px;">🥽 Lancer la Visite Virtuelle 3D</a>` : '';
  res.send(`<!DOCTYPE html><html lang="fr"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${agence}</title><style>body{font-family:system-ui,sans-serif;background:#f1f5f9;color:#0f172a;margin:0;padding:16px}.card{max-width:450px;margin:0 auto;background:#fff;border-radius:16px;padding:22px;box-shadow:0 8px 20px rgba(0,0,0,.08)}.badge{background:#e0f2fe;color:#0369a1;font-weight:700;font-size:12px;padding:5px 12px;border-radius:20px;display:inline-block}h1{font-size:20px;margin:12px 0 6px}.bien{background:#f8fafc;border-left:4px solid #0284c7;padding:10px;font-size:14px;margin-bottom:14px}label{display:block;font-size:13px;font-weight:600;margin:10px 0 4px}input,select,textarea{width:100%;padding:11px;border:1px solid #cbd5e1;border-radius:8px;font-size:14px;box-sizing:border-box}.rgpd{display:flex;gap:8px;margin-top:12px;font-size:12px;color:#475569}.rgpd input{width:auto;margin-top:3px}button{width:100%;background:#0284c7;color:#fff;border:none;padding:14px;border-radius:8px;font-size:15px;font-weight:700;margin-top:16px;cursor:pointer}.ft{text-align:center;font-size:11px;color:#94a3b8;margin-top:16px}.ft a{color:#0284c7;text-decoration:none}</style></head><body><div class="card"><span class="badge">🏠 ${agence}</span><h1>Ce bien vous intéresse ?</h1><div class="bien">Réf : <strong>${bien}</strong></div>${btn3d}<form method="POST" action="/api/lead"><input type="hidden" name="agence" value="${agence}"><input type="hidden" name="bien" value="${bien}"><label>Votre demande</label><select name="projet"><option value="Visiter ce bien">📅 Planifier une visite</option><option value="Recevoir le dossier">📄 Recevoir plus d'infos & photos</option><option value="Estimation gratuite">🏡 Faire estimer mon bien</option></select><label>Nom & Prénom *</label><input type="text" name="nom" required placeholder="Ex: Thomas Laurent"><label>Téléphone mobile *</label><input type="tel" name="telephone" required placeholder="Ex: 06 12 34 56 78"><label>Disponibilités (optionnel)</label><textarea name="message" rows="2" placeholder="Ex: Le soir après 18h ou samedi..."></textarea><div class="rgpd"><input type="checkbox" id="c" name="consent" required><label for="c" style="margin:0;font-weight:normal">J'accepte que <strong>${agence}</strong> utilise mes coordonnées pour me recontacter (<a href="/legal" target="_blank">Politique RGPD</a>).</label></div><button type="submit">Demander à être rappelé</button></form><div class="ft">VitrineImmo QR (Salsabil Tech) • <a href="/legal">Mentions Légales & RGPD</a></div></div></body></html>`);
});

app.post('/api/lead', async (req, res) => {
  const { agence, bien, projet, nom, telephone, message, consent } = req.body;
  if (!consent) return res.status(400).send('Consentement RGPD requis.');
  await saveLead({ date: new Date().toLocaleString('fr-FR', { timeZone: 'Europe/Paris' }), agence, bien, projet, nom, telephone, message: message || '-', rgpdConsent: true });
  res.send(`<!DOCTYPE html><html lang="fr"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Envoyé</title></head><body style="font-family:system-ui;text-align:center;padding:40px;background:#f1f5f9"><div style="max-width:400px;margin:auto;background:#fff;padding:24px;border-radius:12px"><h2 style="color:#059669">✅ Demande transmise à ${agence} !</h2><p>Merci <strong>${nom}</strong>. Un conseiller vous rappelle au <strong>${telephone}</strong>.</p><a href="/" style="color:#0284c7;font-weight:600">Retour à l'accueil</a></div></body></html>`);
});

app.get('/dashboard', async (req, res) => {
  const filterAg = req.query.agence || ''; const allLeads = await getLeads(); const leads = filterAg ? allLeads.filter(l => l.agence === filterAg) : allLeads;
  const rows = leads.map(l => `<tr><td>${l.date}</td><td><strong>${l.agence}</strong></td><td>${l.bien}</td><td>${l.projet}</td><td>${l.nom}</td><td><strong>${l.telephone}</strong></td><td>${l.message}</td><td>✅ Oui</td></tr>`).join('');
  res.send(`<!DOCTYPE html><html lang="fr"><head><meta charset="UTF-8"><title>Espace Agence</title><style>body{font-family:system-ui,sans-serif;background:#0f172a;color:#f8fafc;padding:24px;max-width:1050px;margin:auto}h1{color:#38bdf8;margin-bottom:4px}.panel{background:#1e293b;border:1px solid #334155;padding:20px;border-radius:12px;margin:20px 0;display:flex;gap:20px;flex-wrap:wrap;align-items:center}.fg{flex:1;min-width:260px}input{width:100%;padding:10px;margin:6px 0 12px;border-radius:6px;border:1px solid #475569;background:#0f172a;color:#fff;box-sizing:border-box}button{background:#10b981;color:#022c22;border:none;padding:11px 16px;border-radius:6px;font-weight:700;cursor:pointer}.qr{background:#fff;color:#0f172a;padding:16px;border-radius:10px;text-align:center;min-width:210px}table{width:100%;border-collapse:collapse;background:#1e293b;font-size:14px}th,td{padding:11px;text-align:left;border-bottom:1px solid #334155}th{background:#0284c7;color:#fff}a.lk{color:#38bdf8;text-decoration:none;margin-right:15px}</style></head><body><a class="lk" href="/">← Accueil</a><a class="lk" href="/legal">⚖️ Mentions Légales & RGPD</a><h1>🏢 Espace Agence – Générateur QR & Leads Vitrine</h1><div class="panel"><div class="fg"><h3>🖨️ Créer un QR Code Vitrine</h3><label>Nom de l'agence</label><input id="ag" value="${filterAg || 'Agence Immo Noyelles-Lens'}"><label>Référence / Titre du bien</label><input id="bi" value="Maison 4 chambres avec jardin - 215 000 €"><label>Lien Visite Virtuelle 3D / 360° (optionnel)</label><input id="v3" placeholder="Ex: Lien Matterport, Nodalview ou vidéo 360°">
<div style="margin:12px 0;padding:12px;border:1px dashed #10b981;border-radius:12px;background:rgba(16,185,129,.1)"><label style="display:block;font-weight:700;color:#10b981;cursor:pointer">Importer des photos ou une video :<input type="file" id="upMedia" accept="image/*,video/*" multiple style="display:block;margin-top:8px;color:#fff"></label><div id="upStat" style="font-size:.82rem;color:#cbd5e1;margin-top:4px"></div></div><script>document.getElementById("upMedia").onchange=async e=>{const files=[...e.target.files];if(!files.length)return;document.getElementById("upStat").textContent="Envoi en cours...";const urls=[];for(const f of files){const ext=f.name.split(".").pop();const r=await fetch("/api/upload",{method:"POST",headers:{"x-ext":ext},body:f});const j=await r.json();urls.push(location.origin+j.url);}const inps=[...document.querySelectorAll("input[type=text],input[type=url]")];const inp=inps[inps.length-1];if(inp){inp.value=urls[0];inp.dispatchEvent(new Event("input"));}document.getElementById("upStat").textContent="OK "+urls.length+" fichier(s) importe(s) ! Cliquez sur Actualiser le QR Code.";};</script>
</button></div><div class="qr"><div id="qt" style="font-weight:700;margin-bottom:8px">${filterAg || 'Agence Immo Noyelles-Lens'}</div><img id="qi" src="/qr.png" alt="QR Code"><div style="margin-top:8px"><a id="pl" href="/poster?agence=Agence%20Immo%20Noyelles-Lens&bien=Maison%204%20chambres%20avec%20jardin%20-%20215%20000%20%E2%82%AC" target="_blank" style="color:#0284c7;font-weight:700;font-size:13px">🖨️ Ouvrir l'affichette A5 imprimable</a></div></div></div><table><thead><tr><th>Date</th><th>Agence</th><th>Bien</th><th>Demande</th><th>Prospect</th><th>Téléphone</th><th>Dispo</th><th>RGPD</th></tr></thead><tbody>${rows || '<tr><td colspan="8" style="text-align:center">Aucun prospect enregistré pour le moment.</td></tr>'}</tbody></table><script>function genQR(){const ag=document.getElementById('ag').value,bi=document.getElementById('bi').value,v3=document.getElementById('v3').value,u=location.origin+'/scan?agence='+encodeURIComponent(ag)+'&bien='+encodeURIComponent(bi)+(v3?'&v3d='+encodeURIComponent(v3):'');document.getElementById('qt').textContent=ag;document.getElementById('qi').src='/qr.png?u='+encodeURIComponent(u)+'&t='+Date.now();document.getElementById('pl').href='/poster?agence='+encodeURIComponent(ag)+'&bien='+encodeURIComponent(bi);}</script></body></html>`);
});

app.get('/poster', (req, res) => {
  const ag = req.query.agence || 'Agence Immobilière', bi = req.query.bien || 'Bien en vitrine';
  const u = `${req.protocol}://${req.get('host')}/scan?agence=${encodeURIComponent(ag)}&bien=${encodeURIComponent(bi)}`;
  res.send(`<!DOCTYPE html><html lang="fr"><head><meta charset="UTF-8"><title>Affichette ${ag}</title><style>body{font-family:system-ui,sans-serif;background:#e2e8f0;display:flex;justify-content:center;padding:30px}.sh{width:400px;background:#fff;border:3px solid #0284c7;border-radius:16px;padding:30px;text-align:center}.ag{font-size:15px;font-weight:800;color:#0284c7;text-transform:uppercase}h1{font-size:24px;margin:12px 0 8px}.bi{background:#f1f5f9;padding:10px;border-radius:8px;font-weight:600;margin-bottom:18px}img{border:2px solid #e2e8f0;padding:10px;border-radius:12px}@media print{body{background:#fff;padding:0}.np{display:none}}</style></head><body><div class="sh"><button class="np" onclick="window.print()" style="background:#0284c7;color:#fff;border:none;padding:10px 16px;border-radius:6px;font-weight:700;cursor:pointer;margin-bottom:16px">🖨️ Imprimer cette affichette vitrine</button><div class="ag">🏠 ${ag}</div><h1>Visite 3D immersive & Demande de rendez-vous</h1><div class="bi">${bi}</div><img src="/qr.png?u=${encodeURIComponent(u)}" alt="QR"><p style="font-size:17px;font-weight:700;margin:14px 0 4px">📱 Scannez avec votre téléphone</p><p style="color:#475569;font-size:13px">Agence fermée ? Laissez votre numéro en 15 secondes, un conseiller vous rappelle.</p></div></body></html>`);
});

app.get('/legal', (req, res) => {
  const cgu = fs.existsSync(path.join(__dirname, 'CGU_CGV_Immo.md')) ? fs.readFileSync(path.join(__dirname, 'CGU_CGV_Immo.md'), 'utf8') : '';
  const rgpd = fs.existsSync(path.join(__dirname, 'PolitiqueConfidentialite_Immo.md')) ? fs.readFileSync(path.join(__dirname, 'PolitiqueConfidentialite_Immo.md'), 'utf8') : '';
  res.send(`<!DOCTYPE html><html lang="fr"><head><meta charset="UTF-8"><title>Mentions Légales & RGPD</title><style>body{font-family:system-ui;max-width:800px;margin:30px auto;padding:20px;line-height:1.6;background:#f8fafc}pre{white-space:pre-wrap;font-family:inherit;background:#fff;padding:24px;border-radius:10px;border:1px solid #e2e8f0}</style></head><body><pre>${cgu}\n\n---\n\n${rgpd}</pre></body></html>`);
});


fs.mkdirSync(require("path").join(__dirname,"public/uploads"),{recursive:true});app.post("/api/upload",express.raw({type:"*/*",limit:"50mb"}),(req,res)=>{const ext=(req.headers["x-ext"]||"jpg").replace(/[^a-z0-9]/gi,"");const name="bien_"+Date.now()+"."+ext;fs.writeFileSync(require("path").join(__dirname,"public/uploads",name),req.body);res.json({url:"/uploads/"+name});});
app.use(["/admin-pro","/api/admin"],(req,res,next)=>{const h=req.headers.authorization||"";const b=Buffer.from(h.replace("Basic ",""),"base64").toString();if(b==="admin:Salsabil2027!")return next();res.set("WWW-Authenticate","Basic realm=Admin");res.status(401).send("Acces reserve Administrateur");});
app.use(["/admin-pro","/api/admin","/agence","/agence.html"],(req,res,next)=>{const h=req.headers.authorization||"";const b=Buffer.from(h.replace("Basic ",""),"base64").toString();if(b==="admin:Salsabil2027!")return next();res.set("WWW-Authenticate","Basic realm=Espace Pro");res.status(401).send("Acces reserve aux agences abonnees et a l administrateur");});
require('./adminPro')(app);
app.listen(PORT, () => console.log(`VitrineImmo QR prêt sur le port ${PORT}`));

