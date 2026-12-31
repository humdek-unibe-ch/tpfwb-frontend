/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * The Users screen (`concepts/design/screens/users/screen.md`): its main jobs with their agreed number of steps, what
 * a reload and Back keep, one scrollbar, test participants, the view and the dialogs. The spec imports 60 people of
 * its own and removes them at the end.
 */
import fs from 'node:fs';
import path from 'node:path';
import type { Locator, Page } from '@playwright/test';
import { hideDevButton } from '../utils/devButton';
import { waitUntilSettled } from '../utils/formList';
import { BackendPersona } from '../utils/liveSync';
import { gotoLogin, submitLogin } from '../utils/loginAs';
import { createOwnAdmin, removeOwnAdmin, type IOwnAdmin } from '../utils/ownAdmin';
import { runId } from '../utils/runId';
import { verticalScrollbars } from '../utils/scrollbars';
import { expect, pageShots, SHOT_SIZES, test } from '../utils/shots';
import { adminCreds, isAdminConfigured } from '../utils/targets';

const RUN = runId('users');
const USERS = '/admin/users';
const LAPTOP = { width: 1366, height: 768 };
const GROUP = 'subject';
const PEOPLE = 60;
const TEST_PEOPLE = 2;

const number = (index: number) => String(index).padStart(2, '0');
const emailOf = (index: number) => `${RUN}_${number(index)}@tpfwb.test`;
const nameOf = (index: number) => `Person ${number(index)} ${RUN}`;

interface IListed {
    users: { id: number; email: string }[];
    pagination: { totalCount: number };
    hidden_test_users: number;
}

let person: IOwnAdmin;

const asAdmin = () => BackendPersona.login(adminCreds().email, adminCreds().password);
const listOf = (admin: BackendPersona, search: string) =>
    admin.ok<IListed>('GET', `/admin/users?pageSize=100&search=${encodeURIComponent(search)}`);

const csv = (rows: string[][]) => ['email,name,user_name,groups', ...rows.map((row) => row.join(','))].join('\n');
const csvFile = (rows: string[][]) => ({ name: 'people.csv', mimeType: 'text/csv', buffer: Buffer.from(csv(rows)) });

/** Counts what a person does, as `ux-rules.md` section 2 does: a click, a filled field, a key, a choice. */
class Steps {
    count = 0;

    async click(target: Locator): Promise<void> {
        this.count += 1;
        await target.click();
    }

    async fill(target: Locator, text: string): Promise<void> {
        this.count += 1;
        await target.fill(text);
    }

    async press(target: Locator, key: string): Promise<void> {
        this.count += 1;
        await target.press(key);
    }
}

const search = (page: Page) => page.getByRole('searchbox', { name: 'Search users' });
const filters = (page: Page) => page.getByRole('button', { name: /^Filters(,|$)/ });
/** The dialogs; the view of a person is a dialog too, but not a modal one. */
const modal = (page: Page) => page.locator('[role="dialog"][aria-modal="true"]');
const closeView = (page: Page) => page.getByRole('button', { name: 'Close view' });
const rows = (page: Page) => page.locator('tbody tr:not([aria-hidden])');
const rowEmails = (page: Page) => page.locator('tbody').getByText(/@tpfwb\.test$/).allTextContents();

async function signIn(page: Page): Promise<void> {
    const { loginKeyword } = adminCreds();
    await hideDevButton(page);
    await gotoLogin(page, loginKeyword);
    await waitUntilSettled(page);
    await submitLogin(page, person.email, person.password, loginKeyword);
}

async function openUsers(page: Page, address = USERS): Promise<void> {
    await page.goto(address);
    await expect(page.getByRole('heading', { name: 'Users', exact: true })).toBeVisible({ timeout: 60_000 });
    await waitUntilSettled(page);
}

async function find(page: Page, text: string): Promise<void> {
    await search(page).fill(text);
    await search(page).press('Enter');
}

/** Messages of an action before cover the top of the screen for a few seconds. */
const messagesGone = (page: Page) => expect(page.locator('.mantine-Notification-root')).toHaveCount(0, { timeout: 15_000 });

/** What the window shows, not the whole page: a fixed view and a sticky head stand where the person sees them. */
async function windowShot(page: Page, size: 'desktop' | 'laptop' | 'phone', state: string): Promise<void> {
    await page.setViewportSize(size === 'laptop' ? LAPTOP : SHOT_SIZES[size]);
    await waitUntilSettled(page, undefined, undefined, 0);
    // No tooltip of what was clicked last.
    await page.mouse.move(0, 0);
    await messagesGone(page);
    const folder = process.env.TPFWB_E2E_SHOTS;
    if (!folder) return;
    fs.mkdirSync(folder, { recursive: true });
    await page.screenshot({ path: path.join(folder, `users-${size}-${state}.png`) });
}

async function setMode(page: Page, mode: 'Light' | 'Dark'): Promise<void> {
    await page.getByRole('navigation', { name: 'Admin navigation' }).getByRole('button', { name: new RegExp(`^${person.name}`) }).click();
    const list = page.getByRole('dialog', { name: person.name });
    const saved = page.waitForResponse(
        (response) => response.request().method() === 'PUT' && new URL(response.url()).pathname === '/api/auth/user/display-settings',
    );
    await list.getByRole('radiogroup', { name: 'Mode' }).getByText(mode, { exact: true }).click();
    expect((await saved).status()).toBe(200);
    await page.keyboard.press('Escape');
    await expect(list).toBeHidden();
}

test.describe('admin: Users', () => {
    test.describe.configure({ mode: 'default', timeout: 240_000 });
    test.skip(!isAdminConfigured(), 'Set QA_ADMIN_EMAIL + QA_ADMIN_PASSWORD (and run a QA stack) to execute the Users E2E.');
    test.use({ locale: 'en-GB', colorScheme: 'light', viewport: SHOT_SIZES.desktop, actionTimeout: 20_000 });

    test.beforeAll(async () => {
        test.setTimeout(180_000);
        const admin = await asAdmin();
        person = await createOwnAdmin();
        const form = new FormData();
        const people = Array.from({ length: PEOPLE }, (_, index) => [emailOf(index + 1), nameOf(index + 1), '', '']);
        form.append('file', new Blob([csv(people)], { type: 'text/csv' }), 'people.csv');
        const result = await admin.ok<{ imported: number }>('POST', '/admin/users/import', form);
        expect(result.imported).toBe(PEOPLE);
        const { users } = await listOf(admin, RUN);
        for (const index of [PEOPLE - 1, PEOPLE]) {
            const id = users.find((user) => user.email === emailOf(index))?.id;
            await admin.ok('PUT', `/admin/users/${id}`, { is_test: true });
        }
    });

    test.afterAll(async () => {
        test.setTimeout(180_000);
        const admin = await asAdmin();
        const { users } = await listOf(admin, RUN);
        if (users.length > 0) await admin.ok('POST', '/admin/users/bulk-delete', { user_ids: users.map((user) => user.id) });
        await removeOwnAdmin(person);
    });

    test('a reload, Back and "All users" bring back the same list, the menu a clean one', async ({ page }) => {
        pageShots(page);
        await signIn(page);
        await openUsers(page);
        await find(page, RUN);
        await expect(page.getByText(`${TEST_PEOPLE} test users also match`).first()).toBeVisible();

        await filters(page).click();
        await page.getByRole('combobox', { name: 'Status' }).click();
        await page.getByRole('option', { name: 'Imported' }).click();
        await page.getByRole('button', { name: 'Apply Filters' }).click();
        await filters(page).click();
        await page.getByRole('button', { name: 'Sort by User' }).click();
        await page.getByRole('button', { name: '2', exact: true }).first().click();

        const first = PEOPLE - TEST_PEOPLE - 20;
        const expected = Array.from({ length: 20 }, (_, index) => emailOf(first - index));
        const expectSameList = async () => {
            await expect(async () => expect(await rowEmails(page)).toEqual(expected)).toPass({ timeout: 30_000 });
            await expect(search(page)).toHaveValue(RUN);
            await expect(page.getByRole('button', { name: 'Filters, 1 applied' })).toBeVisible();
            const address = new URL(page.url());
            expect(Object.fromEntries(address.searchParams)).toEqual({ status: 'imported', dir: 'desc', page: '2', s: expect.stringMatching(/^\w{8}$/) });
            expect(page.url()).not.toContain(RUN);
        };
        await expectSameList();

        await page.reload();
        await expectSameList();

        const openTimeline = async () => {
            await page.getByRole('link', { name: `Timeline of ${nameOf(first)}` }).click();
            await page.waitForURL(/\/admin\/users\/\d+\/timeline/);
            await expect(page.getByRole('heading', { level: 1 })).toContainText('Timeline');
        };
        await openTimeline();
        await page.goBack();
        await expectSameList();

        await openTimeline();
        await page.getByRole('link', { name: 'All users' }).click();
        await expectSameList();

        await page.getByRole('navigation', { name: 'Admin navigation' }).getByRole('link', { name: 'Users', exact: true }).click();
        await expect(search(page)).toHaveValue('');
        await expect(page).toHaveURL(new RegExp(`${USERS}$`));
        await expect(filters(page)).toHaveAccessibleName('Filters');
        await expect(async () => expect(await rowEmails(page)).not.toEqual(expected)).toPass();
    });

    test('one scrollbar, and the head stays in view', async ({ page }) => {
        pageShots(page);
        await signIn(page);
        await openUsers(page, `${USERS}?size=50`);
        const oneScrollbar = async (where: string) => {
            // The filter card folds and opens over a moment.
            await expect(async () => expect(await verticalScrollbars(page), where).toBeLessThanOrEqual(1)).toPass({ timeout: 5_000 });
        };
        for (const size of [SHOT_SIZES.desktop, LAPTOP, SHOT_SIZES.phone]) {
            const where = `${size.width} x ${size.height}`;
            const isPhone = size === SHOT_SIZES.phone;
            await page.setViewportSize(size);
            await page.evaluate(() => window.scrollTo(0, 0));
            for (const card of ['closed', 'open']) {
                await expect(filters(page)).toHaveAttribute('aria-expanded', String(card === 'open'));
                await oneScrollbar(`${where}, filters ${card}`);
                if (isPhone) {
                    await page.getByRole('button', { name: /^More actions for / }).first().click();
                    await page.getByRole('menuitem', { name: 'View' }).click();
                } else {
                    await page.getByRole('button', { name: /^View / }).first().click();
                }
                await expect(closeView(page)).toBeVisible();
                await oneScrollbar(`${where}, filters ${card}, view open`);
                await page.keyboard.press('Escape');
                await expect(closeView(page)).toBeHidden();
                await filters(page).click();
            }

            await page.evaluate(() => window.scrollTo(0, 1200));
            await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(500);
            await expect(page.getByRole('heading', { name: 'Users', exact: true }), where).toBeInViewport();
            await expect(search(page), where).toBeInViewport();
            if (!isPhone) await expect(page.getByRole('button', { name: 'Sort by User' }), where).toBeInViewport();
            if (!isPhone) {
                // The first columns fit beside the open menu on a desktop; where the table is wider, its bar stays.
                const table = page.locator('table').last();
                const sideways = () => table.evaluate((element) => (element.parentElement?.scrollWidth ?? 0) - (element.parentElement?.clientWidth ?? 0));
                if (size === SHOT_SIZES.desktop) expect(await sideways(), `${where}: the table fits`).toBeLessThanOrEqual(0);
                const barAt = await search(page).boundingBox();
                await table.evaluate((element) => { if (element.parentElement) element.parentElement.scrollLeft = 200; });
                await page.waitForTimeout(100);
                expect((await search(page).boundingBox())?.x, `${where}: the bar stays`).toBe(barAt?.x);
            }
            const width = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
            expect(width[0], `${where}: the page does not scroll sideways`).toBeLessThanOrEqual(width[1]);
        }
    });

    test('test participants are hidden until asked for, and the number and the export follow', async ({ page }) => {
        const shots = pageShots(page);
        await signIn(page);
        await openUsers(page);
        const total = async () => Number(((await page.getByRole('button', { name: /^\d+ users, / }).textContent()) ?? '').trim());
        const exported = async () => {
            const download = page.waitForEvent('download');
            await page.getByRole('button', { name: 'Export' }).click();
            return fs.readFileSync(await (await download).path(), 'utf8');
        };
        await expect(page.getByText(/^\d+ test users hidden$/).first()).toBeVisible();
        const withoutThem = await total();

        await find(page, `${RUN}_${number(PEOPLE)}`);
        await expect(page.getByText('No users found')).toBeVisible();
        await expect(page.getByText('1 test user also matches').first()).toBeVisible();
        expect(await exported()).not.toContain(emailOf(PEOPLE));

        await page.locator('[data-page-title-row]').getByRole('button', { name: 'Show', exact: true }).click();
        const row = rows(page).filter({ hasText: emailOf(PEOPLE) });
        await expect(row).toBeVisible();
        await expect(row.getByText('Test', { exact: true })).toBeVisible();
        await expect(row.locator('td').nth(2).locator('svg')).toHaveCount(0);
        await expect(page.getByRole('button', { name: 'Filters, 1 applied' })).toBeVisible();
        await expect.poll(total).toBeGreaterThanOrEqual(withoutThem + TEST_PEOPLE);
        expect(await exported()).toContain(emailOf(PEOPLE));

        await find(page, `${RUN}_${number(PEOPLE).slice(0, 1)}`);
        await find(page, RUN);
        await page.getByRole('button', { name: 'Sort by User' }).click();
        await expect(rows(page).first()).toContainText(emailOf(PEOPLE));
        await messagesGone(page);
        await shots.take('users', 'desktop', 'test-users-shown');
    });

    test('the view: another eye, Filters, Esc and the focus', async ({ page }) => {
        const shots = pageShots(page);
        await signIn(page);
        await openUsers(page);
        await shots.take('users', 'desktop', 'list');
        await find(page, RUN);
        await expect(page.getByText(emailOf(1))).toBeVisible();

        const eye = (index: number) => page.getByRole('button', { name: `View ${nameOf(index)}` });
        const view = (index: number) => page.getByRole('dialog', { name: nameOf(index) });
        await eye(1).click();
        await expect(view(1).getByText(emailOf(1))).toBeVisible();
        await eye(3).click();
        await expect(view(3).getByText(emailOf(3))).toBeVisible();
        await expect(view(1)).toBeHidden();
        // The name stands in the bar: beside the cross and above the first fact (D463).
        const name = await view(3).getByRole('heading', { level: 2, name: nameOf(3) }).boundingBox();
        const cross = await closeView(page).boundingBox();
        const facts = await view(3).getByText(/Last login/).boundingBox();
        if (!name || !cross || !facts) throw new Error('The view has no name, cross or facts.');
        expect(name.y + name.height).toBeLessThanOrEqual(facts.y);
        expect(Math.abs(name.y + name.height / 2 - (cross.y + cross.height / 2))).toBeLessThanOrEqual(1);
        await windowShot(page, 'desktop', 'view');

        // Neither the icons nor the state of a person lie under the view, also on a laptop with the menu open.
        await windowShot(page, 'laptop', 'view');
        const left = (await view(3).boundingBox())?.x ?? 0;
        for (const cell of [0, 1, 2, 3]) {
            // What stands in the cell; its empty rim may reach under the view.
            const box = await rows(page).first().locator('td').nth(cell).locator('> *').first().boundingBox();
            expect((box?.x ?? 0) + (box?.width ?? 0), `column ${cell}`).toBeLessThanOrEqual(left + 1);
        }
        await page.setViewportSize(SHOT_SIZES.desktop);

        await page.keyboard.press('Escape');
        await expect(closeView(page)).toBeHidden();
        await expect(eye(3)).toBeFocused();

        await eye(3).click();
        await filters(page).click();
        await expect(closeView(page)).toBeHidden();
        await expect(page.getByRole('combobox', { name: 'Status' })).toBeVisible();
        await shots.take('users', 'desktop', 'filters-open');
        // The card is open behind the view: a click on Filters closes the view and leaves the card.
        await eye(3).click();
        await filters(page).click();
        await expect(closeView(page)).toBeHidden();
        await expect(page.getByRole('combobox', { name: 'Status' })).toBeVisible();
        await filters(page).click();

        await page.getByRole('button', { name: `More actions for ${nameOf(2)}` }).click();
        await expect(page.getByRole('menuitem').first()).toHaveText('History');
        await windowShot(page, 'desktop', 'row-menu');
        await page.keyboard.press('Escape');

        await setMode(page, 'Dark');
        await shots.take('users', 'desktop', 'list-dark');
        await eye(3).click();
        await windowShot(page, 'desktop', 'view-dark');
        await windowShot(page, 'phone', 'view-dark');
        await page.setViewportSize(SHOT_SIZES.desktop);
        await page.keyboard.press('Escape');
        await setMode(page, 'Light');
        await windowShot(page, 'laptop', 'list');

        // A long name is cut and never squeezes the state or the cross; the whole one stands in a tooltip.
        const longName = `${nameOf(5)} with a name that is much too long for the bar of the view`;
        const admin = await asAdmin();
        const id = (await listOf(admin, emailOf(5))).users.find((user) => user.email === emailOf(5))?.id;
        await admin.ok('PUT', `/admin/users/${id}`, { name: longName });
        await page.setViewportSize(SHOT_SIZES.desktop);
        await openUsers(page);
        await find(page, emailOf(5));
        await page.getByRole('button', { name: `View ${longName}` }).click();
        const heading = page.getByRole('dialog', { name: longName }).getByRole('heading', { level: 2 });
        for (const size of ['desktop', 'phone'] as const) {
            await windowShot(page, size, 'view-long-name');
            expect(await heading.evaluate((element) => element.scrollWidth > element.clientWidth), size).toBe(true);
            await expect(closeView(page)).toBeInViewport({ ratio: 1 });
            await expect(page.getByRole('dialog', { name: longName }).getByText('Imported')).toBeInViewport({ ratio: 1 });
        }
        await page.setViewportSize(SHOT_SIZES.desktop);
        await heading.hover();
        await expect(page.getByRole('tooltip')).toHaveText(longName);
    });

    test('dialogs: blocking asks, a failed row stays, Create and Edit do not scroll; empty and not loaded', async ({ page }) => {
        const shots = pageShots(page);
        await signIn(page);
        await openUsers(page);
        await find(page, emailOf(4));
        const row = rows(page).filter({ hasText: emailOf(4) });
        const menu = async (entry: string) => {
            await page.getByRole('button', { name: `More actions for ${nameOf(4)}` }).click();
            await page.getByRole('menuitem', { name: entry }).click();
        };

        await menu('Block user');
        await expect(modal(page).getByText(`Block ${nameOf(4)}?`)).toBeVisible();
        await windowShot(page, 'desktop', 'block-question');
        await modal(page).getByRole('button', { name: 'Cancel' }).click();
        await expect(modal(page)).toBeHidden();
        await expect(row.getByText('Imported')).toBeVisible();
        await menu('Block user');
        await modal(page).getByRole('button', { name: 'Block user' }).click();
        await expect(row.getByText('Blocked')).toBeVisible();
        await menu('Unblock user');
        await expect(row.getByText('Imported')).toBeVisible();
        await expect(modal(page)).toBeHidden();

        const doesNotScroll = async (what: string) => {
            await expect(modal(page).getByRole('button', { name: what })).toBeInViewport({ ratio: 1 });
            const scrolling = await modal(page).evaluate((dialog) =>
                [dialog, ...Array.from(dialog.querySelectorAll('*'))]
                    .filter((part) => /auto|scroll/.test(getComputedStyle(part).overflowY) && part.scrollHeight > part.clientHeight + 1)
                    .map((part) => `${part.className}: ${part.scrollHeight} in ${part.clientHeight}`),
            );
            expect(scrolling, what).toEqual([]);
        };
        await page.setViewportSize(LAPTOP);
        await page.getByRole('button', { name: 'Add User' }).click();
        await expect(modal(page).getByRole('combobox', { name: 'Language' })).not.toHaveValue('');
        await windowShot(page, 'laptop', 'create');
        await doesNotScroll('Create User');
        await windowShot(page, 'desktop', 'create');
        await modal(page).getByRole('button', { name: 'Cancel' }).click();
        await expect(modal(page)).toBeHidden();
        await page.setViewportSize(LAPTOP);
        await page.getByRole('button', { name: `Edit ${nameOf(4)}` }).click();
        await expect(modal(page).getByText(emailOf(4))).toBeVisible();
        await doesNotScroll('Update User');
        await windowShot(page, 'desktop', 'edit');
        await modal(page).getByRole('button', { name: 'Cancel' }).click();
        await expect(modal(page)).toBeHidden();

        await page.getByRole('button', { name: 'Import CSV' }).click();
        await page.locator('input[type="file"]').setInputFiles(csvFile([
            [`${RUN}_new@tpfwb.test`, 'Person New', '', ''],
            ['not-an-address', 'Person Wrong', '', ''],
        ]));
        await modal(page).getByRole('button', { name: 'Import' }).click();
        await expect(modal(page).getByText('Row 3: Invalid email address')).toBeVisible();
        await expect(modal(page).getByText('1 imported · 0 already there · 1 failed')).toBeVisible();
        await windowShot(page, 'desktop', 'import-failed-rows');
        await modal(page).getByRole('button', { name: 'Close', exact: true }).last().click();
        await expect(modal(page)).toBeHidden();

        await find(page, `${RUN}_nobody`);
        await expect(page.getByText('No users found')).toBeVisible();
        await messagesGone(page);
        await shots.take('users', 'desktop', 'empty');
        await shots.take('users', 'phone', 'empty');

        // A page of its own, not watched for console errors: the failed read is what it shows.
        const broken = await page.context().newPage();
        await hideDevButton(broken);
        await openUsers(broken);
        await broken.route('**/api/admin/users?*', (route) => route.fulfill({ status: 500, json: { status: 500, error: 'server_error', message: 'x', data: null } }));
        await find(broken, 'anybody');
        await expect(broken.getByText('The users could not be loaded.')).toBeVisible({ timeout: 60_000 });
        await expect(filters(broken)).toBeVisible();
        await windowShot(broken, 'desktop', 'not-loaded');
        await broken.unroute('**/api/admin/users?*');
        await broken.getByRole('button', { name: 'Try again' }).click();
        await expect(broken.getByText('No users found')).toBeVisible({ timeout: 30_000 });
        await broken.close();
    });

    test('the main jobs on a phone keep their agreed number of steps', async ({ page }) => {
        const shots = pageShots(page);
        await signIn(page);
        await page.setViewportSize(SHOT_SIZES.phone);
        await openUsers(page);
        await expect(page.getByRole('table')).toHaveCount(0);

        // J1: find a person, open the timeline.
        const find1 = new Steps();
        await find1.fill(search(page), emailOf(11));
        await find1.press(search(page), 'Enter');
        await find1.click(page.getByRole('button', { name: `More actions for ${nameOf(11)}` }));
        await find1.click(page.getByRole('menuitem', { name: 'Timeline' }));
        await page.waitForURL(/\/timeline/);
        expect(find1.count, 'J1 steps on a phone').toBeLessThanOrEqual(4);
        await page.getByRole('link', { name: 'All users' }).click();

        // J2: one person into another group.
        const move = new Steps();
        await move.click(page.getByRole('button', { name: `Edit ${nameOf(11)}` }));
        await move.click(modal(page).getByRole('combobox', { name: 'User Groups' }));
        await move.click(page.getByRole('option', { name: GROUP, exact: true }));
        await move.click(modal(page).getByRole('button', { name: 'Update User' }));
        await expect(modal(page)).toBeHidden();
        await expect(page.getByRole('listitem').filter({ hasText: emailOf(11) }).getByText(GROUP)).toBeVisible();
        expect(move.count, 'J2 steps on a phone').toBeLessThanOrEqual(4);

        // J3: three people into a group.
        await find(page, `${RUN}_1`);
        await expect(page.getByText(emailOf(12))).toBeVisible();
        await windowShot(page, 'phone', 'list');
        const dots = page.getByRole('button', { name: 'More title actions' });
        await dots.click();
        await windowShot(page, 'phone', 'title-dots');
        await page.keyboard.press('Escape');
        const three = new Steps();
        await three.click(dots);
        await three.click(page.getByRole('menuitem', { name: 'Select' }));
        for (const index of [12, 13]) await three.click(page.getByRole('checkbox', { name: `Select ${emailOf(index)}` }));
        await expect(page.getByText('2 selected')).toBeVisible();
        await windowShot(page, 'phone', 'two-ticked');
        await three.click(page.getByRole('checkbox', { name: `Select ${emailOf(14)}` }));
        await three.click(page.getByRole('button', { name: 'Add to group' }));
        await three.click(page.getByRole('option', { name: GROUP, exact: true }));
        await three.click(modal(page).getByRole('button', { name: 'Add to group' }));
        await expect(modal(page)).toBeHidden();
        await expect(page.getByRole('listitem').filter({ hasText: emailOf(14) }).getByText(GROUP)).toBeVisible();
        expect(three.count, 'J3 steps on a phone').toBeLessThanOrEqual(8);

        await filters(page).click();
        await page.getByRole('combobox', { name: 'Status' }).click();
        await page.getByRole('option', { name: 'Imported' }).click();
        await page.getByRole('button', { name: 'Apply Filters' }).click();
        await filters(page).click();
        await expect(page.getByRole('button', { name: 'Filters, 1 applied' })).toBeVisible();
        await shots.take('users', 'phone', 'one-filter');

        const opener = page.getByRole('button', { name: `More actions for ${nameOf(12)}` });
        await opener.click();
        await page.getByRole('menuitem', { name: 'View' }).click();
        await expect(page.getByRole('dialog', { name: nameOf(12) }).getByText(GROUP)).toBeVisible();
        await windowShot(page, 'phone', 'view');
        await closeView(page).click();
        await expect(opener).toBeFocused();
    });

    test('the main jobs on a computer keep their agreed number of steps', async ({ page }) => {
        const shots = pageShots(page);
        await signIn(page);
        await openUsers(page);

        // J1: find a person, open the timeline.
        const find1 = new Steps();
        await find1.fill(search(page), emailOf(21));
        await find1.press(search(page), 'Enter');
        await find1.click(page.getByRole('link', { name: `Timeline of ${nameOf(21)}` }));
        await page.waitForURL(/\/timeline/);
        expect(find1.count, 'J1 steps').toBeLessThanOrEqual(3);
        await page.getByRole('link', { name: 'All users' }).click();

        // J2: one person into another group.
        const move = new Steps();
        await move.click(page.getByRole('button', { name: `Edit ${nameOf(21)}` }));
        await move.click(modal(page).getByRole('combobox', { name: 'User Groups' }));
        await move.click(page.getByRole('option', { name: GROUP, exact: true }));
        await move.click(modal(page).getByRole('button', { name: 'Update User' }));
        await expect(modal(page)).toBeHidden();
        await expect(rows(page).filter({ hasText: emailOf(21) }).getByText(GROUP)).toBeVisible();
        expect(move.count, 'J2 steps').toBeLessThanOrEqual(4);

        // J3: three people into a group; nothing moves when somebody is ticked.
        await find(page, `${RUN}_2`);
        await expect(page.getByText(emailOf(22))).toBeVisible();
        const three = new Steps();
        const before = await rows(page).first().boundingBox();
        await three.click(page.getByRole('checkbox', { name: `Select ${emailOf(22)}` }));
        await expect(page.getByText('1 user selected')).toBeVisible();
        const after = await rows(page).first().boundingBox();
        expect(Math.abs((after?.y ?? 0) - (before?.y ?? 0))).toBeLessThanOrEqual(1);
        for (const index of [23, 24]) await three.click(page.getByRole('checkbox', { name: `Select ${emailOf(index)}` }));
        await expect(page.getByText('3 users selected')).toBeVisible();
        await windowShot(page, 'desktop', 'three-ticked');
        await three.click(page.getByRole('button', { name: 'Add to group' }));
        await three.click(page.getByRole('option', { name: GROUP, exact: true }));
        await three.click(modal(page).getByRole('button', { name: 'Add to group' }));
        await expect(modal(page)).toBeHidden();
        await expect(rows(page).filter({ hasText: emailOf(24) }).getByText(GROUP)).toBeVisible();
        expect(three.count, 'J3 steps').toBeLessThanOrEqual(6);

        // J4: add a person with a group.
        const add = new Steps();
        await add.click(page.getByRole('button', { name: 'Add User' }));
        await add.fill(modal(page).getByLabel('Email', { exact: false }).first(), `${RUN}_added@tpfwb.test`);
        await add.fill(modal(page).getByLabel('Full Name'), 'Person Added');
        await add.fill(modal(page).getByLabel('Username'), `${RUN}_added`);
        await add.fill(modal(page).getByLabel('Validation Code'), RUN.replace(/[^a-z0-9]/g, '').slice(-14));
        await add.click(modal(page).getByRole('combobox', { name: 'User Groups' }));
        await add.click(page.getByRole('option', { name: GROUP, exact: true }));
        await add.click(modal(page).getByRole('button', { name: 'Create User' }));
        await expect(modal(page)).toBeHidden();
        expect(add.count, 'J4 steps').toBeLessThanOrEqual(8);

        // J6: export the people of a group.
        await openUsers(page);
        const exporting = new Steps();
        await exporting.click(filters(page));
        await exporting.click(page.getByRole('combobox', { name: 'Group' }));
        await exporting.click(page.getByRole('option', { name: GROUP, exact: true }));
        await exporting.click(page.getByRole('button', { name: 'Apply Filters' }));
        const download = page.waitForEvent('download');
        await exporting.click(page.getByRole('button', { name: 'Export' }));
        const file = fs.readFileSync(await (await download).path(), 'utf8');
        expect(file).toContain(`${RUN}_added@tpfwb.test`);
        expect(file).not.toContain(emailOf(31));
        expect(exporting.count, 'J6 steps').toBeLessThanOrEqual(5);
        await page.getByRole('button', { name: 'Reset' }).click();
        await filters(page).click();
        await expect(page.getByRole('combobox', { name: 'Status' })).toBeHidden();

        // J5: import people and invite them.
        const invite = new Steps();
        await invite.click(page.getByRole('button', { name: 'Import CSV' }));
        const chooser = page.waitForEvent('filechooser');
        await invite.click(modal(page).getByRole('button', { name: /^CSV file/ }));
        invite.count += 1; // the choice of the file, in a window of the computer
        await (await chooser).setFiles(csvFile([[`${RUN}_invited@tpfwb.test`, 'Person Invited', '', '']]));
        await invite.click(modal(page).getByRole('button', { name: 'Import' }));
        await expect(modal(page)).toBeHidden();
        await invite.click(filters(page));
        await invite.click(page.getByRole('combobox', { name: 'Status' }));
        await invite.click(page.getByRole('option', { name: 'Imported' }));
        await invite.click(page.getByRole('button', { name: 'Apply Filters' }));
        await expect(page.getByRole('button', { name: 'Filters, 1 applied' })).toBeVisible();
        await invite.click(page.getByRole('checkbox', { name: 'Select all users on this page' }));
        await invite.click(page.getByRole('button', { name: 'Send activation' }));
        await expect(page.getByText(/user\(s\) sent an activation mail/)).toBeVisible({ timeout: 120_000 });
        expect(invite.count, 'J5 steps').toBeLessThanOrEqual(10);
        expect(shots.problems()).toEqual([]);
    });
});
