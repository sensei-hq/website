// Release-asset mapping for the Sensei download CTAs (#45). The asset
// names below are the real sensei-releases v0.29.14 set; the mapper must
// resolve each platform's direct link from names alone (the version is
// read off the tag, never hard-coded), and say null — never guess —
// when an asset is absent.
import { describe, expect, it } from 'vitest';
import type { DetectedPlatform } from '@site/platform-detect';
import { assetUrlFor, mapReleaseAssets } from './downloads.js';

const url = (name: string) =>
	`https://github.com/sensei-hq/sensei-releases/releases/download/v0.29.14/${name}`;

const assets = [
	'Sensei_0.29.14_amd64.deb',
	'Sensei_0.29.14_universal.dmg',
	'Sensei_0.29.14_x64-setup.exe',
	'sensei-linux-arm64.tar.gz',
	'sensei-linux-x86_64.tar.gz',
	'sensei-macos-arm64.tar.gz',
	'sensei-macos-x86_64.tar.gz',
	'sensei-windows-x86_64.zip',
].map((name) => ({ name, browser_download_url: url(name) }));

describe('mapReleaseAssets', () => {
	it('resolves the full v0.29.14 asset set', () => {
		const mapped = mapReleaseAssets('v0.29.14', assets);
		expect(mapped.version).toBe('0.29.14');
		expect(mapped.dmg).toBe(url('Sensei_0.29.14_universal.dmg'));
		expect(mapped.exe).toBe(url('Sensei_0.29.14_x64-setup.exe'));
		expect(mapped.deb).toBe(url('Sensei_0.29.14_amd64.deb'));
		expect(mapped.cli['linux-arm64']).toBe(url('sensei-linux-arm64.tar.gz'));
		expect(mapped.cli['linux-x64']).toBe(url('sensei-linux-x86_64.tar.gz'));
		expect(mapped.cli['macos-arm64']).toBe(url('sensei-macos-arm64.tar.gz'));
		expect(mapped.cli['windows-x64']).toBe(url('sensei-windows-x86_64.zip'));
	});

	it('reports nulls for missing assets instead of guessing', () => {
		const mapped = mapReleaseAssets('v9.9.9', []);
		expect(mapped).toEqual({ version: '9.9.9', dmg: null, exe: null, deb: null, cli: {} });
	});

	it('tolerates a null tag', () => {
		expect(mapReleaseAssets(null, []).version).toBeNull();
	});
});

describe('assetUrlFor', () => {
	const mapped = mapReleaseAssets('v0.29.14', assets);
	const detected = (over: Partial<DetectedPlatform>): DetectedPlatform => ({
		os: 'macos',
		arch: 'arm64',
		assetKind: 'dmg',
		source: 'ua-ch',
		...over,
	});

	it('macOS -> universal dmg', () => {
		expect(assetUrlFor(mapped, detected({}))).toBe(url('Sensei_0.29.14_universal.dmg'));
	});

	it('Windows x64 -> setup exe', () => {
		expect(
			assetUrlFor(mapped, detected({ os: 'windows', arch: 'x64', assetKind: 'exe' })),
		).toBe(url('Sensei_0.29.14_x64-setup.exe'));
	});

	it('Linux x64 -> deb', () => {
		expect(assetUrlFor(mapped, detected({ os: 'linux', arch: 'x64', assetKind: 'deb' }))).toBe(
			url('Sensei_0.29.14_amd64.deb'),
		);
	});

	it('Linux arm64 -> cli tarball for that arch', () => {
		expect(
			assetUrlFor(mapped, detected({ os: 'linux', arch: 'arm64', assetKind: 'cli' })),
		).toBe(url('sensei-linux-arm64.tar.gz'));
	});

	it('unknown platform -> null (page falls back to the releases page)', () => {
		expect(
			assetUrlFor(
				mapped,
				detected({ os: 'unknown', arch: 'unknown', assetKind: 'unknown' }),
			),
		).toBeNull();
	});

	it('no release resolved (server fetch failed) -> null', () => {
		expect(assetUrlFor(null, detected({}))).toBeNull();
	});

	it('missing cli variant -> null, not another arch', () => {
		const partial = mapReleaseAssets('v0.29.14', [
			{ name: 'sensei-linux-x86_64.tar.gz', browser_download_url: url('x') },
		]);
		expect(
			assetUrlFor(partial, detected({ os: 'linux', arch: 'arm64', assetKind: 'cli' })),
		).toBeNull();
	});
});
