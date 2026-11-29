# Global Tariff, HS Code, FTA & Landed-Cost Intelligence (US + UK + EU)

Extract live official **US (USITC HTS)**, **UK (HMRC Trade Tariff v2)**, and **EU (TARIC via XI v2)** import duty rates, preferential FTA duty-free matches, Section 301 / Section 232 / anti-dumping alerts, full FOB/CIF landed-cost breakdowns, and multi-origin sourcing arbitrage rankings in a single structured JSON call.

Built directly on **official government tariff APIs** — zero stale lookup tables, zero proxy failures, sub-second execution, and native **Model Context Protocol (MCP)** compatibility for Claude, Cursor, n8n, Make, and enterprise AI agents.

---

## Why Use TariffEdge?

- **Live Official Government Data**: Queries `hts.usitc.gov`, `trade-tariff.service.gov.uk/api/v2`, and `trade-tariff.service.gov.uk/xi/api/v2` in real time.
- **USITC Hierarchy Rate Inheritance**: Automatically resolves blank statistical suffix rows (`8507.60.00.10`, `.30`, `.90`) by inheriting parent HTS duty rates and footnotes.
- **Automatic FTA & MPF Waiver Detection**: Matches preferential duty-free programs (`KORUS FTA`, `USMCA`, `AU`, `SG`, `CL`, `UK/EU preferences`) and applies US Merchandise Processing Fee (`MPF`) waivers accurately.
- **Multi-Origin Sourcing Arbitrage**: Compare importing the exact same HS code from `CN`, `VN`, `KR`, `MX`, `DE`, and `JP` side-by-side to quantify **per-shipment and annualized tariff savings**.
- **Trade Remedy Risk Alerts**: Surfaces China Section 301 strategic surcharge advisories (`9903.88` / `9903.91`), Section 232 steel/aluminum regimes, Column 2 punitive rates, and UK/EU anti-dumping measures.
- **Correct Valuation Basis**: Assesses US duties on **FOB** value (with MPF fee calculation) and UK/EU duties + Import VAT on **CIF** value (`FOB + Freight + Insurance`).

---

## 4 Operation Modes

| Mode | Description | Ideal Use Case |
|---|---|---|
| `sourcing_arbitrage` | Ranks multiple origin countries by lowest landed cost & trade-remedy risk, calculating projected annual savings | Supply chain optimization, China+1 sourcing, procurement teams |
| `lookup` | Queries **US + UK + EU** official schedules in parallel by HS code or natural-language product description | E-commerce catalogs, ERP classification, AI compliance agents |
| `landed_cost` | Computes exact FOB/CIF duty, FTA dollar savings, US MPF, UK/EU Import VAT, and unit landed cost | Checkout duty estimation, margin analysis, quote generation |
| `batch_audit` | Audits up to **50 SKUs in a single run** and outputs total duty exposure, active FTA savings, and high-risk alerts | CFO / customs broker portfolio audits, Amazon FBA & Shopify catalogs |

---

## Example Input & Output

### 1. Multi-Origin Sourcing Arbitrage (`sourcing_arbitrage`)
**Input:**
```json
{
  "mode": "sourcing_arbitrage",
  "hsCode": "850760",
  "destination": "US",
  "origins": ["CN", "VN", "KR", "MX", "DE", "JP"],
  "customsValueUsd": 100000,
  "freightUsd": 4500,
  "insuranceUsd": 300,
  "quantity": 1000,
  "shipmentsPerYear": 12
}
```

**Output (Live Official Data Sample):**
```json
{
  "ok": true,
  "destination": "US",
  "resolvedHs6": "850760",
  "commodityCode": "8507.60.00",
  "commodityDescription": "Lithium-ion batteries",
  "summary": {
    "bestOrigin": "KR",
    "bestOriginName": "South Korea",
    "bestRatePct": 0,
    "bestAppliedBasis": "Preferential FTA (KORUS FTA (South Korea))",
    "highestCostOrigin": "CN",
    "highestCostRatePct": 3.4,
    "savingsPerShipmentUsd": 3746.4,
    "projectedAnnualSavingsUsd": 44956.8,
    "shipmentsPerYear": 12
  },
  "rankedOrigins": [
    {
      "rank": 1,
      "originCountry": "KR",
      "originName": "South Korea",
      "effectiveRatePct": 0,
      "appliedBasis": "Preferential FTA (KORUS FTA (South Korea))",
      "dutyUsd": 0,
      "mpfUsd": 0,
      "totalLandedExVatUsd": 104800,
      "riskAlertCount": 0
    },
    {
      "rank": 6,
      "originCountry": "CN",
      "originName": "China",
      "effectiveRatePct": 3.4,
      "appliedBasis": "MFN General (Column 1)",
      "dutyUsd": 3400,
      "mpfUsd": 346.4,
      "totalLandedExVatUsd": 108546.4,
      "riskAlertCount": 1,
      "tradeRemedyAlerts": [
        {
          "severity": "HIGH",
          "code": "US_SECTION_301_STRATEGIC",
          "title": "China Section 301 Strategic Surcharge (~+25% Advisory)"
        }
      ]
    }
  ]
}
```

### 2. Multi-Jurisdiction Lookup (`lookup`)
Supports either an HS/HTS code (`850760`, `610910`, `760429`) **or** natural-language keywords (`"solar panels"`, `"cotton t-shirt"`, `"roasted coffee"`, `"aluminum extrusion"`):
```json
{
  "mode": "lookup",
  "query": "solar panels",
  "originCountry": "KR",
  "jurisdictions": ["US", "UK", "EU"]
}
```

### 3. Batch SKU Portfolio Audit (`batch_audit`)
```json
{
  "mode": "batch_audit",
  "destination": "US",
  "skus": [
    { "skuId": "BATT-CN-01", "hsCode": "850760", "originCountry": "CN", "customsValueUsd": 120000 },
    { "skuId": "BATT-KR-01", "hsCode": "850760", "originCountry": "KR", "customsValueUsd": 120000 },
    { "skuId": "APPAREL-VN", "hsCode": "610910", "originCountry": "VN", "customsValueUsd": 50000 }
  ]
}
```

---

## Use With AI Agents (MCP), n8n, Make & REST API

- **Apify MCP Server (Claude, Cursor, OpenAI Agents)**: Connect directly via Apify's native MCP integration using Actor ID `cronoboris/tariff-edge`. The strongly typed input/output schemas allow autonomous agents to run tariff checks and sourcing simulations automatically.
- **Interactive Web Calculator & Free 1-Line Embed Widget**: [https://tariff-edge.onrender.com/widget](https://tariff-edge.onrender.com/widget)
- **Monthly REST API Subscriptions (RapidAPI)**: [https://rapidapi.com/cronoboris/api/tariffedge-global-tariff-landed-cost](https://rapidapi.com/cronoboris/api/tariffedge-global-tariff-landed-cost)

---

## Transparent Pay-Per-Event Pricing

Only pay for successful intelligence operations — no monthly minimums or proxy fees:

| Event | Operation | Price |
|---|---|---|
| `tariff-lookup` | Multi-Jurisdiction Tariff Lookup (US + UK + EU) | **$0.005** ($5 / 1,000) |
| `landed-cost-simulation` | Full FOB/CIF Landed-Cost & FTA Savings Simulation | **$0.015** ($15 / 1,000) |
| `sourcing-arbitrage-analysis` | Multi-Origin Sourcing Arbitrage Report (Annualized Savings) | **$0.030** ($30 / 1,000) |
| `batch-sku-audit-item` | Batch SKU Compliance Audit (Per Audited SKU) | **$0.010** ($10 / 1,000) |

---

## FAQ & Compliance Notes

- **Where does the tariff data come from?** Every query fetches live data from the official **U.S. International Trade Commission (USITC HTS)**, **UK HMRC Trade Tariff API v2**, and **EU TARIC (Northern Ireland XI v2)** endpoints.
- **Are China Section 301 / Chapter 99 surcharges included?** Base MFN, Column 2, and FTA preferential rates come directly from official schedules. Because Chapter 99 additional duties depend on binding product-specific exclusions and effective dates, Section 301 and Section 232 exposures are surfaced as structured `tradeRemedyAlerts` so your customs broker can verify final entry liability.
- **What countries are supported as origins?** All ISO-2 country codes (`CN`, `KR`, `VN`, `MX`, `CA`, `JP`, `DE`, `FR`, `GB`, `IN`, `TW`, `TH`, `AU`, `SG`, `CL`, `CO`, `PE`, `IL`, etc.), including automatic detection of US Column 2 non-NTR countries and intra-EU free circulation.
