// Latest-release asset resolution for the Sensei download CTAs (#45).
//
// The binaries live on the public sensei-releases repo; asset names are
// versioned (`Sensei_<v>_universal.dmg`, `Sensei_<v>_x64-setup.exe`,
// `Sensei_<v>_amd64.deb`, CLI tarballs `sensei-<os>-<arch>.tar.gz`), so
// the current version is resolved from the latest release at request
// time (see routes/sensei/+page.server.ts) and mapped here by suffix —
// never hard-coded. A missing asset maps to null and the page falls
// back to the releases page; nothing is guessed.
import type { DetectedPlatform } from '@site/platform-detect';

export interface GithubAsset {
	name: string;
	browser_download_url: string;
}

export type CliKey = 'linux-arm64' | 'linux-x64' | 'macos-arm64' | 'macos-x64' | 'windows-x64';

export interface ReleaseAssets {
	version: string | null;
	dmg: string | null;
	exe: string | null;
	deb: string | null;
	cli: Partial<Record<CliKey, string>>;
}

const CLI_ASSETS: Array<[string, CliKey]> = [
	['sensei-linux-arm64.tar.gz', 'linux-arm64'],
	['sensei-linux-x86_64.tar.gz', 'linux-x64'],
	['sensei-macos-arm64.tar.gz', 'macos-arm64'],
	['sensei-macos-x86_64.tar.gz', 'macos-x64'],
	['sensei-windows-x86_64.zip', 'windows-x64'],
];

export function mapReleaseAssets(
	tagName: string | null,
	assets: GithubAsset[],
): ReleaseAssets {
	let dmg: string | null = null;
	let exe: string | null = null;
	let deb: string | null = null;
	const cli: Partial<Record<CliKey, string>> = {};
	for (const asset of assets) {
		if (asset.name.endsWith('_universal.dmg')) {
			dmg = asset.browser_download_url;
		} else if (asset.name.endsWith('_x64-setup.exe')) {
			exe = asset.browser_download_url;
		} else if (asset.name.endsWith('_amd64.deb')) {
			deb = asset.browser_download_url;
		} else {
			const hit = CLI_ASSETS.find(([name]) => name === asset.name);
			if (hit) cli[hit[1]] = asset.browser_download_url;
		}
	}
	return {
		version: tagName ? tagName.replace(/^v/, '') : null,
		dmg,
		exe,
		deb,
		cli,
	};
}

/** The direct installer URL for a detected platform, or null when the
 *  platform has no direct asset (unknown/undetected, or the release
 *  could not be resolved) — the page then links the releases page. */
export function assetUrlFor(
	assets: ReleaseAssets | null,
	detected: DetectedPlatform,
): string | null {
	if (!assets) return null;
	switch (detected.assetKind) {
		case 'dmg':
			return assets.dmg;
		case 'exe':
			return assets.exe;
		case 'deb':
			return assets.deb;
		case 'cli': {
			const arch = detected.arch === 'arm64' ? 'arm64' : 'x64';
			const key = `${detected.os}-${arch}` as CliKey;
			return assets.cli[key] ?? null;
		}
		default:
			return null;
	}
}
