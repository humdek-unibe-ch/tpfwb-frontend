/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * Golden journey (web): an editor builds a list, its one-record detail page and a loop
 * without typing JSON or an id; export, text length and language preview are switched on
 * from the CMS. Pictures of the inspector, loop editor and list toolbar (P7-A2).
 *
 * Requires the kept-alive QA stack and QA_ADMIN_EMAIL + QA_ADMIN_PASSWORD.
 */
import { expect, type BrowserContext, type Locator, type Page } from '@playwright/test';
import { qaEnv } from '../utils/env';
import {
    apiDelete,
    createRecord,
    listTarget,
    runTag,
    waitUntilSettled,
} from '../utils/formList';
import { selectLocale, setLanguage, waitForAdminButton } from '../utils/cmsApps';
import { loginAs } from '../utils/loginAs';
import { expect as shotExpect, pageShots, test, type IPageShots } from '../utils/shots';
import { adminCreds, isAdminConfigured } from '../utils/targets';

const admin = adminCreds();
const SUFFIX = Date.now().toString(36);
const TAG = runTag();
const BASE_URL = qaEnv().baseUrl;
const LOCALE = 'en-GB';

const FORM_KEYWORD = `qa_e2e_dv_form_${SUFFIX}`;
const LIST_KEYWORD = `qa_e2e_dv_list_${SUFFIX}`;
const DETAIL_KEYWORD = `qa_e2e_dv_detail_${SUFFIX}`;
const LOOP_KEYWORD = `qa_e2e_dv_loop_${SUFFIX}`;
const LIST_PATH = `/${LIST_KEYWORD}`;
const DETAIL_PATH = `/${DETAIL_KEYWORD}`;
const LOOP_PATH = `/${LOOP_KEYWORD}`;
const LIST_KEY = 'dv_setup';
const TITLE_VALUE = `${TAG} Complete title for the detail page`;
const LONG_BODY = `${TAG} ${'word '.repeat(40)}END`;

async function bothSizes(shots: IPageShots, checkId: string, state: string): Promise<void> {
    await shots.take(checkId, 'desktop', state);
    await shots.take(checkId, 'phone', state);
}

async function expandTree(page: Page): Promise<void> {
    const expand = page.getByRole('button', { name: 'Expand all' });
    if ((await expand.count()) > 0) {
        await expand.click();
    }
}

async function waitForPageDetails(page: Page): Promise<void> {
    const details = page.getByText('Loading page details...');
    const navigation = page.getByText('Loading navigation…');
    for (let attempt = 0; attempt < 3; attempt++) {
        const timeout = attempt === 0 ? 45_000 : 60_000;
        try {
            await expect(navigation).toBeHidden({ timeout }).catch(() => undefined);
            await expect(details).toBeHidden({ timeout });
            return;
        } catch (error) {
            if (attempt === 2) throw error;
            await page.reload({ waitUntil: 'domcontentloaded' });
            await waitUntilSettled(page);
        }
    }
}

/** Section edits need draft. Publish leaves the shell on published until this is clicked. */
async function ensureDraftEditing(page: Page): Promise<void> {
    const toDraft = page.getByRole('button', { name: /Showing published content, click to show draft/i });
    if (await toDraft.isVisible().catch(() => false)) {
        await toDraft.click();
        await expect(page.getByRole('button', { name: /Showing draft content/i })).toBeVisible({ timeout: 45_000 });
        await waitUntilSettled(page);
    }
}

async function openSection(page: Page, name: string): Promise<void> {
    const link = page.getByRole('link', { name: new RegExp(`${name} `) }).first();
    await expect(link).toBeVisible({ timeout: 90_000 });
    await link.click();
    await expect(page.getByRole('heading', { level: 3, name })).toBeVisible({ timeout: 30_000 });
}

async function saveSection(page: Page): Promise<{ status: number; text: string }> {
    const [response] = await Promise.all([
        page.waitForResponse((candidate) => candidate.request().method() === 'PUT' && /\/admin\/pages\/\d+\/sections\/\d+$/.test(candidate.url())),
        page.getByRole('button', { name: 'Save', exact: true }).first().click(),
    ]);
    return { status: response.status(), text: await response.text().catch(() => '') };
}

function translatedField(page: Page, label: string): { container: Locator; box: Locator } {
    const box = page.getByRole('textbox', { name: label, exact: true });
    return { box, container: box.locator('xpath=ancestor::*[.//button[contains(@aria-label,"English")]][1]') };
}

async function fillBothLanguages(page: Page, label: string, text: string): Promise<void> {
    const { box, container } = translatedField(page, label);
    await container.getByRole('button', { name: /Deutsch/ }).click();
    await box.fill(text);
    await container.getByRole('button', { name: /English/ }).click();
    await box.fill(text);
}

async function addSection(page: Page, style: string, name: string, parent: string | null): Promise<void> {
    await ensureDraftEditing(page);
    if (parent === null) {
        await page.getByRole('button', { name: 'Add Section' }).first().click();
    } else {
        await page.getByRole('button', { name: `Add a section near ${parent}` }).click();
        await page.getByRole('menuitem', { name: 'Add child' }).click();
    }
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('textbox', { name: 'Search styles' }).fill(style);
    await dialog.getByText(style, { exact: true }).first().click();
    await dialog.getByRole('textbox', { name: 'Section Name (Optional)' }).fill(name);
    const add = dialog.getByRole('button', { name: 'Add Section' });
    await expect(add).toBeEnabled({ timeout: 20_000 });
    await add.click();
    await expect(page.getByRole('heading', { level: 3, name })).toBeVisible({ timeout: 30_000 });
}

async function createPage(page: Page, keyword: string, route?: string): Promise<number> {
    await page.goto('/admin/pages');
    await waitUntilSettled(page);
    // Create page lives in the admin chrome; waitForAdminButton reloads once when
    // Loading navigation sticks (common after a long public-walk suite).
    const create = await waitForAdminButton(page, /create page/i);
    await create.click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('textbox', { name: 'Keyword' }).fill(keyword);
    await dialog.getByRole('button', { name: 'Next' }).click();
    await dialog.getByRole('combobox', { name: 'Additional access groups' }).click();
    await page.getByRole('option', { name: 'subject' }).click();
    await page.keyboard.press('Escape');
    await dialog.getByRole('button', { name: 'Next' }).click();
    if (route) {
        const routeBox = dialog.getByRole('textbox', { name: /route|URL|path/i }).first();
        if (await routeBox.count()) {
            await routeBox.fill(route);
        }
    }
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

async function publishPage(page: Page, pageId: number): Promise<void> {
    const status = await page.evaluate(async (id) => {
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
    expect(status, `publish ${pageId}`).toBeLessThan(400);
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

async function setRecordRoute(page: Page, pageId: number, pathPattern: string): Promise<void> {
    const withRecord = pathPattern.includes('{record_id}');
    const status = await page.evaluate(
        async ({ id, pattern, withRecord: needsRecord }) => {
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
                body: JSON.stringify({
                    pageData: {
                        url: pattern,
                        routes: [
                            {
                                path_pattern: pattern,
                                requirements: needsRecord
                                    ? { record_id: '[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}' }
                                    : {},
                                is_canonical: true,
                                is_active: true,
                                priority: 0,
                            },
                        ],
                    },
                    fields: [],
                }),
            });
            return { status: res.status, text: await res.text() };
        },
        { id: pageId, pattern: pathPattern, withRecord },
    );
    expect(status.status, `set route ${pathPattern}: ${status.text}`).toBeLessThan(400);
}

test.describe('golden: data-view setup (list, detail, loop)', () => {
    test.skip(!isAdminConfigured(), 'Set QA_ADMIN_EMAIL + QA_ADMIN_PASSWORD (and run a QA stack).');
    test.describe.configure({ mode: 'serial' });

    let context: BrowserContext;
    let page: Page;
    let formPageId: number | null = null;
    let listPageId: number | null = null;
    let detailPageId: number | null = null;
    let loopPageId: number | null = null;
    let tableName = '';
    let languageBefore: number | null = null;

    test.beforeAll(async ({ browser }) => {
        test.setTimeout(180_000);
        context = await browser.newContext({ baseURL: BASE_URL, locale: LOCALE, viewport: { width: 1440, height: 900 } });
        page = await context.newPage();
        await loginAs(page, admin.email, admin.password, admin.loginKeyword);
        ({ previous: languageBefore } = await selectLocale(page, LOCALE));
    });

    test.afterAll(async () => {
        try {
            for (const id of [loopPageId, detailPageId, listPageId, formPageId]) {
                if (id !== null) {
                    await apiDelete(page, `/api/admin/pages/${id}`, undefined);
                }
            }
            if (languageBefore !== null) {
                await setLanguage(page, languageBefore);
            }
        } finally {
            await context.close();
        }
    });

    test('builds list, one-record detail and loop without typing JSON', async () => {
        test.setTimeout(720_000);
        const shots = pageShots(page);

        // -- 1. Form page that owns the table -------------------------------------------------
        formPageId = await createPage(page, FORM_KEYWORD);
        await expandTree(page);
        await addSection(page, 'entry-form-list', 'dv-form-list', null);
        await fillBothLanguages(page, 'Title', 'Setup form list');
        await page.getByRole('textbox', { name: 'List name', exact: true }).fill(LIST_KEY);
        let saved = await saveSection(page);
        expect(saved.status, `save form list: ${saved.text}`).toBe(200);

        await addSection(page, 'text-input', 'dv-title', 'dv-form-list');
        await fillBothLanguages(page, 'Label', 'Title');
        await page.getByRole('textbox', { name: 'Name', exact: true }).fill('title');
        saved = await saveSection(page);
        expect(saved.status, `save title: ${saved.text}`).toBe(200);

        await addSection(page, 'textarea', 'dv-body', 'dv-form-list');
        await fillBothLanguages(page, 'Label', 'Body');
        await page.getByRole('textbox', { name: 'Name', exact: true }).fill('body');
        saved = await saveSection(page);
        expect(saved.status, `save body: ${saved.text}`).toBe(200);

        await publishPage(page, formPageId);
        await openAccess(page, formPageId);

        // Seed one record so the public list and detail have content.
        const target = await listTarget(page, FORM_KEYWORD, LIST_KEY);
        await createRecord(page, target, { title: TITLE_VALUE, body: LONG_BODY });
        // The data-table picker labels an entry-form-list table as "<sectionId> (#n, table <id>)".
        tableName = String(target.listId);

        // -- 2. Public list data-view ---------------------------------------------------------
        listPageId = await createPage(page, LIST_KEYWORD);
        await expandTree(page);
        await addSection(page, 'data-view', 'dv-list', null);
        await page.getByRole('combobox', { name: /What to show/i }).click();
        await page.getByRole('option', { name: /A list/i }).click();
        await bothSizes(shots, 'data-view-inspector', 'list-mode');

        const listTable = page.getByRole('combobox', { name: /Data table/i });
        await listTable.click();
        await listTable.fill(tableName);
        await page.getByRole('option', { name: new RegExp(`^${tableName}\\b`) }).first().click();
        await page.getByRole('textbox', { name: 'List name', exact: true }).fill(LIST_KEY);
        await page.getByRole('button', { name: /Add all fields/i }).click();
        for (const field of ['title', 'body']) {
            const addColumn = page.getByRole('combobox', { name: 'Add a column' });
            await addColumn.click();
            const option = page.getByRole('option', { name: field, exact: true });
            if (await option.count()) {
                await option.click();
            } else {
                await page.keyboard.press('Escape');
            }
        }
        await expect(page.getByRole('group', { name: /^Column title/i })).toBeVisible({ timeout: 10_000 });
        await page.getByRole('checkbox', { name: /Allow CSV export/i }).check();
        await page.getByRole('checkbox', { name: /Show language preview/i }).check();
        await page.getByRole('spinbutton', { name: /Text length/i }).fill('50');
        const detailUrl = page.getByRole('textbox', { name: /Detail/i });
        if (await detailUrl.count()) {
            await detailUrl.fill(`${DETAIL_PATH}/{record_id}`);
        }
        // Inspector: export/preview on, then both off (config pictures).
        saved = await saveSection(page);
        expect(saved.status, `save list view: ${saved.text}`).toBe(200);
        await bothSizes(shots, 'list-toolbar-config', 'export-preview-on');

        await page.getByRole('checkbox', { name: /Allow CSV export/i }).uncheck();
        await page.getByRole('checkbox', { name: /Show language preview/i }).uncheck();
        await bothSizes(shots, 'list-toolbar-config', 'export-preview-off');
        // Publish with both off so the public "both off" toolbar picture is real.
        saved = await saveSection(page);
        expect(saved.status, `save list toggles off: ${saved.text}`).toBe(200);

        await publishPage(page, listPageId);
        await openAccess(page, listPageId);

        await page.goto(LIST_PATH);
        await waitUntilSettled(page);
        await shotExpect(page.getByText(TAG).first()).toBeVisible({ timeout: 30_000 });
        await bothSizes(shots, 'list-toolbar', 'export-preview-off');

        // Turn export + preview on for the rest of the list journey.
        await page.goto(`/admin/pages/${LIST_KEYWORD}`);
        await waitUntilSettled(page);
        await waitForPageDetails(page);
        await expandTree(page);
        await openSection(page, 'dv-list');
        await page.getByRole('checkbox', { name: /Allow CSV export/i }).check();
        await page.getByRole('checkbox', { name: /Show language preview/i }).check();
        saved = await saveSection(page);
        expect(saved.status, `save list toggles on: ${saved.text}`).toBe(200);
        await publishPage(page, listPageId);

        // -- 3. Detail page (one record) ------------------------------------------------------
        // Create without a route first so "no changing part" is pictured, then add {record_id}.
        detailPageId = await createPage(page, DETAIL_KEYWORD);

        await page.goto(`/admin/pages/${DETAIL_KEYWORD}`);
        await waitUntilSettled(page);
        await waitForPageDetails(page);
        await expandTree(page);
        await addSection(page, 'data-view', 'dv-detail', null);
        await page.getByRole('combobox', { name: /What to show/i }).click();
        await page.getByRole('option', { name: /One record/i }).click();
        await bothSizes(shots, 'data-view-inspector', 'one-record-mode');

        // Field set of P5 step 5 / D308 (order is covered by the unit test; the picture is the screen proof).
        const inspectorLabels = [
            'What to show',
            'Data table',
            'Record from address',
            'Columns',
            'Own entries only',
            'Text when not found',
        ];
        for (const label of inspectorLabels) {
            await expect(page.getByText(label, { exact: true }).first()).toBeVisible();
        }

        const detailTable = page.getByRole('combobox', { name: /Data table/i });
        await detailTable.click();
        await detailTable.fill(tableName);
        await page.getByRole('option', { name: new RegExp(`^${tableName}\\b`) }).first().click();

        // Default of load_record_from is `record_id`; with no route that is the orphan label.
        const recordFrom = page.getByRole('combobox', { name: /Record from address/i });
        await expect(recordFrom).toBeVisible({ timeout: 10_000 });
        await recordFrom.click();
        await expect(page.getByRole('option', { name: /not in the address of this page/i }).first()).toBeVisible({ timeout: 10_000 });
        await bothSizes(shots, 'data-view-inspector', 'invalid-column');
        await page.keyboard.press('Escape');

        // Columns are required before a data-view of other people's records can save.
        await page.getByRole('button', { name: /Add all fields/i }).click();
        for (const field of ['title', 'body']) {
            const addColumn = page.getByRole('combobox', { name: 'Add a column' });
            if ((await addColumn.count()) && (await addColumn.isEnabled())) {
                await addColumn.click();
                const option = page.getByRole('option', { name: field, exact: true });
                if (await option.count()) {
                    await option.click();
                } else {
                    await page.keyboard.press('Escape');
                }
            }
        }
        await expect(page.getByRole('group', { name: /^Column / }).first()).toBeVisible({ timeout: 10_000 });
        saved = await saveSection(page);
        expect(saved.status, `save detail with table+columns: ${saved.text}`).toBe(200);

        // Clear load_record_from so the yellow "no changing part" Alert appears.
        const detailSectionLabel = await page.getByRole('link', { name: /dv-detail / }).first().innerText();
        const detailSectionId = Number(detailSectionLabel.match(/#(\d+)/)?.[1] ?? 0);
        expect(detailSectionId, `detail section id from "${detailSectionLabel}"`).toBeGreaterThan(0);
        const cleared = await page.evaluate(
            async ({ pageId, sectionId }) => {
                const read = await fetch(`/api/admin/pages/${pageId}/sections/${sectionId}`, { credentials: 'same-origin' });
                const detail = (await read.json()) as {
                    data?: { fields?: Array<{ id: number; name: string; value?: string | null; display?: number }> };
                };
                const fields = detail.data?.fields ?? [];
                // Only non-text properties; sending a text field as propertyFields fails with field_is_text.
                const propertyNames = new Set([
                    'data_table',
                    'view_mode',
                    'load_record_from',
                    'list_columns',
                    'list_fixed_filter',
                    'own_entries_only',
                    'allow_export',
                    'show_language_preview',
                    'text_length',
                    'page_size',
                    'list_layout',
                    'list_key',
                ]);
                const propertyFields = fields
                    .filter((entry) => propertyNames.has(entry.name))
                    .map((entry) => ({
                        fieldId: entry.id,
                        value: entry.name === 'load_record_from' ? '' : (entry.value ?? ''),
                    }));
                const pageRead = await fetch(`/api/admin/pages/${pageId}`, { credentials: 'same-origin' });
                const pageBody = (await pageRead.json()) as { data?: { draft_version?: number } };
                const headers: Record<string, string> = { 'Content-Type': 'application/json' };
                const token = document.cookie.split('; ').find((c) => c.startsWith('tpfwb_csrf='))?.slice(11);
                if (token) headers['X-CSRF-Token'] = token;
                if (typeof pageBody.data?.draft_version === 'number') headers['X-Page-Version'] = String(pageBody.data.draft_version);
                const res = await fetch(`/api/admin/pages/${pageId}/sections/${sectionId}`, {
                    method: 'PUT',
                    credentials: 'same-origin',
                    headers,
                    body: JSON.stringify({ contentFields: [], propertyFields }),
                });
                return { status: res.status, text: await res.text() };
            },
            { pageId: detailPageId, sectionId: detailSectionId },
        );
        expect(cleared.status, `clear load_record_from: ${cleared.text}`).toBe(200);
        await page.goto(`/admin/pages/${DETAIL_KEYWORD}`);
        await waitUntilSettled(page);
        await waitForPageDetails(page);
        await expandTree(page);
        await openSection(page, 'dv-detail');
        const noRouteNote = page.getByText(/no changing part in its address yet/i).first();
        await expect(noRouteNote).toBeVisible({ timeout: 10_000 });
        await noRouteNote.scrollIntoViewIfNeeded();
        await bothSizes(shots, 'data-view-inspector', 'no-route-param');

        await setRecordRoute(page, detailPageId, `${DETAIL_PATH}/{record_id}`);
        await page.goto(`/admin/pages/${DETAIL_KEYWORD}`);
        await waitUntilSettled(page);
        await waitForPageDetails(page);
        await expandTree(page);
        await openSection(page, 'dv-detail');
        await page.getByRole('combobox', { name: /Record from address/i }).click();
        await page.getByRole('option', { name: /record_id/i }).click();
        saved = await saveSection(page);
        expect(saved.status, `save detail view: ${saved.text}`).toBe(200);
        await bothSizes(shots, 'data-view-inspector', 'one-record-ready');

        await publishPage(page, detailPageId);
        await openAccess(page, detailPageId);

        // Open detail before a layout exists: columns as label + value.
        const rows = await listTarget(page, FORM_KEYWORD, LIST_KEY).then((t) =>
            page.evaluate(async ({ listId, pageId }) => {
                const res = await fetch(`/api/lists/${listId}/state?page_id=${pageId}`, { credentials: 'same-origin' });
                return res.json();
            }, { listId: t.listId, pageId: t.pageId }),
        );
        const recordId = (rows as { data?: { rows?: Array<{ record_id: string }> } }).data?.rows?.[0]?.record_id;
        expect(recordId ?? '', 'seeded record').toMatch(
            /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
        );

        await page.goto(`${DETAIL_PATH}/${recordId}`);
        await waitUntilSettled(page);
        await shotExpect(page.getByText(TITLE_VALUE).first()).toBeVisible({ timeout: 30_000 });
        // One-record without a layout draws columns as label/value; the body value is the long text.
        await shotExpect(page.getByText(TAG).nth(1)).toBeVisible({ timeout: 15_000 });

        // Add a title section with {{title}} inside the data-view.
        await page.goto(`/admin/pages/${DETAIL_KEYWORD}`);
        await waitUntilSettled(page);
        await waitForPageDetails(page);
        await expandTree(page);
        await openSection(page, 'dv-detail');
        await addSection(page, 'title', 'dv-detail-title', 'dv-detail');
        await fillBothLanguages(page, 'Content', '{{title}}');
        saved = await saveSection(page);
        expect(saved.status, `save title section: ${saved.text}`).toBe(200);
        await publishPage(page, detailPageId);

        await page.goto(`${DETAIL_PATH}/${recordId}`);
        await waitUntilSettled(page);
        await shotExpect(page.getByText(TITLE_VALUE).first()).toBeVisible({ timeout: 30_000 });

        // -- 4. Public list: export, ellipsis, language preview --------------------------------
        await page.goto(LIST_PATH);
        await waitUntilSettled(page);
        await shotExpect(page.getByText(TAG).first()).toBeVisible({ timeout: 30_000 });
        // Text length 50 → ellipsis on the long body.
        await shotExpect(page.getByText(/…|\.\.\./).first()).toBeVisible({ timeout: 15_000 });
        await bothSizes(shots, 'list-toolbar', 'export-preview-on');

        const exportLink = page.getByRole('link', { name: /export/i }).or(page.locator('a[download]')).first();
        await expect(exportLink).toBeVisible({ timeout: 15_000 });
        const downloadPromise = page.waitForEvent('download');
        await exportLink.click();
        const download = await downloadPromise;
        const downloadPath = await download.path();
        expect(downloadPath, 'CSV downloaded').toBeTruthy();
        const fs = await import('node:fs');
        const csv = fs.readFileSync(downloadPath!, 'utf8');
        expect(csv, 'CSV holds the title').toMatch(new RegExp(TAG));
        expect(csv.toLowerCase(), 'CSV holds visible columns').toMatch(/title|body/);

        // Brief: switch preview on, reload, then choose DE-CH (labels are locale codes).
        await page.reload();
        await waitUntilSettled(page);
        const preview = page.getByRole('combobox', { name: /Content language/i });
        await expect(preview).toBeVisible({ timeout: 20_000 });
        const german = page.getByRole('option', { name: /DE-CH|DE\b|Deutsch/i }).first();
        const openGerman = async () => {
            await preview.click();
            await expect(german).toBeVisible({ timeout: 10_000 });
            await german.click();
        };
        try {
            await openGerman();
        } catch {
            await page.keyboard.press('Escape').catch(() => undefined);
            try {
                await openGerman();
            } catch {
                await page.reload();
                await waitUntilSettled(page);
                await expect(preview).toBeVisible({ timeout: 20_000 });
                // Keyboard path when the portal option list stays closed after a click.
                await preview.focus();
                await preview.press('ArrowDown');
                await preview.press('ArrowDown');
                await preview.press('Enter');
            }
        }
        await waitUntilSettled(page);
        await bothSizes(shots, 'list-toolbar', 'language-preview-de');

        // -- 5. Loop page ---------------------------------------------------------------------
        loopPageId = await createPage(page, LOOP_KEYWORD);
        await expandTree(page);
        await addSection(page, 'loop', 'dv-loop', null);
        await bothSizes(shots, 'loop-items-editor', 'empty');

        // Column name inputs: only the first column has label "Name"; later ones are unlabeled.
        // Rename via the draft value `column_N` so we never hit Section Name or item cells.
        await page.getByRole('button', { name: /Add column/i }).click();
        await page.locator('input[value="column_1"]').fill('name');
        await page.getByRole('button', { name: /Add column/i }).click();
        await page.locator('input[value="column_1"]').fill('role');
        // Both columns start as plain; the second Type control shows the same value (no label on row 2).
        await page.locator('input[value="Same in every language"]').nth(1).click();
        await page.getByRole('option', { name: /Translated text/i }).click();

        await page.getByRole('button', { name: /Add item/i }).click();
        await page.getByRole('button', { name: /Add item/i }).click();
        // Item cell labels are the column keys (`name`, `role`); column key field is labeled `Name`.
        const nameCells = page.getByRole('textbox', { name: 'name', exact: true });
        await expect(nameCells).toHaveCount(2, { timeout: 10_000 });
        await nameCells.nth(0).fill('Ada');
        await nameCells.nth(1).fill('Grace');
        await bothSizes(shots, 'loop-items-editor', 'two-items');

        // Translated role: section "Editing language" badges (aria-label "Edit English (EN-GB), …").
        const roleCells = page.getByRole('textbox', { name: 'role', exact: true });
        await expect(roleCells).toHaveCount(2);
        const editEn = page.getByRole('button', { name: /Edit .*EN-GB/i });
        const editDe = page.getByRole('button', { name: /Edit .*DE-CH/i });
        await editEn.scrollIntoViewIfNeeded();
        await editEn.click();
        await roleCells.nth(0).fill('Mathematician');
        await roleCells.nth(1).fill('Admiral');
        await editDe.click();
        await roleCells.nth(0).fill('Mathematikerin');
        await roleCells.nth(1).fill('Admiralin');
        await bothSizes(shots, 'loop-items-editor', 'translated-de');
        await editEn.click();

        saved = await saveSection(page);
        expect(saved.status, `save loop: ${saved.text}`).toBe(200);

        // Draw the items: a title inside the loop that reads the columns.
        await addSection(page, 'title', 'dv-loop-line', 'dv-loop');
        await fillBothLanguages(page, 'Content', '{{name}} — {{role}}');
        saved = await saveSection(page);
        expect(saved.status, `save loop line: ${saved.text}`).toBe(200);

        await publishPage(page, loopPageId);
        await openAccess(page, loopPageId);

        await page.goto(LOOP_PATH);
        await waitUntilSettled(page);
        await shotExpect(page.getByText(/Ada/).first()).toBeVisible({ timeout: 20_000 });
        await shotExpect(page.getByText(/Grace/).first()).toBeVisible({ timeout: 20_000 });
        await bothSizes(shots, 'loop-public', 'two-items-en');
        // Deutsch visitor language shows the translated roles.
        await selectLocale(page, 'de-CH');
        await page.goto(LOOP_PATH);
        await waitUntilSettled(page);
        await shotExpect(page.getByText(/Mathematikerin|Admiralin/).first()).toBeVisible({ timeout: 20_000 });
        await bothSizes(shots, 'loop-public', 'two-items-de');
        await selectLocale(page, LOCALE);
    });
});
