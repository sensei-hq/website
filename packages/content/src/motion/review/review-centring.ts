// Film review 2026-12-28: tags and labels placed by their centre (`left` at the centre x, `transform:translate(-50%,…)`
// in the CSS) drifted right whenever a track wrote its own transform over that translate: `fade` always does, `pop`
// does unless its `base` carries the translate, a transform tween unless its template does. This finds those, reading
// a JSON scene and its film's look.css the way films.spec.ts reads them (fs, not a ?raw glob).
import { readFileSync } from 'node:fs';

type Track = { kind: string; effect?: string; target: string; base?: string; prop?: string; template?: string };
type Component = { type: string; id: string; html?: string; cls?: string; children?: Component[] };
export type JsonScene = { components: Component[]; css: string; tracks: Track[] };

export const filmFile = (slug: string, file: string) => readFileSync(new URL(`../films/${slug}/${file}`, import.meta.url), 'utf8');
export const jsonScene = (slug: string, id: string) => JSON.parse(filmFile(slug, `scene-${id}.json`)) as JsonScene;

/** Every `{ … }` rule of a stylesheet as [selectors, declarations]. */
function rules(css: string): [string[], string][] {
  return [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)].map((m) => [m[1].split(',').map((s) => s.trim()), m[2]]);
}

/** The class lists of the elements a component tree puts on stage. */
function classLists(components: Component[]): string[][] {
  const out: string[][] = [];
  for (const c of components) {
    if (c.cls) out.push(c.cls.split(/\s+/));
    for (const m of (c.html ?? '').matchAll(/class=['"]([^'"]+)['"]/g)) out.push(m[1].split(/\s+/));
    if (c.children) out.push(...classLists(c.children));
  }
  return out;
}

/** True when a track writes a transform that keeps a -50% centring translate. */
const keepsCentre = (tr: Track) =>
  tr.effect === 'pop' ? /-50%/.test(tr.base ?? '') : tr.kind === 'tween' ? tr.prop !== 'transform' || /-50%/.test(tr.template ?? '') : tr.effect !== 'fade';

/** `scene-id: .target` for every track that overwrites the centring transform of the element it animates. */
export function lostCentring(slug: string, sceneId: string): string[] {
  const scene = jsonScene(slug, sceneId);
  const all = rules(filmFile(slug, 'look.css') + '\n' + scene.css);
  // Declarations that apply to one element (by its classes): rules whose selector is a plain class it carries.
  const declsOf = (classes: string[]) =>
    all.filter(([sels]) => sels.some((s) => /^\.[\w-]+$/.test(s) && classes.includes(s.slice(1)))).map(([, d]) => d);
  const lists = classLists(scene.components);
  const out: string[] = [];
  const writesTransform = (tr: Track) => tr.kind === 'effect' ? tr.effect === 'fade' || tr.effect === 'pop' : tr.prop === 'transform';
  scene.tracks.forEach((tr, i) => {
    if (keepsCentre(tr)) return;
    // A later track on the same element that writes a centred transform has the last word.
    if (scene.tracks.slice(i + 1).some((later) => later.target === tr.target && writesTransform(later) && keepsCentre(later))) return;
    const cls = tr.target.trim().split(/\s+/).pop()!.replace(/^\./, '');
    for (const classes of lists.filter((l) => l.includes(cls))) {
      const decls = declsOf(classes).join(';');
      // A centring transform, and no independent `translate` property to carry it through the track's transform.
      if (/transform\s*:\s*translate[XY]?\(\s*-50%/.test(decls) && !/(^|[;\s])translate\s*:/.test(decls)) {
        out.push(`${sceneId}: ${tr.target}`);
        break;
      }
    }
  });
  return out;
}

/** The scenes of a film, in order. */
export const sceneIds = (slug: string) => (JSON.parse(filmFile(slug, 'film.json')) as { scenes: { id: string }[] }).scenes.map((s) => s.id);
