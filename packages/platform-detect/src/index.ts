// Platform detection for download CTAs (#45): which OS/architecture is
// this visitor on, and which installer asset should the primary button
// offer? Zero-dependency by design — no UA-parser library (licensing),
// just the two signals the platform actually exposes:
//
//   1. UA Client Hints (`navigator.userAgentData.getHighEntropyValues`)
//      — Chromium only, but it is the only source of architecture.
//   2. The UA string — everywhere else. It reliably carries OS family;
//      architecture only for Linux (aarch64/x86_64 tokens) and Windows
//      ARM64. macOS arch is unknowable from the UA, which is fine: the
//      macOS asset is universal.
//
// An undetected platform resolves to `unknown` end to end — callers fall
// back to the all-platforms release page rather than guessing an asset.

export type PlatformOs = 'macos' | 'windows' | 'linux' | 'unknown';
export type PlatformArch = 'arm64' | 'x64' | 'unknown';

/** Which installer a page should offer first. `unknown` = no direct
 *  asset; link the releases page instead. */
export type AssetKind = 'dmg' | 'exe' | 'deb' | 'cli' | 'unknown';

export type DetectionSource = 'ua-ch' | 'ua' | 'none';

export interface DetectedPlatform {
	os: PlatformOs;
	arch: PlatformArch;
	assetKind: AssetKind;
	source: DetectionSource;
}

/** The slice of `Navigator` detection reads — injectable for tests. */
export interface NavigatorLike {
	userAgent?: string;
	userAgentData?: {
		getHighEntropyValues?: (hints: string[]) => Promise<{
			platform?: string;
			architecture?: string;
		}>;
	};
}

function assetKindFor(os: PlatformOs, arch: PlatformArch): AssetKind {
	switch (os) {
		case 'macos':
			// One universal .dmg serves every Mac architecture.
			return 'dmg';
		case 'windows':
			return arch === 'x64' ? 'exe' : 'unknown';
		case 'linux':
			if (arch === 'x64') return 'deb';
			if (arch === 'arm64') return 'cli';
			return 'unknown';
		default:
			return 'unknown';
	}
}

function fromOsArch(
	os: PlatformOs,
	arch: PlatformArch,
	source: DetectionSource,
): DetectedPlatform {
	return { os, arch, assetKind: assetKindFor(os, arch), source };
}

function osFromUaChPlatform(platform: string): PlatformOs {
	switch (platform) {
		case 'macOS':
			return 'macos';
		case 'Windows':
			return 'windows';
		case 'Linux':
			return 'linux';
		default:
			return 'unknown';
	}
}

function archFromUaChArchitecture(architecture: string): PlatformArch {
	switch (architecture) {
		case 'arm':
			return 'arm64';
		case 'x86':
			return 'x64';
		default:
			return 'unknown';
	}
}

async function fromUserAgentData(nav: NavigatorLike): Promise<DetectedPlatform | null> {
	const uad = nav.userAgentData;
	if (!uad?.getHighEntropyValues) return null;
	try {
		const hints = await uad.getHighEntropyValues(['platform', 'architecture']);
		const platform = hints.platform ?? '';
		if (platform === '') return null; // hints answered nothing — UA string decides
		return fromOsArch(
			osFromUaChPlatform(platform),
			archFromUaChArchitecture(hints.architecture ?? ''),
			'ua-ch',
		);
	} catch {
		return null; // hints rejected (privacy mode, old Chromium) — UA decides
	}
}

function fromUserAgent(ua: string): DetectedPlatform {
	if (/Windows/.test(ua)) {
		const arch: PlatformArch = /ARM64/i.test(ua)
			? 'arm64'
			: /Win64|WOW64|x86_64|x64/i.test(ua)
				? 'x64'
				: 'unknown';
		return fromOsArch('windows', arch, 'ua');
	}
	if (/Macintosh|Mac OS X|MacPPC|MacIntel/.test(ua)) {
		const arch: PlatformArch = /arm64/i.test(ua) ? 'arm64' : 'unknown';
		return fromOsArch('macos', arch, 'ua');
	}
	if (/Linux/.test(ua) && !/Android/.test(ua)) {
		const arch: PlatformArch = /aarch64|arm64/i.test(ua)
			? 'arm64'
			: /x86_64|x64/i.test(ua)
				? 'x64'
				: 'unknown';
		return fromOsArch('linux', arch, 'ua');
	}
	return fromOsArch('unknown', 'unknown', 'ua');
}

/**
 * Detect the visitor's platform. With no argument it reads the ambient
 * `navigator`; pass one explicitly in tests (or to detect for a stored
 * UA). An explicit `undefined` means "no navigator" — server/no-DOM.
 */
export async function detectPlatform(
	...args: [nav?: NavigatorLike]
): Promise<DetectedPlatform> {
	const nav =
		args.length > 0
			? args[0]
			: typeof navigator !== 'undefined'
				? navigator
				: undefined;
	if (!nav) return fromOsArch('unknown', 'unknown', 'none');
	const hints = await fromUserAgentData(nav);
	if (hints) return hints;
	if (nav.userAgent) return fromUserAgent(nav.userAgent);
	return fromOsArch('unknown', 'unknown', 'none');
}
