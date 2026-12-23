/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * Helpers of the entry-list golden specs (`e2e/golden/form-list.spec.ts`).
 *
 * The pages and personas are the backend QA fixtures
 * (`QaFormListFixture`, `QaBaselineFixture`, seeded by `composer test:reset-db`);
 * every value is env-driven with the fixture's canonical default, like
 * `env.ts`. Records are created and removed through the same BFF endpoints the
 * pages use (`/api/forms/submit`, `/api/forms/delete`, `/api/lists/{id}/state`),
 * with the CSRF double-submit header the BFF demands, so a spec can set up many
 * rows quickly without a second write path.
 *
 * The calls are made by the page itself (`fetch` in the page, same origin, the
 * browser's own cookies): the cookies of the BFF are `Secure`, and Playwright's
 * separate request client does not send a `Secure` cookie to `http://127.0.0.1`.
 */
import { expect, type Locator, type Page, type Request } from '@playwright/test';

export interface IQaPersona {
    email: string;
    password: string;
}

export interface IFormListQaEnv {
    loginKeyword: string;
    /** Private page with the `entries` list (modal) and the `tasks` list (page). */
    entriesKeyword: string;
    /** Public page with the read-only `events` data view. */
    eventsKeyword: string;
    /** Private page with the `wide` (modal) and `widepage` (page) lists: 24 inputs, very long labels. */
    wideKeyword: string;
    /** `subject` group member; owns the records the spec creates. */
    user: IQaPersona;
    /** `subject` group member; sees none of the user's records. */
    editor: IQaPersona;
    /** Authenticated but in no group: may not open the private page. */
    guest: IQaPersona;
}

export function formListEnv(): IFormListQaEnv {
    const password = process.env.QA_USER_PASSWORD ?? 'QaPassw0rd!2026';
    return {
        loginKeyword: process.env.QA_LOGIN_KEYWORD ?? 'login',
        entriesKeyword: process.env.QA_LIST_PAGE_KEYWORD ?? 'qa-entries',
        eventsKeyword: process.env.QA_EVENTS_PAGE_KEYWORD ?? 'qa-events',
        wideKeyword: process.env.QA_WIDE_PAGE_KEYWORD ?? 'qa-wide',
        user: { email: process.env.QA_USER_EMAIL ?? 'qa.user@tpfwb.test', password },
        editor: { email: process.env.QA_LIST_EDITOR_EMAIL ?? 'qa.editor@tpfwb.test', password: process.env.QA_LIST_EDITOR_PASSWORD ?? password },
        guest: { email: process.env.QA_LIST_GUEST_EMAIL ?? 'qa.guest@tpfwb.test', password: process.env.QA_LIST_GUEST_PASSWORD ?? password },
    };
}

/**
 * Every record one run creates carries this tag in its title. A rerun on the
 * same database never meets the records of an earlier run, and a spec removes
 * only what carries its own tag.
 */
export function runTag(): string {
    return `qa-e2e-${Date.now().toString(36)}`;
}

/** The root element of one list on the page. */
export function listRoot(page: Page, key: string): Locator {
    return page.locator(`[data-form-list="${key}"]`);
}

/** Where a list lives: its page, its section, and the form section id (the list itself for entry-form-list). */
export interface IListTarget {
    key: string;
    pageId: number;
    listId: number;
    formId: number | null;
}

interface IListRow {
    record_id: string;
    version: number;
    values: Record<string, unknown>;
}

interface IApiResult {
    status: number;
    json: unknown;
}

/** `fetch` from inside the page: same origin, the browser's cookies, JSON in and out. */
type THttpVerb = 'GET' | 'POST' | 'PUT' | 'DELETE';

/**
 * A draft write of a page (live-sync contract C8): `/api/admin/pages/<id>` and everything below it,
 * except the lock routes. The server refuses it (`400 page_version_required`) without `X-Page-Version`,
 * the draft version the write is based on.
 */
const DRAFT_WRITE_PATH = /^\/api\/admin\/pages\/(\d+)(\/(?!lock(?:\/|$))[^?]*)?(\?.*)?$/;

/** The draft version a write to `path` is based on (`data.draft_version` of the page), or `null` when it is no draft write. */
async function draftVersionFor(page: Page, path: string): Promise<number | null> {
    const match = DRAFT_WRITE_PATH.exec(path);
    if (!match) {
        return null;
    }
    const version = dataOf(await browserFetch(page, 'GET', `/api/admin/pages/${match[1]}`)).draft_version;
    return typeof version === 'number' ? version : null;
}

async function browserFetch(page: Page, method: THttpVerb, path: string, data?: unknown): Promise<IApiResult> {
    const draftVersion = method === 'GET' ? null : await draftVersionFor(page, path);
    return page.evaluate(
        async ({ method: verb, path: url, data: body, draftVersion: version }) => {
            const headers: Record<string, string> = {};
            const readToken = () => document.cookie.split('; ').find((cookie) => cookie.startsWith('tpfwb_csrf='))?.slice('tpfwb_csrf='.length);
            if (verb !== 'GET') {
                let token = readToken();
                if (!token) {
                    await fetch('/api/csrf', { credentials: 'same-origin' });
                    token = readToken();
                }
                if (token) {
                    headers['X-CSRF-Token'] = token;
                }
                headers['Content-Type'] = 'application/json';
                if (version !== null) {
                    headers['X-Page-Version'] = String(version);
                }
            }
            const response = await fetch(url, {
                method: verb,
                headers,
                credentials: 'same-origin',
                body: body === undefined ? undefined : JSON.stringify(body),
            });
            let json: unknown = null;
            try {
                json = await response.json();
            } catch {
                json = null;
            }
            return { status: response.status, json };
        },
        { method, path, data, draftVersion },
    );
}

export async function apiGet(page: Page, path: string): Promise<IApiResult> {
    return browserFetch(page, 'GET', path);
}

export async function apiPost(page: Page, path: string, data: unknown): Promise<IApiResult> {
    return browserFetch(page, 'POST', path, data);
}

export async function apiPut(page: Page, path: string, data: unknown): Promise<IApiResult> {
    return browserFetch(page, 'PUT', path, data);
}

export async function apiDelete(page: Page, path: string, data: unknown): Promise<IApiResult> {
    return browserFetch(page, 'DELETE', path, data);
}

/** The server-rendered HTML of a page as the signed-in (or anonymous) visitor of `page` receives it. */
export async function fetchHtml(page: Page, path: string): Promise<string> {
    return page.evaluate(async (url) => (await fetch(url, { credentials: 'same-origin' })).text(), path);
}

function dataOf(result: IApiResult): Record<string, unknown> {
    const json = result.json as { data?: unknown } | null;
    return (json?.data ?? {}) as Record<string, unknown>;
}

interface ISectionNode {
    id: number;
    style_name: string;
    list_key?: { content?: string } | null;
    children?: ISectionNode[];
}

/** Find a list in the payload of a page. An entry-form-list is its own form (`formId = listId`). */
export async function listTarget(page: Page, keyword: string, key: string): Promise<IListTarget> {
    const result = await apiGet(page, `/api/pages/by-keyword/${encodeURIComponent(keyword)}`);
    expect(result.status, `GET page ${keyword}`).toBe(200);
    const payload = dataOf(result).page as { id: number; sections: ISectionNode[] };

    const find = (nodes: ISectionNode[]): ISectionNode | null => {
        for (const node of nodes) {
            if ((node.style_name === 'entry-form-list' || node.style_name === 'data-view') && node.list_key?.content === key) {
                return node;
            }
            const inner = find(node.children ?? []);
            if (inner !== null) {
                return inner;
            }
        }
        return null;
    };
    const list = find(payload.sections);
    expect(list, `list "${key}" on page ${keyword}`).not.toBeNull();
    const listNode = list as ISectionNode;
    // One model: the list writes as itself. A data-view has no form.
    const formId = listNode.style_name === 'entry-form-list' ? listNode.id : null;

    return { key, pageId: payload.id, listId: listNode.id, formId };
}

/** The rows of a list as the server returns them, optionally narrowed by a search term. */
export async function listRows(page: Page, target: IListTarget, search = '', pageNumber = 1): Promise<{ rows: IListRow[]; total: number }> {
    const query = new URLSearchParams({ page_id: String(target.pageId) });
    if (search !== '') {
        query.set(`${target.key}.q`, search);
    }
    if (pageNumber > 1) {
        query.set(`${target.key}.page`, String(pageNumber));
    }
    const result = await apiGet(page, `/api/lists/${target.listId}/state?${query.toString()}`);
    expect(result.status, `GET list state of ${target.key}`).toBe(200);
    const state = dataOf(result) as { rows?: IListRow[]; pagination?: { total?: number } };
    return { rows: state.rows ?? [], total: state.pagination?.total ?? 0 };
}

/** Create one record through the form endpoint of an entry list. */
export async function createRecord(page: Page, target: IListTarget, fields: Record<string, string>): Promise<void> {
    expect(target.formId, `list ${target.key} has a form`).not.toBeNull();
    const result = await apiPost(page, '/api/forms/submit', { page_id: target.pageId, section_id: target.formId, form_data: fields });
    expect(result.status, `create a record in ${target.key}: ${JSON.stringify(result.json)}`).toBeLessThan(400);
}

/** Delete every record of a list whose cells carry the tag (the spec's own records). */
export async function deleteTagged(page: Page, target: IListTarget, tag: string): Promise<void> {
    for (let round = 0; round < 10; round++) {
        const { rows } = await listRows(page, target, tag);
        if (rows.length === 0) {
            return;
        }
        for (const row of rows) {
            const result = await apiDelete(page, '/api/forms/delete', {
                record_id: row.record_id,
                page_id: target.pageId,
                section_id: target.listId,
                expected_version: row.version,
            });
            expect(result.status, `delete record ${row.record_id}: ${JSON.stringify(result.json)}`).toBeLessThan(400);
        }
    }
}

/**
 * Wait until React has attached to `target`. The server-rendered button is
 * visible before its click handler exists; a click in that window does nothing.
 *
 * Read the fiber from a page evaluate on the element handle. Locator.evaluate
 * can stay false on a hydrated Add entry for the whole wait.
 */
export async function waitUntilHydrated(target: Locator, timeoutMs = 45_000): Promise<void> {
    const page = target.page();
    await expect
        .poll(
            async () => {
                const handle = await target.elementHandle();
                if (handle === null) {
                    return false;
                }
                try {
                    return await page.evaluate(
                        (element) =>
                            Object.getOwnPropertyNames(element).some(
                                (key) => key.startsWith('__reactFiber') || key.startsWith('__reactProps'),
                            ),
                        handle,
                    );
                } finally {
                    await handle.dispose();
                }
            },
            { timeout: timeoutMs },
        )
        .toBe(true);
}

/**
 * Open the create form of a list. A click that lands before React has the
 * handler does nothing; keep clicking until the form is on screen.
 */
export async function clickAddEntry(page: Page, list: Locator): Promise<void> {
    const add = list.getByRole('button', { name: /Add entry|Eintrag hinzufügen/i });
    // The dialog's accessible name follows the account language (Add entry / Eintrag hinzufügen).
    const opened = page
        .getByTestId('form-list-record-form')
        .or(page.getByTestId('form-list-record-page'))
        .or(page.getByRole('dialog', { name: /Add entry|Eintrag hinzufügen/i }))
        .or(page.getByRole('dialog'));
    await expect(add).toBeVisible();
    const createOpen = /[?&][^=]+\.mode=create(?:&|$)/;
    const deadline = Date.now() + 90_000;
    let reloaded = false;
    while (Date.now() < deadline) {
        if (await opened.first().isVisible().catch(() => false)) {
            return;
        }
        await expect(add).toBeVisible({ timeout: 8_000 }).catch(() => undefined);
        // A click before React owns Add entry does nothing. On a loaded stack
        // that wait can outlast the first mount; one reload starts it again.
        const hydrated = await waitUntilHydrated(add, 15_000).then(() => true).catch(() => false);
        if (!hydrated) {
            if (!reloaded) {
                await page.reload();
                await waitUntilSettled(page);
                reloaded = true;
            }
            continue;
        }
        await add.click();
        try {
            await expect
                .poll(async () => createOpen.test(page.url()) || (await opened.first().isVisible().catch(() => false)), {
                    timeout: 8_000,
                })
                .toBe(true);
            await expect(opened.first()).toBeVisible({ timeout: 15_000 });
            return;
        } catch {
            // The create form can still be drawing after the click; try again.
        }
    }
    await expect(opened.first()).toBeVisible({ timeout: 30_000 });
}

/** Count the requests a page makes that match a URL pattern (and, optionally, a method). */
export function watchRequests(page: Page, pattern: RegExp, method?: string): { count: () => number; urls: () => string[] } {
    const urls: string[] = [];
    page.on('request', (request) => {
        if (pattern.test(request.url()) && (method === undefined || request.method() === method)) {
            urls.push(request.url());
        }
    });
    return { count: () => urls.length, urls: () => [...urls] };
}

/** The page itself must never scroll sideways; a wide table scrolls inside its own container. */
export async function expectNoPageOverflow(page: Page, label: string): Promise<void> {
    const sizes = await page.evaluate(() => ({
        scroll: document.documentElement.scrollWidth,
        client: document.documentElement.clientWidth,
    }));
    expect(sizes.scroll, `${label}: the page is ${sizes.scroll}px wide in a ${sizes.client}px window`).toBeLessThanOrEqual(sizes.client);
}

/**
 * Wait until the page has finished reading itself.
 *
 * The first load after signing in draws the page and then re-reads it in the account's own language
 * a moment later (page content, navigation, the list state); whatever is open at that moment is drawn
 * again. A browser test that types into a form in that window would lose its input, as a very fast
 * person would. The page is settled when the requests that read it have been quiet for a while.
 *
 * `hydrationFloorMs`: a just-opened page can be quiet before React starts its reads, so with no read
 * seen the helper waits at least this long. Pass 0 for a page already in use (a screenshot), where no
 * read is expected and the floor would only add its full length.
 */
export async function waitUntilSettled(page: Page, quietMs = 1200, timeoutMs = 30_000, hydrationFloorMs = 3_000): Promise<void> {
    // `/api/auth/events` and `/api/plugins/events` are long-lived SSE streams.
    // Playwright marks them finished only when the stream closes, so watching
    // them would keep every settle at its full timeout.
    const reads = /\/api\/(pages|navigation|auth\/user-data|lists\/|plugins\/manifest|lookups|texts)/;
    let pending = 0;
    let finishedReads = 0;
    const startedAt = Date.now();
    let lastActivity = startedAt;
    const started = (request: Request) => {
        if (reads.test(request.url())) {
            pending += 1;
            lastActivity = Date.now();
        }
    };
    const finished = (request: Request) => {
        if (reads.test(request.url())) {
            pending = Math.max(0, pending - 1);
            finishedReads += 1;
            lastActivity = Date.now();
        }
    };
    page.on('request', started);
    page.on('requestfinished', finished);
    page.on('requestfailed', finished);
    try {
        const deadline = Date.now() + timeoutMs;
        while (Date.now() < deadline) {
            const quiet = pending === 0 && Date.now() - lastActivity >= quietMs;
            // A just-opened page can be quiet before React hydrates and starts its
            // reads. Settling then lets a click or a fill land on an empty shell.
            const hydrationStarted = finishedReads > 0 || Date.now() - startedAt >= hydrationFloorMs;
            if (quiet && hydrationStarted) {
                const add = page.getByRole('button', { name: 'Add entry' }).first();
                if (await add.count()) {
                    await add.waitFor({ state: 'visible', timeout: 5_000 }).catch(() => undefined);
                }
                return;
            }
            await page.waitForTimeout(100);
        }
    } finally {
        page.off('request', started);
        page.off('requestfinished', finished);
        page.off('requestfailed', finished);
    }
}
