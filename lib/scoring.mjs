// Long Tail Radar scoring. pure functions, shared by server, client and tests.
// Definitions are documented in the How it works screen and README. No black box.

// Universe exclusions. The tail is native Solana ecosystem tokens only.
// Stablecoins, wrapped or bridged assets, liquid staking receipts and
// tokenized stocks, ETFs and commodities are ballast, not the tail.
const EXCLUDE_SYMBOLS = new Set([
  'usdt','usdc','wbtc','cbbtc','wsol','jitosol','bnsol','msol','susde','usde','dai','pyusd',
  'usds','eurc','weth','stsol','jupsol','hsol','dsol','bsol','vysol','ezsol','fragsol','bonksol',
  'syrupusdc','pstusdc','susdai','fbtc','usdtb','solvbtc','apxusd','onyc','prime','jlp',
  'eurcv','europ','usx','cash','xaut','xaut0','paxg','usdg','usd1','fdusd','tusd','usdd','gho',
]);
const EXCLUDE_NAME = /(stable\s*coin|digital dollar|digital gold|wrapped|bridged|liquid staking|staked sol|restaked sol|xstock|tokenized|backpack securities|prestocks|ondo|ishares|spdr|invesco|proshares|tether gold|matrixdock gold|vnx gold|coinvertible|eur\u00d8p|\betf\b)/i;
const EXCLUDE_ID = /(xstock|tokenized|backpack-securities|prestocks|bridged|staked-sol|restaked-sol)/i;

/** Long tail means a Solana ecosystem token outside the global top 100,
 *  under $2B market cap, with real 24h volume. Stablecoins, wrapped or
 *  bridged assets, liquid staking receipts and tokenized stocks, ETFs
 *  and commodities are excluded. */
export function isLongTail(c) {
  if (!c || !c.market_cap || c.market_cap >= 2e9) return false;
  if ((c.market_cap_rank ?? 9999) <= 100) return false;
  if (!c.total_volume || c.total_volume <= 0) return false;
  const sym = (c.symbol || '').toLowerCase();
  if (EXCLUDE_SYMBOLS.has(sym)) return false;
  if (/usd/.test(sym) || sym.endsWith('btc')) return false;
  if (EXCLUDE_NAME.test(c.name || '')) return false;
  if (EXCLUDE_ID.test(c.id || '')) return false;
  return true;
}

const clamp = (v, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, v));
const logScale = (v, lo, hi) => clamp(((Math.log10(Math.max(v, 1)) - lo) / (hi - lo)) * 100);

/** Survival score 0 to 100: can this token keep trading tomorrow?
 *  Liquidity depth (turnover + absolute volume) dominates; size and
 *  distance-from-ATH stability support it. */
export function survivalScore(c) {
  const turnover = c.market_cap ? c.total_volume / c.market_cap : 0;
  const turnoverScore = clamp(turnover * 220);              // 45% daily turnover about  full marks
  const volumeScore = logScale(c.total_volume || 0, 3, 8);  // $1k → 0, $100M → 100
  const sizeScore = logScale(c.market_cap || 0, 5, 9.3);    // $100k → 0, ~$2B → 100
  const ath = c.ath_change_percentage ?? -90;
  const stabilityScore = clamp(100 + ath * 0.9);            // at ATH → 100, -100% → 10
  const score = 0.34 * turnoverScore + 0.28 * volumeScore + 0.22 * sizeScore + 0.16 * stabilityScore;
  return Math.round(clamp(score));
}

/** Risk score 0 to 100 (higher = riskier): thin liquidity, violent moves,
 *  dilution overhang (FDV vs market cap) and deep drawdown. */
export function riskScore(c) {
  const turnover = c.market_cap ? c.total_volume / c.market_cap : 0;
  const thinness = clamp(100 - turnover * 260);
  const vol24 = Math.abs(c.price_change_percentage_24h ?? 0);
  const vol7 = Math.abs(c.price_change_percentage_7d_in_currency ?? 0);
  const violence = clamp(vol24 * 2.2 + vol7 * 0.55);
  const fdvRatio = c.fully_diluted_valuation && c.market_cap ? c.fully_diluted_valuation / c.market_cap : 1;
  const dilution = clamp((fdvRatio - 1) * 26);
  const drawdown = clamp(-(c.ath_change_percentage ?? -90) * 0.85);
  const score = 0.34 * thinness + 0.28 * violence + 0.18 * dilution + 0.20 * drawdown;
  return Math.round(clamp(score));
}

export function tierOf(survival) {
  if (survival >= 65) return { key: 'shelf', label: 'Continental shelf', blurb: 'Big and active enough to trade with ease' };
  if (survival >= 48) return { key: 'slope', label: 'The slope', blurb: 'Easy to trade, but watch for falls' };
  if (survival >= 32) return { key: 'deep', label: 'Deep water', blurb: 'Hard to sell. Prices swing a lot' };
  return { key: 'abyss', label: 'The abyss', blurb: 'It may not keep trading. Be very careful' };
}

export function enrich(c) {
  const survival = survivalScore(c);
  const risk = riskScore(c);
  return {
    ...c,
    turnover: c.market_cap ? c.total_volume / c.market_cap : 0,
    survival, risk, tier: tierOf(survival),
    change24h: c.price_change_percentage_24h ?? null,
    change7d: c.price_change_percentage_7d_in_currency ?? null,
    change30d: c.price_change_percentage_30d_in_currency ?? null,
  };
}

/** Automatic headline insights. every number is computed from the data shown. */
export function buildInsights(tokens) {
  const n = tokens.length;
  if (!n) return [];
  const totalVol = tokens.reduce((s, t) => s + (t.total_volume || 0), 0);
  const totalMcap = tokens.reduce((s, t) => s + (t.market_cap || 0), 0);
  const up = tokens.filter((t) => (t.change24h ?? 0) > 0).length;
  const abyss = tokens.filter((t) => t.tier.key === 'abyss').length;
  const shelf = tokens.filter((t) => t.tier.key === 'shelf').length;
  const byVol = [...tokens].sort((a, b) => b.total_volume - a.total_volume);
  const top10VolShare = byVol.slice(0, 10).reduce((s, t) => s + t.total_volume, 0) / (totalVol || 1);
  const medianTurnover = [...tokens].sort((a, b) => a.turnover - b.turnover)[Math.floor(n / 2)]?.turnover ?? 0;
  const fmtPct = (v) => `${Math.round(v * 100)}%`;
  return [
    {
      kicker: 'The headline',
      title: `${fmtPct(up / n)} of the tail is green today. But ${fmtPct(top10VolShare)} of all volume sits in just 10 tokens.`,
      why: 'Breadth looks healthy while liquidity stays concentrated. In the long tail, the average token and the tradable token are two different animals.',
    },
    {
      kicker: 'Survival map',
      title: `${shelf} tokens sit on the continental shelf. ${abyss} are in the abyss.`,
      why: 'Shelf tokens can absorb real orders. Abyss tokens can gap on a single wallet. Position size should follow the tier, not the ticker.',
    },
    {
      kicker: 'Liquidity reality',
      title: `Median daily turnover is ${fmtPct(medianTurnover)} of market cap across ${n} long tail tokens ($${(totalMcap / 1e9).toFixed(1)}B combined)`,
      why: 'Turnover is the heartbeat of the tail. Below about 2% a day, exits get expensive fast. That is where survival scores fall off the slope.',
    },
  ];
}

export function winnersLosers(tokens, count = 6) {
  const withChange = tokens.filter((t) => t.change24h != null && t.total_volume > 50000);
  const sorted = [...withChange].sort((a, b) => b.change24h - a.change24h);
  return { winners: sorted.slice(0, count), losers: sorted.slice(-count).reverse() };
}

/** Narrative rotation from CoinGecko categories. Solana relevant
 *  narratives only, strongest first by 24h market cap change. The
 *  category feed is ordered by change, so this panel shows where
 *  money is arriving. It does not claim to show money leaving. */
export function rotationRows(categories) {
  const wanted = /(solana|meme|defi|depin|ai |artificial|gaming|nft|rwa|real world|dex|perpetual|prediction|socialfi|launchpad)/i;
  const otherChain = /(robinhood|ethereum|bnb|arbitrum|polygon|avalanche|base chain|trading card|liquid staking)/i;
  return (categories || [])
    // Sane, established narratives only. Tiny or new categories can print
    // triple digit 24h changes that are classification artefacts.
    .filter((c) => wanted.test(c.name) && !otherChain.test(c.name) && c.market_cap > 5e7 && Math.abs(c.market_cap_change_24h ?? 999) <= 30)
    .sort((a, b) => (b.market_cap_change_24h ?? -999) - (a.market_cap_change_24h ?? -999))
    .slice(0, 8);
}
