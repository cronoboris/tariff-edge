// Apify Actor Entry Point — Native Pay-Per-Event (PPE) & MCP Store Monetization.
// Bulletproof against empty ({}) health-check inputs from Apify automated daily monitoring.

import {
  lookupTariff,
  calculateLandedCost,
  analyzeSourcingArbitrage,
  batchAuditSkus
} from './core/engine.mjs';

async function loadApifySdk() {
  try {
    const mod = await import('apify');
    return mod.Actor || mod.default?.Actor || null;
  } catch {
    return null;
  }
}

async function chargeSafely(Actor, eventName, count = 1) {
  if (!Actor || typeof Actor.charge !== 'function') return;
  try {
    await Actor.charge({ eventName, count });
  } catch (err) {
    console.warn(`[PPE] Skipped charge(${eventName}): ${err.message}`);
  }
}

function normalizeInput(raw) {
  const input = raw && typeof raw === 'object' ? { ...raw } : {};
  const mode = String(input.mode || 'sourcing_arbitrage').toLowerCase();

  // Guarantee non-empty defaults so Apify automated daily health checks (often passing {} or minimal input) always succeed
  const hasHs = Boolean(String(input.hsCode || '').trim());
  const hasQuery = Boolean(String(input.query || '').trim());
  if (!hasHs && !hasQuery) {
    input.hsCode = '850760';
    input.query = 'lithium-ion battery';
  }
  if (!input.originCountry) input.originCountry = 'CN';
  if (!input.destination) input.destination = 'US';
  if (!Array.isArray(input.jurisdictions) || input.jurisdictions.length === 0) {
    input.jurisdictions = ['US', 'UK', 'EU'];
  }
  if (!Array.isArray(input.origins) || input.origins.length === 0) {
    input.origins = ['CN', 'VN', 'KR', 'MX', 'DE', 'JP'];
  }
  if (!input.customsValueUsd) input.customsValueUsd = 100000;
  if (input.freightUsd === undefined || input.freightUsd === null) input.freightUsd = 4500;
  if (input.insuranceUsd === undefined || input.insuranceUsd === null) input.insuranceUsd = 300;
  if (!input.quantity) input.quantity = 1000;
  if (!input.shipmentsPerYear) input.shipmentsPerYear = 12;

  if (mode === 'batch_audit' && (!Array.isArray(input.skus) || input.skus.length === 0)) {
    input.skus = [
      { skuId: 'SAMPLE-BATT-CN', hsCode: '850760', originCountry: 'CN', destination: input.destination, customsValueUsd: 100000 },
      { skuId: 'SAMPLE-BATT-KR', hsCode: '850760', originCountry: 'KR', destination: input.destination, customsValueUsd: 100000 }
    ];
  }

  return { mode, input };
}

async function main() {
  const Actor = await loadApifySdk();
  if (Actor) await Actor.init();

  const rawInput = Actor
    ? (await Actor.getInput()) || {}
    : JSON.parse(process.env.TARIFF_EDGE_INPUT || '{}');

  const { mode, input } = normalizeInput(rawInput);
  let output;

  if (mode === 'lookup') {
    output = await lookupTariff(input);
    await chargeSafely(Actor, 'tariff-lookup', 1);
  } else if (mode === 'landed_cost') {
    output = await calculateLandedCost(input);
    await chargeSafely(Actor, 'landed-cost-simulation', 1);
  } else if (mode === 'sourcing_arbitrage') {
    output = await analyzeSourcingArbitrage(input);
    await chargeSafely(Actor, 'sourcing-arbitrage-analysis', 1);
  } else if (mode === 'batch_audit') {
    output = await batchAuditSkus(input);
    const count = Math.max(1, output?.summary?.successfullyAudited || 1);
    await chargeSafely(Actor, 'batch-sku-audit-item', count);
  } else {
    // Graceful fallback to sourcing_arbitrage instead of crashing on unknown mode
    output = await analyzeSourcingArbitrage(input);
    await chargeSafely(Actor, 'sourcing-arbitrage-analysis', 1);
  }

  if (Actor) {
    await Actor.pushData(output);
    await Actor.setValue('OUTPUT', output);
    await Actor.exit();
  } else {
    console.log(JSON.stringify(output, null, 2));
  }
}

main().catch(async (err) => {
  console.error('[TariffEdge Apify Actor Error]', err);
  process.exit(1);
});
