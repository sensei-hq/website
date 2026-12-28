import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import type { SceneSpec } from '@senseihq/emaki';

// Film review 2026-12-28 (sites/com/src/lib/film-review.json): the defects of short-file-path-is-the-entity-name that the scene data shows.
const SLUG = 'short-file-path-is-the-entity-name';
const DIR = new URL(`../films/${SLUG}/`, import.meta.url);
const scenes: Record<string, SceneSpec> = Object.fromEntries(
  readdirSync(DIR).filter((n) => /^scene-.*\.json$/.test(n)).map((n) => [n.slice(6, -5), JSON.parse(readFileSync(new URL(n, DIR), 'utf8'))]),
);
type Track = SceneSpec['tracks'][number] & { target: string; effect?: string; prop?: string; base?: string; template?: string; t0: number; from?: number };
const tracks = (s: SceneSpec) => s.tracks as Track[];
// Every class that sits on a .tag element (look.css centres a tag on its left value with translate(-50%,0)).
const tagClasses = (s: SceneSpec) => {
  const markup = JSON.stringify(s.components);
  const out = new Set<string>();
  for (const m of markup.matchAll(/class=\\?['"]([^'"\\]+)/g)) if (m[1].split(/\s+/).includes('tag')) m[1].split(/\s+/).forEach((c) => out.add(c));
  out.delete('tag');
  return out;
};

describe(`${SLUG}: film review`, () => {
  it('centres every tag on its left value: no track drops the translate(-50%,0) of .tag', () => {
    const bad: string[] = [];
    for (const [id, s] of Object.entries(scenes)) {
      const tags = tagClasses(s);
      for (const tr of tracks(s)) {
        if (!tags.has(tr.target.replace(/^\./, ''))) continue;
        const keeps = tr.effect === 'pop' ? /translate\(-50%/.test(tr.base ?? '')
          : tr.kind === 'tween' && tr.prop === 'transform' ? /translate\(-50%/.test(tr.template ?? '')
          : tr.kind === 'tween' && tr.prop === 'opacity';
        if (!keeps) bad.push(`${id} ${tr.target} (${tr.effect ?? tr.prop})`);
      }
    }
    expect(bad).toEqual([]);
  });

  it('keeps every drawn wire hidden until its draw starts (no round-cap dot before the line)', () => {
    const bad: string[] = [];
    for (const [id, s] of Object.entries(scenes))
      for (const d of tracks(s).filter((t) => t.effect === 'draw')) {
        const hide = tracks(s).find((t) => t.target === d.target && t.kind === 'tween' && t.prop === 'opacity');
        if (!hide || hide.from !== 0 || hide.t0 < d.t0) bad.push(`${id} ${d.target}`);
      }
    expect(bad).toEqual([]);
  });

  it("manifest: 'Illustrative example' arrives after the 'out of sync' tag, not from frame 0", () => {
    const s = scenes.manifest;
    const tag = tracks(s).find((t) => t.target === '.manifest-tag')!;
    const note = tracks(s).find((t) => t.target === '.manifest-note');
    expect(note, 'a track for .manifest-note').toBeDefined();
    expect(note!.t0).toBeGreaterThan(tag.t0);
  });
});
