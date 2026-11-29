// Dev-only campaign helpers (server): production state of a campaign Short. A day's Short is the motion film
// short-<slug>; its takes and outputs live in production/<film>/en/ (gitignored), where emaki-cli reads and writes
// them (docs/posting.md). No $app imports: unit-testable under node.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { productionDir, repoRoot } from './repo.js';

export interface TakeInfo {
  n: number;
  bytes: number;
  mtime: number;
}

/** The motion film of a day's Short (emaki.config.json layout.shortFilm). */
export const shortFilm = (slug: string) => `short-${slug}`;

const filmJson = (film: string) => join(repoRoot(), 'packages', 'content', 'src', 'motion', 'films', film, 'film.json');

/** True when the slug names a day whose Short film exists. */
export const isShort = (slug: string) => /^[a-z0-9-]+$/.test(slug) && existsSync(filmJson(shortFilm(slug)));

/** A film's take N (production/<film>/en/takes/take-NN.wav). */
export const takeFile = (film: string, n: string) => productionDir(film, 'takes', `take-${n.padStart(2, '0')}.wav`);

/** Recorded takes (take-NN.wav) and the beat count from the Short's film.json. */
export function takesStatus(slug: string): { beats: number; takes: TakeInfo[] } {
  const film = shortFilm(slug);
  let beats = 0;
  try {
    beats = (JSON.parse(readFileSync(filmJson(film), 'utf8')) as { scenes: unknown[] }).scenes.length;
  } catch {
    return { beats: 0, takes: [] };
  }
  const dir = productionDir(film, 'takes');
  let takes: TakeInfo[] = [];
  try {
    takes = readdirSync(dir)
      .map((f) => /^take-(\d+)\.wav$/.exec(f))
      .filter((m): m is RegExpExecArray => !!m)
      .map((m) => {
        const st = statSync(join(dir, m[0]));
        return { n: Number(m[1]), bytes: st.size, mtime: st.mtimeMs };
      })
      .sort((a, b) => a.n - b.n);
  } catch {
    takes = [];
  }
  return { beats, takes };
}

/** True when emaki built the Short's video (the post). */
export const hasRender = (slug: string) => existsSync(productionDir(shortFilm(slug), 'out', `${shortFilm(slug)}-en-9x16.mp4`));
