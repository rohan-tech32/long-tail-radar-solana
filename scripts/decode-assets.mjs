// Decodes the base64 asset bundles in data/ back to their original binary
// files: 500 token logos to public/logos/ and 4 README screenshots to
// public/screenshots/. Runs automatically via the predev and prebuild npm
// hooks, so a fresh checkout or a Vercel build needs no manual step.
//
// Why encoded at all: this repository was first published through a
// text-only snapshot push route that rejects binary files. The decoded
// files are byte-identical to the originals (verified with cmp), and the
// decoded output directories are gitignored. See README "Encoded assets".
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';

function decodeBundle(bundlePath, outDir) {
  const bundle = JSON.parse(readFileSync(new URL(bundlePath, import.meta.url), 'utf8'));
  mkdirSync(new URL(outDir, import.meta.url), { recursive: true });
  for (const [name, b64] of Object.entries(bundle)) {
    writeFileSync(new URL(`${outDir}/${name}`, import.meta.url), Buffer.from(b64, 'base64'));
  }
  return Object.keys(bundle).length;
}

const logos = decodeBundle('../data/logos-base64.json', '../public/logos');
const screenshots = decodeBundle('../data/screenshots-base64.json', '../public/screenshots');
console.log(`decoded ${logos} token logos and ${screenshots} screenshots`);
