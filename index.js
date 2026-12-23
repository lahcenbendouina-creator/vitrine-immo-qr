require('dotenv').config();
const express = require('express');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { createClient } = require('@supabase/supabase-js');
const stripe = process.env.STRIPE_SECRET_KEY ? require('stripe')(process.env.STRIPE_SECRET_KEY) : null;

const app = express();
const PORT = process.env.PORT || 3001;
const ADMIN_PASS = process.env.ADMIN_PASS;
const DB_PATH = path.join(__dirname, 'db.json');

const supabase = (process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_KEY)
  ? createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY)
  : null;

app.use(express.json({ limit: '15mb' }));

app.use((req, res, next) => {
  if (req.path === '/admin.html' || req.path === '/inscrits.html') {
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  }
  next();
});

app.use(express.static(path.join(__dirname, 'public')));

async function readDB() {
  if (supabase) {
    const { data, error } = await supabase.from('dar3d_store').select('data').eq('id', 1).single();
    if (!error && data && data.data) return data.data;
  }
  if (!fs.existsSync(DB_PATH)) {
    fs.writeFileSync(DB_PATH, JSON.stringify({ biens: [], leads: [], seq: 0 }, null, 2), 'utf8');
  }
  return JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
}

async function writeDB(newData) {
  if (supabase) {
    const { error } = await supabase.from('dar3d_store').upsert({ id: 1, data: newData });
    if (error) console.error('Erreur Supabase writeDB:', error.message);
  }
  fs.writeFileSync(DB_PATH, JSON.stringify(newData, null, 2), 'utf8');
}

function checkAuth(req, res, next) {
  if (!ADMIN_PASS) return res.status(503).json({ error: 'ADMIN_PASS non configuré' });
  const provided = String(req.headers['x-admin-pass'] || '');
  const expected = String(ADMIN_PASS);
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return res.status(401).json({ error: 'Mot de passe incorrect' });
  }
  next();
}

app.get('/api/biens', async (req, res) => {
  const db = await readDB();
  const publicBiens = (db.biens || [])
    .filter(b => b.statut === 'valide')
    .map(({ proprioSecret, justificatifImg, ...rest }) => ({
      ...rest,
      has3D: Boolean(rest.scenes3D && rest.scenes3D[0] && rest.scenes3D[0].panorama)
    }));
  res.json(publicBiens);
});

app.post('/api/proprio/biens', async (req, res) => {
  const db = await readDB();
  const id = 'PROP-' + Math.floor(100 + Math.random() * 900);
  const type = req.body.type === 'vente' ? 'vente' : 'location';
  const commissionPct = 0;

  const newBien = {
    id,
    titre: req.body.titre,
    type,
    ville: req.body.ville,
    prix: Number(req.body.prix),
    unite: type === 'location' ? '/ nuit' : 'FAI',
    commissionPct,
    commissionAccepteeLe: new Date().toISOString(),
    surface: req.body.surface || '100 m²',
    chambres: Number(req.body.chambres) || 2,
    description: req.body.description,
    proprioSecret: `${req.body.proprioNom} — Contact: ${req.body.proprioTel} — Adresse: ${req.body.proprioAdresse} | Vérif: ${req.body.justificatifTexte || 'Photo jointe'}`,
    photos: req.body.photos || [],
    justificatifImg: req.body.justificatifImg || '',
    statut: 'en_attente',
    createdAt: new Date().toISOString(),
    scenes3D: [{ id: 'vue1', nom: 'Vue Principale 360°', panorama: req.body.panoramaUrl || (req.body.photos && req.body.photos[0]) || '', hotspots: [] }]
  };

  db.biens = db.biens || [];
  db.biens.unshift(newBien);
  await writeDB(db);

  const { proprioSecret, justificatifImg, ...safeBien } = newBien;
  res.json({ success: true, bien: safeBien });
});

app.post('/api/leads', async (req, res) => { try { const tk=process.env.TELEGRAM_BOT_TOKEN, cid=process.env.TELEGRAM_CHAT_ID; if(tk&&cid){ const msg='?? NOUVELLE INSCRIPTION VITRINE IMMO 3D !\n'+JSON.stringify(req.body); fetch('https://telegram.org',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({chat_id:cid,text:msg})}).catch(()=>{}); } } catch(e){} 
  const db = await readDB();
  db.seq = (db.seq || 0) + 1;
  const leadId = 'LEAD-' + db.seq;
  const montantCommission = Number(req.body.commissionSecurisee) || 10;

  const newLead = {
    id: leadId,
    bienId: req.body.bienId,
    bienTitre: req.body.bienTitre,
    type: req.body.type,
    clientNom: req.body.clientNom,
    clientTel: req.body.clientTel,
    datesOuBudget: req.body.datesOuBudget,
    montantTotal: req.body.montantTotal,
    commissionSecurisee: montantCommission,
    statut: 'En attente paiement Stripe',
    createdAt: new Date().toISOString()
  };

  db.leads = db.leads || [];
  db.leads.unshift(newLead);
  await writeDB(db);

  if (stripe) {
    try {
      const origin = `${req.protocol}://${req.get('host')}`;
      const session = await stripe.checkout.sessions.create({
        payment_method_types: ['card'],
        mode: 'payment',
        metadata: { leadId },
        line_items: [{
          price_data: {
            currency: 'eur',
            product_data: {
              name: `Dar3D Maroc — Commission réservation (${req.body.bienTitre})`,
              description: `Déblocage immédiat des coordonnées du propriétaire (${req.body.datesOuBudget})`
            },
            unit_amount: Math.round(montantCommission * 100)
          },
          quantity: 1
        }],
        success_url: `${origin}/?session_id={CHECKOUT_SESSION_ID}&lead=${leadId}`,
        cancel_url: `${origin}/?canceled=1`
      });
      return res.json({ success: true, checkoutUrl: session.url });
    } catch (err) {
      console.error('Erreur Stripe:', err.message);
    }
  }
  res.json({ success: true, lead: newLead });
});

app.get('/api/unlock', async (req, res) => {
  const { session_id, lead } = req.query;
  if (!stripe || !session_id || !lead) return res.status(400).json({ error: 'Paramètres manquants' });
  try {
    const session = await stripe.checkout.sessions.retrieve(session_id);
    if (session.payment_status === 'paid' && session.metadata && session.metadata.leadId === lead) {
      const db = await readDB();
      const l = (db.leads || []).find(x => x.id === lead);
      if (l) {
        l.statut = 'Acompte encaissé ?';
        await writeDB(db);
        const bien = (db.biens || []).find(b => b.id === l.bienId);
        return res.json({
          unlocked: true,
          bienTitre: l.bienTitre,
          proprioSecret: bien ? bien.proprioSecret : 'Contact disponible dans votre dossier'
        });
      }
    }
    res.status(402).json({ unlocked: false });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get('/api/admin/data', checkAuth, async (req, res) => {
  res.json(await readDB());
});

app.post('/api/admin/biens', checkAuth, async (req, res) => {
  const db = await readDB();
  const id = 'MAR-' + Math.floor(100 + Math.random() * 900);
  const newBien = {
    id,
    titre: req.body.titre,
    type: req.body.type,
    ville: req.body.ville,
    prix: Number(req.body.prix),
    unite: req.body.type === 'location' ? '/ nuit' : 'FAI',
    commissionPct: Number(req.body.commissionPct),
    surface: req.body.surface || '100 m²',
    chambres: Number(req.body.chambres) || 2,
    description: req.body.description,
    proprioSecret: req.body.proprioSecret || 'Non renseigné',
    statut: 'valide',
    createdAt: new Date().toISOString(),
    scenes3D: [{ id: 'vue1', nom: 'Vue Principale 360°', panorama: req.body.panoramaUrl || (req.body.photos && req.body.photos[0]) || '', hotspots: [] }]
  };
  db.biens = db.biens || [];
  db.biens.unshift(newBien);
  await writeDB(db);
  res.json({ success: true, bien: newBien });
});

app.patch('/api/admin/biens/:id/valider', checkAuth, async (req, res) => {
  const db = await readDB();
  const bien = (db.biens || []).find(b => b.id === req.params.id);
  if (bien) { bien.statut = 'valide'; await writeDB(db); }
  res.json({ success: true });
});

app.delete('/api/admin/biens/:id', checkAuth, async (req, res) => {
  const db = await readDB();
  db.biens = (db.biens || []).filter(b => b.id !== req.params.id);
  await writeDB(db);
  res.json({ success: true });
});

app.patch('/api/admin/leads/:id', checkAuth, async (req, res) => {
  const db = await readDB();
  const lead = (db.leads || []).find(l => l.id === req.params.id);
  if (lead) { Object.assign(lead, req.body); await writeDB(db); }
  res.json({ success: true });
});

app.get('/admin-pro', checkAuth, (req, res) => { res.send('<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><title>Admin Vitrine Immo 3D</title><style>body{background:#0f172a;color:#f8fafc;font-family:sans-serif;padding:20px}table{width:100%;border-collapse:collapse;background:#1e293b;border-radius:8px;overflow:hidden}th,td{padding:12px;border-bottom:1px solid #334155;text-align:left;font-size:13px}th{background:#020617;color:#38bdf8}.btn{border:none;padding:6px 10px;border-radius:5px;cursor:pointer;font-weight:bold;margin-right:4px;font-size:12px}.pay{background:#10b981;color:#052e16}.unpay{background:#f59e0b;color:#000}.tog{background:#6366f1;color:#fff}.rel{background:#0ea5e9;color:#fff}</style></head><body><h2>Espace Admin - Gestion Clients, Paiements & Relances (Vitrine Immo 3D)</h2><table><thead><tr><th>Date</th><th>Agence / Client</th><th>Contact</th><th>Paiement</th><th>Acces</th><th>Actions Rapides</th></tr></thead><tbody id="tb"></tbody></table><script>async function load(){const r=await fetch("/api/admin/leads");const d=await r.json();const L=Array.isArray(d)?d:(d.leads||[]);document.getElementById("tb").innerHTML=L.map(l=>`<tr><td>${(l.date||"").slice(0,10)}</td><td><b>${l.agence||l.nom||"Client"}</b></td><td>${l.email||""}<br>${l.tel||""}</td><td><b style="color:${l.paye?"#34d399":"#fbbf24"}">${l.paye?"PAYE (34,90 EUR)":"ESSAI / A RELANCER"}</b></td><td><b style="color:${l.actif===false?"#f87171":"#34d399"}">${l.actif===false?"DESACTIVE":"ACTIF"}</b></td><td><button class="btn ${l.paye?"unpay":"pay"}" onclick="upd('${l.id}',{paye:${!l.paye}})">${l.paye?"Marquer Impaye":"Marquer Paye"}</button><button class="btn tog" onclick="upd('${l.id}',{actif:${l.actif===false}})">${l.actif===false?"Activer":"Desactiver"}</button><button class="btn rel" onclick="relance('${l.id}','${l.email||""}','${(l.agence||l.nom||"").replace(/'/g,"")}')">Relancer Email</button></td></tr>`).join("");}async function upd(id,b){await fetch("/api/admin/leads/"+id,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify(b)});load();}async function relance(id,email,nom){if(!email)return alert("Pas d email");const r=await fetch("/api/admin/relance",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({id,email,nom})});const j=await r.json();alert(j.ok?"Relance envoyee a "+email:"Erreur: "+(j.err||"Verifier PROSPECTION_EMAIL"));load();}load();</script></body></html>'); });
app.get('/api/admin/leads', checkAuth, async (req, res) => { const db = await readDB(); res.json(db.leads || []); });
app.post('/api/admin/relance', checkAuth, async (req, res) => { try { const nm = require('nodemailer'); const tr = nm.createTransport({ service: 'gmail', auth: { user: process.env.PROSPECTION_EMAIL, pass: process.env.PROSPECTION_EMAIL_PASS } }); await tr.sendMail({ from: '"Vitrine Immo 3D" <'+process.env.PROSPECTION_EMAIL+'>', to: req.body.email, subject: 'Finalisez votre acces Vitrine Immo 3D (34,90 EUR TTC/mois)', text: 'Bonjour '+(req.body.nom||'')+',\n\nVotre periode d essai Vitrine Immo 3D arrive a echeance. Pour maintenir vos visites 360 actives sans interruption, activez votre abonnement (34,90 EUR TTC/mois) directement depuis votre Espace Pro Agence sur https://onrender.com equipe Vitrine Immo 3D' }); res.json({ ok: true }); } catch (e) { res.json({ ok: false, err: e.message }); } });
app.listen(PORT, () => {
  const stockage = supabase ? 'Supabase Cloud' : 'Local db.json';
  console.log(`? Dar3D en ligne sur http://localhost:${PORT} (Stockage: ${stockage})`);
});


