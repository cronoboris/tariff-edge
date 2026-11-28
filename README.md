# TariffEdge — Automated Global Tariff, FTA & Landed-Cost Intelligence Engine

Zero-maintenance, 100% legal B2B Trade Compliance & Sourcing Arbitrage engine powered directly by official government APIs (**US USITC HTS**, **UK HMRC Trade Tariff v2**, **EU TARIC via XI v2**).

## 3 Automated Revenue Channels (From One Codebase)

### Channel 1: Apify Store (Pay-Per-Event + Native MCP AI-Agent Revenue)
- Built-in global distribution to B2B developers & AI agents (Claude, Cursor, OpenAI, custom workflows).
- Zero proxy costs, zero HTML scraper breakage.
- Deploy steps:
  1. Sign up at [apify.com](https://apify.com) (Free tier) and connect Wise/PayPal payout.
  2. Install Apify CLI (`npm install -g apify-cli`) → `apify login` → `apify push` from this directory.
  3. Enable **Pay-Per-Event** monetization in Apify Console using `.actor/pay_per_event.json` (`$0.005` lookup / `$0.015` landed-cost / `$0.03` sourcing arbitrage / `$0.01` per batch SKU).

### Channel 2: RapidAPI + Direct Self-Serve REST & MCP Subscriptions ($49 / $199 / $499/mo)
- Deploy `Dockerfile` or `node src/server.mjs` to **Fly.io / Render / Railway** ($0–$5/mo).
- List the REST endpoints (`/api/v1/lookup`, `/api/v1/landed-cost`, `/api/v1/sourcing-arbitrage`, `/api/v1/batch-audit`) on **RapidAPI** with `RAPIDAPI_PROXY_SECRET` set in env vars.
- Connect **LemonSqueezy / Paddle / Stripe** checkout webhooks directly to `POST /webhooks/billing` (with `WEBHOOK_SECRET`) to auto-issue metered API keys with zero manual work.

### Channel 3: Programmatic SEO Traffic + High-Ticket B2B Affiliate/Lead Routing
- Live server automatically renders `/tariff/{hsCode}` SSR pages + `/sitemap.xml` for high-volume commercial HS codes.
- Submit `/sitemap.xml` to Google Search Console and embed customs broker / freight forwarder / cross-border FX partner links ($50–$500 CPA per B2B lead).

## Quick Local Run & Verification
```bash
node src/server.mjs      # Starts Web UI + REST API + MCP Server on http://localhost:3000
node test/verify-live.mjs # Runs 5 live end-to-end checks against real US/UK/EU govt APIs
node src/apify-main.mjs   # Dry-runs the Apify Actor locally
```

## Stage 2 Compounding Playbook (Factory Replication → Exit / Roll-Up)
Once TariffEdge generates steady automated MRR, clone this exact **Official Public API → Dual Apify PPE/MCP + REST + Programmatic SEO** architecture across 4 adjacent high-ARPU compliance verticals:
1. **Sanctions & Entity Screening Engine** (OFAC SDN + EU Sanctions + UN + GLEIF LEI)
2. **Government Procurement & Grant Radar** (SAM.gov + EU TED + 나라장터 OpenAPI)
3. **SEC EDGAR / FDA / Patent Event Webhook Intelligence**
4. **Global E-Invoicing & VAT Validation Middleware** (VIES + regional tax APIs)
