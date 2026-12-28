import { existsSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test, expect, type Page } from '@playwright/test';
import { probeClips, type Clip } from './support/clip-probe';

// Every frame of every film keeps its pictures whole: no card, tag, label or line of text is cut by the edge of the
// picture, and nothing sits closer than MARGIN px to the stage edge. Each scene is checked where its picture is
// complete (65%, 85% and its last frame), in both orientations. The portrait crops were the usual offenders: a crop
// scaled to the full 1080 px width put whatever stood at its edge on the frame edge (review 2026-12-28).
const MARGIN = 16;
const FILMS_DIR = fileURLToPath(new URL('../../../packages/content/src/motion/films', import.meta.url));
// Shorts still scaffolded (placeholder cards, a 'brand' logo the close cannot load): checked once they are designed.
const PENDING = new Set([
  'short-ai-supply-chain-risk', 'short-comments-on-tables-and-columns', 'short-constraints-are-documentation',
  'short-data-and-model-poisoning', 'short-enums-or-lookup-tables', 'short-excessive-agency',
  'short-indirect-prompt-injection', 'short-lookup-tables-done-right', 'short-naming-conventions',
  'short-prompt-injection-one-email', 'short-schemas-as-namespaces', 'short-sensitive-information-disclosure',
  'short-unbounded-consumption', 'short-views-vs-materialized-views',
]);
const FILMS = readdirSync(FILMS_DIR).filter((f) => existsSync(`${FILMS_DIR}/${f}/film.json`) && !PENDING.has(f)).sort();

type ShowApi = { meta: { scenes: { id: string; start: number; dur: number }[] }; ready: Promise<unknown>; seek: (t: number) => Promise<void> };
const show = (page: Page) => page.evaluate(() => (window as unknown as { __show: ShowApi }).__show.meta);

async function clipsOf(page: Page, slug: string, o: 'landscape' | 'portrait') {
  await page.setViewportSize(o === 'landscape' ? { width: 1920, height: 1080 } : { width: 1080, height: 1920 });
  await page.goto(`/show/${slug}?capture=1&o=${o}`);
  await page.waitForFunction(() => (window as unknown as { __show?: { ready: unknown } }).__show?.ready);
  await page.evaluate(() => (window as unknown as { __show: ShowApi }).__show.ready);
  const found: string[] = [];
  for (const s of (await show(page)).scenes) {
    const seen = new Set<string>();
    for (const t of [s.start + s.dur * 0.65, s.start + s.dur * 0.85, s.start + s.dur - 0.15]) {
      await page.evaluate((t) => (window as unknown as { __show: ShowApi }).__show.seek(t), t);
      for (const c of (await page.evaluate(probeClips, MARGIN)) as Clip[]) {
        const line = `${o} ${s.id}: ${c.why} ${c.what} at [${c.rect.join(',')}]`;
        if (!seen.has(c.what + c.why)) found.push(line);
        seen.add(c.what + c.why);
      }
    }
  }
  return found;
}

test.describe('film frames keep their pictures whole', () => {
  test.describe.configure({ timeout: 120_000 });
  for (const slug of FILMS)
    test(slug, async ({ page }) => {
      const found = [...(await clipsOf(page, slug, 'landscape')), ...(await clipsOf(page, slug, 'portrait'))];
      expect(found, `${slug} has pictures cut by the frame edge`).toEqual([]);
    });
});
