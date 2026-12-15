'use strict';
/* Long Tail Radar single file preview. Radar console (v6).
   Vanilla mirror of app/page.tsx. Snapshot data and real token logos
   are embedded by scripts/make-preview.mjs. Wallet check reads Solana
   mainnet RPC directly from the browser, read only. Snapshot mode is
   always labelled with its capture time. */
const DATA = window.__DATA__;
const LOGOS = window.__LOGOS__ || {};
const logoSrc = (t) => (t && LOGOS[t.id]) || '';
const RM = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => [...(r || document).querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------- scoring (mirror of lib/scoring.mjs) ---------- */
const EXCLUDE_SYMBOLS = new Set(['usdt','usdc','wbtc','cbbtc','wsol','jitosol','bnsol','msol','susde','usde','dai','pyusd','usds','eurc','weth','stsol','jupsol','hsol','dsol','bsol','vysol','ezsol','fragsol','bonksol','syrupusdc','pstusdc','susdai','fbtc','usdtb','solvbtc','apxusd','onyc','prime','jlp','eurcv','europ','usx','cash','xaut','xaut0','paxg','usdg','usd1','fdusd','tusd','usdd','gho']);
const EXCLUDE_NAME = /(stablecoin|wrapped|bridged|liquid staking|staked sol|restaked sol|xstock|tokenized|backpack securities|prestocks|ondo|ishares|spdr|invesco|proshares|tether gold|matrixdock gold|vnx gold|coinvertible|eur\u00d8p|\betf\b)/i;
const EXCLUDE_ID = /(xstock|ondo-tokenized|backpack-securities|prestocks|bridged|staked-sol|restaked-sol)/i;
function isLongTail(c) {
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
function survivalScore(c) {
  const turnover = c.market_cap ? c.total_volume / c.market_cap : 0;
  const turnoverScore = clamp(turnover * 220);
  const volumeScore = logScale(c.total_volume || 0, 3, 8);
  const sizeScore = logScale(c.market_cap || 0, 5, 9.3);
  const ath = c.ath_change_percentage ?? -90;
  const stabilityScore = clamp(100 + ath * 0.9);
  return Math.round(clamp(0.34 * turnoverScore + 0.28 * volumeScore + 0.22 * sizeScore + 0.16 * stabilityScore));
}
function riskScore(c) {
  const turnover = c.market_cap ? c.total_volume / c.market_cap : 0;
  const thinness = clamp(100 - turnover * 260);
  const violence = clamp(Math.abs(c.price_change_percentage_24h ?? 0) * 2.2 +
    Math.abs(c.price_change_percentage_7d_in_currency ?? 0) * 0.55);
  const fdvRatio = c.fully_diluted_valuation && c.market_cap ? c.fully_diluted_valuation / c.market_cap : 1;
  const dilution = clamp((fdvRatio - 1) * 26);
  const drawdown = clamp(-(c.ath_change_percentage ?? -90) * 0.85);
  return Math.round(clamp(0.34 * thinness + 0.28 * violence + 0.18 * dilution + 0.20 * drawdown));
}
function tierOf(survival) {
  if (survival >= 65) return { key: 'shelf', label: 'Continental shelf', blurb: 'Big and active enough to trade with ease' };
  if (survival >= 48) return { key: 'slope', label: 'The slope', blurb: 'Easy to trade, but watch for falls' };
  if (survival >= 32) return { key: 'deep', label: 'Deep water', blurb: 'Hard to sell. Prices swing a lot' };
  return { key: 'abyss', label: 'The abyss', blurb: 'It may not keep trading. Be very careful' };
}
function enrich(c) {
  const survival = survivalScore(c);
  return { ...c, turnover: c.market_cap ? c.total_volume / c.market_cap : 0,
    survival, risk: riskScore(c), tier: tierOf(survival),
    change24h: c.price_change_percentage_24h ?? null,
    change7d: c.price_change_percentage_7d_in_currency ?? null,
    change30d: c.price_change_percentage_30d_in_currency ?? null };
}
function rotationRows(categories) {
  const wanted = /(solana|meme|defi|depin|ai |artificial|gaming|nft|rwa|real world|dex|perpetual|prediction|socialfi|launchpad)/i;
  const otherChain = /(robinhood|ethereum|bnb|arbitrum|polygon|avalanche|base chain|trading card|liquid staking)/i;
  return (categories || [])
    .filter((c) => wanted.test(c.name) && !otherChain.test(c.name) && c.market_cap > 5e7 && Math.abs(c.market_cap_change_24h ?? 999) <= 30)
    .sort((a, b) => (b.market_cap_change_24h ?? -999) - (a.market_cap_change_24h ?? -999))
    .slice(0, 8);
}

/* ---------- formatting ---------- */
const fmtUsd = (v) => { if (v == null || !isFinite(v)) return 'Not listed'; const a = Math.abs(v);
  if (a >= 1e9) return '$' + (v / 1e9).toFixed(2) + 'B'; if (a >= 1e6) return '$' + (v / 1e6).toFixed(1) + 'M';
  if (a >= 1e3) return '$' + (v / 1e3).toFixed(1) + 'K'; return '$' + v.toFixed(2); };
const fmtPrice = (v) => { if (v == null || !isFinite(v)) return 'Not listed';
  if (v >= 10000) return fmtUsd(v);
  if (v >= 100) return '$' + v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (v >= 1) return '$' + v.toFixed(2); if (v >= 0.01) return '$' + v.toFixed(4); return '$' + v.toPrecision(3); };
const fmtPct = (v, d = 1) => { if (v == null || !isFinite(v)) return 'Not listed';
  const r = Number(v.toFixed(d)); if (r === 0) return (0).toFixed(d) + '%';
  return (r > 0 ? '+' : '') + r.toFixed(d) + '%'; };
const pctCls = (v) => v == null ? 'flat' : Number(v.toFixed(1)) > 0 ? 'up' : Number(v.toFixed(1)) < 0 ? 'dn' : 'flat';
const plural = (n, one, many) => n === 1 ? one : many;
const TIER_COLORS = { shelf: '#0a8a55', slope: '#1293b8', deep: '#e8a100', abyss: '#e5482e' };
const TIER_ORDER = ['shelf', 'slope', 'deep', 'abyss'];
const TIER_PLAIN = { shelf: 'Safest group. Lots of trading, easy to sell.', slope: 'Still easy to trade. Watch for falls.',
  deep: 'Little trading. Prices swing a lot.', abyss: 'Least trading. Hard to sell.' };
const EXAMPLE_ADDR = 'HN7cABqLq46Es1jh92dQQisAq662SmxELLLsHHe4YWrH';
const BASE58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

/* ---------- icons: hand drawn set, every icon animated in CSS ---------- */
const P = {
  deep: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.5"/><path d="M12 12 18.5 5.5" stroke="#37e0a0"/><circle cx="16" cy="15" r="1.5" fill="currentColor" stroke="none"/>',
  explorer: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21"/><circle cx="10.5" cy="10.5" r="1.6" fill="currentColor" stroke="none"/>',
  wallet: '<rect x="3" y="6" width="18" height="13" rx="3"/><path d="M3 10h18"/><circle cx="17" cy="15" r="1.6" fill="currentColor" stroke="none"/>',
  method: '<path d="M10 3h4M11 3v6L5.5 18a2.4 2.4 0 0 0 2.1 3h8.8a2.4 2.4 0 0 0 2.1-3L13 9V3"/><path d="M8 15h8" stroke="#f2540a"/><circle cx="11" cy="18" r="1.2" fill="currentColor" stroke="none"/>',
  shelf: '<path d="M3 17h18M5 17v-4h6l3 4M14 9h7M17.5 5v4"/>',
  slope: '<path d="M3 6h7l11 12H3z"/><path d="M14 12l2.5 2.5"/>',
  deepwater: '<path d="M2 9c2.5-2.4 5-2.4 7.5 0s5 2.4 7.5 0 3.5-1.8 5-.6M2 15c2.5-2.4 5-2.4 7.5 0s5 2.4 7.5 0 3.5-1.8 5-.6"/>',
  abyss: '<path d="M12 3v12M6 10l6 6 6-6M5 21h14"/>',
  coins: '<ellipse cx="9" cy="6" rx="6" ry="3"/><path d="M3 6v6c0 1.7 2.7 3 6 3s6-1.3 6-3V6M3 12v6c0 1.7 2.7 3 6 3s6-1.3 6-3v-6"/><path d="M17.5 9.5 21 13M21 9.5l-3.5 3.5"/>',
  pulse: '<path d="M2 12h5l2.5-7 4 14 2.5-7h6"/>',
  flag: '<path d="M5 21V4M5 4h12l-2.5 4L17 12H5"/>',
  anchor: '<circle cx="12" cy="5" r="2.4"/><path d="M12 7.5V21M5 13H2a10 10 0 0 0 20 0h-3M5 13l-1.5-3M5 13l3-1.5M19 13l1.5-3M19 13l-3-1.5"/>',
  turnover: '<path d="M20 12a8 8 0 1 1-2.3-5.6M20 3v5h-5"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21"/>',
  close: '<path d="M5 5l14 14M19 5 5 19"/>',
  arrow: '<path d="M3 12h16M13 5l7 7-7 7"/>',
  check: '<path d="M4 12.5 9.5 18 20 6"/>',
  alert: '<path d="M12 3 22 20H2z"/><path d="M12 10v5"/><circle cx="12" cy="17.6" r="1.2" fill="currentColor" stroke="none"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
  game: '<rect x="2.5" y="7" width="19" height="11" rx="5"/><path d="M8 11v4M6 13h4"/><circle cx="15.5" cy="11.5" r="1.2" fill="currentColor" stroke="none"/><circle cx="18" cy="14.5" r="1.2" fill="currentColor" stroke="none"/>',
  ai: '<rect x="7" y="7" width="10" height="10" rx="2"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5M5 5l3 3M19 5l-3 3M5 19l3-3M19 19l-3-3"/>',
  meme: '<circle cx="12" cy="12" r="9"/><circle cx="8.5" cy="10" r="1.3" fill="currentColor" stroke="none"/><circle cx="15.5" cy="10" r="1.3" fill="currentColor" stroke="none"/><path d="M7.5 15.5c1.4 1.8 3 2.6 4.5 2.6s3.1-.8 4.5-2.6"/>',
  depin: '<circle cx="12" cy="5" r="2.6"/><circle cx="5" cy="19" r="2.6"/><circle cx="19" cy="19" r="2.6"/><path d="M11 7.2 6.2 16.6M13 7.2l4.8 9.4M7.6 19h8.8"/>',
  solana: '<path d="M6 5h13l-3 4H3zM6 10.5h13l-3 4H3zM6 16h13l-3 4H3z"/>',
  chart: '<path d="M3 3v18h18"/><path d="M7 15l4-5 3.5 3L19 7"/>',
  shield: '<path d="M12 3l8 3v6c0 5-3.4 7.7-8 9-4.6-1.3-8-4-8-9V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>',
  scale: '<path d="M12 3v18M6 21h12M12 6H5m7 0h7M5 6l-2.5 6a3.6 3.6 0 0 0 5 0zM19 6l-2.5 6a3.6 3.6 0 0 0 5 0z"/>',
  eye: '<path d="M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="3.2"/>',
  layers: '<path d="M12 3 22 8.5 12 14 2 8.5z"/><path d="M2 13.5 12 19l10-5.5"/>',
  refresh: '<path d="M20 12a8 8 0 1 1-2.3-5.6M20 3v5h-5"/>',
  sort: '<path d="M7 4v13M3.5 13.5 7 17l3.5-3.5M17 20V7M13.5 10.5 17 7l3.5 3.5"/>',
};
const ic = (name, size = 22) =>
  `<span class="ic" data-icon="${name}" style="width:${size}px;height:${size}px" aria-hidden="true">` +
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">${P[name] || P.chart}</svg></span>`;
const tierIcon = { shelf: 'shelf', slope: 'slope', deep: 'deepwater', abyss: 'abyss' };
function catIcon(name) {
  const n = name.toLowerCase();
  if (n.includes('gaming')) return 'game';
  if (n.includes('ai') || n.includes('artificial')) return 'ai';
  if (n.includes('meme')) return 'meme';
  if (n.includes('depin')) return 'depin';
  if (n.includes('solana')) return 'solana';
  if (n.includes('prediction')) return 'eye';
  if (n.includes('dex') || n.includes('exchange')) return 'scale';
  if (n.includes('rwa') || n.includes('real world')) return 'layers';
  return 'chart';
}
const tile = (t) => `<span class="tile" aria-hidden="true"><span class="tletters">${esc((t.symbol || '?').slice(0, 2).toUpperCase())}</span>` +
  (logoSrc(t) ? `<img src="${logoSrc(t)}" alt="" loading="eager" onerror="this.remove()">` : '') + '</span>';
const tierBadge = (t) => `<span class="tierbadge ${t.tier.key}">${ic(tierIcon[t.tier.key], 14)}${esc(t.tier.label)}</span>`;

/* ---------- data ---------- */
const tokens = DATA.markets.filter(isLongTail).map(enrich);
const byId = new Map(tokens.map((t) => [t.id, t]));
const marketById = new Map(DATA.markets.map((m) => [m.id, m]));
const totalMcap = tokens.reduce((s, t) => s + t.market_cap, 0);
const totalVol = tokens.reduce((s, t) => s + t.total_volume, 0);
const byVol = [...tokens].sort((a, b) => b.total_volume - a.total_volume);
const top10 = byVol.slice(0, 10);
const tierCounts = { shelf: 0, slope: 0, deep: 0, abyss: 0 };
tokens.forEach((t) => tierCounts[t.tier.key]++);
const top10Share = top10.reduce((s, t) => s + t.total_volume, 0) / totalVol;
const greenShare = tokens.filter((t) => (t.change24h ?? 0) > 0).length / tokens.length;
const medianTurnover = [...tokens].sort((a, b) => a.turnover - b.turnover)[Math.floor(tokens.length / 2)].turnover;
const rotation = rotationRows(DATA.categories || []);
const moversEligible = tokens.filter((t) => t.change24h != null && t.total_volume > 50000)
  .sort((a, b) => b.change24h - a.change24h);
const winners = moversEligible.slice(0, 5);
const losers = moversEligible.slice(-5).reverse();
const tierLabel = (k) => (tokens.find((t) => t.tier.key === k) || {}).tier?.label || k;

const state = {
  view: 'overview', movers: 'winners', picked: top10[0], radarMsg: '',
  query: '', tierFilter: 'all', sortKey: 'survival', sortDir: 1, shown: 60,
  walletAddr: '', walletBusy: false, walletStep: 1,
  walletResult: null, walletError: '', walletErrorTitle: '',
};

/* ---------- radar scope ---------- */
const byRisk = [...tokens].sort((a, b) => a.risk - b.risk || b.total_volume - a.total_volume);
const rankOf = new Map(byRisk.map((t, i) => [t.id, i]));
function radarPos(t) {
  const r = (1 - (Math.max(8, Math.min(100, t.survival)) - 8) / 92) * 0.46;
  const rank = rankOf.get(t.id) || 0;
  const a = (rank / tokens.length) * Math.PI * 2 - Math.PI / 2;
  return { x: 50 + Math.cos(a) * r * 100, y: 50 + Math.sin(a) * r * 100, angle: rank / tokens.length * Math.PI * 2 };
}
const blipSize = (t) => Math.max(5, Math.min(26, 4 + Math.log10(Math.max(t.total_volume, 1) / 1e5) * 5.2));
function drawScope(cv) {
  const x = cv.getContext('2d'); if (!x) return;
  const S = cv.width, C = S / 2, R = C - 16;
  x.clearRect(0, 0, S, S);
  const g = x.createRadialGradient(C, C, 40, C, C, C);
  g.addColorStop(0, '#11473f'); g.addColorStop(0.7, '#0b2e2a'); g.addColorStop(1, '#07211e');
  x.fillStyle = g; x.beginPath(); x.arc(C, C, C - 4, 0, 7); x.fill();
  [[65, '#0a8a55'], [48, '#1293b8'], [32, '#e8a100'], [8, '#e5482e']].forEach(([s, col]) => {
    const r = (1 - (s - 8) / 92) * 0.92 * R + 0.04 * R;
    x.beginPath(); x.arc(C, C, r, 0, 7);
    x.strokeStyle = col; x.globalAlpha = 0.8; x.lineWidth = 3; x.stroke(); x.globalAlpha = 1;
  });
  x.strokeStyle = 'rgba(159,216,196,.16)'; x.lineWidth = 2;
  [0.25, 0.5, 0.75].forEach((f) => { x.beginPath(); x.arc(C, C, R * f, 0, 7); x.stroke(); });
  x.strokeStyle = 'rgba(159,216,196,.28)';
  for (let d = 0; d < 360; d += 30) {
    const a = d * Math.PI / 180;
    x.beginPath();
    x.moveTo(C + Math.cos(a) * 34, C + Math.sin(a) * 34);
    x.lineTo(C + Math.cos(a) * R, C + Math.sin(a) * R);
    x.stroke();
  }
  x.strokeStyle = 'rgba(234,255,245,.55)'; x.lineWidth = 2.5;
  for (let d = 0; d < 360; d += 10) {
    const a = d * Math.PI / 180, len = d % 90 === 0 ? 22 : d % 30 === 0 ? 15 : 9;
    x.beginPath();
    x.moveTo(C + Math.cos(a) * (R - len), C + Math.sin(a) * (R - len));
    x.lineTo(C + Math.cos(a) * R, C + Math.sin(a) * R);
    x.stroke();
  }
  x.fillStyle = '#9fd8c4'; x.font = '700 30px Inter,system-ui,sans-serif';
  x.textAlign = 'center'; x.textBaseline = 'middle';
  [[0, '0'], [90, '90'], [180, '180'], [270, '270']].forEach(([d, s]) => {
    const a = (d - 90) * Math.PI / 180;
    x.fillText(s, C + Math.cos(a) * (R - 44), C + Math.sin(a) * (R - 44));
  });
  x.fillStyle = '#ffffff'; x.beginPath(); x.arc(C, C, 9, 0, 7); x.fill();
}
let sweepRaf = 0;
function initRadar() {
  const scope = $('#scope'); if (!scope) return;
  drawScope($('#cv'));
  const blipsEl = $('#blips');
  const placed = tokens.map((t) => ({ t, ...radarPos(t) }));
  const namedIds = new Set(top10.slice(0, 10).map((t) => t.id));
  const els = new Map();
  for (const p of placed) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'blip' + (namedIds.has(p.t.id) ? ' named' : '') + (state.picked && state.picked.id === p.t.id ? ' sel' : '');
    const size = blipSize(p.t);
    b.style.cssText = `left:${p.x}%;top:${p.y}%;width:${size}px;height:${size}px;background:${TIER_COLORS[p.t.tier.key]}`;
    b.setAttribute('aria-label', `Inspect ${p.t.name}. ${p.t.tier.label}. Survival ${p.t.survival}. Risk ${p.t.risk}.`);
    b.dataset.tip = `<img src="${logoSrc(p.t)}" alt=""><b>${esc(p.t.name)}</b> (${esc(p.t.symbol.toUpperCase())})<br>${esc(p.t.tier.label)}. Survival ${p.t.survival}. Risk ${p.t.risk}.<br>Click to inspect.`;
    b.addEventListener('click', () => { pickOnRadar(p.t, false); openToken(p.t.id); });
    blipsEl.appendChild(b);
    els.set(p.t.id, b);
  }
  const placeLabels = () => {
    $$('.lab', blipsEl).forEach((e) => e.remove());
    $$('.leaderSvg', blipsEl).forEach((e) => e.remove());
    const W = scope.clientWidth; if (!W) return;
    const count = W < 460 ? 6 : 10;
    const boxes = [];
    const byIdPos = new Map(placed.map((p) => [p.t.id, p]));
    /* every labelled blip is an obstacle: a label may never cover one */
    const named = top10.slice(0, count)
      .map((t) => byIdPos.get(t.id)).filter(Boolean)
      .map((p) => ({ x: p.x / 100 * W, y: p.y / 100 * W, r: blipSize(p.t) / 2 + 4 }));
    const leaders = [];
    for (const t of top10.slice(0, count)) {
      const p = byIdPos.get(t.id); if (!p) continue;
      const bx = p.x / 100 * W, by = p.y / 100 * W;
      const sym = t.symbol.toUpperCase();
      const w = sym.length * 7.6 + 20, h = 23;
      const tries = [];
      for (const dist of [24, 36, 50, 66, 84]) {
        for (let k = 0; k < 16; k++) {
          const a = (k / 16) * Math.PI * 2 - Math.PI / 2;
          tries.push([bx + Math.cos(a) * (dist + w / 4), by + Math.sin(a) * dist]);
        }
      }
      let chosen = null;
      for (const [cx, cy] of tries) {
        if (cx - w / 2 < 4 || cx + w / 2 > W - 4 || cy - h / 2 < 4 || cy + h / 2 > W - 4) continue;
        if (boxes.some((b) => Math.abs(b.x - cx) < (b.w + w) / 2 + 4 && Math.abs(b.y - cy) < h + 4)) continue;
        if (named.some((n) => Math.abs(n.x - cx) < w / 2 + n.r && Math.abs(n.y - cy) < h / 2 + n.r)) continue;
        chosen = [cx, cy]; break;
      }
      if (!chosen) continue;
      boxes.push({ x: chosen[0], y: chosen[1], w, h });
      leaders.push({ lx: chosen[0] / W * 100, ly: chosen[1] / W * 100, bx: p.x, by: p.y });
      const l = document.createElement('button');
      l.type = 'button';
      l.className = 'lab'; l.textContent = sym;
      l.setAttribute('aria-label', 'Inspect ' + sym);
      l.addEventListener('click', () => { pickOnRadar(t, false); openToken(t.id); });
      l.style.left = (chosen[0] / W * 100) + '%';
      l.style.top = (chosen[1] / W * 100) + '%';
      blipsEl.appendChild(l);
    }
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'leaderSvg');
    svg.setAttribute('viewBox', '0 0 100 100');
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML = leaders.map((s) =>
      `<line x1="${s.lx}" y1="${s.ly}" x2="${s.bx}" y2="${s.by}"/><circle cx="${s.bx}" cy="${s.by}" r="0.85"/>`).join('');
    blipsEl.appendChild(svg);
  };
  placeLabels();
  let resizeTimer;
  window.onresize = () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(placeLabels, 120); };
  cancelAnimationFrame(sweepRaf);
  if (!RM) {
    const t0 = performance.now();
    const tick = (now) => {
      if (!document.body.contains(scope)) return;
      const ang = (((now - t0) / 7000) * Math.PI * 2) % (Math.PI * 2);
      for (const p of placed) {
        const el = els.get(p.t.id); if (!el) continue;
        const d = Math.abs(((ang - p.angle) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2));
        el.classList.toggle('hot', d < 0.22);
      }
      sweepRaf = requestAnimationFrame(tick);
    };
    sweepRaf = requestAnimationFrame(tick);
  }
  bindTips();
}
function pickOnRadar(t, scroll) {
  state.picked = t; state.radarMsg = '';
  $$('.blip.sel').forEach((e) => e.classList.remove('sel'));
  const el = $$('.blip').find((b) => b.getAttribute('aria-label').startsWith('Inspect ' + t.name + '.'));
  if (el) { el.classList.add('sel', 'pulse'); setTimeout(() => el.classList.remove('pulse'), 2000); }
  const detail = $('#detail');
  if (detail) { detail.innerHTML = detailHtml(); bindDynamic(); }
  if (scroll && detail) detail.scrollIntoView({ behavior: RM ? 'auto' : 'smooth', block: 'nearest' });
}
function detailHtml() {
  if (state.radarMsg) return `<p class="hint"><b>Not found.</b> ${esc(state.radarMsg)}</p>`;
  const t = state.picked;
  if (!t) return '<p class="hint">Click a dot on the radar, or search a token above. You will see its survival score, risk score, trading volume and price move here.</p>';
  return `<div class="row">${tile(t)}<div>
    <h3>${esc(t.name)}<span class="pill" style="background:${TIER_COLORS[t.tier.key]}">${ic(tierIcon[t.tier.key], 14)}${esc(t.tier.label)}</span></h3>
    <p class="meta">${esc(t.symbol.toUpperCase())} · market cap ${fmtUsd(t.market_cap)} · ${TIER_PLAIN[t.tier.key]}</p></div></div>
  <div class="nums">
    <div><b>${t.survival}</b><span>Survival score</span></div>
    <div><b>${t.risk}</b><span>Risk score</span></div>
    <div><b>${fmtUsd(t.total_volume)}</b><span>24h volume</span></div>
    <div><b class="${pctCls(t.change24h)}">${fmtPct(t.change24h)}</b><span>24h move</span></div>
  </div>
  <div class="fullrow"><button type="button" class="btn fullbtn" data-open="${esc(t.id)}">Full detail${ic('arrow', 18)}</button></div>`;
}
function findOnRadar() {
  const input = $('#radarq');
  const q = input.value.trim().toLowerCase();
  const shake = () => { input.classList.remove('shake'); void input.offsetWidth; input.classList.add('shake'); };
  if (!q) {
    shake();
    state.radarMsg = 'Type a token name or symbol first, for example BONK or Raydium.';
    $('#detail').innerHTML = detailHtml(); bindDynamic();
    return;
  }
  const t = tokens.find((x) => x.symbol.toLowerCase() === q)
    || tokens.find((x) => x.name.toLowerCase().startsWith(q))
    || tokens.find((x) => x.symbol.toLowerCase().startsWith(q))
    || tokens.find((x) => x.name.toLowerCase().includes(q) || x.symbol.toLowerCase().includes(q));
  if (t) pickOnRadar(t, true);
  else {
    shake();
    state.radarMsg = `No token matches "${input.value.trim()}" in the ${tokens.length} token tail. Try a symbol like BONK, or open the Token Explorer to search everything.`;
    $('#detail').innerHTML = detailHtml(); bindDynamic();
  }
}

/* ---------- overview ---------- */
const moverRow = (t) => `<button type="button" class="row" data-open="${esc(t.id)}" aria-label="Inspect ${esc(t.name)}">
  ${tile(t)}<span><span class="rname2">${esc(t.name)}</span>
  <span class="rmeta"><span>${esc(t.symbol.toUpperCase())} · Survival ${t.survival} of 100 · Risk ${t.risk} of 100</span></span></span>
  <span class="rpct2 ${pctCls(t.change24h)}">${fmtPct(t.change24h)}</span></button>`;
function overviewHtml() {
  const maxRot = Math.max(...rotation.map((r) => Math.abs(r.market_cap_change_24h)), 0.01);
  return `<div class="screen"><div>
  <form class="searchbar" id="radarform">
    <input id="radarq" type="search" autocomplete="off" placeholder="Search a token, for example BONK" aria-label="Search a token on the radar">
    <button type="submit">${ic('search', 20)}Find on radar</button>
  </form>
  <section class="hero">
    <div class="card scopeCard">
      <div class="scopeHead"><h2>The radar</h2><p>${tokens.length} tokens on screen</p></div>
      <div class="scope" id="scope" role="group" aria-label="Radar scope. ${tokens.length} tokens. Closer to the center is safer. Click a blip to inspect a token.">
        <canvas id="cv" width="1120" height="1120" aria-hidden="true"></canvas>
        <div class="sweepFx" aria-hidden="true"><i></i></div>
        <div id="blips"></div>
      </div>
      <div class="legend">${TIER_ORDER.map((k) => `
        <button type="button" data-tier="${k}" aria-label="Show ${esc(tierLabel(k))} tokens in the explorer">
          <span class="dot" style="background:${TIER_COLORS[k]}"></span>${esc(tierLabel(k))} · ${tierCounts[k]}</button>`).join('')}
      </div>
      <p class="how"><b>How to read it.</b> Closer to the center means safer to trade.
        Further out means harder to sell and riskier. Around the circle, tokens run from lowest
        risk at the top, clockwise to highest risk. Bigger blip means more money traded
        today. Color shows the tier, from the continental shelf at the center to the
        abyss at the edge. Click any dot to see the token.</p>
      <p class="scopeNote"><b>Plain words.</b> The survival score asks whether a token can keep
        trading tomorrow. The risk score asks how hard it can hurt you today. On a normal day, trading is about ${(medianTurnover * 100).toFixed(1)}% of total value. Under about 2% a day,
        selling gets hard and costly.</p>
    </div>
    <div class="card">
      <p class="kicker">The headline · ${tokens.length} long tail tokens charted</p>
      <h1 class="headline"><span class="hlg">${Math.round(greenShare * 100)}% of the tail is green today.</span> But <span class="hlo">${Math.round(top10Share * 100)}% of all volume</span> sits in just 10 tokens.</h1>
      <p class="why"><b>Why it matters.</b> Many tokens went up today. But the money is still in a few big tokens. Most small tokens are hard to buy and sell, even on a green day.</p>
      <div class="startHere">
        <b class="lead">Start here. Tap any dot on the radar.</b>
        <p>Green dots near the center are safer. Red dots at the edge are risky. Tap one to see its scores, or check your own wallet.</p>
        <div class="acts">
          <button type="button" class="btn primary" data-goto="wallet">${ic('wallet', 20)}Check my wallet</button>
          <button type="button" class="btn" data-tier="shelf">${ic('shelf', 20)}See safest tokens</button>
        </div>
      </div>
      <div class="kpis">
        <div class="kpi"><small>${ic('coins', 17)}Total market cap</small>
          <span class="knum" data-count="${totalMcap}" data-fmt="usd">${fmtUsd(totalMcap)}</span><p>${tokens.length} tokens outside the top 100.</p></div>
        <div class="kpi"><small>${ic('pulse', 17)}Traded in 24 hours</small>
          <span class="knum" data-count="${totalVol}" data-fmt="usd">${fmtUsd(totalVol)}</span><p>How much money changed hands today.</p></div>
        <div class="kpi"><small>${ic('shelf', 17)}On the shelf</small>
          <span class="knum" data-count="${tierCounts.shelf}">${tierCounts.shelf}</span><p>Survival score 65 or higher. Easier to buy and sell.</p></div>
        <div class="kpi"><small>${ic('abyss', 17)}In the abyss</small>
          <span class="knum" data-count="${tierCounts.abyss}">${tierCounts.abyss}</span><p>Survival score under 32. Handle with care.</p></div>
      </div>
      <div class="detail" id="detail" aria-live="polite">${detailHtml()}</div>
    </div>
  </section></div>
  <section class="grid2" style="margin-top:0">
    <div class="card">
      <h2 class="sec">Where the tokens sit</h2>
      <p class="desc">All tokens grouped by survival score. Wider means more tokens. The abyss group is the biggest. Click a group to see its tokens.</p>
      <div class="strip">${TIER_ORDER.map((k) => `
        <button type="button" data-tier="${k}" class="seg seg-${k}" style="--fill:${TIER_COLORS[k]};width:${tierCounts[k] / tokens.length * 100}%;color:${k === 'deep' ? '#3a2a00' : '#fff'}"
          aria-label="Show ${esc(tierLabel(k))} tokens, ${tierCounts[k]} tokens"><b>${tierCounts[k]}</b><small>${Math.round(tierCounts[k] / tokens.length * 100)}%</small></button>`).join('')}
      </div>
      <div class="stripLab">${TIER_ORDER.map((k) => `
        <span><span class="dot" style="background:${TIER_COLORS[k]}"></span>${esc(tierLabel(k))} ${tierCounts[k]}</span>`).join('')}
      </div>
      <h2 class="sec" style="margin-top:28px">Where the money is</h2>
      <p class="desc">Top 10 tokens by 24 hour volume. Together they take ${Math.round(top10Share * 100)}% of all trading. Click a row to inspect the token.</p>
      <div>${top10.map((t, i) => {
        const pct = t.total_volume / top10[0].total_volume * 100;
        const lab = `${fmtUsd(t.total_volume)} · ${(t.total_volume / totalVol * 100).toFixed(1)}%`;
        return `
        <button type="button" class="barRow" data-open="${esc(t.id)}" aria-label="Inspect ${esc(t.name)}, ${fmtUsd(t.total_volume)} traded in 24 hours">
          <span class="who">${tile(t)}<span class="nm">${esc(t.symbol.toUpperCase())}</span></span>
          <span class="track"><span class="fill" style="width:${pct}%;--fill:${TIER_COLORS[t.tier.key]}">${pct >= 90 ? lab : ''}</span>${pct < 90 ? `<span class="vlab" style="left:calc(${pct}% + 10px)">${lab}</span>` : ''}</span>
        </button>`;
      }).join('')}
      </div>
      <p class="axisNote">Value and share sit at the end of each bar. Bar length compares trading with the most traded token, ${esc(top10[0].symbol.toUpperCase())}.</p>
    </div>
    <div class="card">
      <h2 class="sec">Where the money is going</h2>
      <p class="desc">Groups of Solana tokens, ranked by how much their total value grew in 24 hours. The label at the end of each bar shows the growth and how much money traded in each group. It only lists groups that are growing.</p>
      <div>${rotation.map((c, i) => {
        const pct = Math.max(4, Math.abs(c.market_cap_change_24h) / maxRot * 100);
        const lab = `${fmtPct(c.market_cap_change_24h, 2)} · ${fmtUsd(c.volume_24h)}`;
        return `
        <div class="barRow catRow">
          <span class="who"><span class="catsock">${ic(catIcon(c.name), 18)}</span><span class="nm">${esc(c.name)}</span></span>
          <span class="track"><span class="fill" style="width:${pct}%;--fill:${c.market_cap_change_24h >= 0 ? '#0a8a55' : '#d92d20'}">${pct >= 90 ? lab : ''}</span>${pct < 90 ? `<span class="vlab" style="left:calc(${pct}% + 10px)">${lab}</span>` : ''}</span>
        </div>`;
      }).join('')}
      </div>
      <h2 class="sec" style="margin-top:28px">Winning and losing the day</h2>
      <p class="desc">Biggest price moves in 24 hours. Only tokens with at least $50K traded count, so the move was real. Click a row to see more.</p>
      <div class="toggle" role="group" aria-label="Winners or losers">
        <button type="button" id="tw" class="${state.movers === 'winners' ? 'on' : ''}" aria-pressed="${state.movers === 'winners'}">${ic('flag', 18)}Winners</button>
        <button type="button" id="tl" class="${state.movers === 'losers' ? 'on' : ''}" aria-pressed="${state.movers === 'losers'}">${ic('anchor', 18)}Losers</button>
      </div>
      <div class="rows" id="movers">${(state.movers === 'winners' ? winners : losers).map(moverRow).join('')}</div>
    </div>
  </section></div>`;
}

/* ---------- explorer ---------- */
function explorerRows() {
  let rows = tokens;
  if (state.tierFilter !== 'all') rows = rows.filter((t) => t.tier.key === state.tierFilter);
  const q = state.query.trim().toLowerCase();
  if (q) rows = rows.filter((t) => t.name.toLowerCase().includes(q) || t.symbol.toLowerCase().includes(q) || t.id.includes(q));
  rows = [...rows].sort((a, b) => state.sortDir * ((b[state.sortKey] ?? -Infinity) - (a[state.sortKey] ?? -Infinity)));
  if (q) {
    const rank = (t) => t.symbol.toLowerCase() === q ? 0 : t.name.toLowerCase().startsWith(q) ? 1 : t.symbol.toLowerCase().startsWith(q) ? 2 : 3;
    rows.sort((a, b) => rank(a) - rank(b));
  }
  return rows;
}
function explorerListHtml() {
  const rows = explorerRows();
  const count = `<p class="countline"><span class="hl">Showing ${Math.min(state.shown, rows.length)} of ${rows.length} ${plural(rows.length, 'token', 'tokens')}</span>
    <span>${state.query.trim() ? `matching &ldquo;${esc(state.query.trim())}&rdquo;. ` : ''}Total: ${tokens.length} tokens. Search covers every one.</span></p>`;
  if (!rows.length) return count + `<div class="emptybox"><p class="big">No token matches that search</p>
    <p>No token out of ${tokens.length} matches &ldquo;${esc(state.query.trim())}&rdquo;${state.tierFilter !== 'all' ? ' inside this tier' : ''}. Try a shorter name, a symbol, or clear the search.</p>
    <div class="loadwrap"><button type="button" class="btn primary" id="clearsearch">${ic('refresh', 20)}Clear search and filters</button></div></div>`;
  return count + `<div class="xtable">
    <div class="xhead"><span></span><span>Token</span><span class="num col-price">Price</span><span class="num col-mcap">Market cap</span><span class="num col-vol">24h volume</span><span class="num col-surv">Survival</span><span class="num col-risk">Risk</span><span class="num">24h move</span></div>
    ${rows.slice(0, state.shown).map((t) => `
    <button type="button" class="xrow" data-open="${esc(t.id)}" aria-label="Inspect ${esc(t.name)}">
      ${tile(t)}
      <span><span class="rname2">${esc(t.name)}</span>
        <span class="rmeta"><span>${esc(t.symbol.toUpperCase())} · ${fmtPrice(t.current_price)} · Survival ${t.survival} · Risk ${t.risk}</span>${tierBadge(t)}</span></span>
      <span class="num col-price">${fmtPrice(t.current_price)}</span>
      <span class="num col-mcap">${fmtUsd(t.market_cap)}</span>
      <span class="num col-vol">${fmtUsd(t.total_volume)}</span>
      <span class="score col-surv">${t.survival}</span>
      <span class="score col-risk">${t.risk}</span>
      <span class="rpct2 ${pctCls(t.change24h)}">${fmtPct(t.change24h)}</span>
    </button>`).join('')}
  </div>` + (rows.length > state.shown
    ? `<div class="loadwrap"><button type="button" class="btn dark" id="loadmore">${ic('deep', 20)}Show more tokens. ${rows.length - state.shown} still hidden.</button></div>` : '');
}
function explorerHtml() {
  const chip = (k, label, icon) => `<button type="button" class="fchip ${state.tierFilter === k ? 'active' : ''}"
    aria-pressed="${state.tierFilter === k}" data-filter="${k}">${ic(icon, 18)}${label} (${k === 'all' ? tokens.length : tierCounts[k]})</button>`;
  return `<div class="screen"><section class="panel">
    <h2 class="ptitle">${ic('explorer', 30)}Token explorer</h2>
    <p class="psub">Search, filter and sort all ${tokens.length} small tokens. <b>Survival</b> asks whether a token can
      keep trading tomorrow. <b>Risk</b> asks how hard it can hurt you today. Both scores run from 0 to
      100. Click any row to see all the numbers. Press Enter in the search box to open the first match.</p>
    <div class="controls">
      <label class="searchbox">${ic('search', 22)}
        <input id="search" type="text" autocomplete="off" placeholder="Type a name or symbol"
          value="${esc(state.query)}" aria-label="Search tokens by name or symbol"></label>
      <label class="selectbox"><select id="sortsel" aria-label="Sort tokens">
        ${[['survival', 'Sort: survival'], ['risk', 'Sort: risk'], ['market_cap', 'Sort: market cap'],
           ['total_volume', 'Sort: 24h volume'], ['change24h', 'Sort: 24h change'], ['turnover', 'Sort: trading speed']]
          .map(([v, l]) => `<option value="${v}" ${state.sortKey === v ? 'selected' : ''}>${l}</option>`).join('')}
      </select></label>
      <button type="button" class="btn" id="sortdir" aria-label="Toggle sort direction">
        ${ic('sort', 20)}${state.sortDir === 1 ? 'High first' : 'Low first'}</button>
    </div>
    <div class="filters">
      ${chip('all', 'All tiers', 'layers')}${chip('shelf', 'Continental shelf', 'shelf')}${chip('slope', 'The slope', 'slope')}${chip('deep', 'Deep water', 'deepwater')}${chip('abyss', 'The abyss', 'abyss')}
    </div>
    <div id="xlist">${explorerListHtml()}</div>
  </section></div>`;
}
function refreshExplorerList() {
  const el = $('#xlist'); if (el) el.innerHTML = explorerListHtml();
  bindDynamic();
}

/* ---------- wallet ---------- */
function walletResultHtml() {
  if (state.walletBusy) {
    const labels = ['Step 1 of 3. Reading the SOL balance.',
      'Step 2 of 3. Reading the tokens in this wallet.',
      'Step 3 of 3. Matching tokens to CoinGecko prices and scoring the risk.'];
    return `<div class="steps" role="status" aria-live="polite">${labels.map((label, i) =>
      `<div class="step ${state.walletStep > i + 1 ? 'done' : state.walletStep < i + 1 ? 'wait' : ''}" id="step${i + 1}"><span class="spin"></span>${label}</div>`).join('')}</div>`;
  }
  if (state.walletError) return `<div class="errorbox" role="alert">
    <p class="etitle">${ic('alert', 26)}${esc(state.walletErrorTitle)}</p><p>${esc(state.walletError)}</p>
    <button type="button" class="btn primary" id="walletretry">${ic('refresh', 20)}Retry the check</button></div>`;
  const w = state.walletResult;
  if (!w) return '';
  const s = w.summary;
  const priced = w.holdings.filter((h) => h.priced);
  const unpriced = w.holdings.filter((h) => !h.priced);
  const kpi = (icon, label, value, sub) => `<div class="kpi"><small>${ic(icon, 17)}${label}</small>
    <span class="knum" style="font-size:28px">${value}</span><p>${sub}</p></div>`;
  let html = `<div class="sumgrid">
    ${kpi('coins', 'SOL balance', w.solBalance.toLocaleString('en-US', { maximumFractionDigits: 4 }) + ' SOL',
      `${w.tokenAccounts} token ${plural(w.tokenAccounts, 'account', 'accounts')} found in this wallet.`)}
    ${kpi('pulse', 'Priced value', fmtUsd(s.totalValueUsd),
      `${s.pricedCount} priced ${plural(s.pricedCount, 'holding', 'holdings')}. Prices come from the snapshot.`)}
    ${kpi('shelf', 'Long tail share', Math.round(s.longTailShare * 100) + '%',
      `${fmtUsd(s.longTailValueUsd)} across ${s.longTailCount} long tail ${plural(s.longTailCount, 'token', 'tokens')}.`)}
    ${kpi('abyss', 'Tail risk', s.weightedRisk == null ? 'No tail held' : s.weightedRisk + ' / 100',
      `Value weighted. Abyss share of tail value: ${Math.round(s.abyssShare * 100)}%.`)}
  </div>`;
  if (priced.length) {
    html += `<div class="xtable" style="margin-top:22px">${priced.map((h) => {
      const inner = `${tile(h)}<span><span class="rname2">${esc(h.name)}</span>
        <span class="rmeta"><span>${esc(h.symbol.toUpperCase())} · ${h.amount.toLocaleString('en-US', { maximumFractionDigits: 4 })} held · Survival ${h.survival} · Risk ${h.risk}${h.longTail ? '' : ' · Outside the tail'}</span>${h.longTail ? tierBadge(h) : ''}</span></span>
        <span class="hval">${fmtUsd(h.valueUsd)}<small>${fmtPrice(h.price)} each</small></span>`;
      return h.longTail
        ? `<button type="button" class="holdrow" data-open="${esc(h.id)}" aria-label="Inspect ${esc(h.name)}">${inner}</button>`
        : `<div class="holdrow">${inner}</div>`;
    }).join('')}</div>`;
  } else {
    html += `<div class="emptybox"><p class="big">No priced tokens found</p>
      <p>This wallet holds no token that CoinGecko prices in the snapshot. Anything unpriced is listed below, honestly, with no invented value.</p></div>`;
  }
  if (unpriced.length) {
    html += `<div class="unpriced"><h3>${unpriced.length} tokens with no price</h3>
      <p>These tokens have no CoinGecko price in the snapshot. They are listed so nothing is hidden. No value is invented for them.</p>
      ${unpriced.slice(0, 40).map((h) => `<code>${esc(h.mint)} · ${h.amount.toLocaleString('en-US', { maximumFractionDigits: 4 })} held</code>`).join('')}
      ${unpriced.length > 40 ? `<p>Plus ${unpriced.length - 40} more tokens with no price, not listed here.</p>` : ''}</div>`;
  }
  html += `<p class="notestrip">Read only check. No wallet connection, no signing, no keys, nothing stored. Balances are read live from the Solana network. Prices and scores come from the labelled snapshot of 14 Dec 2026.</p>`;
  return html;
}
function walletHtml() {
  return `<div class="screen"><section class="panel">
    <h2 class="ptitle">${ic('wallet', 30)}Wallet check</h2>
    <p class="psub">Paste any Solana wallet address. We read what the wallet holds, live from the Solana network. Then we match each token to CoinGecko prices and check how much sits in small, risky tokens. Read only. Nothing is signed and nothing is stored.</p>
    <form class="walletform" id="walletform">
      <label class="searchbox">${ic('wallet', 22)}
        <input id="walletaddr" type="text" autocomplete="off" spellcheck="false"
          placeholder="Solana wallet address, for example ${EXAMPLE_ADDR.slice(0, 8)}..."
          value="${esc(state.walletAddr)}" aria-label="Solana wallet address"></label>
      <button type="submit" class="btn primary" id="walletgo" ${state.walletBusy ? 'disabled' : ''}>
        ${ic('search', 20)}${state.walletBusy ? 'Checking...' : 'Check wallet'}</button>
    </form>
    <div class="walletactions">
      <button type="button" class="btn" id="walletexample">${ic('eye', 20)}Use the public example address</button>
      <button type="button" class="btn" id="walletclear">${ic('close', 20)}Clear</button>
      <span class="note">The example comes from the Solana documentation. It is a public address, not a personal wallet.</span>
    </div>
    <div id="walletresult">${walletResultHtml()}</div>
  </section></div>`;
}
function refreshWallet() {
  const el = $('#walletresult'); if (el) el.innerHTML = walletResultHtml();
  const go = $('#walletgo');
  if (go) { go.disabled = state.walletBusy; go.innerHTML = ic('search', 20) + (state.walletBusy ? 'Checking...' : 'Check wallet'); }
  bindDynamic();
}
async function rpcCall(method, params) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 18000);
  try {
    const res = await fetch('https://api.mainnet-beta.solana.com', { method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }), signal: ctrl.signal });
    if (res.status === 429) throw new Error('The public Solana RPC is rate limiting this browser right now. Wait a few seconds, then press Retry.');
    if (!res.ok) throw new Error('The Solana RPC answered with HTTP ' + res.status + '. Wait a few seconds, then press Retry.');
    const json = await res.json();
    if (json.error) throw new Error('The Solana RPC refused the read: ' + (json.error.message || 'unknown error') + '. Check the address, then press Retry.');
    return json.result;
  } catch (e) {
    if (e.name === 'AbortError') throw new Error('The Solana RPC took longer than 18 seconds to answer. The public endpoint is busy. Press Retry.');
    if (e instanceof TypeError) throw new Error('This browser could not reach the Solana network. A network filter, an ad blocker or a lost connection can cause this. Check the connection, then press Retry.');
    throw e;
  } finally { clearTimeout(timer); }
}
async function checkWallet(addrRaw) {
  const addr = (addrRaw ?? '').trim();
  state.walletAddr = addr;
  const input = $('#walletaddr'); if (input) input.value = addr;
  const fail = (title, msg) => { state.walletErrorTitle = title; state.walletError = msg; state.walletResult = null; refreshWallet(); };
  if (!addr) return fail('Paste an address first', 'Paste a Solana wallet address first. Or press the example button to see a public wallet checked.');
  if (/\s/.test(addr)) return fail('That address has spaces in it', 'That address has spaces in it. A Solana address has no spaces. Remove them and try again.');
  if (!BASE58.test(addr)) return fail('That is not a Solana address', 'That does not look like a Solana address. A Solana address is 32 to 44 letters and numbers, with no spaces. Check that you pasted the whole address, then try again.');
  state.walletBusy = true; state.walletError = ''; state.walletResult = null; state.walletStep = 1;
  refreshWallet();
  try {
    const balance = await rpcCall('getBalance', [addr]);
    state.walletStep = 2; refreshWallet();
    const classic = await rpcCall('getTokenAccountsByOwner', [addr, { programId: 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA' }, { encoding: 'jsonParsed' }]);
    let token2022 = { value: [] };
    try { token2022 = await rpcCall('getTokenAccountsByOwner', [addr, { programId: 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb' }, { encoding: 'jsonParsed' }]); } catch (e) { /* older RPCs may refuse Token-2022 reads */ }
    state.walletStep = 3; refreshWallet();
    const coinIdByMint = {};
    Object.entries(DATA.mints).forEach(([id, mint]) => { coinIdByMint[mint] = id; });
    const accounts = [...(classic.value || []), ...(token2022.value || [])];
    const holdings = [];
    for (const acc of accounts) {
      const info = acc.account?.data?.parsed?.info;
      const mint = info?.mint, amount = info?.tokenAmount?.uiAmount ?? 0;
      if (!mint || !amount) continue;
      const coin = marketById.get(coinIdByMint[mint]);
      if (!coin) { holdings.push({ mint, amount, priced: false }); continue; }
      const e = enrich(coin);
      holdings.push({ mint, amount, priced: true, id: coin.id, symbol: coin.symbol, name: coin.name,
        price: coin.current_price, valueUsd: amount * (coin.current_price || 0),
        survival: e.survival, risk: e.risk, tier: e.tier, longTail: isLongTail(coin) });
    }
    holdings.sort((a, b) => (b.valueUsd || 0) - (a.valueUsd || 0));
    const priced = holdings.filter((h) => h.priced), tail = priced.filter((h) => h.longTail);
    const totalValue = priced.reduce((s, h) => s + h.valueUsd, 0);
    const tailValue = tail.reduce((s, h) => s + h.valueUsd, 0);
    state.walletResult = { address: addr, solBalance: (balance.value || 0) / 1e9, tokenAccounts: accounts.length,
      holdings, summary: { pricedCount: priced.length, longTailCount: tail.length, totalValueUsd: totalValue,
        longTailValueUsd: tailValue, longTailShare: totalValue > 0 ? tailValue / totalValue : 0,
        weightedRisk: tailValue > 0 ? Math.round(tail.reduce((s, h) => s + h.risk * h.valueUsd, 0) / tailValue) : null,
        abyssShare: tailValue > 0 ? tail.filter((h) => h.tier.key === 'abyss').reduce((s, h) => s + h.valueUsd, 0) / tailValue : 0 } };
  } catch (e) {
    state.walletErrorTitle = 'Wallet check did not finish';
    state.walletError = e.message || 'The wallet check failed for an unknown reason. Press Retry.';
  }
  state.walletBusy = false;
  refreshWallet();
}

/* ---------- methodology ---------- */
function methodHtml() {
  const frow = (n, d, w) => `<div class="frow"><span><span class="fname">${n}</span><span class="fdesc" style="display:block">${d}</span></span><span class="fweight">${w}</span></div>`;
  const rule = (icon, text) => `<li>${ic(icon, 24)}<span>${text}</span></li>`;
  return `<div class="screen">
  <section class="panel">
    <h2 class="ptitle">${ic('method', 30)}How it works</h2>
    <p class="psub">Nothing is hidden. Every number here is simple math on public CoinGecko data. The formulas are printed in full below. Scores help you look around. They are not financial advice. They do not tell you to buy or sell.</p>
    <div class="chips">
      <span class="chip">${ic('layers', 19)}Tokens today<span class="val">${tokens.length} tokens</span></span>
      <span class="chip">${ic('shield', 19)}Left out on purpose<span class="val">Stable coins and similar</span></span>
      <span class="chip">${ic('eye', 19)}Data mode<span class="val">Snapshot 21:41 WIB</span></span>
      <span class="chip">${ic('method', 19)}Formulas<span class="val">Shown in full</span></span>
    </div>
  </section>
  <div class="methodgrid">
    <section class="panel">
      <h2 class="ptitle" style="font-size:22px">${ic('shelf', 28)}Survival score, 0 to 100</h2>
      <p class="psub">Can this token keep trading tomorrow? Easy buying and selling matters most. Size and distance from the highest price ever also count. Higher is safer.</p>
      <div class="formula">
        ${frow('Trading speed', 'Money traded in 24 hours, compared with total value. About 45% in a day earns full marks.', '34%')}
        ${frow('Money traded', 'Money traded in 24 hours. $1K scores near zero. $100M scores near full.', '28%')}
        ${frow('Size', 'Total value of all coins. $100K scores near zero. About $2B scores near full.', '22%')}
        ${frow('Stability', 'How far below the highest price ever. At the top scores full. Down 100% scores near zero.', '16%')}
      </div>
      <ul class="rulelist">
        ${rule('shelf', `<b>65 or higher: Continental shelf.</b> Big and active enough to trade with ease. ${tierCounts.shelf} tokens today.`)}
        ${rule('slope', `<b>48 to 64: The slope.</b> Easy to trade, but watch for falls. ${tierCounts.slope} tokens today.`)}
        ${rule('deepwater', `<b>32 to 47: Deep water.</b> Hard to sell. Prices swing a lot. ${tierCounts.deep} tokens today.`)}
        ${rule('abyss', `<b>Under 32: The abyss.</b> It may not keep trading. Be very careful. ${tierCounts.abyss} tokens today.`)}
      </ul>
    </section>
    <section class="panel">
      <h2 class="ptitle" style="font-size:22px">${ic('alert', 28)}Risk score, 0 to 100</h2>
      <p class="psub">How much can this token hurt you today? Hard selling, wild price moves, many new coins coming, and big falls from the top all push the score up. Higher means more risk.</p>
      <div class="formula">
        ${frow('Hard to sell', 'Little trading each day means selling can push the price down.', '34%')}
        ${frow('Wild price moves', 'Price change in 24 hours and 7 days. Big swings score high.', '28%')}
        ${frow('Fall from the top', 'How far below the highest price ever. A deep fall scores high.', '20%')}
        ${frow('Many new coins coming', 'Coins still to be released, compared with coins out now. Many more coming scores high.', '18%')}
      </div>
      <ul class="rulelist">
        ${rule('eye', 'A token can score well on survival and still carry real risk. Read both scores together.')}
        ${rule('scale', 'Winners and losers only count tokens with at least $50K traded in 24 hours. Those moves were real.')}
        ${rule('deep', 'On the radar, distance from the center is survival and position around the circle is risk order, lowest risk at the top and clockwise from there.')}
      </ul>
    </section>
    <section class="panel">
      <h2 class="ptitle" style="font-size:22px">${ic('layers', 28)}Which tokens are included</h2>
      <ul class="rulelist">
        ${rule('check', 'Solana tokens listed by CoinGecko, outside the global top 100 biggest coins.')}
        ${rule('check', 'Total value under $2B, with some trading in the last 24 hours.')}
        ${rule('close', 'Stable coins are left out. Their price stays near one dollar, so they do not belong here.')}
        ${rule('close', 'Copies of coins from other networks are left out. So are staking receipt tokens.')}
        ${rule('close', 'Stock and fund tokens are left out. A token that copies a share is not a small Solana token.')}
        ${rule('chart', `That filter leaves ${tokens.length} tokens in this snapshot, out of 500 Solana ecosystem markets captured. Every count on this radar uses that same list, so the numbers agree with each other.`)}
      </ul>
    </section>
    <section class="panel">
      <h2 class="ptitle" style="font-size:22px">${ic('shield', 28)}Live or snapshot, always labelled</h2>
      <ul class="rulelist">
        ${rule('eye', 'This preview runs on a <b>demo snapshot</b>: real public CoinGecko data captured 14 Dec 2026 at 21:41 WIB (UTC+7). The badge at the top says so. Snapshot data is never presented as live.')}
        ${rule('refresh', 'The full app switches to live CoinGecko automatically when <code class="inline">COINGECKO_API_KEY</code> is set in the server environment, with <code class="inline">COINGECKO_PLAN=analyst</code> for the hackathon Analyst plan. The key stays on the server. It never reaches the browser.')}
        ${rule('alert', 'If live data fails or is too slow, the app shows the labelled snapshot. Old numbers are never shown as new.')}
        ${rule('wallet', 'Wallet check reads the wallet live from the Solana network: SOL balance plus all token accounts. Read only. No signing, no keys, nothing stored. Tokens with no CoinGecko price are listed with no price. Values are never made up.')}
        ${rule('eye', 'Token logos are the real CoinGecko coin images, embedded in this file so they render offline. They belong to each token project and are shown so you can recognize the token. A letter tile appears only when a logo is missing.')}
        ${rule('chart', 'Token groups come from CoinGecko, filtered to Solana groups worth over $50M. The list only shows groups that are growing, so that is all the panel claims.')}
      </ul>
    </section>
  </div></div>`;
}

/* ---------- token modal ---------- */
/* Price chart, proven token page pattern: y axis price labels,
   x axis day labels, gridlines, area fill, high and low markers,
   start and end labels, hover crosshair with price and time. */
function priceChartHtml(t, spark) {
  const W = 760, H = 300, L = 78, R = 24, T = 30, B = 44;
  const pw = W - L - R, ph = H - T - B;
  const min = Math.min(...spark), max = Math.max(...spark);
  const pad = (max - min) * 0.12 || max * 0.02 || 1;
  const lo = min - pad, hi = max + pad, span = hi - lo || 1;
  const X = (i) => L + (i / (spark.length - 1)) * pw;
  const Y = (v) => T + (1 - (v - lo) / span) * ph;
  const line = spark.map((v, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join(' ');
  const area = `${line} L${X(spark.length - 1).toFixed(1)},${T + ph} L${L},${T + ph} Z`;
  const up = spark[spark.length - 1] >= spark[0];
  const col = up ? '#0a8a55' : '#d92d20';
  const iMin = spark.indexOf(min), iMax = spark.indexOf(max);
  const change7 = t.change7d != null ? t.change7d : (spark[spark.length - 1] / spark[0] - 1) * 100;
  const clampX = (x) => Math.max(L + 52, Math.min(W - R - 52, x));
  const grid = [0, 0.25, 0.5, 0.75, 1].map((f) => {
    const v = lo + span * f;
    return `<line class="grid" x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}"/>
      <text class="ylab" x="${L - 10}" y="${Y(v)}" text-anchor="end" dominant-baseline="middle">${fmtPrice(v)}</text>`;
  }).join('');
  const xlabs = [[0, '7 days ago', 'start'], [0.25, '5 days ago', 'middle'],
    [0.5, '3 to 4 days ago', 'middle'], [0.75, '2 days ago', 'middle'], [1, 'Today', 'end']]
    .map(([f, label, anchor], xi) =>
      `<text class="${xi % 2 ? 'xlab xmid' : 'xlab'}" x="${L + f * pw}" y="${H - 14}" text-anchor="${anchor}">${label}</text>`).join('');
  return `<div class="sparkbox">
    <div class="charthead"><div>
      <h4>Price, last 7 days</h4>
      <p>Each point is the price at that time. Move over the line, or tap it, to read the price. The highest and lowest prices are marked.</p>
    </div>
    <div class="chartchange"><small>Change in 7 days</small>
      <b class="${pctCls(change7)}">${fmtPct(change7)}</b></div></div>
    <div class="chartwrap">
      <svg class="pricechart" id="pricechart" viewBox="0 0 ${W} ${H}" role="img"
        aria-label="Price chart for ${esc(t.name)}, last 7 days. Started at ${fmtPrice(spark[0])}, now ${fmtPrice(spark[spark.length - 1])}. Highest ${fmtPrice(max)}, lowest ${fmtPrice(min)}.">
        ${grid}
        <line class="axis" x1="${L}" x2="${L}" y1="${T}" y2="${T + ph}"/>
        <line class="axis" x1="${L}" x2="${W - R}" y1="${T + ph}" y2="${T + ph}"/>
        ${xlabs}
        <path class="area" d="${area}" fill="${col}"/>
        <path class="line" d="${line}" stroke="${col}" pathLength="100"/>
        <circle cx="${X(iMax)}" cy="${Y(max)}" r="6" fill="#fff" stroke="${col}" stroke-width="3"/>
        <text class="minmax" x="${clampX(X(iMax))}" y="${Math.max(16, Y(max) - 14)}" text-anchor="middle" fill="#0a8a55">High ${fmtPrice(max)}</text>
        <circle cx="${X(iMin)}" cy="${Y(min)}" r="6" fill="#fff" stroke="${col}" stroke-width="3"/>
        <text class="minmax" x="${clampX(X(iMin))}" y="${Math.min(T + ph - 8, Y(min) + 26)}" text-anchor="middle" fill="#d92d20">Low ${fmtPrice(min)}</text>
        <circle cx="${X(0)}" cy="${Y(spark[0])}" r="5.5" fill="#fff" stroke="${col}" stroke-width="3"/>
        <circle cx="${X(spark.length - 1)}" cy="${Y(spark[spark.length - 1])}" r="7" fill="${col}" stroke="#fff" stroke-width="3"/>
        <g id="chartcross" style="display:none">
          <line class="cross" id="crossline" y1="${T}" y2="${T + ph}"/>
          <circle class="hoverdot" id="crossdot" r="8" fill="${col}"/>
        </g>
      </svg>
      <div class="charttip" id="charttip" style="display:none"></div>
    </div>
    <div class="chartfoot">
      <span>Started <b>${fmtPrice(spark[0])}</b></span>
      <span>Now <b>${fmtPrice(spark[spark.length - 1])}</b></span>
      <span>Highest <b>${fmtPrice(max)}</b></span>
      <span>Lowest <b>${fmtPrice(min)}</b></span>
    </div>
  </div>`;
}
function bindPriceChart(spark) {
  const svg = $('#pricechart'); if (!svg) return;
  const W = 760, H = 300, L = 78, R = 24, T = 30, B = 44;
  const pw = W - L - R, ph = H - T - B;
  const min = Math.min(...spark), max = Math.max(...spark);
  const pad = (max - min) * 0.12 || max * 0.02 || 1;
  const lo = min - pad, hi = max + pad, span = hi - lo || 1;
  const X = (i) => L + (i / (spark.length - 1)) * pw;
  const Y = (v) => T + (1 - (v - lo) / span) * ph;
  const when = (i) => {
    const days = (1 - i / (spark.length - 1)) * 7;
    if (days < 0.08) return 'Now';
    if (days < 1) return 'Less than a day ago';
    return `About ${days.toFixed(days % 1 ? 1 : 0)} days ago`;
  };
  const cross = $('#chartcross'), line = $('#crossline'), dot = $('#crossdot'), tip = $('#charttip');
  const move = (e) => {
    const r = svg.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width * W;
    const i = Math.max(0, Math.min(spark.length - 1,
      Math.round((x - L) / pw * (spark.length - 1))));
    cross.style.display = '';
    line.setAttribute('x1', X(i)); line.setAttribute('x2', X(i));
    dot.setAttribute('cx', X(i)); dot.setAttribute('cy', Y(spark[i]));
    tip.style.display = '';
    tip.classList.toggle('below', Y(spark[i]) / H < 0.38);
    tip.style.left = Math.max(12, Math.min(88, X(i) / W * 100)) + '%';
    tip.style.top = (Y(spark[i]) / H * 100) + '%';
    tip.innerHTML = `<b>${fmtPrice(spark[i])}</b><br><span>${when(i)}</span>`;
  };
  svg.addEventListener('pointermove', move);
  svg.addEventListener('pointerdown', move);
  svg.addEventListener('pointerleave', () => {
    cross.style.display = 'none'; tip.style.display = 'none';
  });
}
function openToken(id) {
  const t = byId.get(id) || (() => { const c = marketById.get(id); return c ? enrich(c) : null; })();
  if (!t) return;
  closeModal();
  const spark = (t.sparkline || []).filter((v) => isFinite(v));
  const sparkNode = spark.length > 1 ? priceChartHtml(t, spark)
    : `<div class="sparkbox"><div class="charthead"><div>
        <h4>Price, last 7 days</h4>
        <p>No 7 day price line was captured for this token, so there is no chart to read. The numbers above still come from CoinGecko.</p>
      </div></div></div>`;
  const mstat = (icon, label, value, sub) => `<div class="mstat">
    <div class="mlabel">${ic(icon, 16)}${label}</div>
    <div class="mvalue">${value}</div><p class="msub">${sub}</p></div>`;
  const meter = (label, val, color, help, scale, risk) => `<div class="meter ${risk ? 'risk' : ''}">
    <div class="mrow"><span>${label}</span><span><b>${val}</b> <small>/ 100</small></span></div>
    <div class="track" role="img" aria-label="${label} ${val} out of 100">
      <div class="fill" style="width:${val}%;background:${color}"></div></div>
    <div class="mscale" aria-hidden="true">
      ${scale.map(([at, text]) => `<span style="left:${at}%">${text}</span>`).join('')}
      ${scale.map(([at]) => `<i style="left:${at}%"></i>`).join('')}
    </div>
    <p class="mhelp">${help}</p></div>`;
  const verdict = t.tier.key === 'abyss' ? 'Only put in money you can afford to lose. Selling may be hard.'
    : t.tier.key === 'shelf' ? 'Trading here is active enough for bigger orders. Still check the risk score first.'
    : 'You can trade it now, but trading can dry up fast. Check trading speed before buying more.';
  const overlay = document.createElement('div');
  overlay.className = 'overlay'; overlay.id = 'overlay';
  overlay.innerHTML = `<div class="modal" role="dialog" aria-modal="true" aria-label="${esc(t.name)} detail" tabindex="-1">
    <div class="modalhead">${tile(t)}
      <div class="mheadmain" style="min-width:0"><h3>${esc(t.name)}</h3>
        <div class="mmeta"><span>${esc(t.symbol.toUpperCase())} · ${t.market_cap_rank ? 'Rank among all coins: ' + t.market_cap_rank : 'Rank among all coins: not listed'}</span>${tierBadge(t)}</div>
        <div class="mmeta">${TIER_PLAIN[t.tier.key]}</div></div>
      <div class="mheadprice"><small>Price now</small><b>${fmtPrice(t.current_price)}</b>
        <span class="${pctCls(t.change24h)}">${fmtPct(t.change24h)} in 24 hours</span></div>
      <button type="button" class="closebtn" id="modalclose" aria-label="Close token detail">${ic('close', 24)}</button>
    </div>
    <div class="mstats">
      ${mstat('coins', 'Price', fmtPrice(t.current_price), 'Price of one coin now.')}
      ${mstat('pulse', '24h change', `<span class="${pctCls(t.change24h)}">${fmtPct(t.change24h)}</span>`, 'Price move in one day.')}
      ${mstat('chart', '7d change', t.change7d == null ? 'Not listed' : `<span class="${pctCls(t.change7d)}">${fmtPct(t.change7d)}</span>`, 'Price move in one week.')}
      ${mstat('chart', '30d change', t.change30d == null ? 'Not listed' : `<span class="${pctCls(t.change30d)}">${fmtPct(t.change30d)}</span>`, 'Price move in one month.')}
      ${mstat('layers', 'Market cap', fmtUsd(t.market_cap), 'Value of all coins together.')}
      ${mstat('turnover', '24h volume', fmtUsd(t.total_volume), 'Money traded in one day.')}
      ${mstat('refresh', 'Trading speed', (t.turnover * 100).toFixed(1) + '%', 'Share of total value traded daily.')}
      ${mstat('abyss', 'Below highest price ever', t.ath_change_percentage == null ? 'Not listed' : Math.abs(t.ath_change_percentage).toFixed(1) + '%', 'Fall from the best price ever.')}
    </div>
    <div class="meters">
      ${meter('Survival score', t.survival, TIER_COLORS[t.tier.key],
        'Higher is safer. It asks whether this token can keep trading tomorrow. The coloured zones are the four groups, from the abyss on the left to the shelf on the right.',
        [[0, '0 Abyss'], [32, '32 Deep'], [48, '48 Slope'], [65, '65 Shelf'], [100, '100']])}
      ${meter('Risk score', t.risk, '#d92d20',
        'Higher is riskier. It asks how hard this token can hurt you today. Left is calmer. Right is wilder.',
        [[0, '0 Calmer'], [34, '34'], [67, '67 Wilder'], [100, '100']], true)}
    </div>
    ${sparkNode}
    <p class="verdict"><b>${esc(t.tier.label)}.</b> ${esc(t.tier.blurb)}. Survival ${t.survival} with risk ${t.risk}, on ${(t.turnover * 100).toFixed(1)}% trading speed each day. ${verdict}</p>
    ${t.mint ? `<div class="mintrow">
      <span class="mlabel">${ic('wallet', 16)}Token address</span>
      <code>${esc(t.mint)}</code>
      <button type="button" class="btn" id="modalcopy">${ic('copy', 20)}<span id="copylabel">Copy address</span></button>
    </div>` : ''}
    <div class="cta">
      <button type="button" class="btn primary" id="modalback">${ic('check', 20)}Back to the radar</button>
    </div>
  </div>`;
  document.body.appendChild(overlay);
  document.body.style.overflow = 'hidden';
  overlay.addEventListener('click', (e) => { if (e.target === overlay) closeModal(); });
  $('#modalclose').addEventListener('click', closeModal);
  $('#modalback').addEventListener('click', closeModal);
  const copyBtn = $('#modalcopy');
  if (copyBtn) copyBtn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(t.mint);
      $('#copylabel').textContent = 'Token address copied';
      copyBtn.classList.add('copied');
    } catch { $('#copylabel').textContent = 'Copy failed. Select the address above.'; }
  });
  if (spark.length > 1) bindPriceChart(spark);
  overlay.querySelector('.modal').focus({ preventScroll: true });
  hideTip();
}
function closeModal() {
  const o = $('#overlay');
  if (o) o.remove();
  document.body.style.overflow = '';
}

/* ---------- shell and render ---------- */
const VIEWS = [['overview', 'The Deep', 'deep'], ['explorer', 'Token Explorer', 'explorer'],
  ['wallet', 'Wallet Check', 'wallet'], ['method', 'How it works', 'method']];
function shellHtml() {
  return `<header class="top">
      <div class="logo" aria-hidden="true"><i></i><b></b></div>
      <div><div class="wordmark">Long Tail <em>Radar</em></div>
      <p class="tagline">Which Solana long tail tokens survive? One radar screen for everything outside the top 100.</p></div>
      <span class="badge"><i aria-hidden="true"></i>DEMO SNAPSHOT · 14 Dec 2026, 21:41 WIB · not live</span>
    </header>
    <nav class="tabs" role="tablist" aria-label="Screens">
      ${VIEWS.map(([v, label, icon]) => `<button type="button" role="tab" data-view="${v}"
        aria-selected="${state.view === v}" class="tab ${state.view === v ? 'active' : ''}">${ic(icon, 20)}<span>${label}</span></button>`).join('')}
    </nav>
    <main id="screen"></main>
    <footer>Long Tail Radar. Snapshot data from the CoinGecko API, captured 14 Dec 2026 at 21:41 WIB (UTC+7). Token logos shown for identification, source CoinGecko.<br>
    Survival and risk scores are explained in How it works. Not financial advice.</footer>
    <div class="tooltip hidden" id="tooltip" role="tooltip"></div>`;
}
function countUp() {
  if (RM) return;
  $$('[data-count]').forEach((el) => {
    const target = Number(el.dataset.count), fmt = el.dataset.fmt;
    const t0 = performance.now(), dur = 950;
    const step = (now) => {
      const p = Math.min(1, (now - t0) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      const v = target * eased;
      el.textContent = fmt === 'usd' ? fmtUsd(v) : Math.round(v).toLocaleString('en-US');
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}
function render() {
  const screen = $('#screen');
  $$('.tab').forEach((b) => {
    b.classList.toggle('active', b.dataset.view === state.view);
    b.setAttribute('aria-selected', b.dataset.view === state.view);
  });
  if (state.view === 'overview') { screen.innerHTML = overviewHtml(); initRadar(); countUp(); }
  else if (state.view === 'explorer') screen.innerHTML = explorerHtml();
  else if (state.view === 'wallet') screen.innerHTML = walletHtml();
  else screen.innerHTML = methodHtml();
  bindDynamic();
}
function goto(view) {
  state.view = view;
  render();
  window.scrollTo({ top: 0, behavior: RM ? 'auto' : 'smooth' });
}

/* ---------- tooltip ---------- */
function hideTip() { const tip = $('#tooltip'); if (tip) tip.classList.add('hidden'); }
function bindTips() {
  $$('[data-tip]').forEach((el) => {
    if (el.dataset.tipBound) return;
    el.dataset.tipBound = '1';
    const show = (x, y) => {
      const tip = $('#tooltip'); if (!tip) return;
      tip.innerHTML = el.dataset.tip;
      tip.style.left = Math.min(x + 16, window.innerWidth - 296) + 'px';
      tip.style.top = Math.min(y + 16, window.innerHeight - 130) + 'px';
      tip.classList.remove('hidden');
    };
    el.addEventListener('mouseenter', (e) => show(e.clientX, e.clientY));
    el.addEventListener('mousemove', (e) => show(e.clientX, e.clientY));
    el.addEventListener('mouseleave', hideTip);
    el.addEventListener('focus', () => { const r = el.getBoundingClientRect(); show(r.left, Math.max(0, r.top - 136)); });
    el.addEventListener('blur', hideTip);
  });
}

/* ---------- events ---------- */
function bindDynamic() {
  $$('[data-open]').forEach((el) => {
    if (el.dataset.bound) return;
    el.dataset.bound = '1';
    el.addEventListener('click', () => openToken(el.dataset.open));
  });
  $$('[data-goto]').forEach((el) => {
    if (el.dataset.bound) return;
    el.dataset.bound = '1';
    el.addEventListener('click', () => goto(el.dataset.goto));
  });
  $$('[data-tier]').forEach((el) => {
    if (el.dataset.bound) return;
    el.dataset.bound = '1';
    el.addEventListener('click', () => { state.tierFilter = el.dataset.tier; state.shown = 60; goto('explorer'); });
  });
  const radarForm = $('#radarform');
  if (radarForm && !radarForm.dataset.bound) {
    radarForm.dataset.bound = '1';
    radarForm.addEventListener('submit', (e) => { e.preventDefault(); findOnRadar(); });
  }
  const tw = $('#tw'), tl = $('#tl');
  if (tw && !tw.dataset.bound) {
    tw.dataset.bound = '1'; tl.dataset.bound = '1';
    const setMovers = (m) => {
      state.movers = m;
      tw.classList.toggle('on', m === 'winners'); tl.classList.toggle('on', m === 'losers');
      tw.setAttribute('aria-pressed', m === 'winners'); tl.setAttribute('aria-pressed', m === 'losers');
      $('#movers').innerHTML = (m === 'winners' ? winners : losers).map(moverRow).join('');
      bindDynamic();
    };
    tw.addEventListener('click', () => setMovers('winners'));
    tl.addEventListener('click', () => setMovers('losers'));
  }
  const search = $('#search');
  if (search && !search.dataset.bound) {
    search.dataset.bound = '1';
    search.addEventListener('input', () => { state.query = search.value; state.shown = 60; refreshExplorerList(); });
    search.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); const rows = explorerRows(); if (rows.length) openToken(rows[0].id); }
    });
  }
  const sortSel = $('#sortsel');
  if (sortSel && !sortSel.dataset.bound) {
    sortSel.dataset.bound = '1';
    sortSel.addEventListener('change', () => { state.sortKey = sortSel.value; state.shown = 60; refreshExplorerList(); });
  }
  const sortDir = $('#sortdir');
  if (sortDir && !sortDir.dataset.bound) {
    sortDir.dataset.bound = '1';
    sortDir.addEventListener('click', () => {
      state.sortDir = -state.sortDir; state.shown = 60;
      sortDir.innerHTML = ic('sort', 20) + (state.sortDir === 1 ? 'High first' : 'Low first');
      refreshExplorerList();
    });
  }
  $$('[data-filter]').forEach((el) => {
    if (el.dataset.bound) return;
    el.dataset.bound = '1';
    el.addEventListener('click', () => {
      state.tierFilter = el.dataset.filter; state.shown = 60;
      $$('[data-filter]').forEach((b) => {
        b.classList.toggle('active', b.dataset.filter === state.tierFilter);
        b.setAttribute('aria-pressed', b.dataset.filter === state.tierFilter);
      });
      refreshExplorerList();
    });
  });
  const loadMore = $('#loadmore');
  if (loadMore && !loadMore.dataset.bound) {
    loadMore.dataset.bound = '1';
    loadMore.addEventListener('click', () => { state.shown += 60; refreshExplorerList(); });
  }
  const clearSearch = $('#clearsearch');
  if (clearSearch && !clearSearch.dataset.bound) {
    clearSearch.dataset.bound = '1';
    clearSearch.addEventListener('click', () => {
      state.query = ''; state.tierFilter = 'all'; state.shown = 60; render();
    });
  }
  const walletForm = $('#walletform');
  if (walletForm && !walletForm.dataset.bound) {
    walletForm.dataset.bound = '1';
    walletForm.addEventListener('submit', (e) => { e.preventDefault(); checkWallet($('#walletaddr').value); });
    $('#walletexample').addEventListener('click', () => checkWallet(EXAMPLE_ADDR));
    $('#walletclear').addEventListener('click', () => {
      state.walletAddr = ''; state.walletResult = null; state.walletError = '';
      const input = $('#walletaddr'); if (input) input.value = '';
      refreshWallet();
    });
  }
  const retry = $('#walletretry');
  if (retry && !retry.dataset.bound) {
    retry.dataset.bound = '1';
    retry.addEventListener('click', () => checkWallet(state.walletAddr));
  }
  bindTips();
}
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { closeModal(); hideTip(); }
});
document.getElementById('app').innerHTML = shellHtml();
$$('.tab').forEach((b) => b.addEventListener('click', () => goto(b.dataset.view)));
render();
