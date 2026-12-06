import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('walks from a Marathi report through independent closure and route update', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/dashboard');
  await page.getByRole('button', { name: 'New report', exact: true }).click();
  await page.getByLabel('Language', { exact: true }).selectOption('mr');
  await page.getByRole('button', { name: 'Load sample in selected language' }).click();
  await expect(page.getByLabel('अडथळ्याचे वर्णन करा')).toHaveValue(/फरशी/u);
  await page.getByRole('button', { name: 'Submit report for review' }).click();
  await expect(page.getByText('Pending review', { exact: true })).toBeVisible();
  const actor = page.getByLabel('Synthetic account');
  await actor.selectOption('reviewer');
  await page.getByRole('button', { name: 'Approve observation' }).click();
  await actor.selectOption('neighbour');
  await page.getByRole('button', { name: 'Confirm observation' }).click();
  await actor.selectOption('officer');
  await page.getByRole('button', { name: 'Assign case' }).click();
  await page.getByLabel('Record corrective action — evidence or reason').fill('Replaced and levelled the slab.');
  await page.getByRole('button', { name: 'Record corrective action', exact: true }).click();
  await actor.selectOption('outsider');
  await expect(page.getByRole('button', { name: 'Verify closure' })).toHaveCount(0);
  await actor.selectOption('reviewer');
  await page.getByLabel('Verify closure — evidence or reason').fill('Inspected the repaired slab.');
  await page.getByRole('button', { name: 'Verify closure', exact: true }).click();
  await expect(page.locator('#routes').getByText('Independently resolved')).toBeVisible();
  await page.getByLabel('Show conditions relevant to').selectOption('lighting');
  await expect(page.locator('#routes').getByText('Unknown · no current verified observation')).toHaveCount(3);
  await expect(errors).toEqual([]);
});

test('labels simulation and prevents private notes and alert access for the wrong accounts', async ({ page }) => {
  await page.goto('/prototype');
  await page.getByRole('button', { name: 'Start simulated journey' }).click();
  await page.getByRole('button', { name: 'Yellow Ping', exact: true }).click();
  await expect(page.locator('#journey').getByText(/Simulated pending acknowledgement/)).toBeVisible();
  await page.getByLabel('Note text').fill('Fictional private note');
  await page.getByRole('button', { name: 'Save private note' }).click();
  const actor = page.getByLabel('Synthetic account');
  await actor.selectOption('parent');
  await expect(page.getByText('No simulated journey is visible to this account.')).toBeVisible();
  await expect(page.getByLabel('Note text')).toBeHidden();
  await actor.selectOption('friend');
  await page.getByRole('button', { name: 'Acknowledge latest alert' }).click();
  await expect(page.locator('#journey').getByText(/· Acknowledged$/)).toBeVisible();
});

test('does not queue a report when the API goes offline', async ({ page, context }) => {
  await page.goto('/prototype');
  await page.getByRole('button', { name: 'New report', exact: true }).click();
  await page.getByRole('button', { name: 'Load sample in selected language' }).click();
  await context.setOffline(true);
  await page.getByRole('button', { name: 'Submit report for review' }).click();
  await expect(page.locator('#report-feedback')).toContainText('Offline');
  await context.setOffline(false);
  await expect(page.getByLabel('Describe the barrier')).toHaveValue(/cracked footpath/);
  await page.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(page.locator('#reports').getByText('No reports are visible to this account.')).toBeVisible();
});

for (const width of [320, 375, 390, 430, 768, 1280, 1600]) {
  test('fits both prototype pages at ' + width + ' px', async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 880 });
    for (const route of ['dashboard', 'evaluation']) {
      await page.goto('/' + route);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await expect.poll(() => page.locator('body').evaluate(body => body.scrollWidth)).toBeLessThanOrEqual(width);
      if (width === 390 || width === 1280) {
        if (route === 'dashboard') await expect(page.locator('#feedback')).toContainText('Sandbox workspace ready');
        else await expect(page.getByText(/registered capabilities shown/)).toBeVisible();
        await page.screenshot({ path: testInfo.outputPath(route + '-' + width + '.png'), fullPage: true });
      }
    }
  });
}

test('@accessibility covers keyboard access and automated WCAG A/AA checks', async ({ page }) => {
  await page.goto('/prototype');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.locator('#feedback')).toContainText('ready');
  expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()).violations).toEqual([]);
  await page.getByRole('button', { name: 'New report', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Create a report' })).toBeVisible();
  expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()).violations).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'New report', exact: true })).toBeFocused();
  await page.goto('/evaluation');
  await expect(page.getByText(/registered capabilities shown/)).toBeVisible();
  expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()).violations).toEqual([]);
});

test('filters verified project evidence and opens the published contract', async ({ page, request }) => {
  await page.goto('/evaluation');
  await expect(page.getByText(/registered capabilities shown/)).toBeVisible();
  await page.getByLabel('Status').selectOption('sandbox');
  await expect(page.locator('#feature-list .tag').first()).toHaveText('Sandbox');
  await page.locator('#feature-list summary').first().click();
  await expect(page.locator('#feature-list details[open]')).toContainText('Source:');
  const spec = await request.get('/evidence/openapi.json');
  expect(spec.ok()).toBe(true);
  expect((await spec.json()).openapi).toBe('3.1.0');
});


test('dashboard filters role-scoped counts and confirms workspace reset on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/dashboard');
  await page.getByRole('button', { name: 'New report', exact: true }).click();
  await page.getByRole('button', { name: 'Load sample in selected language' }).click();
  await page.getByRole('button', { name: 'Submit report for review' }).click();
  await expect(page.locator('#total-count')).toHaveText('1');
  await expect(page.locator('#action-count')).toHaveText('0');
  await page.getByLabel('Synthetic account').selectOption('reviewer');
  await expect(page.locator('#action-count')).toHaveText('1');
  await page.getByRole('button', { name: /Needs your action/ }).click();
  await expect(page.getByLabel('Report status')).toHaveValue('actionable');
  await page.getByRole('searchbox', { name: 'Search reports' }).fill('market lane');
  await expect(page.getByText('No reports match these filters.')).toBeVisible();
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await expect(page.getByRole('button', { name: 'Approve observation' })).toBeVisible();
  await page.getByRole('button', { name: 'Menu' }).click();
  await expect(page.getByRole('navigation', { name: 'Dashboard navigation' })).toBeVisible();
  await page.getByRole('button', { name: 'Reset workspace', exact: true }).click();
  const dialog = page.getByRole('alertdialog', { name: 'Reset the workspace?' });
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.locator('#total-count')).toHaveText('1');
  await page.getByRole('button', { name: 'Reset workspace', exact: true }).click();
  await dialog.getByRole('button', { name: 'Reset workspace', exact: true }).click();
  await expect(page.locator('#total-count')).toHaveText('0');
  await expect(page.getByLabel('Synthetic account')).toHaveValue('resident');
});
