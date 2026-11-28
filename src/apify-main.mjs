// Apify Actor Entry Point — Native Pay-Per-Event (PPE) & MCP Store Monetization.
// Runs in Apify Cloud (auto-charges PPE events) OR locally via stdin/env JSON for instant testing.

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
    // Charging is a no-op outside PPE-configured Apify runs
    console.warn(`[PPE] Skipped charge(${eventName}): ${err.message}`);
  }
}

async function main() {
  const Actor = await loadApifySdk();
  if (Actor) await Actor.init();

  const input = Actor
    ? (await Actor.getInput()) || {}
    : JSON.parse(process.env.TARIFF_EDGE_INPUT || '{"mode":"sourcing_arbitrage","hsCode":"850760","destination":"US"}');

  const mode = String(input.mode || 'lookup').toLowerCase();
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
    throw new Error(`Unsupported mode: ${mode}. Use lookup | landed_cost | sourcing_arbitrage | batch_audit`);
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
