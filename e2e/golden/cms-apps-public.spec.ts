/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * Golden journeys (web): every shipped CMS-in-CMS template and one wizard app on the public site.
 *
 * Per template: import with sample records as qa.admin, open the public list, open the first
 * record (or FAQ accordion), check title and body, go back, switch language, and for detail
 * templates open `/…/<unknown public id>` for the not-found text. Pictures at desktop and phone.
 *
 * Requires the kept-alive QA stack and QA_ADMIN_EMAIL + QA_ADMIN_PASSWORD.
 */
import { expect, type BrowserContext, type Page } from '@playwright/test';
import {
    CMS_APP_TEMPLATES,
    appSlugFor,
    cleanupImported,
    importTemplate,
    publicAppsEnv,
    type IImportedPage,
    type ITemplateWalk,
} from '../utils/cmsAppPublic';
import { removeCmsApp, selectLocale, setLanguage, waitForAdminButton } from '../utils/cmsApps';
import { qaEnv } from '../utils/env';
import { apiPut, waitUntilSettled } from '../utils/formList';
import { loginAs } from '../utils/loginAs';
import { expect as shotExpect, pageShots, test, type IPageShots } from '../utils/shots';
import { isAdminConfigured } from '../utils/targets';

const env = publicAppsEnv();
const BASE_URL = qaEnv().baseUrl;
const LOCALE = 'en-GB';
/** A public id that is well formed and names no row. */
const UNKNOWN_RECORD_ID = '00000000-0000-4000-8000-000000000001';

async function bothSizes(shots: IPageShots, checkId: string, state: string): Promise<void> {
    await shots.take(checkId, 'desktop', state);
    await shots.take(checkId, 'phone', state);
}

async function walkTemplate(page: Page, shots: IPageShots, template: ITemplateWalk): Promise<void> {
    const listPath = `${env.routePrefix}${template.listPath}`;
    await page.goto(listPath);
    await waitUntilSettled(page);
    await shotExpect(page.getByText(template.listMarker).first()).toBeVisible({ timeout: 30_000 });
    await bothSizes(shots, `cms-app-${template.slug}`, 'list');

    if (template.accordion) {
        const question = page.getByText(template.listMarker).first();
        await question.click();
        await shotExpect(page.getByText(template.bodyMarker).first()).toBeVisible({ timeout: 15_000 });
        await bothSizes(shots, `cms-app-${template.slug}`, 'faq-open');
    } else if (template.notFound) {
        // Open the detail of the card that shows the marker (the "Read more" link sits
        // next to the title, not around it).
        const detailHref = await page.getByText(template.listMarker).first().evaluate((el, pathFrag) => {
            let node: Element | null = el as Element;
            while (node) {
                const link = node.querySelector(`a[href*="${pathFrag}/"]`);
                if (link) {
                    return link.getAttribute('href');
                }
                node = node.parentElement;
            }
            return null;
        }, template.listPath);
        expect(detailHref, `detail link near "${template.listMarker}"`).toBeTruthy();
        await page.goto(detailHref!);
        await waitUntilSettled(page);
        await shotExpect(page.getByText(template.listMarker).first()).toBeVisible({ timeout: 20_000 });
        await shotExpect(page.getByText(template.bodyMarker).first()).toBeVisible({ timeout: 20_000 });
        await bothSizes(shots, `cms-app-${template.slug}`, 'detail');

        await page.goBack();
        await waitUntilSettled(page);
        await shotExpect(page.getByText(template.listMarker).first()).toBeVisible({ timeout: 20_000 });
    } else {
        await shotExpect(page.getByText(template.bodyMarker).first()).toBeVisible({ timeout: 20_000 });
    }

    // Switch the account language and confirm the list still renders (German sample text).
    await selectLocale(page, 'de-CH');
    await page.goto(listPath);
    await waitUntilSettled(page);
    await shotExpect(page.locator('body')).not.toHaveText(/Fatal error|Exception/i);
    await selectLocale(page, LOCALE);

    if (template.notFound) {
        await page.goto(`${listPath}/${UNKNOWN_RECORD_ID}`);
        await waitUntilSettled(page);
        await shotExpect(page.getByText(template.notFound).first()).toBeVisible({ timeout: 20_000 });
        await bothSizes(shots, `cms-app-${template.slug}`, 'not-found');
    }
}

test.describe('golden: CMS apps public journeys', () => {
    test.skip(!isAdminConfigured(), 'Set QA_ADMIN_EMAIL + QA_ADMIN_PASSWORD (and run a QA stack).');
    test.describe.configure({ mode: 'serial' });

    let context: BrowserContext;
    let page: Page;
    let languageBefore: number | null = null;
    const importedBySlug = new Map<string, IImportedPage[]>();

    test.beforeAll(async ({ browser }) => {
        test.setTimeout(300_000);
        context = await browser.newContext({ baseURL: BASE_URL, locale: LOCALE });
        page = await context.newPage();
        await loginAs(page, env.email, env.password, env.loginKeyword);
        ({ previous: languageBefore } = await selectLocale(page, LOCALE));
    });

    test.afterAll(async () => {
        // Six apps with all their pages are deleted here, one request at a time; the default 60 s is too short for that.
        test.setTimeout(240_000);
        try {
            for (const [slug, imported] of importedBySlug) {
                await cleanupImported(page, env, slug, imported);
            }
            if (languageBefore !== null) {
                await setLanguage(page, languageBefore);
            }
        } finally {
            await context.close();
        }
    });

    for (const template of CMS_APP_TEMPLATES) {
        test(`public walk: ${template.slug}`, async () => {
            test.setTimeout(240_000);
            const shots = pageShots(page);
            const imported = await importTemplate(page, env, template);
            importedBySlug.set(template.slug, imported);
            await walkTemplate(page, shots, template);
        });
    }

    test('wizard app: create, scaffold, public list and detail', async () => {
        test.setTimeout(300_000);
        const shots = pageShots(page);
        const base = `qa-wiz-${env.suffix}`.toLowerCase().replace(/[^a-z0-9-]+/g, '-');
        const appName = `QA Wizard ${env.suffix}`;
        const appSlug = base;

        await page.goto('/admin/cms-apps');
        await waitUntilSettled(page);
        // After six public walks the CMS Apps shell can stick on Loading…; wait then reload.
        const createBtn = await waitForAdminButton(page, /create app/i);
        await page.getByText('Loading…').waitFor({ state: 'hidden', timeout: 60_000 }).catch(async () => {
            await page.reload({ waitUntil: 'domcontentloaded' });
            await waitUntilSettled(page);
        });
        await createBtn.click();
        const create = page.getByRole('dialog').filter({ hasText: 'Create CMS app' });
        try {
            await expect(create).toBeVisible({ timeout: 15_000 });
        } catch {
            await page.reload({ waitUntil: 'domcontentloaded' });
            await waitUntilSettled(page);
            const again = await waitForAdminButton(page, /create app/i);
            await again.click();
            await expect(create).toBeVisible({ timeout: 30_000 });
        }
        await create.getByLabel('Name').fill(appName);
        await create.getByLabel('Slug').fill(appSlug);
        await create.getByRole('button', { name: /^Create$/i }).click();
        await expect(page).toHaveURL(new RegExp(`/admin/cms-apps/${appSlug}$`), { timeout: 20_000 });

        await page.getByRole('button', { name: /^Scaffold$/i }).click();
        const scaffold = page.getByRole('dialog').filter({ hasText: 'Scaffold the pages' });
        await expect(scaffold).toBeVisible({ timeout: 15_000 });
        await scaffold.getByLabel('Base name').fill(base);
        const groups = scaffold.getByLabel(/access groups/i);
        if (await groups.count()) {
            await groups.click();
            await page.getByRole('option', { name: 'subject' }).click();
            await page.keyboard.press('Escape');
        }
        await scaffold.getByRole('button', { name: /Generate pages/i }).click();
        await expect(scaffold.getByText(/Pages scaffolded/i)).toBeVisible({ timeout: 120_000 });
        // When done, ModalWrapper drops onSave; the footer cancel is labelled "Close"
        // (distinct from the header X CloseButton that only has aria-label Close).
        await scaffold.locator('button.mantine-Button-root').filter({ hasText: 'Close' }).click();
        await expect(scaffold).toBeHidden({ timeout: 20_000 });

        // Open public pages and publish so visitors can read them.
        const detail = await page.evaluate(async (slug) => {
            const apps = await (await fetch('/api/admin/cms-apps', { credentials: 'same-origin' })).json();
            const list = (apps.data ?? []) as Array<{ id: number; slug: string }>;
            const app = list.find((entry) => entry.slug === slug);
            if (!app) return null;
            const one = await (await fetch(`/api/admin/cms-apps/${app.id}`, { credentials: 'same-origin' })).json();
            return one.data as {
                id: number;
                id_public_list_page?: number | null;
                id_public_detail_page?: number | null;
                public_list_keyword?: string | null;
            };
        }, appSlug);
        expect(detail, 'wizard app detail').toBeTruthy();
        const pageIds = [detail!.id_public_list_page, detail!.id_public_detail_page].filter(
            (id): id is number => typeof id === 'number',
        );
        for (const pageId of pageIds) {
            const opened = await apiPut(page, `/api/admin/pages/${pageId}`, {
                pageData: { openAccess: true },
                fields: [],
            });
            expect(opened.status, `open wizard page ${pageId}`).toBeLessThan(400);
            const published = await page.evaluate(async (id) => {
                const read = await fetch(`/api/admin/pages/${id}`, { credentials: 'same-origin' });
                const body = (await read.json()) as { data?: { draft_version?: number } };
                const version = body.data?.draft_version;
                const headers: Record<string, string> = { 'Content-Type': 'application/json' };
                const token = document.cookie.split('; ').find((c) => c.startsWith('tpfwb_csrf='))?.slice(11);
                if (token) headers['X-CSRF-Token'] = token;
                if (typeof version === 'number') headers['X-Page-Version'] = String(version);
                const res = await fetch(`/api/admin/pages/${id}/versions/publish`, {
                    method: 'POST',
                    credentials: 'same-origin',
                    headers,
                    body: '{}',
                });
                return res.status;
            }, pageId);
            expect(published, `publish ${pageId}`).toBeLessThan(400);
        }

        // Add one record through Manage content.
        await page.goto(`/admin/cms-apps/${appSlug}/content`);
        await waitUntilSettled(page);
        const add = page.getByRole('button', { name: /add/i }).first();
        try {
            await expect(add).toBeVisible({ timeout: 30_000 });
        } catch {
            await page.reload();
            await waitUntilSettled(page);
            await expect(add).toBeVisible({ timeout: 60_000 });
        }
        await add.click();
        const form = page.getByRole('dialog').first();
        await expect(form).toBeVisible({ timeout: 15_000 });
        const title = `Wizard item ${env.suffix}`;
        const titleBox = form.locator('.mantine-TextInput-input').first();
        await expect(titleBox).toBeVisible({ timeout: 10_000 });
        await titleBox.fill(title);
        const titleLang = form.getByRole('radiogroup', { name: /content language/i }).first();
        if (await titleLang.count()) {
            await titleLang.getByText('EN-GB', { exact: true }).click();
            await titleBox.fill(title);
        }
        const status = form.getByRole('combobox', { name: /status/i });
        if (await status.count()) {
            await status.click();
            await page.getByRole('option', { name: /Published/i }).first().click();
        }
        await form.getByRole('button', { name: /^(Save|Add)$/i }).click();
        await expect(form).toBeHidden({ timeout: 30_000 });
        await expect(page.getByText(title).first()).toBeVisible({ timeout: 20_000 });

        const listPath = `/${base}`;
        await page.goto(listPath);
        await waitUntilSettled(page);
        await shotExpect(page.getByText(title).first()).toBeVisible({ timeout: 30_000 });
        await bothSizes(shots, 'cms-app-wizard', 'list');

        const detailLink = page.locator(`a[href*="/${base}/"]`).first();
        if ((await detailLink.count()) > 0) {
            await detailLink.click();
        } else {
            await page.getByText(title).first().click();
        }
        await waitUntilSettled(page);
        await shotExpect(page.getByText(title).first()).toBeVisible({ timeout: 20_000 });
        await bothSizes(shots, 'cms-app-wizard', 'detail');

        // Cleanup: delete the app shell and every page it owns (slug is the wizard slug, not env-derived).
        const pages = await page.evaluate(async (slug) => {
            const apps = await (await fetch('/api/admin/cms-apps', { credentials: 'same-origin' })).json();
            const app = ((apps.data ?? []) as Array<{ id: number; slug: string }>).find((entry) => entry.slug === slug);
            if (!app) return [] as IImportedPage[];
            const one = await (await fetch(`/api/admin/cms-apps/${app.id}`, { credentials: 'same-origin' })).json();
            const data = one.data as Record<string, unknown>;
            const ids = ['id_cms_list_page', 'id_public_list_page', 'id_public_detail_page', 'id_form_page']
                .map((key) => data[key])
                .filter((id): id is number => typeof id === 'number');
            return ids.map((page_id) => ({ keyword: slug, page_id }));
        }, appSlug);
        await page.goto('/admin/cms-apps');
        await removeCmsApp(page, appSlug, pages.map((entry) => entry.page_id));
        void appSlugFor;
    });
});
