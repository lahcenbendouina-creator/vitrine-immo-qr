const http = require("http"), nodemailer = require("nodemailer"), { exec } = require("child_process");
const targets = [
  { name: "FGREALTY Qatar", email: "info@fgrealty.qa" },
  { name: "NelsonPark Property", email: "info@nelsonparkproperty.com" },
  { name: "Coreo Real Estate", email: "info@coreo.qa" },
  { name: "Steps Real Estate", email: "info@steps.com.qa" },
  { name: "Capstone Property", email: "info@capstone.qa" }
];
http.createServer(async (req, res) => {
  if (req.method === "POST") {
    let body = ""; req.on("data", c => body += c);
    req.on("end", async () => {
      const p = new URLSearchParams(body);
      const user = p.get("user").trim(), pass = p.get("pass").replace(/\s+/g, "");
      const tr = nodemailer.createTransport({ service: "gmail", tls: { rejectUnauthorized: false }, auth: { user, pass } });
      let log = "";
      try {
        for (const t of targets) {
          await tr.sendMail({ from: `"Lahcen - VitrineImmo 3D" <${user}>`, to: t.email, subject: `3D Virtual Tours & QR Engine for ${t.name} (Doha)`, text: `As-salamu alaykum ${t.name} Team,\n\nI am Lahcen, founder of VitrineImmo 3D (already operating in France). We help real estate agencies in Doha turn any window display or brochure into a 24/7 3D Digital Twin with zero app download.\n\nTest our live Doha Penthouse 3D demo right now:\nhttps://vitrineimmo-qatar.netlify.app WhatsApp: +33 6 22 05 67 66\n\nBest regards,\nLahcen - Founder, VitrineImmo 3D` });
          log += `✅ Envoyé à : ${t.email}<br>`;
        }
      } catch (e) { log += `❌ Erreur : ${e.message}`; }
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(`<body style="font-family:sans-serif;background:#0f172a;color:#fff;padding:40px"><h2>Résultat de l'envoi Qatar :</h2><p>${log}</p><a href="/" style="color:#38bdf8">← Retour</a></body>`);
    });
    return;
  }
  res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
  res.end(`<body style="font-family:sans-serif;background:#0f172a;color:#fff;padding:40px;max-width:500px;margin:auto"><h2>🚀 Envoi Prospection Qatar</h2><form method="POST"><label>Votre adresse Gmail :</label><br><input name="user" value="lahcen.bendouina@gmail.com" style="width:100%;padding:10px;margin:8px 0 16px"><br><label>Code de 16 lettres Google :</label><br><input name="pass" placeholder="Collez ici les 16 lettres" required style="width:100%;padding:10px;margin:8px 0 20px"><br><button style="background:#10b981;color:#022c22;padding:14px 20px;border:none;border-radius:8px;font-weight:bold;cursor:pointer;width:100%">📨 Lancer l'envoi aux agences de Doha</button></form></body>`);
}).listen(4321, () => exec("start http://localhost:4321"));
