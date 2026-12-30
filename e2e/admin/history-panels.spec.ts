/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * Admin journey: history buttons of the kinds this part added, the runner
 * panel, and the users list sorted by Registered.
 *
 * P12 owns the Firebase apps screen (`firebase_app`); this spec covers the ten
 * kinds that exist now. Run against the kept-alive QA stack (`npm run test:dev`).
 */
import type { Browser, Locator, Page } from '@playwright/test';
import { waitUntilSettled } from '../utils/formList';
import { gotoLogin, loginAs, submitLogin } from '../utils/loginAs';
import { qaEnv } from '../utils/env';
import { personaPassword, readPersonaEmail, waitForAdminMenu } from '../utils/access';
import { runId } from '../utils/runId';
import { expect, pageShots, test } from '../utils/shots';
import { adminCreds, isAdminConfigured } from '../utils/targets';

const RUN = runId('hist');
const LANGUAGE_NAME = `qa_hist_${RUN}`;
const FOLDER_NAME = `qa_folder_${RUN}`;
const BASE_URL = qaEnv().baseUrl;
const LOCALE = 'en-GB';

function localeFromRun(run: string): string {
    const raw = run.replace(/[^a-z0-9]/gi, '').toLowerCase().slice(-4).padEnd(4, 'z');
    const mapped = [...raw]
        .map((c) => (c >= '0' && c <= '9' ? String.fromCharCode('a'.charCodeAt(0) + Number(c)) : c))
        .join('');
    return `${mapped.slice(0, 2)}-${mapped.slice(2, 4).toUpperCase()}`;
}

const LANGUAGE_LOCALE = localeFromRun(RUN);

async function signInAdmin(page: Page): Promise<void> {
    const admin = adminCreds();
    await gotoLogin(page, admin.loginKeyword);
    await waitUntilSettled(page);
    await submitLogin(page, admin.email, admin.password, admin.loginKeyword);
    await waitUntilSettled(page);
}

async function closeHistory(page: Page): Promise<void> {
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('button', { name: 'Close', exact: true }).last().click();
    await expect(dialog).toBeHidden();
}

async function openSettingsHistory(page: Page, keyword: string): Promise<void> {
    await page.goto(`/admin/pages/${keyword}`);
    await waitUntilSettled(page);
    const history = page.getByRole('button', { name: `History of ${keyword}` });
    try {
        await expect(page.getByText('Loading configuration page...')).toBeHidden({ timeout: 45_000 });
        await expect(history).toBeVisible({ timeout: 20_000 });
    } catch {
        await page.reload();
        await waitUntilSettled(page);
        await expect(page.getByText('Loading configuration page...')).toBeHidden({ timeout: 90_000 });
        await expect(history).toBeVisible({ timeout: 90_000 });
    }
    await history.click();
    await expect(page.getByRole('dialog')).toContainText(`History · settings page ${keyword}`);
}

async function waitForUsersRows(page: Page): Promise<void> {
    const history = page.getByRole('button', { name: /^More actions for / }).first();
    try {
        await waitForAdminMenu(page, 45_000);
        await expect(history).toBeVisible({ timeout: 45_000 });
    } catch {
        await page.reload();
        await waitUntilSettled(page);
        await waitForAdminMenu(page, 90_000);
        await expect(history).toBeVisible({ timeout: 90_000 });
    }
}

async function pictureHistory(page: Page, shots: ReturnType<typeof pageShots>, state: string): Promise<boolean> {
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible({ timeout: 20_000 });
    const empty = dialog.getByText('No revisions yet.');
    const filled = dialog.getByTestId('revision-row');
    await expect(empty.or(filled.first())).toBeVisible({ timeout: 20_000 });
    const isEmpty = await empty.isVisible();
    const named = isEmpty ? state.replace('with entries', 'empty') : state.replace('empty', 'with entries');
    await shots.take('history-modal', 'desktop', named);
    return isEmpty;
}

/** The history of a user is the first entry of the row's dots. */
async function openUserHistory(page: Page, dots: Locator): Promise<void> {
    await dots.click();
    const first = page.getByRole('menuitem').first();
    await expect(first).toHaveText('History');
    await first.click();
}

async function pictureOtherHistoryState(
    page: Page,
    shots: ReturnType<typeof pageShots>,
    hunt: { title: RegExp; skipLabel: string; wantEmpty: boolean; state: string; inDots?: boolean },
): Promise<void> {
    const buttons = page.getByRole('button', { name: hunt.inDots ? /^More actions for / : /^History of / });
    const count = await buttons.count();
    for (let index = 0; index < count; index += 1) {
        const button = buttons.nth(index);
        const label = (await button.getAttribute('aria-label')) ?? '';
        if (label === hunt.skipLabel) {
            continue;
        }
        await (hunt.inDots ? openUserHistory(page, button) : button.click());
        await expect(page.getByRole('dialog')).toContainText(hunt.title);
        const empty = page.getByRole('dialog').getByText('No revisions yet.');
        const filled = page.getByRole('dialog').getByTestId('revision-row');
        await expect(empty.or(filled.first())).toBeVisible({ timeout: 20_000 });
        const isEmpty = await empty.isVisible();
        if (isEmpty === hunt.wantEmpty) {
            await pictureHistory(page, shots, hunt.state);
            await closeHistory(page);
            return;
        }
        await closeHistory(page);
    }
}

test.describe('admin: history panels, runner, users sort', () => {
    test.skip(!isAdminConfigured(), 'Set QA_ADMIN_EMAIL + QA_ADMIN_PASSWORD (and run a QA stack) to execute the history panels E2E.');

    test('history of each kind, runner panel, users by Registered', async ({ page, browser }) => {
        test.setTimeout(600_000);
        const shots = pageShots(page);
        await signInAdmin(page);

        await page.goto('/admin/languages');
        await expect(page.getByRole('heading', { name: 'Languages' })).toBeVisible({ timeout: 15_000 });
        await waitUntilSettled(page);
        const addLanguage = page.getByRole('button', { name: /Add Language/i });
        const createLang = page.getByRole('dialog');
        try {
            await waitForAdminMenu(page, 45_000);
            await expect(page.getByText('Loading languages...')).toBeHidden({ timeout: 45_000 });
            await expect(addLanguage).toBeEnabled({ timeout: 20_000 });
            await addLanguage.click();
            await expect(createLang).toBeVisible({ timeout: 15_000 });
        } catch {
            await page.reload();
            await waitUntilSettled(page);
            await waitForAdminMenu(page, 90_000);
            await expect(page.getByText('Loading languages...')).toBeHidden({ timeout: 90_000 });
            await expect(addLanguage).toBeEnabled({ timeout: 90_000 });
            await addLanguage.click();
            await expect(createLang).toBeVisible({ timeout: 30_000 });
        }
        await createLang.getByLabel('Locale').fill(LANGUAGE_LOCALE);
        await createLang.getByLabel('Language Name').fill(LANGUAGE_NAME);
        await createLang.getByLabel('CSV Separator').fill(',');
        await createLang.getByRole('button', { name: /Create Language/i }).click();
        // The dialog fades out; until then a second one would make two.
        await expect(createLang).toBeHidden({ timeout: 15_000 });
        const langRow = page.getByRole('row').filter({ hasText: LANGUAGE_NAME });
        await expect(langRow).toBeVisible({ timeout: 15_000 });
        await langRow.getByRole('button', { name: `History of ${LANGUAGE_NAME}` }).click();
        await expect(page.getByRole('dialog')).toContainText(`History · language ${LANGUAGE_NAME}`);
        const languageEmpty = await pictureHistory(page, shots, 'language with entries');
        await closeHistory(page);
        await pictureOtherHistoryState(page, shots, {
            title: /History · language /,
            skipLabel: `History of ${LANGUAGE_NAME}`,
            wantEmpty: !languageEmpty,
            state: languageEmpty ? 'language with entries' : 'language empty',
        });

        await page.goto('/admin/users');
        await expect(page.getByRole('heading', { name: 'Users', exact: true })).toBeVisible({ timeout: 15_000 });
        await waitUntilSettled(page);
        await waitForUsersRows(page);
        // Registered is hidden at first.
        await page.getByRole('button', { name: /^Columns/ }).click();
        await page.getByRole('group', { name: 'Show columns' }).getByRole('checkbox', { name: 'Registered' }).check();
        await page.keyboard.press('Escape');
        await page.getByRole('button', { name: 'Sort by Registered' }).click();
        await waitUntilSettled(page);
        await waitForUsersRows(page);
        await shots.take('users-list', 'desktop', 'sorted by Registered');
        const firstUserHistory = page.getByRole('button', { name: /^More actions for / }).first();
        await expect(firstUserHistory).toBeVisible();
        const userLabel = (await firstUserHistory.getAttribute('aria-label')) ?? '';
        await openUserHistory(page, firstUserHistory);
        await expect(page.getByRole('dialog')).toContainText(/History · user /);
        const userEmpty = await pictureHistory(page, shots, 'user with entries');
        await closeHistory(page);
        await pictureOtherHistoryState(page, shots, {
            title: /History · user /,
            skipLabel: userLabel,
            wantEmpty: !userEmpty,
            state: userEmpty ? 'user with entries' : 'user empty',
            inDots: true,
        });

        await openSettingsHistory(page, 'tpfwb-cms-preferences');
        const settingsEmpty = await pictureHistory(page, shots, 'settings page empty');
        await closeHistory(page);
        if (settingsEmpty) {
            const retention = page.getByRole('spinbutton', { name: 'Request log retention days' });
            await expect(retention).toBeVisible({ timeout: 20_000 });
            const original = await retention.inputValue();
            await retention.fill(String(Number(original) + 1));
            await page.getByRole('button', { name: 'Save' }).click();
            await waitUntilSettled(page);
            await openSettingsHistory(page, 'tpfwb-cms-preferences');
            const stillEmpty = await pictureHistory(page, shots, 'settings page with entries');
            await closeHistory(page);
            await retention.fill(original);
            await page.getByRole('button', { name: 'Save' }).click();
            await waitUntilSettled(page);
            expect(stillEmpty, 'settings page history after a saved change').toBe(false);
        } else {
            await openSettingsHistory(page, 'tpfwb-mail-config');
            const mailEmpty = await pictureHistory(page, shots, 'settings page empty');
            await closeHistory(page);
            expect(mailEmpty, 'tpfwb-mail-config still has no revisions').toBe(true);
        }

        await page.goto('/admin/cms-apps');
        await expect(page.getByRole('heading', { name: 'CMS Apps' })).toBeVisible({ timeout: 15_000 });
        await waitUntilSettled(page);
        const appHistory = page.getByRole('button', { name: /^History of / }).first();
        if ((await appHistory.count()) > 0) {
            await appHistory.click();
            await expect(page.getByRole('dialog')).toContainText(/History · CMS app /);
            await closeHistory(page);
        }

        await page.goto('/admin/data');
        await expect(page.getByRole('heading', { name: 'Data Management' })).toBeVisible({ timeout: 20_000 });
        await waitUntilSettled(page);
        const tables = page.getByRole('combobox', { name: 'Data tables' });
        try {
            await expect(tables).toBeEnabled({ timeout: 45_000 });
        } catch {
            await page.reload();
            await waitUntilSettled(page);
            await expect(tables).toBeEnabled({ timeout: 90_000 });
        }
        await tables.click();
        const firstTable = page.getByRole('option').nth(1);
        const tableLabel = ((await firstTable.textContent()) ?? '').trim();
        await firstTable.click();
        await page.keyboard.press('Escape');
        await page.getByRole('button', { name: 'Apply Filters' }).click();
        const accordion = page.getByRole('button', { name: tableLabel, exact: true });
        await expect(accordion).toBeVisible({ timeout: 20_000 });
        await accordion.click();
        const tableHistory = page.getByRole('button', { name: `History of ${tableLabel}` });
        await expect(tableHistory).toBeVisible({ timeout: 20_000 });
        await tableHistory.click();
        await expect(page.getByRole('dialog')).toContainText(/History · table /);
        await closeHistory(page);
        const columnMenu = page.getByRole('button', { name: /^Column menu for / }).first();
        if ((await columnMenu.count()) > 0) {
            await columnMenu.click();
            await page.getByRole('menuitem', { name: 'History' }).click();
            await expect(page.getByRole('dialog')).toContainText(/History · column /);
            const columnEmpty = await page.getByRole('dialog').getByText('No revisions yet.').isVisible().catch(() => false);
            if (columnEmpty) {
                await pictureHistory(page, shots, 'column empty');
            }
            await closeHistory(page);
        }

        await page.goto('/admin/assets');
        await expect(page.getByRole('heading', { name: 'Assets Management' })).toBeVisible({ timeout: 15_000 });
        await waitUntilSettled(page);
        const newFolder = page.getByRole('button', { name: 'New folder' });
        try {
            await waitForAdminMenu(page, 45_000);
            await expect(newFolder).toBeVisible({ timeout: 45_000 });
        } catch {
            await page.reload();
            await waitUntilSettled(page);
            await waitForAdminMenu(page, 90_000);
            await expect(newFolder).toBeVisible({ timeout: 90_000 });
        }
        await newFolder.click();
        const folderName = page.getByRole('textbox', { name: 'Name of the new folder' });
        try {
            await expect(folderName).toBeVisible({ timeout: 20_000 });
        } catch {
            await page.reload();
            await waitUntilSettled(page);
            await expect(newFolder).toBeVisible({ timeout: 45_000 });
            await newFolder.click();
            await expect(folderName).toBeVisible({ timeout: 45_000 });
        }
        await folderName.fill(FOLDER_NAME);
        await folderName.press('Enter');
        await waitUntilSettled(page);
        await expect(page.getByText(FOLDER_NAME).first()).toBeVisible({ timeout: 45_000 });
        const folderHistory = page.getByRole('button', { name: `History of ${FOLDER_NAME}` });
        if ((await folderHistory.count()) > 0) {
            await folderHistory.click();
        } else {
            await page.getByRole('button', { name: `Actions for folder ${FOLDER_NAME}` }).click();
            await page.getByRole('menuitem', { name: 'History' }).click();
        }
        await expect(page.getByRole('dialog')).toContainText(`History · folder ${FOLDER_NAME}`);
        await closeHistory(page);

        await page.goto('/admin/plugins');
        try {
            await expect(page.getByText('Loading plugins…')).toBeHidden({ timeout: 45_000 });
            await expect(page.getByRole('heading', { name: 'Plugins' })).toBeVisible({ timeout: 20_000 });
        } catch {
            await page.reload();
            await waitUntilSettled(page);
            await expect(page.getByText('Loading plugins…')).toBeHidden({ timeout: 90_000 });
            await expect(page.getByRole('heading', { name: 'Plugins' })).toBeVisible({ timeout: 90_000 });
        }
        await waitUntilSettled(page);
        const pluginLink = page.getByRole('link').filter({ hasText: /.+/ }).nth(0);
        const pluginCount = await page.locator('a[href^="/admin/plugins/"]').count();
        if (pluginCount > 0) {
            const href = await page.locator('a[href^="/admin/plugins/"]').first().getAttribute('href');
            await page.goto(href ?? '/admin/plugins');
            await page.getByTestId('plugin-settings-tab').click();
            const pluginHist = page.getByRole('button', { name: /^History of / }).first();
            await expect(pluginHist).toBeVisible({ timeout: 15_000 });
            await pluginHist.click();
            await expect(page.getByRole('dialog')).toContainText(/History · plugin settings /);
            await closeHistory(page);
        }
        void pluginLink;

        await page.goto('/admin/scheduled-jobs');
        await expect(page.getByRole('heading', { name: 'Scheduled Jobs' })).toBeVisible({ timeout: 15_000 });
        await waitUntilSettled(page);
        const runner = page.getByText('Scheduled-Job Runner');
        try {
            await waitForAdminMenu(page, 45_000);
            await expect(runner).toBeVisible({ timeout: 45_000 });
        } catch {
            await page.reload();
            await waitUntilSettled(page);
            await waitForAdminMenu(page, 90_000);
            await expect(runner).toBeVisible({ timeout: 90_000 });
        }
        await expect(page.getByText(/Tick every \d+ s, \d+ at a time, up to \d+ jobs per tick\. Set by the server \(instance environment\)\./)).toBeVisible();
        await shots.take('runner-panel', 'desktop', 'running settings saved');
        await page.getByRole('button', { name: 'History of scheduler settings' }).click();
        await expect(page.getByRole('dialog')).toContainText('History · scheduler settings');
        await closeHistory(page);

        await page.goto('/admin/registration-codes');
        await expect(page.getByRole('heading', { name: 'Registration Codes' })).toBeVisible({ timeout: 15_000 });
        await waitUntilSettled(page);
        const codeHistory = page.getByRole('button', { name: /^History of / }).first();
        const emptyCodes = page.getByText('No registration codes');
        try {
            await waitForAdminMenu(page, 45_000);
            await expect(codeHistory.or(emptyCodes)).toBeVisible({ timeout: 45_000 });
        } catch {
            await page.reload();
            await waitUntilSettled(page);
            await waitForAdminMenu(page, 90_000);
            await expect(codeHistory.or(emptyCodes)).toBeVisible({ timeout: 90_000 });
        }
        if ((await codeHistory.count()) > 0) {
            await codeHistory.click();
            await expect(page.getByRole('dialog')).toContainText(/History · registration code /);
            await closeHistory(page);
        } else {
            await expect(emptyCodes).toBeVisible();
        }

        const languageOnly = readPersonaEmail('admin.language.read');
        await assertLanguageOnly(browser, languageOnly);
    });
});

async function assertLanguageOnly(browser: Browser, email: string): Promise<void> {
    const context = await browser.newContext({ baseURL: BASE_URL, locale: LOCALE, viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    try {
        await loginAs(page, email, personaPassword(), qaEnv().loginKeyword);
        await page.goto('/admin/languages');
        await expect(page.getByRole('heading', { name: 'Languages' })).toBeVisible({ timeout: 15_000 });
        await waitUntilSettled(page);
        const languageHistory = page.getByRole('button', { name: /^History of / }).first();
        try {
            await expect(page.getByText('Loading languages...')).toBeHidden({ timeout: 45_000 });
            await expect(languageHistory).toBeVisible({ timeout: 45_000 });
        } catch {
            await page.reload();
            await waitUntilSettled(page);
            // Main content can finish while the menu is still being built.
            // (single-threaded php -S after a long admin suite).
            await expect(page.getByText('Loading languages...').or(languageHistory)).toBeVisible({ timeout: 90_000 });
            await expect(languageHistory).toBeVisible({ timeout: 90_000 });
        }
        for (const path of ['/admin/users', '/admin/data', '/admin/cms-apps', '/admin/assets', '/admin/plugins', '/admin/scheduled-jobs', '/admin/registration-codes']) {
            await page.goto(path);
            await waitUntilSettled(page);
            const denied = page.getByRole('heading', { name: 'Access denied' }).or(page.getByText('Access Denied'));
            const history = page.getByRole('button', { name: /^History of / });
            await expect(denied.or(page.getByTestId('admin-table-skeleton-row').first()).or(page.getByRole('heading').first())).toBeVisible({ timeout: 20_000 });
            const onDenied = await denied.isVisible().catch(() => false);
            if (!onDenied) {
                await expect(page.getByTestId('admin-table-skeleton-row')).toHaveCount(0, { timeout: 45_000 });
                await expect(history).toHaveCount(0);
            }
        }
    } finally {
        await context.close();
    }
}
