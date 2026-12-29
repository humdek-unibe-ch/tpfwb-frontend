/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * Admin journey: the data browser shows both file buttons, and the export
 * dialog names the ignored search and starts from the screen's switches.
 *
 * Creates its own `qa_` form with a file input, submits one file, then
 * pictures the two states of the brief. Run against the kept-alive QA stack
 * (`npm run test:dev`).
 */
import type { Browser, BrowserContext, Page } from '@playwright/test';
import { waitForAdminMenu } from '../utils/access';
import { qaEnv } from '../utils/env';
import { apiDelete, apiGet, apiPost, waitUntilSettled } from '../utils/formList';
import { loginAs } from '../utils/loginAs';
import { runId } from '../utils/runId';
import { expect, pageShots, test } from '../utils/shots';
import { adminCreds, isAdminConfigured } from '../utils/targets';
import { selectLocale, setLanguage, waitForAdminButton } from '../utils/cmsApps';

const RUN = runId('dex');
const KEYWORD = `qa_e2e_dex_${RUN}`;
const FORM_SECTION = 'dex-form';
const FILE_SECTION = 'dex-file';
const FILE_NAME = 'qa_doc';
const SEARCH = 'qa';
const SAVE = /^(Save|Send|Speichern|Senden)$/i;
const PNG = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
    'base64',
);

async function signInAdmin(page: Page): Promise<void> {
    const admin = adminCreds();
    await loginAs(page, admin.email, admin.password, admin.loginKeyword);
}

async function createPage(page: Page, keyword: string): Promise<number> {
    await page.goto('/admin/pages');
    await waitUntilSettled(page);
    const create = await waitForAdminButton(page, /create page/i);
    await create.click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('textbox', { name: 'Keyword' }).fill(keyword);
    await dialog.getByRole('button', { name: 'Next' }).click();
    await dialog.getByRole('combobox', { name: 'Additional access groups' }).click();
    await page.getByRole('option', { name: 'subject' }).click();
    await page.keyboard.press('Escape');
    await dialog.getByRole('button', { name: 'Next' }).click();
    await dialog.getByRole('button', { name: 'Next' }).click();
    const [response] = await Promise.all([
        page.waitForResponse((candidate) => candidate.request().method() === 'POST' && /\/admin\/pages$/.test(candidate.url())),
        dialog.getByRole('button', { name: 'Create Page' }).click(),
    ]);
    expect(response.status(), `create ${keyword}`).toBe(201);
    const id = ((await response.json()) as { data?: { id?: number } }).data?.id;
    expect(id, 'page id').toEqual(expect.any(Number));
    await page.waitForURL(`**/admin/pages/${keyword}`);
    return id as number;
}

async function waitForPageDetails(page: Page): Promise<void> {
    const ready = async (timeout: number): Promise<void> => {
        await waitForAdminMenu(page, timeout);
        await expect(page.getByText('Loading page details...')).toBeHidden({ timeout });
    };
    try {
        await ready(45_000);
    } catch {
        await page.reload();
        await waitUntilSettled(page);
        try {
            await ready(90_000);
        } catch {
            await page.reload();
            await waitUntilSettled(page);
            await ready(90_000);
        }
    }
}

async function addSection(page: Page, style: string, name: string, parent: string | null): Promise<void> {
    if (parent === null) {
        await page.getByRole('button', { name: 'Add Section' }).first().click();
    } else {
        const expand = page.getByRole('button', { name: 'Expand all' });
        if ((await expand.count()) > 0) {
            await expand.click();
        }
        await page.getByRole('button', { name: `Add a section near ${parent}` }).click();
        await page.getByRole('menuitem', { name: 'Add child' }).click();
    }
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('textbox', { name: 'Search styles' }).fill(style);
    await dialog.getByText(style, { exact: true }).first().click();
    await dialog.getByRole('textbox', { name: 'Section Name (Optional)' }).fill(name);
    await dialog.getByRole('button', { name: 'Add Section' }).click();
    await expect(page.getByRole('heading', { level: 3, name })).toBeVisible({ timeout: 20_000 });
}

async function saveSection(page: Page): Promise<{ status: number; text: string }> {
    const [response] = await Promise.all([
        page.waitForResponse((candidate) => candidate.request().method() === 'PUT' && /\/admin\/pages\/\d+\/sections\/\d+$/.test(candidate.url())),
        page.getByRole('button', { name: /^Save$/ }).click(),
    ]);
    return { status: response.status(), text: await response.text() };
}

async function fillBothLanguages(page: Page, label: string, text: string): Promise<void> {
    const box = page.getByRole('textbox', { name: label, exact: true }).first();
    const container = box.locator('xpath=ancestor::*[.//button[contains(@aria-label,"English")]][1]');
    if ((await container.count()) > 0) {
        await container.getByRole('button', { name: /Deutsch/ }).click();
        await box.fill(text);
        await container.getByRole('button', { name: /English/ }).click();
    }
    await box.fill(text);
}

async function publishPage(page: Page, pageId: number): Promise<void> {
    const published = await apiPost(page, `/api/admin/pages/${pageId}/versions/publish`, { comment: 'data export dialog' });
    expect(published.status, `publish ${pageId}`).toBeLessThan(400);
}

async function openAccess(page: Page, pageId: number): Promise<void> {
    const opened = await page.evaluate(async (id) => {
        const read = await fetch(`/api/admin/pages/${id}`, { credentials: 'same-origin' });
        const body = (await read.json()) as { data?: { draft_version?: number } };
        const version = body.data?.draft_version;
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        const token = document.cookie.split('; ').find((c) => c.startsWith('tpfwb_csrf='))?.slice(11);
        if (token) headers['X-CSRF-Token'] = token;
        if (typeof version === 'number') headers['X-Page-Version'] = String(version);
        const res = await fetch(`/api/admin/pages/${id}`, {
            method: 'PUT',
            credentials: 'same-origin',
            headers,
            body: JSON.stringify({ pageData: { openAccess: true }, fields: [] }),
        });
        return res.status;
    }, pageId);
    expect(opened, `open_access ${pageId}`).toBeLessThan(400);
}

function findFormSection(node: unknown, style: string, name: string): number | null {
    if (Array.isArray(node)) {
        for (const item of node) {
            const found = findFormSection(item, style, name);
            if (found !== null) return found;
        }
        return null;
    }
    if (!node || typeof node !== 'object') return null;
    const record = node as Record<string, unknown>;
    const styleName = record.style_name ?? record.styleName ?? record.style;
    if ((styleName === style || record.name === name) && typeof record.id === 'number') {
        return record.id;
    }
    for (const value of Object.values(record)) {
        const found = findFormSection(value, style, name);
        if (found !== null) return found;
    }
    return null;
}

async function formTableName(page: Page, pageId: number): Promise<string> {
    const sections = await apiGet(page, `/api/admin/pages/${pageId}/sections`);
    let sectionId = findFormSection(sections.json, 'form-record', FORM_SECTION);
    if (sectionId === null) {
        const listed = await apiGet(page, `/api/admin/pages/${pageId}`);
        sectionId = findFormSection(listed.json, 'form-record', FORM_SECTION);
    }
    expect(sectionId, `form section of ${KEYWORD}`).toEqual(expect.any(Number));
    return String(sectionId);
}

async function signInVisitor(browser: Browser): Promise<{ context: BrowserContext; page: Page }> {
    const visitor = qaEnv();
    const context = await browser.newContext({
        baseURL: visitor.baseUrl,
        locale: 'en-GB',
        viewport: { width: 1440, height: 900 },
    });
    const page = await context.newPage();
    await loginAs(page, visitor.email, visitor.password, visitor.loginKeyword);
    return { context, page };
}

test.describe('admin: data export dialog and file buttons', () => {
    test.skip(!isAdminConfigured(), 'Set QA_ADMIN_EMAIL + QA_ADMIN_PASSWORD (and run a QA stack) to execute the data export dialog E2E.');

    test('file buttons and the export dialog', async ({ browser, page }) => {
        test.setTimeout(360_000);
        await page.setViewportSize({ width: 1440, height: 900 });
        const shots = pageShots(page);
        let pageId: number | null = null;
        await signInAdmin(page);
        for (let round = 1; round <= 20; round += 1) {
            const leftovers = await apiGet(page, '/api/admin/pages?page=1&pageSize=50');
            expect(leftovers.status, `list pages: ${JSON.stringify(leftovers.json).slice(0, 400)}`).toBe(200);
            const payload = leftovers.json as { data?: Array<{ id_pages?: number; keyword?: string }>; meta?: { pagination?: { has_next?: boolean } } } | null;
            expect(Array.isArray(payload?.data), `pages list shape: ${JSON.stringify(leftovers.json).slice(0, 400)}`).toBe(true);
            const leftoverPages = (payload?.data ?? [])
                .filter((entry) => typeof entry.id_pages === 'number' && (entry.keyword ?? '').startsWith('qa_e2e_dex_'));
            if (leftoverPages.length === 0 && !payload?.meta?.pagination?.has_next) {
                break;
            }
            if (leftoverPages.length === 0) {
                const nextPages: Array<{ id_pages?: number; keyword?: string }> = [];
                for (let pageNo = 2; pageNo <= 20; pageNo += 1) {
                    const listed = await apiGet(page, `/api/admin/pages?page=${pageNo}&pageSize=50`);
                    expect(listed.status, `list pages ${pageNo}`).toBe(200);
                    const next = listed.json as { data?: Array<{ id_pages?: number; keyword?: string }>; meta?: { pagination?: { has_next?: boolean } } } | null;
                    expect(Array.isArray(next?.data), `pages list shape page ${pageNo}`).toBe(true);
                    nextPages.push(...(next?.data ?? []).filter((entry) => typeof entry.id_pages === 'number' && (entry.keyword ?? '').startsWith('qa_e2e_dex_')));
                    if (!next?.meta?.pagination?.has_next) {
                        break;
                    }
                }
                leftoverPages.push(...nextPages);
            }
            if (leftoverPages.length === 0) {
                break;
            }
            for (const leftover of leftoverPages) {
                const removed = await apiDelete(page, `/api/admin/pages/${leftover.id_pages}`, undefined);
                expect(removed.status, `delete leftover ${leftover.keyword}`).toBeLessThan(400);
            }
        }
        const remaining: unknown[] = [];
        for (let pageNo = 1; pageNo <= 20; pageNo += 1) {
            const afterCleanup = await apiGet(page, `/api/admin/pages?page=${pageNo}&pageSize=50`);
            expect(afterCleanup.status, `re-list pages ${pageNo}`).toBe(200);
            const listed = afterCleanup.json as { data?: Array<{ keyword?: string }>; meta?: { pagination?: { has_next?: boolean } } } | null;
            remaining.push(...(listed?.data ?? []).filter((entry) => (entry.keyword ?? '').startsWith('qa_e2e_dex_')));
            if (!listed?.meta?.pagination?.has_next) {
                break;
            }
        }
        expect(remaining, `leftover dex pages after cleanup: ${JSON.stringify(remaining)}`).toEqual([]);

        try {
            pageId = await createPage(page, KEYWORD);
            await waitForPageDetails(page);
            await addSection(page, 'form-record', FORM_SECTION, null);
            let saved = await saveSection(page);
            expect(saved.status, `save form: ${saved.text}`).toBe(200);
            await addSection(page, 'file-input', FILE_SECTION, FORM_SECTION);
            await fillBothLanguages(page, 'Label', 'Document');
            await page.getByRole('textbox', { name: 'Name', exact: true }).fill(FILE_NAME);
            saved = await saveSection(page);
            expect(saved.status, `save file input: ${saved.text}`).toBe(200);
            await publishPage(page, pageId);
            await openAccess(page, pageId);
            const tableName = await formTableName(page, pageId);

            const visitorSession = await signInVisitor(browser);
            let previousLanguage: number | null = null;
            try {
                previousLanguage = (await selectLocale(visitorSession.page, 'en-GB')).previous;
                await visitorSession.page.goto(`/${KEYWORD}`);
                await waitUntilSettled(visitorSession.page);
                await visitorSession.page.locator('input[type="file"]').first().setInputFiles({
                    name: 'qa-doc.png',
                    mimeType: 'image/png',
                    buffer: PNG,
                });
                const submitted = visitorSession.page.waitForResponse(
                    (candidate) => candidate.request().method() === 'POST' && candidate.url().includes('/api/forms/submit'),
                );
                await visitorSession.page.getByRole('button', { name: SAVE }).click();
                expect((await submitted).status(), 'submit the file').toBeLessThan(400);
                await expect(visitorSession.page.getByRole('button', { name: /^(Update|Aktualisieren)$/i })).toBeVisible({ timeout: 20_000 });
            } finally {
                if (previousLanguage !== null) {
                    await setLanguage(visitorSession.page, previousLanguage).catch(() => undefined);
                }
                await visitorSession.context.close();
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
            await page.getByRole('option', { name: new RegExp(`${FORM_SECTION}|${tableName}`) }).first().click();
            await page.keyboard.press('Escape');
            await page.getByRole('button', { name: 'Apply Filters' }).click();
            await waitUntilSettled(page);

            const accordion = page.getByRole('button', { name: new RegExp(`${FORM_SECTION}|${tableName}`, 'i') }).first();
            if ((await accordion.count()) > 0) {
                await accordion.click();
            }
            await expect(page.getByRole('link', { name: 'Download the files of the shown records (zip)' })).toBeVisible({ timeout: 20_000 });
            await expect(page.getByRole('button', { name: 'Download the files of all records (zip)' })).toBeVisible();
            const fileHeader = page.getByRole('columnheader', { name: /Document|qa_doc|section_\d+/i }).last();
            await expect(fileHeader).toBeVisible({ timeout: 10_000 });
            await fileHeader.scrollIntoViewIfNeeded();
            await expect(page.getByRole('link', { name: 'Download the files of the shown records (zip)' })).toBeVisible();
            await expect(page.getByRole('button', { name: 'Download the files of all records (zip)' })).toBeVisible();
            await shots.take('data-export-dialog', 'desktop', 'table with file buttons');

            const includeTest = page.getByRole('switch', { name: 'Include test participants' });
            const includeExcluded = page.getByRole('switch', { name: 'Include excluded records' });
            if (!(await includeTest.isChecked())) {
                await includeTest.click();
            }
            if (!(await includeExcluded.isChecked())) {
                await includeExcluded.click();
            }
            await page.getByRole('textbox', { name: 'Search table data' }).fill(SEARCH);
            await page.getByRole('button', { name: 'Export table', exact: true }).click();
            const dialog = page.getByRole('dialog');
            await expect(dialog).toBeVisible();
            await expect(dialog.getByText('Your search is not applied: the export holds all records of this table.')).toBeVisible();
            await expect(dialog.getByRole('radio', { name: 'CSV' })).toBeChecked();
            const safe = dialog.getByRole('switch', { name: /Safe for Excel/ });
            const withoutNames = dialog.getByRole('switch', { name: /Leave out names/ });
            if (!(await dialog.getByRole('switch', { name: 'Include test participants' }).isChecked())) {
                await dialog.getByRole('switch', { name: 'Include test participants' }).click();
            }
            if (!(await dialog.getByRole('switch', { name: 'Include excluded records' }).isChecked())) {
                await dialog.getByRole('switch', { name: 'Include excluded records' }).click();
            }
            if (!(await safe.isChecked())) {
                await safe.click();
            }
            if (!(await withoutNames.isChecked())) {
                await withoutNames.click();
            }
            await expect(dialog.getByRole('switch', { name: 'Include test participants' })).toBeChecked();
            await expect(dialog.getByRole('switch', { name: 'Include excluded records' })).toBeChecked();
            await expect(safe).toBeChecked();
            await expect(withoutNames).toBeChecked();
            await shots.take('data-export-dialog', 'desktop', 'dialog with search csv all switches');
        } finally {
            if (pageId !== null && !page.isClosed()) {
                await apiDelete(page, `/api/admin/pages/${pageId}`, undefined);
            }
        }
    });
});
