import { describe, it, expect } from 'vitest';
import { fileURLToPath } from 'node:url';
import { existsSync, readFileSync } from 'node:fs';
// @ts-expect-error: emaki-cli ships plain JS without types
import { postsFor, project, storyUrl, validate } from '@senseihq/emaki-cli';

// The video pipeline runs on emaki-cli (docs/spec/layout.md in sensei-hq/emaki): emaki.config.json at the repo root
// names where this site keeps its films, articles and campaign, so `emaki` reads them where they are.
const ROOT = fileURLToPath(new URL('../../..', import.meta.url));

describe('emaki reads this site where it is', () => {
  it('finds every film and article through the layout', () => {
    const p = project(ROOT);
    expect(p.site.defaultLocale).toBe('en');
    expect(p.layout.film('sensei-relay')).toBe(`${ROOT}packages/content/src/motion/films/sensei-relay`);
    expect(p.layout.story('sensei-relay', 'en')).toBe(`${ROOT}packages/content/src/content/articles/sensei-relay.json`);
  });

  it('validates clean (problems only; notes allowed)', () => {
    const r = validate(project(ROOT));
    // The placeholder Shorts still await design (PENDING in sites/com/tests/film-frames.spec.ts): their close
    // scenes name a 'brand' logo that does not exist yet, which emaki 0.15's geometry checks report. Every other
    // film must validate clean; drop a slug from PENDING as its Short is designed.
    const pending = new Set([
      'short-ai-supply-chain-risk', 'short-comments-on-tables-and-columns', 'short-constraints-are-documentation',
      'short-data-and-model-poisoning', 'short-enums-or-lookup-tables', 'short-excessive-agency',
      'short-indirect-prompt-injection', 'short-lookup-tables-done-right', 'short-naming-conventions',
      'short-prompt-injection-one-email', 'short-schemas-as-namespaces', 'short-sensitive-information-disclosure',
      'short-unbounded-consumption', 'short-views-vs-materialized-views',
    ]);
    const knownPending = (l: string) => l.includes("unknown logo 'brand'") && [...pending].some((s) => l.startsWith(`film ${s}:`));
    expect(r.lines.filter((l: string) => !l.includes('(info)') && !knownPending(l))).toEqual([]);
  });

  // Product articles (app sensei, practice) live on .com; library articles on .org (stage.py's site_links rule).
  it('links each article on the site it lives on', () => {
    const p = project(ROOT);
    expect(storyUrl(p, 'sensei-relay', 'en')).toBe('https://sensei-hq.com/articles/sensei-relay');
    const index: { slug: string; app?: string }[] = JSON.parse(readFileSync(p.layout.storyIndex, 'utf-8'));
    const lib = index.find((s) => s.app === 'dbd')!.slug;
    expect(lib).toBeTruthy();
    expect(storyUrl(p, lib, 'en')).toBe(`https://sensei-hq.org/articles/${lib}`);
  });

  // The films already staged keep the text they were staged with (films/<slug>/post.json, stage.py's), now where
  // `emaki stage` reads it; every article link in it points at the site the article lives on.
  it.each(['ai-security-essentials', 'sensei-relay', 'stop-repeating-yourself', 'working-with-ai-without-overload'])(
    '%s: emaki stages its post text, linking the article on its own site',
    (slug) => {
      const p = project(ROOT);
      const posts = postsFor(p, slug, 'en') as Record<string, [Record<string, unknown>, unknown[]]>;
      expect(Object.keys(posts).sort()).toEqual(['instagram_reel', 'x', 'youtube']);
      const text = JSON.stringify(Object.values(posts).map(([post]) => post));
      const links = [...text.matchAll(/https:\/\/sensei-hq\.(?:com|org)\/articles\/[\w-]+/g)].map((m) => m[0]);
      expect(links.length).toBeGreaterThan(0);
      for (const l of links) expect(l).toBe(storyUrl(p, slug, 'en'));
    }
  );

  // A campaign day's Short is its own film, short-<slug>, beside the story's wide film (articles-data.ts plays it).
  it('stages a campaign day from its Short film', () => {
    const p = project(ROOT);
    expect(p.layout.shortFilm('how-ai-goes-wrong')).toBe('short-how-ai-goes-wrong');
    expect(p.layout.shortFilm('sensei-relay')).toBe('sensei-relay');
  });

  // The pipeline runs on emaki; the retired Python film tools are not wired into any script.
  it('no package script runs a retired film tool', () => {
    const pkg = JSON.parse(readFileSync(`${ROOT}package.json`, 'utf-8')) as { scripts: Record<string, string> };
    const retired = /films\/tools\/(render|build|stage|short_build|fit|publish)\.py|cd films\/tools/;
    expect(Object.entries(pkg.scripts).filter(([, cmd]) => retired.test(cmd))).toEqual([]);
  });

  // Narration on the site: every published story's film (or its Short film) to the media bucket, as
  // scripts/sync_voice.py did; emaki 0.13 `voice-web --published` replaces it.
  it('narration syncs with emaki voice-web --published; sync_voice.py is retired', () => {
    const pkg = JSON.parse(readFileSync(`${ROOT}package.json`, 'utf-8')) as { scripts: Record<string, string> };
    expect(pkg.scripts['voice:sync']).toBe('emaki voice-web --published');
    expect(existsSync(`${ROOT}scripts/sync_voice.py`)).toBe(false);
  });
});
