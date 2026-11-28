// ISO-2 country metadata, US HTS special program codes, and UK/EU geographical area aliases.

export const COUNTRIES = {
  US: { name: 'United States', usPrograms: [], euMember: false, ukGeoNames: ['United States'], defaultVat: 0 },
  GB: { name: 'United Kingdom', usPrograms: [], euMember: false, ukGeoNames: ['United Kingdom'], defaultVat: 20 },
  KR: { name: 'South Korea', usPrograms: ['KR'], euMember: false, ukGeoNames: ['South Korea', 'Korea, Republic of'], defaultVat: 10 },
  CN: { name: 'China', usPrograms: [], euMember: false, ukGeoNames: ['China'], section301Exposure: true, defaultVat: 13 },
  VN: { name: 'Vietnam', usPrograms: [], euMember: false, ukGeoNames: ['Viet Nam', 'Vietnam'], defaultVat: 10 },
  MX: { name: 'Mexico', usPrograms: ['S', 'S+'], euMember: false, ukGeoNames: ['Mexico'], defaultVat: 16 },
  CA: { name: 'Canada', usPrograms: ['S', 'S+'], euMember: false, ukGeoNames: ['Canada'], defaultVat: 5 },
  JP: { name: 'Japan', usPrograms: ['JP'], euMember: false, ukGeoNames: ['Japan'], defaultVat: 10 },
  DE: { name: 'Germany', usPrograms: [], euMember: true, ukGeoNames: ['Germany', 'European Union'], defaultVat: 19 },
  FR: { name: 'France', usPrograms: [], euMember: true, ukGeoNames: ['France', 'European Union'], defaultVat: 20 },
  IT: { name: 'Italy', usPrograms: [], euMember: true, ukGeoNames: ['Italy', 'European Union'], defaultVat: 22 },
  NL: { name: 'Netherlands', usPrograms: [], euMember: true, ukGeoNames: ['Netherlands', 'European Union'], defaultVat: 21 },
  ES: { name: 'Spain', usPrograms: [], euMember: true, ukGeoNames: ['Spain', 'European Union'], defaultVat: 21 },
  PL: { name: 'Poland', usPrograms: [], euMember: true, ukGeoNames: ['Poland', 'European Union'], defaultVat: 23 },
  AU: { name: 'Australia', usPrograms: ['AU'], euMember: false, ukGeoNames: ['Australia'], defaultVat: 10 },
  SG: { name: 'Singapore', usPrograms: ['SG'], euMember: false, ukGeoNames: ['Singapore'], defaultVat: 9 },
  IN: { name: 'India', usPrograms: [], euMember: false, ukGeoNames: ['India', 'Developing Countries Trading Scheme'], defaultVat: 18 },
  TW: { name: 'Taiwan', usPrograms: [], euMember: false, ukGeoNames: ['Taiwan'], defaultVat: 5 },
  TH: { name: 'Thailand', usPrograms: [], euMember: false, ukGeoNames: ['Thailand'], defaultVat: 7 },
  MY: { name: 'Malaysia', usPrograms: [], euMember: false, ukGeoNames: ['Malaysia'], defaultVat: 10 },
  ID: { name: 'Indonesia', usPrograms: [], euMember: false, ukGeoNames: ['Indonesia'], defaultVat: 11 },
  CL: { name: 'Chile', usPrograms: ['CL'], euMember: false, ukGeoNames: ['Chile'], defaultVat: 19 },
  CO: { name: 'Colombia', usPrograms: ['CO'], euMember: false, ukGeoNames: ['Colombia'], defaultVat: 19 },
  PE: { name: 'Peru', usPrograms: ['PE'], euMember: false, ukGeoNames: ['Peru'], defaultVat: 18 },
  IL: { name: 'Israel', usPrograms: ['IL'], euMember: false, ukGeoNames: ['Israel'], defaultVat: 17 },
  MA: { name: 'Morocco', usPrograms: ['MA'], euMember: false, ukGeoNames: ['Morocco'], defaultVat: 20 },
  JO: { name: 'Jordan', usPrograms: ['JO'], euMember: false, ukGeoNames: ['Jordan'], defaultVat: 16 },
  OM: { name: 'Oman', usPrograms: ['OM'], euMember: false, ukGeoNames: ['Oman'], defaultVat: 5 },
  BH: { name: 'Bahrain', usPrograms: ['BH'], euMember: false, ukGeoNames: ['Bahrain'], defaultVat: 10 },
  PA: { name: 'Panama', usPrograms: ['PA'], euMember: false, ukGeoNames: ['Panama'], defaultVat: 7 },
  BR: { name: 'Brazil', usPrograms: [], euMember: false, ukGeoNames: ['Brazil'], defaultVat: 17 },
  TR: { name: 'Turkey', usPrograms: [], euMember: false, ukGeoNames: ['Turkey', 'Türkiye'], defaultVat: 20 },
  CH: { name: 'Switzerland', usPrograms: [], euMember: false, ukGeoNames: ['Switzerland'], defaultVat: 8.1 },
  NO: { name: 'Norway', usPrograms: [], euMember: false, ukGeoNames: ['Norway', 'European Economic Area'], defaultVat: 25 },
  RU: { name: 'Russia', usPrograms: [], column2: true, euMember: false, ukGeoNames: ['Russian Federation', 'Russia'], defaultVat: 20 },
  BY: { name: 'Belarus', usPrograms: [], column2: true, euMember: false, ukGeoNames: ['Belarus'], defaultVat: 20 },
  KP: { name: 'North Korea', usPrograms: [], column2: true, euMember: false, ukGeoNames: ['Korea, Democratic People'], defaultVat: 0 },
  CU: { name: 'Cuba', usPrograms: [], column2: true, euMember: false, ukGeoNames: ['Cuba'], defaultVat: 0 }
};

export const US_PROGRAM_LABELS = {
  KR: 'KORUS FTA (South Korea)',
  S: 'USMCA (Mexico / Canada)',
  'S+': 'USMCA Special Rules',
  AU: 'US-Australia FTA',
  SG: 'US-Singapore FTA',
  JP: 'US-Japan Trade Agreement',
  CL: 'US-Chile FTA',
  CO: 'US-Colombia TPA',
  PE: 'US-Peru TPA',
  PA: 'US-Panama TPA',
  IL: 'US-Israel FTA',
  JO: 'US-Jordan FTA',
  MA: 'US-Morocco FTA',
  OM: 'US-Oman FTA',
  BH: 'US-Bahrain FTA',
  A: 'GSP (Generalized System of Preferences)',
  P: 'CAFTA-DR',
  E: 'CBERA',
  D: 'AGOA'
};

export function normalizeCountryCode(input) {
  if (!input) return 'CN';
  const clean = String(input).trim().toUpperCase();
  if (clean === 'UK') return 'GB';
  if (clean === 'USA') return 'US';
  if (clean === 'KOR' || clean === 'KOREA' || clean === 'SOUTH KOREA') return 'KR';
  if (clean === 'CHN' || clean === 'CHINA') return 'CN';
  if (clean === 'VNM' || clean === 'VIETNAM') return 'VN';
  if (clean === 'MEX' || clean === 'MEXICO') return 'MX';
  if (clean === 'JPN' || clean === 'JAPAN') return 'JP';
  if (clean === 'DEU' || clean === 'GERMANY') return 'DE';
  if (COUNTRIES[clean]) return clean;
  // fallback search by country name
  for (const [code, meta] of Object.entries(COUNTRIES)) {
    if (meta.name.toUpperCase() === clean) return code;
  }
  return clean.slice(0, 2);
}

export function getCountryMeta(code) {
  const c = normalizeCountryCode(code);
  return { code: c, ...(COUNTRIES[c] || { name: c, usPrograms: [], euMember: false, ukGeoNames: [c], defaultVat: 0 }) };
}

/**
 * Parse a duty string like "3.4%", "Free", "2.00 %", "5¢/kg + 3.4%" into structured rate info.
 */
export function parseDutyRate(raw) {
  const text = String(raw || '').trim();
  if (!text) return { raw: '', adValoremPct: null, isFree: false, hasSpecificComponent: false, parseable: false };
  if (/^free$/i.test(text) || /^0(\.0+)?\s*%$/.test(text)) {
    return { raw: text, adValoremPct: 0, isFree: true, hasSpecificComponent: false, parseable: true };
  }
  const pctMatch = text.match(/(\d+(?:\.\d+)?)\s*%/);
  const specificMatch = /(?:¢|cents?|USD|EUR|GBP|\$|€|£)\s*\/\s*(?:kg|g|l|no|pcs|each|doz|pair|ton|t|hl|m2|m3)/i.test(text);
  if (pctMatch) {
    return {
      raw: text,
      adValoremPct: parseFloat(pctMatch[1]),
      isFree: parseFloat(pctMatch[1]) === 0 && !specificMatch,
      hasSpecificComponent: specificMatch,
      parseable: true
    };
  }
  return {
    raw: text,
    adValoremPct: null,
    isFree: false,
    hasSpecificComponent: specificMatch,
    parseable: false
  };
}
