# Submit checklist for rohan. Long Tail Radar

Deadline: **15 Dec 2026 23:59 UTC = Wed 16 Dec 2026 06:59 WIB**. Aim to submit on the evening of 15 Dec WIB, not at dawn. Rohan submits himself. Phoenix does not submit, post, or hold keys. Every account step below is rohan's, with Phoenix preparing files and commands.

Status at v11 approval, 15 Dec 01:44 WIB: app approved, audit and docs prepared, nothing pushed, deployed, or submitted yet.

## 1. Create the public GitHub repo (rohan, about 5 minutes)

The name `long-tail-radar` is already used by another entrant, so use a distinguishing name. Suggested, in order:

1. `long-tail-radar-solana`
2. `solana-long-tail-radar`
3. `long-tail-radar-analytics`

Steps:

- [ ] On github.com, signed in as rohan-tech32, create a new **public** repository with one of the names above. Leave it completely empty. No README, no .gitignore, no license from the GitHub form, so the first push is clean.
- [ ] Grant the connected Muse GitHub app access to the new repo, the same way as Bounty Radar (GitHub Settings, Applications, repository access, add this repo).
- [ ] Tell Phoenix the exact repo name. Phoenix then pushes, or rohan runs the commands in step 2 himself.

## 2. Push the source (exact commands)

The repo is about 3 MB of public source once old screenshots are excluded: source, docs, data snapshot, and 500 token logos in `public/logos/` (2.0 MB, WebP, needed by the app). Only four current screenshots stay tracked for the README. The rest stay local.

Once the empty repo exists, from the repo folder:

```bash
cd ~/workspace/long-tail-radar
git remote add origin https://github.com/rohan-tech32/<REPO-NAME>.git
git branch -M main
git push -u origin main
```

Notes:

- A normal `git push` carries the logo WebP files and README screenshots fine. The connected GitHub app route used for Bounty Radar is text oriented and may refuse binary files, so plain git push is the reliable route for this repo. If git asks for credentials, use a GitHub personal access token as the password. Never paste that token into chat.
- After pushing, open the repo page logged out and check: README renders with screenshots, `.env.example` shows empty values, no `.env.local` anywhere.

## 3. Deploy on Vercel (rohan, about 10 minutes)

- [ ] On vercel.com, Add New Project, Import the GitHub repo from step 1.
- [ ] Framework preset: Next.js. Build command `npm run build`. No other settings needed.
- [ ] Before or right after the first deploy, open Project, Settings, Environment Variables, Production, and add exactly:
  - `COINGECKO_API_KEY` with the hackathon Analyst key value from rohan's email. Type or paste it only into Vercel. Never into chat, the repo, or the video.
  - `COINGECKO_PLAN` with value `analyst`. This is essential. It selects the pro host and the correct header. `demo` would send the Analyst key to the wrong place.
  - Optional: `SOLANA_RPC_URL` only if rohan has his own RPC endpoint. Leave unset to use the public mainnet RPC.
- [ ] Redeploy after setting the variables (Deployments, latest, Redeploy), so the running build picks them up.

## 4. Verify live before recording (rohan with Phoenix checking)

- [ ] Open the live URL in a private window. The badge at the top must read **LIVE**, not DEMO SNAPSHOT.
- [ ] Check two or three numbers against coingecko.com at the same moment, for example the price and 24 hour volume of one token in the explorer. Small timing differences are normal. Big differences are not.
- [ ] Click a radar label, open Full detail, search "ray" in the explorer, and run Wallet Check with the public example button. All must work on the live URL.
- [ ] If the badge still says DEMO SNAPSHOT: confirm both variables are in Production, confirm `COINGECKO_PLAN` is exactly `analyst`, redeploy once more, and hard refresh. If a live CoinGecko call fails, the app falls back to the labelled snapshot by design, so a snapshot badge after correct setup means the key call is failing. Tell Phoenix the badge text and time. Never share the key value.

## 5. Demo video, under 3 minutes (rohan records and uploads)

- [ ] Record the live app following `docs/demo-storyboard.md`. Hook in the first 10 seconds, captions on, no key and no personal wallet on screen.
- [ ] Upload to YouTube, Loom, or X as anyone with the link.
- [ ] Test the link in a private window.

## 6. Submit on Superteam Earn (rohan's account)

- [ ] Open the Analytics track listing: https://superteam.fun/earn/listing/long-tail-analytics-data-and-media-with-coingecko-data/
- [ ] Fill the form from `docs/submission-draft.md`: project name Long Tail Radar, tagline, description, live link, GitHub repo link, video link, CoinGecko explanation, Solana explanation, team X handle @VoTanjirou.
- [ ] Double check every link opens logged out. No API key anywhere in the form.
- [ ] Submit before **16 Dec 2026 06:59 WIB**. Screenshot the confirmation for rohan's records.

Results are announced 22 Dec. Rank and prize are not promised. This checklist makes sure the entry is complete, honest, and on time.
