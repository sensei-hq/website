import type { PageServerLoad } from './$types';
import { mapReleaseAssets, type GithubAsset, type ReleaseAssets } from '$lib/downloads';

// Resolve the latest sensei-releases assets server-side (#45) so the
// download CTAs can link the exact installer for the visitor's platform
// instead of the generic release page. Any failure (network, rate
// limit, unexpected shape) resolves to `assets: null` — the page then
// renders today's behavior (releases-page links), never a guessed URL.
export const load: PageServerLoad = async ({ fetch }): Promise<{ assets: ReleaseAssets | null }> => {
	try {
		const res = await fetch(
			'https://api.github.com/repos/sensei-hq/sensei-releases/releases/latest',
			{
				headers: {
					Accept: 'application/vnd.github+json',
					'User-Agent': 'sensei-hq-website',
				},
			},
		);
		if (!res.ok) return { assets: null };
		const release = (await res.json()) as {
			tag_name?: string;
			assets?: GithubAsset[];
		};
		return { assets: mapReleaseAssets(release.tag_name ?? null, release.assets ?? []) };
	} catch {
		return { assets: null };
	}
};
