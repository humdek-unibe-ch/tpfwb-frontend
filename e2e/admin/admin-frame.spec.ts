/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * The frame of the admin (`concepts/design/screens/frame/screen.md`): one menu in three layouts and on the phone.
 * Each layout does the main jobs J1 to J8 with no more steps than agreed, keeps Collapse in one place, and is
 * pictured. The layout is chosen in the list at the name. The look belongs to the account, so the spec has an
 * administrator of its own and never changes how the admin looks for somebody else on the same stack.
 */
import fs from 'node:fs';
import path from 'node:path';
import type { Locator, Page } from '@playwright/test';
import { personaPassword, readPersonaEmail } from '../utils/access';
import { waitUntilSettled } from '../utils/formList';
import { BackendPersona } from '../utils/liveSync';
import { gotoLogin, submitLogin } from '../utils/loginAs';
import { createOwnAdmin, removeOwnAdmin, type IOwnAdmin } from '../utils/ownAdmin';
import { runId } from '../utils/runId';
import { expect, pageShots, SHOT_SIZES, shotName, test, type IPageShots, type TShotSize } from '../utils/shots';
import { adminCreds, isAdminConfigured } from '../utils/targets';
import { pageAddress } from '../utils/pageEditor';

const LAYOUTS = { rail: 'Icon bar', one: 'One menu', two: 'Two levels' } as const;
type TLayout = keyof typeof LAYOUTS;

const AREAS = ['Dashboard', 'CMS Apps', 'App configs', 'Pages', 'Menus', 'Users & Access', 'Content', 'Automation', 'System'];
const PUBLISHED = 'Showing published content, click to show draft';
const DRAFTS = 'Showing draft content, click to show published';

/** The pages of this run: a parent, its child with a long name, and one that is marked deleted. */
const tag = runId('frame').replaceAll('_', '-');
const PARENT = `${tag}-study`;
const CHILD = `${tag}-consent-of-the-parents-or-legal-guardians-of-minors`;
const DELETED = `${tag}-old`;
const madePages: number[] = [];
let person: IOwnAdmin;

const menuOf = (page: Page): Locator => page.getByRole('navigation', { name: 'Admin navigation' });
/** The entries: in the menu itself, or in the column of the layout `two`. */
const entry = (page: Page, name: string): Locator => page.getByRole('navigation').getByRole('link', { name, exact: true });
const fold = (page: Page): Locator => page.getByRole('button', { name: 'Collapse menu' });
const unfold = (page: Page): Locator => page.getByRole('button', { name: 'Expand menu' });

async function signIn(page: Page, email: string, password: string): Promise<void> {
    const { loginKeyword } = adminCreds();
    await gotoLogin(page, loginKeyword);
    await waitUntilSettled(page);
    await submitLogin(page, email, password, loginKeyword);
}

const signInAdmin = (page: Page): Promise<void> => signIn(page, person.email, person.password);

async function open(page: Page, address: string): Promise<void> {
    await page.goto(address);
    await expect(menuOf(page)).toHaveAttribute('aria-busy', 'false', { timeout: 60_000 });
    await waitUntilSettled(page);
}

/** Runs what changes the look, and waits until the account has it. */
async function saved(page: Page, change: () => Promise<void>): Promise<void> {
    const answer = page.waitForResponse(
        (response) => response.request().method() === 'PUT' && new URL(response.url()).pathname === '/api/auth/user/display-settings',
    );
    await change();
    expect((await answer).status()).toBe(200);
}

async function choose(page: Page, choices: { Menu?: string; Mode?: 'Auto' | 'Light' | 'Dark' }): Promise<void> {
    await page.getByRole('button', { name: new RegExp(`^${person.name}`) }).click();
    const list = page.getByRole('dialog', { name: person.name });
    await expect(list).toBeVisible();
    for (const [group, value] of Object.entries(choices)) {
        const group_ = list.getByRole('radiogroup', { name: group });
        if (await group_.getByRole('radio', { name: value }).isChecked()) continue;
        await saved(page, () => group_.getByText(value, { exact: true }).click());
        // Another layout draws the button at another place: the list stays open and moves with it.
        await expect(list).toBeVisible();
    }
    await page.keyboard.press('Escape');
    await expect(list).toBeHidden();
}

async function setCollapsed(page: Page, isCollapsed: boolean): Promise<void> {
    if (await (isCollapsed ? unfold(page) : fold(page)).isVisible()) return;
    await saved(page, () => page.keyboard.press('Control+b'));
    await expect(isCollapsed ? unfold(page) : fold(page)).toBeVisible();
}

/** `shots.take` resizes the window and closes an open list, so a picture with one is taken as it stands. */
async function takeAsItStands(page: Page, layout: string, size: TShotSize | 'narrow', state: string): Promise<void> {
    const folder = process.env.TPFWB_E2E_SHOTS;
    if (!folder) return;
    fs.mkdirSync(folder, { recursive: true });
    // An opened list fades in.
    await page.waitForTimeout(300);
    await page.screenshot({
        path: path.join(folder, `frame-${layout}-${size}-${shotName(state)}.png`),
        style: 'nextjs-portal { display: none !important; }',
    });
}

const topLeft = async (target: Locator): Promise<{ x: number; y: number }> => {
    const box = await target.boundingBox();
    return { x: Math.round(box?.x ?? -1), y: Math.round(box?.y ?? -1) };
};

/** Where the areas stand (not in `one`, whose areas fold and so move by design). */
const areaPlaces = (page: Page) =>
    menuOf(page).locator('[data-area]').evaluateAll((areas) => areas.map((area) => `${area.textContent} ${Math.round(area.getBoundingClientRect().top)}`));

/** Opens the entries of an area; in `one` they are open already or fold open in place. */
async function showArea(page: Page, layout: TLayout, name: string): Promise<void> {
    if (layout !== 'one') {
        await menuOf(page).locator('[data-area]').filter({ hasText: new RegExp(`^${name}$`) }).click();
        return;
    }
    const area = menuOf(page).getByRole('button', { name, exact: true });
    if ((await area.getAttribute('aria-expanded')) === 'false') await area.click();
}

async function deletePage(admin: BackendPersona, id: number): Promise<void> {
    await admin.draftWriteOk(id, 'DELETE', `/admin/pages/${id}`);
    await admin.releaseLock(id);
}

async function picture(page: Page, shots: IPageShots, layout: TLayout, mode: 'light' | 'dark'): Promise<void> {
    for (const [name, address] of [['editor', `/admin/pages/${CHILD}`], ['users', '/admin/users']] as const) {
        await open(page, address);
        // However long the pages above it are, the open entry is in sight.
        await expect(entry(page, name === 'users' ? 'Users' : CHILD)).toBeInViewport();
        for (const isCollapsed of [false, true]) {
            await setCollapsed(page, isCollapsed);
            await shots.take(`frame-${layout}`, 'desktop', `${name}-${isCollapsed ? 'collapsed' : 'open'}-${mode}`);
        }
        await setCollapsed(page, false);
    }
}

test.describe('admin: the frame', () => {
    test.describe.configure({ mode: 'default', timeout: 420_000 });
    test.skip(!isAdminConfigured(), 'Set QA_ADMIN_EMAIL + QA_ADMIN_PASSWORD (and run a QA stack) to execute the admin frame E2E.');
    test.use({ locale: 'en-GB', colorScheme: 'light', viewport: SHOT_SIZES.desktop });

    test.beforeAll(async () => {
        test.setTimeout(180_000);
        const admin = await BackendPersona.login(adminCreds().email, adminCreds().password);
        // What a run that was cut off left behind.
        const pages = await admin.ok<Array<{ id_pages: number; keyword: string }>>('GET', '/admin/pages');
        for (const page of pages.reverse()) {
            if (page.keyword.startsWith('qa-frame-')) await admin.draftWrite(page.id_pages, 'DELETE', `/admin/pages/${page.id_pages}`);
        }
        const make = async (keyword: string, parent?: number): Promise<number> => {
            const { id } = await admin.ok<{ id: number }>('POST', '/admin/pages', {
                keyword, pageAccessTypeCode: 'web', url: `/${keyword}`, openAccess: false, ...(parent ? { parent } : {}),
            });
            madePages.push(id);
            return id;
        };
        await make(CHILD, await make(PARENT));
        await deletePage(admin, await make(DELETED));
        person = await createOwnAdmin();
    });

    test.afterAll(async () => {
        test.setTimeout(180_000);
        const admin = await BackendPersona.login(adminCreds().email, adminCreds().password);
        // The editor's lock is the person's, so they delete their pages; the child first.
        const owner = await BackendPersona.login(person.email, person.password);
        const live = await admin.ok<Array<{ id_pages: number }>>('GET', '/admin/pages');
        for (const id of [...madePages].reverse()) {
            if (live.some((page) => page.id_pages === id)) await deletePage(owner, id);
        }
        await removeOwnAdmin(person);
    });

    for (const layout of ['rail', 'one', 'two'] as const) {
        test(`layout "${LAYOUTS[layout]}": the main jobs, Collapse in one place, pictures`, async ({ page }) => {
            const shots = pageShots(page);
            await signInAdmin(page);
            await open(page, '/admin/users');
            await setCollapsed(page, false);
            await choose(page, { Menu: LAYOUTS[layout], Mode: 'Light' });

            // Every area is there, in order; the open screen is marked.
            const names = layout === 'one'
                ? menuOf(page).locator('li > div:first-child > :is(a, button)').filter({ hasText: new RegExp(`^(${AREAS.join('|')})$`) })
                : menuOf(page).locator('[data-area]');
            await expect(names).toHaveText(AREAS);
            await expect(entry(page, 'Users')).toHaveAttribute('aria-current', 'page');

            // Collapse stands at the same place on every screen, and the areas do not move when the menu folds (J6).
            const onUsers = await topLeft(fold(page));
            const placesOpen = await areaPlaces(page);
            await saved(page, () => fold(page).click());
            const foldedOnUsers = await topLeft(unfold(page));
            expect(await areaPlaces(page)).toEqual(layout === 'one' ? expect.anything() : placesOpen);
            if (layout !== 'one') expect(foldedOnUsers).toEqual(onUsers);
            await open(page, `/admin/pages/${CHILD}`);
            expect(await topLeft(unfold(page))).toEqual(foldedOnUsers);
            await saved(page, () => page.keyboard.press('Control+b'));
            expect(await topLeft(fold(page))).toEqual(onUsers);

            // J1: open a page I know: Ctrl+K and its name, Enter.
            await open(page, '/admin/users');
            await page.keyboard.press('Control+k');
            await expect(page.getByRole('textbox', { name: 'Search', exact: true })).toBeFocused();
            await page.keyboard.type(PARENT);
            await expect(page.getByRole('navigation', { name: 'Search results' }).getByRole('link', { name: new RegExp(PARENT) })).toBeVisible();
            await page.keyboard.press('Enter');
            await page.waitForURL(pageAddress(PARENT));

            // J2: open a page by looking: area Pages, its branch, click.
            await open(page, '/admin/users');
            await showArea(page, layout, 'Pages');
            await expect(page).toHaveURL(/\/admin\/users$/);
            const expand = page.getByRole('button', { name: `Expand ${PARENT}` });
            if (await expand.isVisible()) await expand.click();
            await entry(page, CHILD).click();
            await page.waitForURL(pageAddress(CHILD));
            await expect(page.getByRole('button', { name: `Collapse ${PARENT}` })).toHaveAttribute('aria-expanded', 'true');
            await expect(entry(page, CHILD)).toHaveAttribute('aria-current', 'page');

            // J4: create a page: one click while the pages are shown.
            await page.getByRole('button', { name: 'Create page' }).click();
            const dialog = page.getByRole('dialog').filter({ hasText: 'Create New Page' });
            await expect(dialog).toBeVisible();
            await dialog.getByRole('button', { name: 'Cancel' }).click();
            await expect(dialog).toBeHidden();

            // J3: open Users: the area opens its first screen, or its entry one click further in the one menu.
            await showArea(page, layout, 'Users & Access');
            if (layout === 'one') await entry(page, 'Users').click();
            await page.waitForURL('**/admin/users');

            // J5: drafts instead of published content, and back.
            await expect(page.getByRole('button', { name: PUBLISHED })).toHaveText('Published');
            await page.getByRole('button', { name: PUBLISHED }).click();
            await expect(page.getByRole('button', { name: DRAFTS })).toHaveText('Drafts');
            await takeAsItStands(page, layout, 'desktop', 'drafts-on');
            await page.getByRole('button', { name: DRAFTS }).click();

            await picture(page, shots, layout, 'light');

            // The deleted pages are closed at first.
            await open(page, `/admin/pages/${PARENT}`);
            const deleted = page.getByRole('button', { name: 'Deleted pages' });
            await expect(deleted).toHaveAttribute('aria-expanded', 'false');
            await deleted.click();
            await expect(entry(page, DELETED)).toBeVisible();
            await entry(page, DELETED).scrollIntoViewIfNeeded();
            await takeAsItStands(page, layout, 'desktop', 'deleted-pages-open');
            await deleted.click();

            // Collapsed, an area opens its list; it holds links.
            await setCollapsed(page, true);
            if (layout === 'one') await page.mouse.move(700, 850);
            await menuOf(page).getByRole('button', { name: 'Pages', exact: true }).click();
            await expect(page.getByRole('dialog', { name: 'Pages' }).getByRole('link', { name: CHILD })).toBeVisible();
            await takeAsItStands(page, layout, 'desktop', 'flyout-open');
            await page.keyboard.press('Escape');
            await expect(page.getByRole('dialog', { name: 'Pages' })).toHaveCount(0);
            await setCollapsed(page, false);

            // J8: dark: the name, Dark.
            await page.getByRole('button', { name: new RegExp(`^${person.name}`) }).click();
            const list = page.getByRole('dialog', { name: person.name });
            await saved(page, () => list.getByText('Dark', { exact: true }).click());
            await expect(page.locator('html')).toHaveAttribute('data-mantine-color-scheme', 'dark');
            await takeAsItStands(page, layout, 'desktop', 'name-list-open');
            await page.keyboard.press('Escape');
            await expect(list).toBeHidden();
            await picture(page, shots, layout, 'dark');
        });
    }

    test('a deleted page is found, opened and restored (J7)', async ({ page }) => {
        pageShots(page);
        await signInAdmin(page);
        await open(page, '/admin/users');
        await setCollapsed(page, false);
        await choose(page, { Menu: LAYOUTS.rail, Mode: 'Light' });

        await page.keyboard.press('Control+k');
        await page.keyboard.type(DELETED);
        const hit = page.getByRole('navigation', { name: 'Search results' }).getByRole('link', { name: new RegExp(DELETED) });
        await expect(hit).toContainText(/Deleted$/);
        await takeAsItStands(page, 'rail', 'desktop', 'search-deleted');
        await hit.click();
        await page.waitForURL(`**/admin/pages/${DELETED}`);
        await expect(page.getByRole('button', { name: 'Deleted pages' })).toHaveAttribute('aria-expanded', 'true');
        await expect(entry(page, DELETED)).toHaveAttribute('aria-current', 'page');

        await page.getByRole('button', { name: 'Restore page' }).click();
        await expect(page.locator('[data-page-title-row]').first()).toContainText(DELETED, { timeout: 60_000 });
        await expect(entry(page, DELETED)).toHaveCount(1);
    });

    test('icon bar: every area is in sight on a low window', async ({ page }) => {
        pageShots(page);
        await signInAdmin(page);
        await open(page, '/admin/users');
        await setCollapsed(page, false);
        await choose(page, { Menu: LAYOUTS.rail, Mode: 'Light' });
        await page.setViewportSize({ width: 1280, height: 720 });
        const last = menuOf(page).locator('[data-area]').last();
        await expect(last).toHaveText('System');
        await expect(last).toBeInViewport({ ratio: 1 });
        await takeAsItStands(page, 'rail', 'narrow', 'low-window');
    });

    test('two levels: nothing is cut at any width', async ({ page }) => {
        pageShots(page);
        await signInAdmin(page);
        await open(page, '/admin/users');
        await setCollapsed(page, false);
        await choose(page, { Menu: LAYOUTS.two, Mode: 'Light' });
        for (const width of [780, 1024, 1280, 1440]) {
            await page.setViewportSize({ width, height: 768 });
            for (const isCollapsed of [false, true]) {
                await setCollapsed(page, isCollapsed);
                const cut = await page.getByRole('banner').evaluate((bar) => {
                    const problems: string[] = [];
                    const areas = bar.querySelector('nav');
                    if (areas && areas.scrollWidth > areas.clientWidth) problems.push(`areas ${areas.scrollWidth} > ${areas.clientWidth}`);
                    const items = Array.from(bar.querySelectorAll<HTMLElement>('nav a, nav button, button, input'));
                    items.sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left);
                    items.forEach((item, index) => {
                        const box = item.getBoundingClientRect();
                        const next = items[index + 1]?.getBoundingClientRect();
                        if (box.right > window.innerWidth) problems.push(`${item.textContent} leaves the window`);
                        if (next && box.right > next.left + 1) problems.push(`${item.textContent} lies under its neighbour`);
                    });
                    const root = document.documentElement;
                    if (root.scrollWidth > root.clientWidth) problems.push(`the page scrolls sideways: ${root.scrollWidth} > ${root.clientWidth}`);
                    return problems;
                });
                expect(cut, `${width} px, collapsed: ${isCollapsed}`).toEqual([]);
            }
            await setCollapsed(page, false);
            if (width === 1440) {
                await expect(page.getByRole('button', { name: /more areas/i })).toHaveCount(0);
                continue;
            }
            const more = page.getByRole('button', { name: /more areas/i });
            await more.click();
            await expect(page.getByRole('dialog', { name: 'More areas' }).getByRole('link', { name: 'System' })).toBeVisible();
            if (width === 1024) await takeAsItStands(page, 'two', 'narrow', 'more-open');
            await page.keyboard.press('Escape');
        }
    });

    test('phone: the drawer holds the menu, and a link closes it', async ({ browser }) => {
        const context = await browser.newContext({ locale: 'en-GB', colorScheme: 'light', viewport: SHOT_SIZES.phone, hasTouch: true, isMobile: true });
        const page = await context.newPage();
        pageShots(page);
        await signInAdmin(page);
        await page.goto('/admin/users');
        await waitUntilSettled(page);
        await expect(menuOf(page)).toHaveCount(0);
        await takeAsItStands(page, 'phone', 'phone', 'closed');

        await page.getByRole('button', { name: 'Open navigation' }).click();
        const drawer = page.getByRole('dialog');
        await expect(drawer.getByRole('textbox', { name: 'Search', exact: true })).toBeVisible();
        for (const area of AREAS) await expect(drawer.getByText(area, { exact: true })).toHaveCount(1);
        await expect(drawer.getByRole('button', { name: PUBLISHED })).toBeVisible();
        await expect(drawer.getByRole('button', { name: new RegExp(`^${person.name}`) })).toBeVisible();
        const heights = await drawer.locator('nav').first().evaluate((nav) =>
            Array.from(nav.querySelectorAll<HTMLElement>('a, button[aria-expanded]:not([aria-label]), button[data-tone]')).map((item) => item.getBoundingClientRect().height),
        );
        expect(Math.min(...heights)).toBeGreaterThanOrEqual(44);
        await takeAsItStands(page, 'phone', 'phone', 'drawer-open');

        await drawer.getByRole('link', { name: 'Groups', exact: true }).click();
        await page.waitForURL('**/admin/groups');
        await expect(drawer).toHaveCount(0);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(overflow).toBeLessThanOrEqual(0);
        await context.close();
    });

    test('a person with few rights sees only their areas, and no deleted page is asked for', async ({ page }) => {
        const shots = pageShots(page);
        const asked: string[] = [];
        page.on('request', (request) => {
            if (request.url().includes('/api/admin/pages')) asked.push(new URL(request.url()).search);
        });
        await signIn(page, readPersonaEmail('admin.page.read'), personaPassword());
        await open(page, '/admin');
        // Translations opens on any one of several read rights, the one on pages among them.
        await expect(menuOf(page).locator('[data-area]')).toHaveText(['Dashboard', 'Pages', 'System']);
        await showArea(page, 'rail', 'Pages');
        await expect(page.getByRole('button', { name: 'Content Pages' })).toBeVisible();
        await expect(page.getByRole('button', { name: 'Create page' })).toHaveCount(0);
        await expect(page.getByRole('button', { name: 'Deleted pages' })).toHaveCount(0);
        await page.keyboard.press('Control+k');
        await page.keyboard.type(DELETED);
        await expect(page.getByText('No results', { exact: true }).last()).toBeVisible();
        expect(asked.filter((query) => query.includes('deleted'))).toEqual([]);
        await page.keyboard.press('Control+a');
        await page.keyboard.press('Delete');
        await shots.take('frame-rail', 'desktop', 'few-rights');
    });
});
