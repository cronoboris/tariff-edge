// Live UK HMRC Trade Tariff API v2 (/api/v2) & EU TARIC via Northern Ireland XI (/xi/api/v2)
// 100% official free UK/EU government JSON:API endpoints — zero API keys, zero scraping fragility.

import { getCountryMeta, parseDutyRate } from '../core/countries.mjs';

const BASES = {
  UK: {
    name: 'United Kingdom (HMRC Trade Tariff)',
    baseUrl: 'https://www.trade-tariff.service.gov.uk/api/v2',
    defaultVatPct: 20
  },
  EU: {
    name: 'European Union (EU TARIC via XI Tariff)',
    baseUrl: 'https://www.trade-tariff.service.gov.uk/xi/api/v2',
    defaultVatPct: 19 // Reference standard EU import VAT (Germany 19%; varies 17%-27% by member state)
  }
};

const CACHE_TTL_MS = 15 * 60 * 1000;
const cache = new Map();

async function fetchJson(url) {
  const cached = cache.get(url);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) return cached.data;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch(url, {
      headers: { Accept: 'application/json', 'User-Agent': 'TariffEdge/1.0' },
      signal: controller.signal
    });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    cache.set(url, { ts: Date.now(), data });
    return data;
  } finally {
    clearTimeout(timer);
  }
}

function matchGeoArea(geoId, geoDesc, originMeta, jurisdiction) {
  const desc = String(geoDesc || '').toLowerCase();
  const id = String(geoId || '').toUpperCase();
  if (id === originMeta.code) return true;
  if (jurisdiction === 'UK' && originMeta.euMember && (id === '1013' || desc.includes('european union'))) return true;
  if (jurisdiction === 'EU' && originMeta.euMember) return true; // Intra-EU free movement
  for (const alias of originMeta.ukGeoNames || []) {
    if (alias && desc.includes(alias.toLowerCase())) return true;
  }
  return false;
}

function parseCommodityDetail(detailJson, originCode, jurisdiction) {
  const attrs = detailJson?.data?.attributes || {};
  const included = detailJson?.included || [];
  const incMap = new Map(included.map((item) => [`${item.type}:${item.id}`, item]));
  const originMeta = getCountryMeta(originCode);

  const importMeasures = included.filter((item) => item.type === 'measure' && item.attributes?.import === true);

  let mfnRate = null;
  let bestPref = null;
  let vatRatePct = BASES[jurisdiction].defaultVatPct;
  const alerts = [];
  const suspensions = [];

  for (const m of importMeasures) {
    const mtId = m.relationships?.measure_type?.data?.id;
    const deId = m.relationships?.duty_expression?.data?.id;
    const gaId = m.relationships?.geographical_area?.data?.id;

    const mt = incMap.get(`measure_type:${mtId}`);
    const de = incMap.get(`duty_expression:${deId}`);
    const ga = incMap.get(`geographical_area:${gaId}`);

    const dutyBase = de?.attributes?.base || '';
    const parsed = parseDutyRate(dutyBase);
    const geoId = ga?.id || '';
    const geoDesc = ga?.attributes?.description || '';
    const mtDesc = mt?.attributes?.description || '';

    // 103 = Third country duty (MFN)
    if (mtId === '103' && parsed.parseable && !mfnRate) {
      mfnRate = parsed;
    }

    // 305 = VAT
    if (mtId === '305' && parsed.adValoremPct !== null && (geoId === '1011' || !geoId)) {
      // Take standard (highest non-zero) VAT if multiple (zero-rated/reduced/standard)
      if (parsed.adValoremPct > 0) {
        vatRatePct = parsed.adValoremPct;
      }
    }

    // 112 / 119 = Tariff suspension
    if ((mtId === '112' || mtId === '119') && parsed.parseable) {
      suspensions.push({ type: mtDesc, duty: dutyBase, adValoremPct: parsed.adValoremPct });
    }

    // 142 / 143 / 145 = Tariff preference
    if (['142', '143', '145'].includes(mtId) && parsed.parseable) {
      if (matchGeoArea(geoId, geoDesc, originMeta, jurisdiction)) {
        if (!bestPref || (parsed.adValoremPct !== null && (bestPref.rate.adValoremPct === null || parsed.adValoremPct < bestPref.rate.adValoremPct))) {
          bestPref = {
            programCode: `${jurisdiction}_PREF_${geoId}`,
            programLabel: `${mtDesc} (${geoDesc})`,
            rate: parsed
          };
        }
      }
    }

    // 551 / 552 / 553 / 554 = Anti-dumping / Countervailing duties
    if (['551', '552', '553', '554'].includes(mtId)) {
      const relevant = geoId === '1011' || matchGeoArea(geoId, geoDesc, originMeta, jurisdiction);
      if (relevant) {
        alerts.push({
          severity: 'HIGH',
          code: `${jurisdiction}_TRADE_REMEDY_${mtId}`,
          title: `${mtDesc} (${geoDesc})`,
          detail: `Additional trade remedy measure applies: ${dutyBase || 'See customs conditions'}.`,
          relevantToOrigin: true
        });
      }
    }
  }

  // Intra-EU / Domestic zero-duty rule
  if (jurisdiction === 'EU' && originMeta.euMember) {
    bestPref = {
      programCode: 'EU_SINGLE_MARKET',
      programLabel: 'EU Customs Union (Intra-EU Free Circulation)',
      rate: parseDutyRate('0%')
    };
  }
  if (jurisdiction === 'UK' && originMeta.code === 'GB') {
    bestPref = {
      programCode: 'UK_DOMESTIC',
      programLabel: 'UK Domestic Origin',
      rate: parseDutyRate('0%')
    };
  }

  const effectiveRate = bestPref?.rate?.parseable ? bestPref.rate : (mfnRate || parseDutyRate('0%'));
  const appliedBasis = bestPref
    ? `Preferential (${bestPref.programLabel})`
    : mfnRate
      ? 'Third Country Duty (MFN)'
      : 'Default / Verify Subheading';

  return {
    code: attrs.goods_nomenclature_item_id || detailJson?.data?.id,
    codeDigits: String(attrs.goods_nomenclature_item_id || '').replace(/[^0-9]/g, ''),
    description: attrs.formatted_description
      ? String(attrs.formatted_description).replace(/<[^>]+>/g, '')
      : attrs.description,
    mfnRate: mfnRate || parseDutyRate(''),
    preferentialMatch: bestPref,
    effectiveRate,
    appliedBasis,
    vatRatePct,
    suspensions: suspensions.slice(0, 3),
    tradeRemedyAlerts: alerts
  };
}

export async function queryUkOrEuTariff({ jurisdiction = 'UK', query, hsCode, originCountry = 'CN', limit = 5 }) {
  const cfg = BASES[jurisdiction];
  if (!cfg) throw new Error(`Unsupported jurisdiction: ${jurisdiction}`);

  const origin = getCountryMeta(originCountry).code;
  const digits = String(hsCode || '').replace(/[^0-9]/g, '');

  try {
    let candidateCodes = [];

    // 1) Exact 10-digit commodity lookup
    if (digits.length === 10) {
      const exact = await fetchJson(`${cfg.baseUrl}/commodities/${digits}`);
      if (exact?.data) {
        const parsed = parseCommodityDetail(exact, origin, jurisdiction);
        return {
          jurisdiction,
          jurisdictionName: cfg.name,
          source: `${cfg.baseUrl}/commodities/${digits}`,
          ok: true,
          originCountry: origin,
          matchCount: 1,
          bestMatch: parsed,
          results: [parsed]
        };
      }
    }

    // 2) Resolve via 4-digit heading if we have >= 4 digits
    if (digits.length >= 4) {
      const heading = await fetchJson(`${cfg.baseUrl}/headings/${digits.slice(0, 4)}`);
      if (heading?.included) {
        const declarables = heading.included.filter(
          (i) => i.type === 'commodity' && i.attributes?.declarable === true
        );
        const prefixMatches = declarables.filter((c) =>
          String(c.attributes?.goods_nomenclature_item_id || '').startsWith(digits.slice(0, Math.min(digits.length, 8)))
        );
        const chosen = (prefixMatches.length > 0 ? prefixMatches : declarables).slice(0, limit);
        candidateCodes = chosen.map((c) => c.attributes.goods_nomenclature_item_id);
      }
    }

    // 3) Keyword search fallback if no HS digits or heading had no match
    if (candidateCodes.length === 0 && query) {
      const searchRes = await fetchJson(`${cfg.baseUrl}/search?q=${encodeURIComponent(query)}`);
      const attr = searchRes?.data?.attributes;
      if (attr?.type === 'exact_match' && attr?.entry?.endpoint === 'headings' && attr?.entry?.id) {
        const heading = await fetchJson(`${cfg.baseUrl}/headings/${attr.entry.id}`);
        const declarables = (heading?.included || [])
          .filter((i) => i.type === 'commodity' && i.attributes?.declarable === true)
          .slice(0, limit);
        candidateCodes = declarables.map((c) => c.attributes.goods_nomenclature_item_id);
      } else if (attr?.goods_nomenclature_match) {
        const comms = attr.goods_nomenclature_match.commodities || [];
        const heads = attr.goods_nomenclature_match.headings || [];
        candidateCodes = comms
          .map((c) => c?._source?.goods_nomenclature_item_id)
          .filter(Boolean)
          .slice(0, limit);

        if (candidateCodes.length === 0 && heads[0]?._source?.goods_nomenclature_item_id) {
          const h4 = String(heads[0]._source.goods_nomenclature_item_id).slice(0, 4);
          const heading = await fetchJson(`${cfg.baseUrl}/headings/${h4}`);
          const declarables = (heading?.included || [])
            .filter((i) => i.type === 'commodity' && i.attributes?.declarable === true)
            .slice(0, limit);
          candidateCodes = declarables.map((c) => c.attributes.goods_nomenclature_item_id);
        }
      }
    }

    if (candidateCodes.length === 0) {
      return {
        jurisdiction,
        jurisdictionName: cfg.name,
        source: cfg.baseUrl,
        ok: true,
        originCountry: origin,
        matchCount: 0,
        bestMatch: null,
        results: []
      };
    }

    // Fetch full measure details for top candidates (cap at 3 concurrent fetches for speed)
    const detailJsons = await Promise.all(
      candidateCodes.slice(0, Math.min(limit, 3)).map((code) => fetchJson(`${cfg.baseUrl}/commodities/${code}`))
    );
    const results = detailJsons.filter(Boolean).map((d) => parseCommodityDetail(d, origin, jurisdiction));

    return {
      jurisdiction,
      jurisdictionName: cfg.name,
      source: `${cfg.baseUrl}/commodities/${candidateCodes[0]}`,
      ok: true,
      originCountry: origin,
      matchCount: candidateCodes.length,
      bestMatch: results[0] || null,
      results
    };
  } catch (err) {
    return {
      jurisdiction,
      jurisdictionName: cfg.name,
      source: cfg.baseUrl,
      ok: false,
      originCountry: origin,
      error: err.message,
      results: []
    };
  }
}
