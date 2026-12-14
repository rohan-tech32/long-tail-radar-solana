#!/usr/bin/env python3
"""Fetch CoinGecko coin logos for every market in data/snapshot.json.

Build time only. Downloads the small CoinGecko image for each coin,
resizes it to 64px WebP and writes public/logos/<coin-id>.webp plus
lib/logo-manifest.json. The app then serves logos locally, so they
render offline with no hotlinking. Token logos are third party marks
shown for identification. Source: CoinGecko coin images.

Usage: python3 scripts/fetch-logos.py
"""
import io
import json
import os
import urllib.request
from concurrent.futures import ThreadPoolExecutor

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UA = {"User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/130 Safari/537.36",
      "Accept": "image/*"}


def fetch(market):
    url = (market.get("image") or "").replace("/large/", "/small/")
    if not url:
        return market["id"], None
    try:
        req = urllib.request.Request(url, headers=UA)
        raw = urllib.request.urlopen(req, timeout=20).read()
        img = Image.open(io.BytesIO(raw)).convert("RGBA")
        img.thumbnail((64, 64), Image.LANCZOS)
        canvas = Image.new("RGBA", (64, 64), (255, 255, 255, 255))
        canvas.alpha_composite(img, ((64 - img.width) // 2, (64 - img.height) // 2))
        out = io.BytesIO()
        canvas.convert("RGB").save(out, "WEBP", quality=72, method=6)
        return market["id"], out.getvalue()
    except Exception as exc:  # keep going, letter tile is the fallback
        print("miss", market["id"], exc)
        return market["id"], None


def main():
    snapshot = json.load(open(os.path.join(ROOT, "data/snapshot.json")))
    markets = snapshot["markets"]
    outdir = os.path.join(ROOT, "public/logos")
    os.makedirs(outdir, exist_ok=True)
    done = {}
    with ThreadPoolExecutor(max_workers=12) as pool:
        for coin_id, data in pool.map(fetch, markets):
            if data:
                with open(os.path.join(outdir, coin_id + ".webp"), "wb") as fh:
                    fh.write(data)
                done[coin_id] = len(data)
    manifest = sorted(done)
    with open(os.path.join(ROOT, "lib/logo-manifest.json"), "w") as fh:
        json.dump(manifest, fh)
    print(f"logos {len(manifest)} of {len(markets)} markets, "
          f"{sum(done.values()) / 1024:.0f} KB total, "
          f"avg {sum(done.values()) / max(1, len(done)):.0f} B")


if __name__ == "__main__":
    main()
