import { cpSync, lstatSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const root = dirname(fileURLToPath(import.meta.url));
const outputDir = resolve(process.env.MAKEFUN_OUTPUT_DIR || '/output');

function requireDirectory(path: string, label: string): void {
  try {
    if (lstatSync(path).isDirectory()) return;
  } catch {
    throw new Error(`Missing required ${label} directory: ${path}`);
  }
  throw new Error(`Missing required ${label} directory: ${path}`);
}

function countFiles(path: string): number {
  let count = 0;
  for (const entry of readdirSync(path, { withFileTypes: true })) {
    const entryPath = join(path, entry.name);
    if (entry.isDirectory()) count += countFiles(entryPath);
    else count++;
  }
  return count;
}

try {
  const gameDir = join(root, 'game');
  const screenshotsDir = join(root, 'screenshots');
  requireDirectory(gameDir, 'game');
  requireDirectory(screenshotsDir, 'screenshots');

  mkdirSync(outputDir, { recursive: true });
  cpSync(gameDir, join(outputDir, 'game'), { recursive: true });
  cpSync(screenshotsDir, join(outputDir, 'screenshots'), { recursive: true });

  const copiedFiles = countFiles(gameDir) + countFiles(screenshotsDir);
  const dossier = buildDossier(outputDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  });
  writeFileSync(join(outputDir, 'dossier.json'), dossier);

  console.log(`Copied ${copiedFiles} files; dossier.json is ${dossier.byteLength} bytes.`);
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
