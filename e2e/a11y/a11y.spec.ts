/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * Accessibility checks (canonical Testing Rule 34, Slice 11).
 *
 * Runs axe-core on the four surfaces the rule names:
 *   1. the login page (public),
 *   2. the QA form page (the form the golden flow drives, ACL-gated),
 *   3. the admin page editor (auth required),
 *   4. the plugin manager admin page (auth required),
 * and on the frame of the admin (menu, top bar, the list at the name) in every layout, mode and colour.
 *
 * Public pages and the frame are checked whole; the other admin pages still audit `main`. The check
 * fails on `serious`/`critical` WCAG A/AA violations, contrast included.
 * The harness (`scripts/e2e-stack.mjs`) exports the seeded QA + admin personas,
 * so all four surfaces run with no skips; the `isQaConfigured` /
 * `isAdminConfigured` guards only skip when the suite is run by hand against a
 * stack without those credentials.
 */
import { expect, test } from '@playwright/test';
import { qaEnv, isQaConfigured } from '../utils/env';
import { adminCreds, isAdminConfigured, a11yTargets } from '../utils/targets';
import { hideDevButton } from '../utils/devButton';
import { BackendPersona } from '../utils/liveSync';
import { loginAs } from '../utils/loginAs';
import { createOwnAdmin, removeOwnAdmin } from '../utils/ownAdmin';
import { waitForAdminMenu } from '../utils/access';
import { expectNoSeriousA11yViolations, expectNoSeriousA11yViolationsWhole } from '../utils/a11y';

test.describe('a11y: core public + admin surfaces have no serious/critical violations', () => {
    test.skip(!isQaConfigured(), 'Set the QA_* env (and run a QA stack) to execute the accessibility suite.');

    test('login page is accessible', async ({ page }) => {
        await page.goto(a11yTargets().loginPath);
        await expectNoSeriousA11yViolationsWhole(page, 'login page');
    });

    test('QA form page is accessible', async ({ page }) => {
        // The QA form page is ACL-gated (the golden flow logs in before opening
        // it), so authenticate as the QA user first — otherwise the app renders
        // its not-found page and we would be auditing that instead of the form.
        const qa = qaEnv();
        await loginAs(page, qa.email, qa.password, qa.loginKeyword);
        await page.goto(`/${qa.formPageKeyword}`);
        await expectNoSeriousA11yViolationsWhole(page, 'QA form page');
    });

    test('admin page editor is accessible', async ({ page }) => {
        test.skip(!isAdminConfigured(), 'Set QA_ADMIN_EMAIL + QA_ADMIN_PASSWORD to execute admin a11y checks.');
        const admin = adminCreds();
        await loginAs(page, admin.email, admin.password, admin.loginKeyword);
        await page.goto(a11yTargets().adminEditorPath);
        await expectNoSeriousA11yViolations(page, 'admin page editor');
    });

    test('plugin admin page is accessible', async ({ page }) => {
        // Defaults to the always-present plugin manager (`/admin/plugins`); set
        // QA_PLUGIN_ADMIN_PATH to audit a specific plugin's own admin page.
        test.skip(!isAdminConfigured(), 'Set QA_ADMIN_EMAIL + QA_ADMIN_PASSWORD to execute admin a11y checks.');
        const admin = adminCreds();
        await loginAs(page, admin.email, admin.password, admin.loginKeyword);
        await page.goto(a11yTargets().pluginAdminPath);
        await expectNoSeriousA11yViolations(page, 'plugin admin page');
    });

    test('the admin frame is accessible in every layout, light and dark, in each colour', async ({ page }) => {
        test.skip(!isAdminConfigured(), 'Set QA_ADMIN_EMAIL + QA_ADMIN_PASSWORD to execute admin a11y checks.');
        test.setTimeout(300_000);
        await hideDevButton(page);
        const person = await createOwnAdmin();
        try {
            const account = await BackendPersona.login(person.email, person.password);
            await loginAs(page, person.email, person.password, adminCreds().loginKeyword);
            // Every layout in both modes, and every colour in both modes.
            for (const [layout, color_scheme, accent] of [
                ['rail', 'light', 'ink'],
                ['rail', 'dark', 'indigo'],
                ['one', 'light', 'indigo'],
                ['one', 'dark', 'teal'],
                ['two', 'light', 'teal'],
                ['two', 'dark', 'ink'],
            ]) {
                for (const menu_collapsed of [false, true]) {
                    await account.ok('PUT', '/auth/user/display-settings', { color_scheme, admin: { layout, accent, menu_collapsed } });
                    await page.goto('/admin/users');
                    await waitForAdminMenu(page, 60_000);
                    await expect(page.getByRole('row').nth(1)).toBeVisible({ timeout: 30_000 });
                    const where = `the admin frame: ${layout}, ${color_scheme}, ${accent}${menu_collapsed ? ', collapsed' : ''}`;
                    await expectNoSeriousA11yViolationsWhole(page, where);

                    // Drafts are orange; the list at the name lies over the screen.
                    await page.getByRole('button', { name: 'Showing published content, click to show draft' }).click();
                    await page.getByRole('button', { name: new RegExp(`^${person.name}`) }).click();
                    await expect(page.getByRole('dialog', { name: person.name })).toBeVisible();
                    await expectNoSeriousA11yViolationsWhole(page, `${where}, drafts, list at the name open`);
                    await page.keyboard.press('Escape');
                    await page.getByRole('button', { name: 'Showing draft content, click to show published' }).click();
                }
            }
        } finally {
            await removeOwnAdmin(person);
        }
    });
});
