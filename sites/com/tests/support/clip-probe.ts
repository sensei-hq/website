// Finds what a film frame cuts in half: a visible card, tag, label or line of text that crosses the edge of the
// picture (the portrait band or the stage), or sits closer to the stage edge than the margin. Something wholly outside
// the picture is fine (a crop leaves it out on purpose); something partly inside reads as clipped.
// Runs in the page (pass to page.evaluate); it walks the scene's shadow root.
export interface Clip {
  what: string;
  rect: [number, number, number, number];
  box: [number, number, number, number];
  why: 'crosses' | 'tight';
}

export function probeClips(margin: number): Clip[] {
  const host = [...document.querySelectorAll<HTMLElement>('*')].find((e) => e.shadowRoot);
  if (!host?.shadowRoot) return [];
  const root = host.shadowRoot;
  const stage = host.getBoundingClientRect();
  const out: Clip[] = [];

  const opacity = (el: Element) => {
    let o = 1;
    for (let n: Element | null = el; n && n !== host; n = n.parentElement ?? ((n.getRootNode() as ShadowRoot).host ?? null)) {
      const cs = getComputedStyle(n);
      if (cs.display === 'none' || cs.visibility === 'hidden') return 0;
      o *= Number(cs.opacity);
      if (n.parentElement === null && n.getRootNode() === root) break;
    }
    return o;
  };
  // The picture an element is seen through: the nearest ancestor that clips (portrait band, figure crop), else the stage.
  const viewOf = (el: Element) => {
    for (let n = el.parentElement; n; n = n.parentElement) {
      const cs = getComputedStyle(n);
      if (cs.overflow !== 'visible' && cs.overflow !== '' && !n.matches('svg')) return n.getBoundingClientRect();
    }
    return stage;
  };
  const ownText = (el: Element) => [...el.childNodes].some((c) => c.nodeType === 3 && c.textContent!.trim().length > 0);
  const painted = (el: Element) => {
    const cs = getComputedStyle(el);
    const bg = cs.backgroundColor;
    return (bg && bg !== 'transparent' && !/rgba\(.*,\s*0\)$/.test(bg)) || parseFloat(cs.borderTopWidth) > 0;
  };
  const label = (el: Element) => {
    const cls = el.getAttribute('class') ?? '';
    const txt = (el.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 40);
    return `${el.tagName.toLowerCase()}${cls ? '.' + cls.trim().split(/\s+/).join('.') : ''}${txt ? ` "${txt}"` : ''}`;
  };

  for (const el of root.querySelectorAll('*')) {
    if (el.closest('style, defs, clipPath, mask, marker, pattern')) continue;
    const isSvg = el instanceof SVGElement;
    const candidate = isSvg ? el.tagName === 'text' || (el.tagName === 'rect' && getComputedStyle(el).fill !== 'none') : ownText(el) || painted(el);
    if (!candidate) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 4 || r.height < 4) continue;
    const view = viewOf(el);
    // Backdrops (the board, a band filling the picture) are not content.
    if (r.width >= view.width * 0.9 || r.height >= view.height * 0.9) continue;
    if (opacity(el) < 0.35) continue;
    const ix = Math.min(r.right, view.right) - Math.max(r.left, view.left);
    const iy = Math.min(r.bottom, view.bottom) - Math.max(r.top, view.top);
    if (ix <= 0 || iy <= 0) continue; // wholly outside the picture: left out on purpose
    const tol = 2;
    const crosses = r.left < view.left - tol || r.right > view.right + tol || r.top < view.top - tol || r.bottom > view.bottom + tol;
    const tight = !crosses && (r.left < stage.left + margin || r.right > stage.right - margin);
    if (crosses || tight)
      out.push({
        what: label(el),
        rect: [r.left, r.top, r.width, r.height].map(Math.round) as Clip['rect'],
        box: [view.left, view.top, view.width, view.height].map(Math.round) as Clip['box'],
        why: crosses ? 'crosses' : 'tight',
      });
  }
  // Report the outermost element only: a clipped card's own text crosses too.
  return out.filter((c, i) => !out.some((d, j) => j < i && d.why === c.why && d.rect[0] <= c.rect[0] && d.rect[1] <= c.rect[1] && d.rect[0] + d.rect[2] >= c.rect[0] + c.rect[2] && d.rect[1] + d.rect[3] >= c.rect[1] + c.rect[3]));
}
