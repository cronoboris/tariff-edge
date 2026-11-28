// Zero-Dependency Shadow DOM Embeddable Tariff & Landed-Cost Widget (/widget.js)
// + Interactive Visual Configurator Page (/widget)
// Designed for Freight Forwarders, Customs Brokers, 3PLs, and Cross-Border E-Commerce sites.

export function renderWidgetScript(baseUrl = 'https://tariff-edge.onrender.com') {
  const cleanBase = baseUrl.replace(/\/$/, '');
  return `(function () {
  var script = document.currentScript;
  if (!script) return;

  var API_BASE = script.getAttribute('data-api-base') || '${cleanBase}';
  var defaultHs = script.getAttribute('data-hs') || '850760';
  var defaultDest = (script.getAttribute('data-dest') || 'US').toUpperCase();
  var defaultOrigin = (script.getAttribute('data-origin') || 'CN').toUpperCase();
  var defaultVal = Number(script.getAttribute('data-value') || 25000);
  var theme = script.getAttribute('data-theme') || 'dark';
  var accent = script.getAttribute('data-accent') || '#10b981';
  var heading = script.getAttribute('data-title') || 'Live Import Duty & Landed Cost Calculator';
  var quoteWebhook = script.getAttribute('data-quote-webhook') || '';
  var quoteLabel = script.getAttribute('data-quote-label') || 'Request Freight & Customs Quote';
  var showQuote = script.getAttribute('data-enable-quote') === 'true' || Boolean(quoteWebhook);
  var proKey = script.getAttribute('data-pro-key') || '';
  var hideBadge = Boolean(proKey && proKey.indexOf('te_live_') === 0);

  var host = document.createElement('div');
  host.className = 'tariffedge-widget-host';
  script.parentNode.insertBefore(host, script.nextSibling);

  var shadow = host.attachShadow({ mode: 'open' });
  var isDark = theme !== 'light';
  var bg = isDark ? '#0b1120' : '#ffffff';
  var panel = isDark ? '#131c31' : '#f8fafc';
  var border = isDark ? '#253352' : '#dbe3ef';
  var text = isDark ? '#ecf2ff' : '#0f172a';
  var muted = isDark ? '#94a3b8' : '#475569';
  var inputBg = isDark ? '#070b14' : '#ffffff';

  shadow.innerHTML =
    '<style>' +
    ':host{display:block;font-family:Inter,system-ui,-apple-system,sans-serif;max-width:560px;margin:12px 0;}' +
    '.te-box{background:' + bg + ';color:' + text + ';border:1px solid ' + border + ';border-radius:14px;padding:18px;box-shadow:0 8px 28px rgba(0,0,0,0.14);}' +
    '.te-h{margin:0 0 4px;font-size:16px;font-weight:800;letter-spacing:-0.01em;}' +
    '.te-sub{margin:0 0 14px;font-size:12px;color:' + muted + ';}' +
    '.te-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:12px;}' +
    '@media(max-width:460px){.te-grid{grid-template-columns:1fr;}}' +
    'label{display:block;font-size:11px;font-weight:600;color:' + muted + ';margin-bottom:4px;text-transform:uppercase;}' +
    'input,select{width:100%;box-sizing:border-box;background:' + inputBg + ';color:' + text + ';border:1px solid ' + border + ';border-radius:8px;padding:8px 10px;font-size:13px;}' +
    '.te-btn{width:100%;background:' + accent + ';color:#052e16;border:none;border-radius:9px;padding:10px 14px;font-weight:800;font-size:13px;cursor:pointer;}' +
    '.te-btn:disabled{opacity:.6;cursor:wait;}' +
    '.te-res{margin-top:14px;background:' + panel + ';border:1px solid ' + border + ';border-radius:10px;padding:12px;display:none;}' +
    '.te-row{display:flex;justify-content:space-between;font-size:13px;padding:4px 0;border-bottom:1px solid ' + border + ';}' +
    '.te-row:last-child{border-bottom:none;}' +
    '.te-total{font-size:15px;font-weight:800;color:' + accent + ';}' +
    '.te-alert{margin-top:8px;padding:8px;border-radius:8px;background:#450a0a;color:#fecaca;font-size:11.5px;border:1px solid #991b1b;}' +
    '.te-quote{margin-top:12px;padding-top:12px;border-top:1px dashed ' + border + ';}' +
    '.te-qbtn{background:transparent;color:' + accent + ';border:1px solid ' + accent + ';border-radius:8px;padding:8px 12px;width:100%;font-weight:700;font-size:12.5px;cursor:pointer;}' +
    '.te-foot{margin-top:12px;display:flex;justify-content:space-between;align-items:center;font-size:11px;color:' + muted + ';}' +
    '.te-foot a{color:' + accent + ';text-decoration:none;font-weight:600;}' +
    '</style>' +
    '<div class="te-box">' +
      '<h3 class="te-h"></h3>' +
      '<p class="te-sub">Official live USITC (US) · HMRC (UK) · TARIC (EU) rates</p>' +
      '<div class="te-grid">' +
        '<div><label>HS Code or Product</label><input class="f-hs" /></div>' +
        '<div><label>Destination</label><select class="f-dest"><option value="US">United States (US)</option><option value="UK">United Kingdom (UK)</option><option value="EU">European Union (EU)</option></select></div>' +
        '<div><label>Origin Country (ISO-2)</label><input class="f-orig" maxlength="2" /></div>' +
        '<div><label>Shipment FOB (USD)</label><input class="f-val" type="number" min="1" /></div>' +
      '</div>' +
      '<button class="te-btn">Calculate Duty &amp; Landed Cost</button>' +
      '<div class="te-res"></div>' +
      (hideBadge ? '' : '<div class="te-foot"><span>Real-time government schedules</span><a href="' + API_BASE + '/widget" target="_blank" rel="noopener">Powered by TariffEdge</a></div>') +
    '</div>';

  shadow.querySelector('.te-h').textContent = heading;
  var elHs = shadow.querySelector('.f-hs');
  var elDest = shadow.querySelector('.f-dest');
  var elOrig = shadow.querySelector('.f-orig');
  var elVal = shadow.querySelector('.f-val');
  var elBtn = shadow.querySelector('.te-btn');
  var elRes = shadow.querySelector('.te-res');

  elHs.value = defaultHs;
  elDest.value = ['US', 'UK', 'EU'].indexOf(defaultDest) >= 0 ? defaultDest : 'US';
  elOrig.value = defaultOrigin;
  elVal.value = defaultVal;

  var fmt = function (n) {
    return '$' + Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  var lastPayload = null;

  async function runCalc() {
    elBtn.disabled = true;
    elRes.style.display = 'block';
    elRes.innerHTML = '<div style="font-size:12.5px;color:' + muted + '">Fetching live customs tariff...</div>';
    try {
      var rawInput = elHs.value.trim();
      var isNumeric = /^[0-9.]+$/.test(rawInput);
      var reqBody = {
        hsCode: isNumeric ? rawInput : '',
        query: isNumeric ? '' : rawInput,
        originCountry: (elOrig.value.trim() || 'CN').toUpperCase(),
        destination: elDest.value,
        customsValueUsd: Number(elVal.value) || 10000,
        freightUsd: Math.round((Number(elVal.value) || 10000) * 0.05),
        insuranceUsd: Math.round((Number(elVal.value) || 10000) * 0.003),
        quantity: 1
      };
      var headers = { 'Content-Type': 'application/json', 'X-TariffEdge-Client': 'embed-widget' };
      if (proKey) headers['x-api-key'] = proKey;

      var r = await fetch(API_BASE + '/api/v1/landed-cost', {
        method: 'POST',
        headers: headers,
        body: JSON.stringify(reqBody)
      });
      var d = await r.json();
      if (!d.ok) throw new Error(d.error || 'No tariff match found');
      lastPayload = { reqBody: reqBody, result: d };

      var c = d.classification;
      var b = d.breakdownUsd;
      var alertHtml = (c.tradeRemedyAlerts || [])
        .map(function (a) { return '<div class="te-alert"><strong>' + a.severity + ':</strong> ' + a.title + '</div>'; })
        .join('');

      var quoteHtml = showQuote
        ? '<div class="te-quote">' +
            '<input class="q-email" type="email" placeholder="Your work email for freight/customs quote" style="margin-bottom:8px" />' +
            '<button class="te-qbtn" type="button">' + quoteLabel + '</button>' +
            '<div class="q-msg" style="font-size:11.5px;margin-top:6px;color:' + accent + '"></div>' +
          '</div>'
        : '';

      elRes.innerHTML =
        '<div class="te-row"><span>Official Code</span><strong>' + c.code + '</strong></div>' +
        '<div class="te-row"><span>Applied Basis</span><span>' + c.appliedBasis + '</span></div>' +
        '<div class="te-row"><span>Effective Duty (' + c.effectiveRatePct + '%)</span><strong>' + fmt(b.effectiveDuty) + '</strong></div>' +
        (b.ftaDutySavingsPerShipment > 0 ? '<div class="te-row"><span>FTA Duty Savings</span><strong style="color:' + accent + '">-' + fmt(b.ftaDutySavingsPerShipment) + '</strong></div>' : '') +
        (b.usMpfFee > 0 ? '<div class="te-row"><span>US MPF Fee</span><span>' + fmt(b.usMpfFee) + '</span></div>' : '') +
        (b.importVat > 0 ? '<div class="te-row"><span>Import VAT (' + c.vatRatePct + '%)</span><span>' + fmt(b.importVat) + '</span></div>' : '') +
        '<div class="te-row te-total"><span>Est. Total Landed Cost</span><span>' + fmt(b.totalLandedCostInclVat) + '</span></div>' +
        alertHtml +
        quoteHtml;

      var qBtn = elRes.querySelector('.te-qbtn');
      if (qBtn) {
        qBtn.addEventListener('click', async function () {
          var emailEl = elRes.querySelector('.q-email');
          var msgEl = elRes.querySelector('.q-msg');
          var email = (emailEl.value || '').trim();
          if (!email || email.indexOf('@') < 1) {
            msgEl.textContent = 'Please enter a valid email address.';
            return;
          }
          qBtn.disabled = true;
          try {
            var lr = await fetch(API_BASE + '/api/v1/widget/lead', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                email: email,
                sourceHost: window.location.hostname || 'embedded',
                webhookUrl: quoteWebhook,
                shipment: lastPayload.reqBody,
                classificationCode: c.code,
                estimatedLandedCostUsd: b.totalLandedCostInclVat
              })
            });
            var ld = await lr.json();
            if (!ld.ok) throw new Error(ld.error || 'Lead submission failed');
            msgEl.textContent = 'Quote request sent! We will follow up with exact freight & brokerage rates.';
            emailEl.value = '';
          } catch (e) {
            msgEl.textContent = 'Could not submit: ' + e.message;
          } finally {
            qBtn.disabled = false;
          }
        });
      }
    } catch (err) {
      elRes.innerHTML = '<div style="color:#f87171;font-size:12.5px">Error: ' + err.message + '</div>';
    } finally {
      elBtn.disabled = false;
    }
  }

  elBtn.addEventListener('click', runCalc);
})();`;
}

export function renderWidgetConfiguratorPage(baseUrl = 'https://tariff-edge.onrender.com') {
  const cleanBase = baseUrl.replace(/\/$/, '');
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>Free Embeddable Import Duty &amp; Landed-Cost Widget (US/UK/EU) | TariffEdge</title>
  <meta name="description" content="Embed a free live US, UK, and EU customs tariff & landed-cost calculator widget on your freight forwarder, customs broker, or e-commerce website in 10 seconds." />
  <style>
    body{margin:0;font-family:Inter,system-ui,-apple-system,sans-serif;background:#080c17;color:#eaf0ff;line-height:1.55}
    .wrap{max-width:1120px;margin:0 auto;padding:28px 20px 64px}
    .nav{display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #243252;padding-bottom:14px;margin-bottom:26px}
    a{color:#6ee7b7;text-decoration:none}
    .layout{display:grid;grid-template-columns:1fr 1.1fr;gap:24px;align-items:start}
    @media(max-width:860px){.layout{grid-template-columns:1fr}}
    .card{background:#101729;border:1px solid #243252;border-radius:14px;padding:20px}
    label{display:block;font-size:.76rem;color:#93a6cc;text-transform:uppercase;font-weight:600;margin:10px 0 4px}
    input,select{width:100%;box-sizing:border-box;background:#070b14;color:#fff;border:1px solid #243252;border-radius:8px;padding:9px 11px;font-size:.9rem}
    pre{background:#050811;border:1px solid #243252;border-radius:10px;padding:12px;overflow-x:auto;font-size:.8rem;color:#a7f3d0;white-space:pre-wrap;word-break:break-all}
    .btn{background:#10b981;color:#052e16;border:none;border-radius:9px;padding:10px 16px;font-weight:800;cursor:pointer;font-size:.88rem;margin-top:8px}
    .pill{display:inline-block;padding:3px 9px;border-radius:999px;background:#132544;color:#93c5fd;font-size:.74rem;font-weight:700;margin-bottom:10px}
  </style>
</head>
<body>
  <div class="wrap">
    <div class="nav">
      <a href="/" style="font-weight:800;font-size:1.15rem;color:#fff">TariffEdge</a>
      <div style="display:flex;gap:16px;font-size:.88rem">
        <a href="/">Arbitrage Calculator</a>
        <a href="/tariffs">HS Directory</a>
        <a href="/openapi.json">OpenAPI 3.1</a>
      </div>
    </div>

    <span class="pill">1-LINE SHADOW DOM EMBED · WORKS ON WORDPRESS, SHOPIFY, WEBFLOW, WIX</span>
    <h1 style="margin:0 0 8px;font-size:1.9rem">Free Embeddable Live Duty &amp; Landed-Cost Widget</h1>
    <p style="color:#93a6cc;margin:0 0 24px;max-width:780px">Drop a live official US (USITC), UK (HMRC), and EU (TARIC) customs duty calculator onto your logistics, customs brokerage, or e-commerce website in 10 seconds. Free forever with attribution — or upgrade to Pro ($49/mo) for white-label branding and automated quote lead capture.</p>

    <div class="layout">
      <div class="card">
        <h3 style="margin-top:0">1. Customize Your Widget</h3>
        <label>Widget Heading</label>
        <input id="c-title" value="Live Import Duty & Landed Cost Calculator" />
        <label>Default HS Code or Product</label>
        <input id="c-hs" value="850760" />
        <label>Default Destination</label>
        <select id="c-dest">
          <option value="US">United States (USITC HTS)</option>
          <option value="UK">United Kingdom (HMRC)</option>
          <option value="EU">European Union (TARIC)</option>
        </select>
        <label>Default Origin (ISO-2)</label>
        <input id="c-orig" value="CN" maxlength="2" />
        <label>Theme</label>
        <select id="c-theme">
          <option value="dark">Dark</option>
          <option value="light">Light</option>
        </select>
        <label>Accent Color</label>
        <input id="c-accent" type="color" value="#10b981" style="height:40px;padding:4px" />
        <label>Enable Quote Lead-Capture Form? (For Forwarders / Brokers)</label>
        <select id="c-quote">
          <option value="true">Yes — Capture importer quote leads</option>
          <option value="false">No — Calculator only</option>
        </select>
        <label>Quote Lead Webhook URL (Optional — Zapier / Make / Slack / CRM)</label>
        <input id="c-hook" placeholder="https://hooks.zapier.com/hooks/catch/..." />
        <label>Pro White-Label API Key (Optional — removes Powered by badge)</label>
        <input id="c-key" placeholder="te_live_..." />

        <h3 style="margin:18px 0 6px">2. Copy &amp; Paste 1 Line Into Your Website</h3>
        <pre id="embed-code"></pre>
        <button class="btn" onclick="copySnippet()">Copy Embed Code</button>
        <span id="copy-ok" style="margin-left:10px;font-size:.82rem;color:#6ee7b7"></span>
      </div>

      <div class="card">
        <h3 style="margin-top:0">Live Interactive Preview</h3>
        <div id="preview-mount"></div>
      </div>
    </div>
  </div>

  <script>
    var PUBLIC_BASE = '${cleanBase}';
    var RUNTIME_ORIGIN = window.location.origin;

    function buildTag(forPreview) {
      var base = forPreview ? RUNTIME_ORIGIN : (PUBLIC_BASE.indexOf('localhost') >= 0 ? RUNTIME_ORIGIN : PUBLIC_BASE);
      var attrs = [
        'src="' + base + '/widget.js"',
        'data-hs="' + document.getElementById('c-hs').value.replace(/"/g, '') + '"',
        'data-dest="' + document.getElementById('c-dest').value + '"',
        'data-origin="' + document.getElementById('c-orig').value.toUpperCase().replace(/"/g, '') + '"',
        'data-theme="' + document.getElementById('c-theme').value + '"',
        'data-accent="' + document.getElementById('c-accent').value + '"',
        'data-title="' + document.getElementById('c-title').value.replace(/"/g, '') + '"',
        'data-enable-quote="' + document.getElementById('c-quote').value + '"'
      ];
      var hook = document.getElementById('c-hook').value.trim();
      var key = document.getElementById('c-key').value.trim();
      if (hook) attrs.push('data-quote-webhook="' + hook.replace(/"/g, '') + '"');
      if (key) attrs.push('data-pro-key="' + key.replace(/"/g, '') + '"');
      return '<script async ' + attrs.join(' ') + '><\\/script>';
    }

    function refreshPreview() {
      document.getElementById('embed-code').textContent = buildTag(false);
      var mount = document.getElementById('preview-mount');
      mount.innerHTML = '';
      var s = document.createElement('script');
      s.src = RUNTIME_ORIGIN + '/widget.js';
      s.setAttribute('data-api-base', RUNTIME_ORIGIN);
      s.setAttribute('data-hs', document.getElementById('c-hs').value);
      s.setAttribute('data-dest', document.getElementById('c-dest').value);
      s.setAttribute('data-origin', document.getElementById('c-orig').value.toUpperCase());
      s.setAttribute('data-theme', document.getElementById('c-theme').value);
      s.setAttribute('data-accent', document.getElementById('c-accent').value);
      s.setAttribute('data-title', document.getElementById('c-title').value);
      s.setAttribute('data-enable-quote', document.getElementById('c-quote').value);
      if (document.getElementById('c-hook').value.trim()) s.setAttribute('data-quote-webhook', document.getElementById('c-hook').value.trim());
      if (document.getElementById('c-key').value.trim()) s.setAttribute('data-pro-key', document.getElementById('c-key').value.trim());
      mount.appendChild(s);
    }

    function copySnippet() {
      navigator.clipboard.writeText(document.getElementById('embed-code').textContent);
      document.getElementById('copy-ok').textContent = 'Copied!';
      setTimeout(function () { document.getElementById('copy-ok').textContent = ''; }, 2000);
    }

    ['c-title', 'c-hs', 'c-dest', 'c-orig', 'c-theme', 'c-accent', 'c-quote', 'c-hook', 'c-key'].forEach(function (id) {
      document.getElementById(id).addEventListener('input', refreshPreview);
      document.getElementById(id).addEventListener('change', refreshPreview);
    });
    refreshPreview();
  </script>
</body>
</html>`;
}
