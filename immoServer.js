const express = require('express');
const mongoose = require('mongoose');
const path = require('path');
const fs = require('fs');
const QRCode = require('qrcode');
const app = express();
const PORT = process.env.PORT || 5003;

app.use(["/admin-pro", "/api/admin"], (req, res, next) => {
  const h = req.headers.authorization || "";
  const b = Buffer.from(h.replace("Basic ", ""), "base64").toString();
  if (b === "admin:" + (process.env.ADMIN_PASS || "ChangeMoi2027!")) return next();
  res.set("WWW-Authenticate", "Basic realm=Admin Salsabil");
  res.status(401).send("Acces reserve Administrateur");
});

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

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

app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'public/index.html')));
app.get('/qr.png', async (req, res) => {
  const u = req.query.u || `${req.protocol}://${req.get('host')}/scan?lang=en&agence=Doha%20Prestige%20Realty&bien=Luxury%20Penthouse%20-%20The%20Pearl%20Doha%20(4,200,000%20QAR)`;
  res.type('png').send(await QRCode.toBuffer(u, { width: 300, margin: 2 }));
});
app.get('/tour360', (req, res) => {
  const bien = req.query.bien || 'Luxury Penthouse - The Pearl, Doha';
  res.send(`<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>360 Tour</title><link rel="stylesheet" href="https://jsdelivr.net"/><script src="https://jsdelivr.net"></script><style>body,html{margin:0;height:100%;font-family:system-ui;background:#0f172a;color:#fff}#panorama{width:100%;height:100%}.bar{position:fixed;top:12px;left:12px;right:12px;z-index:10;background:rgba(15,23,42,.85);padding:12px 16px;border-radius:12px;display:flex;justify-content:space-between;align-items:center;border:1px solid #38bdf8}.btn{background:#10b981;color:#022c22;padding:8px 14px;border-radius:8px;text-decoration:none;font-weight:700;font-size:13px}</style></head><body><div class="bar"><div><strong>🥽 360° View</strong><br><small>${bien}</small></div><a class="btn" href="javascript:history.back()">← Back</a></div><div id="panorama"></div><script>pannellum.viewer('panorama',{type:'equirectangular',panorama:'https://pannellum.org});</script></body></html>`);
});

app.get('/scan', (req, res) => {
  const isEn = req.query.lang === 'en';
  const agence = req.query.agence || (isEn ? 'Doha Prestige Realty' : 'Agence Immobilière');
  const bien = req.query.bien || (isEn ? 'Luxury Penthouse - The Pearl, Doha (4,200,000 QAR)' : 'Bien en vitrine');
  const v3d = req.query.v3d || `/tour360?bien=${encodeURIComponent(bien)}`;
  const t = isEn
    ? { title: 'Interested in this property?', ref: 'Property:', tour: '🥽 Launch 3D / 360° Tour', req: 'Request', o1: '📅 Schedule viewing', o2: '📄 Brochure & plans', o3: '🏡 Valuation', nm: 'Full Name *', nph: 'Tariq Al-Mansoor', ph: 'Mobile / WhatsApp *', pph: '+974 5512 3456', ms: 'Preferred time', mph: 'Tomorrow evening...', ok: `I agree that <strong>${agence}</strong> may contact me.`, sub: 'Request Instant Callback', sw: `<a href="/scan?lang=fr&agence=${encodeURIComponent(agence)}&bien=${encodeURIComponent(bien)}" style="float:right;font-size:12px;color:#0284c7">🇫🇷 Français</a>` }
    : { title: 'Ce bien vous intéresse ?', ref: 'Réf :', tour: '🥽 Lancer la Visite 3D / 360°', req: 'Demande', o1: '📅 Planifier une visite', o2: '📄 Recevoir le dossier', o3: '🏡 Faire estimer', nm: 'Nom & Prénom *', nph: 'Thomas Laurent', ph: 'Téléphone mobile *', pph: '06 12 34 56 78', ms: 'Disponibilités', mph: 'Le soir après 18h...', ok: `J'accepte que <strong>${agence}</strong> me recontacte (<a href="/legal" target="_blank">RGPD</a>).`, sub: 'Demander à être rappelé', sw: `<a href="/scan?lang=en&agence=${encodeURIComponent(agence)}&bien=${encodeURIComponent(bien)}" style="float:right;font-size:12px;color:#0284c7">🇬🇧 English</a>` };
  res.send(`<!DOCTYPE html><html lang="${isEn?'en':'fr'}"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${agence}</title><style>body{font-family:system-ui;background:#f1f5f9;color:#0f172a;margin:0;padding:16px}.card{max-width:450px;margin:auto;background:#fff;border-radius:16px;padding:22px;box-shadow:0 8px 20px rgba(0,0,0,.08)}.badge{background:#e0f2fe;color:#0369a1;font-weight:700;font-size:12px;padding:5px 12px;border-radius:20px}h1{font-size:20px;margin:12px 0 6px}.bien{background:#f8fafc;border-left:4px solid #0284c7;padding:10px;font-size:14px;margin-bottom:14px}label{display:block;font-size:13px;font-weight:600;margin:10px 0 4px}input,select,textarea{width:100%;padding:11px;border:1px solid #cbd5e1;border-radius:8px;font-size:14px;box-sizing:border-box}.rgpd{display:flex;gap:8px;margin-top:12px;font-size:12px;color:#475569}.rgpd input{width:auto;margin-top:3px}button{width:100%;background:#0284c7;color:#fff;border:none;padding:14px;border-radius:8px;font-size:15px;font-weight:700;margin-top:16px;cursor:pointer}</style></head><body><div class="card">${t.sw}<span class="badge">🏠 ${agence}</span><h1>${t.title}</h1><div class="bien">${t.ref} <strong>${bien}</strong></div><a href="${v3d}" style="display:block;text-align:center;background:#10b981;color:#022c22;font-weight:800;padding:13px;border-radius:8px;text-decoration:none;margin-bottom:14px">${t.tour}</a><form method="POST" action="/api/lead"><input type="hidden" name="lang" value="${isEn?'en':'fr'}"><input type="hidden" name="agence" value="${agence}"><input type="hidden" name="bien" value="${bien}"><label>${t.req}</label><select name="projet"><option>${t.o1}</option><option>${t.o2}</option><option>${t.o3}</option></select><label>${t.nm}</label><input name="nom" required placeholder="${t.nph}"><label>${t.ph}</label><input type="tel" name="telephone" required placeholder="${t.pph}"><label>${t.ms}</label><textarea name="message" rows="2" placeholder="${t.mph}"></textarea><div class="rgpd"><input type="checkbox" id="c" name="consent" required><label for="c" style="margin:0;font-weight:normal">${t.ok}</label></div><button type="submit">${t.sub}</button></form></div></body></html>`);
});
app.post('/api/lead', async (req, res) => {
  const { agence, bien, projet, nom, telephone, message, consent, lang } = req.body;
  if (!consent) return res.status(400).send('Consent required.');
  const isEn = lang === 'en';
  const dateStr = isEn ? new Date().toLocaleString('en-GB', { timeZone: 'Asia/Qatar' }) + ' (Doha)' : new Date().toLocaleString('fr-FR', { timeZone: 'Europe/Paris' }) + ' (Paris)';
  await saveLead({ date: dateStr, agence, bien, projet, nom, telephone, message: message || '-', rgpdConsent: true });
  res.send(`<!DOCTYPE html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="font-family:system-ui;text-align:center;padding:40px;background:#f1f5f9"><div style="max-width:400px;margin:auto;background:#fff;padding:24px;border-radius:12px"><h2 style="color:#059669">✅ ${isEn ? 'Request sent to ' + agence + '!' : 'Demande transmise à ' + agence + ' !'}</h2><p>${isEn ? 'Thank you' : 'Merci'} <strong>${nom}</strong> (${telephone}).</p><a href="${isEn ? '/qatar' : '/dashboard'}" style="color:#0284c7;font-weight:600">${isEn ? 'Back to Qatar Showcase' : 'Voir le Dashboard'}</a></div></body></html>`);
});

app.get('/dashboard', async (req, res) => {
  const filterAg = req.query.agence || '', allLeads = await getLeads(), leads = filterAg ? allLeads.filter(l => l.agence === filterAg) : allLeads;
  const rows = leads.map(l => `<tr><td>${l.date}</td><td><strong>${l.agence}</strong></td><td>${l.bien}</td><td>${l.projet}</td><td>${l.nom}</td><td><strong>${l.telephone}</strong></td><td>${l.message}</td></tr>`).join('');
  res.send(`<!DOCTYPE html><html><head><meta charset="UTF-8"><title>Dashboard FR & Qatar</title><style>body{font-family:system-ui;background:#0f172a;color:#f8fafc;padding:24px;max-width:1050px;margin:auto}h1{color:#38bdf8}.panel{background:#1e293b;border:1px solid #334155;padding:20px;border-radius:12px;margin:20px 0;display:flex;gap:20px;flex-wrap:wrap}.fg{flex:1;min-width:260px}input,select{width:100%;padding:10px;margin:6px 0 12px;border-radius:6px;border:1px solid #475569;background:#0f172a;color:#fff;box-sizing:border-box}button{background:#10b981;color:#022c22;border:none;padding:11px 16px;border-radius:6px;font-weight:700;cursor:pointer}.qr{background:#fff;color:#0f172a;padding:16px;border-radius:10px;text-align:center}table{width:100%;border-collapse:collapse;background:#1e293b;font-size:14px}th,td{padding:11px;text-align:left;border-bottom:1px solid #334155}th{background:#0284c7}a.lk{color:#38bdf8;text-decoration:none;margin-right:15px}</style></head><body><a class="lk" href="/">🇫🇷 Accueil France</a><a class="lk" href="/qatar">🇶🇦 Qatar Demo</a><h1>🏢 Dashboard Agence (France & Qatar)</h1><div class="panel"><div class="fg"><label>Marché</label><select id="lg"><option value="en">🇶🇦 Qatar / GCC (English - QAR)</option><option value="fr">🇫🇷 France (Français - €)</option></select><label>Agence</label><input id="ag" value="${filterAg || 'Doha Prestige Realty'}"><label>Bien</label><input id="bi" value="Luxury Penthouse - The Pearl, Doha (4,200,000 QAR)"><label>Lien 3D / Upload</label><input id="v3" placeholder="Optionnel (lecteur 360° intégré par défaut)"><input type="file" id="upMedia" accept="image/*,video/*" style="margin-bottom:10px"><button type="button" onclick="genQR()">🔄 Actualiser le QR Code</button></div><div class="qr"><div id="qt" style="font-weight:700;margin-bottom:8px">${filterAg || 'Doha Prestige Realty'}</div><img id="qi" src="/qr.png" style="width:190px;height:190px"></div></div><table><thead><tr><th>Date</th><th>Agence</th><th>Bien</th><th>Demande</th><th>Prospect</th><th>Téléphone</th><th>Dispo</th></tr></thead><tbody>${rows || '<tr><td colspan="7">Aucun prospect</td></tr>'}</tbody></table><script>document.getElementById("upMedia").onchange=async e=>{const f=e.target.files[0];if(!f)return;const r=await fetch("/api/upload",{method:"POST",headers:{"x-ext":f.name.split(".").pop()},body:f});const j=await r.json();document.getElementById("v3").value=location.origin+j.url;genQR();};function genQR(){const lg=document.getElementById('lg').value,ag=document.getElementById('ag').value,bi=document.getElementById('bi').value,v3=document.getElementById('v3').value,u=location.origin+'/scan?lang='+lg+'&agence='+encodeURIComponent(ag)+'&bien='+encodeURIComponent(bi)+(v3?'&v3d='+encodeURIComponent(v3):'');document.getElementById('qt').textContent=ag;document.getElementById('qi').src='/qr.png?u='+encodeURIComponent(u)+'&t='+Date.now();}</script></body></html>`);
});

app.get('/legal', (req, res) => {
  const cgu = fs.existsSync(path.join(__dirname, 'CGU_CGV_Immo.md')) ? fs.readFileSync(path.join(__dirname, 'CGU_CGV_Immo.md'), 'utf8') : '';
  const rgpd = fs.existsSync(path.join(__dirname, 'PolitiqueConfidentialite_Immo.md')) ? fs.readFileSync(path.join(__dirname, 'PolitiqueConfidentialite_Immo.md'), 'utf8') : '';
  res.send(`<!DOCTYPE html><html><head><meta charset="UTF-8"><title>Legal & RGPD</title></head><body style="font-family:system-ui;max-width:800px;margin:30px auto;padding:20px"><pre style="white-space:pre-wrap">${cgu}\n\n---\n\n${rgpd}</pre></body></html>`);
});

fs.mkdirSync(path.join(__dirname, "public/uploads"), { recursive: true });
app.post("/api/upload", express.raw({ type: "*/*", limit: "50mb" }), (req, res) => {
  const ext = (req.headers["x-ext"] || "jpg").replace(/[^a-z0-9]/gi, "");
  const name = "bien_" + Date.now() + "." + ext;
  fs.writeFileSync(path.join(__dirname, "public/uploads", name), req.body);
  res.json({ url: "/uploads/" + name });
});

require('./adminPro')(app);

app.get("/qatar", (req, res) => {
  const demoUrl = `${req.protocol}://${req.get('host')}/scan?lang=en&agence=Doha%20Prestige%20Realty&bien=Luxury%20Penthouse%20-%20The%20Pearl%20Doha%20(4,200,000%20QAR)`;
  res.send(`<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>VitrineImmo 3D • Qatar Showcase</title><style>body{margin:0;font-family:system-ui;background:#0f172a;color:#fff;padding:30px 20px}.box{max-width:1000px;margin:auto}.hero{display:flex;gap:30px;align-items:center;justify-content:space-between;flex-wrap:wrap}.hero-text{flex:1;min-width:300px}.qr-box{background:#fff;color:#0f172a;padding:20px;border-radius:16px;text-align:center;box-shadow:0 10px 30px rgba(56,189,248,.25)}.badge{display:inline-block;background:#1e293b;border:1px solid #38bdf8;color:#38bdf8;padding:6px 14px;border-radius:20px;font-size:.85rem;margin-bottom:16px}h1{font-size:2.2rem;margin:0 0 16px}p{color:#cbd5e1;font-size:1.05rem;line-height:1.6}.btns{display:flex;gap:12px;flex-wrap:wrap;margin:24px 0}.btn{padding:13px 20px;border-radius:10px;text-decoration:none;font-weight:700}.wa{background:#25d366;color:#022c22}.demo{background:#38bdf8;color:#0f172a}.dash{background:#1e293b;color:#fff;border:1px solid #475569}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:20px;margin-top:36px}.card{background:#1e293b;border:1px solid #334155;padding:22px;border-radius:14px}h3{margin-top:0;color:#38bdf8}</style></head><body><div class="box"><div class="hero"><div class="hero-text"><span class="badge">🇶🇦 Qatar PropTech Edition • 3D & QR Engine</span><h1>Turn Every Property Window & Brochure into a 24/7 3D Virtual Tour</h1><p>Already operating in France and built to scale across Doha & GCC agencies and off-plan developers. Buyers scan a QR code and explore properties in 360° instantly—with zero app download.</p><div class="btns"><a class="btn demo" href="${demoUrl}">📱 Test Live Mobile Scan</a><a class="btn dash" href="/dashboard">🏢 Agency Dashboard (FR/EN)</a><a class="btn wa" href="/">🇫🇷 Version Française</a></div></div><div class="qr-box"><div style="font-weight:800;color:#0284c7;font-size:13px;margin-bottom:6px">LIVE JURY DEMO</div><img src="/qr.png?u=${encodeURIComponent(demoUrl)}" style="width:190px;height:190px"><div style="font-size:13px;font-weight:700;margin-top:6px">Scan with your phone</div><div style="font-size:11px;color:#64748b">The Pearl, Doha • 4.2M QAR</div></div></div><div class="grid"><div class="card"><h3>Proven in Europe, Ready for GCC</h3><p>Active SaaS architecture in France (EUR) and localized for Qatar (QAR) with multi-timezone lead tracking.</p></div><div class="card"><h3>Smart QR Flyers in 5 Seconds</h3><p>Auto-generate print-ready property sheets with dynamic QR codes for storefronts and Cityscape Qatar.</p></div><div class="card"><h3>Scalable SaaS Model</h3><p>34.90 €/mo in France • 450 QAR/mo in Qatar. Unlimited properties, 360° web tours, zero commission.</p></div></div></div></body></html>`);
});

app.listen(PORT, () => console.log(`VitrineImmo QR prêt sur le port ${PORT}`));


