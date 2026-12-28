import { describe, expect, it } from 'vitest';
import type { D1 } from '@senseihq/emaki-posting/cloudflare';
import { readPacing, validPacing, writePacing } from './upload-settings';

// The gap between scheduled uploads lives in the desk's settings table.
function fakeD1(rows: Record<string, string> = {}) {
  const db = {
    prepare(sql: string) {
      let args: unknown[] = [];
      const stmt = {
        bind(...v: unknown[]) { args = v; return stmt; },
        async all() { return { results: Object.entries(rows).filter(([k]) => sql.includes(`'${k}'`)).map(([key, value]) => ({ key, value })) }; },
        async first() { return null; },
        async run() { rows[String(args[0])] = String(args[1]); return {}; },
      };
      return stmt;
    },
    async batch() { return []; },
  };
  return { db: db as unknown as D1, rows };
}

describe('upload settings', () => {
  it('reads the defaults (4–6 h) until a gap is saved, then the saved one', async () => {
    const d = fakeD1();
    expect(await readPacing(d.db)).toEqual({ minHours: 4, maxHours: 6 });
    await writePacing(d.db, { minHours: 3, maxHours: 5 });
    expect(await readPacing(d.db)).toEqual({ minHours: 3, maxHours: 5 });
  });

  it('ignores a broken value and never reads at most below at least', async () => {
    expect(await readPacing(fakeD1({ upload_gap_min_hours: 'x', upload_gap_max_hours: '-1' }).db)).toEqual({ minHours: 4, maxHours: 6 });
    expect(await readPacing(fakeD1({ upload_gap_min_hours: '8', upload_gap_max_hours: '5' }).db)).toEqual({ minHours: 8, maxHours: 8 });
  });

  it('accepts a gap of 1 to 48 hours with at most no less than at least', () => {
    expect(validPacing(4, 6)).toEqual({ minHours: 4, maxHours: 6 });
    expect(validPacing(0.5, 6)).toBe('The gap must be between 1 and 48 hours');
    expect(validPacing(4, 60)).toBe('The gap must be between 1 and 48 hours');
    expect(validPacing(6, 4)).toBe('At most must not be less than at least');
    expect(validPacing(NaN, 4)).toBe('Give both bounds in hours');
  });
});
