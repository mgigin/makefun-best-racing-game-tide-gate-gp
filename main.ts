// TIDE GATE GP hand-in program.
// Copies the playable game and its screenshots into the output directory,
// then writes the dossier the judge reads, built by the kit library.
import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR || '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

const dossier = buildDossier(here, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
});
writeFileSync(join(out, 'dossier.json'), dossier);
console.log('TIDE GATE GP: game, screenshots and dossier written to', out);

// TIDE GATE GP dossier note: final-lap causeway sprint, six flood gates,
// water 2.2m rising past the 2.4m deck, seven rivals, lap 3 of 3.
