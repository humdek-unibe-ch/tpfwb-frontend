/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * Journey: light or dark is kept in the person's account (D401). An administrator chooses Dark in one browser;
 * in a second browser, which has never seen the choice, the server already sends the admin and the website dark.
 * The mode goes back to Auto at the end.
 */
import type { Page } from '@playwright/test';
import { waitUntilSettled } from '../utils/formList';
import { gotoLogin, submitLogin } from '../utils/loginAs';
import { expect, pageShots, test } from '../utils/shots';
import { adminCreds, isAdminConfigured } from '../utils/targets';

async function signInAdmin(page: Page): Promise<void> {
    const admin = adminCreds();
    await gotoLogin(page, admin.loginKeyword);
    await waitUntilSettled(page);
    await submitLogin(page, admin.email, admin.password, admin.loginKeyword);
    await page.goto('/admin');
    await waitUntilSettled(page);
}

/** Chooses the mode in the list at the person's name (`AccountMenu`). */
async function chooseMode(page: Page, mode: 'Dark' | 'Auto'): Promise<void> {
    await page.getByRole('navigation', { name: 'Admin navigation' }).getByRole('button', { name: /QA Admin/ }).click({ timeout: 30_000 });
    const list = page.getByRole('dialog', { name: /QA Admin/ });
    const saved = page.waitForResponse(
        (response) => response.request().method() === 'PUT' && new URL(response.url()).pathname === '/api/auth/user/display-settings',
        { timeout: 30_000 },
    );
    await list.getByRole('radiogroup', { name: 'Mode' }).getByText(mode, { exact: true }).click();
    expect((await saved).status()).toBe(200);
    await page.keyboard.press('Escape');
    await expect(list).toBeHidden();
}

test.describe('golden: display settings', () => {
    test.skip(!isAdminConfigured(), 'Set QA_ADMIN_EMAIL + QA_ADMIN_PASSWORD (and run a QA stack) to execute the display settings E2E.');
    test.use({ locale: 'en-GB', colorScheme: 'light' });

    test('the mode follows the person to another computer', async ({ page, browser }) => {
        test.setTimeout(240_000);
        pageShots(page);
        await signInAdmin(page);
        try {
            await chooseMode(page, 'Dark');
            await expect(page.locator('html')).toHaveAttribute('data-mantine-color-scheme', 'dark');

            const other = await browser.newContext({ locale: 'en-GB', colorScheme: 'light' });
            const otherPage = await other.newPage();
            pageShots(otherPage);
            await signInAdmin(otherPage);
            for (const address of ['/admin', '/']) {
                const html = await (await otherPage.request.get(address)).text();
                expect(html.match(/<html[^>]*>/)?.[0], `the server's HTML of ${address}`).toContain('data-mantine-color-scheme="dark"');
                await otherPage.goto(address);
                await waitUntilSettled(otherPage);
                await expect(otherPage.locator('html')).toHaveAttribute('data-mantine-color-scheme', 'dark');
            }
            await other.close();
        } finally {
            await chooseMode(page, 'Auto');
        }
    });
});
