// CoinGecko plan routing. pure function, unit tested in
// tests/coingecko-config.test.mjs and used by lib/server-data.ts.
//
//   demo            -> https://api.coingecko.com/api/v3     + x-cg-demo-api-key
//   analyst / pro   -> https://pro-api.coingecko.com/api/v3 + x-cg-pro-api-key
//   (any non-demo plan value is treated as a paid plan)
//
// COINGECKO_API_BASE may override the base URL (server-only). It exists so
// the live path can be exercised against a local mock
// (scripts/mock-coingecko.mjs) without a real key; leave it unset in
// production so the plan's real CoinGecko host is used.

export function coingeckoConfig(plan, key, baseOverride) {
  const normalized = String(plan || 'demo').toLowerCase();
  const isDemo = normalized === 'demo';
  const base = baseOverride
    ? String(baseOverride).replace(/\/+$/, '')
    : isDemo
      ? 'https://api.coingecko.com/api/v3'
      : 'https://pro-api.coingecko.com/api/v3';
  const headers = { accept: 'application/json' };
  if (key) headers[isDemo ? 'x-cg-demo-api-key' : 'x-cg-pro-api-key'] = key;
  return { plan: normalized, isDemo, base, headers };
}
