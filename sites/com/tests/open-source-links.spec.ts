import { test, expect } from '@playwright/test';

// Since the 2026-12-04 split, Sensei's source is public: the shell
// (sensei-hq/sensei, MIT) on the engine (sensei-hq/sensei-core, FSL-1.1-ALv2).
// Issues live on sensei-hq/sensei; sensei-releases is only the download host
// (its Issues are switched off).
const ISSUES = 'https://github.com/sensei-hq/sensei/issues';
const SOURCE = 'https://github.com/sensei-hq/sensei';

for (const path of ['/terms', '/privacy', '/sensei']) {
  test(`${path} sends problems to the sensei repo's issues`, async ({ page }) => {
    await page.goto(path);
    const hrefs = await page.locator('a[href]').evaluateAll((as) =>
      as.map((a) => (a as HTMLAnchorElement).href),
    );
    expect(hrefs).toContain(ISSUES);
    expect(hrefs.filter((h) => h.includes('sensei-releases/issues'))).toEqual([]);
  });
}

test('the terms state the real licences, not "proprietary"', async ({ page }) => {
  await page.goto('/terms');
  const prose = page.locator('.prose');
  await expect(prose).not.toContainText('proprietary software');
  await expect(prose).toContainText('MIT');
  await expect(prose).toContainText('FSL-1.1');
});

test('the Sensei footer links the source', async ({ page }) => {
  await page.goto('/sensei');
  await expect(page.getByRole('link', { name: 'Source', exact: true })).toHaveAttribute('href', SOURCE);
});

test('llms.txt points at the source, its issues and its licences', async ({ request }) => {
  const body = await (await request.get('/llms.txt')).text();
  expect(body).toContain(`Source: ${SOURCE}`);
  expect(body).toContain(`Issues: ${ISSUES}`);
  expect(body).not.toMatch(/License: proprietary/);
  expect(body).toMatch(/License: .*MIT.*FSL-1\.1/);
});
