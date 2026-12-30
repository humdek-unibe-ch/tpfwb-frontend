/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * The admin's look (rule 12.7): the theme of the person's account in the first HTML and only in the admin, the
 * title row on one line, the sizes for mouse and finger, and a picture of the main screens in every colour. The
 * look is set through the list at the name, for an administrator of the spec's own (`ownAdmin.ts`).
 */
import type { Locator, Page } from '@playwright/test';
import { waitUntilSettled } from '../utils/formList';
import { gotoLogin, submitLogin } from '../utils/loginAs';
import { createOwnAdmin, removeOwnAdmin, type IOwnAdmin } from '../utils/ownAdmin';
import { expect, pageShots, SHOT_SIZES, test } from '../utils/shots';
import { adminCreds, isAdminConfigured } from '../utils/targets';

type TAccent = 'Ink' | 'Indigo' | 'Teal';
type TMode = 'Auto' | 'Light' | 'Dark';

const ACCENTS: TAccent[] = ['Ink', 'Indigo', 'Teal'];
const MODES = ['Light', 'Dark'] as const;
/** The fill and the ring of each accent (D396, D404). */
const COLOURS: Record<TAccent, Record<'Light' | 'Dark', { fill: string; ring: string }>> = {
    Ink: { Light: { fill: '#18181B', ring: 'rgb(24, 24, 27)' }, Dark: { fill: '#F4F4F5', ring: 'rgb(244, 244, 245)' } },
    Indigo: { Light: { fill: '#4F46E5', ring: 'rgb(79, 70, 229)' }, Dark: { fill: '#5B5BD6', ring: 'rgb(169, 174, 245)' } },
    Teal: { Light: { fill: '#0B7285', ring: 'rgb(11, 114, 133)' }, Dark: { fill: '#0E7C86', ring: 'rgb(124, 197, 204)' } },
};
/** What a participant page draws with: its accent, surfaces and text, the contrast fixes of `globals.css` included. */
const WEBSITE_VARIABLES = [
    ...['--mantine-primary-color-filled', '--mantine-color-body', '--mantine-color-text', '--mantine-color-dimmed'],
    ...['--mantine-color-anchor', '--mantine-color-red-light-color', '--mantine-font-size-md', '--mantine-radius-default'],
];
/** Screens the picture test below does not show. */
const PICTURED_WITH_TITLE = ['/admin', '/admin/plugins', '/admin/cms-apps', '/admin/global-values', '/admin/unused-sections'];
const EDITOR = '/admin/pages/home';
/** Every screen whose title is drawn by `PageHeader`, but the ones about one record. */
const TITLE_ROW_SCREENS = [
    ...['users', 'groups', 'roles', 'registration-codes', 'data-access'],
    ...['data', 'assets', 'languages', 'translations', 'system-texts', 'navigation'],
    ...['actions', 'scheduled-jobs', 'scheduled-jobs/calendar', 'attention'],
    ...['activity', 'activity/events', 'push', 'cache', 'system', 'pages/tpfwb-cms-preferences'],
    ...['plugins', 'cms-apps', 'global-values', 'unused-sections'],
].map((screen) => `/admin/${screen}`).concat('/admin', EDITOR);

let person: IOwnAdmin;

async function signInAdmin(page: Page): Promise<void> {
    const { loginKeyword } = adminCreds();
    await gotoLogin(page, loginKeyword);
    await waitUntilSettled(page);
    await submitLogin(page, person.email, person.password, loginKeyword);
}

async function open(page: Page, address: string): Promise<void> {
    await page.goto(address);
    await waitUntilSettled(page);
}

/** Chooses colour and mode in the list at the name (desktop width), and waits until the account has them. */
async function setLook(page: Page, look: { accent?: TAccent; mode?: TMode }): Promise<void> {
    await page.getByRole('navigation', { name: 'Admin navigation' }).getByRole('button', { name: new RegExp(`^${person.name}`) }).click();
    const list = page.getByRole('dialog', { name: person.name });
    await expect(list).toBeVisible();
    for (const [group, value] of [['Colour', look.accent], ['Mode', look.mode]] as const) {
        if (!value) continue;
        const choices = list.getByRole('radiogroup', { name: group });
        if (await choices.getByRole('radio', { name: value }).isChecked()) continue;
        const saved = page.waitForResponse(
            (response) => response.request().method() === 'PUT' && new URL(response.url()).pathname === '/api/auth/user/display-settings',
        );
        await choices.getByText(value, { exact: true }).click();
        expect((await saved).status()).toBe(200);
    }
    await page.keyboard.press('Escape');
    await expect(list).toBeHidden();
}

/** A variable's value; the build writes `.5rem` where the browser theme writes `0.5rem`. */
const variableOf = (target: Locator, name: string): Promise<string> =>
    target.evaluate(
        (element, variable) => getComputedStyle(element).getPropertyValue(variable).trim().toLowerCase().replace(/(^|[^\d])0\./g, '$1.'),
        name,
    );
const heightOf = async (target: Locator): Promise<number> => (await target.evaluate((element) => element.getBoundingClientRect().height));

test.describe('admin: the look', () => {
    test.describe.configure({ mode: 'default', timeout: 300_000 });
    test.skip(!isAdminConfigured(), 'Set QA_ADMIN_EMAIL + QA_ADMIN_PASSWORD (and run a QA stack) to execute the admin look E2E.');
    test.use({ locale: 'en-GB', colorScheme: 'light', viewport: SHOT_SIZES.desktop });

    test.beforeAll(async () => {
        person = await createOwnAdmin();
    });

    test.afterAll(async () => {
        await removeOwnAdmin(person);
    });

    test('the admin has the theme of the account from the first HTML on, the website does not', async ({ page }) => {
        pageShots(page);
        await signInAdmin(page);
        await open(page, '/admin/users');
        await setLook(page, { accent: 'Teal', mode: 'Light' });

        const htmlOf = async (address: string) => (await page.request.get(address)).text();
        const admin = await htmlOf('/admin/users');
        expect(admin).toContain('<style data-admin-root');
        expect(admin).toContain(`--mantine-primary-color-filled: ${COLOURS.Teal.Light.fill}`);
        for (const address of ['/', '/login']) expect(await htmlOf(address), address).not.toContain('data-admin-root');

        // A click from the admin to the website, without a reload: the theme ends with the admin.
        await page.reload();
        await waitUntilSettled(page);
        const fontOf = () => page.locator('body').evaluate((body) => getComputedStyle(body).fontFamily);
        expect(await fontOf()).toContain('Inter');
        await page.getByRole('navigation', { name: 'Admin navigation' }).getByRole('button', { name: new RegExp(`^${person.name}`) }).click();
        await page.getByRole('dialog', { name: person.name }).locator('a[href="/profile"]').click();
        await page.waitForURL('**/profile');
        await expect(page.locator('[data-admin-root]')).toHaveCount(0);
        expect(await fontOf()).not.toContain('Inter');
        const website = await Promise.all(WEBSITE_VARIABLES.map((name) => variableOf(page.locator('html'), name)));

        // A participant page drawn inside the admin keeps the website's look.
        await open(page, '/admin/preview/home');
        const pane = page.locator('[data-public-theme]').first();
        await expect(pane).toBeVisible({ timeout: 30_000 });
        expect(await Promise.all(WEBSITE_VARIABLES.map((name) => variableOf(pane, name)))).toEqual(website);
        expect(await pane.evaluate((element) => getComputedStyle(element).fontFamily)).not.toContain('Inter');
        expect(await variableOf(page.locator('html'), '--mantine-primary-color-filled')).toBe(COLOURS.Teal.Light.fill.toLowerCase());
    });

    test('the line under the title row stands at the same height on every screen', async ({ page }) => {
        const shots = pageShots(page);
        await signInAdmin(page);
        for (const address of TITLE_ROW_SCREENS) {
            await page.goto(address);
            const row = page.locator('[data-page-title-row]').first();
            await expect(row).toBeVisible({ timeout: 30_000 });
            await expect(async () => {
                const box = await row.boundingBox();
                expect(Math.abs((box?.y ?? 0) + (box?.height ?? 0) - 56), `${address}: the line at 56 px`).toBeLessThanOrEqual(1);
            }).toPass({ timeout: 10_000 });
            if (PICTURED_WITH_TITLE.includes(address)) await shots.take(`title-row${address}`, 'desktop', 'filled');
        }
    });

    test('sizes depend on mouse or finger, and the ring has the colour of the accent', async ({ page, browser }) => {
        pageShots(page);
        await signInAdmin(page);
        await open(page, '/admin/users');
        // A tablet: a finger, and wide enough for the table (a phone shows no table).
        const touchContext = await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: 1024, height: 768 }, colorScheme: 'light' });
        const touch = await touchContext.newPage();
        await signInAdmin(touch);

        const rowOf = (target: Page) => target.getByRole('row', { name: /qa\.admin@/ });
        /** The controls of the Users list and of its Add User dialog. */
        const sizesOf = async (target: Page) => {
            const addUser = target.getByRole('button', { name: 'Add User' });
            await expect(rowOf(target)).toBeVisible({ timeout: 30_000 });
            const list = {
                button: await heightOf(addUser),
                // The screen passes `size="xs"` for this one.
                buttonXs: await heightOf(target.getByRole('button', { name: /^Columns/ })),
                icon: await heightOf(rowOf(target).getByRole('button').last()),
                box: await heightOf(target.getByRole('checkbox', { name: 'Select all users on this page' })),
            };
            await addUser.click();
            const dialog = target.getByRole('dialog');
            const field = dialog.getByLabel('Email', { exact: false }).first();
            await expect(field).toBeVisible();
            const form = { field: await heightOf(field), fieldText: await field.evaluate((element) => getComputedStyle(element).fontSize) };
            await dialog.getByRole('button', { name: 'Cancel' }).click();
            await expect(dialog).toBeHidden();
            return { ...list, ...form };
        };

        for (const accent of ACCENTS) {
            for (const mode of MODES) {
                const where = `${accent}, ${mode}`;
                await setLook(page, { accent, mode });
                expect(await sizesOf(page), where).toEqual({ button: 32, buttonXs: 32, icon: 28, box: 20, field: 32, fieldText: '14px' });
                expect(await heightOf(rowOf(page)), where).toBeGreaterThanOrEqual(40);

                const button = page.getByRole('button', { name: /^Filters/ });
                await page.keyboard.press('Tab');
                await button.focus();
                await expect(button, where).toHaveCSS('outline-color', COLOURS[accent][mode].ring);
                await expect(button, where).toHaveCSS('outline-style', 'solid');
                await expect(button, where).toHaveCSS('outline-width', '2px');
                // A click on a button without focus: a ring the keyboard drew would stay, by the browser's own rule.
                await button.blur();
                await button.click();
                await expect(button).toBeFocused();
                await expect(button, where).toHaveCSS('outline-style', 'none');

                await open(touch, '/admin/users');
                expect(await sizesOf(touch), `${where}, finger`).toEqual({ button: 44, buttonXs: 44, icon: 44, box: 24, field: 44, fieldText: '16px' });
                expect(await heightOf(rowOf(touch)), `${where}, finger`).toBeGreaterThanOrEqual(52);
            }
        }
        // The actions stand at the left, before the name; their column is as wide as its buttons, so none is cut off.
        const more = rowOf(page).getByRole('button').last();
        await expect(more).toBeVisible({ timeout: 30_000 });
        const room = await more.evaluate((element) => {
            const cell = element.closest('td');
            return cell ? cell.getBoundingClientRect().right - element.getBoundingClientRect().right : -1;
        });
        expect(room).toBeGreaterThanOrEqual(8);
        await touchContext.close();
    });

    test('pictures of the main screens', async ({ page, browser }) => {
        const shots = pageShots(page);
        await signInAdmin(page);
        await open(page, '/admin/users');
        const screens = { users: '/admin/users', 'scheduled-jobs': '/admin/scheduled-jobs', editor: EDITOR, roles: '/admin/roles' };
        for (const accent of ACCENTS) {
            for (const mode of MODES) {
                await setLook(page, { accent, mode });
                // The colours differ in the accent only, so one list is enough for Indigo and Teal.
                for (const [name, address] of Object.entries(accent === 'Ink' ? screens : { users: screens.users })) {
                    await open(page, address);
                    await shots.take(`look-${name}`, 'desktop', `${accent}-${mode}`);
                    await shots.take(`look-${name}`, 'phone', `${accent}-${mode}`);
                }
            }
        }

        const guest = await browser.newContext({ locale: 'en-GB', colorScheme: 'light', viewport: SHOT_SIZES.desktop });
        const website = await guest.newPage();
        const websiteShots = pageShots(website);
        for (const [name, address] of [['login', '/login'], ['home', '/']] as const) {
            await open(website, address);
            await websiteShots.take(`look-${name}`, 'desktop', 'unchanged');
        }
        await guest.close();
    });
});
