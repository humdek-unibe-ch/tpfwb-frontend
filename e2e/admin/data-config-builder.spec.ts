/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * Admin journey: the structured data-config builder and the server-paged data grid.
 *
 * Creates its own `qa_` page and form list, pictures the builder states of the
 * brief, then pages that table on Data Management. Run against the kept-alive
 * QA stack (`npm run test:dev`).
 */
import type { Page } from '@playwright/test';
import {
    apiDelete,
    apiPost,
    createRecord,
    listRows,
    listTarget,
    waitUntilSettled,
} from '../utils/formList';
import { waitForAdminMenu } from '../utils/access';
import { waitForAdminButton } from '../utils/cmsApps';
import { gotoLogin, submitLogin } from '../utils/loginAs';
import { runId } from '../utils/runId';
import { expect, pageShots, test } from '../utils/shots';
import { adminCreds, isAdminConfigured } from '../utils/targets';

const RUN = runId('dcb');
const FORM_KEYWORD = `qa_e2e_dcb_${RUN}`;
const EMPTY_KEYWORD = `qa_e2e_dcb_empty_${RUN}`;
const LIST_SECTION = 'dcb-list';
const LIST_KEY = 'dcblist';
const EMPTY_SECTION = 'dcb-empty-list';
const EMPTY_KEY = 'dcbempty';
const CONTAINER = 'dcb-box';
const LONG_LABEL =
    'QA very long column display name that wraps and fills the filter and sort pickers of the data config builder';
async function signInAdmin(page: Page): Promise<void> {
    const admin = adminCreds();
    await gotoLogin(page, admin.loginKeyword);
    await waitUntilSettled(page);
    await submitLogin(page, admin.email, admin.password, admin.loginKeyword);
    await waitUntilSettled(page);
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

async function expandTree(page: Page): Promise<void> {
    const expand = page.getByRole('button', { name: 'Expand all' });
    if ((await expand.count()) > 0) {
        await expand.click();
    }
}

async function addSection(page: Page, style: string, name: string, parent: string | null): Promise<void> {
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
    const box = page.getByRole('textbox', { name: label }).first();
    const container = box.locator('xpath=ancestor::*[.//button[contains(@aria-label,"English")]][1]');
    if ((await container.count()) > 0) {
        await container.getByRole('button', { name: /Deutsch/ }).click();
        await box.fill(text);
        await container.getByRole('button', { name: /English/ }).click();
    }
    await box.fill(text);
}

async function publishPage(page: Page, pageId: number): Promise<void> {
    const published = await apiPost(page, `/api/admin/pages/${pageId}/versions/publish`, { comment: 'data config builder' });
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

async function openDataConfig(page: Page, sectionName: string): Promise<void> {
    const row = page.locator(`[data-section-id]`).filter({ hasText: sectionName }).first();
    await row.hover();
    await row.getByRole('button', { name: 'Edit data configuration' }).click({ force: true });
    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(page.getByText(`Data Config — ${sectionName}`)).toBeVisible();
}

async function pickCombobox(page: Page, label: string | RegExp, option: string | RegExp): Promise<void> {
    const box = page.getByRole('combobox', { name: label });
    await box.click();
    await page.getByRole('option', { name: option }).first().click();
}

test.describe('admin: data config builder and server-paged grid', () => {
    test.skip(!isAdminConfigured(), 'Set QA_ADMIN_EMAIL + QA_ADMIN_PASSWORD (and run a QA stack) to execute the data-config builder E2E.');

    test('builder states, refusal, long names, and the paged grid', async ({ page }) => {
        test.setTimeout(720_000);
        const shots = pageShots(page);
        let formPageId: number | null = null;
        let emptyPageId: number | null = null;
        await signInAdmin(page);

        try {
            formPageId = await createPage(page, FORM_KEYWORD);
            await waitForPageDetails(page);
            await expandTree(page);
            await addSection(page, 'entry-form-list', LIST_SECTION, null);
            await fillBothLanguages(page, 'Title', 'Data config list');
            await page.getByRole('textbox', { name: 'List name', exact: true }).fill(LIST_KEY);
            let saved = await saveSection(page);
            expect(saved.status, `save list: ${saved.text}`).toBe(200);

            await addSection(page, 'text-input', 'dcb-title', LIST_SECTION);
            await fillBothLanguages(page, 'Label', 'Title');
            await page.getByRole('textbox', { name: 'Name', exact: true }).fill('title');
            saved = await saveSection(page);
            expect(saved.status, `save title: ${saved.text}`).toBe(200);

            await expandTree(page);
            await addSection(page, 'container', CONTAINER, null);
            await publishPage(page, formPageId);
            await openAccess(page, formPageId);

            const target = await listTarget(page, FORM_KEYWORD, LIST_KEY);
            const tableName = String(target.listId);
            for (let i = 1; i <= 51; i += 1) {
                await createRecord(page, target, { title: `qa row ${String(i).padStart(2, '0')}` });
            }

            await page.goto(`/admin/pages/${FORM_KEYWORD}`);
            await waitUntilSettled(page);
            await waitForPageDetails(page);
            await expandTree(page);
            await openDataConfig(page, CONTAINER);
            await expect(page.getByText('No data sources configured. Click "Add Data Source" to get started.')).toBeVisible();
            await shots.take('data-config-modal', 'desktop', 'empty source');

            await page.getByRole('button', { name: 'Add Data Source' }).click();
            const modal = page.getByRole('dialog');
            await modal.getByLabel('Scope').fill(`qa_scope_${RUN}`);
            await pickCombobox(page, 'Table Name', new RegExp(tableName));
            await pickCombobox(page, 'Return', 'All Records');
            const limit = modal.getByLabel(/Limit/);
            await limit.click();
            await limit.fill('20');
            await limit.blur();
            await expect(limit).toHaveValue('20');
            await pickCombobox(page, 'Time range', 'Last week');
            await expect(modal.getByRole('combobox', { name: 'Column' })).toBeVisible();
            await modal.getByRole('button', { name: 'Condition' }).click();
            // TipTap stores the hint as data-placeholder, not as a placeholder attribute.
            const valueBox = modal.locator('[contenteditable="true"]').last();
            await valueBox.click({ timeout: 15_000 });
            await valueBox.pressSequentially('{{system.user_id}}');
            await page.keyboard.press('Escape');
            await expect(valueBox).toContainText('system.user_id');
            await expect(limit).toHaveValue('20');
            await expect(modal.getByText('Preview', { exact: true })).toBeVisible();
            await expect(modal.getByText('Preparing preview...')).toBeHidden({ timeout: 20_000 });
            await expect(limit).toHaveValue('20');
            await shots.take('data-config-modal', 'desktop', 'filled');
            await limit.blur();
            await modal.getByRole('button', { name: 'Save Configuration' }).click();
            await expect(page.getByRole('dialog')).toBeHidden({ timeout: 90_000 });

            const patched = await page.evaluate(
                async ({ table, label }) => {
                    const read = await fetch(`/api/admin/data/tables/${encodeURIComponent(table)}/columns`, {
                        credentials: 'same-origin',
                    });
                    const body = (await read.json()) as { data?: { columns?: Array<{ fieldKey: string | null; standard?: boolean }> } };
                    const columns = body.data?.columns ?? [];
                    const fieldKey = columns.find((col) => col.fieldKey === 'title')?.fieldKey
                        ?? columns.find((col) => col.standard !== true && typeof col.fieldKey === 'string' && col.fieldKey !== '')?.fieldKey
                        ?? null;
                    const token = document.cookie.split('; ').find((c) => c.startsWith('tpfwb_csrf='))?.slice(11);
                    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
                    if (token) headers['X-CSRF-Token'] = token;
                    const res = await fetch(`/api/admin/data/tables/${encodeURIComponent(table)}/columns/display-name`, {
                        method: 'PATCH',
                        credentials: 'same-origin',
                        headers,
                        body: JSON.stringify({ fieldKey, displayName: label }),
                    });
                    return { status: res.status, fieldKey };
                },
                { table: tableName, label: LONG_LABEL },
            );
            expect(patched.status, 'rename column display name').toBeLessThan(400);

            await openDataConfig(page, CONTAINER);
            await pickCombobox(page, /: field$/, new RegExp(LONG_LABEL));
            await shots.take('data-config-modal', 'desktop', 'long column names');

            const limitAgain = page.getByRole('dialog').getByLabel(/Limit/);
            await limitAgain.click();
            await limitAgain.fill('');
            await limitAgain.blur();
            await page.getByRole('dialog').getByRole('button', { name: 'Save Configuration' }).click();
            await expect(page.getByText('A complete read needs a limit from 1 to 1000.')).toBeVisible();
            await shots.take('data-config-modal', 'desktop', 'refusal');
            await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();
            await expect(page.getByRole('dialog')).toBeHidden();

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
            await page.getByRole('option', { name: new RegExp(`${LIST_SECTION}|${tableName}`) }).first().click();
            await page.keyboard.press('Escape');
            await page.getByRole('button', { name: 'Apply Filters' }).click();
            await expect(page.getByText('No data tables selected')).toHaveCount(0, { timeout: 20_000 });
            const accordion = page.getByRole('button', { name: new RegExp(`${LIST_SECTION}|${tableName}|Data config list`, 'i') }).first();
            await accordion.click();
            const includeTest = page.getByRole('switch', { name: 'Include test participants' });
            if (!(await includeTest.isChecked())) {
                await includeTest.click();
            }
            await expect(page.getByText(/Showing 1–25 of /).first()).toBeVisible({ timeout: 30_000 });
            await expect(page.getByText(/of 51 records/).first()).toBeVisible();
            await shots.take('data-table-grid', 'desktop', 'page 1 of 3');
            await page.locator('.mantine-Pagination-control').filter({ hasText: /^3$/ }).first().click();
            await expect(page.getByText(/Showing 51–51 of 51 records/).first()).toBeVisible({ timeout: 20_000 });
            await shots.take('data-table-grid', 'desktop', 'last page');

            emptyPageId = await createPage(page, EMPTY_KEYWORD);
            await waitForPageDetails(page);
            await expandTree(page);
            await addSection(page, 'entry-form-list', EMPTY_SECTION, null);
            await fillBothLanguages(page, 'Title', 'Empty list');
            await page.getByRole('textbox', { name: 'List name', exact: true }).fill(EMPTY_KEY);
            saved = await saveSection(page);
            expect(saved.status, `save empty list: ${saved.text}`).toBe(200);
            await addSection(page, 'text-input', 'dcb-empty-title', EMPTY_SECTION);
            await fillBothLanguages(page, 'Label', 'Title');
            await page.getByRole('textbox', { name: 'Name', exact: true }).fill('title');
            saved = await saveSection(page);
            expect(saved.status, `save empty title: ${saved.text}`).toBe(200);
            await publishPage(page, emptyPageId);
            await openAccess(page, emptyPageId);
            const emptyTarget = await listTarget(page, EMPTY_KEYWORD, EMPTY_KEY);
            await createRecord(page, emptyTarget, { title: 'qa one' });
            const { rows } = await listRows(page, emptyTarget);
            expect(rows.length).toBeGreaterThan(0);
            for (const row of rows) {
                const removed = await apiDelete(page, '/api/forms/delete', {
                    record_id: row.record_id,
                    page_id: emptyTarget.pageId,
                    section_id: emptyTarget.listId,
                    expected_version: row.version,
                });
                expect(removed.status, `delete ${row.record_id}`).toBeLessThan(400);
            }

            await page.goto('/admin/data');
            await expect(page.getByRole('heading', { name: 'Data Management' })).toBeVisible({ timeout: 20_000 });
            await waitUntilSettled(page);
            const emptyTables = page.getByRole('combobox', { name: 'Data tables' });
            try {
                await expect(emptyTables).toBeEnabled({ timeout: 45_000 });
            } catch {
                await page.reload();
                await waitUntilSettled(page);
                await expect(emptyTables).toBeEnabled({ timeout: 90_000 });
            }
            await emptyTables.click();
            await page.getByRole('option', { name: new RegExp(`${EMPTY_SECTION}|${emptyTarget.listId}`) }).first().click();
            await page.keyboard.press('Escape');
            await page.getByRole('button', { name: 'Apply Filters' }).click();
            const emptyAccordion = page.getByRole('button', { name: new RegExp(`${EMPTY_SECTION}|${emptyTarget.listId}|Empty list`, 'i') }).first();
            await emptyAccordion.click();
            const includeEmpty = page.getByRole('switch', { name: 'Include test participants' });
            if (!(await includeEmpty.isChecked())) {
                await includeEmpty.click();
            }
            await expect(page.getByText('No records found')).toBeVisible({ timeout: 20_000 });
            await shots.take('data-table-grid', 'desktop', 'empty table');
        } finally {
            if (emptyPageId !== null) {
                await apiDelete(page, `/api/admin/pages/${emptyPageId}`, undefined);
            }
            if (formPageId !== null) {
                await apiDelete(page, `/api/admin/pages/${formPageId}`, undefined);
            }
        }
    });
});
