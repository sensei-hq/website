// The hourly clock for scheduled YouTube uploads (/admin/uploads). A Cron Trigger calls the site's tick, which decides
// whether a video is due and uploads it (sites/com/src/lib/server/upload-tick.ts). GitHub's scheduled workflow ran
// only a few times a day, which left due uploads waiting for hours.

export interface Env {
	TICK_URL: string;
	UPLOAD_TICK_SECRET: string;
}

/** Calls the tick once and returns its answer; throws when it refuses or the upload failed, so the run shows red. */
export async function tick(env: Env, fetchFn: typeof fetch = fetch): Promise<string> {
	if (!env.UPLOAD_TICK_SECRET) throw new Error('UPLOAD_TICK_SECRET is not set (wrangler secret put UPLOAD_TICK_SECRET)');
	const r = await fetchFn(env.TICK_URL, {
		method: 'POST',
		headers: { authorization: `Bearer ${env.UPLOAD_TICK_SECRET}`, 'user-agent': 'sensei-hq-upload-timer' },
	});
	const said = `${r.status} ${(await r.text()).slice(0, 500)}`;
	if (!r.ok) throw new Error(said);
	console.log(said);
	return said;
}

export default {
	scheduled(_controller: unknown, env: Env, ctx: { waitUntil(p: Promise<unknown>): void }) {
		ctx.waitUntil(tick(env));
	},
};
