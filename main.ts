// EMBERWIND — mail runs over the Caldera Isles (Node 22, standard library only).
// The game is this directory's game/ folder: plain static files a desktop browser
// loads offline (game/index.html plus its ES modules, no library, no network request).
// Fly a little mail plane over five volcano isles: thread 10 lantern rings, work
// 13 mail contracts, mind fuel, hull, stall and ash-storm gusts — and when Mount
// Emberwind erupts (90-second cycle), surf its ash plume for +28 m/s lift, ember
// charge and coins while dodging telegraphed cinder bombs. Then grease the
// landing at Port Saffron RWY 36. Chase and cockpit views, lit instruments,
// procedural WebAudio. This program hands the game in: it copies game/ and
// screenshots/ beside this file to /output and writes /output/dossier.json with
// the vendored make.fun library. Outside the grader, MAKEFUN_OUTPUT_DIR stands
// in for /output:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Play it: serve game/ with any static server and open index.html.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log('EMBERWIND handed in: game/, screenshots/, dossier.json ->', out);
} catch (err) {
  if (err instanceof DossierError) console.error('dossier refused:', err.message);
  process.exitCode = 1;
}
