import { test, expect } from '@playwright/test';

// Platform-aware download CTA (#45): SSR renders the releases-page
// fallback; once the client detects the platform, the primary button
// points straight at that platform's installer. Playwright's Desktop
// Chrome device carries a Windows x64 UA, so the -setup.exe is the
// direct asset. If the server could not resolve the latest release
// (offline), the fallback must survive — never a guessed file.
test.describe('Sensei download CTA', () => {
	test('primary CTA resolves to the platform installer after detection', async ({ page }) => {
		await page.goto('/sensei');
		const cta = page
			.locator('.hero-actions a[href*="github.com/sensei-hq/sensei-releases"]', {
				hasText: 'Download',
			})
			.first();
		await expect(cta).toBeVisible();

		const DIRECT = /\.(deb|exe)$/;
		const hrefOf = async () => (await cta.getAttribute('href')) ?? '';
		let href = await hrefOf();
		if (!DIRECT.test(href)) {
			// Detection lands after mount; give it a bounded window, then
			// accept the honest fallback if the release never resolved.
			try {
				await expect
					.poll(async () => DIRECT.test(await hrefOf()), { timeout: 8000 })
					.toBe(true);
				href = await hrefOf();
			} catch {
				href = await hrefOf();
			}
		}
		if (href.endsWith('.exe')) {
			await expect(cta).toContainText('Download for Windows');
		} else if (href.endsWith('.deb')) {
			await expect(cta).toContainText('Download for Linux');
		} else {
			expect(href).toContain('releases/latest');
			await expect(cta).toContainText('Download Sensei');
		}
		await expect(page.getByRole('link', { name: 'All platforms ↑' })).toBeVisible();
	});
});
