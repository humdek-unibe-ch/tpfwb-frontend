/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { expect, type Page } from '@playwright/test';
import { waitUntilHydrated, waitUntilSettled } from './formList';

/**
 * Open the real CMS login page (LoginStyle). Kept separate from the
 * authentication action so callers can time the login itself (the canonical
 * "login" perf budget is the auth round-trip, NOT navigating to / rendering
 * the login page).
 */
export async function gotoLogin(page: Page, loginKeyword = 'login'): Promise<void> {
    await page.goto(`/${loginKeyword}`);
}

/**
 * Authenticate on an already-open login page: fill the credentials, submit,
 * and resolve once the app has navigated away from the login page (success).
 * Uses input-type selectors so it survives CMS label changes.
 */
export async function submitLogin(
    page: Page,
    email: string,
    password: string,
    loginKeyword = 'login',
): Promise<void> {
    const emailInput = page.locator('input[type="email"]').first();
    const passwordInput = page.locator('input[type="password"]').first();
    const signIn = page.getByRole('button', { name: /sign in|log ?in/i });
    const leftLogin = new RegExp(`/${loginKeyword}(\\b|/|$)`);
    for (let attempt = 0; attempt < 3; attempt += 1) {
        await waitUntilSettled(page);
        // Sign in before React owns the button does a native GET `/login?` and
        // clears the fields. A missed fiber wait still fills: the fiber check
        // can stay false on a drawn Sign in, and a later retry covers a click
        // that landed before the handler.
        await waitUntilHydrated(signIn, 40_000).catch(() => undefined);
        for (let fillTry = 0; fillTry < 3; fillTry += 1) {
            await emailInput.fill(email);
            await passwordInput.fill(password);
            const emailKept = (await emailInput.inputValue()) === email;
            const passwordKept = (await passwordInput.inputValue()) === password;
            if (emailKept && passwordKept) {
                break;
            }
            await waitUntilHydrated(signIn, 8_000).catch(() => undefined);
        }
        await expect(emailInput, 'the login email stayed after fill').toHaveValue(email);
        await expect(passwordInput, 'the login password stayed after fill').toHaveValue(password);
        // The e2e PHP server is single-threaded (F545). The login page's
        // `/api/auth/events` bootstrap can hold it for tens of seconds, so the
        // POST of Sign in waits behind that request.
        const loginPosted = page
            .waitForResponse(
                (response) => response.request().method() === 'POST' && response.url().includes('/api/auth/login'),
                { timeout: 90_000 },
            )
            .catch(() => undefined);
        await signIn.click();
        const nativeSubmit = await Promise.race([
            loginPosted.then(() => false),
            page.waitForURL(/\/login\?/, { timeout: 5_000 }).then(() => true).catch(() => false),
        ]);
        if (nativeSubmit || /\/login\?/.test(page.url())) {
            await gotoLogin(page, loginKeyword);
            continue;
        }
        await loginPosted;
        try {
            await expect(page, 'login should navigate away from the login page').not.toHaveURL(leftLogin, {
                timeout: 20_000,
            });
            await waitUntilSettled(page);
            return;
        } catch (error) {
            if (attempt === 2) {
                throw error;
            }
        }
    }
}

/**
 * Log in through the real CMS login page (navigate + authenticate). Convenience
 * wrapper for specs that do not need to time the two phases separately.
 *
 * Submits once the login page has read itself: its first user-data answer (401)
 * deletes the auth cookie, and a sign-in sent before that answer arrives loses
 * its fresh cookie.
 */
export async function loginAs(page: Page, email: string, password: string, loginKeyword = 'login'): Promise<void> {
    // Attach the catch before navigation. A wait that times out while nothing
    // is awaiting it is an unhandled rejection and fails the test at once.
    const firstUserData = page
        .waitForResponse((response) => response.url().includes('/api/auth/user-data'), { timeout: 30_000 })
        .catch(() => undefined);
    const eventsReady = page
        .waitForResponse((response) => response.url().includes('/api/auth/events'), { timeout: 20_000 })
        .catch(() => undefined);
    await gotoLogin(page, loginKeyword);
    await firstUserData;
    await eventsReady;
    await waitUntilSettled(page);
    await submitLogin(page, email, password, loginKeyword);
}
