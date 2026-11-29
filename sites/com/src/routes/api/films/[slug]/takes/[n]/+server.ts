import { error } from '@sveltejs/kit';
import { dev } from '$app/environment';
import { existsSync, readFileSync } from 'node:fs';
import { takeFile } from '$lib/server/campaign.js';

// Dev-only take playback: streams production/<slug>/en/takes/take-NN.wav so fitted wide films speak in
// review and in the dev article. Mirrors the campaign takes route (shorts); 404s in prod.
export const prerender = false;

export const GET = ({ params }) => {
  if (!dev) error(404, 'Not found');
  if (!/^[a-z0-9-]+$/.test(params.slug) || !/^\d+$/.test(params.n ?? '')) error(404, 'Not found');
  const file = takeFile(params.slug, params.n);
  if (!existsSync(file)) error(404, 'No such take');
  return new Response(readFileSync(file) as unknown as BodyInit, {
    headers: { 'content-type': 'audio/wav', 'cache-control': 'no-store' },
  });
};
