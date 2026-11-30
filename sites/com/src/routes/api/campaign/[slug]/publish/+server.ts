import { error, json } from '@sveltejs/kit';
import { dev } from '$app/environment';
import { execFile } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { isShort } from '$lib/server/campaign.js';
import { filmsDir, repoRoot } from '$lib/server/repo.js';

// Dev-only staging: runs `emaki stage <slug>` for the day (its Short film's video, the day script's text), then
// approval happens in /admin (the desk forbids machine approval) and the scheduled job posts. Never deployed (404 in
// prod). POST { dryRun?: true } prints the staged posts without uploading anything.
export const prerender = false;

const run = promisify(execFile);

/** films/.env (STAGER_CLIENT_ID/SECRET, ADMIN_ORIGIN …) as variables; never sent to the browser. */
function filmsEnv(): Record<string, string> {
  try {
    return Object.fromEntries(
      readFileSync(filmsDir('.env'), 'utf8')
        .split('\n')
        .map((l) => /^([A-Z0-9_]+)=(.*)$/.exec(l.trim()))
        .filter((m): m is RegExpExecArray => !!m)
        .map((m) => [m[1], m[2].replace(/^(['"])(.*)\1$/, '$2')]),
    );
  } catch {
    return {};
  }
}

export const POST = async ({ params, request }) => {
  if (!dev) error(404, 'Not found');
  if (!isShort(params.slug)) error(404, 'No such short');
  const body = (await request.json().catch(() => ({}))) as { dryRun?: unknown };
  const dryRun = body.dryRun === true;
  const emaki = join(repoRoot(), 'node_modules', '.bin', 'emaki');
  if (!existsSync(emaki)) error(500, 'emaki-cli is missing: run bun install');
  const env = filmsEnv();
  const admin = (env.ADMIN_ORIGIN ?? 'https://sensei-hq.com').replace(/\/$/, '');
  try {
    const { stdout, stderr } = await run(emaki, ['stage', params.slug, ...(dryRun ? ['--dry-run'] : [])], {
      cwd: repoRoot(),
      env: { ...process.env, ...env },
      timeout: 600_000,
      maxBuffer: 4 * 1024 * 1024,
    });
    return json({ ok: true, dryRun, log: `${stdout}\n${stderr}`.trim().slice(-4000), admin: `${admin}/admin` });
  } catch (e) {
    const err = e as { stdout?: string; stderr?: string; message?: string };
    error(500, `${`${err.stdout ?? ''}\n${err.stderr ?? ''}`.trim().slice(-2000) || err.message}`);
  }
};
