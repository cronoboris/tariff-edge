// Core TariffEdge Intelligence Engine:
// 1) Multi-Jurisdiction Unified Lookup (US + UK + EU)
// 2) Full Landed-Cost & FTA Savings Calculator
// 3) Multi-Origin Sourcing Arbitrage Optimizer
// 4) Batch SKU Compliance & Duty Exposure Audit

import { queryUsTariff } from '../adapters/usitc.mjs';
import { queryUkOrEuTariff } from '../adapters/ukEuTariff.mjs';
import { getCountryMeta, normalizeCountryCode } from './countries.mjs';

function round2(n) {
  return Math.round((Number(n) || 0) * 100) / 100;
}

/**
 * 1. Cross-Jurisdiction Tariff Lookup (US, UK, EU)
 */
export async function lookupTariff({
  query = '',
  hsCode = '',
  originCountry = 'CN',
  jurisdictions = ['US', 'UK', 'EU'],
  limit = 5
}) {
  const origin = normalizeCountryCode(originCountry);
  const jList = Array.isArray(jurisdictions) && jurisdictions.length > 0
    ? jurisdictions.map((j) => String(j).toUpperCase())
    : ['US', 'UK', 'EU'];

  // If user passed only a keyword (no hsCode), run USITC first to discover the canonical HS-6 code
  // so UK & EU lookups align accurately on the same commodity heading!
  let resolvedHs = String(hsCode || '').replace(/[^0-9]/g, '');
  let usResult = null;

  if (!resolvedHs && query && jList.includes('US')) {
    usResult = await queryUsTariff({ query, originCountry: origin, limit });
    if (usResult?.bestMatch?.codeDigits?.length >= 6) {
      resolvedHs = usResult.bestMatch.codeDigits.slice(0, 6);
    }
  }

  const tasks = [];
  if (jList.includes('US') && !usResult) {
    tasks.push(queryUsTariff({ query, hsCode: resolvedHs, originCountry: origin, limit }));
  } else if (usResult) {
    tasks.push(Promise.resolve(usResult));
  }
  if (jList.includes('UK')) {
    tasks.push(queryUkOrEuTariff({ jurisdiction: 'UK', query, hsCode: resolvedHs, originCountry: origin, limit }));
  }
  if (jList.includes('EU')) {
    tasks.push(queryUkOrEuTariff({ jurisdiction: 'EU', query, hsCode: resolvedHs, originCountry: origin, limit }));
  }

  const responses = await Promise.all(tasks);
  const byJurisdiction = {};
  for (const r of responses) {
    byJurisdiction[r.jurisdiction] = r;
  }

  return {
    timestamp: new Date().toISOString(),
    input: { query: query || null, hsCode: hsCode || null, resolvedHs6: resolvedHs ? resolvedHs.slice(0, 6) : null, originCountry: origin, originName: getCountryMeta(origin).name },
    jurisdictions: byJurisdiction
  };
}

/**
 * 2. Landed-Cost & FTA Savings Simulation
 */
export async function calculateLandedCost({
  query = '',
  hsCode = '',
  originCountry = 'CN',
  destination = 'US',
  customsValueUsd = 50000,
  freightUsd = 3500,
  insuranceUsd = 250,
  quantity = 1000
}) {
  const dest = String(destination || 'US').toUpperCase();
  const origin = normalizeCountryCode(originCountry);
  const lookup = await lookupTariff({ query, hsCode, originCountry: origin, jurisdictions: [dest], limit: 3 });
  const jData = lookup.jurisdictions[dest];
  const best = jData?.bestMatch;

  if (!best) {
    return {
      ok: false,
      error: `No matching tariff schedule entry found in ${dest} for query="${query}" hsCode="${hsCode}"`,
      lookup
    };
  }

  const fob = Number(customsValueUsd) || 0;
  const freight = Number(freightUsd) || 0;
  const insurance = Number(insuranceUsd) || 0;
  const qty = Math.max(1, Number(quantity) || 1);

  // US assesses customs duty on FOB/transaction value; UK & EU assess on CIF (FOB + Freight + Insurance)
  const cif = fob + freight + insurance;
  const dutiableValue = dest === 'US' ? fob : cif;

  const mfnPct = best.mfnRate?.adValoremPct ?? 0;
  const effPct = best.effectiveRate?.adValoremPct ?? mfnPct;
  const vatPct = best.vatRatePct ?? 0;

  const mfnDutyUsd = round2(dutiableValue * (mfnPct / 100));
  const effectiveDutyUsd = round2(dutiableValue * (effPct / 100));
  const ftaSavingsUsd = round2(Math.max(0, mfnDutyUsd - effectiveDutyUsd));

  // US Merchandise Processing Fee (MPF): 0.3464% (min $32.71, max $634.62) — waived for several FTAs (e.g. KR, USMCA, AU, SG)
  let mpfUsd = 0;
  if (dest === 'US') {
    const ftaWaivesMpf = Boolean(best.preferentialMatch && ['KR', 'S', 'S+', 'AU', 'SG', 'CL', 'CO', 'PE', 'PA', 'IL', 'OM', 'BH'].includes(best.preferentialMatch.programCode));
    mpfUsd = ftaWaivesMpf ? 0 : round2(Math.min(634.62, Math.max(32.71, fob * 0.003464)));
  }

  // Import VAT applies on (CIF + Duty) in UK & EU
  const vatUsd = dest === 'US' ? 0 : round2((cif + effectiveDutyUsd) * (vatPct / 100));
  const totalLandedCostUsd = round2(cif + effectiveDutyUsd + mpfUsd + vatUsd);
  const totalLandedExVatUsd = round2(cif + effectiveDutyUsd + mpfUsd);

  return {
    ok: true,
    timestamp: new Date().toISOString(),
    shipment: {
      destination: dest,
      originCountry: origin,
      originName: getCountryMeta(origin).name,
      fobValueUsd: fob,
      freightUsd: freight,
      insuranceUsd: insurance,
      cifValueUsd: round2(cif),
      dutiableBasis: dest === 'US' ? 'FOB (US Customs Valuation)' : 'CIF (UK/EU Customs Valuation)',
      quantity: qty
    },
    classification: {
      code: best.code,
      description: best.description,
      appliedBasis: best.appliedBasis,
      mfnRatePct: mfnPct,
      effectiveRatePct: effPct,
      vatRatePct: vatPct,
      preferentialMatch: best.preferentialMatch,
      tradeRemedyAlerts: best.tradeRemedyAlerts || []
    },
    breakdownUsd: {
      mfnDutyWithoutFta: mfnDutyUsd,
      effectiveDuty: effectiveDutyUsd,
      ftaDutySavingsPerShipment: ftaSavingsUsd,
      usMpfFee: mpfUsd,
      importVat: vatUsd,
      totalLandedCostExVat: totalLandedExVatUsd,
      totalLandedCostInclVat: totalLandedCostUsd,
      unitLandedCostExVat: round2(totalLandedExVatUsd / qty),
      unitLandedCostInclVat: round2(totalLandedCostUsd / qty),
      effectiveTaxBurdenPct: fob > 0 ? round2(((effectiveDutyUsd + mpfUsd + vatUsd) / fob) * 100) : 0
    }
  };
}

/**
 * 3. Multi-Origin Sourcing Arbitrage Optimizer
 * Compares importing the exact same SKU from 5-6 candidate countries and quantifies annual savings.
 */
export async function analyzeSourcingArbitrage({
  query = '',
  hsCode = '',
  destination = 'US',
  origins = ['CN', 'VN', 'KR', 'MX', 'DE', 'JP'],
  customsValueUsd = 100000,
  freightUsd = 4500,
  insuranceUsd = 300,
  quantity = 1000,
  shipmentsPerYear = 12
}) {
  const uniqueOrigins = [...new Set((origins || ['CN', 'VN', 'KR', 'MX', 'DE']).map(normalizeCountryCode))];
  const dest = String(destination || 'US').toUpperCase();

  // Resolve HS code once so every origin compares the exact same commodity
  let resolvedHs = hsCode;
  if (!resolvedHs && query) {
    const seed = await lookupTariff({ query, originCountry: uniqueOrigins[0], jurisdictions: [dest], limit: 1 });
    resolvedHs = seed.jurisdictions[dest]?.bestMatch?.codeDigits?.slice(0, 6) || '';
  }

  const scenarios = await Promise.all(
    uniqueOrigins.map((originCountry) =>
      calculateLandedCost({
        query,
        hsCode: resolvedHs,
        originCountry,
        destination: dest,
        customsValueUsd,
        freightUsd,
        insuranceUsd,
        quantity
      })
    )
  );

  const valid = scenarios
    .filter((s) => s.ok)
    .sort((a, b) => {
      // Rank by landed cost ex-VAT, then fewer high-severity trade remedy alerts
      const costDiff = a.breakdownUsd.totalLandedCostExVat - b.breakdownUsd.totalLandedCostExVat;
      if (Math.abs(costDiff) > 0.01) return costDiff;
      const aHigh = (a.classification.tradeRemedyAlerts || []).filter((x) => x.severity === 'HIGH').length;
      const bHigh = (b.classification.tradeRemedyAlerts || []).filter((x) => x.severity === 'HIGH').length;
      return aHigh - bHigh;
    });

  if (valid.length === 0) {
    return { ok: false, error: 'Could not evaluate any origin scenarios for this product/HS code.' };
  }

  const optimal = valid[0];
  const worst = valid[valid.length - 1];
  const perShipmentSavings = round2(worst.breakdownUsd.totalLandedCostExVat - optimal.breakdownUsd.totalLandedCostExVat);
  const annualSavings = round2(perShipmentSavings * (Number(shipmentsPerYear) || 12));

  return {
    ok: true,
    timestamp: new Date().toISOString(),
    destination: dest,
    resolvedHs6: resolvedHs ? String(resolvedHs).replace(/[^0-9]/g, '').slice(0, 6) : null,
    commodityCode: optimal.classification.code,
    commodityDescription: optimal.classification.description,
    summary: {
      bestOrigin: optimal.shipment.originCountry,
      bestOriginName: optimal.shipment.originName,
      bestRatePct: optimal.classification.effectiveRatePct,
      bestAppliedBasis: optimal.classification.appliedBasis,
      highestCostOrigin: worst.shipment.originCountry,
      highestCostRatePct: worst.classification.effectiveRatePct,
      savingsPerShipmentUsd: perShipmentSavings,
      projectedAnnualSavingsUsd: annualSavings,
      shipmentsPerYear: Number(shipmentsPerYear) || 12
    },
    rankedOrigins: valid.map((s, idx) => ({
      rank: idx + 1,
      originCountry: s.shipment.originCountry,
      originName: s.shipment.originName,
      effectiveRatePct: s.classification.effectiveRatePct,
      appliedBasis: s.classification.appliedBasis,
      dutyUsd: s.breakdownUsd.effectiveDuty,
      mpfUsd: s.breakdownUsd.usMpfFee,
      vatUsd: s.breakdownUsd.importVat,
      totalLandedExVatUsd: s.breakdownUsd.totalLandedCostExVat,
      unitLandedExVatUsd: s.breakdownUsd.unitLandedCostExVat,
      riskAlertCount: (s.classification.tradeRemedyAlerts || []).length,
      tradeRemedyAlerts: s.classification.tradeRemedyAlerts || []
    }))
  };
}

/**
 * 4. Batch SKU Portfolio Compliance Audit (High-Ticket B2B / Enterprise Use Case)
 */
export async function batchAuditSkus({
  skus = [],
  destination = 'US',
  defaultOrigin = 'CN'
}) {
  const items = Array.isArray(skus) ? skus.slice(0, 50) : [];
  const results = [];

  // Process in chunks of 5 to be respectful to official government APIs
  for (let i = 0; i < items.length; i += 5) {
    const chunk = items.slice(i, i + 5);
    const chunkRes = await Promise.all(
      chunk.map(async (item) => {
        const res = await calculateLandedCost({
          query: item.query || item.productName || '',
          hsCode: item.hsCode || '',
          originCountry: item.originCountry || defaultOrigin,
          destination: item.destination || destination,
          customsValueUsd: item.customsValueUsd ?? 25000,
          freightUsd: item.freightUsd ?? 1500,
          insuranceUsd: item.insuranceUsd ?? 100,
          quantity: item.quantity ?? 500
        });
        return { skuId: item.skuId || item.hsCode || item.query || `SKU-${i + 1}`, ...res };
      })
    );
    results.push(...chunkRes);
  }

  const okRows = results.filter((r) => r.ok);
  const totalDutyExposureUsd = round2(okRows.reduce((acc, r) => acc + r.breakdownUsd.effectiveDuty, 0));
  const totalFtaSavingsUsd = round2(okRows.reduce((acc, r) => acc + r.breakdownUsd.ftaDutySavingsPerShipment, 0));
  const flaggedSkus = okRows.filter((r) => (r.classification.tradeRemedyAlerts || []).some((a) => a.severity === 'HIGH')).length;

  return {
    ok: true,
    timestamp: new Date().toISOString(),
    summary: {
      totalSkusSubmitted: items.length,
      successfullyAudited: okRows.length,
      totalDutyExposureUsd,
      totalFtaSavingsUsd,
      highRiskAlertSkus: flaggedSkus
    },
    items: results
  };
}
