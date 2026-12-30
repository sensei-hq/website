import { describe, expect, it, vi } from 'vitest';
import worker, { tick } from './index.ts';

const env = { TICK_URL: 'https://sensei-hq.com/api/uploads/tick', UPLOAD_TICK_SECRET: 's3cret' };
const answer = (status: number, body: unknown) => vi.fn(async () => new Response(JSON.stringify(body), { status }));

describe('the hourly upload tick', () => {
	it('asks the site for the next upload with the shared secret', async () => {
		const f = answer(200, { waiting: 'x', at: '2026-12-30T04:00:00Z' });
		await tick(env, f);
		expect(f).toHaveBeenCalledWith(env.TICK_URL, { method: 'POST', headers: { authorization: 'Bearer s3cret', 'user-agent': 'sensei-hq-upload-timer' } });
	});

	it('returns what the site did', async () => {
		expect(await tick(env, answer(200, { uploaded: 'a', url: 'u' }))).toBe('200 {"uploaded":"a","url":"u"}');
	});

	it('fails the run when the site refuses or the upload failed, so the Worker logs show it', async () => {
		await expect(tick(env, answer(502, { failed: 'a', error: 'quota' }))).rejects.toThrow('502 {"failed":"a","error":"quota"}');
		await expect(tick(env, answer(403, 'Not allowed'))).rejects.toThrow('403');
	});

	it('does not call the site without the secret', async () => {
		const f = answer(200, {});
		await expect(tick({ ...env, UPLOAD_TICK_SECRET: '' }, f)).rejects.toThrow('UPLOAD_TICK_SECRET');
		expect(f).not.toHaveBeenCalled();
	});

	it('runs the tick from the Cron Trigger', async () => {
		const waitUntil = vi.fn();
		const f = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{}'));
		worker.scheduled({}, env, { waitUntil });
		await waitUntil.mock.calls[0][0];
		expect(f).toHaveBeenCalledOnce();
		f.mockRestore();
	});
});
