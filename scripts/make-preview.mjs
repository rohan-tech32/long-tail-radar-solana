// Builds the single file preview: ~/workspace/long-tail-radar-preview.html
// Embeds the demo snapshot, the mint map, real token logos as data URIs,
// the shared design system (app/globals.css, verbatim) and the vanilla
// mirror app (scripts/preview-app.js). Wallet check in the preview reads
// Solana mainnet RPC directly from the browser. No server, no key.
import { readFileSync, writeFileSync, existsSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = process.argv[2] || join(root, '..', 'long-tail-radar-preview.html');

const snapshot = JSON.parse(readFileSync(join(root, 'data/snapshot.json'), 'utf8'));
const mints = JSON.parse(readFileSync(join(root, 'data/mints.json'), 'utf8'));
const manifest = JSON.parse(readFileSync(join(root, 'lib/logo-manifest.json'), 'utf8'));
const css = readFileSync(join(root, 'app/globals.css'), 'utf8');
const appJs = readFileSync(join(root, 'scripts/preview-app.js'), 'utf8');

const trim = (m) => ({
  id: m.id, symbol: m.symbol, name: m.name, image: m.image,
  current_price: m.current_price, market_cap: m.market_cap,
  market_cap_rank: m.market_cap_rank,
  fully_diluted_valuation: m.fully_diluted_valuation,
  total_volume: m.total_volume,
  price_change_percentage_24h: m.price_change_percentage_24h,
  price_change_percentage_7d_in_currency: m.price_change_percentage_7d_in_currency,
  price_change_percentage_30d_in_currency: m.price_change_percentage_30d_in_currency,
  ath_change_percentage: m.ath_change_percentage,
  circulating_supply: m.circulating_supply, total_supply: m.total_supply,
  mint: mints[m.id],
  sparkline: (m.sparkline || []).filter((_, i) => i % 3 === 0),
});
const data = {
  mode: 'snapshot', capturedAt: snapshot.capturedAt,
  markets: snapshot.markets.map(trim),
  categories: snapshot.categories, mints,
};
const logos = {};
for (const id of manifest) {
  const p = join(root, 'public/logos', id + '.webp');
  if (existsSync(p)) logos[id] = 'data:image/webp;base64,' + readFileSync(p).toString('base64');
}
const favicon = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Crect x='2' y='2' width='96' height='96' rx='22' fill='%230b2e2a'/%3E%3Ccircle cx='50' cy='50' r='34' fill='none' stroke='%2337e0a0' stroke-width='5'/%3E%3Ccircle cx='50' cy='50' r='18' fill='none' stroke='%2337e0a0' stroke-width='4' opacity='.7'/%3E%3Cpath d='M50 50 L78 26' stroke='%2337e0a0' stroke-width='6' stroke-linecap='round'/%3E%3Ccircle cx='68' cy='64' r='7' fill='%23f2540a'/%3E%3Ccircle cx='50' cy='50' r='5' fill='%23ffffff'/%3E%3C/svg%3E";

const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Long Tail Radar. Which Solana long tail tokens survive?</title>
<meta name="description" content="Survival and risk scores for Solana long tail tokens outside the top 100, on one radar screen. Narrative rotation, winners and losers, and a read only wallet exposure check. Powered by the CoinGecko API and Solana RPC. Demo snapshot, honestly labelled.">
<link rel="icon" href="${favicon}">
<style>
${css}
</style></head>
<body><div class="wrap" id="app"></div>
<script>window.__DATA__ = ${JSON.stringify(data)};</script>
<script>window.__LOGOS__ = ${JSON.stringify(logos)};</script>
<script>
${appJs}
</script>
</body></html>
`;
writeFileSync(out, html);
console.log('preview written:', out, Math.round(html.length / 1024) + 'KB,',
  Object.keys(logos).length, 'logos embedded,', data.markets.length, 'markets');
