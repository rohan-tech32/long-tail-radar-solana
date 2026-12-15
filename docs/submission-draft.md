# Submission draft. Long Tail Radar (Analytics, Data & Media)

Paste-ready English text for the Superteam Earn form. Fill the video link after recording. Do not paste any API key anywhere in the form.

**Project name:** Long Tail Radar

**Tagline:** One radar screen for Solana's small tokens. Survival and risk scores for more than 270 tokens outside the top 100, token group trends, and a read only wallet check, powered by the CoinGecko API and the Solana network.

**Live app:** https://long-tail-radar-solana.vercel.app
**GitHub repo:** https://github.com/rohan-tech32/long-tail-radar-solana
**Demo video (≤3 min):** [paste YouTube/Loom/X link]

**Description:**
Everyone watches the top 100 coins. The money, and the danger, is in the small tokens below them. There are hundreds of Solana tokens where trading is thin, prices swing hard, and the real question is simple. Can I sell this tomorrow? Long Tail Radar puts those tokens on one radar screen. It pulls Solana tokens from the CoinGecko API and keeps the small ones: outside the global top 100, total value under $2B, with stable coins, copied coins from other networks, staking receipts, and stock or fund tokens left out. Every token gets two scores. The survival score asks whether it can keep trading tomorrow. The risk score asks how much it can hurt you today. Tokens are grouped from Continental shelf, the safest, to The abyss, the riskiest. The first screen leads with a clear headline and why it matters, a clickable radar where closer to the center means safer, the strongest token groups of the day, and the biggest winners and losers of the day. The explorer searches, filters and sorts every token with a full breakdown for each one. Wallet check reads any Solana wallet live and shows how much of it sits in small, risky tokens. Without a CoinGecko key the app runs on a saved snapshot of real public CoinGecko data under a yellow DEMO SNAPSHOT badge with the capture time. With a key set on the server it switches to live data on its own. Data is never mislabelled.

**How the CoinGecko API is used:** CoinGecko is the core and only market data source. Calls happen on the server, so the key never reaches the browser. The markets endpoint for the Solana ecosystem (2 pages of 250, with price lines and 24 hour, 7 day and 30 day changes) supplies the token list, prices, trading volume, total value and distance from the highest price ever, behind every score and insight. The categories endpoint drives the token group trends. The coin list endpoint maps each coin to its Solana token address for the wallet check. With COINGECKO_API_KEY in the server environment the app runs live. Without a key it serves a saved snapshot of real public CoinGecko data under a yellow DEMO SNAPSHOT badge with the capture time.

**How Solana is used:** Real reads from the live Solana network. Wallet check reads the SOL balance and all token accounts, for both token programs, matches each held token to a CoinGecko coin, and reports the share in small tokens, the overall risk, and the share in the riskiest group. Read only. No signing, no keys, nothing stored. Tokens with no CoinGecko price are shown with no price. Values are never made up.

**Built during the hackathon:** New product written from scratch during the 1 to 15 December 2026 window (Next.js + React + TypeScript + Tailwind + GSAP). Scoring formulas are documented in the app under How it works and covered by unit tests.

**Team:** rohan. X: @VoTanjirou
