// Comprehensive Live End-to-End & Edge-Case Verification Suite
// Tests real official USITC + UK HMRC + EU TARIC APIs, keyword relevance accuracy,
// Section 301 strategic alerts, MCP JSON-RPC, CSV export, Billing Webhook provisioning, OpenAPI & SEO.

import assert from 'node:assert/strict';
import { createServer } from '../src/server.mjs';

async function run() {
  const server = createServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;
  console.log(`[TEST] Server booted on ${base}`);

  try {
    // 1. Live Multi-Jurisdiction Lookup (US + UK + EU) + KORUS FTA 0%
    const lkRes = await fetch(`${base}/api/v1/lookup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-api-key': 'te_demo_sandbox_key' },
      body: JSON.stringify({ hsCode: '850760', originCountry: 'KR', jurisdictions: ['US', 'UK', 'EU'] })
    });
    assert.equal(lkRes.status, 200);
    const lk = await lkRes.json();
    assert.equal(lk.jurisdictions.US.ok, true);
    assert.equal(lk.jurisdictions.UK.ok, true);
    assert.equal(lk.jurisdictions.EU.ok, true);
    assert.equal(lk.jurisdictions.US.bestMatch.effectiveRate.adValoremPct, 0);
    assert.equal(lk.jurisdictions.US.bestMatch.tradeRemedyAlerts.length, 0, 'KR battery should have zero false alerts');
    console.log('[PASS 1/7] Multi-Jurisdiction Lookup (US+UK+EU):', {
      US: `${lk.jurisdictions.US.bestMatch.code} -> ${lk.jurisdictions.US.bestMatch.effectiveRate.raw}`,
      UK: `${lk.jurisdictions.UK.bestMatch?.code} -> ${lk.jurisdictions.UK.bestMatch?.effectiveRate?.raw}`,
      EU: `${lk.jurisdictions.EU.bestMatch?.code} -> ${lk.jurisdictions.EU.bestMatch?.effectiveRate?.raw}`
    });

    // 2. Natural-Language Keyword Classification Accuracy (No more "cotton seeds" or "soda cans"!)
    const kwChecks = [
      { query: 'solar panels', expectedPrefix: '8541' },
      { query: 'cotton t-shirt', expectedPrefix: '6109' },
      { query: 'roasted coffee', expectedPrefix: '0901' },
      { query: 'aluminum extrusion', expectedPrefix: '7604' }
    ];
    for (const chk of kwChecks) {
      const r = await (await fetch(`${base}/api/v1/lookup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: chk.query, originCountry: 'CN', jurisdictions: ['US'] })
      })).json();
      const got = r.jurisdictions.US.bestMatch?.codeDigits || '';
      assert.ok(got.startsWith(chk.expectedPrefix), `Keyword "${chk.query}" expected ${chk.expectedPrefix}*, got ${got}`);
    }
    console.log('[PASS 2/7] Keyword Accuracy Verified (solar panels=8541, t-shirt=6109, coffee=0901, aluminum=7604)');

    // 3. Sourcing Arbitrage + China Section 301 Strategic Alert
    const arb = await (await fetch(`${base}/api/v1/sourcing-arbitrage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        hsCode: '850760',
        destination: 'US',
        origins: ['CN', 'VN', 'KR', 'MX'],
        customsValueUsd: 100000,
        shipmentsPerYear: 12
      })
    })).json();
    assert.equal(arb.ok, true);
    assert.ok(arb.summary.projectedAnnualSavingsUsd > 40000);
    const cnRow = arb.rankedOrigins.find((o) => o.originCountry === 'CN');
    assert.ok(cnRow.tradeRemedyAlerts.some((a) => a.code === 'US_SECTION_301_STRATEGIC'), 'CN 850760 should flag Section 301 strategic surcharge');
    console.log('[PASS 3/7] Sourcing Arbitrage + Section 301 Detection:', {
      bestOrigin: arb.summary.bestOrigin,
      annualSavingsUsd: arb.summary.projectedAnnualSavingsUsd,
      cnAlert: cnRow.tradeRemedyAlerts[0]?.title
    });

    // 4. Native MCP JSON-RPC Server
    const mcpList = await (await fetch(`${base}/mcp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' })
    })).json();
    assert.equal(mcpList.result.tools.length, 4);
    const mcpCall = await (await fetch(`${base}/mcp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 2,
        method: 'tools/call',
        params: { name: 'calculate_landed_cost', arguments: { hsCode: '850760', originCountry: 'KR', destination: 'US', customsValueUsd: 50000 } }
      })
    })).json();
    assert.equal(mcpCall.result.structuredContent.ok, true);
    console.log('[PASS 4/7] MCP JSON-RPC Server OK (4 tools, live call ftaSavings=$' + mcpCall.result.structuredContent.breakdownUsd.ftaDutySavingsPerShipment + ')');

    // 5. Batch Audit JSON + Executive CSV Export
    const batchPayload = {
      skus: [
        { skuId: 'BATT-CN', hsCode: '850760', originCountry: 'CN', destination: 'US', customsValueUsd: 100000 },
        { skuId: 'BATT-KR', hsCode: '850760', originCountry: 'KR', destination: 'US', customsValueUsd: 100000 }
      ]
    };
    const batchCsv = await (await fetch(`${base}/api/v1/batch-audit?format=csv`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(batchPayload)
    })).text();
    assert.ok(batchCsv.includes('skuId,ok,destination') && batchCsv.includes('BATT-CN') && batchCsv.includes('US_SECTION_301_STRATEGIC'));
    console.log('[PASS 5/7] Batch Audit CSV Export OK (lines:', batchCsv.split('\n').length, ')');

    // 6. Automated Billing Webhook -> Live API Key Provisioning & Metering
    const hook = await (await fetch(`${base}/webhooks/billing`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'buyer@enterprise.io', plan: 'growth' })
    })).json();
    assert.equal(hook.ok, true);
    assert.ok(hook.provisioned.apiKey.startsWith('te_live_'));
    const authRes = await fetch(`${base}/api/v1/lookup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-api-key': hook.provisioned.apiKey },
      body: JSON.stringify({ hsCode: '850760', originCountry: 'KR', jurisdictions: ['US'] })
    });
    assert.equal(authRes.headers.get('x-tariffedge-plan'), 'growth');
    console.log('[PASS 6/7] Billing Webhook Auto-Provisioning & Plan Metering OK (plan: growth)');

    // 7. OpenAPI 3.1 Spec + SEO Directory + Programmatic Tariff Page + Sitemap
    const openapi = await (await fetch(`${base}/openapi.json`)).json();
    assert.equal(openapi.openapi, '3.1.0');
    assert.ok(openapi.paths['/api/v1/sourcing-arbitrage']);
    const dirHtml = await (await fetch(`${base}/tariffs`)).text();
    assert.ok(dirHtml.includes('HS 850760'));
    const seoHtml = await (await fetch(`${base}/tariff/850760`)).text();
    assert.ok(seoHtml.includes('HS 850760'));
    const sitemap = await (await fetch(`${base}/sitemap.xml`)).text();
    assert.ok(sitemap.includes('/tariffs') && sitemap.includes('/widget') && sitemap.includes('/tariff/850760'));
    console.log('[PASS 7/8] OpenAPI 3.1 + /tariffs Directory + /tariff/850760 + /sitemap.xml OK');

    // 8. Embeddable Shadow DOM Widget + Quote Lead Capture API
    const widgetPage = await (await fetch(`${base}/widget`)).text();
    assert.ok(widgetPage.includes('Free Embeddable Live Duty'));
    const widgetJs = await (await fetch(`${base}/widget.js`)).text();
    assert.ok(widgetJs.includes('attachShadow') && widgetJs.includes('Powered by TariffEdge'));
    const leadRes = await (await fetch(`${base}/api/v1/widget/lead`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'importer@acme-logistics.com',
        sourceHost: 'acme-freight.example',
        classificationCode: '8507.60.00',
        estimatedLandedCostUsd: 104800
      })
    })).json();
    assert.equal(leadRes.ok, true);
    assert.ok(leadRes.leadId.startsWith('ld_'));
    console.log('[PASS 8/8] Embeddable Widget (/widget, /widget.js) + Quote Lead Capture OK');

    // 9. Strict Anti-Bypass Guard (REQUIRE_API_KEY=1 + RAPIDAPI_PROXY_SECRET)
    process.env.REQUIRE_API_KEY = '1';
    process.env.RAPIDAPI_PROXY_SECRET = 'test_rapid_secret_xyz';
    const rawBypass = await fetch(`${base}/api/v1/lookup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ hsCode: '850760' })
    });
    assert.equal(rawBypass.status, 401, 'Raw direct API bypass must be blocked with 401');

    const rapidOk = await fetch(`${base}/api/v1/lookup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-rapidapi-proxy-secret': 'test_rapid_secret_xyz' },
      body: JSON.stringify({ hsCode: '850760', jurisdictions: ['US'] })
    });
    assert.equal(rapidOk.status, 200, 'Valid RapidAPI proxy secret must pass with 200');

    const widgetOk = await fetch(`${base}/api/v1/landed-cost`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-TariffEdge-Client': 'embed-widget',
        Origin: 'https://example-freight.com'
      },
      body: JSON.stringify({ hsCode: '850760', originCountry: 'KR', destination: 'US', customsValueUsd: 50000 })
    });
    assert.equal(widgetOk.status, 200, 'Rate-limited embedded widget must continue working');
    console.log('[PASS 9/9] Anti-Bypass Guard OK (raw curl=401, RapidAPI secret=200, embed widget=200)');

    console.log('\nALL 9 PRODUCTION VERIFICATION CHECKS PASSED.');
  } finally {
    server.close();
  }
}

run().catch((err) => {
  console.error('[FAIL]', err);
  process.exit(1);
});
