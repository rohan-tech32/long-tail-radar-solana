# Changelog

Build history for Long Tail Radar, built during the Long Tail hackathon
window (1 to 15 December 2026). This repository was first published as a
single snapshot commit through a text-only push route, so the local commit
history is recorded here with its original hashes and times (WIB, UTC+7).
The snapshot content is local commit `43f0ec6` plus the encoded-assets
change described at the end.

## v1, first preview build

- `255f8b2` 14 Dec 2026 21:43 WIB. Long Tail Radar: Solana long-tail
  survival analytics (CoinGecko API + Solana RPC), snapshot mode with
  live-ready env switch. Next.js app, four screens (The Deep overview,
  token explorer, wallet check, methodology), real keyless CoinGecko
  snapshot labelled DEMO SNAPSHOT, wallet holdings live from Solana RPC.
- `1b55e2d` 14 Dec 2026 21:54 WIB. Verify live CoinGecko path against a
  local mock; document Analyst key placement. Plan routing: analyst plan
  uses the pro host and header, demo plan the demo host and header, any
  failure falls back to the labelled snapshot.

## v2 to v3, Market Board redesign

- `226aeba` 14 Dec 2026 22:43 WIB. Market Board redesign: fix universe
  leak (stablecoins, wrapped assets and tokenized stocks removed, universe
  cleaned to 270 tokens), explorer honest count with load more, dash copy
  removed, wallet progress and retry.

## v4 to v5, craft round and revert

- `d62bc26` 14 Dec 2026 22:55 WIB. Craft v4: designed panels, chart
  instruments, segmented bars, living icons, real token logos fetched for
  all 500 markets (270 in the universe).
- `aef4a13` 14 Dec 2026 23:03 WIB. Revert to v3 Market Board design, keep
  real token logos and living icons only. The v4 ornament layer read as
  generic, so it was removed on review.

## v6 to v7, radar console

- `37d4f66` 15 Dec 2026 00:50 WIB. Radar console v6: real radar scope
  hero (concentric tier rings, bearing ticks, rotating sweep, blips sized
  by volume), plain readable text, simple designed background.
- `d275677` 15 Dec 2026 00:59 WIB. v7: anchor radar labels to blips with
  leader lines, plain language copy pass, logo sockets so token logos sit
  like coins in slots, start here hook.

## v8 to v9, detail modal and click fixes

- `3c60cca` 15 Dec 2026 01:10 WIB. v8: designed token detail modal with a
  real price chart (axes, grid, labels, hover crosshair, high and low
  markers), survival and risk meters with labelled scale zones.
- `4da6622` 15 Dec 2026 01:25 WIB. v9: radar clicks open the modal, fix
  dead Full detail button, designed bars, strip and background.

## v10 to v11, editorial bars

- `57cc61a` 15 Dec 2026 01:30 WIB. v10: simple neat bars, remove stripe,
  end cap, rank chip and tick ornament.
- `d740641` 15 Dec 2026 01:40 WIB. v11: editorial data bars (thick bars,
  value and share at the end of each bar, baseline rule on the survival
  strip), chosen from three researched treatments.

## Submit preparation

- `43f0ec6` 15 Dec 2026 01:50 WIB. Submit prep: v11 docs, demo
  storyboard, submit checklist, lean public repo, secrets scan clean.
- Encoded assets (this snapshot): token logos and README screenshots are
  stored base64-encoded in `data/` and decoded byte-identical at
  predev/prebuild, because the first publish route accepts text files
  only. See README "Encoded assets".
