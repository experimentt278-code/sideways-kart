// SIDEWAYS - hand-in program (Node 22, standard library only).
//
// The game is this repository's game/ folder: plain static files a desktop browser opens with no
// network request. This program copies game/ and screenshots/ into the output directory and writes
// dossier.json there with the vendored make.fun library, which is the summary the judge reads.
//
// Locally:   MAKEFUN_OUTPUT_DIR=out node main.ts
// In the grader the output directory is /output.

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const repo = fileURLToPath(new URL('.', import.meta.url));
const output = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const gameDir = join(repo, 'game');
const shotsDir = join(repo, 'screenshots');

function die(why: string): never {
  console.error(`main.ts: ${why}`);
  process.exit(1);
}

if (!existsSync(gameDir) || !statSync(gameDir).isDirectory()) die(`no game/ directory beside main.ts (looked in ${gameDir})`);
if (!existsSync(shotsDir) || !statSync(shotsDir).isDirectory()) die(`no screenshots/ directory beside main.ts (looked in ${shotsDir})`);

mkdirSync(output, { recursive: true });
cpSync(gameDir, join(output, 'game'), { recursive: true });
cpSync(shotsDir, join(output, 'screenshots'), { recursive: true });

// The scorer's caps: the same numbers the starter hands buildDossier, so a local run refuses what the
// grader would refuse instead of failing after the upload.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

let dossier: Uint8Array;
try {
  dossier = buildDossier(output, caps);
} catch (err) {
  if (err instanceof DossierError) die(`buildDossier refused this entry: ${err.message}`);
  throw err;
}
writeFileSync(join(output, 'dossier.json'), dossier);

const files = countFiles(join(output, 'game')) + countFiles(join(output, 'screenshots')) + 1;
console.log(`main.ts: copied ${files} files to ${output} and wrote dossier.json, ${dossier.byteLength} bytes`);

function countFiles(dir: string): number {
  let n = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    n += entry.isDirectory() ? countFiles(join(dir, entry.name)) : 1;
  }
  return n;
}
