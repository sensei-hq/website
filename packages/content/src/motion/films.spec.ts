import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FILMS, film, hasJsonScene, takeUrl, timeline } from './films.js';
import { validateScene, type SceneSpec } from '@senseihq/emaki';

// Scene sources on disk: JSON first, JS modules where a scene needs code.
const sceneModules = import.meta.glob('./films/*/scene-*.js');
const lookFiles = import.meta.glob('./films/*/look.css');
const scoreFiles = import.meta.glob('./films/*/score.js');
const voiceScripts = import.meta.glob('./films/*/voice/*.json', { eager: true, import: 'default' });
// fs, not a ?raw glob: Vitest resolves raw globs to empty strings.
const lookCss = (slug: string) => readFileSync(new URL(`./films/${slug}/look.css`, import.meta.url), 'utf8');
// JSON scenes, preferred over the module where present.
const jsonScenes = import.meta.glob<SceneSpec>('./films/*/scene-*.json', { eager: true, import: 'default' });

// Recorded voiceover takes for stop-repeating-yourself, in seconds, rounded UP to 0.1 s from the
// ElevenLabs takes measured 2026-11-14 (Jeremy, eleven_v4). The build starts each take LEAD s into
// its scene and needs TAIL s after it (emaki build: lead/tail); a scene shorter than LEAD + take +
// TAIL freezes its last frame to fit. If the takes are ever regenerated, re-measure with
// `bunx emaki build <slug> --check` and update these.
const LEAD = 0.6;
const TAIL = 1.2;
const TAKES: Record<string, number> = {
  repeat: 6.6,
  causes: 10.5,
  read: 12.9,
  rules: 10.3,
  depth: 13.1,
  measure: 8.8,
  close: 3.1,
};

describe('motion films', () => {
  it('ships a scene source for every scene of every film (JSON preferred, JS allowed)', () => {
    expect(FILMS.length).toBeGreaterThan(0);
    for (const f of FILMS) {
      for (const s of f.scenes) {
        const json = `./films/${f.slug}/scene-${s.id}.json`;
        const js = `./films/${f.slug}/scene-${s.id}.js`;
        expect(json in jsonScenes || js in sceneModules, `${f.slug}/${s.id} needs ${json} or ${js}`).toBe(true);
      }
    }
  });

  it('ships a voice script covering every scene of every film', () => {
    for (const f of FILMS) {
      const p = `./films/${f.slug}/voice/en.json`;
      expect(p in voiceScripts, `${f.slug} voice script`).toBe(true);
      if (!(p in voiceScripts)) continue;
      const lines = (voiceScripts as Record<string, { scene: string; text: string }[]>)[p];
      expect(lines.map((l) => l.scene), `${f.slug} scenes`).toEqual(f.scenes.map((s) => s.id));
      for (const l of lines) expect(l.text.trim().length, `${f.slug}/${l.scene} text`).toBeGreaterThan(0);
    }
  });

  it('every film opts into dark mode with a dark background', () => {
    for (const f of FILMS) {
      expect(f.dark?.background, `${f.slug} dark.background`).toBe('#1E1B18');
    }
  });

  it('every look redefines its tokens for dark mode', () => {
    for (const f of FILMS) {
      expect(lookCss(f.slug).includes('#stage[data-mode="dark"]'), f.slug).toBe(true);
    }
  });

  it('every look pins a night scope for dark surfaces', () => {
    for (const f of FILMS) {
      expect(lookCss(f.slug).includes('#stage[data-mode="dark"] .night'), f.slug).toBe(true);
    }
  });

  it('ships a look and a score for every film', () => {
    for (const f of FILMS) {
      expect(lookFiles, `${f.slug}/look.css`).toHaveProperty(`./films/${f.slug}/look.css`);
      expect(scoreFiles, `${f.slug}/score.js`).toHaveProperty(`./films/${f.slug}/score.js`);
    }
  });

  it('stop-repeating-yourself fits its recorded voiceover with no frozen holds', () => {
    const f = film('stop-repeating-yourself')!;
    for (const s of f.scenes) {
      expect(s.dur, `${s.id}: need ${LEAD + TAKES[s.id] + TAIL}s`).toBeGreaterThanOrEqual(
        LEAD + TAKES[s.id] + TAIL,
      );
    }
  });

  it('stop-repeating-yourself runs 82 s across 7 scenes', () => {
    const f = film('stop-repeating-yourself')!;
    expect(f.scenes.map((s) => s.id)).toEqual([
      'repeat',
      'causes',
      'read',
      'rules',
      'depth',
      'measure',
      'close',
    ]);
    expect(timeline(f).duration).toBeCloseTo(82, 6);
  });

  // Running totals after `emaki fit` stretches each scene to its recorded take (LEAD + take + TAIL).
  // Measured 2026-11-15; regenerating takes changes these (run `emaki fit`, update, re-render).
  it('runs each film long enough for its recorded takes', () => {
    const expected: Record<string, number> = {
      'stop-repeating-yourself': 82,
      'sensei-relay': 55.8,
      'ai-security-essentials': 144.7,
      'working-with-ai-without-overload': 87,
    };
    for (const [slug, total] of Object.entries(expected)) {
      expect(timeline(film(slug)!).duration, slug).toBeCloseTo(total, 6);
    }
  });

  // films/ is gitignored, so this only runs where the film folders exist (local renders, never CI).
  const here = dirname(fileURLToPath(import.meta.url));
  // The repo root: the nearest folder holding .git (dir, or a worktree's file).
  const repoRoot = (dir: string): string =>
    existsSync(join(dir, '.git')) || dirname(dir) === dir ? dir : repoRoot(dirname(dir));
  for (const f of FILMS) {
    const buildCopy = join(repoRoot(here), 'films', f.slug, 'film.json');
    it.runIf(existsSync(buildCopy))(`${f.slug} stays in sync with its films/film.json`, () => {
      const tl = timeline(f);
      const build = JSON.parse(readFileSync(buildCopy, 'utf8')) as {
        length: number;
        scenes: { id: string; start: number; dur: number }[];
      };
      expect(build.length).toBeCloseTo(tl.duration, 6);
      expect(build.scenes.map((s) => s.id)).toEqual(tl.scenes.map((s) => s.id));
      for (const [i, s] of tl.scenes.entries()) {
        expect(build.scenes[i].start, `${s.id} start`).toBeCloseTo(s.start, 6);
        expect(build.scenes[i].dur, `${s.id} dur`).toBeCloseTo(s.dur, 6);
      }
    });
  }

  // The player plays timing.json's running time as written, while the site's index (FILMS) never lets a scene run
  // shorter than it was animated. A timing shorter than the design makes the two disagree: the next scene starts
  // inside this one's slot in the show and the render, and every later scene drifts against its voice.
  it('no timing.json runs a scene shorter than it was animated', () => {
    const timings = import.meta.glob<{ scenes?: Record<string, { dur?: number; holds?: [number, number][] }> }>(
      './films/*/timing.json',
      { eager: true, import: 'default' }
    );
    const short: string[] = [];
    for (const f of FILMS) {
      const tm = timings[`./films/${f.slug}/timing.json`]?.scenes ?? {};
      for (const s of f.scenes) {
        const t = tm[s.id];
        const min = s.design + (t?.holds ?? []).reduce((n, h) => n + h[1], 0);
        if (t?.dur !== undefined && t.dur < min - 1e-6) short.push(`${f.slug}/${s.id}: ${t.dur} < ${min}`);
      }
    }
    expect(short).toEqual([]);
  });

  it('prefers JSON scenes where they exist, modules elsewhere', () => {
    for (const id of ['hook', 'problem', 'pair', 'sensei', 'close']) {
      expect(hasJsonScene('measure-right-work', id), id).toBe(true);
    }
    expect(hasJsonScene('sensei-relay', 'dispatch')).toBe(false);
    expect(hasJsonScene('no-film', 'nope')).toBe(false);
  });

  it('every JSON scene validates and covers a real scene id', () => {
    const paths = Object.keys(jsonScenes);
    expect(paths.length).toBeGreaterThan(0);
    for (const [path, spec] of Object.entries(jsonScenes)) {
      expect(validateScene(spec), path).toEqual([]);
      const [, slug, id] = path.match(/\.\/films\/(.+)\/scene-(.+)\.json/)!;
      expect(film(slug)?.scenes.some((s) => s.id === id), path).toBe(true);
    }
  });
});

describe('ai-security-essentials scenes', () => {
  const sceneJs = (id: string) =>
    readFileSync(new URL(`./films/ai-security-essentials/scene-${id}.js`, import.meta.url), 'utf8');

  it('scene 2 drops its cards top-to-bottom in voiceover order', () => {
    const js = sceneJs('top10');
    const cols = [...js.matchAll(/col\('([^']+)', \[([^\]]+)\]\)/g)].map((m) => ({
      title: m[1],
      ids: [...m[2].matchAll(/'(\d+)'/g)].map((d) => d[1]),
    }));
    expect(cols.map((c) => c.title)).toEqual(['What goes in', 'What comes out', 'What it can do']);
    const flat = cols.flatMap((c) => c.ids);
    expect([...flat].sort()).toEqual(['01', '02', '03', '04', '05', '06', '07', '08', '09', '10']);

    // Column order follows the take: each risk sits where the voiceover names it.
    const lines = voiceScripts['./films/ai-security-essentials/voice/en.json'] as {
      scene: string;
      text: string;
    }[];
    const take = lines.find((l) => l.scene === 'top10')!.text;
    const cue: Record<string, string> = {
      '01': 'injection',
      '05': 'poisoning',
      '04': 'supply chain',
      '09': 'retrieval',
      '02': 'leaks',
      '07': 'misinformation',
      '08': 'exposed context',
      '10': 'unchecked output',
      '03': 'excessive agency',
      '06': 'runaway',
    };
    for (const id of flat) expect(take.indexOf(cue[id]), `cue ${id}`).toBeGreaterThanOrEqual(0);
    const byVo = [...flat].sort((a, b) => take.indexOf(cue[a]) - take.indexOf(cue[b]));
    expect(flat, 'card order follows the voiceover').toEqual(byVo);

    // Land times run top-to-bottom within each column, so no card drops out of place.
    const land = js
      .match(/const LAND = \[([^\]]+)\]/)![1]
      .split(',')
      .map(Number);
    expect(land).toHaveLength(10);
    for (const c of cols) {
      const times = c.ids.map((id) => land[Number(id) - 1]);
      expect([...times].sort((a, b) => a - b), c.title).toEqual(times);
    }
  });

  it('scene 2 cards carry no number badges', () => {
    const js = sceneJs('top10');
    expect(js, 'no badge element').not.toContain('<b>');
    expect(js, 'no badge column').not.toContain('64px');
  });

  it('keeps inverted ink surfaces dark in dark mode', () => {
    for (const [scene, cls] of [
      ['responsible', 'responsible-base'],
      ['hook', 'hook-tag'],
    ]) {
      const m = sceneJs(scene).match(new RegExp(`class="([^"]*\\b${cls}\\b[^"]*)"`));
      expect(m?.[1].split(/\s+/), cls).toContain('night');
    }
  });
});

describe('dev narration', () => {
  it('maps a campaign short scene to its take by order', () => {
    expect(takeUrl('short-scenes-as-data', 'hook')).toBe('/api/campaign/scenes-as-data/takes/1');
    expect(takeUrl('short-scenes-as-data', 'close')).toBe('/api/campaign/scenes-as-data/takes/5');
  });

  it('maps a wide-film scene to its take by order', () => {
    expect(takeUrl('sensei-relay', 'silos')).toBe('/api/films/sensei-relay/takes/1');
    expect(takeUrl('sensei-relay', 'handover')).toBe('/api/films/sensei-relay/takes/6');
  });

  it('returns null without a film or a scene', () => {
    expect(takeUrl('short-scenes-as-data', 'nope')).toBeNull();
    expect(takeUrl('sensei-relay', 'nope')).toBeNull();
    expect(takeUrl('no-film', 'hook')).toBeNull();
  });
});
