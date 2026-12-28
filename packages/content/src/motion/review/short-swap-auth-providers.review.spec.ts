import { describe, expect, it } from 'vitest';
import { jsonScene, lostCentring, sceneIds } from './review-centring.js';

// short-swap-auth-providers, film review 2026-12-28 (short-swap-auth-providers#1, #2): the 'touch them all' and
// 'swap the adapter' tags are placed by their centre, but their pop dropped the centring translate, so each sat half
// its width to the right of where it was put (off the portrait frame, and centred on nothing).
const SLUG = 'short-swap-auth-providers';
const px = (css: string, sel: string, prop: string) => Number(new RegExp(`\\${sel}\\s*\\{[^}]*\\b${prop}:\\s*(-?[\\d.]+)px`).exec(css)?.[1]);

describe(SLUG, () => {
  it('keeps every centred tag and label centred through its tracks', () => {
    expect(sceneIds(SLUG).flatMap((id) => lostCentring(SLUG, id))).toEqual([]);
  });

  it("centres 'touch them all' over the column of SDK-call cards", () => {
    const { css } = jsonScene(SLUG, 'tangle');
    expect(px(css, '.tangle-tag', 'left')).toBe(px(css, '.tangle-chip', 'left') + px(css, '.tangle-chip', 'width') / 2);
  });

  it("centres 'swap the adapter' under the one-API bar", () => {
    const { css } = jsonScene(SLUG, 'adapters');
    expect(px(css, '.adapters-tag', 'left')).toBe(px(css, '.adapters-api', 'left') + px(css, '.adapters-api', 'width') / 2);
  });
});
