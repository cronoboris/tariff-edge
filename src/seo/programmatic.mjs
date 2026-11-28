// Programmatic SEO Engine:
// Auto-generates high-intent B2B tariff directory (/tariffs), individual HS pages (/tariff/:hsCode), and /sitemap.xml

import { lookupTariff } from '../core/engine.mjs';

export const HIGH_VALUE_HS_CATALOG = [
  { code: '850760', name: 'Lithium-Ion Batteries & Energy Storage', category: 'Energy & EV' },
  { code: '854143', name: 'Solar Photovoltaic Modules & Panels', category: 'Energy & EV' },
  { code: '850440', name: 'Power Inverters & EV/Solar Converters', category: 'Energy & EV' },
  { code: '870380', name: 'Battery Electric Vehicles (BEV)', category: 'Energy & EV' },
  { code: '870899', name: 'Automotive Parts & Components', category: 'Automotive' },
  { code: '847130', name: 'Laptops & Portable Computers', category: 'Electronics' },
  { code: '851713', name: 'Smartphones & Cellular Devices', category: 'Electronics' },
  { code: '854231', name: 'Semiconductor Processors & Controllers', category: 'Electronics' },
  { code: '852852', name: 'LCD/OLED Computer Monitors & Displays', category: 'Electronics' },
  { code: '851830', name: 'Headphones, Earbuds & Audio Sets', category: 'Electronics' },
  { code: '880622', name: 'Commercial Drones & Unmanned Aircraft', category: 'Robotics & Aero' },
  { code: '847950', name: 'Industrial Robots & Automation Arms', category: 'Robotics & Aero' },
  { code: '847989', name: 'Specialized Industrial Machinery', category: 'Industrial' },
  { code: '850152', name: 'Industrial AC Electric Motors', category: 'Industrial' },
  { code: '853710', name: 'Electrical Switchgear & Control Panels', category: 'Industrial' },
  { code: '841510', name: 'HVAC & Air Conditioning Units', category: 'Industrial' },
  { code: '760429', name: 'Aluminum Alloy Bars, Rods & Extrusions', category: 'Metals' },
  { code: '760612', name: 'Aluminum Alloy Plates & Sheets', category: 'Metals' },
  { code: '720839', name: 'Hot-Rolled Flat Steel Coils', category: 'Metals' },
  { code: '731815', name: 'Industrial Steel Screws, Bolts & Fasteners', category: 'Metals' },
  { code: '901890', name: 'Medical & Surgical Instruments', category: 'Healthcare' },
  { code: '902110', name: 'Orthopedic & Fracture Appliances', category: 'Healthcare' },
  { code: '330499', name: 'Skincare & Beauty Cosmetics (K-Beauty)', category: 'Consumer & Retail' },
  { code: '330420', name: 'Eye Make-Up & Cosmetic Preparations', category: 'Consumer & Retail' },
  { code: '610910', name: 'Knitted Cotton T-Shirts & Apparel', category: 'Apparel' },
  { code: '611020', name: 'Cotton Sweaters, Pullovers & Hoodies', category: 'Apparel' },
  { code: '620342', name: 'Men’s Cotton Trousers & Denim Jeans', category: 'Apparel' },
  { code: '640411', name: 'Athletic & Sports Footwear', category: 'Apparel' },
  { code: '420222', name: 'Handbags & Travel Luggage', category: 'Consumer & Retail' },
  { code: '940360', name: 'Wooden Commercial & Home Furniture', category: 'Home & Living' },
  { code: '940130', name: 'Ergonomic Office Swivel Chairs', category: 'Home & Living' },
  { code: '392690', name: 'Precision Molded Plastic Components', category: 'Materials' },
  { code: '401110', name: 'Passenger Vehicle Rubber Tires', category: 'Automotive' },
  { code: '090121', name: 'Roasted Coffee Beans', category: 'Food & Bev' },
  { code: '210690', name: 'Dietary Supplements & Nutrition Extracts', category: 'Food & Bev' },
  { code: '950300', name: 'Toys, Models & Consumer Collectibles', category: 'Consumer & Retail' }
];

function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildSitemapXml(baseUrl = 'https://tariff-edge.onrender.com') {
  const cleanBase = baseUrl.replace(/\/$/, '');
  const urls = [
    `${cleanBase}/`,
    `${cleanBase}/widget`,
    `${cleanBase}/tariffs`,
    ...HIGH_VALUE_HS_CATALOG.map((item) => `${cleanBase}/tariff/${item.code}`)
  ];
  const entries = urls
    .map(
      (u) => `  <url>\n    <loc>${esc(u)}</loc>\n    <changefreq>weekly</changefreq>\n    <priority>${u.endsWith('/') ? '1.0' : '0.8'}</priority>\n  </url>`
    )
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</urlset>`;
}

export function renderTariffDirectoryPage() {
  const cards = HIGH_VALUE_HS_CATALOG.map(
    (item) => `<a class="item" href="/tariff/${esc(item.code)}">
      <div class="meta"><span>HS ${esc(item.code)}</span><span>${esc(item.category)}</span></div>
      <strong>${esc(item.name)}</strong>
      <div class="go">Compare US · UK · EU Duty &amp; FTA Savings →</div>
    </a>`
  ).join('\n');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>Global Import Tariff Directory (US HTS · UK HMRC · EU TARIC) | TariffEdge</title>
  <meta name="description" content="Browse live official US, UK, and EU import duty rates, FTA savings, and landed-cost calculators for top traded HS codes." />
  <style>
    body{margin:0;font-family:Inter,system-ui,sans-serif;background:#080c17;color:#eaf0ff}
    .wrap{max-width:1140px;margin:0 auto;padding:32px 20px 64px}
    .nav{display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #243252;padding-bottom:16px;margin-bottom:26px}
    a{text-decoration:none;color:inherit}
    .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:14px}
    .item{background:#101729;border:1px solid #243252;border-radius:12px;padding:16px;display:block;transition:border-color .15s}
    .item:hover{border-color:#10b981}
    .meta{display:flex;justify-content:space-between;font-size:.76rem;color:#93c5fd;font-family:monospace;margin-bottom:6px}
    .go{font-size:.8rem;color:#34d399;margin-top:8px}
  </style>
</head>
<body>
  <div class="wrap">
    <div class="nav">
      <a href="/" style="font-weight:800;font-size:1.15rem">TariffEdge</a>
      <a href="/" style="color:#34d399;font-weight:700">← Back to Sourcing Arbitrage Calculator</a>
    </div>
    <h1 style="margin:0 0 8px">Live Global Tariff Directory (US · UK · EU)</h1>
    <p style="color:#93a6cc;margin:0 0 24px">Click any HS code for live official USITC HTS, UK HMRC, and EU TARIC import duty schedules.</p>
    <div class="grid">${cards}</div>
  </div>
</body>
</html>`;
}

export async function renderProgrammaticTariffPage(hsCode, originCountry = 'CN') {
  const cleanCode = String(hsCode || '').replace(/[^0-9]/g, '').slice(0, 10);
  const catalogMatch = HIGH_VALUE_HS_CATALOG.find((c) => cleanCode.startsWith(c.code));
  const data = await lookupTariff({ hsCode: cleanCode, originCountry, jurisdictions: ['US', 'UK', 'EU'], limit: 3 });

  const us = data.jurisdictions.US?.bestMatch;
  const uk = data.jurisdictions.UK?.bestMatch;
  const eu = data.jurisdictions.EU?.bestMatch;
  const titleName = catalogMatch?.name || us?.description || uk?.description || `HS Code ${cleanCode}`;

  const renderCard = (label, item, badge) => {
    if (!item) {
      return `<div class="card"><h3>${esc(label)}</h3><p style="color:#93a6cc">No direct schedule match found for ${esc(cleanCode)}.</p></div>`;
    }
    const alerts = (item.tradeRemedyAlerts || [])
      .map((a) => `<div class="alert"><strong>${esc(a.severity)}:</strong> ${esc(a.title)}</div>`)
      .join('');
    return `
      <div class="card">
        <div class="card-top">
          <span class="badge">${esc(badge)}</span>
          <span class="code">${esc(item.code)}</span>
        </div>
        <h3>${esc(label)}</h3>
        <div class="rate">${esc(item.effectiveRate?.raw || item.effectiveRate?.adValoremPct + '%')}</div>
        <div class="basis">${esc(item.appliedBasis)} · MFN: ${esc(item.mfnRate?.raw || 'N/A')} · VAT: ${esc(item.vatRatePct)}%</div>
        <p class="desc">${esc(item.description)}</p>
        ${alerts}
      </div>`;
  };

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>HS ${esc(cleanCode)} Tariff Rates (US, UK, EU) — ${esc(titleName)} | TariffEdge</title>
  <meta name="description" content="Live official US HTS, UK HMRC, and EU TARIC import duty rates, FTA savings, VAT, and Section 301 alerts for HS ${esc(cleanCode)} (${esc(titleName)})." />
  <style>
    body{margin:0;font-family:Inter,system-ui,-apple-system,sans-serif;background:#0b1020;color:#e6ecff;line-height:1.55}
    .wrap{max-width:1040px;margin:0 auto;padding:32px 20px 64px}
    a{color:#6ee7b7;text-decoration:none}
    .nav{display:flex;justify-content:space-between;align-items:center;margin-bottom:28px;border-bottom:1px solid #1f2a44;padding-bottom:14px}
    .logo{font-weight:800;font-size:1.1rem;color:#fff;letter-spacing:-0.02em}
    h1{font-size:1.9rem;margin:0 0 8px;letter-spacing:-0.02em}
    .sub{color:#9fb0d6;margin:0 0 24px}
    .grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:16px;margin-bottom:28px}
    .card{background:#121a30;border:1px solid #243254;border-radius:14px;padding:18px}
    .card-top{display:flex;justify-content:space-between;align-items:center;margin-bottom:8px}
    .badge{background:#1d4ed8;color:#dbeafe;font-size:.72rem;font-weight:700;padding:3px 8px;border-radius:999px}
    .code{font-family:monospace;color:#93c5fd;font-size:.85rem}
    .rate{font-size:2rem;font-weight:800;color:#34d399;margin:6px 0}
    .basis{font-size:.85rem;color:#a5b4fc;margin-bottom:10px}
    .desc{font-size:.86rem;color:#cbd5e1}
    .alert{margin-top:10px;padding:8px 10px;border-radius:8px;background:#3b1822;border:1px solid #7f1d1d;color:#fecaca;font-size:.8rem}
    .cta{background:linear-gradient(135deg,#172554,#1e3a8a);border:1px solid #3b82f6;border-radius:14px;padding:22px;display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:16px}
    .btn{background:#10b981;color:#052e16;font-weight:700;padding:11px 18px;border-radius:10px;display:inline-block}
  </style>
</head>
<body>
  <div class="wrap">
    <div class="nav">
      <a class="logo" href="/">TariffEdge · Global Duty Intelligence</a>
      <div style="display:flex;gap:16px">
        <a href="/widget">Free Embed Widget</a>
        <a href="/tariffs">All HS Codes</a>
        <a href="/?hs=${esc(cleanCode)}">Arbitrage Calculator →</a>
      </div>
    </div>
    <h1>HS ${esc(cleanCode)} Import Tariff &amp; Landed-Cost Rates (Origin: ${esc(originCountry.toUpperCase())})</h1>
    <p class="sub">${esc(titleName)} — Sourced live from official USITC HTS, UK HMRC, and EU TARIC schedules (${esc(data.timestamp.slice(0, 10))}).</p>
    <div class="grid">
      ${renderCard('United States (USITC HTS)', us, 'US')}
      ${renderCard('United Kingdom (HMRC)', uk, 'UK')}
      ${renderCard('European Union (TARIC)', eu, 'EU')}
    </div>
    <div class="cta">
      <div>
        <strong style="font-size:1.1rem;display:block;margin-bottom:4px">Simulate HS ${esc(cleanCode)} sourcing arbitrage across CN, VN, KR, MX, DE</strong>
        <span style="color:#bfdbfe;font-size:.9rem">Quantify annual FTA duty savings or connect our REST API / MCP server directly to your ERP &amp; AI agents.</span>
      </div>
      <a class="btn" href="/?hs=${esc(cleanCode)}">Run Sourcing Arbitrage →</a>
    </div>
  </div>
</body>
</html>`;
}
