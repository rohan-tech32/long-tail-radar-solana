# Long Tail Radar

**Which Solana long tail tokens survive?** One radar screen for everything outside the top 100. Survival and risk scores for 270 Solana long tail tokens in the bundled snapshot, narrative rotation, winners vs losers, and a read only Solana wallet exposure check. Insight first: every screen leads with a computed headline and a "why it matters", not just numbers.

Built for **Long Tail: a CoinGecko API Hackathon on Solana** (Superteam × CoinGecko), **Analytics, Data & Media** track, during the 1 to 15 December 2026 build window. This is a new product, written from scratch for the hackathon.

**Live app:** https://long-tail-radar-solana.vercel.app (live CoinGecko data, verified 15 Dec 2026). The screenshots below are served by the deployed app itself (see "Encoded assets" for why they are not image files in this repo).

**Screenshots** (decoded at build time to `public/screenshots/`, served by the app at `/screenshots/<file>`):

![Overview, radar scope and headline insight](https://long-tail-radar-solana.vercel.app/screenshots/27-overview-app-1440-v11.png)

![Editorial data bars and survival strip](https://long-tail-radar-solana.vercel.app/screenshots/28-bars-app-1440-v11.png)

![Token detail modal with price chart](https://long-tail-radar-solana.vercel.app/screenshots/16-modal-app-1440-v8.png)

![Overview on mobile](https://long-tail-radar-solana.vercel.app/screenshots/27-overview-app-390-v11.png)

## Screens

1. **The Deep (overview)**. A real radar scope is the hero: every token is a blip, distance from the center is survival, position around the circle is risk order, blip size is 24h volume and color is the tier. A rotating sweep lights blips as it passes. Around it: an automatic headline insight with why it matters, four KPIs, a click to inspect detail card, a Find on radar search, the survival tier strip, top 10 volume bars with real logos, narrative rotation from CoinGecko categories, and winners vs losers.
2. **Token explorer**. search, filter and sort the whole long tail universe with an honest showing X of N count and load more. Click any token for its score breakdown, sparkline, turnover and drawdown.
3. **Wallet check**. paste any Solana address; holdings are read live from Solana mainnet RPC and graded for long tail exposure and risk.
4. **How it works**. the scoring formulas and data labelling, in plain language.

Build history, version by version: [`CHANGELOG.md`](CHANGELOG.md).

## How the CoinGecko API is used (the core)

CoinGecko is the product's only market data source. All calls are server side (`lib/server-data.ts`); the browser only talks to this app's own API routes, so a key never reaches the client.

| Endpoint | Purpose |
|---|---|
| `GET /coins/markets?vs_currency=usd&category=solana ecosystem&order=market_cap_desc&per_page=250&page=1..2&sparkline=true&price_change_percentage=24h,7d,30d` | The universe: top 500 Solana-ecosystem coins with price, market cap, rank, FDV, 24h volume, 24h/7d/30d change, ATH drawdown, 7 day sparkline |
| `GET /coins/categories?order=market_cap_desc` | Narrative rotation: established Solana relevant categories ranked strongest first by 24h market cap change, with volume as the conviction check |
| `GET /coins/list?include_platform=true` (snapshot script) | Maps CoinGecko coin ids to Solana mint addresses for the wallet cross-reference (`data/mints.json`) |

From that universe the app filters the **long tail** (outside CoinGecko's global top 100, under $2B market cap, real 24h volume; stablecoins, wrapped and bridged assets, liquid staking receipts and tokenized stocks, ETFs and commodities excluded) and computes:

- **Survival score (0 to 100)**. daily turnover 34%, absolute volume 28%, size 22%, distance from ATH stability 16%.
- **Risk score (0 to 100)**. thin liquidity 34%, move violence 28%, ATH drawdown 20%, FDV dilution 18%.
- **Depth tiers**. Continental shelf / The slope / Deep water / The abyss.
- **Headline insights**. breadth vs volume concentration, tier census, median turnover; every number computed from the data on screen.

Scoring lives in [`lib/scoring.mjs`](lib/scoring.mjs) as pure functions with unit tests (`npm test`).

### Live or snapshot. honestly labelled

- With `COINGECKO_API_KEY` set in the server environment, the app runs **live** and the badge reads **LIVE**. Plan routing: `COINGECKO_PLAN=demo` to `api.coingecko.com` + `x-cg-demo-api-key` header; `COINGECKO_PLAN=analyst` (or `pro`) to `pro-api.coingecko.com` + `x-cg-pro-api-key` header.
- With **no key configured**, the app serves the bundled demo snapshot (`data/snapshot.json`. real public CoinGecko data, 500 Solana-ecosystem coins + categories, captured 14 Dec 2026 at 21:41 WIB (UTC+7)) and the badge reads **DEMO SNAPSHOT. not live**, with the capture date and time visible in the UI. Snapshot data is never presented as live.
- **Automatic switch:** the moment `COINGECKO_API_KEY` exists in the server environment, the same build switches snapshot to live with no code change. If a live call fails or is rate limited (e.g. HTTP 429), it falls back to the labelled snapshot instead of failing silently. `LONG_TAIL_FORCE_SNAPSHOT=1` forces snapshot mode for demos.
- Refresh the snapshot any time with `node scripts/make-snapshot.mjs`.
- Verify the live path without a real key: `node scripts/mock-coingecko.mjs` serves CoinGecko-shaped responses locally; run the app with a dummy `COINGECKO_API_KEY`, `COINGECKO_PLAN=analyst` and `COINGECKO_API_BASE=http://127.0.0.1:4010/api/v3`, and the badge/payload switch to live. `MOCK_CG_STATUS=429` exercises the snapshot fallback. Plan routing is unit-tested (`npm test`).

## How Solana is used (for real)

Wallet check reads **Solana mainnet directly** via JSON-RPC (`app/api/wallet/route.ts`):

- `getBalance` for the SOL balance and current slot,
- `getTokenAccountsByOwner` for **both** the SPL Token program (`Tokenkeg…`) and Token-2022 (`TokenzQd…`),
- held mints are matched to CoinGecko coins, priced, and graded: long tail share of value, value weighted tail risk, abyss share.

Read-only by design: no wallet connection, no signing, no keys, nothing stored. Invalid addresses and RPC rate limits produce plain language errors; mints with no CoinGecko price are listed as **unpriced**. values are never invented. `SOLANA_RPC_URL` can point at your own RPC endpoint; the default is the public mainnet RPC.

## Run it

```bash
npm install
npm run dev            # http://localhost:3210. snapshot mode, no key needed
```

### Going live with a CoinGecko key (e.g. the hackathon Analyst key)

The key is read **server side only** and must never be committed, pasted into chat, or shown in a video.

**Locally:** create `.env.local` in the repo root (already covered by `.gitignore`) containing exactly:

```bash
COINGECKO_API_KEY=<your key>
COINGECKO_PLAN=analyst
```

Then restart `npm run dev`. the badge should switch from **DEMO SNAPSHOT** to **LIVE** automatically. (`COINGECKO_PLAN=analyst` matters: it selects the pro host + `x-cg-pro-api-key` header. Use `demo` only for a free Demo key.)

**On Vercel:** Project to **Settings to Environment Variables** to add `COINGECKO_API_KEY` and `COINGECKO_PLAN=analyst` for the **Production** environment to **redeploy**. The live URL's badge should then read **LIVE**.

Production: `npm run build && npm start`. Deploys as-is to Vercel or any Node host. set the env vars above in the deployment's environment settings, never in code.

```bash
npm test   # scoring + CoinGecko plan-routing unit tests
```

## Environment variables

See [`.env.example`](.env.example). `COINGECKO_API_KEY` (optional, server-only; snapshot mode without it), `COINGECKO_PLAN` (`demo` default; `analyst`/`pro` for paid plans), `SOLANA_RPC_URL` (optional), `LONG_TAIL_FORCE_SNAPSHOT=1` (optional demo switch), `COINGECKO_API_BASE` (optional, local mock testing only. leave unset in production).

## Stack

Next.js (App Router) + React + TypeScript, GSAP for entrance motion and count ups, a hand drawn canvas radar scope and SVG sparklines. Design language: radar console. Warm chart paper background, simple but designed, with a fine dot grid, faint coordinate lines and quiet radar rings, white cards, one dark green radar scope, orange accent, plain readable text with no tiny grey microtext for important information. Bars follow editorial data bar discipline: thick bars, value and share at the end of each bar, one colour per meaning, neat alignment, no ornament. A single file preview (`scripts/make-preview.mjs` builds it, sharing `app/globals.css` verbatim) mirrors the app with the snapshot and logos embedded. Token logos are the real CoinGecko coin images, fetched at build time by `scripts/fetch-logos.py`, resized to 64px WebP and served locally from `public/logos/` (500 of 500 snapshot markets, 270 of 270 long tail universe tokens), so nothing is hotlinked and logos render offline. Token logos are third party marks shown for identification only, source CoinGecko. A designed letter tile is only the fallback when a logo is missing. Icons are a hand drawn set and every icon is animated with purposeful ambient motion plus hover and press reactions, with a static reduced motion fallback. No database; a 5 minute in-memory cache keeps CoinGecko usage polite.

## Encoded assets

This repository was first published through a text-only snapshot push route that rejects binary files, so the binary assets are stored base64-encoded as text and decoded back to byte-identical originals (verified with `cmp`) by [`scripts/decode-assets.mjs`](scripts/decode-assets.mjs), which runs automatically on `predev` and `prebuild`. A fresh checkout and a Vercel build both need no manual step.

- [`data/logos-base64.json`](data/logos-base64.json): the 500 real token logos, decoded to `public/logos/`.
- [`data/screenshots-base64.json`](data/screenshots-base64.json): the 4 README screenshots, decoded to `public/screenshots/` and served by the app at `/screenshots/<file>`.

The decoded output directories are gitignored. GitHub cannot render an image stored as base64 text inside a JSON file, which is why the screenshots are listed by filename above and served by the deployed app instead of embedded here. The app you deploy from this repo is identical either way: same logos, same screenshots, same code.

## Honest limits

- Scores are transparent arithmetic on public market data. navigation aids, not financial advice or buy/sell signals.
- The mint map is captured with the snapshot; a brand new token may show as unpriced in wallet check until the snapshot is refreshed.
- Without a CoinGecko key configured (or if a live call fails) the market data is a labelled snapshot, not live. the badge always says which. The public Solana RPC is rate limited and wallet check degrades to a retry message instead of failing silently.
