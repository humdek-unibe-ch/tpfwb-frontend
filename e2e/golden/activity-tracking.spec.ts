/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * Participant activity setup, real clicks, activity log and CSV export (P12-A3, P12-A4).
 *
 * Creates two `qa_act_*` pages so the setup search finds exactly those rows, marks
 * clicks on the first, walks them as `qa.user`, then asserts the log and CSV.
 */
import type { Page } from '@playwright/test';
import { waitUntilSettled } from '../utils/formList';
import { gotoLogin, submitLogin } from '../utils/loginAs';
import { runId } from '../utils/runId';
import { expect, pageShots, test } from '../utils/shots';
import { adminCreds, isAdminConfigured } from '../utils/targets';
import { qaEnv, isQaConfigured } from '../utils/env';
import { pageAddress } from '../utils/pageEditor';

const RUN = runId();
const PAGE_A = `qa_act_a_${RUN}`.slice(0, 48);
const PAGE_B = `qa_act_b_${RUN}`.slice(0, 48);
const CSV_HEADER =
    'event_id,user_public_id,kind,client_type,client_version,page_keyword,page_ref,section_id,started_at,ended_at,visible_ms,job_id,is_test';

async function signIn(page: Page, email: string, password: string, loginKeyword: string): Promise<void> {
    await gotoLogin(page, loginKeyword);
    await waitUntilSettled(page);
    await submitLogin(page, email, password, loginKeyword);
    await waitUntilSettled(page);
}

async function createPage(page: Page, keyword: string): Promise<number> {
    await page.goto('/admin/pages');
    await waitUntilSettled(page);
    await page.getByRole('button', { name: /create page/i }).click();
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
    expect(id).toEqual(expect.any(Number));
    await page.waitForURL(pageAddress(keyword));
    return id as number;
}

async function addButtonAndMarkClicks(page: Page, pageId: number): Promise<number> {
    return page.evaluate(async (id) => {
        const csrf = document.cookie.split('; ').find((c) => c.startsWith('tpfwb_csrf='))?.slice(11);
        const headers = (version?: number): Record<string, string> => {
            const h: Record<string, string> = { 'Content-Type': 'application/json' };
            if (csrf) h['X-CSRF-Token'] = csrf;
            if (typeof version === 'number') h['X-Page-Version'] = String(version);
            return h;
        };
        const readVersion = async (): Promise<number> => {
            const read = await fetch(`/api/admin/pages/${id}`, { credentials: 'same-origin' });
            const body = (await read.json()) as { data?: { draft_version?: number } };
            return body.data?.draft_version ?? 1;
        };
        const styles = await fetch('/api/admin/styles', { credentials: 'same-origin' });
        const styleList = (await styles.json()) as {
            data?: Array<{ styles?: Array<{ id: number; name?: string }> } | { id: number; name?: string }>;
        };
        let styleId: number | null = null;
        for (const group of styleList.data ?? []) {
            const nested = (group as { styles?: Array<{ id: number; name?: string }> }).styles;
            if (Array.isArray(nested)) {
                for (const s of nested) {
                    if (/^button$/i.test(s.name ?? '') || /button/i.test(s.name ?? '')) {
                        styleId = s.id;
                        break;
                    }
                }
            } else if (/button/i.test((group as { name?: string }).name ?? '')) {
                styleId = (group as { id: number }).id;
            }
            if (styleId !== null) break;
        }
        if (styleId === null) {
            // Fall back to the first style that can carry track_clicks (any content style).
            for (const group of styleList.data ?? []) {
                const nested = (group as { styles?: Array<{ id: number; name?: string }> }).styles;
                const first = nested?.[0];
                if (first) {
                    styleId = first.id;
                    break;
                }
            }
        }
        if (styleId === null) throw new Error('no style for section');
        let version = await readVersion();
        const created = await fetch(`/api/admin/pages/${id}/sections/create`, {
            method: 'POST',
            credentials: 'same-origin',
            headers: headers(version),
            body: JSON.stringify({ styleId, position: 10, name: 'qa_act_button' }),
        });
        if (created.status >= 400) throw new Error(`create section ${created.status} ${await created.text()}`);
        const sectionId = ((await created.json()) as { data?: { id?: number } }).data?.id;
        if (!sectionId) throw new Error('section id missing');
        version = await readVersion();
        const detail = await fetch(`/api/admin/pages/${id}/sections/${sectionId}`, {
            credentials: 'same-origin',
        });
        const detailBody = await detail.json();
        const findField = (node: unknown): number | null => {
            if (Array.isArray(node)) {
                for (const item of node) {
                    const found = findField(item);
                    if (found !== null) return found;
                }
                return null;
            }
            if (!node || typeof node !== 'object') return null;
            const record = node as Record<string, unknown>;
            if (record.name === 'track_clicks' && typeof record.id === 'number') return record.id;
            for (const value of Object.values(record)) {
                const found = findField(value);
                if (found !== null) return found;
            }
            return null;
        };
        const trackField = findField(detailBody);
        if (!trackField) throw new Error('track_clicks field missing');
        const saved = await fetch(`/api/admin/pages/${id}/sections/${sectionId}`, {
            method: 'PUT',
            credentials: 'same-origin',
            headers: headers(version),
            body: JSON.stringify({
                contentFields: [],
                propertyFields: [{ fieldId: trackField, value: 1 }],
            }),
        });
        if (saved.status >= 400) throw new Error(`track_clicks ${saved.status} ${await saved.text()}`);
        version = await readVersion();
        const published = await fetch(`/api/admin/pages/${id}/versions/publish`, {
            method: 'POST',
            credentials: 'same-origin',
            headers: headers(version),
            body: '{}',
        });
        if (published.status >= 400) throw new Error(`publish ${published.status} ${await published.text()}`);
        await fetch(`/api/admin/pages/${id}/lock`, { method: 'DELETE', credentials: 'same-origin', headers: headers() });
        return sectionId;
    }, pageId);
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

test.describe('golden: activity tracking', () => {
    test.skip(
        !isAdminConfigured() || !isQaConfigured(),
        'Set QA_ADMIN_* and QA_USER_* (and run a QA stack) for the activity journey.',
    );

    test('setup, real clicks, log and CSV', async ({ page, browser }) => {
        test.setTimeout(300_000);
        const admin = adminCreds();
        const user = qaEnv();
        const shots = pageShots(page);

        await signIn(page, admin.email, admin.password, admin.loginKeyword);

        const pageAId = await createPage(page, PAGE_A);
        await publishPage(page, pageAId);
        const pageBId = await createPage(page, PAGE_B);
        await publishPage(page, pageBId);
        const sectionId = await addButtonAndMarkClicks(page, pageAId);
        expect(sectionId).toBeGreaterThan(0);

        await page.goto('/admin/activity');
        await expect(page.getByRole('heading', { name: 'Participant activity' })).toBeVisible({
            timeout: 30_000,
        });
        await expect(page.getByText('Set this up before your study starts')).toBeVisible();
        await shots.take('activity-setup', 'desktop', 'off-warning');
        await shots.take('activity-setup', 'phone', 'off-warning');

        await page.getByRole('checkbox', { name: /Record participant activity/i }).check();
        await page.getByRole('checkbox', { name: /Time on pages/i }).check();
        await page.getByRole('checkbox', { name: /Clicks on marked sections/i }).check();
        await page.getByRole('radio', { name: /All signed-in users/i }).check();
        await page.getByRole('radio', { name: /Always on for them/i }).check();
        await page.getByRole('radio', { name: /Only the ticked pages/i }).check();
        // Shared QA DB keeps pages from earlier runs; clear then tick only this run's two.
        await page.getByLabel(/Search pages/i).fill('');
        await page.getByRole('button', { name: 'Untick all shown', exact: true }).click();
        await page.getByLabel(/Search pages/i).fill(RUN);
        await page.getByRole('button', { name: 'Tick all shown', exact: true }).click();
        await expect(page.getByText(/2 page\(s\) ticked/i)).toBeVisible();
        await page.getByRole('button', { name: /^Save$/i }).first().click();
        await expect(page.getByText(/Activity settings saved|saved/i).first()).toBeVisible({
            timeout: 15_000,
        });
        await shots.take('activity-setup', 'desktop', 'on-ticked');

        const participantContext = await browser.newContext();
        const participant = await participantContext.newPage();
        const pShots = pageShots(participant);
        const ingestStatuses: number[] = [];
        participant.on('response', (res) => {
            if (res.request().method() === 'POST' && /\/api\/activity\/events/.test(res.url())) {
                ingestStatuses.push(res.status());
            }
        });
        await signIn(participant, user.email, user.password, user.loginKeyword);

        await participant.goto(`/${PAGE_A}`);
        await waitUntilSettled(participant);
        const policy = await participant.evaluate(async (keyword) => {
            const userRes = await fetch('/api/auth/user-data', { credentials: 'same-origin' });
            const userBody = (await userRes.json()) as {
                data?: { activity?: { tracked?: boolean; kinds?: { page_view?: boolean; click?: boolean } } };
            };
            const pageRes = await fetch(`/api/pages/by-keyword/${encodeURIComponent(keyword)}`, {
                credentials: 'same-origin',
            });
            const pageBody = (await pageRes.json()) as {
                data?: { activity?: { track?: boolean; page_ref?: string } };
            };
            return {
                userStatus: userRes.status,
                activity: userBody.data?.activity ?? null,
                pageStatus: pageRes.status,
                pageActivity: pageBody.data?.activity ?? null,
            };
        }, PAGE_A);
        expect(policy.activity?.tracked, `participant activity: ${JSON.stringify(policy)}`).toBe(true);
        expect(policy.activity?.kinds?.page_view, `kinds: ${JSON.stringify(policy)}`).toBe(true);
        expect(policy.pageActivity?.track, `page activity: ${JSON.stringify(policy)}`).toBe(true);

        await participant.waitForTimeout(3000);
        await participant.locator(`#section-${sectionId}`).click({ force: true });
        await participant.goto(`/${PAGE_B}`);
        await waitUntilSettled(participant);
        await participant.waitForTimeout(2000);
        await pShots.take('activity-profile', 'desktop', 'after-visit');

        // Leave the tracked pages, then force-flush any leftover queue with CSRF
        // (pagehide keepalive should also send; this covers races with close).
        await participant.goto('/');
        await waitUntilSettled(participant);
        const leftover = await participant.evaluate(async () => {
            const key = 'tpfwb.activity.queue';
            const raw = sessionStorage.getItem(key);
            const events = raw ? (JSON.parse(raw) as unknown[]) : [];
            if (!Array.isArray(events) || events.length === 0) {
                return { queued: 0, status: 204, body: 'already-flushed' };
            }
            const csrf = document.cookie
                .split('; ')
                .map((p) => p.trim())
                .find((p) => p.startsWith('tpfwb_csrf'))
                ?.split('=')
                .slice(1)
                .join('=');
            const headers: Record<string, string> = {
                'Content-Type': 'application/json',
                'X-Client-Type': 'web',
            };
            if (csrf) headers['X-CSRF-Token'] = decodeURIComponent(csrf);
            const res = await fetch('/api/activity/events', {
                method: 'POST',
                credentials: 'same-origin',
                headers,
                body: JSON.stringify({ events }),
            });
            const body = await res.text();
            if (res.ok) sessionStorage.removeItem(key);
            return { queued: events.length, status: res.status, body: body.slice(0, 800) };
        });
        expect(
            leftover.status,
            `leftover ingest: queued=${leftover.queued} body=${leftover.body}; prior=${ingestStatuses.join(',')}`,
        ).toBeLessThan(300);
        await participantContext.close();

        const userData = await page.evaluate(async () => {
            const res = await fetch('/api/auth/user-data', { credentials: 'same-origin' });
            return res.json();
        });
        // Resolve participant id via admin users search
        const userId = await page.evaluate(async (email) => {
            const res = await fetch(`/api/admin/users?search=${encodeURIComponent(email)}&page_size=20`, {
                credentials: 'same-origin',
            });
            const body = (await res.json()) as {
                data?: { users?: Array<{ id: number; email?: string }>; items?: Array<{ id: number; email?: string }> };
            };
            const list = body.data?.users ?? body.data?.items ?? [];
            const match = list.find((u) => u.email === email);
            return match?.id ?? null;
        }, user.email);
        expect(userId, 'participant user id').not.toBeNull();
        void userData;

        await page.goto('/admin/activity/events');
        await expect(page.getByRole('heading', { name: 'Activity log' })).toBeVisible({ timeout: 30_000 });
        await page.getByLabel(/User id/i).fill(String(userId));
        await page.getByRole('button', { name: /Apply|Filter|Search/i }).first().click().catch(async () => {
            // Some layouts apply on blur; force a reload of events by re-navigating with query.
            await page.goto(`/admin/activity/events`);
            await page.getByLabel(/User id/i).fill(String(userId));
            const apply = page.getByRole('button', { name: /Apply/i });
            if (await apply.count()) await apply.click();
        });
        await waitUntilSettled(page);

        // Poll the API for events (tracker flush is every 30s; pagehide should have sent).
        const events = await page.evaluate(async (id) => {
            for (let i = 0; i < 12; i += 1) {
                const res = await fetch(`/api/admin/activity/events?user_id=${id}&page_size=50`, {
                    credentials: 'same-origin',
                });
                const body = (await res.json()) as {
                    data?: { events?: Array<{ kind: string; client_type: string; visible_ms: number | null }> };
                };
                const list = body.data?.events ?? [];
                if (list.filter((e) => e.kind === 'page_view').length >= 2 && list.some((e) => e.kind === 'click')) {
                    return list;
                }
                await new Promise((r) => setTimeout(r, 5000));
            }
            const res = await fetch(`/api/admin/activity/events?user_id=${id}&page_size=50`, {
                credentials: 'same-origin',
            });
            const body = (await res.json()) as { data?: { events?: unknown[] } };
            return body.data?.events ?? [];
        }, userId);

        const views = (events as Array<{ kind: string; client_type: string; visible_ms: number | null }>).filter(
            (e) => e.kind === 'page_view',
        );
        const clicks = (events as Array<{ kind: string }>).filter((e) => e.kind === 'click');
        expect(views.length, `page_views: ${JSON.stringify(events)}`).toBeGreaterThanOrEqual(2);
        expect(clicks.length, `clicks: ${JSON.stringify(events)}`).toBeGreaterThanOrEqual(1);
        for (const view of views.slice(0, 2)) {
            expect(view.client_type).toBe('web');
            expect(view.visible_ms ?? 0).toBeGreaterThanOrEqual(2000);
        }
        await shots.take('activity-log', 'desktop', 'with-events');

        const exportHref = await page.getByRole('link', { name: 'Export CSV' }).first().getAttribute('href');
        expect(exportHref).toBeTruthy();
        const csv = await page.evaluate(async (href) => {
            const res = await fetch(href!, { credentials: 'same-origin' });
            return res.text();
        }, exportHref);
        const lines = csv.trim().split(/\r?\n/);
        expect(lines[0]).toBe(CSV_HEADER);
        expect(lines.length - 1).toBeGreaterThanOrEqual(3);

        await page.goto(`/admin/users/${userId}/timeline`).catch(() => undefined);
        if (page.url().includes('/timeline')) {
            await waitUntilSettled(page);
            await shots.take('activity-timeline', 'desktop', 'with-activity');
        }
    });
});
