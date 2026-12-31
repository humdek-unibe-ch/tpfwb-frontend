/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * The clickable Dashboard demo at `/admin/dev-look/dashboard`: laptop sizes, the phone, choices that change only
 * Visits, rights and days, and the three themes. Its numbers are made up. The demo and this spec go when the real
 * screen is there (D403).
 */
import fs from 'node:fs';
import path from 'node:path';
import type { Locator, Page } from '@playwright/test';
import { expectNoPageOverflow, waitUntilSettled } from '../utils/formList';
import { gotoLogin, submitLogin } from '../utils/loginAs';
import { createOwnAdmin, removeOwnAdmin, type IOwnAdmin } from '../utils/ownAdmin';
import { verticalScrollbars } from '../utils/scrollbars';
import { expect, pageShots, SHOT_SIZES, test, type IPageShots, type TShotSize } from '../utils/shots';
import { adminCreds, isAdminConfigured } from '../utils/targets';

const DEMO = '/admin/dev-look/dashboard';
const LAPTOP = { width: 1366, height: 768 };
const DAYS = ['7 days', '30 days', '90 days', '12 months', 'All time'];
const NO_NUMBERS = 'Your role does not include the usage numbers.';
const FAILED = 'This could not be loaded: the server did not answer. Reload the page to try again.';
const LONG_PAGE = 'diary-weekly-questionnaire-about-sleep-mood-and-daily-habits';

/** The light colour of each theme and the colour of a head, in light mode (D468). */
const LOOKS = [
    { accent: 'Ink', open: 'rgb(225, 227, 231)', head: 'rgb(246, 247, 249)' },
    { accent: 'Teal', open: 'rgb(217, 240, 244)', head: 'color-mix(in srgb, #D9F0F4 50%, transparent)' },
    { accent: 'Indigo', open: 'rgb(224, 231, 255)', head: 'color-mix(in srgb, #E0E7FF 50%, transparent)' },
] as const;

let person: IOwnAdmin;

const menu = (page: Page) => page.getByRole('navigation', { name: 'Admin navigation' });
const card = (page: Page, name: string) => page.getByRole('region', { name, exact: true });
const today = (page: Page) => page.locator('[data-dashboard="today"]');
const visits = (page: Page) => page.locator('[data-dashboard="visits"]');
const chart = (page: Page) => page.locator('[data-dashboard="chart"]');
const greeting = (page: Page) => page.getByText(/^Welcome back/).filter({ visible: true });
const choice = (page: Page, group: string, name: string) =>
    page.getByRole('radiogroup', { name: group, exact: true }).locator('label').filter({ hasText: new RegExp(`^${name}$`) });

async function signIn(page: Page): Promise<void> {
    const { loginKeyword } = adminCreds();
    await gotoLogin(page, loginKeyword);
    await waitUntilSettled(page);
    await submitLogin(page, person.email, person.password, loginKeyword);
}

async function openDemo(page: Page): Promise<void> {
    await page.goto(DEMO);
    await expect(page.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeVisible({ timeout: 60_000 });
    await waitUntilSettled(page);
    await expect(chart(page).locator('.recharts-line')).toHaveCount(2);
}

async function boxOf(target: Locator) {
    const box = await target.boundingBox();
    if (!box) throw new Error(`${target} is not drawn`);
    return box;
}

async function setDemo(page: Page, group: string, name: string): Promise<void> {
    const radio = card(page, 'Demo').getByRole('radiogroup', { name: group, exact: true }).getByRole('radio', { name, exact: true });
    await radio.check();
    await expect(radio).toBeChecked();
}

async function toTop(page: Page): Promise<void> {
    await page.evaluate(() => {
        if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
        window.scrollTo(0, 0);
    });
    await page.mouse.move(0, 0);
}

async function shoot(page: Page, shots: IPageShots, size: TShotSize, state: string): Promise<void> {
    await toTop(page);
    await shots.take('dashboard', size, state);
}

/** `shots.take` knows two sizes only. */
async function shootLaptop(page: Page, state: string): Promise<void> {
    await page.setViewportSize(LAPTOP);
    await toTop(page);
    await waitUntilSettled(page, undefined, undefined, 0);
    const folder = process.env.TPFWB_E2E_SHOTS;
    if (!folder) return;
    fs.mkdirSync(folder, { recursive: true });
    await page.screenshot({ path: path.join(folder, `dashboard-laptop-${state}.png`), fullPage: true });
}

/** Chooses colour and mode in the list at the name (desktop width), and waits until the account has them. */
async function setLook(page: Page, look: { accent?: 'Ink' | 'Indigo' | 'Teal'; mode?: 'Light' | 'Dark' }): Promise<void> {
    await menu(page).getByRole('button', { name: new RegExp(`^${person.name}`) }).click();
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

async function expectCardsAligned(page: Page): Promise<void> {
    const boxes = await today(page).locator('section').evaluateAll((cards) =>
        cards.map((one) => {
            const { top, height, width } = one.getBoundingClientRect();
            return { top, height, width };
        }),
    );
    expect(boxes).toHaveLength(3);
    expect(new Set(boxes.map((box) => box.top)).size, 'one top').toBe(1);
    expect(new Set(boxes.map((box) => box.height)).size, 'one height').toBe(1);
    const middles = await today(page).getByRole('link').evaluateAll((links) =>
        links.map((link) => {
            const { top, height } = link.getBoundingClientRect();
            return top + height / 2;
        }),
    );
    expect(middles).toHaveLength(2);
    expect(middles[1], 'links on one middle line').toBe(middles[0]);
}

async function expectChartInWindow(page: Page): Promise<void> {
    const box = await boxOf(chart(page));
    expect(box.height).toBe(220);
    expect(box.y + box.height, 'lower edge of the chart').toBeLessThanOrEqual(page.viewportSize()?.height ?? 0);
}

async function expectOneScrollbar(page: Page, where: string): Promise<void> {
    expect(await verticalScrollbars(page), where).toBeLessThanOrEqual(1);
    await expectNoPageOverflow(page, where);
}

/** A colour as the browser computes it. */
const computed = (page: Page, colour: string) =>
    page.evaluate((value) => {
        const probe = document.createElement('div');
        probe.style.backgroundColor = value;
        document.body.append(probe);
        const result = getComputedStyle(probe).backgroundColor;
        probe.remove();
        return result;
    }, colour);

test.describe('admin: Dashboard demo', () => {
    test.describe.configure({ mode: 'default', timeout: 300_000 });
    test.skip(!isAdminConfigured(), 'Set QA_ADMIN_EMAIL + QA_ADMIN_PASSWORD (and run a QA stack) to execute the Dashboard demo E2E.');
    test.use({ locale: 'en-GB', colorScheme: 'light', viewport: SHOT_SIZES.desktop, actionTimeout: 20_000 });

    test.beforeAll(async () => {
        person = await createOwnAdmin();
    });

    test.afterAll(async () => {
        await removeOwnAdmin(person);
    });

    test('laptop sizes keep the chart in the window and the cards on one line', async ({ page }) => {
        const shots = pageShots(page);
        await signIn(page);
        await openDemo(page);
        await expect(menu(page)).toHaveAttribute('aria-busy', 'false', { timeout: 60_000 });
        await expect(page.getByRole('button', { name: 'Collapse menu' })).toBeVisible();
        await expect(greeting(page)).toHaveText('Welcome back, Mara Keller · Wednesday, 30 December');

        for (const size of [SHOT_SIZES.desktop, LAPTOP]) {
            await page.setViewportSize(size);
            await waitUntilSettled(page, undefined, undefined, 0);
            await expectChartInWindow(page);
            await expectCardsAligned(page);
            await expectOneScrollbar(page, `${size.width}`);
        }
        await shootLaptop(page, 'normal');
        await shoot(page, shots, 'desktop', 'normal');
        await page.setViewportSize(SHOT_SIZES.desktop);

        await setDemo(page, 'Names', 'Long');
        await expect(card(page, 'Messages and tasks').getByRole('listitem')).toHaveCount(8);
        await expect(visits(page).getByText('9,840,000')).toBeVisible();
        await shoot(page, shots, 'desktop', 'long-names');
        await expectCardsAligned(page);
        await shootLaptop(page, 'long-names');
        await expectCardsAligned(page);
        const pages = visits(page).getByRole('table', { name: 'Top pages' });
        const hidden = await pages.evaluate((table) => {
            const frame = table.closest('[tabindex="0"]');
            return frame ? frame.scrollWidth - frame.clientWidth : Number.NaN;
        });
        expect(hidden, 'a long name hides no number').toBe(0);
        await expectOneScrollbar(page, 'long names');
    });

    test('the phone shows all five choices of days and does not scroll sideways', async ({ page, browser }) => {
        const shots = pageShots(page);
        await signIn(page);
        const context = await browser.newContext({
            locale: 'en-GB',
            colorScheme: 'light',
            viewport: SHOT_SIZES.phone,
            hasTouch: true,
            isMobile: true,
            storageState: await page.context().storageState(),
        });
        const phone = await context.newPage();
        const phoneShots = pageShots(phone);
        await openDemo(phone);
        expect(await phone.evaluate(() => window.matchMedia('(pointer: coarse)').matches)).toBe(true);

        const group = await boxOf(phone.getByRole('radiogroup', { name: 'Days', exact: true }));
        for (const name of DAYS) {
            const label = choice(phone, 'Days', name);
            await expect(label).toBeVisible();
            const box = await boxOf(label);
            expect(box.x, name).toBeGreaterThanOrEqual(Math.max(0, group.x));
            expect(box.x + box.width, name).toBeLessThanOrEqual(Math.min(375, group.x + group.width));
            expect(box.height, name).toBeGreaterThanOrEqual(44);
            expect(await label.evaluate((element) => element.scrollWidth - element.clientWidth), `${name} is whole`).toBeLessThanOrEqual(0);
        }
        await expectOneScrollbar(phone, 'phone');
        await shoot(phone, phoneShots, 'phone', 'normal');

        await setDemo(phone, 'Rights', 'Jobs only');
        await expect(greeting(phone)).toHaveText('Welcome back, Jonas Widmer · Wednesday, 30 December');
        await shoot(phone, phoneShots, 'phone', 'jobs-only');
        await setDemo(phone, 'Rights', 'Everything');
        await setDemo(phone, 'Names', 'Long');
        await expect(visits(phone).getByRole('link', { name: LONG_PAGE })).toBeVisible();
        await expectOneScrollbar(phone, 'phone, long names');
        await shoot(phone, phoneShots, 'phone', 'long-names');
        await context.close();

        // The list at the name is reached at desktop width.
        await openDemo(page);
        await setLook(page, { mode: 'Dark' });
        await shoot(page, shots, 'phone', 'dark');
        await setLook(page, { mode: 'Light' });
    });

    test('another platform or range changes only Visits', async ({ page }) => {
        pageShots(page);
        await signIn(page);
        await openDemo(page);
        const still = async () => ({
            text: await today(page).innerText(),
            box: await boxOf(today(page)),
            chartTop: (await boxOf(chart(page))).y,
        });
        const before = await still();
        await expect(visits(page).getByText('9,840')).toBeVisible();
        await expect(page.getByText('1 Dec to 30 Dec')).toBeVisible();

        await choice(page, 'Platform', 'Web').click();
        await expect(page).toHaveURL(/platform=web/);
        await expect(visits(page).getByText('9,840')).toHaveCount(0);
        await expect(chart(page).locator('.recharts-line')).toHaveCount(1);
        expect(await still()).toEqual(before);

        await choice(page, 'Platform', 'All').click();
        await expect(visits(page).getByText('9,840')).toBeVisible();
        for (const [name, range] of [['7 days', '24 Dec to 30 Dec'], ['90 days', '2 Oct to 30 Dec'], ['12 months', '1 Jan to 30 Dec'], ['All time', '1 Jan 2000 to 30 Dec']]) {
            await choice(page, 'Days', name).click();
            await expect(page.getByText(range)).toBeVisible();
            await expect(visits(page).getByText('9,840')).toHaveCount(0);
            expect(await still(), name).toEqual(before);
        }

        await choice(page, 'Chart shows', 'Visitors').click();
        await expect(page).toHaveURL(/chart=visitors/);
        await page.reload();
        await expect(page.getByRole('radio', { name: 'All time' })).toBeChecked();
        await expect(page.getByRole('radio', { name: 'Visitors' })).toBeChecked();

        // The arrow keys read the points.
        const surface = chart(page).getByRole('application', { name: 'Visitors, Web and Mobile, all time' });
        await surface.focus();
        await page.keyboard.press('ArrowRight');
        await expect(chart(page).getByRole('status')).toHaveText(/2025, Web: \d[\d,]*, Mobile: \d/);
    });

    test('rights and days show the matching cards', async ({ page }) => {
        const shots = pageShots(page);
        await signIn(page);
        await openDemo(page);

        await setDemo(page, 'Day', 'Nothing to do');
        await expect(page.getByText('Nothing needs your attention.')).toBeVisible();
        await expect(page.getByText('Nobody has sent an entry or signed in today.')).toBeVisible();
        await shoot(page, shots, 'desktop', 'nothing-to-do');
        await setDemo(page, 'Day', 'New instance');
        await expect(page.getByText('No data tables yet')).toBeVisible();
        await expect(page.getByText('No visits in these days.')).toBeVisible();
        await shoot(page, shots, 'desktop', 'new-instance');
        await setDemo(page, 'Day', 'Loading');
        await expect(card(page, 'Needs attention')).toBeVisible();
        await expect(today(page)).not.toContainText(/\d/);
        await shoot(page, shots, 'desktop', 'loading');
        await setDemo(page, 'Day', 'Not loaded');
        await expect(page.getByText(FAILED)).toHaveCount(4);
        await shoot(page, shots, 'desktop', 'not-loaded');
        await setDemo(page, 'Day', 'Normal');

        await setDemo(page, 'Rights', 'Jobs only');
        await expect(today(page).getByRole('region')).toHaveCount(2);
        await expect(card(page, 'Messages and tasks')).toContainText('40 are due today, 31 ran today');
        await expect(page.getByText(NO_NUMBERS)).toBeVisible();
        await shoot(page, shots, 'desktop', 'jobs-only');
        await setDemo(page, 'Rights', 'Numbers only');
        await expect(card(page, 'Needs attention')).toHaveCount(0);
        await expect(card(page, 'Messages and tasks').getByRole('link')).toHaveCount(0);
        await expect(card(page, 'People')).toBeVisible();
        await shoot(page, shots, 'desktop', 'numbers-only');
        await setDemo(page, 'Rights', 'Neither');
        await expect(today(page)).toHaveCount(0);
        await expect(card(page, 'Visits')).toHaveCount(0);
        await expect(page.getByText(NO_NUMBERS)).toBeVisible();
        await shoot(page, shots, 'desktop', 'neither');
        await setDemo(page, 'Rights', 'Everything');

        await setDemo(page, 'Test participants', 'None');
        await expect(today(page)).not.toContainText(/test participants/i);
        await shoot(page, shots, 'desktop', 'without-test-participants');
        await setDemo(page, 'Test participants', 'Some');

        await setLook(page, { mode: 'Dark' });
        await shoot(page, shots, 'desktop', 'dark');
        await setLook(page, { mode: 'Light' });
    });

    test('Teal and Indigo colour heads and open choices, Ink keeps them grey', async ({ page }) => {
        const shots = pageShots(page);
        await signIn(page);
        await openDemo(page);
        const head = card(page, 'Needs attention').locator('> div').first();
        const open = page.getByRole('radiogroup', { name: 'Days', exact: true }).locator('.mantine-SegmentedControl-indicator');
        for (const look of LOOKS) {
            await setLook(page, { accent: look.accent, mode: 'Light' });
            await expect(head, look.accent).toHaveCSS('background-color', await computed(page, look.head));
            await expect(open, look.accent).toHaveCSS('background-color', look.open);
            await shoot(page, shots, 'desktop', look.accent.toLowerCase());
        }
    });
});
