// Automated API Key Provisioning, Tiered Metering, RapidAPI Anti-Bypass Guard & IP Rate Limiter.
// When REQUIRE_API_KEY=1:
//   - Valid X-RapidAPI-Proxy-Secret -> Allowed (monetized via RapidAPI)
//   - Valid x-api-key (te_live_...) -> Allowed (metered by monthly plan)
//   - Interactive Browser Web UI / Free Embed Widget (strict IP cap: 20/hr, no bulk/MCP bypass) -> Allowed
//   - Any raw direct curl/script/agent bypass -> HTTP 401 with RapidAPI subscribe link!

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const KEYS_FILE = path.join(DATA_DIR, 'api-keys.json');
const USAGE_LOG = path.join(DATA_DIR, 'usage.jsonl');
const RAPIDAPI_HUB_URL = 'https://rapidapi.com/cronoboris/api/tariffedge-global-tariff-landed-cost';

// In-memory per-IP hourly rate limiter for interactive Web UI & Free Embed Widget calls
const ipWindow = new Map();
const IP_WINDOW_MS = 60 * 60 * 1000;
const IP_MAX_INTERACTIVE_CALLS = 20;

export const PLANS = {
  free: { name: 'Sandbox Free', monthlyLimit: 50, priceUsd: 0 },
  pro: { name: 'Pro API', monthlyLimit: 5000, priceUsd: 49 },
  growth: { name: 'Growth B2B', monthlyLimit: 30000, priceUsd: 199 },
  enterprise: { name: 'Enterprise Unlimited', monthlyLimit: 250000, priceUsd: 499 }
};

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
}

function loadKeys() {
  ensureDataDir();
  if (!fs.existsSync(KEYS_FILE)) {
    const seed = {
      keys: {
        te_demo_sandbox_key: {
          plan: 'free',
          email: 'sandbox@tariffedge.local',
          createdAt: new Date().toISOString(),
          usageThisMonth: 0,
          monthKey: getMonthKey()
        }
      }
    };
    fs.writeFileSync(KEYS_FILE, JSON.stringify(seed, null, 2));
    return seed;
  }
  return JSON.parse(fs.readFileSync(KEYS_FILE, 'utf8'));
}

function saveKeys(store) {
  ensureDataDir();
  fs.writeFileSync(KEYS_FILE, JSON.stringify(store, null, 2));
}

function getMonthKey() {
  return new Date().toISOString().slice(0, 7);
}

function getClientIp(req) {
  const xff = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  return xff || req.socket?.remoteAddress || 'unknown';
}

function checkInteractiveIpQuota(ip) {
  const now = Date.now();
  const entry = ipWindow.get(ip);
  if (!entry || now - entry.windowStart > IP_WINDOW_MS) {
    ipWindow.set(ip, { windowStart: now, count: 1 });
    return { ok: true, remaining: IP_MAX_INTERACTIVE_CALLS - 1 };
  }
  if (entry.count >= IP_MAX_INTERACTIVE_CALLS) {
    return { ok: false, remaining: 0 };
  }
  entry.count += 1;
  return { ok: true, remaining: IP_MAX_INTERACTIVE_CALLS - entry.count };
}

export function provisionApiKey({ email, plan = 'pro', source = 'webhook' }) {
  const store = loadKeys();
  const key = `te_live_${crypto.randomBytes(18).toString('hex')}`;
  const normalizedPlan = PLANS[plan] ? plan : 'pro';
  store.keys[key] = {
    plan: normalizedPlan,
    email: String(email || 'unknown@customer.com'),
    source,
    createdAt: new Date().toISOString(),
    usageThisMonth: 0,
    monthKey: getMonthKey()
  };
  saveKeys(store);
  return { apiKey: key, ...store.keys[key], limits: PLANS[normalizedPlan] };
}

export function authorizeAndMeter(req, endpointName) {
  // 1) RapidAPI Proxy Secret (monetized via RapidAPI subscriptions)
  const rapidSecret = process.env.RAPIDAPI_PROXY_SECRET;
  if (rapidSecret && req.headers['x-rapidapi-proxy-secret'] === rapidSecret) {
    logUsage({ channel: 'rapidapi', user: req.headers['x-rapidapi-user'] || 'rapidapi', endpoint: endpointName });
    return { allowed: true, channel: 'rapidapi', plan: 'rapidapi' };
  }

  // 2) Direct API Key (Authorization: Bearer te_... OR x-api-key header)
  const authHeader = req.headers['authorization'] || '';
  const apiKey =
    req.headers['x-api-key'] ||
    (authHeader.toLowerCase().startsWith('bearer ') ? authHeader.slice(7).trim() : '') ||
    '';

  if (apiKey) {
    const store = loadKeys();
    const record = store.keys[apiKey];
    if (!record) {
      return {
        allowed: false,
        status: 401,
        error: `Invalid API key. Subscribe via RapidAPI (${RAPIDAPI_HUB_URL}) or pass a valid x-api-key.`
      };
    }

    const currentMonth = getMonthKey();
    if (record.monthKey !== currentMonth) {
      record.monthKey = currentMonth;
      record.usageThisMonth = 0;
    }

    const limit = PLANS[record.plan]?.monthlyLimit ?? 50;
    if (record.usageThisMonth >= limit) {
      return {
        allowed: false,
        status: 429,
        error: `Monthly quota exceeded for plan "${record.plan}" (${limit} calls/mo). Upgrade via RapidAPI (${RAPIDAPI_HUB_URL}).`
      };
    }

    record.usageThisMonth += 1;
    saveKeys(store);
    logUsage({ channel: 'direct_api', plan: record.plan, email: record.email, endpoint: endpointName });

    return {
      allowed: true,
      channel: 'direct_api',
      plan: record.plan,
      used: record.usageThisMonth,
      remaining: Math.max(0, limit - record.usageThisMonth)
    };
  }

  // 3) Strict Anti-Bypass Mode (REQUIRE_API_KEY=1):
  //    Allow ONLY rate-limited interactive Web UI & Embed Widget browser requests (never /mcp or raw curl/scripts).
  if (process.env.REQUIRE_API_KEY === '1') {
    const clientTag = String(req.headers['x-tariffedge-client'] || '');
    const hasBrowserOrigin = Boolean(req.headers['origin'] || req.headers['referer']);
    const interactiveAllowedEndpoints = ['/api/v1/lookup', '/api/v1/landed-cost', '/api/v1/sourcing-arbitrage'];

    if (
      hasBrowserOrigin &&
      (clientTag === 'web-ui' || clientTag === 'embed-widget') &&
      interactiveAllowedEndpoints.includes(endpointName)
    ) {
      const ip = getClientIp(req);
      const quota = checkInteractiveIpQuota(ip);
      if (!quota.ok) {
        return {
          allowed: false,
          status: 429,
          error: `Hourly interactive demo limit reached (${IP_MAX_INTERACTIVE_CALLS}/hr). Subscribe on RapidAPI (${RAPIDAPI_HUB_URL}) for API access.`
        };
      }
      logUsage({ channel: clientTag, ip, endpoint: endpointName });
      return { allowed: true, channel: clientTag, plan: 'interactive_free', remaining: quota.remaining };
    }

    return {
      allowed: false,
      status: 401,
      error: `Direct API access blocked. Subscribe via RapidAPI (${RAPIDAPI_HUB_URL}) or supply a valid x-api-key header.`
    };
  }

  // 4) Development / Local open mode when REQUIRE_API_KEY !== '1'
  logUsage({ channel: 'web_demo', user: getClientIp(req), endpoint: endpointName });
  return { allowed: true, channel: 'web_demo', plan: 'free', remaining: 49 };
}

function logUsage(entry) {
  try {
    ensureDataDir();
    fs.appendFileSync(USAGE_LOG, JSON.stringify({ ts: new Date().toISOString(), ...entry }) + '\n');
  } catch {
    // Non-blocking audit log
  }
}

export function getMetricsSummary() {
  const store = loadKeys();
  const keys = Object.values(store.keys || {});
  const totalCalls = keys.reduce((s, k) => s + (k.usageThisMonth || 0), 0);
  const estimatedMrrUsd = keys.reduce((s, k) => s + (PLANS[k.plan]?.priceUsd || 0), 0);
  return {
    activeKeys: keys.length,
    totalApiCallsThisMonth: totalCalls,
    estimatedMrrUsd,
    strictAntiBypass: process.env.REQUIRE_API_KEY === '1',
    rapidApiGuardConfigured: Boolean(process.env.RAPIDAPI_PROXY_SECRET),
    plans: PLANS
  };
}
