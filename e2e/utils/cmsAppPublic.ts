/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * Helpers for the CMS-apps public journeys (P7): import a template with sample
 * records, open the public pages, and clean up.
 */
import { expect, type Page } from '@playwright/test';
import { cmsAppsE2eEnv, removeCmsApp, waitForAdminButton, type ICmsAppsE2eEnv } from './cmsApps';
import { apiPut, waitUntilSettled } from './formList';

export interface IImportedPage {
    keyword: string;
    page_id: number;
}

export interface ITemplateWalk {
    /** Gallery card title prefix (dialog "Use this template"). */
    cardTitle: RegExp;
    /** Template id used in the app slug (`…-{slug}`). */
    slug: string;
    /** Public list path after the route prefix (for example `/news`). */
    listPath: string;
    /** English marker that must appear on the public list. */
    listMarker: string;
    /** English body / answer / bio fragment on the detail or opened item. */
    bodyMarker: string;
    /** When set, open `/listPath/{id}` and check this not-found text at `/listPath/<unknown public id>` (the page is in English). */
    notFound?: RegExp;
    /** FAQ: open the question accordion instead of a detail link. */
    accordion?: boolean;
}

export const CMS_APP_TEMPLATES: readonly ITemplateWalk[] = [
    {
        cardTitle: /^News/i,
        slug: 'news',
        listPath: '/news',
        listMarker: 'New study platform goes live',
        bodyMarker: 'redesigned participant portal is live',
        notFound: /This article is not available\./,
    },
    {
        cardTitle: /^Team members/i,
        slug: 'team-members',
        listPath: '/team-members',
        listMarker: 'Ada Lovelace',
        bodyMarker: 'analytical engine',
        notFound: /This profile is not available\./,
    },
    {
        cardTitle: /^FAQ/i,
        slug: 'faq',
        listPath: '/faq',
        listMarker: 'How do I reset my password?',
        bodyMarker: 'Forgot password',
        accordion: true,
    },
    {
        cardTitle: /^Events/i,
        slug: 'events',
        listPath: '/events',
        listMarker: 'Study kickoff webinar',
        bodyMarker: 'one-hour introduction',
        notFound: /This event is not available\./,
    },
    {
        cardTitle: /^Contact directory/i,
        slug: 'contact-directory',
        listPath: '/contacts',
        listMarker: 'Nora Keller',
        bodyMarker: 'Study Coordination',
    },
    {
        cardTitle: /^Testimonials/i,
        slug: 'testimonials',
        listPath: '/testimonials',
        listMarker: 'Lena Baumann',
        bodyMarker: 'weekly check-ins take me two minutes',
    },
];

/** Unique prefixes for one public-journey run (avoids clashing with the management specs). */
export function publicAppsEnv(suffix: string = `p${Date.now().toString(36)}`): ICmsAppsE2eEnv {
    return cmsAppsE2eEnv(suffix);
}

export function appSlugFor(env: ICmsAppsE2eEnv, templateSlug: string): string {
    return env.keywordPrefix.replace(/_+$/, '').toLowerCase().replace(/[^a-z0-9]+/g, '-') + `-${templateSlug}`;
}

/** Import one gallery template with sample records and open its public pages. */
export async function importTemplate(
    page: Page,
    env: ICmsAppsE2eEnv,
    template: ITemplateWalk,
): Promise<IImportedPage[]> {
    await page.goto('/admin/cms-apps');
    await waitUntilSettled(page);
    const importTemplateButton = await waitForAdminButton(page, 'Import template');
    // After a long serial suite the CMS Apps shell can stick on Loading…; reload once.
    const loading = page.getByText('Loading…');
    const loadingGone = await loading.waitFor({ state: 'hidden', timeout: 30_000 }).then(() => true).catch(() => false);
    if (!loadingGone) {
        await page.reload({ waitUntil: 'domcontentloaded' });
        await waitUntilSettled(page);
        await loading.waitFor({ state: 'hidden', timeout: 90_000 }).catch(() => undefined);
    }
    await importTemplateButton.click();
    const dialog = page.getByRole('dialog').filter({ hasText: 'Page export / import' });
    await expect(dialog).toBeVisible({ timeout: 15_000 });

    const card = dialog.locator('div').filter({ hasText: template.cardTitle }).first();
    await expect(card).toBeVisible({ timeout: 20_000 });
    await card.getByRole('button', { name: /use this template/i }).click();

    await dialog.getByLabel('Keyword prefix').fill(env.keywordPrefix);
    await dialog.getByLabel('Route prefix').fill(env.routePrefix);
    const sample = dialog.getByLabel('Import sample records');
    if (!(await sample.isChecked())) {
        await sample.check();
    }

    await dialog.getByRole('button', { name: /^validate$/i }).click();
    await expect(dialog.getByText('Bundle is valid')).toBeVisible({ timeout: 30_000 });

    const [response] = await Promise.all([
        page.waitForResponse(
            (res) =>
                res.request().method() === 'POST' &&
                res.url().includes('/admin/pages/import') &&
                !res.url().includes('/validate'),
        ),
        dialog.getByRole('button', { name: /^import$/i }).click(),
    ]);
    expect(response.status(), `import ${template.slug}: ${await response.text().catch(() => '')}`).toBeLessThan(400);
    const body = (await response.json()) as { data?: { created?: IImportedPage[] } };
    const imported = body.data?.created ?? [];
    expect(imported.length, `imported pages for ${template.slug}`).toBeGreaterThan(0);

    for (const entry of imported) {
        if (/cms/i.test(entry.keyword)) {
            continue;
        }
        const opened = await apiPut(page, `/api/admin/pages/${entry.page_id}`, {
            pageData: { openAccess: true },
            fields: [],
        });
        expect(opened.status, `open_access ${entry.keyword}: ${JSON.stringify(opened.json)}`).toBeLessThan(400);
    }

    await expect(page.getByText(/pages imported/i)).toBeVisible({ timeout: 20_000 });
    await expect(dialog).toBeHidden({ timeout: 20_000 });
    await waitUntilSettled(page);
    return imported;
}

export async function cleanupImported(
    page: Page,
    env: ICmsAppsE2eEnv,
    templateSlug: string,
    imported: IImportedPage[],
): Promise<void> {
    await page.goto('/admin/cms-apps');
    await removeCmsApp(
        page,
        appSlugFor(env, templateSlug),
        imported.map((entry) => entry.page_id),
    );
}
