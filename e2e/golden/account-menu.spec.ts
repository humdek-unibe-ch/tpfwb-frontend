/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * Journey: the site-header account menu (`AuthButton`).
 *
 * States: guest (Login); signed in as `qa.user` with the menu closed; menu open
 * (Profile, Log out). Pictures at desktop and phone when `TPFWB_E2E_SHOTS` is set.
 */
import type { Page } from '@playwright/test';
import { waitUntilSettled } from '../utils/formList';
import { gotoLogin, submitLogin } from '../utils/loginAs';
import { selectLocale } from '../utils/cmsApps';
import { expect, pageShots, SHOT_SIZES, shotName, test, type IPageShots, type TShotSize } from '../utils/shots';
import { qaEnv } from '../utils/env';
import fs from 'node:fs';
import path from 'node:path';

const env = qaEnv();

async function takeBoth(shots: IPageShots, state: string): Promise<void> {
    await shots.take('account-menu', 'desktop', state);
    await shots.take('account-menu', 'phone', state);
}

/**
 * Wait until the login page has finished its user-data read before signing in,
 * otherwise a late 401 can clear the fresh auth cookie (same trap as the auth
 * redirect journeys).
 */
async function signIn(page: Page): Promise<void> {
    await gotoLogin(page, env.loginKeyword);
    await waitUntilSettled(page);
    await submitLogin(page, env.email, env.password, env.loginKeyword);
}

/**
 * Picture the open account menu at one size. A resize closes a Mantine Menu, and both
 * `shots.take` and a full-page picture resize the window. So the size is set first, the
 * menu is opened, and the window is pictured as it stands (F731).
 */
async function takeOpenMenu(page: Page, size: TShotSize): Promise<void> {
    await page.setViewportSize(SHOT_SIZES[size]);
    await waitUntilSettled(page);
    const menuTrigger = page.getByRole('button', { name: 'QA User' });
    await menuTrigger.click();
    await expect(page.getByRole('menuitem', { name: 'Profile' })).toBeVisible();
    await expect(page.getByRole('menuitem', { name: /log ?out/i })).toBeVisible();
    const folder = process.env.TPFWB_E2E_SHOTS;
    if (folder) {
        const file = path.join(folder, `${shotName('account-menu')}-${size}-${shotName('signed-in-menu-open')}.png`);
        fs.mkdirSync(path.dirname(file), { recursive: true });
        // The menu fades in.
        await page.waitForTimeout(300);
        await page.screenshot({ path: file, style: 'nextjs-portal { display: none !important; }' });
    }
    // Still open after the picture was taken.
    await expect(page.getByRole('menuitem', { name: 'Profile' })).toBeVisible();
    await page.keyboard.press('Escape');
}

test.describe('golden: account menu in the site header', () => {
    test.use({ locale: 'en-GB' });

    test('a guest sees Login in the header', async ({ page }) => {
        const shots = pageShots(page);
        await page.goto('/');
        await waitUntilSettled(page);
        await expect(page.getByRole('button', { name: 'Login' }).first()).toBeVisible();
        await takeBoth(shots, 'guest-login');
    });

    test('a signed-in user sees Profile and Log out in the account menu', async ({ page }) => {
        const shots = pageShots(page);
        await signIn(page);
        await selectLocale(page, 'en-GB');
        await page.goto('/');
        await waitUntilSettled(page);

        // The trigger's accessible name holds the user's display name (`QA User`).
        // On phone the name is not drawn; a visually hidden text still names the button.
        const menuTrigger = page.getByRole('button', { name: 'QA User' });
        await expect(menuTrigger).toBeVisible({ timeout: 15_000 });
        await takeBoth(shots, 'signed-in-menu-closed');

        await takeOpenMenu(page, 'desktop');
        await takeOpenMenu(page, 'phone');
    });

    test('the profile shows real dates', async ({ page }) => {
        const shots = pageShots(page);
        await signIn(page);
        await selectLocale(page, 'en-GB');
        await page.goto('/profile');
        await waitUntilSettled(page);
        await expect(page.getByText('Never', { exact: true })).toHaveCount(0);
        await takeBoth(shots, 'profile');
    });
});
