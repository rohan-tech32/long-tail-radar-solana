// Capture an honestly-labelled demo snapshot from the public CoinGecko API.
// Run: node scripts/make-snapshot.mjs   (uses COINGECKO_API_KEY if set in env)
import { writeFileSync } from 'node:fs';

const key = process.env.COINGECKO_API_KEY || '';
const plan = (process.env.COINGECKO_PLAN || 'demo').toLowerCase();
const base = plan === 'demo' ? 'https://api.coingecko.com/api/v3' : 'https://pro-api.coingecko.com/api/v3';
const headers = { accept: 'application/json' };
if (key) headers[plan === 'demo' ? 'x-cg-demo-api-key' : 'x-cg-pro-api-key'] = key;

async function get(path) {
  const r = await fetch(base + path, { headers });
  if (!r.ok) throw new Error(`${path} -> HTTP ${r.status}`);
  return r.json();
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const markets = [];
for (const page of [1, 2]) {
  const rows = await get(`/coins/markets?vs_currency=usd&category=solana-ecosystem&order=market_cap_desc&per_page=250&page=${page}&sparkline=true&price_change_percentage=24h,7d,30d`);
  markets.push(...rows);
  await sleep(2500);
}
const categories = await get('/coins/categories?order=market_cap_change_24h_desc');
await sleep(2500);
let mintById = {};
try {
  const list = await get('/coins/list?include_platform=true&status=active');
  const ids = new Set(markets.map((m) => m.id));
  for (const c of list) {
    if (ids.has(c.id) && c.platforms?.solana) mintById[c.id] = c.platforms.solana;
  }
} catch (e) { console.warn('mint map skipped:', e.message); }

const trim = (m) => ({
  id: m.id, symbol: m.symbol, name: m.name, image: m.image,
  current_price: m.current_price, market_cap: m.market_cap, market_cap_rank: m.market_cap_rank,
  fully_diluted_valuation: m.fully_diluted_valuation, total_volume: m.total_volume,
  price_change_percentage_24h: m.price_change_percentage_24h,
  price_change_percentage_7d_in_currency: m.price_change_percentage_7d_in_currency,
  price_change_percentage_30d_in_currency: m.price_change_percentage_30d_in_currency,
  ath_change_percentage: m.ath_change_percentage,
  circulating_supply: m.circulating_supply, total_supply: m.total_supply,
  last_updated: m.last_updated,
  sparkline: (m.sparkline_in_7d?.price || []).filter((_, i) => i % 3 === 0),
});

const snapshot = {
  capturedAt: new Date().toISOString(),
  source: 'CoinGecko API /coins/markets?category=solana-ecosystem + /coins/categories',
  markets: markets.map(trim),
  categories: categories.slice(0, 120).map((c) => ({
    id: c.id, name: c.name, market_cap: c.market_cap, market_cap_change_24h: c.market_cap_change_24h,
    volume_24h: c.volume_24h, top_3_coins: c.top_3_coins,
  })),
};
writeFileSync(new URL('../data/snapshot.json', import.meta.url), JSON.stringify(snapshot));
writeFileSync(new URL('../data/mints.json', import.meta.url), JSON.stringify(mintById));
console.log(`snapshot: ${snapshot.markets.length} markets, ${snapshot.categories.length} categories, ${Object.keys(mintById).length} solana mints, captured ${snapshot.capturedAt}`);
