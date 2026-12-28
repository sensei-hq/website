// The gap between scheduled uploads, kept in the desk's settings table (keys upload_gap_min_hours / _max_hours).
import type { D1 } from '@senseihq/emaki-posting/cloudflare';
import { DEFAULT_PACING, type Pacing } from './upload-schedule';

const MIN = 'upload_gap_min_hours', MAX = 'upload_gap_max_hours';

export async function readPacing(db: D1): Promise<Pacing> {
  const rows = (await db.prepare(`SELECT key, value FROM settings WHERE key IN ('${MIN}', '${MAX}')`).all<{ key: string; value: string }>()).results;
  const num = (k: string, d: number) => {
    const v = Number(rows.find((r) => r.key === k)?.value);
    return Number.isFinite(v) && v > 0 ? v : d;
  };
  const minHours = num(MIN, DEFAULT_PACING.minHours);
  return { minHours, maxHours: Math.max(minHours, num(MAX, DEFAULT_PACING.maxHours)) };
}

/** A gap of 1 to 48 hours, at most no less than at least. */
export function validPacing(minHours: number, maxHours: number): Pacing | string {
  if (!Number.isFinite(minHours) || !Number.isFinite(maxHours)) return 'Give both bounds in hours';
  if (minHours < 1 || maxHours > 48) return 'The gap must be between 1 and 48 hours';
  if (maxHours < minHours) return 'At most must not be less than at least';
  return { minHours, maxHours };
}

export async function writePacing(db: D1, p: Pacing): Promise<void> {
  const put = 'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value';
  await db.prepare(put).bind(MIN, String(p.minHours)).run();
  await db.prepare(put).bind(MAX, String(p.maxHours)).run();
}
