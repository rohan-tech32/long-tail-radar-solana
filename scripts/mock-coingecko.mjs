// Local mock of the CoinGecko API, shaped like the real responses, so the
// app's live path can be verified WITHOUT a real API key.
//
//   node scripts/mock-coingecko.mjs            # serves on :4010
//   MOCK_CG_STATUS=429 node scripts/mock-coingecko.mjs   # every call fails
//
// Then run the app against it with a dummy key:
//   COINGECKO_API_KEY=dummy COINGECKO_PLAN=analyst \
//   COINGECKO_API_BASE=http://127.0.0.1:4010/api/v3 npm start
//
// Each request is logged with the key HEADER NAME only (never the value),
// so demo vs analyst routing can be checked from the log.

import { createServer } from 'node:http';

const PORT = Number(process.env.MOCK_CG_PORT || 4010);
const FORCE_STATUS = Number(process.env.MOCK_CG_STATUS || 0);

function coin(id, symbol, name, rank, mcap) {
  return {
    id, symbol, name,
    image: `https://example.invalid/${id}.png`,
    current_price: 1.23, market_cap: mcap, market_cap_rank: rank,
    fully_diluted_valuation: mcap * 1.4, total_volume: mcap * 0.08,
    price_change_percentage_24h: 4.2,
    price_change_percentage_7d_in_currency: -3.1,
    price_change_percentage_30d_in_currency: 12.5,
    ath_change_percentage: -62.4,
    circulating_supply: 1e8, total_supply: 1.4e8,
    last_updated: new Date().toISOString(),
    sparkline_in_7d: { price: Array.from({ length: 30 }, (_, i) => 1 + i * 0.01) },
  };
}

// Page 1 and page 2 return distinct ids so a test can prove both were read.
const PAGES = {
  1: [coin('mock-alpha', 'malp', 'Mock Alpha', 150, 4e8), coin('mock-beta', 'mbet', 'Mock Beta', 210, 2.5e8)],
  2: [coin('mock-gamma', 'mgam', 'Mock Gamma', 320, 9e7)],
};

const CATEGORIES = [
  { id: 'solana-meme-coins', name: 'Solana Meme Coins', market_cap: 8e9, market_cap_change_24h: 3.4, volume_24h: 9e8, top_3_coins: [] },
  { id: 'solana-ecosystem', name: 'Solana Ecosystem', market_cap: 9e10, market_cap_change_24h: 1.2, volume_24h: 4e9, top_3_coins: [] },
];

createServer((req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1');
  const keyHeader = req.headers['x-cg-pro-api-key'] ? 'x-cg-pro-api-key'
    : req.headers['x-cg-demo-api-key'] ? 'x-cg-demo-api-key' : '(none)';
  console.log(`mock-cg ${req.method} ${url.pathname}${url.search} key-header=${keyHeader}`);
  res.setHeader('content-type', 'application/json');
  if (FORCE_STATUS) {
    res.statusCode = FORCE_STATUS;
    return res.end(JSON.stringify({ status: { error_code: FORCE_STATUS, error_message: 'mock forced failure' } }));
  }
  if (url.pathname === '/api/v3/coins/markets') {
    const page = Number(url.searchParams.get('page') || 1);
    return res.end(JSON.stringify(PAGES[page] || []));
  }
  if (url.pathname === '/api/v3/coins/categories') {
    return res.end(JSON.stringify(CATEGORIES));
  }
  res.statusCode = 404;
  res.end(JSON.stringify({ error: 'mock: unknown path' }));
}).listen(PORT, '127.0.0.1', () => {
  console.log(`mock-cg listening on http://127.0.0.1:${PORT}/api/v3${FORCE_STATUS ? ` (forcing HTTP ${FORCE_STATUS})` : ''}`);
});
