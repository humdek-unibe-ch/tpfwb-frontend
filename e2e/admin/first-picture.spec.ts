/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * The first picture of a reload is the final one (rule 12.10): nothing changes its language, moves or resizes after
 * the server's page is shown. Every frame of a reload is recorded; a redesigned screen joins `SCREENS` in its round.
 * The shared QA admin is only read; widths are cookies of the test's own browser.
 */
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { waitUntilSettled } from '../utils/formList';
import { gotoLogin, submitLogin } from '../utils/loginAs';
import { adminCreds, isAdminConfigured } from '../utils/targets';

interface IWatched {
    /** What is compared: `text` of the element, or its place and `box`. */
    [name: string]: { selector: string; kind: 'text' | 'box' };
}

const MENU: IWatched = { menu: { selector: 'nav[aria-label="Admin navigation"]', kind: 'box' } };
const SCREENS: { address: string; watched: IWatched }[] = [
    { address: '/admin/users', watched: { ...MENU, screen: { selector: '#main-content', kind: 'text' } } },
    // Filters, sorting and rows per page stand in the address, so the server reads the same rows.
    { address: '/admin/users?status=active&test=show&size=10&dir=desc', watched: { ...MENU, screen: { selector: '#main-content', kind: 'text' } } },
    {
        address: '/admin/pages/home/settings',
        watched: {
            ...MENU,
            // The settings beside the tree fill in once, inside their pane: their form lives in the browser.
            tree: { selector: '[class*="treePane"]', kind: 'text' },
            treeBox: { selector: '[class*="treePane"]', kind: 'box' },
            settingsBox: { selector: '[class*="settingsPane"]', kind: 'box' },
        },
    },
];
const LABELS: IWatched = {
    skipLink: { selector: 'a[href="#main-content"]', kind: 'text' },
    header: { selector: 'header', kind: 'text' },
};

/** Notes, from the first frame on, every different state of what is watched. */
async function watch(context: BrowserContext, watched: IWatched): Promise<void> {
    await context.addInitScript((parts) => {
        const seen: Record<string, string[]> = {};
        (window as unknown as { __seen: typeof seen }).__seen = seen;
        const look = () => {
            for (const [name, { selector, kind }] of Object.entries(parts)) {
                const element = document.querySelector(selector);
                if (!element) continue;
                const { x, width } = element.getBoundingClientRect();
                const state = kind === 'box' ? `${Math.round(x)}+${Math.round(width)}` : (element.textContent ?? '').trim();
                const states = (seen[name] ??= []);
                if (states.at(-1) !== state) states.push(state);
            }
            requestAnimationFrame(look);
        };
        requestAnimationFrame(look);
    }, watched);
}

async function expectOnePicture(page: Page, watched: IWatched): Promise<void> {
    // The first visit tells the server what it cannot know: the time zone of this browser.
    await waitUntilSettled(page);
    await page.reload();
    await waitUntilSettled(page);
    await page.waitForTimeout(1500);
    const seen = await page.evaluate(() => (window as unknown as { __seen: Record<string, string[]> }).__seen);
    for (const name of Object.keys(watched)) {
        expect(seen[name], `${name} has one state from the first frame on`).toHaveLength(1);
    }
}

test('a guest reads the page in one language from the first frame on', async ({ page, context, baseURL }) => {
    const { data } = (await (await context.request.get('/api/languages')).json()) as { data: { id: number; locale: string }[] };
    const german = data.find(({ locale }) => locale.startsWith('de'));
    test.skip(!german, 'This stack has no German');
    await context.addCookies([{ name: 'tpfwb_lang', value: String(german?.id), url: baseURL }]);
    await watch(context, LABELS);
    await page.goto('/');
    await expectOnePicture(page, LABELS);
    await expect(page.locator(LABELS.skipLink.selector).first()).toHaveText('Zum Inhalt springen');
});

for (const { address, watched } of SCREENS) {
    test(`${address} stands still while it loads`, async ({ page, context, baseURL }) => {
        test.skip(!isAdminConfigured(), 'Set QA_ADMIN_EMAIL + QA_ADMIN_PASSWORD (and run a QA stack).');
        const { email, password, loginKeyword } = adminCreds();
        await gotoLogin(page, loginKeyword);
        await submitLogin(page, email, password, loginKeyword);
        await context.addCookies([{ name: 'tpfwb_ui_tree', value: '560', url: baseURL }]);
        await watch(context, watched);
        await page.goto(address);
        await expectOnePicture(page, watched);
    });
}
