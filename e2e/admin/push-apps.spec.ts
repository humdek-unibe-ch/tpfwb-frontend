/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * Push apps admin screen: add with the fixture key, see …hint, edit label,
 * history, delete and restore (P12-A2).
 */
import path from 'node:path';
import type { Page } from '@playwright/test';
import { waitUntilSettled } from '../utils/formList';
import { gotoLogin, submitLogin } from '../utils/loginAs';
import { runId } from '../utils/runId';
import { expect, pageShots, test } from '../utils/shots';
import { adminCreds, isAdminConfigured } from '../utils/targets';

const RUN = runId();
const APP_ID = `qa.push.${RUN}`.slice(0, 64);
const LABEL = `QA Push ${RUN}`;
const LABEL_EDITED = `${LABEL} edited`;
const FIXTURE = path.resolve(
    __dirname,
    '..',
    '..',
    '..',
    'tpfwb-backend',
    'tests',
    'fixtures',
    'push',
    'qa-service-account.json',
);

async function signInAdmin(page: Page): Promise<void> {
    const admin = adminCreds();
    await gotoLogin(page, admin.loginKeyword);
    await waitUntilSettled(page);
    await submitLogin(page, admin.email, admin.password, admin.loginKeyword);
    await waitUntilSettled(page);
}

test.describe('admin: Push apps', () => {
    test.skip(!isAdminConfigured(), 'Set QA_ADMIN_EMAIL + QA_ADMIN_PASSWORD (and run a QA stack).');

    test('add, hint, edit, history, delete and restore', async ({ page }) => {
        test.setTimeout(180_000);
        const shots = pageShots(page);
        await signInAdmin(page);

        await page.goto('/admin/push');
        await expect(page.getByRole('heading', { name: 'Push apps' })).toBeVisible({ timeout: 30_000 });
        await waitUntilSettled(page);
        await shots.take('push-apps', 'desktop', 'empty-or-list');

        await page.getByRole('button', { name: /Add app/i }).click();
        const dialog = page.getByRole('dialog');
        await expect(dialog.getByText(/The key is stored encrypted and is never shown again/i)).toBeVisible();
        await dialog.getByLabel('App id').fill(APP_ID);
        await dialog.getByLabel('Label').fill(LABEL);
        await dialog.locator('input[type="file"]').setInputFiles(FIXTURE);
        await dialog.getByRole('button', { name: /^Add$/i }).click();
        await expect(page.getByRole('row').filter({ hasText: APP_ID })).toBeVisible({ timeout: 30_000 });
        await expect(page.getByText(/…[a-z0-9]{4}/i).first()).toBeVisible();
        await shots.take('push-apps', 'desktop', 'one-app');

        const row = page.getByRole('row').filter({ hasText: APP_ID });
        await row.getByRole('button', { name: /Edit/i }).click();
        const edit = page.getByRole('dialog');
        await edit.getByLabel('Label').fill(LABEL_EDITED);
        await edit.getByRole('button', { name: /^Save$/i }).click();
        await expect(page.getByRole('row').filter({ hasText: LABEL_EDITED })).toBeVisible({ timeout: 15_000 });

        await page.getByRole('row').filter({ hasText: APP_ID }).getByRole('button', { name: new RegExp(`History of ${LABEL_EDITED}`, 'i') }).click();
        const historyDialog = page.getByRole('dialog');
        await expect(historyDialog).toBeVisible({ timeout: 15_000 });
        await shots.take('push-apps', 'desktop', 'history');
        await historyDialog.getByRole('button', { name: /close/i }).first().click();
        await expect(historyDialog).toBeHidden({ timeout: 10_000 });

        await page.getByRole('row').filter({ hasText: APP_ID }).getByRole('button', { name: /Delete/i }).click();
        await expect(page.getByRole('row').filter({ hasText: APP_ID })).toHaveCount(0, { timeout: 15_000 });

        await page.getByRole('switch', { name: /Include deleted apps/i }).click();
        await expect(page.getByRole('row').filter({ hasText: APP_ID })).toBeVisible({ timeout: 15_000 });
        await page.getByRole('row').filter({ hasText: APP_ID }).getByRole('button', { name: /Restore/i }).click();
        await page.getByRole('switch', { name: /Include deleted apps/i }).click();
        await expect(page.getByRole('row').filter({ hasText: APP_ID })).toBeVisible({ timeout: 15_000 });
    });
});
