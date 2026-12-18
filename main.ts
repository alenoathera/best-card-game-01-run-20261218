import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const ROOT_DIR = dirname(fileURLToPath(import.meta.url));
const OUT_DIR = process.env.MAKEFUN_OUTPUT_DIR || '/output';

const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(OUT_DIR, { recursive: true });

for (const sub of ['game', 'screenshots']) {
  const dst = join(OUT_DIR, sub);
  rmSync(dst, { recursive: true, force: true });
  cpSync(join(ROOT_DIR, sub), dst, { recursive: true });
}

const dossierPath = join(OUT_DIR, 'dossier.json');
rmSync(dossierPath, { force: true });
const dossier = buildDossier(OUT_DIR, CAPS);
writeFileSync(dossierPath, dossier);
