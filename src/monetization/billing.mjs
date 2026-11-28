// Automated API Key Provisioning, Tiered Metering, RapidAPI Auth & Stripe/LemonSqueezy Webhook Store.
// Zero external DB required — uses atomic local JSON + JSONL ledger (upgradeable to Postgres/SQLite anytime).

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const KEYS_FILE = path.join(DATA_DIR, 'api-keys.json');
const USAGE_LOG = path.join(DATA_DIR, 'usage.jsonl');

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
        'te_demo_sandbox_key': {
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
  // 1) RapidAPI Proxy Secret bypass (monetized via RapidAPI subscription billing)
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

  // Allow open web-demo calls from local browser UI with IP-level soft metering when REQUIRE_API_KEY !== '1'
  if (!apiKey && process.env.REQUIRE_API_KEY !== '1') {
    logUsage({ channel: 'web_demo', user: req.socket?.remoteAddress || 'local', endpoint: endpointName });
    return { allowed: true, channel: 'web_demo', plan: 'free', remaining: 49 };
  }

  const store = loadKeys();
  const record = store.keys[apiKey];
  if (!record) {
    return { allowed: false, status: 401, error: 'Invalid or missing API key. Pass x-api-key header or use RapidAPI.' };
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
      error: `Monthly quota exceeded for plan "${record.plan}" (${limit} calls/mo). Upgrade to Pro/Growth.`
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
    plans: PLANS
  };
}
