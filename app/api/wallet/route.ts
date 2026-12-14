import { NextRequest, NextResponse } from 'next/server';
import { getMarket, coinIdByMint } from '@/lib/server-data';
// @ts-ignore - plain JS scoring module shared with tests
import { isLongTail, enrich } from '@/lib/scoring.mjs';

export const dynamic = 'force-dynamic';

// Real Solana usage: read only mainnet RPC. No signing, no keys, nothing stored.
// getBalance + getTokenAccountsByOwner for both SPL Token and Token-2022 programs.
const RPC = process.env.SOLANA_RPC_URL || 'https://api.mainnet-beta.solana.com';
const TOKEN_PROGRAM = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA';
const TOKEN_2022_PROGRAM = 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb';
const BASE58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

async function rpc(method: string, params: any[], attempt = 0): Promise<any> {
  const res = await fetch(RPC, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
    signal: AbortSignal.timeout(20000), cache: 'no-store',
  });
  if (res.status === 429 && attempt < 2) {
    await new Promise((r) => setTimeout(r, 1200 * (attempt + 1)));
    return rpc(method, params, attempt + 1);
  }
  if (!res.ok) throw new Error(`Solana RPC HTTP ${res.status}`);
  const json = await res.json();
  if (json.error) throw new Error(`Solana RPC: ${json.error.message || 'error'}`);
  return json.result;
}

export async function GET(req: NextRequest) {
  const address = (req.nextUrl.searchParams.get('address') || '').trim();
  if (!BASE58.test(address)) {
    return NextResponse.json({ error: 'That does not look like a Solana address. Addresses use base58 and run 32 to 44 characters. Check for spaces or a truncated paste.' }, { status: 400 });
  }
  try {
    const [balance, classic, token2022, market] = await Promise.all([
      rpc('getBalance', [address]),
      rpc('getTokenAccountsByOwner', [address, { programId: TOKEN_PROGRAM }, { encoding: 'jsonParsed' }]),
      rpc('getTokenAccountsByOwner', [address, { programId: TOKEN_2022_PROGRAM }, { encoding: 'jsonParsed' }]).catch(() => ({ value: [] })),
      getMarket(),
    ]);
    const byId = new Map(market.markets.map((m: any) => [m.id, m]));
    const accounts = [...(classic.value || []), ...(token2022.value || [])];
    const holdings: any[] = [];
    let unpriced = 0;
    for (const acc of accounts) {
      const info = acc.account?.data?.parsed?.info;
      const mint = info?.mint;
      const amount = info?.tokenAmount?.uiAmount ?? 0;
      if (!mint || !amount) continue;
      const coinId = coinIdByMint[mint];
      const coin = coinId ? byId.get(coinId) : null;
      if (!coin) { unpriced++; holdings.push({ mint, amount, priced: false }); continue; }
      const e = enrich(coin);
      holdings.push({
        mint, amount, priced: true, id: coin.id, symbol: coin.symbol, name: coin.name, image: coin.image,
        price: coin.current_price, valueUsd: amount * (coin.current_price || 0),
        marketCap: coin.market_cap, rank: coin.market_cap_rank,
        survival: e.survival, risk: e.risk, tier: e.tier, longTail: isLongTail(coin),
        change24h: e.change24h,
      });
    }
    holdings.sort((a, b) => (b.valueUsd || 0) - (a.valueUsd || 0));
    const priced = holdings.filter((h) => h.priced);
    const longTail = priced.filter((h) => h.longTail);
    const totalValue = priced.reduce((s, h) => s + h.valueUsd, 0);
    const tailValue = longTail.reduce((s, h) => s + h.valueUsd, 0);
    const weightedRisk = tailValue > 0
      ? Math.round(longTail.reduce((s, h) => s + h.risk * h.valueUsd, 0) / tailValue) : null;
    const abyssValue = longTail.filter((h) => h.tier.key === 'abyss').reduce((s, h) => s + h.valueUsd, 0);
    return NextResponse.json({
      address, slot: balance.context?.slot ?? null,
      solBalance: (balance.value || 0) / 1e9,
      tokenAccounts: accounts.length, unpricedCount: unpriced,
      holdings,
      summary: {
        pricedCount: priced.length, longTailCount: longTail.length,
        totalValueUsd: totalValue, longTailValueUsd: tailValue,
        longTailShare: totalValue > 0 ? tailValue / totalValue : 0,
        weightedRisk, abyssShare: tailValue > 0 ? abyssValue / tailValue : 0,
      },
      marketMode: market.mode, marketNote: market.note, fetchedAt: new Date().toISOString(),
    });
  } catch (e: any) {
    return NextResponse.json({ error: `Wallet check failed. ${e?.message || 'The Solana RPC did not answer.'} Wait a few seconds, then press Retry.` }, { status: 502 });
  }
}
