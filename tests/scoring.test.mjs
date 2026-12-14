import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isLongTail, survivalScore, riskScore, enrich, buildInsights } from '../lib/scoring.mjs';
import snapshot from '../data/snapshot.json' with { type: 'json' };

test('long-tail filter excludes top-100, stables and wrapped', () => {
  assert.equal(isLongTail({ symbol: 'sol', name: 'Solana', market_cap: 8e10, market_cap_rank: 6, total_volume: 1e9 }), false);
  assert.equal(isLongTail({ symbol: 'usdc', name: 'USDC', market_cap: 3e8, market_cap_rank: 150, total_volume: 1e8 }), false);
  assert.equal(isLongTail({ symbol: 'wbtc', name: 'Wrapped BTC', market_cap: 5e8, market_cap_rank: null, total_volume: 1e7 }), false);
  assert.equal(isLongTail({ symbol: 'ray', name: 'Raydium', market_cap: 3e8, market_cap_rank: 117, total_volume: 2e7 }), true);
});

test('scores stay in 0..100 and reward liquidity', () => {
  const liquid = { market_cap: 5e8, total_volume: 1.5e8, ath_change_percentage: -40, price_change_percentage_24h: 3, price_change_percentage_7d_in_currency: 8, fully_diluted_valuation: 6e8 };
  const dead = { market_cap: 2e6, total_volume: 3e3, ath_change_percentage: -97, price_change_percentage_24h: -18, price_change_percentage_7d_in_currency: -45, fully_diluted_valuation: 4e7 };
  for (const s of [survivalScore(liquid), survivalScore(dead), riskScore(liquid), riskScore(dead)]) {
    assert.ok(s >= 0 && s <= 100, `score ${s} out of range`);
  }
  assert.ok(survivalScore(liquid) > survivalScore(dead) + 30);
  assert.ok(riskScore(dead) > riskScore(liquid) + 25);
});

test('bundled snapshot yields a real long-tail universe with insights', () => {
  const tokens = snapshot.markets.filter(isLongTail).map(enrich);
  assert.ok(tokens.length > 250, `expected >250 long-tail tokens, got ${tokens.length}`);
  const insights = buildInsights(tokens);
  assert.equal(insights.length, 3);
  assert.match(insights[0].title, /of the tail is green/);
});

test('universe excludes tokenized stocks, bridged assets, staked SOL and euro stables', () => {
  const base = { market_cap: 5e7, market_cap_rank: 300, total_volume: 2e6 };
  assert.equal(isLongTail({ ...base, symbol: 'aaplx', name: 'Apple xStock', id: 'apple-xstock' }), false);
  assert.equal(isLongTail({ ...base, symbol: 'fxion', name: 'iShares China Large-Cap ETF (Ondo Tokenized)', id: 'ishares-china-large-cap-etf-ondo-tokenized' }), false);
  assert.equal(isLongTail({ ...base, symbol: 'mu', name: 'Micron Technology (Backpack Securities)', id: 'micron-technology-backpack-securities' }), false);
  assert.equal(isLongTail({ ...base, symbol: 'hype', name: 'Wormhole Bridged HYPE', id: 'wormhole-bridged-hype' }), false);
  assert.equal(isLongTail({ ...base, symbol: 'psol', name: 'Phantom Staked SOL', id: 'phantom-staked-sol' }), false);
  assert.equal(isLongTail({ ...base, symbol: 'eurcv', name: 'EUR CoinVertible', id: 'societe-generale-forge-eurcv' }), false);
  assert.equal(isLongTail({ ...base, symbol: 'cash', name: 'CASH', id: 'cash-4' }), false);
  assert.equal(isLongTail({ ...base, symbol: 'xaut0', name: 'Tether Gold Tokens', id: 'tether-gold-tokens' }), false);
  assert.equal(isLongTail({ ...base, symbol: 'dgld', name: 'Digital Gold', id: 'gold-token-sa-dgld-tokenized-gold' }), false);
  assert.equal(isLongTail({ ...base, symbol: 'sbc', name: 'Stable Coin', id: 'stable-coin-2' }), false);
  assert.equal(isLongTail({ ...base, symbol: 'audd', name: 'Australian Digital Dollar', id: 'novatti-australian-digital-dollar' }), false);
  const tokens = snapshot.markets.filter(isLongTail);
  assert.equal(tokens.some(t => /(xstock|ondo|bridged|staked sol|tokenized)/i.test(t.name)), false);
});
