/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * Golden journey (web): a form sent again after a lost answer is stored once,
 * and a second tab of a one-record form keeps the typed values.
 *
 * Requires a prepared QA stack and the admin persona.
 */
import type { Browser, BrowserContext, Page } from '@playwright/test';
import { qaEnv } from '../utils/env';
import { apiDelete, apiGet, waitUntilSettled } from '../utils/formList';
import { loginAs } from '../utils/loginAs';
import { expect, pageShots, test } from '../utils/shots';
import { adminCreds, isAdminConfigured } from '../utils/targets';

const admin = adminCreds();
const visitor = qaEnv();
const SUFFIX = Date.now().toString(36);
const LOG_KEYWORD = `qa_e2e_form_resend_log_${SUFFIX}`;
const RECORD_KEYWORD = `qa_e2e_form_resend_record_${SUFFIX}`;
const FIELD = 'note';
const SAVE = /^(Save|Send|Speichern|Senden)$/i;
const SAVE_OR_UPDATE = /^(Save|Update|Send|Speichern|Aktualisieren|Senden)$/i;
const RECORD_EXISTS =
    /You already have an entry here, saved on another device or in another tab\. Your input is kept\. Save again to change that entry\.|Sie haben hier bereits einen Eintrag, der auf einem anderen Gerät oder in einem anderen Tab gespeichert wurde\. Ihre Eingaben bleiben erhalten\. Speichern Sie noch einmal, um diesen Eintrag zu ändern\./;

function noteField(page: Page) {
    return page.getByRole('textbox', { name: 'Note' });
}

async function fillBothLanguages(page: Page, label: string, text: string): Promise<void> {
    const box = page.getByRole('textbox', { name: label, exact: true });
    const container = box.locator('xpath=ancestor::*[.//button[contains(@aria-label,"English")]][1]');
    await container.getByRole('button', { name: /Deutsch/ }).click();
    await box.fill(text);
    await container.getByRole('button', { name: /English/ }).click();
    await box.fill(text);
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
    await expect(page.getByRole('heading', { level: 3, name })).toBeVisible({ timeout: 30_000 });
}

async function saveSection(page: Page): Promise<void> {
    const [response] = await Promise.all([
        page.waitForResponse(
            (candidate) =>
                candidate.request().method() === 'PUT' && /\/admin\/pages\/\d+\/sections\/\d+$/.test(candidate.url()),
        ),
        page.getByRole('button', { name: 'Save', exact: true }).first().click(),
    ]);
    expect(response.status(), `save the section: ${await response.text()}`).toBe(200);
    await waitUntilSettled(page);
}

async function createPage(page: Page, keyword: string): Promise<number> {
    await page.goto('/admin/pages');
    await waitUntilSettled(page);
    await page.getByRole('button', { name: /create page/i }).first().click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('textbox', { name: 'Keyword' }).fill(keyword);
    await dialog.getByRole('button', { name: 'Next' }).click();
    await dialog.getByRole('combobox', { name: 'Additional access groups' }).click();
    await page.getByRole('option', { name: 'subject' }).click();
    await page.keyboard.press('Escape');
    await dialog.getByRole('button', { name: 'Next' }).click();
    await dialog.getByRole('button', { name: 'Next' }).click();
    const [response] = await Promise.all([
        page.waitForResponse(
            (candidate) => candidate.request().method() === 'POST' && /\/admin\/pages$/.test(candidate.url()),
        ),
        dialog.getByRole('button', { name: 'Create Page' }).click(),
    ]);
    expect(response.status(), `create ${keyword}`).toBe(201);
    const id = ((await response.json()) as { data?: { id?: number } }).data?.id;
    expect(id, 'page id').toEqual(expect.any(Number));
    await page.waitForURL(`**/admin/pages/${keyword}`);
    return id as number;
}

async function publishPage(page: Page, pageId: number): Promise<void> {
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
        return { status: res.status, text: await res.text() };
    }, pageId);
    expect(published.status, `publish ${pageId}: ${published.text}`).toBeLessThan(400);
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

async function authorForm(
    page: Page,
    keyword: string,
    style: 'form-log' | 'form-record',
    sectionName: string,
): Promise<{ pageId: number; sectionId: number }> {
    const pageId = await createPage(page, keyword);
    await addSection(page, style, sectionName, null);
    await saveSection(page);
    await addSection(page, 'text-input', `${sectionName}-note`, sectionName);
    await fillBothLanguages(page, 'Label', 'Note');
    await page.getByRole('textbox', { name: 'Name', exact: true }).fill(FIELD);
    await saveSection(page);
    await publishPage(page, pageId);

    const sections = await apiGet(page, `/api/admin/pages/${pageId}/sections`);
    let sectionId = findFormSection(sections.json, style, sectionName);
    if (sectionId === null) {
        const listed = await apiGet(page, `/api/admin/pages/${pageId}`);
        sectionId = findFormSection(listed.json, style, sectionName);
    }
    expect(sectionId, `form section id of ${keyword}`).toEqual(expect.any(Number));
    return { pageId, sectionId: sectionId as number };
}

async function tableRows(page: Page, tableName: string): Promise<Array<Record<string, unknown>>> {
    const listed = await apiGet(page, `/api/admin/data?table_name=${encodeURIComponent(tableName)}&page_size=100`);
    expect(listed.status, `list ${tableName}: ${JSON.stringify(listed.json)}`).toBe(200);
    const envelope = listed.json as { data?: { rows?: Array<Record<string, unknown>> } };
    return envelope.data?.rows ?? [];
}

async function recordVersion(page: Page, tableName: string, row: Record<string, unknown>): Promise<number> {
    const fromRow = Number(row.version ?? row._version ?? 0);
    if (fromRow > 0) return fromRow;
    const recordId = Number(row.record_id);
    const history = await apiGet(
        page,
        `/api/admin/data/tables/${encodeURIComponent(tableName)}/records/${recordId}/history`,
    );
    expect(history.status, `history ${recordId}: ${JSON.stringify(history.json)}`).toBe(200);
    return Number((history.json as { data?: { current_version?: number } }).data?.current_version ?? 0);
}

function rowHolds(row: Record<string, unknown>, value: string): boolean {
    return JSON.stringify(row).includes(value);
}

async function signInVisitor(browser: Browser): Promise<{ context: BrowserContext; page: Page }> {
    const context = await browser.newContext({
        baseURL: visitor.baseUrl,
        locale: 'en-GB',
        viewport: { width: 1440, height: 900 },
    });
    const page = await context.newPage();
    await loginAs(page, visitor.email, visitor.password, visitor.loginKeyword);
    return { context, page };
}

test.describe('golden: a resent form is stored once', () => {
    test.skip(
        !isAdminConfigured(),
        'Set QA_ADMIN_EMAIL + QA_ADMIN_PASSWORD (and run a QA stack) to execute the form resend E2E.',
    );

    test('a resent form is stored once', async ({ browser }) => {
        test.setTimeout(240_000);
        const adminContext = await browser.newContext({
            baseURL: visitor.baseUrl,
            locale: 'en-GB',
            viewport: { width: 1440, height: 900 },
        });
        const adminPage = await adminContext.newPage();
        await loginAs(adminPage, admin.email, admin.password, admin.loginKeyword);
        const made = await authorForm(adminPage, LOG_KEYWORD, 'form-log', 'qa-resend-log');

        const visitorSession = await signInVisitor(browser);
        const shots = pageShots(visitorSession.page);
        try {
            let first = true;
            await visitorSession.page.route(/\/api\/forms\/submit(?:\?|$)/, async (route) => {
                if (first && route.request().method() === 'POST') {
                    first = false;
                    await route.fetch();
                    await route.abort('failed');
                    return;
                }
                await route.continue();
            });

            await visitorSession.page.goto(`/${LOG_KEYWORD}`);
            await waitUntilSettled(visitorSession.page);
            const typed = `qa-resend-${SUFFIX}`;
            await noteField(visitorSession.page).fill(typed);
            await visitorSession.page.getByRole('button', { name: SAVE }).click();
            await expect(visitorSession.page.getByRole('alert')).toBeVisible({ timeout: 20_000 });

            const second = visitorSession.page.waitForResponse(
                (candidate) =>
                    candidate.request().method() === 'POST' &&
                    candidate.url().includes('/api/forms/submit') &&
                    candidate.status() < 400,
            );
            await visitorSession.page.getByRole('button', { name: SAVE }).click();
            await second;

            const rows = await tableRows(adminPage, String(made.sectionId));
            expect(rows, 'one stored record').toHaveLength(1);
            expect(rowHolds(rows[0] ?? {}, typed), `stored value ${JSON.stringify(rows[0])}`).toBe(true);
            await shots.take('form-resend', 'desktop', 'log-stored-once');
        } finally {
            await visitorSession.context.close();
            await adminPage.goto('/admin/pages');
            await apiDelete(adminPage, `/api/admin/pages/${made.pageId}`, undefined);
            await adminContext.close();
        }
    });

    test('a second tab keeps the typed values', async ({ browser }) => {
        test.setTimeout(240_000);
        const adminContext = await browser.newContext({
            baseURL: visitor.baseUrl,
            locale: 'en-GB',
            viewport: { width: 1440, height: 900 },
        });
        const adminPage = await adminContext.newPage();
        await loginAs(adminPage, admin.email, admin.password, admin.loginKeyword);
        const made = await authorForm(adminPage, RECORD_KEYWORD, 'form-record', 'qa-resend-record');

        const visitorContext = await browser.newContext({
            baseURL: visitor.baseUrl,
            locale: 'en-GB',
            viewport: { width: 1440, height: 900 },
        });
        const first = await visitorContext.newPage();
        await loginAs(first, visitor.email, visitor.password, visitor.loginKeyword);
        const second = await visitorContext.newPage();
        const shots = pageShots(second);
        try {
            await first.goto(`/${RECORD_KEYWORD}`);
            await waitUntilSettled(first);
            await second.goto(`/${RECORD_KEYWORD}`);
            await waitUntilSettled(second);

            const firstSaved = first.waitForResponse(
                (candidate) =>
                    candidate.request().method() === 'POST' &&
                    candidate.url().includes('/api/forms/submit') &&
                    candidate.status() < 400,
            );
            await noteField(first).fill(`qa-first-${SUFFIX}`);
            await first.getByRole('button', { name: SAVE }).click();
            await firstSaved;

            const typed = `qa-second-${SUFFIX}`;
            await noteField(second).fill(typed);
            await second.getByRole('button', { name: SAVE_OR_UPDATE }).click();
            await expect(second.getByText(RECORD_EXISTS)).toBeVisible({ timeout: 20_000 });
            await expect(noteField(second)).toHaveValue(typed);
            await shots.take('form-resend', 'desktop', 'already-have-an-entry');
            await shots.take('form-resend', 'phone', 'already-have-an-entry');

            const updated = second.waitForResponse(
                (candidate) =>
                    (candidate.request().method() === 'PUT' || candidate.request().method() === 'POST') &&
                    (candidate.url().includes('/api/forms/update') || candidate.url().includes('/api/forms/submit')) &&
                    candidate.status() < 400,
            );
            await second.getByRole('button', { name: SAVE_OR_UPDATE }).click();
            await updated;

            const rows = await tableRows(adminPage, String(made.sectionId));
            expect(rows, 'one stored record').toHaveLength(1);
            const row = rows[0] ?? {};
            expect(rowHolds(row, typed), `second value stored: ${JSON.stringify(row)}`).toBe(true);
            expect(await recordVersion(adminPage, String(made.sectionId), row)).toBe(2);
        } finally {
            await visitorContext.close();
            await adminPage.goto('/admin/pages');
            await apiDelete(adminPage, `/api/admin/pages/${made.pageId}`, undefined);
            await adminContext.close();
        }
    });
});
