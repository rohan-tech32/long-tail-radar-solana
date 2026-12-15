'use client';

/* Long Tail Radar. Radar console (v6).
   Approved direction: a real radar scope is the hero. Warm paper
   ground, white cards, one dark green scope, orange accent. Neat,
   plain language, readable text first. Market data comes from
   /api/market (CoinGecko, server side key). Wallet reads go through
   /api/wallet (Solana mainnet RPC, read only). Snapshot mode is
   always labelled with its capture time. */

import { useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
// @ts-ignore plain JS scoring module, unit tested
import { isLongTail, enrich, winnersLosers, rotationRows } from '@/lib/scoring.mjs';
import logoManifest from '@/lib/logo-manifest.json';
/* Real CoinGecko token logos, fetched at build time into public/logos
   (scripts/fetch-logos.py) so they render offline. Letter tiles are
   only the fallback behind a missing or failed logo. Token logos are
   third party marks shown for identification. Source: CoinGecko. */
const LOGO_SET = new Set<string>(logoManifest as string[]);
const logoSrc = (t: any) => t && LOGO_SET.has(t.id) ? `/logos/${t.id}.webp` : (t?.image || '');

/* ---------- formatting ---------- */
const fmtUsd = (v: any) => { if (v == null || !isFinite(v)) return 'Not listed'; const a = Math.abs(v);
  if (a >= 1e9) return '$' + (v / 1e9).toFixed(2) + 'B'; if (a >= 1e6) return '$' + (v / 1e6).toFixed(1) + 'M';
  if (a >= 1e3) return '$' + (v / 1e3).toFixed(1) + 'K'; return '$' + v.toFixed(2); };
const fmtPrice = (v: any) => { if (v == null || !isFinite(v)) return 'Not listed';
  if (v >= 10000) return fmtUsd(v);
  if (v >= 100) return '$' + v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (v >= 1) return '$' + v.toFixed(2); if (v >= 0.01) return '$' + v.toFixed(4); return '$' + v.toPrecision(3); };
const fmtPct = (v: any, d = 1) => { if (v == null || !isFinite(v)) return 'Not listed';
  const r = Number(v.toFixed(d)); if (r === 0) return (0).toFixed(d) + '%';
  return (r > 0 ? '+' : '') + r.toFixed(d) + '%'; };
const pctCls = (v: any) => v == null ? 'flat' : Number(v.toFixed(1)) > 0 ? 'up' : Number(v.toFixed(1)) < 0 ? 'dn' : 'flat';
const plural = (n: number, one: string, many: string) => n === 1 ? one : many;
const TIER_COLORS: Record<string, string> = { shelf: '#0a8a55', slope: '#1293b8', deep: '#e8a100', abyss: '#e5482e' };
const TIER_ORDER = ['shelf', 'slope', 'deep', 'abyss'] as const;
const TIER_PLAIN: Record<string, string> = {
  shelf: 'Safest group. Lots of trading, easy to sell.',
  slope: 'Still easy to trade. Watch for falls.',
  deep: 'Little trading. Prices swing a lot.',
  abyss: 'Least trading. Hard to sell.',
};
const EXAMPLE_ADDR = 'HN7cABqLq46Es1jh92dQQisAq662SmxELLLsHHe4YWrH';
const BASE58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

/* ---------- icons: hand drawn set, every icon animated in CSS ---------- */
const P: Record<string, React.ReactNode> = {
  deep: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="4.5" /><path d="M12 12 18.5 5.5" stroke="#37e0a0" /><circle cx="16" cy="15" r="1.5" fill="currentColor" stroke="none" /></>,
  explorer: <><circle cx="10.5" cy="10.5" r="6.5" /><path d="M15.5 15.5 21 21" /><circle cx="10.5" cy="10.5" r="1.6" fill="currentColor" stroke="none" /></>,
  wallet: <><rect x="3" y="6" width="18" height="13" rx="3" /><path d="M3 10h18" /><circle cx="17" cy="15" r="1.6" fill="currentColor" stroke="none" /></>,
  method: <><path d="M10 3h4M11 3v6L5.5 18a2.4 2.4 0 0 0 2.1 3h8.8a2.4 2.4 0 0 0 2.1-3L13 9V3" /><path d="M8 15h8" stroke="#f2540a" /><circle cx="11" cy="18" r="1.2" fill="currentColor" stroke="none" /></>,
  shelf: <><path d="M3 17h18M5 17v-4h6l3 4M14 9h7M17.5 5v4" /></>,
  slope: <><path d="M3 6h7l11 12H3z" /><path d="M14 12l2.5 2.5" /></>,
  deepwater: <><path d="M2 9c2.5-2.4 5-2.4 7.5 0s5 2.4 7.5 0 3.5-1.8 5-.6M2 15c2.5-2.4 5-2.4 7.5 0s5 2.4 7.5 0 3.5-1.8 5-.6" /></>,
  abyss: <><path d="M12 3v12M6 10l6 6 6-6M5 21h14" /></>,
  coins: <><ellipse cx="9" cy="6" rx="6" ry="3" /><path d="M3 6v6c0 1.7 2.7 3 6 3s6-1.3 6-3V6M3 12v6c0 1.7 2.7 3 6 3s6-1.3 6-3v-6" /><path d="M17.5 9.5 21 13M21 9.5l-3.5 3.5" /></>,
  pulse: <><path d="M2 12h5l2.5-7 4 14 2.5-7h6" /></>,
  flag: <><path d="M5 21V4M5 4h12l-2.5 4L17 12H5" /></>,
  anchor: <><circle cx="12" cy="5" r="2.4" /><path d="M12 7.5V21M5 13H2a10 10 0 0 0 20 0h-3M5 13l-1.5-3M5 13l3-1.5M19 13l1.5-3M19 13l-3-1.5" /></>,
  turnover: <><path d="M20 12a8 8 0 1 1-2.3-5.6M20 3v5h-5" /></>,
  search: <><circle cx="10.5" cy="10.5" r="6.5" /><path d="M15.5 15.5 21 21" /></>,
  close: <><path d="M5 5l14 14M19 5 5 19" /></>,
  arrow: <><path d="M3 12h16M13 5l7 7-7 7" /></>,
  check: <><path d="M4 12.5 9.5 18 20 6" /></>,
  alert: <><path d="M12 3 22 20H2z" /><path d="M12 10v5" /><circle cx="12" cy="17.6" r="1.2" fill="currentColor" stroke="none" /></>,
  copy: <><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3" /></>,
  game: <><rect x="2.5" y="7" width="19" height="11" rx="5" /><path d="M8 11v4M6 13h4" /><circle cx="15.5" cy="11.5" r="1.2" fill="currentColor" stroke="none" /><circle cx="18" cy="14.5" r="1.2" fill="currentColor" stroke="none" /></>,
  ai: <><rect x="7" y="7" width="10" height="10" rx="2" /><path d="M12 2v5M12 17v5M2 12h5M17 12h5M5 5l3 3M19 5l-3 3M5 19l3-3M19 19l-3-3" /></>,
  meme: <><circle cx="12" cy="12" r="9" /><circle cx="8.5" cy="10" r="1.3" fill="currentColor" stroke="none" /><circle cx="15.5" cy="10" r="1.3" fill="currentColor" stroke="none" /><path d="M7.5 15.5c1.4 1.8 3 2.6 4.5 2.6s3.1-.8 4.5-2.6" /></>,
  depin: <><circle cx="12" cy="5" r="2.6" /><circle cx="5" cy="19" r="2.6" /><circle cx="19" cy="19" r="2.6" /><path d="M11 7.2 6.2 16.6M13 7.2l4.8 9.4M7.6 19h8.8" /></>,
  solana: <><path d="M6 5h13l-3 4H3zM6 10.5h13l-3 4H3zM6 16h13l-3 4H3z" /></>,
  chart: <><path d="M3 3v18h18" /><path d="M7 15l4-5 3.5 3L19 7" /></>,
  shield: <><path d="M12 3l8 3v6c0 5-3.4 7.7-8 9-4.6-1.3-8-4-8-9V6z" /><path d="M8.5 12l2.5 2.5 4.5-5" /></>,
  scale: <><path d="M12 3v18M6 21h12M12 6H5m7 0h7M5 6l-2.5 6a3.6 3.6 0 0 0 5 0zM19 6l-2.5 6a3.6 3.6 0 0 0 5 0z" /></>,
  eye: <><path d="M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12z" /><circle cx="12" cy="12" r="3.2" /></>,
  layers: <><path d="M12 3 22 8.5 12 14 2 8.5z" /><path d="M2 13.5 12 19l10-5.5" /></>,
  refresh: <><path d="M20 12a8 8 0 1 1-2.3-5.6M20 3v5h-5" /></>,
  sort: <><path d="M7 4v13M3.5 13.5 7 17l3.5-3.5M17 20V7M13.5 10.5 17 7l3.5 3.5" /></>,
};
const Ic = ({ name, size = 22 }: { name: string; size?: number }) => (
  <span className="ic" data-icon={name} style={{ width: size, height: size }} aria-hidden="true">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3"
      strokeLinecap="round" strokeLinejoin="round">{P[name] || P.chart}</svg>
  </span>
);
const tierIcon: Record<string, string> = { shelf: 'shelf', slope: 'slope', deep: 'deepwater', abyss: 'abyss' };
function catIcon(name: string) {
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
const Tile = ({ t }: { t: any }) => {
  const [failed, setFailed] = useState(false);
  const src = logoSrc(t);
  return (
    <span className="tile" aria-hidden="true">
      <span className="tletters">{(t.symbol || '?').slice(0, 2).toUpperCase()}</span>
      {src && !failed && <img src={src} alt="" loading="eager" onError={() => setFailed(true)} />}
    </span>
  );
};
const TierBadge = ({ t }: { t: any }) => (
  <span className={`tierbadge ${t.tier.key}`}><Ic name={tierIcon[t.tier.key]} size={14} />{t.tier.label}</span>
);
function CountNum({ value, fmt }: { value: number; fmt?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const show = (v: number) => { el.textContent = fmt === 'usd' ? fmtUsd(v) : Math.round(v).toLocaleString('en-US'); };
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { show(value); return; }
    const obj = { v: 0 };
    const tween = gsap.to(obj, { v: value, duration: 0.95, ease: 'power3.out', onUpdate: () => show(obj.v) });
    return () => { tween.kill(); };
  }, [value, fmt]);
  return <span className="knum" ref={ref}>{fmt === 'usd' ? fmtUsd(value) : value.toLocaleString('en-US')}</span>;
}

/* ---------- radar scope ----------
   Radius comes from survival score: center is safest, edge is the
   abyss. Angle is risk order: lowest risk at the top (0 degrees),
   then clockwise to highest risk. Blip size follows 24h volume.
   Color shows the tier. The sweep lights blips as it passes. */
function radarPos(t: any, rank: number, total: number) {
  const r = (1 - (Math.max(8, Math.min(100, t.survival)) - 8) / 92) * 0.46;
  const a = (rank / total) * Math.PI * 2 - Math.PI / 2;
  return { x: 50 + Math.cos(a) * r * 100, y: 50 + Math.sin(a) * r * 100, angle: rank / total * Math.PI * 2 };
}
function drawScope(cv: HTMLCanvasElement) {
  const x = cv.getContext('2d'); if (!x) return;
  const S = cv.width, C = S / 2, R = C - 16;
  x.clearRect(0, 0, S, S);
  const g = x.createRadialGradient(C, C, 40, C, C, C);
  g.addColorStop(0, '#11473f'); g.addColorStop(0.7, '#0b2e2a'); g.addColorStop(1, '#07211e');
  x.fillStyle = g; x.beginPath(); x.arc(C, C, C - 4, 0, 7); x.fill();
  /* tier rings at the survival cutoffs 65, 48, 32, plus the outer rim */
  const rings: [number, string][] = [[65, '#0a8a55'], [48, '#1293b8'], [32, '#e8a100'], [8, '#e5482e']];
  rings.forEach(([s, col]) => {
    const r = (1 - (s - 8) / 92) * 0.92 * R + 0.04 * R;
    x.beginPath(); x.arc(C, C, r, 0, 7);
    x.strokeStyle = col; x.globalAlpha = 0.8; x.lineWidth = 3; x.stroke(); x.globalAlpha = 1;
  });
  /* faint inner guide rings */
  x.strokeStyle = 'rgba(159,216,196,.16)'; x.lineWidth = 2;
  [0.25, 0.5, 0.75].forEach(f => { x.beginPath(); x.arc(C, C, R * f, 0, 7); x.stroke(); });
  /* bearing lines every 30 degrees */
  x.strokeStyle = 'rgba(159,216,196,.28)';
  for (let d = 0; d < 360; d += 30) {
    const a = d * Math.PI / 180;
    x.beginPath();
    x.moveTo(C + Math.cos(a) * 34, C + Math.sin(a) * 34);
    x.lineTo(C + Math.cos(a) * R, C + Math.sin(a) * R);
    x.stroke();
  }
  /* degree ticks every 10 degrees on the rim */
  x.strokeStyle = 'rgba(234,255,245,.55)'; x.lineWidth = 2.5;
  for (let d = 0; d < 360; d += 10) {
    const a = d * Math.PI / 180, len = d % 90 === 0 ? 22 : d % 30 === 0 ? 15 : 9;
    x.beginPath();
    x.moveTo(C + Math.cos(a) * (R - len), C + Math.sin(a) * (R - len));
    x.lineTo(C + Math.cos(a) * R, C + Math.sin(a) * R);
    x.stroke();
  }
  /* degree labels: 0 at top, clockwise */
  x.fillStyle = '#9fd8c4'; x.font = '700 30px Inter,system-ui,sans-serif';
  x.textAlign = 'center'; x.textBaseline = 'middle';
  ([[0, '0'], [90, '90'], [180, '180'], [270, '270']] as [number, string][]).forEach(([d, s]) => {
    const a = (d - 90) * Math.PI / 180;
    x.fillText(s, C + Math.cos(a) * (R - 44), C + Math.sin(a) * (R - 44));
  });
  x.fillStyle = '#ffffff'; x.beginPath(); x.arc(C, C, 9, 0, 7); x.fill();
}
function RadarScope({ tokens, topByVol, selectedId, pulseId, onPick, tipProps }: any) {
  const scopeRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const blipRefs = useRef(new Map<string, HTMLButtonElement>());
  const [labels, setLabels] = useState<{ id: string; sym: string; left: number; top: number; bx: number; by: number }[]>([]);
  const namedIds = useMemo(() => new Set(topByVol.slice(0, 10).map((t: any) => t.id)), [topByVol]);
  const placed: any[] = useMemo(() => {
    const byRisk = [...tokens].sort((a: any, b: any) => a.risk - b.risk || b.total_volume - a.total_volume);
    const rankOf = new Map(byRisk.map((t: any, i: number) => [t.id, i]));
    return tokens.map((t: any) => ({ t, ...radarPos(t, rankOf.get(t.id) || 0, tokens.length) }));
  }, [tokens]);
  const maxLog = useMemo(() => Math.max(...tokens.map((t: any) => Math.log10(Math.max(t.total_volume, 1)))), [tokens]);
  const blipSize = (t: any) => Math.max(5, Math.min(26,
    4 + Math.log10(Math.max(t.total_volume, 1) / 1e5) * 5.2));

  useEffect(() => { if (canvasRef.current) drawScope(canvasRef.current); }, [tokens]);

  /* top volume labels with anti collision placement */
  useEffect(() => {
    const place = () => {
      const el = scopeRef.current; if (!el) return;
      const W = el.clientWidth; if (!W) return;
      const count = W < 460 ? 6 : 10;
      const boxes: { x: number; y: number; w: number; h: number }[] = [];
      const out: { id: string; sym: string; left: number; top: number; bx: number; by: number }[] = [];
      const byId = new Map(placed.map((p: any) => [p.t.id, p]));
      /* every labelled blip is an obstacle: a label may never cover one,
         so each label visibly belongs to a blip the eye can find */
      const named = topByVol.slice(0, count)
        .map((t: any) => byId.get(t.id)).filter(Boolean)
        .map((p: any) => ({ x: p.x / 100 * W, y: p.y / 100 * W, r: blipSize(p.t) / 2 + 4 }));
      for (const t of topByVol.slice(0, count)) {
        const p = byId.get(t.id); if (!p) continue;
        const bx = p.x / 100 * W, by = p.y / 100 * W;
        const sym = t.symbol.toUpperCase();
        const w = sym.length * 7.6 + 20, h = 23;
        const tries: [number, number][] = [];
        for (const dist of [24, 36, 50, 66, 84]) {
          for (let k = 0; k < 16; k++) {
            const a = (k / 16) * Math.PI * 2 - Math.PI / 2;
            tries.push([bx + Math.cos(a) * (dist + w / 4), by + Math.sin(a) * dist]);
          }
        }
        let chosen: [number, number] | null = null;
        for (const [cx, cy] of tries) {
          if (cx - w / 2 < 4 || cx + w / 2 > W - 4 || cy - h / 2 < 4 || cy + h / 2 > W - 4) continue;
          const hitLabel = boxes.some(b => Math.abs(b.x - cx) < (b.w + w) / 2 + 4 && Math.abs(b.y - cy) < h + 4);
          const hitBlip = named.some((n: any) =>
            Math.abs(n.x - cx) < w / 2 + n.r && Math.abs(n.y - cy) < h / 2 + n.r);
          if (!hitLabel && !hitBlip) { chosen = [cx, cy]; break; }
        }
        if (!chosen) continue; /* skip a label rather than overlap */
        boxes.push({ x: chosen[0], y: chosen[1], w, h });
        out.push({ id: t.id, sym, left: chosen[0] / W * 100, top: chosen[1] / W * 100, bx: p.x, by: p.y });
      }
      setLabels(out);
    };
    place();
    let timer: any;
    const onResize = () => { clearTimeout(timer); timer = setTimeout(place, 120); };
    window.addEventListener('resize', onResize);
    return () => { window.removeEventListener('resize', onResize); clearTimeout(timer); };
  }, [placed, topByVol]);

  /* sweep highlight: blips light as the sweep passes them */
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let raf = 0; const t0 = performance.now();
    const tick = (now: number) => {
      const ang = (((now - t0) / 7000) * Math.PI * 2) % (Math.PI * 2);
      for (const p of placed) {
        const el = blipRefs.current.get(p.t.id); if (!el) continue;
        const d = Math.abs(((ang - p.angle) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2));
        el.classList.toggle('hot', d < 0.22);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [placed]);

  return (
    <div className="scope" ref={scopeRef} role="group"
      aria-label={`Radar scope. ${tokens.length} tokens. Closer to the center is safer. Click a blip to inspect a token.`}>
      <canvas ref={canvasRef} width={1120} height={1120} aria-hidden="true" />
      <div className="sweepFx" aria-hidden="true"><i /></div>
      {placed.map(({ t, x, y }: any) => {
        const size = blipSize(t);
        return (
          <button type="button" key={t.id}
            ref={(el) => { if (el) blipRefs.current.set(t.id, el); else blipRefs.current.delete(t.id); }}
            className={`blip ${namedIds.has(t.id) ? 'named' : ''} ${selectedId === t.id ? 'sel' : ''} ${pulseId === t.id ? 'pulse' : ''}`}
            style={{ left: x + '%', top: y + '%', width: size, height: size, background: TIER_COLORS[t.tier.key] }}
            onClick={() => onPick(t)}
            aria-label={`Inspect ${t.name}. ${t.tier.label}. Survival ${t.survival}. Risk ${t.risk}.`}
            {...tipProps(`<img src="${logoSrc(t)}" alt=""><b>${t.name}</b> (${t.symbol.toUpperCase()})<br>${t.tier.label}. Survival ${t.survival}. Risk ${t.risk}.<br>Click to inspect.`)} />
        );
      })}
      <svg className="leaderSvg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        {labels.map(l => (
          <g key={l.id}>
            <line x1={l.left} y1={l.top} x2={l.bx} y2={l.by} />
            <circle cx={l.bx} cy={l.by} r={0.85} />
          </g>
        ))}
      </svg>
      {labels.map(l => (
        <button type="button" className="lab" key={l.id} style={{ left: l.left + '%', top: l.top + '%' }}
          aria-label={`Inspect ${l.sym}`}
          onClick={() => { const t = tokens.find((x: any) => x.id === l.id); if (t) onPick(t); }}>{l.sym}</button>
      ))}
    </div>
  );
}

type View = 'overview' | 'explorer' | 'wallet' | 'method';
const VIEWS: [View, string, string][] = [
  ['overview', 'The Deep', 'deep'], ['explorer', 'Token Explorer', 'explorer'],
  ['wallet', 'Wallet Check', 'wallet'], ['method', 'How it works', 'method'],
];

export default function Page() {
  const [view, setView] = useState<View>('overview');
  const [market, setMarket] = useState<any>(null);
  const [loadError, setLoadError] = useState('');
  const [movers, setMovers] = useState<'winners' | 'losers'>('winners');
  const [radarQuery, setRadarQuery] = useState('');
  const [radarMsg, setRadarMsg] = useState('');
  const [shake, setShake] = useState(false);
  const [picked, setPicked] = useState<any>(null);
  const [pulseId, setPulseId] = useState('');
  const [query, setQuery] = useState('');
  const [tierFilter, setTierFilter] = useState('all');
  const [sortKey, setSortKey] = useState('survival');
  const [sortDir, setSortDir] = useState(1);
  const [shown, setShown] = useState(60);
  const [selected, setSelected] = useState<any>(null);
  const [copied, setCopied] = useState('');
  const [walletInput, setWalletInput] = useState('');
  const [wallet, setWallet] = useState<any>(null);
  const [walletError, setWalletError] = useState('');
  const [walletErrorTitle, setWalletErrorTitle] = useState('Wallet check did not finish');
  const [walletBusy, setWalletBusy] = useState(false);
  const [walletStep, setWalletStep] = useState(1);
  const [tip, setTip] = useState<{ html: string; x: number; y: number } | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const detailRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch('/api/market').then(r => r.json()).then(setMarket)
      .catch(() => setLoadError('Could not reach the market data on this site. Reload the page to try again.'));
  }, []);

  useEffect(() => {
    if (!market || !rootRef.current) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const ctx = gsap.context(() => {
      gsap.fromTo('.screen > *', { y: 22, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.5, stagger: 0.06, ease: 'power3.out', clearProps: 'transform,opacity' });
    }, rootRef);
    return () => ctx.revert();
  }, [market, view]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { setSelected(null); setTip(null); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  useEffect(() => {
    document.body.style.overflow = selected ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [selected]);

  const tokens = useMemo(() => market ? market.markets.filter(isLongTail).map(enrich) : [], [market]);
  const tokenById = useMemo(() => new Map(tokens.map((t: any) => [t.id, t])), [tokens]);
  const d = useMemo(() => {
    if (!tokens.length) return null;
    const totalMcap = tokens.reduce((s: number, t: any) => s + t.market_cap, 0);
    const totalVol = tokens.reduce((s: number, t: any) => s + t.total_volume, 0);
    const byVol = [...tokens].sort((a: any, b: any) => b.total_volume - a.total_volume);
    const top10 = byVol.slice(0, 10);
    const tierCounts: Record<string, number> = { shelf: 0, slope: 0, deep: 0, abyss: 0 };
    tokens.forEach((t: any) => tierCounts[t.tier.key]++);
    const { winners, losers } = winnersLosers(tokens, 5);
    return {
      totalMcap, totalVol, byVol, top10, tierCounts, winners, losers,
      top10Share: top10.reduce((s: number, t: any) => s + t.total_volume, 0) / totalVol,
      greenShare: tokens.filter((t: any) => (t.change24h ?? 0) > 0).length / tokens.length,
      medianTurnover: [...tokens].sort((a: any, b: any) => a.turnover - b.turnover)[Math.floor(tokens.length / 2)].turnover,
      rotation: rotationRows(market?.categories || []),
    };
  }, [tokens, market]);

  /* default detail card: the most traded token, like the mockup */
  useEffect(() => { if (d && !picked) setPicked(d.top10[0]); }, [d, picked]);

  const explorerRows = useMemo(() => {
    let rows = tokens;
    if (tierFilter !== 'all') rows = rows.filter((t: any) => t.tier.key === tierFilter);
    const q = query.trim().toLowerCase();
    if (q) rows = rows.filter((t: any) => t.name.toLowerCase().includes(q) || t.symbol.toLowerCase().includes(q) || t.id.includes(q));
    rows = [...rows].sort((a: any, b: any) => sortDir * ((b[sortKey] ?? -Infinity) - (a[sortKey] ?? -Infinity)));
    if (q) {
      const rank = (t: any) => t.symbol.toLowerCase() === q ? 0 : t.name.toLowerCase().startsWith(q) ? 1 : t.symbol.toLowerCase().startsWith(q) ? 2 : 3;
      rows.sort((a: any, b: any) => rank(a) - rank(b));
    }
    return rows;
  }, [tokens, query, tierFilter, sortKey, sortDir]);

  const goto = (v: View) => { setView(v); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const openToken = (id: string) => {
    const t = tokenById.get(id) || (() => { const c = market?.markets.find((m: any) => m.id === id); return c ? enrich(c) : null; })();
    if (t) { setCopied(''); setTip(null); setSelected(t); }
  };
  const pickOnRadar = (t: any, scroll = false) => {
    setPicked(t); setRadarMsg(''); setPulseId(t.id);
    setTimeout(() => setPulseId(''), 2000);
    if (scroll) detailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };
  const findOnRadar = () => {
    const q = radarQuery.trim().toLowerCase();
    if (!q) {
      setShake(true); setTimeout(() => setShake(false), 450);
      setRadarMsg('Type a token name or symbol first, for example BONK or Raydium.');
      return;
    }
    const t = tokens.find((x: any) => x.symbol.toLowerCase() === q)
      || tokens.find((x: any) => x.name.toLowerCase().startsWith(q))
      || tokens.find((x: any) => x.symbol.toLowerCase().startsWith(q))
      || tokens.find((x: any) => x.name.toLowerCase().includes(q) || x.symbol.toLowerCase().includes(q));
    if (t) pickOnRadar(t, true);
    else {
      setShake(true); setTimeout(() => setShake(false), 450);
      setRadarMsg(`No token matches "${radarQuery.trim()}" in the ${tokens.length} token tail. Try a symbol like BONK, or open the Token Explorer to search everything.`);
    }
  };
  const tipProps = (html: string) => ({
    onMouseEnter: (e: any) => setTip({ html, x: Math.min(e.clientX + 16, window.innerWidth - 296), y: Math.min(e.clientY + 16, window.innerHeight - 130) }),
    onMouseMove: (e: any) => setTip({ html, x: Math.min(e.clientX + 16, window.innerWidth - 296), y: Math.min(e.clientY + 16, window.innerHeight - 130) }),
    onMouseLeave: () => setTip(null),
    onFocus: (e: any) => { const r = e.currentTarget.getBoundingClientRect(); setTip({ html, x: Math.min(r.left, window.innerWidth - 296), y: Math.max(10, r.top - 120) }); },
    onBlur: () => setTip(null),
  });

  async function checkWallet(address?: string) {
    const addr = (address ?? walletInput).trim();
    setWalletInput(addr);
    const fail = (title: string, msg: string) => { setWalletErrorTitle(title); setWalletError(msg); setWallet(null); };
    if (!addr) return fail('Paste an address first', 'Paste a Solana wallet address first. Or press the example button to see a public wallet checked.');
    if (/\s/.test(addr)) return fail('That address has spaces in it', 'That address has spaces in it. A Solana address has no spaces. Remove them and try again.');
    if (!BASE58.test(addr)) return fail('That is not a Solana address', 'That does not look like a Solana address. A Solana address is 32 to 44 letters and numbers, with no spaces. Check that you pasted the whole address, then try again.');
    setWalletBusy(true); setWalletError(''); setWallet(null); setWalletStep(1);
    const t1 = setTimeout(() => setWalletStep(2), 700);
    const t2 = setTimeout(() => setWalletStep(3), 1800);
    try {
      const res = await fetch('/api/wallet?address=' + encodeURIComponent(addr));
      const json = await res.json();
      if (!res.ok) fail('Wallet check did not finish', json.error || 'The wallet check failed. Wait a few seconds, then press Retry.');
      else setWallet(json);
    } catch {
      fail('Wallet check did not finish', 'This browser could not reach the wallet service on this site. Check the connection, then press Retry.');
    }
    clearTimeout(t1); clearTimeout(t2); setWalletBusy(false);
  }

  const live = market?.mode === 'live';
  const tierLabel = (k: string) => tokens.find((t: any) => t.tier.key === k)?.tier.label || k;
  const moverRow = (t: any) => (
    <button type="button" className="row" key={t.id} onClick={() => openToken(t.id)} aria-label={`Inspect ${t.name}`}>
      <Tile t={t} />
      <span><span className="rname2">{t.name}</span>
        <span className="rmeta"><span>{t.symbol.toUpperCase()} · Survival {t.survival} of 100 · Risk {t.risk} of 100</span></span></span>
      <span className={`rpct2 ${pctCls(t.change24h)}`}>{fmtPct(t.change24h)}</span>
    </button>
  );

  return (
    <div className="wrap" ref={rootRef}>
      <header className="top">
        <div className="logo" aria-hidden="true"><i /><b /></div>
        <div>
          <div className="wordmark">Long Tail <em>Radar</em></div>
          <p className="tagline">Which Solana long tail tokens survive? One radar screen for everything outside the top 100.</p>
        </div>
        <span className={`badge ${live ? 'live' : ''}`}><i aria-hidden="true" />
          {live ? 'LIVE COINGECKO DATA' : 'DEMO SNAPSHOT · 14 Dec 2026, 21:41 WIB · not live'}</span>
      </header>

      <nav className="tabs" role="tablist" aria-label="Screens">
        {VIEWS.map(([v, label, icon]) => (
          <button type="button" key={v} role="tab" aria-selected={view === v}
            className={`tab ${view === v ? 'active' : ''}`} onClick={() => goto(v)}>
            <Ic name={icon} size={20} /><span>{label}</span>
          </button>
        ))}
      </nav>

      <main>
        {!market && !loadError && (
          <section className="panel">
            <h2 className="ptitle"><Ic name="deep" size={30} />Warming up the radar</h2>
            <p className="psub">Loading Solana token data. If no CoinGecko key is set on the server, a clearly labelled demo snapshot loads instead of live data.</p>
            <div className="steps"><div className="step"><span className="spin" />Getting the market data.</div></div>
          </section>
        )}
        {loadError && (
          <div className="errorbox" role="alert"><p className="etitle"><Ic name="alert" size={28} />The radar did not load</p>
            <p>{loadError}</p>
            <button type="button" className="btn primary" onClick={() => window.location.reload()}><Ic name="refresh" />Reload the page</button></div>
        )}

        {market && d && view === 'overview' && (
          <div className="screen">
            <div>
              <form className="searchbar" onSubmit={e => { e.preventDefault(); findOnRadar(); }}>
                <input id="radarq" type="search" autoComplete="off" className={shake ? 'shake' : ''}
                  placeholder="Search a token, for example BONK"
                  aria-label="Search a token on the radar"
                  value={radarQuery} onChange={e => setRadarQuery(e.target.value)} />
                <button type="submit"><Ic name="search" size={20} />Find on radar</button>
              </form>
              <section className="hero">
                <div className="card scopeCard">
                  <div className="scopeHead"><h2>The radar</h2><p>{tokens.length} tokens on screen</p></div>
                  <RadarScope tokens={tokens} topByVol={d.top10}
                    selectedId={picked?.id} pulseId={pulseId}
                    onPick={(t: any) => { pickOnRadar(t); openToken(t.id); }} tipProps={tipProps} />
                  <div className="legend">
                    {TIER_ORDER.map(k => (
                      <button type="button" key={k}
                        onClick={() => { setTierFilter(k); setShown(60); goto('explorer'); }}
                        aria-label={`Show ${tierLabel(k)} tokens in the explorer`}>
                        <span className="dot" style={{ background: TIER_COLORS[k] }} />
                        {tierLabel(k)} · {d.tierCounts[k]}
                      </button>
                    ))}
                  </div>
                  <p className="how"><b>How to read it.</b> Closer to the center means safer to trade.
                    Further out means harder to sell and more risky. Around the circle, tokens run from lowest
                    risk at the top, clockwise to highest risk. Bigger blip means more money traded
                    today. Color shows the tier, from the continental shelf at the center to the
                    abyss at the edge. Click any dot to see the token.</p>
                  <p className="scopeNote"><b>Plain words.</b> The survival score asks whether a token can keep
                    trading tomorrow. The risk score asks how hard it can hurt you today. On a normal day, trading is about {(d.medianTurnover * 100).toFixed(1)}% of total value. Under about 2% a day,
                    selling gets hard and costly.</p>
                </div>

                <div className="card">
                  <p className="kicker">The headline · {tokens.length} long tail tokens charted</p>
                  <h1 className="headline"><span className="hlg">{Math.round(d.greenShare * 100)}% of the tail is green today.</span> But <span className="hlo">{Math.round(d.top10Share * 100)}% of all volume</span> sits in just 10 tokens.</h1>
                  <p className="why"><b>Why it matters.</b> Many tokens went up today. But the money is still in a few big tokens. Most small tokens are hard to buy and sell, even on a green day.</p>
                  <div className="startHere">
                    <b className="lead">Start here. Tap any dot on the radar.</b>
                    <p>Green dots near the center are safer. Red dots at the edge are risky. Tap one to see its scores, or check your own wallet.</p>
                    <div className="acts">
                      <button type="button" className="btn primary" onClick={() => goto('wallet')}><Ic name="wallet" size={20} />Check my wallet</button>
                      <button type="button" className="btn" onClick={() => { setTierFilter('shelf'); setShown(60); goto('explorer'); }}><Ic name="shelf" size={20} />See safest tokens</button>
                    </div>
                  </div>
                  <div className="kpis">
                    <div className="kpi"><small><Ic name="coins" size={17} />Total market cap</small>
                      <CountNum value={d.totalMcap} fmt="usd" /><p>{tokens.length} tokens outside the top 100.</p></div>
                    <div className="kpi"><small><Ic name="pulse" size={17} />Traded in 24 hours</small>
                      <CountNum value={d.totalVol} fmt="usd" /><p>How much money changed hands today.</p></div>
                    <div className="kpi"><small><Ic name="shelf" size={17} />On the shelf</small>
                      <CountNum value={d.tierCounts.shelf} /><p>Survival score 65 or higher. Easier to buy and sell.</p></div>
                    <div className="kpi"><small><Ic name="abyss" size={17} />In the abyss</small>
                      <CountNum value={d.tierCounts.abyss} /><p>Survival score under 32. Handle with care.</p></div>
                  </div>
                  <div className="detail" ref={detailRef} aria-live="polite">
                    {radarMsg ? (
                      <p className="hint"><b>Not found.</b> {radarMsg}</p>
                    ) : picked ? (
                      <>
                        <div className="row"><Tile t={picked} />
                          <div style={{ minWidth: 0 }}>
                            <h3>{picked.name}
                              <span className="pill" style={{ background: TIER_COLORS[picked.tier.key] }}>
                                <Ic name={tierIcon[picked.tier.key]} size={14} />{picked.tier.label}</span></h3>
                            <p className="meta">{picked.symbol.toUpperCase()} · market cap {fmtUsd(picked.market_cap)} · {TIER_PLAIN[picked.tier.key]}</p>
                          </div>
                        </div>
                        <div className="nums">
                          <div><b>{picked.survival}</b><span>Survival score</span></div>
                          <div><b>{picked.risk}</b><span>Risk score</span></div>
                          <div><b>{fmtUsd(picked.total_volume)}</b><span>24h volume</span></div>
                          <div><b className={pctCls(picked.change24h)}>{fmtPct(picked.change24h)}</b><span>24h move</span></div>
                        </div>
                        <div className="fullrow"><button type="button" className="btn fullbtn" onClick={() => openToken(picked.id)}>
                          Full detail<Ic name="arrow" size={18} /></button></div>
                      </>
                    ) : (
                      <p className="hint">Click a dot on the radar, or search a token above. You will see its survival score, risk score, trading volume and price move here.</p>
                    )}
                  </div>
                </div>
              </section>
            </div>

            <section className="grid2" style={{ marginTop: 0 }}>
              <div className="card">
                <h2 className="sec">Where the tokens sit</h2>
                <p className="desc">All tokens grouped by survival score. Wider means more tokens. The abyss group is the biggest. Click a group to see its tokens.</p>
                <div className="strip">
                  {TIER_ORDER.map(k => (
                    <button type="button" key={k} className={`seg seg-${k}`}
                      style={{ '--fill': TIER_COLORS[k], width: (d.tierCounts[k] / tokens.length * 100) + '%', color: k === 'deep' ? '#3a2a00' : '#fff' } as any}
                      onClick={() => { setTierFilter(k); setShown(60); goto('explorer'); }}
                      aria-label={`Show ${tierLabel(k)} tokens, ${d.tierCounts[k]} tokens`}>
                      <b>{d.tierCounts[k]}</b><small>{Math.round(d.tierCounts[k] / tokens.length * 100)}%</small>
                    </button>
                  ))}
                </div>
                <div className="stripLab">
                  {TIER_ORDER.map(k => (
                    <span key={k}><span className="dot" style={{ background: TIER_COLORS[k] }} />{tierLabel(k)} {d.tierCounts[k]}</span>
                  ))}
                </div>
                <h2 className="sec" style={{ marginTop: 28 }}>Where the money is</h2>
                <p className="desc">The 10 tokens with the most trading in 24 hours. Together they take {Math.round(d.top10Share * 100)}% of all trading. Click a row to see more.</p>
                <div>
                  {d.top10.map((t: any, i: number) => {
                    const pct = t.total_volume / d.top10[0].total_volume * 100;
                    const lab = `${fmtUsd(t.total_volume)} · ${(t.total_volume / d.totalVol * 100).toFixed(1)}%`;
                    return (
                    <button type="button" className="barRow" key={t.id} onClick={() => openToken(t.id)}
                      aria-label={`Inspect ${t.name}, ${fmtUsd(t.total_volume)} traded in 24 hours`}>
                      <span className="who"><Tile t={t} /><span className="nm">{t.symbol.toUpperCase()}</span></span>
                      <span className="track">
                        <span className="fill" style={{ width: pct + '%', '--fill': TIER_COLORS[t.tier.key] } as any}>{pct >= 60 ? lab : ''}</span>
                        {pct < 60 && <span className="vlab" style={{ left: `calc(${pct}% + 10px)` }}>{lab}</span>}
                      </span>
                    </button>
                    );
                  })}
                </div>
                <p className="axisNote">Value and share sit at the end of each bar. Bar length compares trading with the most traded token, {d.top10[0].symbol.toUpperCase()}.</p>
              </div>

              <div className="card">
                <h2 className="sec">Where the money is going</h2>
                <p className="desc">Groups of Solana tokens, ranked from strongest to weakest by how much their total value moved in 24 hours. The label at the end of each bar shows the move and how much money traded in each group. A red bar means the group shrank today.{market && market.categoriesLive === false ? ' Group data is from the labelled snapshot because the live group feed did not answer.' : ''}</p>
                <div>
                  {d.rotation.map((c: any, i: number) => {
                    const maxRot = Math.max(...d.rotation.map((r: any) => Math.abs(r.market_cap_change_24h)), 0.01);
                    const pct = Math.max(4, Math.abs(c.market_cap_change_24h) / maxRot * 100);
                    const lab = `${fmtPct(c.market_cap_change_24h, 2)} · ${fmtUsd(c.volume_24h)}`;
                    return (
                      <div className="barRow catRow" key={c.name}>
                        <span className="who"><span className="catsock"><Ic name={catIcon(c.name)} size={18} /></span><span className="nm">{c.name}</span></span>
                        <span className="track">
                          <span className="fill" style={{ width: pct + '%', '--fill': c.market_cap_change_24h >= 0 ? '#0a8a55' : '#d92d20' } as any}>{pct >= 60 ? lab : ''}</span>
                          {pct < 60 && <span className="vlab" style={{ left: `calc(${pct}% + 10px)` }}>{lab}</span>}
                        </span>
                      </div>
                    );
                  })}
                </div>
                <h2 className="sec" style={{ marginTop: 28 }}>Winning and losing the day</h2>
                <p className="desc">Biggest price moves in 24 hours. Only tokens with at least $50K traded count, so the move was real. Click a row to see more.</p>
                <div className="toggle" role="group" aria-label="Winners or losers">
                  <button type="button" className={movers === 'winners' ? 'on' : ''} aria-pressed={movers === 'winners'}
                    onClick={() => setMovers('winners')}><Ic name="flag" size={18} />Winners</button>
                  <button type="button" className={movers === 'losers' ? 'on' : ''} aria-pressed={movers === 'losers'}
                    onClick={() => setMovers('losers')}><Ic name="anchor" size={18} />Losers</button>
                </div>
                <div className="rows">{(movers === 'winners' ? d.winners : d.losers).map(moverRow)}</div>
              </div>
            </section>
          </div>
        )}

        {market && d && view === 'explorer' && (
          <div className="screen"><section className="panel">
            <h2 className="ptitle"><Ic name="explorer" size={30} />Token explorer</h2>
            <p className="psub">Search, filter and sort all {tokens.length} small tokens. <b>Survival</b> asks whether a token can
              keep trading tomorrow. <b>Risk</b> asks how hard it can hurt you today. Both scores run from 0 to
              100. Click any row to see all the numbers. Press Enter in the search box to open the first match.</p>
            <div className="controls">
              <label className="searchbox"><Ic name="search" size={22} />
                <input id="search" type="text" autoComplete="off" placeholder="Type a name or symbol"
                  value={query} aria-label="Search tokens by name or symbol"
                  onChange={e => { setQuery(e.target.value); setShown(60); }}
                  onKeyDown={e => { if (e.key === 'Enter' && explorerRows.length) { e.preventDefault(); openToken(explorerRows[0].id); } }} /></label>
              <label className="selectbox">
                <select aria-label="Sort tokens" value={sortKey} onChange={e => { setSortKey(e.target.value); setShown(60); }}>
                  <option value="survival">Sort: survival</option>
                  <option value="risk">Sort: risk</option>
                  <option value="market_cap">Sort: market cap</option>
                  <option value="total_volume">Sort: 24h volume</option>
                  <option value="change24h">Sort: 24h change</option>
                  <option value="turnover">Sort: trading speed</option>
                </select></label>
              <button type="button" className="btn" aria-label="Toggle sort direction"
                onClick={() => { setSortDir(-sortDir); setShown(60); }}>
                <Ic name="sort" size={20} />{sortDir === 1 ? 'High first' : 'Low first'}</button>
            </div>
            <div className="filters">
              {([['all', 'All tiers', 'layers'], ['shelf', 'Continental shelf', 'shelf'], ['slope', 'The slope', 'slope'], ['deep', 'Deep water', 'deepwater'], ['abyss', 'The abyss', 'abyss']] as const).map(([k, label, icon]) => (
                <button type="button" key={k} className={`fchip ${tierFilter === k ? 'active' : ''}`} aria-pressed={tierFilter === k}
                  onClick={() => { setTierFilter(k); setShown(60); }}>
                  <Ic name={icon} size={18} />{label} ({k === 'all' ? tokens.length : d.tierCounts[k]})</button>
              ))}
            </div>
            <p className="countline"><span className="hl">Showing {Math.min(shown, explorerRows.length)} of {explorerRows.length} {plural(explorerRows.length, 'token', 'tokens')}</span>
              <span>{query.trim() ? <>matching &ldquo;{query.trim()}&rdquo;. </> : null}Total: {tokens.length} tokens. Search covers every one.</span></p>
            {explorerRows.length ? (
              <div className="xtable">
                <div className="xhead"><span /><span>Token</span><span className="num col-price">Price</span><span className="num col-mcap">Market cap</span><span className="num col-vol">24h volume</span><span className="num col-surv">Survival</span><span className="num col-risk">Risk</span><span className="num">24h move</span></div>
                {explorerRows.slice(0, shown).map((t: any) => (
                  <button type="button" className="xrow" key={t.id} onClick={() => openToken(t.id)} aria-label={`Inspect ${t.name}`}>
                    <Tile t={t} />
                    <span><span className="rname2">{t.name}</span>
                      <span className="rmeta"><span>{t.symbol.toUpperCase()} · {fmtPrice(t.current_price)} · Survival {t.survival} · Risk {t.risk}</span><TierBadge t={t} /></span></span>
                    <span className="num col-price">{fmtPrice(t.current_price)}</span>
                    <span className="num col-mcap">{fmtUsd(t.market_cap)}</span>
                    <span className="num col-vol">{fmtUsd(t.total_volume)}</span>
                    <span className="score col-surv">{t.survival}</span>
                    <span className="score col-risk">{t.risk}</span>
                    <span className={`rpct2 ${pctCls(t.change24h)}`}>{fmtPct(t.change24h)}</span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="emptybox"><p className="big">No token matches that search</p>
                <p>No token out of {tokens.length} matches &ldquo;{query.trim()}&rdquo;{tierFilter !== 'all' ? ' inside this tier' : ''}. Try a shorter name, a symbol, or clear the search.</p>
                <div className="loadwrap"><button type="button" className="btn primary"
                  onClick={() => { setQuery(''); setTierFilter('all'); setShown(60); }}><Ic name="refresh" size={20} />Clear search and filters</button></div></div>
            )}
            {explorerRows.length > shown && (
              <div className="loadwrap"><button type="button" className="btn dark" onClick={() => setShown(shown + 60)}>
                <Ic name="deep" size={20} />Show more tokens. {explorerRows.length - shown} still hidden.</button></div>
            )}
          </section></div>
        )}

        {market && d && view === 'wallet' && (
          <div className="screen"><section className="panel">
            <h2 className="ptitle"><Ic name="wallet" size={30} />Wallet check</h2>
            <p className="psub">Paste any Solana wallet address. We read what the wallet holds, live from the Solana network. Then we match each token to CoinGecko prices and check how much sits in small, risky tokens. Read only. Nothing is signed and nothing is stored.</p>
            <form className="walletform" onSubmit={e => { e.preventDefault(); checkWallet(); }}>
              <label className="searchbox"><Ic name="wallet" size={22} />
                <input id="walletaddr" type="text" autoComplete="off" spellCheck={false}
                  placeholder={`Solana wallet address, for example ${EXAMPLE_ADDR.slice(0, 8)}...`}
                  value={walletInput} aria-label="Solana wallet address"
                  onChange={e => setWalletInput(e.target.value)} /></label>
              <button type="submit" className="btn primary" disabled={walletBusy}>
                <Ic name="search" size={20} />{walletBusy ? 'Checking...' : 'Check wallet'}</button>
            </form>
            <div className="walletactions">
              <button type="button" className="btn" onClick={() => checkWallet(EXAMPLE_ADDR)}><Ic name="eye" size={20} />Use the public example address</button>
              <button type="button" className="btn" onClick={() => { setWalletInput(''); setWallet(null); setWalletError(''); }}><Ic name="close" size={20} />Clear</button>
              <span className="note">The example comes from the Solana documentation. It is a public address, not a personal wallet.</span>
            </div>
            {walletBusy && (
              <div className="steps" role="status" aria-live="polite">
                {['Step 1 of 3. Reading the SOL balance.',
                  'Step 2 of 3. Reading the tokens in this wallet.',
                  'Step 3 of 3. Matching tokens to CoinGecko prices and scoring the risk.'].map((label, i) => (
                  <div className={`step ${walletStep > i + 1 ? 'done' : walletStep < i + 1 ? 'wait' : ''}`} key={label}>
                    <span className="spin" />{label}</div>
                ))}
              </div>
            )}
            {!walletBusy && walletError && (
              <div className="errorbox" role="alert"><p className="etitle"><Ic name="alert" size={26} />{walletErrorTitle}</p>
                <p>{walletError}</p>
                <button type="button" className="btn primary" onClick={() => checkWallet(walletInput)}><Ic name="refresh" size={20} />Retry the check</button></div>
            )}
            {!walletBusy && wallet && (() => {
              const s = wallet.summary;
              const priced = wallet.holdings.filter((h: any) => h.priced);
              const unpriced = wallet.holdings.filter((h: any) => !h.priced);
              return (<>
                <div className="sumgrid">
                  <div className="kpi"><small><Ic name="coins" size={17} />SOL balance</small>
                    <span className="knum" style={{ fontSize: 28 }}>{wallet.solBalance.toLocaleString('en-US', { maximumFractionDigits: 4 })} SOL</span>
                    <p>{wallet.tokenAccounts} token {plural(wallet.tokenAccounts, 'account', 'accounts')} found in this wallet.</p></div>
                  <div className="kpi"><small><Ic name="pulse" size={17} />Priced value</small>
                    <span className="knum" style={{ fontSize: 28 }}>{fmtUsd(s.totalValueUsd)}</span>
                    <p>{s.pricedCount} priced {plural(s.pricedCount, 'holding', 'holdings')}. Prices come from {live ? 'live CoinGecko data' : 'the snapshot'}.</p></div>
                  <div className="kpi"><small><Ic name="shelf" size={17} />Long tail share</small>
                    <span className="knum" style={{ fontSize: 28 }}>{Math.round(s.longTailShare * 100)}%</span>
                    <p>{fmtUsd(s.longTailValueUsd)} across {s.longTailCount} long tail {plural(s.longTailCount, 'token', 'tokens')}.</p></div>
                  <div className="kpi"><small><Ic name="abyss" size={17} />Tail risk</small>
                    <span className="knum" style={{ fontSize: 28 }}>{s.weightedRisk == null ? 'No tail held' : s.weightedRisk + ' / 100'}</span>
                    <p>Bigger holdings count more. Share in the riskiest group: {Math.round(s.abyssShare * 100)}%.</p></div>
                </div>
                {priced.length ? (
                  <div className="xtable" style={{ marginTop: 22 }}>
                    {priced.map((h: any) => {
                      const inner = (<>
                        <Tile t={h} />
                        <span><span className="rname2">{h.name}</span>
                          <span className="rmeta"><span>{h.symbol.toUpperCase()} · {h.amount.toLocaleString('en-US', { maximumFractionDigits: 4 })} held · Survival {h.survival} · Risk {h.risk}{h.longTail ? '' : ' · Outside the tail'}</span>{h.longTail && <TierBadge t={h} />}</span></span>
                        <span className="hval">{fmtUsd(h.valueUsd)}<small>{fmtPrice(h.price)} each</small></span>
                      </>);
                      return h.longTail
                        ? <button type="button" className="holdrow" key={h.mint} onClick={() => openToken(h.id)} aria-label={`Inspect ${h.name}`}>{inner}</button>
                        : <div className="holdrow" key={h.mint}>{inner}</div>;
                    })}
                  </div>
                ) : (
                  <div className="emptybox"><p className="big">No priced tokens found</p>
                    <p>This wallet holds no token that CoinGecko prices {live ? 'right now' : 'in the snapshot'}. Anything unpriced is listed below, honestly, with no invented value.</p></div>
                )}
                {unpriced.length > 0 && (
                  <div className="unpriced"><h3>{unpriced.length} tokens with no price</h3>
                    <p>These tokens have no CoinGecko price {live ? 'right now' : 'in the snapshot'}. They are listed so nothing is hidden. No value is invented for them.</p>
                    {unpriced.slice(0, 40).map((h: any) => (
                      <code key={h.mint}>{h.mint} · {h.amount.toLocaleString('en-US', { maximumFractionDigits: 4 })} held</code>
                    ))}
                    {unpriced.length > 40 && <p>Plus {unpriced.length - 40} more tokens with no price, not listed here.</p>}
                  </div>
                )}
                <p className="notestrip">Read only check. No wallet connection, no signing, no keys, nothing stored. Balances are read live from the Solana network. Prices and scores come from {live ? 'live CoinGecko data' : 'the labelled snapshot of 14 Dec 2026'}.</p>
              </>);
            })()}
          </section></div>
        )}

        {market && d && view === 'method' && (
          <div className="screen">
            <section className="panel">
              <h2 className="ptitle"><Ic name="method" size={30} />How it works</h2>
              <p className="psub">Nothing is hidden. Every number here is simple math on public CoinGecko data. The formulas are printed in full below. Scores help you look around. They are not financial advice. They do not tell you to buy or sell.</p>
              <div className="chips">
                <span className="chip"><Ic name="layers" size={19} />Tokens today<span className="val">{tokens.length} tokens</span></span>
                <span className="chip"><Ic name="shield" size={19} />Left out on purpose<span className="val">Stable coins and similar</span></span>
                <span className="chip"><Ic name="eye" size={19} />Data mode<span className="val">{live ? 'Live' : 'Snapshot 21:41 WIB'}</span></span>
                <span className="chip"><Ic name="method" size={19} />Formulas<span className="val">Shown in full</span></span>
              </div>
            </section>
            <div className="methodgrid">
              <section className="panel">
                <h2 className="ptitle" style={{ fontSize: 22 }}><Ic name="shelf" size={28} />Survival score, 0 to 100</h2>
                <p className="psub">Can this token keep trading tomorrow? Easy buying and selling matters most. Size and distance from the highest price ever also count. Higher is safer.</p>
                <div className="formula">
                  {([['Trading speed', 'Money traded in 24 hours, compared with total value. About 45% in a day earns full marks.', '34%'],
                     ['Money traded', 'Money traded in 24 hours. $1K scores near zero. $100M scores near full.', '28%'],
                     ['Size', 'Total value of all coins. $100K scores near zero. About $2B scores near full.', '22%'],
                     ['Stability', 'How far below the highest price ever. At the top scores full. Down 100% scores near zero.', '16%']] as const).map(([n, desc, w]) => (
                    <div className="frow" key={n}><span><span className="fname">{n}</span><span className="fdesc" style={{ display: 'block' }}>{desc}</span></span><span className="fweight">{w}</span></div>
                  ))}
                </div>
                <ul className="rulelist">
                  <li><Ic name="shelf" size={24} /><span><b>65 or higher: Continental shelf.</b> Big and active enough to trade with ease. {d.tierCounts.shelf} tokens today.</span></li>
                  <li><Ic name="slope" size={24} /><span><b>48 to 64: The slope.</b> Easy to trade, but watch for falls. {d.tierCounts.slope} tokens today.</span></li>
                  <li><Ic name="deepwater" size={24} /><span><b>32 to 47: Deep water.</b> Hard to sell. Prices swing a lot. {d.tierCounts.deep} tokens today.</span></li>
                  <li><Ic name="abyss" size={24} /><span><b>Under 32: The abyss.</b> It may not keep trading. Be very careful. {d.tierCounts.abyss} tokens today.</span></li>
                </ul>
              </section>
              <section className="panel">
                <h2 className="ptitle" style={{ fontSize: 22 }}><Ic name="alert" size={28} />Risk score, 0 to 100</h2>
                <p className="psub">How much can this token hurt you today? Hard selling, wild price moves, many new coins coming, and big falls from the top all push the score up. Higher means more risk.</p>
                <div className="formula">
                  {([['Hard to sell', 'Little trading each day means selling can push the price down.', '34%'],
                     ['Wild price moves', 'Price change in 24 hours and 7 days. Big swings score high.', '28%'],
                     ['Fall from the top', 'How far below the highest price ever. A deep fall scores high.', '20%'],
                     ['Many new coins coming', 'Coins still to be released, compared with coins out now. Many more coming scores high.', '18%']] as const).map(([n, desc, w]) => (
                    <div className="frow" key={n}><span><span className="fname">{n}</span><span className="fdesc" style={{ display: 'block' }}>{desc}</span></span><span className="fweight">{w}</span></div>
                  ))}
                </div>
                <ul className="rulelist">
                  <li><Ic name="eye" size={24} /><span>A token can score well on survival and still carry real risk. Read both scores together.</span></li>
                  <li><Ic name="scale" size={24} /><span>Winners and losers only count tokens with at least $50K traded in 24 hours. Those moves were real.</span></li>
                  <li><Ic name="deep" size={24} /><span>On the radar, distance from the center is survival and position around the circle is risk order, lowest risk at the top and clockwise from there.</span></li>
                </ul>
              </section>
              <section className="panel">
                <h2 className="ptitle" style={{ fontSize: 22 }}><Ic name="layers" size={28} />Which tokens are included</h2>
                <ul className="rulelist">
                  <li><Ic name="check" size={24} /><span>Solana tokens listed by CoinGecko, outside the global top 100 biggest coins.</span></li>
                  <li><Ic name="check" size={24} /><span>Total value under $2B, with some trading in the last 24 hours.</span></li>
                  <li><Ic name="close" size={24} /><span>Stable coins are left out. Their price stays near one dollar, so they do not belong here.</span></li>
                  <li><Ic name="close" size={24} /><span>Copies of coins from other networks are left out. So are staking receipt tokens.</span></li>
                  <li><Ic name="close" size={24} /><span>Stock and fund tokens are left out. A token that copies a share is not a small Solana token.</span></li>
                  <li><Ic name="chart" size={24} /><span>That filter leaves {tokens.length} tokens {live ? 'in the live feed right now' : 'in this snapshot, out of 500 Solana ecosystem markets captured'}. Every count on this radar uses that same list, so the numbers agree with each other.</span></li>
                </ul>
              </section>
              <section className="panel">
                <h2 className="ptitle" style={{ fontSize: 22 }}><Ic name="shield" size={28} />Live or snapshot, always labelled</h2>
                <ul className="rulelist">
                  <li><Ic name="eye" size={24} /><span>{live
                    ? <>This radar is running on <b>live CoinGecko data</b>. The badge at the top says so.</>
                    : <>This radar is running on a <b>demo snapshot</b>: real public CoinGecko data captured 14 Dec 2026 at 21:41 WIB (UTC+7). The badge at the top says so. Snapshot data is never presented as live.</>}</span></li>
                  <li><Ic name="refresh" size={24} /><span>The app switches to live CoinGecko automatically when <code className="inline">COINGECKO_API_KEY</code> is set in the server environment, with <code className="inline">COINGECKO_PLAN=analyst</code> for the hackathon Analyst plan. The key stays on the server. It never reaches the browser.</span></li>
                  <li><Ic name="alert" size={24} /><span>If live data fails or is too slow, the app shows the labelled snapshot. Old numbers are never shown as new.</span></li>
                  <li><Ic name="wallet" size={24} /><span>Wallet check reads the wallet live from the Solana network: SOL balance plus all token accounts. Read only. No signing, no keys, nothing stored. Tokens with no CoinGecko price are listed with no price. Values are never made up.</span></li>
                  <li><Ic name="eye" size={24} /><span>Token logos are the real CoinGecko coin images, fetched at build time and served from this site, so they render offline. They belong to each token project and are shown so you can recognize the token. A letter tile appears only when a logo is missing.</span></li>
                  <li><Ic name="chart" size={24} /><span>Token groups come from CoinGecko, filtered to established groups worth over $50M. The panel ranks the strongest groups first. On a red day most groups shrink, and the red bars say so plainly.</span></li>
                </ul>
              </section>
            </div>
          </div>
        )}
      </main>

      <footer>
        Long Tail Radar. {live ? 'Live data from the CoinGecko API.' : 'Snapshot data from the CoinGecko API, captured 14 Dec 2026 at 21:41 WIB (UTC+7).'} Token logos shown for identification, source CoinGecko.<br />
        Survival and risk scores are explained in How it works. Not financial advice.
      </footer>

      {selected && <TokenModal t={selected} copied={copied}
        onClose={() => setSelected(null)}
        onCopy={async (mint: string) => {
          try { await navigator.clipboard.writeText(mint); setCopied('Token address copied'); }
          catch { setCopied('Copy failed. Select the address below.'); }
        }} />}
      {tip && <div className="tooltip" role="tooltip" style={{ left: tip.x, top: tip.y }}
        dangerouslySetInnerHTML={{ __html: tip.html }} />}
    </div>
  );
}

/* Price chart, proven token page pattern: y axis price labels,
   x axis day labels, gridlines, area fill, high and low markers,
   start and end labels, hover crosshair with price and time. */
function PriceChart({ t, spark }: any) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 760, H = 300, L = 78, R = 24, T = 30, B = 44;
  const pw = W - L - R, ph = H - T - B;
  const min = Math.min(...spark), max = Math.max(...spark);
  const pad = (max - min) * 0.12 || max * 0.02 || 1;
  const lo = min - pad, hi = max + pad, span = hi - lo || 1;
  const X = (i: number) => L + (i / (spark.length - 1)) * pw;
  const Y = (v: number) => T + (1 - (v - lo) / span) * ph;
  const pts = spark.map((v: number, i: number) => [X(i), Y(v)] as const);
  const line = pts.map((p: any, i: number) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
  const area = `${line} L${X(spark.length - 1).toFixed(1)},${T + ph} L${L},${T + ph} Z`;
  const up = spark[spark.length - 1] >= spark[0];
  const col = up ? '#0a8a55' : '#d92d20';
  const iMin = spark.indexOf(min), iMax = spark.indexOf(max);
  const change7 = t.change7d != null ? t.change7d : (spark[spark.length - 1] / spark[0] - 1) * 100;
  const when = (i: number) => {
    const days = (1 - i / (spark.length - 1)) * 7;
    if (days < 0.08) return 'Now';
    if (days < 1) return 'Less than a day ago';
    return `About ${days.toFixed(days % 1 ? 1 : 0)} days ago`;
  };
  const clampX = (x: number) => Math.max(L + 52, Math.min(W - R - 52, x));
  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width * W;
    const i = Math.round((x - L) / pw * (spark.length - 1));
    setHover(Math.max(0, Math.min(spark.length - 1, i)));
  };
  const gridVals = [0, 0.25, 0.5, 0.75, 1].map(f => lo + span * f);
  const xLabs: [number, string, string][] = [
    [0, '7 days ago', 'start'], [0.25, '5 days ago', 'middle'], [0.5, '3 to 4 days ago', 'middle'],
    [0.75, '2 days ago', 'middle'], [1, 'Today', 'end'],
  ];
  return (
    <div className="sparkbox">
      <div className="charthead">
        <div>
          <h4>Price, last 7 days</h4>
          <p>Each point is the price at that time. Move over the line, or tap it, to read the price. The highest and lowest prices are marked.</p>
        </div>
        <div className="chartchange"><small>Change in 7 days</small>
          <b className={pctCls(change7)}>{fmtPct(change7)}</b></div>
      </div>
      <div className="chartwrap">
        <svg className="pricechart" viewBox={`0 0 ${W} ${H}`} role="img"
          aria-label={`Price chart for ${t.name}, last 7 days. Started at ${fmtPrice(spark[0])}, now ${fmtPrice(spark[spark.length - 1])}. Highest ${fmtPrice(max)}, lowest ${fmtPrice(min)}.`}
          onPointerMove={onMove} onPointerDown={onMove} onPointerLeave={() => setHover(null)}>
          {gridVals.map((v, i) => (
            <g key={i}>
              <line className="grid" x1={L} x2={W - R} y1={Y(v)} y2={Y(v)} />
              <text className="ylab" x={L - 10} y={Y(v)} textAnchor="end" dominantBaseline="middle">{fmtPrice(v)}</text>
            </g>
          ))}
          <line className="axis" x1={L} x2={L} y1={T} y2={T + ph} />
          <line className="axis" x1={L} x2={W - R} y1={T + ph} y2={T + ph} />
          {xLabs.map(([f, label, anchor], xi) => (
            <text key={label} className={xi % 2 ? 'xlab xmid' : 'xlab'} x={L + f * pw} y={H - 14} textAnchor={anchor as any}>{label}</text>
          ))}
          <path className="area" d={area} fill={col} />
          <path className="line" d={line} stroke={col} pathLength={100} />
          <circle cx={X(iMax)} cy={Y(max)} r="6" fill="#fff" stroke={col} strokeWidth="3" />
          <text className="minmax" x={clampX(X(iMax))} y={Math.max(16, Y(max) - 14)}
            textAnchor="middle" fill="#0a8a55">High {fmtPrice(max)}</text>
          <circle cx={X(iMin)} cy={Y(min)} r="6" fill="#fff" stroke={col} strokeWidth="3" />
          <text className="minmax" x={clampX(X(iMin))} y={Math.min(T + ph - 8, Y(min) + 26)}
            textAnchor="middle" fill="#d92d20">Low {fmtPrice(min)}</text>
          <circle cx={X(0)} cy={Y(spark[0])} r="5.5" fill="#fff" stroke={col} strokeWidth="3" />
          <circle cx={X(spark.length - 1)} cy={Y(spark[spark.length - 1])} r="7" fill={col} stroke="#fff" strokeWidth="3" />
          {hover != null && (
            <g>
              <line className="cross" x1={X(hover)} x2={X(hover)} y1={T} y2={T + ph} />
              <circle className="hoverdot" cx={X(hover)} cy={Y(spark[hover])} r="8" fill={col} />
            </g>
          )}
        </svg>
        {hover != null && (
          <div className={`charttip ${Y(spark[hover]) / H < 0.38 ? 'below' : ''}`} style={{
            left: `${Math.max(12, Math.min(88, X(hover) / W * 100))}%`,
            top: `${Y(spark[hover]) / H * 100}%`,
          }}>
            <b>{fmtPrice(spark[hover])}</b><br /><span>{when(hover)}</span>
          </div>
        )}
      </div>
      <div className="chartfoot">
        <span>Started <b>{fmtPrice(spark[0])}</b></span>
        <span>Now <b>{fmtPrice(spark[spark.length - 1])}</b></span>
        <span>Highest <b>{fmtPrice(max)}</b></span>
        <span>Lowest <b>{fmtPrice(min)}</b></span>
      </div>
    </div>
  );
}

function TokenModal({ t, copied, onClose, onCopy }: any) {
  const spark = (t.sparkline || []).filter((v: number) => isFinite(v));
  const meter = (label: string, val: number, color: string, help: string,
    scale: [number, string][], risk = false) => (
    <div className={`meter ${risk ? 'risk' : ''}`}>
      <div className="mrow"><span>{label}</span><span><b>{val}</b> <small>/ 100</small></span></div>
      <div className="track" role="img" aria-label={`${label} ${val} out of 100`}>
        <div className="fill" style={{ width: val + '%', background: color }} />
      </div>
      <div className="mscale" aria-hidden="true">
        {scale.map(([at, text]) => (
          <span key={text} style={{ left: at + '%' }}>{text}</span>
        ))}
        {scale.map(([at, text]) => (
          <i key={'tick' + text} style={{ left: at + '%' }} />
        ))}
      </div>
      <p className="mhelp">{help}</p>
    </div>
  );
  const mstat = (icon: string, label: string, value: React.ReactNode, sub: string) => (
    <div className="mstat"><div className="mlabel"><Ic name={icon} size={16} />{label}</div>
      <div className="mvalue">{value}</div><p className="msub">{sub}</p></div>
  );
  const change7 = t.change7d;
  return (
    <div className="overlay" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={`${t.name} detail`} tabIndex={-1}
        ref={el => { el?.focus({ preventScroll: true }); }}>
        <div className="modalhead"><Tile t={t} />
          <div className="mheadmain" style={{ minWidth: 0 }}><h3>{t.name}</h3>
            <div className="mmeta"><span>{t.symbol.toUpperCase()} · {t.market_cap_rank ? 'Rank among all coins: ' + t.market_cap_rank : 'Rank among all coins: not listed'}</span><TierBadge t={t} /></div>
            <div className="mmeta">{TIER_PLAIN[t.tier.key]}</div></div>
          <div className="mheadprice"><small>Price now</small><b>{fmtPrice(t.current_price)}</b>
            <span className={pctCls(t.change24h)}>{fmtPct(t.change24h)} in 24 hours</span></div>
          <button type="button" className="closebtn" onClick={onClose} aria-label="Close token detail"><Ic name="close" size={24} /></button>
        </div>
        <div className="mstats">
          {mstat('coins', 'Price', fmtPrice(t.current_price), 'Price of one coin now.')}
          {mstat('pulse', '24h change', <span className={pctCls(t.change24h)}>{fmtPct(t.change24h)}</span>, 'Price move in one day.')}
          {mstat('chart', '7d change', change7 == null ? 'Not listed' : <span className={pctCls(change7)}>{fmtPct(change7)}</span>, 'Price move in one week.')}
          {mstat('chart', '30d change', t.change30d == null ? 'Not listed' : <span className={pctCls(t.change30d)}>{fmtPct(t.change30d)}</span>, 'Price move in one month.')}
          {mstat('layers', 'Market cap', fmtUsd(t.market_cap), 'Value of all coins together.')}
          {mstat('turnover', '24h volume', fmtUsd(t.total_volume), 'Money traded in one day.')}
          {mstat('refresh', 'Trading speed', (t.turnover * 100).toFixed(1) + '%', 'Share of total value traded daily.')}
          {mstat('abyss', 'Below highest price ever', t.ath_change_percentage == null ? 'Not listed' : Math.abs(t.ath_change_percentage).toFixed(1) + '%', 'Fall from the best price ever.')}
        </div>
        <div className="meters">
          {meter('Survival score', t.survival, TIER_COLORS[t.tier.key],
            'Higher is safer. It asks whether this token can keep trading tomorrow. The coloured zones are the four groups, from the abyss on the left to the shelf on the right.',
            [[0, '0 Abyss'], [32, '32 Deep'], [48, '48 Slope'], [65, '65 Shelf'], [100, '100']])}
          {meter('Risk score', t.risk, '#d92d20',
            'Higher is riskier. It asks how hard this token can hurt you today. Left is calmer. Right is wilder.',
            [[0, '0 Calmer'], [34, '34'], [67, '67 Wilder'], [100, '100']], true)}
        </div>
        {spark.length > 1
          ? <PriceChart t={t} spark={spark} />
          : <div className="sparkbox"><div className="charthead"><div>
              <h4>Price, last 7 days</h4>
              <p>No 7 day price line was captured for this token, so there is no chart to read. The numbers above still come from CoinGecko.</p>
            </div></div></div>}
        <p className="verdict"><b>{t.tier.label}.</b> {t.tier.blurb}. Survival {t.survival} with risk {t.risk}, on {(t.turnover * 100).toFixed(1)}% trading speed each day. {
          t.tier.key === 'abyss' ? 'Only put in money you can afford to lose. Selling may be hard.'
          : t.tier.key === 'shelf' ? 'Trading here is active enough for bigger orders. Still check the risk score first.'
          : 'You can trade it now, but trading can dry up fast. Check trading speed before buying more.'}</p>
        {t.mint && (
          <div className="mintrow">
            <span className="mlabel"><Ic name="wallet" size={16} />Token address</span>
            <code>{t.mint}</code>
            <button type="button" className={`btn ${copied ? 'copied' : ''}`} onClick={() => onCopy(t.mint)}>
              <Ic name={copied ? 'check' : 'copy'} size={20} /><span>{copied || 'Copy address'}</span></button>
          </div>
        )}
        <div className="cta">
          <button type="button" className="btn primary" onClick={onClose}><Ic name="check" size={20} />Back to the radar</button>
        </div>
      </div>
    </div>
  );
}
