const nodemailer = require("nodemailer");
const targets = [
  { name: "FGREALTY Qatar", email: "info@fgrealty.qa" },
  { name: "NelsonPark Property", email: "info@nelsonparkproperty.com" },
  { name: "Coreo Real Estate", email: "info@coreo.qa" },
  { name: "Steps Real Estate", email: "info@steps.com.qa" },
  { name: "Capstone Property", email: "info@capstone.qa" },
  { name: "Mirage International Property", email: "info@mirageproperty.com" },
  { name: "The Pearl Real Estate", email: "info@thepearlqatar.com" }
];
const transporter = nodemailer.createTransport({
  service: "gmail", tls: { rejectUnauthorized: false },
  auth: { user: process.env.GMAIL_USER, pass: process.env.GMAIL_APP_PASS }
});
async function run() {
  for (const t of targets) {
    await transporter.sendMail({
      from: '"Lahcen - VitrineImmo 3D" <damifood.contact@gmail.com>',
      to: t.email,
      subject: `3D Virtual Tours & QR Engine for ${t.name} (Doha)`,
      text: `As-salamu alaykum ${t.name} Team,\n\nI am Lahcen, founder of VitrineImmo 3D (already operating in France). We help real estate agencies in Doha turn any window display or brochure into a 24/7 3D Digital Twin with zero app download.\n\nTest our live Doha Penthouse 3D demo right now:\nhttps://netlify.app WhatsApp: +33 6 22 05 67 66\n\nBest regards,\nLahcen - Founder, VitrineImmo 3D`
    });
    console.log("Email envoye a :", t.email);
    await new Promise(r => setTimeout(r, 4000));
  }
}
run().catch(console.error);
