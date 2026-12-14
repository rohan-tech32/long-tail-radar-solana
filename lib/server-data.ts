import snapshot from '@/data/snapshot.json';
import mints from '@/data/mints.json';
// @ts-ignore - plain JS module shared with tests
import { coingeckoConfig } from '@/lib/coingecko-config.mjs';

// Server-side CoinGecko access. The API key (if rohan sets one) lives only in
// server environment variables and is never sent to the browser.
// Modes, always labelled honestly in the UI:
//   live: fresh CoinGecko response (only when COINGECKO_API_KEY is set)
//   snapshot: bundled demo snapshot captured 2026-12-14, used when the live
//              call fails or is rate-limited. Never presented as live.

export type MarketPayload = {
  mode: 'live' | 'snapshot';
  keyed: boolean;
  fetchedAt: string;
  snapshotCapturedAt: string;
  note: string;
  markets: any[];
  categories: any[];
  categoriesLive: boolean;
};

const KEY = process.env.COINGECKO_API_KEY || '';
// demo -> api.coingecko.com + x-cg-demo-api-key;
// analyst/pro -> pro-api.coingecko.com + x-cg-pro-api-key.
// COINGECKO_API_BASE overrides the host for local mock testing only.
const CG = coingeckoConfig(process.env.COINGECKO_PLAN, KEY, process.env.COINGECKO_API_BASE);

let cache: { at: number; payload: MarketPayload } | null = null;
const CACHE_MS = 5 * 60 * 1000;

async function cg(path: string) {
  const res = await fetch(CG.base + path, { headers: CG.headers, signal: AbortSignal.timeout(15000), cache: 'no-store' });
  if (!res.ok) throw new Error(`CoinGecko HTTP ${res.status}`);
  return res.json();
}

function trim(m: any) {
  return {
    id: m.id, symbol: m.symbol, name: m.name, image: m.image,
    current_price: m.current_price, market_cap: m.market_cap, market_cap_rank: m.market_cap_rank,
    fully_diluted_valuation: m.fully_diluted_valuation, total_volume: m.total_volume,
    price_change_percentage_24h: m.price_change_percentage_24h,
    price_change_percentage_7d_in_currency: m.price_change_percentage_7d_in_currency,
    price_change_percentage_30d_in_currency: m.price_change_percentage_30d_in_currency,
    ath_change_percentage: m.ath_change_percentage,
    circulating_supply: m.circulating_supply, total_supply: m.total_supply,
    last_updated: m.last_updated,
    sparkline: (m.sparkline_in_7d?.price || []).filter((_: number, i: number) => i % 3 === 0),
  };
}

export async function getMarket(): Promise<MarketPayload> {
  if (cache && Date.now() - cache.at < CACHE_MS) return cache.payload;
  try {
    if (process.env.LONG_TAIL_FORCE_SNAPSHOT === '1') throw new Error('snapshot mode forced by LONG_TAIL_FORCE_SNAPSHOT');
    // Without a key the app runs in honestly-labelled snapshot mode; the
    // moment COINGECKO_API_KEY exists in the server env (with
    // COINGECKO_PLAN=analyst for the hackathon Analyst key) it switches to
    // live CoinGecko automatically.
    if (!KEY) throw new Error('no CoinGecko API key configured');
    const markets: any[] = [];
    for (const page of [1, 2]) {
      const rows = await cg(`/coins/markets?vs_currency=usd&category=solana-ecosystem&order=market_cap_desc&per_page=250&page=${page}&sparkline=true&price_change_percentage=24h,7d,30d`);
      markets.push(...rows.map(trim));
    }
    let categories: any[] = [];
    let categoriesLive = true;
    try {
      const cats = await cg('/coins/categories?order=market_cap_desc');
      categories = cats.slice(0, 400).map((c: any) => ({
        id: c.id, name: c.name, market_cap: c.market_cap,
        market_cap_change_24h: c.market_cap_change_24h, volume_24h: c.volume_24h, top_3_coins: c.top_3_coins,
      }));
    } catch { categories = (snapshot as any).categories; categoriesLive = false; }
    const payload: MarketPayload = {
      mode: 'live', keyed: Boolean(KEY), fetchedAt: new Date().toISOString(),
      snapshotCapturedAt: (snapshot as any).capturedAt,
      note: 'Live CoinGecko data. The API key is configured on the server and never reaches the browser.',
      markets: markets.map((m: any) => ({ ...m, mint: mintByCoinId[m.id] })), categories, categoriesLive,
    };
    cache = { at: Date.now(), payload };
    return payload;
  } catch (e: any) {
    return {
      mode: 'snapshot', keyed: Boolean(KEY), fetchedAt: new Date().toISOString(),
      snapshotCapturedAt: (snapshot as any).capturedAt,
      note: 'Demo snapshot. Real public CoinGecko data captured 14 Dec 2026 at 21:41 WIB (UTC+7). This is not live data. Set COINGECKO_API_KEY in the server environment to switch to live automatically.',
      markets: (snapshot as any).markets.map((m: any) => ({ ...m, mint: mintByCoinId[m.id] })), categories: (snapshot as any).categories, categoriesLive: false,
    };
  }
}

export const mintByCoinId: Record<string, string> = mints as Record<string, string>;
export const coinIdByMint: Record<string, string> = Object.fromEntries(
  Object.entries(mintByCoinId).map(([id, mint]) => [mint, id]),
);
