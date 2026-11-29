import { error } from '@sveltejs/kit';
import { dev } from '$app/environment';
import { existsSync, readFileSync } from 'node:fs';
import { shortFilm, takeFile } from '$lib/server/campaign.js';

// Dev-only take playback: streams takes/take-NN.wav so takes can be checked in the review page.
export const prerender = false;

export const GET = ({ params }) => {
  if (!dev) error(404, 'Not found');
  if (!/^[a-z0-9-]+$/.test(params.slug) || !/^\d+$/.test(params.n ?? '')) error(404, 'Not found');
  const file = takeFile(shortFilm(params.slug), params.n);
  if (!existsSync(file)) error(404, 'No such take');
  return new Response(readFileSync(file) as unknown as BodyInit, {
    headers: { 'content-type': 'audio/wav', 'cache-control': 'no-store' },
  });
};
