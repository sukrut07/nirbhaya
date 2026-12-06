import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test.describe('Nirbhaya React SPA + Sentinel E2E', () => {
  test('navigates from landing CTA to Sentinel, runs scenarios, persists civic action, exports JSON, and isolates private records', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByRole('heading', { level: 1 })).toContainText(/every signal matters/i);

    await page.getByRole('link', { name: /Turn any safety concern into action/i }).click();
    await expect(page).toHaveURL(/\/demo$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Nirbhaya Sentinel' })).toBeVisible();

    // Verify stages progress indicator is rendered cleanly
    await expect(page.getByRole('list', { name: 'Sentinel processing stages' })).toBeVisible();

    // Load Scenario A (Hindi following) and execute via manual fallback while Gemini is unconfigured
    await page.getByRole('button', { name: /A · Hindi following/i }).click();
    await page.getByRole('button', { name: /Structure & verify manually/i }).click();
    await expect(page.getByText(/Reported stalking or following/i)).toBeVisible();

    // Save private resident-only incident record & verify end-to-end acknowledgement
    const privateRecordCard = page.locator('div').filter({ hasText: 'Save private resident-only incident record' }).first();
    await privateRecordCard.getByRole('button', { name: /Confirm & execute/i }).click();
    await expect(page.getByText(/Private incident record saved/i)).toBeVisible();

    // Load Scenario B (image-only pedestrian infrastructure hazard), structure, and submit to civic queue
    await page.getByRole('button', { name: /B · Image only/i }).click();
    await page.getByRole('button', { name: /Structure & verify manually/i }).click();

    // Custom judge text edit + submit civic observation into persistent report queue
    await page.getByPlaceholder(/Describe what happened/i).fill('Cracked dark pavement near metro gate entrance');
    await page.getByRole('button', { name: /Structure & verify manually/i }).click();
    const submitCivicCard = page.locator('div').filter({ hasText: 'Submit structured observation to civic review queue' }).first();
    await submitCivicCard.getByRole('button', { name: /Confirm & execute/i }).click();
    await expect(page.getByText(/Civic observation persisted in sandbox review queue/i)).toBeVisible();
    await expect(page.locator('article').first()).toContainText(/Cracked dark pavement/i);

    // Export incident JSON record
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Export record' }).click(),
    ]);
    expect(download.suggestedFilename()).toMatch(/^nirbhaya-sentinel-.*\.json$/);

    // Keyboard Escape dismissal on manual 112 dialer dialog
    const dialerCard = page.locator('div').filter({ hasText: 'Open emergency dialer (112)' }).first();
    await dialerCard.getByRole('button', { name: /Confirm & execute/i }).click();
    await expect(page.getByRole('dialog', { name: /Open 112 phone dialer/i })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: /Open 112 phone dialer/i })).toBeHidden();

    // Cross-actor isolation: switch to ward officer and confirm private records are hidden
    await page.getByLabel('Synthetic account').selectOption('officer');
    await expect(page.getByText(/Synthetic ward analytics/i)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Export record' })).toHaveCount(0);

    expect(errors).toEqual([]);
  });

  test('handles denied microphone and geolocation permissions gracefully on mobile viewport', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.addInitScript(() => {
      if (navigator.mediaDevices) {
        navigator.mediaDevices.getUserMedia = async () => {
          throw new DOMException('Permission denied', 'NotAllowedError');
        };
      }
      navigator.geolocation.getCurrentPosition = (_ok, err) => {
        err?.({ code: 1, message: 'User denied Geolocation', PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3 });
      };
    });

    await page.goto('/demo');
    await expect(page.getByRole('heading', { level: 1, name: 'Nirbhaya Sentinel' })).toBeVisible();
    await page.getByRole('button', { name: 'Record voice note' }).click();
    await expect(page.getByText(/Microphone unavailable/i)).toBeVisible();
    await page.getByRole('button', { name: /Attach optional GPS/i }).click();
    await expect(page.getByText(/Location permission declined/i)).toBeVisible();
    const scrollOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(scrollOverflow).toBe(false);
  });

  test('@accessibility React routes pass WCAG 2.0/2.1 A/AA Axe scans in both light and dark modes', async ({ page }) => {
    for (const theme of ['light', 'dark']) {
      for (const route of ['/', '/demo', '/evaluation', '/resources', '/login', '/register']) {
        await page.goto(route, { waitUntil: 'networkidle' });
        await page.evaluate((mode) => {
          localStorage.setItem('nirbhaya_theme', mode);
          document.documentElement.classList.toggle('dark', mode === 'dark');
        }, theme);
        await page.waitForTimeout(750);
        const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
        expect(result.violations, `Axe violations on ${route} (${theme})`).toEqual([]);
      }
    }
  });
});
