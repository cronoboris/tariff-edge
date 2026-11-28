// TariffEdge Unified Production Server (Zero External Dependencies)
// Serves:
//   - REST API (/api/v1/lookup, /api/v1/landed-cost, /api/v1/sourcing-arbitrage, /api/v1/batch-audit[?format=csv])
//   - OpenAPI 3.1 Spec (/openapi.json) for 1-click RapidAPI import
//   - Native MCP JSON-RPC 2.0 Server (/mcp)
//   - Automated Billing Webhook for Stripe / LemonSqueezy / Paddle (/webhooks/billing)
//   - Programmatic SEO Directory (/tariffs), Tariff Pages (/tariff/:hsCode) + /sitemap.xml
//   - Interactive B2B Web App (/)

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  lookupTariff,
  calculateLandedCost,
  analyzeSourcingArbitrage,
  batchAuditSkus
} from './core/engine.mjs';
import { handleMcpRpc } from './mcp/handler.mjs';
import { authorizeAndMeter, provisionApiKey, getMetricsSummary } from './monetization/billing.mjs';
import { buildSitemapXml, renderProgrammaticTariffPage, renderTariffDirectoryPage } from './seo/programmatic.mjs';
import { buildOpenApiSpec } from './docs/openapi.mjs';
import { renderWidgetScript, renderWidgetConfiguratorPage } from './widget/embed.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const INDEX_HTML_PATH = path.resolve(__dirname, '../public/index.html');

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 1_000_000) {
        reject(new Error('Request body too large'));
        req.destroy();
      }
    });
    req.on('end', () => {
      if (!raw.trim()) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('Invalid JSON payload'));
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, status, data, extraHeaders = {}) {
  const payload = JSON.stringify(data, null, 2);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, x-api-key, x-rapidapi-proxy-secret, x-tariffedge-client',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'X-Content-Type-Options': 'nosniff',
    ...extraHeaders
  });
  res.end(payload);
}

function csvCell(v) {
  const s = String(v ?? '');
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function batchToCsv(report) {
  const headers = [
    'skuId',
    'ok',
    'destination',
    'originCountry',
    'officialCode',
    'appliedBasis',
    'mfnRatePct',
    'effectiveRatePct',
    'fobValueUsd',
    'effectiveDutyUsd',
    'ftaSavingsUsd',
    'usMpfFeeUsd',
    'importVatUsd',
    'totalLandedExVatUsd',
    'alertCount',
    'alerts'
  ];
  const rows = (report.items || []).map((item) => {
    if (!item.ok) return [item.skuId, 'false', '', '', '', item.error || 'error', '', '', '', '', '', '', '', '', '', ''];
    const alerts = (item.classification?.tradeRemedyAlerts || []).map((a) => `${a.severity}:${a.code}`).join('; ');
    return [
      item.skuId,
      'true',
      item.shipment.destination,
      item.shipment.originCountry,
      item.classification.code,
      item.classification.appliedBasis,
      item.classification.mfnRatePct,
      item.classification.effectiveRatePct,
      item.shipment.fobValueUsd,
      item.breakdownUsd.effectiveDuty,
      item.breakdownUsd.ftaDutySavingsPerShipment,
      item.breakdownUsd.usMpfFee,
      item.breakdownUsd.importVat,
      item.breakdownUsd.totalLandedCostExVat,
      (item.classification.tradeRemedyAlerts || []).length,
      alerts
    ];
  });
  return [headers.join(','), ...rows.map((r) => r.map(csvCell).join(','))].join('\n');
}

export function createServer() {
  return http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
      const pathname = url.pathname;
      const baseUrl = process.env.PUBLIC_BASE_URL || `http://${req.headers.host || 'localhost:3000'}`;

      if (req.method === 'OPTIONS') {
        res.writeHead(204, {
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Headers': 'Content-Type, Authorization, x-api-key, x-rapidapi-proxy-secret, x-tariffedge-client',
          'Access-Control-Allow-Methods': 'GET, POST, OPTIONS'
        });
        return res.end();
      }

      if (req.method === 'GET' && pathname === '/') {
        const html = fs.readFileSync(INDEX_HTML_PATH, 'utf8');
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        return res.end(html);
      }

      if (req.method === 'GET' && pathname === '/health') {
        return sendJson(res, 200, {
          status: 'ok',
          service: 'tariff-edge',
          version: '1.0.0',
          metrics: getMetricsSummary()
        });
      }

      if (req.method === 'GET' && pathname === '/openapi.json') {
        return sendJson(res, 200, buildOpenApiSpec(baseUrl));
      }

      if (req.method === 'GET' && pathname === '/sitemap.xml') {
        res.writeHead(200, { 'Content-Type': 'application/xml; charset=utf-8' });
        return res.end(buildSitemapXml(baseUrl));
      }

      if (req.method === 'GET' && pathname === '/tariffs') {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=3600' });
        return res.end(renderTariffDirectoryPage());
      }

      if (req.method === 'GET' && pathname === '/widget') {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        return res.end(renderWidgetConfiguratorPage(baseUrl));
      }

      if (req.method === 'GET' && pathname === '/widget.js') {
        res.writeHead(200, {
          'Content-Type': 'application/javascript; charset=utf-8',
          'Access-Control-Allow-Origin': '*',
          'Cache-Control': 'public, max-age=600'
        });
        return res.end(renderWidgetScript(baseUrl));
      }

      if (req.method === 'POST' && pathname === '/api/v1/widget/lead') {
        const body = await readJsonBody(req);
        const email = String(body.email || '').trim();
        if (!email || !email.includes('@')) {
          return sendJson(res, 400, { ok: false, error: 'Valid email is required' });
        }
        const leadRecord = {
          ts: new Date().toISOString(),
          email,
          sourceHost: String(body.sourceHost || 'unknown'),
          classificationCode: body.classificationCode || null,
          estimatedLandedCostUsd: body.estimatedLandedCostUsd ?? null,
          shipment: body.shipment || null
        };
        const dataDir = path.resolve(process.cwd(), 'data');
        if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
        fs.appendFileSync(path.join(dataDir, 'leads.jsonl'), JSON.stringify(leadRecord) + '\n');

        let forwarded = false;
        const webhookUrl = String(body.webhookUrl || '').trim();
        if (webhookUrl && /^https:\/\//i.test(webhookUrl)) {
          try {
            const fw = await fetch(webhookUrl, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(leadRecord)
            });
            forwarded = fw.ok;
          } catch {
            forwarded = false;
          }
        }
        return sendJson(res, 201, { ok: true, forwarded, leadId: `ld_${Date.now()}` });
      }

      const seoMatch = pathname.match(/^\/tariff\/([0-9]{4,10})\/?$/);
      if (req.method === 'GET' && seoMatch) {
        const origin = url.searchParams.get('origin') || 'CN';
        const html = await renderProgrammaticTariffPage(seoMatch[1], origin);
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=3600' });
        return res.end(html);
      }

      if (req.method === 'POST' && pathname === '/webhooks/billing') {
        const expectedSecret = process.env.WEBHOOK_SECRET;
        if (expectedSecret && req.headers['x-webhook-secret'] !== expectedSecret) {
          return sendJson(res, 401, { ok: false, error: 'Unauthorized webhook secret' });
        }
        const body = await readJsonBody(req);
        const email = body.email || body?.data?.attributes?.user_email || body?.data?.object?.customer_details?.email;
        const plan = body.plan || body?.meta?.custom_data?.plan || 'pro';
        const provisioned = provisionApiKey({ email, plan, source: 'billing_webhook' });
        return sendJson(res, 201, { ok: true, provisioned });
      }

      if (req.method === 'POST' && pathname === '/mcp') {
        const auth = authorizeAndMeter(req, 'mcp');
        if (!auth.allowed) return sendJson(res, auth.status, { ok: false, error: auth.error });
        const body = await readJsonBody(req);
        const rpcResponse = await handleMcpRpc(body);
        return sendJson(res, 200, rpcResponse);
      }

      if (pathname.startsWith('/api/v1/')) {
        const auth = authorizeAndMeter(req, pathname);
        if (!auth.allowed) return sendJson(res, auth.status, { ok: false, error: auth.error });

        const payload = req.method === 'POST'
          ? await readJsonBody(req)
          : Object.fromEntries(url.searchParams.entries());

        if (pathname === '/api/v1/lookup') {
          if (typeof payload.jurisdictions === 'string') {
            payload.jurisdictions = payload.jurisdictions.split(',').map((s) => s.trim()).filter(Boolean);
          }
          const result = await lookupTariff(payload);
          return sendJson(res, 200, result, { 'X-TariffEdge-Plan': auth.plan });
        }

        if (pathname === '/api/v1/landed-cost') {
          const result = await calculateLandedCost(payload);
          return sendJson(res, result.ok ? 200 : 404, result, { 'X-TariffEdge-Plan': auth.plan });
        }

        if (pathname === '/api/v1/sourcing-arbitrage') {
          if (typeof payload.origins === 'string') {
            payload.origins = payload.origins.split(',').map((s) => s.trim()).filter(Boolean);
          }
          const result = await analyzeSourcingArbitrage(payload);
          return sendJson(res, result.ok ? 200 : 404, result, { 'X-TariffEdge-Plan': auth.plan });
        }

        if (pathname === '/api/v1/batch-audit') {
          const result = await batchAuditSkus(payload);
          if (url.searchParams.get('format') === 'csv') {
            res.writeHead(200, {
              'Content-Type': 'text/csv; charset=utf-8',
              'Content-Disposition': 'attachment; filename="tariff-edge-audit.csv"',
              'Access-Control-Allow-Origin': '*'
            });
            return res.end(batchToCsv(result));
          }
          return sendJson(res, 200, result, { 'X-TariffEdge-Plan': auth.plan });
        }

        return sendJson(res, 404, { ok: false, error: `Unknown API route: ${pathname}` });
      }

      return sendJson(res, 404, { ok: false, error: 'Not Found' });
    } catch (err) {
      return sendJson(res, 500, { ok: false, error: err.message });
    }
  });
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const port = Number(process.env.PORT || 3000);
  const server = createServer();
  server.listen(port, () => {
    console.log(`[TariffEdge] Live on http://localhost:${port}`);
    console.log(`[TariffEdge] OpenAPI:   http://localhost:${port}/openapi.json`);
    console.log(`[TariffEdge] REST API:  http://localhost:${port}/api/v1/sourcing-arbitrage`);
    console.log(`[TariffEdge] MCP RPC:   http://localhost:${port}/mcp`);
    console.log(`[TariffEdge] Directory: http://localhost:${port}/tariffs`);
  });
}
