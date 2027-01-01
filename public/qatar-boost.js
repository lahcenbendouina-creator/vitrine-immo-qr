(function(){
  const bar = document.createElement('div');
  bar.style.cssText = 'position:fixed;bottom:18px;right:18px;z-index:9999;display:flex;gap:10px;align-items:center;background:rgba(15,23,42,0.95);padding:10px 16px;border-radius:50px;border:1px solid #38bdf8;box-shadow:0 10px 25px rgba(0,0,0,0.5);font-family:system-ui,-sans-serif';
  bar.innerHTML = `<button id="qb-lang" style="background:#1e293b;color:#fff;border:1px solid #38bdf8;padding:8px 14px;border-radius:20px;cursor:pointer;font-weight:600">EN (Qatar Demo)</button><a href="https://wa.me/?text=Hello%2C%20I%20want%20to%20book%20a%203D%20property%20tour%20via%20VitrineImmo%20QR" target="_blank" style="background:#25d366;color:#000;padding:8px 16px;border-radius:20px;text-decoration:none;font-weight:700">WhatsApp Instant Visit</a>`;
  document.body.appendChild(bar);
  let en = false;
  document.getElementById('qb-lang').addEventListener('click', () => {
    en = !en;
    document.getElementById('qb-lang').textContent = en ? 'FR (France)' : 'EN (Qatar Demo)';
    const h1 = document.querySelector('h1');
    if (h1) h1.textContent = en ? 'Transform Your Storefront into a 24/7 3D Property Sho&wcase' : 'Transformez votre vitrine fermée en apporteur de visites 24h/24';
  });
})();