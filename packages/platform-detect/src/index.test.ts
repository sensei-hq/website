// Mapping-table tests for detectPlatform (#45): UA-CH (client hints)
// primary, UA-string fallback, and the asset each platform resolves to.
// Every row is a real-world UA shape; the assetKind column is the page's
// contract — a wrong row here puts the wrong installer in front of a
// visitor, or worse, an exe on an ARM machine.
import { describe, expect, it } from 'vitest';
import { detectPlatform, type NavigatorLike } from './index.js';

const uaCh =
  (platform: string, architecture: string): NavigatorLike => ({
    userAgent: 'unused-when-hints-answer',
    userAgentData: {
      getHighEntropyValues: async () => ({ platform, architecture }),
    },
  });

const uaChRejecting: NavigatorLike = {
  userAgent: 'unused',
  userAgentData: {
    getHighEntropyValues: async () => {
      throw new Error('hints unavailable');
    },
  },
};

const fromUa = (userAgent: string): NavigatorLike => ({ userAgent });

describe('detectPlatform via UA-CH', () => {
  it('macOS arm -> dmg', async () => {
    expect(await detectPlatform(uaCh('macOS', 'arm'))).toEqual({
      os: 'macos',
      arch: 'arm64',
      assetKind: 'dmg',
      source: 'ua-ch',
    });
  });

  it('macOS x86 -> dmg (universal covers both)', async () => {
    expect(await detectPlatform(uaCh('macOS', 'x86'))).toEqual({
      os: 'macos',
      arch: 'x64',
      assetKind: 'dmg',
      source: 'ua-ch',
    });
  });

  it('Windows x86 -> exe', async () => {
    expect(await detectPlatform(uaCh('Windows', 'x86'))).toEqual({
      os: 'windows',
      arch: 'x64',
      assetKind: 'exe',
      source: 'ua-ch',
    });
  });

  it('Windows arm -> no app asset (releases-page fallback)', async () => {
    expect(await detectPlatform(uaCh('Windows', 'arm'))).toEqual({
      os: 'windows',
      arch: 'arm64',
      assetKind: 'unknown',
      source: 'ua-ch',
    });
  });

  it('Linux x86 -> deb', async () => {
    expect(await detectPlatform(uaCh('Linux', 'x86'))).toEqual({
      os: 'linux',
      arch: 'x64',
      assetKind: 'deb',
      source: 'ua-ch',
    });
  });

  it('Linux arm -> cli tarball', async () => {
    expect(await detectPlatform(uaCh('Linux', 'arm'))).toEqual({
      os: 'linux',
      arch: 'arm64',
      assetKind: 'cli',
      source: 'ua-ch',
    });
  });

  it('Android hints -> unknown (no asset today)', async () => {
    const got = await detectPlatform(uaCh('Android', 'arm'));
    expect(got.os).toBe('unknown');
    expect(got.assetKind).toBe('unknown');
    expect(got.source).toBe('ua-ch');
  });

  it('empty UA-CH platform falls back to the UA string', async () => {
    const nav: NavigatorLike = {
      userAgent:
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36',
      userAgentData: { getHighEntropyValues: uaCh('', '').userAgentData!.getHighEntropyValues },
    };
    expect(await detectPlatform(nav)).toEqual({
      os: 'windows',
      arch: 'x64',
      assetKind: 'exe',
      source: 'ua',
    });
  });

  it('rejecting UA-CH falls back to the UA string', async () => {
    const nav: NavigatorLike = {
      ...uaChRejecting,
      userAgent:
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15',
    };
    expect(await detectPlatform(nav)).toEqual({
      os: 'macos',
      arch: 'unknown',
      assetKind: 'dmg',
      source: 'ua',
    });
  });
});

describe('detectPlatform via UA string', () => {
  it('Safari on macOS -> dmg, arch honestly unknown', async () => {
    expect(
      await detectPlatform(
        fromUa(
          'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15',
        ),
      ),
    ).toEqual({ os: 'macos', arch: 'unknown', assetKind: 'dmg', source: 'ua' });
  });

  it('Chrome on Windows x64 -> exe', async () => {
    expect(
      await detectPlatform(
        fromUa(
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36',
        ),
      ),
    ).toEqual({ os: 'windows', arch: 'x64', assetKind: 'exe', source: 'ua' });
  });

  it('Windows ARM64 -> no app asset', async () => {
    expect(
      await detectPlatform(
        fromUa(
          'Mozilla/5.0 (Windows NT 10.0; Win64; ARM64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36',
        ),
      ),
    ).toEqual({ os: 'windows', arch: 'arm64', assetKind: 'unknown', source: 'ua' });
  });

  it('Chrome on Linux x86_64 -> deb', async () => {
    expect(
      await detectPlatform(
        fromUa(
          'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36',
        ),
      ),
    ).toEqual({ os: 'linux', arch: 'x64', assetKind: 'deb', source: 'ua' });
  });

  it('Firefox on Linux aarch64 -> cli tarball', async () => {
    expect(
      await detectPlatform(
        fromUa('Mozilla/5.0 (X11; Linux aarch64; rv:128.0) Gecko/20100101 Firefox/128.0'),
      ),
    ).toEqual({ os: 'linux', arch: 'arm64', assetKind: 'cli', source: 'ua' });
  });

  it('Android phone UA -> unknown os', async () => {
    const got = await detectPlatform(
      fromUa(
        'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36',
      ),
    );
    expect(got.os).toBe('unknown');
    expect(got.assetKind).toBe('unknown');
  });

  it('non-browser UA -> all unknown', async () => {
    expect(await detectPlatform(fromUa('curl/8.7.1'))).toEqual({
      os: 'unknown',
      arch: 'unknown',
      assetKind: 'unknown',
      source: 'ua',
    });
  });

  it('no navigator at all -> source none', async () => {
    expect(await detectPlatform(undefined)).toEqual({
      os: 'unknown',
      arch: 'unknown',
      assetKind: 'unknown',
      source: 'none',
    });
  });
});
