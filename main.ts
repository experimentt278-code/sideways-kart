import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const root = fileURLToPath(new URL('.', import.meta.url));
const output = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const game = join(root, 'game');
const screenshots = join(root, 'screenshots');

function stop(message: string): never {
  console.error(`main.ts: ${message}`);
  process.exit(1);
}

for (const [name, path] of [['game/', game], ['screenshots/', screenshots]]) {
  if (!existsSync(path) || !statSync(path).isDirectory()) {
    stop(`required ${name} directory is missing (${path})`);
  }
}

mkdirSync(output, { recursive: true });
cpSync(game, join(output, 'game'), { recursive: true });
cpSync(screenshots, join(output, 'screenshots'), { recursive: true });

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
} catch (error) {
  if (error instanceof DossierError) {
    stop(`cannot build dossier: ${error.message}`);
  }
  throw error;
}

writeFileSync(join(output, 'dossier.json'), dossier);
const copied = countFiles(join(output, 'game')) + countFiles(join(output, 'screenshots'));
console.log(`main.ts: copied ${copied} files; dossier.json is ${dossier.byteLength} bytes in ${output}`);

function countFiles(directory: string): number {
  let total = 0;
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    total += entry.isDirectory() ? countFiles(path) : 1;
  }
  return total;
}
