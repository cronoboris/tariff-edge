// Live USITC Harmonized Tariff Schedule (HTS) REST Adapter — 100% official free US govt API.
// Includes: parent-indent rate inheritance, relevance-ranked keyword classification,
// accurate Chapter 99 footnote scoping (Sec 301 / Sec 232 / RU-BY), and FTA matching.

import { getCountryMeta, parseDutyRate, US_PROGRAM_LABELS } from '../core/countries.mjs';

const USITC_SEARCH_URL = 'https://hts.usitc.gov/reststop/search';
const CACHE_TTL_MS = 15 * 60 * 1000;
const cache = new Map();

// High-volume commercial keyword -> canonical HS-4/HS-6 prefix hints to defeat USITC chapter-order bias
const COMMERCIAL_KEYWORD_HINTS = [
  { regex: /lithium[- ]?ion|li[- ]?ion|ev battery|battery pack/i, prefix: '850760' },
  { regex: /solar panel|photovoltaic|pv module|solar cell/i, prefix: '854143' },
  { regex: /t-?shirt|tee shirt/i, prefix: '610910' },
  { regex: /laptop|notebook computer/i, prefix: '847130' },
  { regex: /smartphone|mobile phone|cell phone/i, prefix: '851713' },
  { regex: /semiconductor|microprocessor|integrated circuit|gpu|chip/i, prefix: '854231' },
  { regex: /electric vehicle|bev|ev car/i, prefix: '870380' },
  { regex: /aluminum extrusion|aluminium extrusion|aluminum bar|aluminum rod/i, prefix: '760429' },
  { regex: /aluminum|aluminium/i, prefix: '7604' },
  { regex: /steel coil|hot[- ]?rolled steel|steel sheet/i, prefix: '7208' },
  { regex: /coffee/i, prefix: '0901' },
  { regex: /skincare|cosmetic|beauty cream|serum/i, prefix: '330499' },
  { regex: /sneaker|running shoe|athletic footwear|sports shoe/i, prefix: '640411' },
  { regex: /drone|uav|unmanned aircraft/i, prefix: '8806' },
  { regex: /power inverter|solar inverter/i, prefix: '850440' },
  { regex: /monitor|oled display|lcd display/i, prefix: '852852' },
  { regex: /wooden furniture|wood chair|wood table/i, prefix: '940360' },
  { regex: /medical instrument|surgical instrument/i, prefix: '901890' },
  { regex: /industrial robot|robotic arm/i, prefix: '847950' }
];

// Reference advisory rates for major US Section 301 / Subchapter 9903.91 China strategic tariffs (verify binding CBP ruling)
const CHINA_STRATEGIC_301_ADVISORY = [
  { prefix: '850760', pct: 25, ref: 'Subchapter 9903.88 / 9903.91 (Lithium-Ion Batteries)' },
  { prefix: '854143', pct: 50, ref: 'Subchapter 9903.91 (Solar Cells & Modules)' },
  { prefix: '870380', pct: 100, ref: 'Subchapter 9903.91 (Electric Vehicles)' },
  { prefix: '854231', pct: 50, ref: 'Subchapter 9903.91 (Semiconductors)' },
  { prefix: '7604', pct: 25, ref: 'Subchapter 9903.91 / Sec 232 (Aluminum Products)' },
  { prefix: '7208', pct: 25, ref: 'Subchapter 9903.91 / Sec 232 (Steel Products)' }
];

function formatHsForUsitc(input) {
  const digits = String(input || '').replace(/[^0-9]/g, '');
  if (digits.length >= 8) return `${digits.slice(0, 4)}.${digits.slice(4, 6)}.${digits.slice(6, 8)}`;
  if (digits.length >= 6) return `${digits.slice(0, 4)}.${digits.slice(4, 6)}`;
  if (digits.length >= 4) return digits.slice(0, 4);
  return String(input || '').trim();
}

function detectCommercialHint(query) {
  const q = String(query || '').trim();
  if (!q) return null;
  for (const h of COMMERCIAL_KEYWORD_HINTS) {
    if (h.regex.test(q)) return h.prefix;
  }
  return null;
}

function parseSpecialPrograms(specialStr, originCode) {
  const text = String(specialStr || '').trim();
  if (!text) return { matched: false, rate: null, programCode: null, programLabel: null, allPrograms: [] };

  const meta = getCountryMeta(originCode);
  const regex = /(Free|\d+(?:\.\d+)?%[^()]*?)\s*\(([^)]+)\)/gi;
  const allPrograms = [];
  let matched = null;

  let m;
  while ((m = regex.exec(text)) !== null) {
    const rateRaw = m[1].trim();
    const codes = m[2]
      .split(',')
      .map((s) => s.trim().replace(/\*$/, ''))
      .filter(Boolean);
    const parsedRate = parseDutyRate(rateRaw);
    allPrograms.push({ rateRaw, adValoremPct: parsedRate.adValoremPct, codes });

    for (const userProg of meta.usPrograms || []) {
      if (codes.includes(userProg)) {
        if (
          !matched ||
          (parsedRate.adValoremPct !== null &&
            (matched.rate.adValoremPct === null || parsedRate.adValoremPct < matched.rate.adValoremPct))
        ) {
          matched = {
            matched: true,
            rate: parsedRate,
            programCode: userProg,
            programLabel: US_PROGRAM_LABELS[userProg] || userProg
          };
        }
      }
    }
  }

  return {
    matched: Boolean(matched),
    rate: matched?.rate || null,
    programCode: matched?.programCode || null,
    programLabel: matched?.programLabel || null,
    allPrograms
  };
}

function enrichHierarchy(rows) {
  const stack = [];
  return rows.map((row) => {
    const indent = parseInt(row.indent ?? '0', 10) || 0;
    while (stack.length > 0 && stack[stack.length - 1].indent >= indent) {
      stack.pop();
    }
    const parent = stack[stack.length - 1];
    const general = (row.general || '').trim() || parent?.general || '';
    const special = (row.special || '').trim() || parent?.special || '';
    const other = (row.other || '').trim() || parent?.other || '';
    const inheritedFootnotes = [
      ...(parent?.footnotes || []),
      ...(Array.isArray(row.footnotes) ? row.footnotes : [])
    ];
    const enriched = {
      ...row,
      indent,
      general,
      special,
      other,
      footnotes: inheritedFootnotes,
      parentDescription: parent
        ? `${parent.parentDescription ? parent.parentDescription + ' > ' : ''}${parent.description}`
        : ''
    };
    stack.push(enriched);
    return enriched;
  });
}

function detectTradeRemedyAlerts(row, originCode) {
  const alerts = [];
  const codeDigits = String(row.htsno || '').replace(/[^0-9]/g, '');
  const fnTexts = (row.footnotes || []).map((f) => String(f?.value || '')).filter(Boolean);
  const joined = fnTexts.join(' | ');
  const meta = getCountryMeta(originCode);

  // China strategic Section 301 / 9903.91 advisory
  if (originCode === 'CN') {
    const strategic = CHINA_STRATEGIC_301_ADVISORY.find((x) => codeDigits.startsWith(x.prefix));
    if (strategic) {
      alerts.push({
        severity: 'HIGH',
        code: 'US_SECTION_301_STRATEGIC',
        title: `China Section 301 Strategic Surcharge (~+${strategic.pct}% Advisory)`,
        detail: `${strategic.ref}. Chinese-origin imports under HS ${codeDigits.slice(0, 6)} typically incur substantial Section 301/9903 duties above Column 1 MFN. Verify exact CBP Chapter 99 applicability.`,
        estimatedAdditionalPct: strategic.pct,
        relevantToOrigin: true
      });
    } else if (/9903\.88|9903\.91/i.test(joined)) {
      alerts.push({
        severity: 'HIGH',
        code: 'US_SECTION_301',
        title: 'Section 301 China Additional Tariff Referenced (Subchapter 9903.88/91)',
        detail: 'Official USITC footnote cites Subchapter 9903.88/9903.91. Chinese-origin goods may incur 7.5%–100% additional duties.',
        relevantToOrigin: true
      });
    } else {
      alerts.push({
        severity: 'MEDIUM',
        code: 'US_CN_CHAPTER_99_CHECK',
        title: 'China Origin Chapter 99 Surcharge Verification Recommended',
        detail: 'Imports from China into the US are frequently subject to Section 301 / reciprocal Chapter 99 duties beyond base MFN rates.',
        relevantToOrigin: true
      });
    }
  }

  // Section 232 Steel/Aluminum applies broadly unless origin has quota/exemption
  if (/9903\.80|9903\.81|9903\.85/i.test(joined) || codeDigits.startsWith('7208') || codeDigits.startsWith('7604')) {
    alerts.push({
      severity: 'HIGH',
      code: 'US_SECTION_232',
      title: 'Section 232 Steel / Aluminum Tariff Regime',
      detail: 'Heading falls under US Section 232 national security tariff provisions (steel/aluminum). Check origin-specific tariff-rate quotas or exclusions.',
      relevantToOrigin: true
    });
  }

  // Russia / Belarus Column 2 (9903.90.08) — only alert when origin is RU/BY/CU/KP
  if (meta.column2) {
    alerts.push({
      severity: 'HIGH',
      code: 'US_COLUMN_2',
      title: `Column 2 Non-NTR Rate Applies (${row.other || 'Elevated'})`,
      detail: `Origin ${originCode} is subject to US Column 2 / Subchapter 9903.90 punitive duties instead of Column 1 MFN.`,
      relevantToOrigin: true
    });
  }

  return alerts;
}

async function fetchUsitcRows(keyword) {
  const cacheKey = `us:${keyword.toLowerCase()}`;
  const cached = cache.get(cacheKey);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) return cached.data;

  const url = `${USITC_SEARCH_URL}?keyword=${encodeURIComponent(keyword)}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch(url, {
      headers: { Accept: 'application/json', 'User-Agent': 'TariffEdge/1.0' },
      signal: controller.signal
    });
    if (!res.ok) throw new Error(`USITC HTTP ${res.status}`);
    const json = await res.json();
    const rows = Array.isArray(json) ? json : [];
    cache.set(cacheKey, { ts: Date.now(), data: rows });
    return rows;
  } finally {
    clearTimeout(timer);
  }
}

export async function queryUsTariff({ query, hsCode, originCountry = 'CN', limit = 8 }) {
  const hintPrefix = !hsCode ? detectCommercialHint(query) : null;
  const rawKeyword = hsCode
    ? formatHsForUsitc(hsCode)
    : hintPrefix
      ? formatHsForUsitc(hintPrefix)
      : String(query || '').trim();

  if (!rawKeyword) {
    return { jurisdiction: 'US', source: 'USITC HTS REST API', ok: false, error: 'Missing query or hsCode', results: [] };
  }

  const origin = getCountryMeta(originCountry).code;
  let rawRows = [];
  try {
    rawRows = await fetchUsitcRows(rawKeyword);
    // Fallback to raw text search if commercial hint returned nothing
    if (rawRows.length === 0 && hintPrefix && query) {
      rawRows = await fetchUsitcRows(String(query).trim());
    }
  } catch (err) {
    return {
      jurisdiction: 'US',
      source: 'USITC HTS REST API',
      ok: false,
      error: err.message,
      results: []
    };
  }

  const isChap99Search = /^99/.test(rawKeyword.replace(/\./g, ''));
  const enriched = enrichHierarchy(rawRows).filter((r) => {
    if (!r.htsno) return false;
    if (!isChap99Search && String(r.htsno).startsWith('99')) return false;
    return true;
  });

  const targetDigits = String(hsCode || hintPrefix || '').replace(/[^0-9]/g, '');
  const queryTokens = String(query || '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 3);

  const scored = enriched
    .map((r) => {
      const codeDigits = String(r.htsno || '').replace(/[^0-9]/g, '');
      const descLower = `${r.description || ''} ${r.parentDescription || ''}`.toLowerCase();
      let score = 0;

      if (targetDigits && codeDigits.startsWith(targetDigits)) score += 120;
      else if (targetDigits.length >= 4 && codeDigits.startsWith(targetDigits.slice(0, 4))) score += 60;

      // Token relevance in description (beats USITC chapter-order bias)
      for (const tok of queryTokens) {
        if (String(r.description || '').toLowerCase().includes(tok)) score += 25;
        else if (descLower.includes(tok)) score += 10;
      }

      if (r.general && r.general.trim()) score += 22;
      if (r.special && r.special.trim()) score += 10;
      if (codeDigits.length === 8) score += 8;
      if (codeDigits.length === 10) score += 5;
      // Avoid generic "Other" rows beating primary named heading when rate is identical
      if (/^other$/i.test(String(r.description || '').trim())) score -= 4;

      return { row: r, score };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);

  const meta = getCountryMeta(origin);
  const results = scored.map(({ row }) => {
    const mfn = parseDutyRate(row.general);
    const col2 = parseDutyRate(row.other);
    const special = parseSpecialPrograms(row.special, origin);
    const alerts = detectTradeRemedyAlerts(row, origin);

    let effectiveRate = mfn;
    let appliedBasis = 'MFN General (Column 1)';
    if (meta.column2 && col2.parseable) {
      effectiveRate = col2;
      appliedBasis = 'Column 2 (Non-NTR)';
    } else if (special.matched && special.rate?.parseable) {
      effectiveRate = special.rate;
      appliedBasis = `Preferential FTA (${special.programLabel})`;
    }

    const strategicAlert = alerts.find((a) => typeof a.estimatedAdditionalPct === 'number');

    return {
      code: row.htsno,
      codeDigits: String(row.htsno || '').replace(/[^0-9]/g, ''),
      description: row.description,
      hierarchy: row.parentDescription || null,
      units: Array.isArray(row.units) ? row.units : [],
      mfnRate: mfn,
      column2Rate: col2,
      preferentialMatch: special.matched
        ? {
            programCode: special.programCode,
            programLabel: special.programLabel,
            rate: special.rate
          }
        : null,
      effectiveRate,
      estimatedChinaSection301Pct: strategicAlert ? strategicAlert.estimatedAdditionalPct : null,
      appliedBasis,
      vatRatePct: 0,
      tradeRemedyAlerts: alerts,
      rawSpecial: row.special || null
    };
  });

  return {
    jurisdiction: 'US',
    jurisdictionName: 'United States (USITC HTS)',
    source: `${USITC_SEARCH_URL}?keyword=${encodeURIComponent(rawKeyword)}`,
    ok: true,
    originCountry: origin,
    matchCount: enriched.length,
    bestMatch: results[0] || null,
    results
  };
}
