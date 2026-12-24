/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * Golden journey (web admin): the built-in texts.
 *
 *   - the System texts screen (`/admin/system-texts`): grouped by area; a key with built-in English and German,
 *     a German override, the reset back to built-in; a long text (a mail body); a reader without
 *     `admin.text.update` (read only); the history of the overrides and a save over another tab's change refused
 *     with `409 text_changed`, then reloaded;
 *   - the configuration editor: the mail texts in place on `tpfwb-mail-config` (English, a German override, a body
 *     without its required link placeholder refused by the server) and the "Mobile app texts" cards of
 *     `tpfwb-mobile-config`;
 *   - the Translations screen: units of every kind and a restricted editor's list.
 *
 * Personas of `QaBaselineFixture`: `qa.admin` and the read-only persona of `admin.text.read`
 * (`qa.read.text@tpfwb.test`). Every override the journey writes is reset at its end.
 */
import type { Locator, Page } from '@playwright/test';
import { personaPassword, readPersonaEmail } from '../utils/access';
import { apiDelete, apiGet, apiPost, formListEnv, listRoot, waitUntilSettled } from '../utils/formList';
import { gotoLogin, loginAs, submitLogin } from '../utils/loginAs';
import { setLanguage } from '../utils/cmsApps';
import { runId } from '../utils/runId';
import { expect, pageShots, SHOT_SIZES, shotName, test, type IPageShots, type TShotSize } from '../utils/shots';
import { adminCreds, isAdminConfigured } from '../utils/targets';
import fs from 'node:fs';
import path from 'node:path';

const SHIPPED_ENGLISH_ONLY = 'web.form_list.add';
const LONG_TEXT = 'mail.confirm.body';
const GERMAN_OVERRIDE = 'Eintrag anlegen (QA)';

/**
 * Sign in once the login page has read itself: its first user-data answer (401) deletes the auth cookie, and a sign-in
 * sent before that answer arrives loses its fresh cookie (see `e2e/auth/authenticated-redirects.spec.ts`).
 */
async function signIn(page: Page, email: string, password: string): Promise<void> {
    const loginKeyword = adminCreds().loginKeyword;
    await gotoLogin(page, loginKeyword);
    await waitUntilSettled(page);
    await submitLogin(page, email, password, loginKeyword);
    await waitUntilSettled(page);
}

async function signInAdmin(page: Page): Promise<void> {
    const admin = adminCreds();
    await signIn(page, admin.email, admin.password);
}

async function signInTextReader(page: Page): Promise<void> {
    await signIn(page, readPersonaEmail('admin.text.read'), personaPassword());
}

async function takeBoth(shots: IPageShots, checkId: string, state: string): Promise<void> {
    await shots.take(checkId, 'desktop', state);
    await shots.take(checkId, 'phone', state);
}

/** Choose the editing language by its locale among the language buttons of `scope`. */
async function editIn(scope: Page | Locator, locale: string): Promise<void> {
    await scope.getByRole('button', { name: new RegExp(`^Edit .*\\(${locale}\\)`) }).first().click();
}

function entry(page: Page, key: string): Locator {
    return page.getByTestId(`system-text-${key}`);
}

async function openSystemTexts(page: Page): Promise<void> {
    await page.goto('/admin/system-texts');
    await expect(page.getByRole('heading', { name: 'System texts' })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText(/^\d+ of \d+ texts$/)).toBeVisible({ timeout: 30_000 });
    await waitUntilSettled(page);
}

async function search(page: Page, text: string): Promise<void> {
    await page.getByRole('textbox', { name: 'Search system texts' }).fill(text);
}

async function saveTexts(page: Page, button: Locator): Promise<void> {
    const saved = page.waitForResponse(
        (response) => response.url().includes('/admin/texts/system') && response.request().method() === 'PUT',
    );
    await button.click();
    await saved;
    await waitUntilSettled(page);
}

/** The filter card of a list screen starts folded: open it with the Filters button when it is closed. */
async function openFilters(page: Page): Promise<void> {
    const toggle = page.getByRole('button', { name: /^Filters/ });
    if ((await toggle.getAttribute('aria-expanded')) === 'false') {
        await toggle.click();
    }
}

/** Set the Translations filters (each one given) and apply them. */
async function filterTranslations(
    page: Page,
    filters: { language?: RegExp; kind?: string; status?: 'Missing' | 'All' },
): Promise<void> {
    await openFilters(page);
    if (filters.language) {
        await page.getByRole('combobox', { name: 'Language', exact: true }).click();
        await page.getByRole('option', { name: filters.language }).click();
    }
    if (filters.kind) {
        await page.getByTestId('filter-kind').click();
        await page.getByRole('option', { name: filters.kind, exact: true }).click();
    }
    if (filters.status) {
        await page.getByRole('combobox', { name: 'Status', exact: true }).click();
        await page.getByRole('option', { name: filters.status, exact: true }).click();
    }
    await page.getByRole('button', { name: 'Apply Filters' }).click();
    await waitUntilSettled(page);
}

test.describe('golden: system texts', () => {
    test.skip(!isAdminConfigured(), 'Set QA_ADMIN_EMAIL + QA_ADMIN_PASSWORD (and run a QA stack) to execute the system texts E2E.');
    test.describe.configure({ mode: 'serial' });

    test('an admin overrides a built-in text in German and resets it', async ({ page }) => {
        const shots = pageShots(page);
        await signInAdmin(page);
        await openSystemTexts(page);
        for (const area of ['server', 'web', 'mobile', 'mail']) {
            await expect(page.getByTestId(`system-texts-area-${area}`)).toBeVisible();
        }
        await takeBoth(shots, 'system-texts', 'grouped-by-area');

        await search(page, SHIPPED_ENGLISH_ONLY);
        const item = entry(page, SHIPPED_ENGLISH_ONLY);
        await editIn(page, 'en-GB');
        await expect(item.getByTestId('system-text-source')).toHaveText(/Built-in/);
        await takeBoth(shots, 'system-texts', 'english-shipped');

        await editIn(page, 'de-CH');
        await expect(item.getByTestId('system-text-source')).toHaveText('Built-in');
        await takeBoth(shots, 'system-texts', 'german-built-in');

        await item.getByRole('textbox', { name: SHIPPED_ENGLISH_ONLY }).fill(GERMAN_OVERRIDE);
        await expect(item.getByTestId('system-text-source')).toHaveText('Not saved');
        await saveTexts(page, page.getByRole('button', { name: 'Save 1 change' }));
        await expect(item.getByTestId('system-text-source')).toHaveText('Changed');
        await expect(item.getByRole('textbox', { name: SHIPPED_ENGLISH_ONLY })).toHaveValue(GERMAN_OVERRIDE);
        await takeBoth(shots, 'system-texts', 'german-override');

        await item.getByRole('button', { name: `Reset ${SHIPPED_ENGLISH_ONLY} to built-in` }).click();
        await saveTexts(page, page.getByRole('button', { name: 'Save 1 change' }));
        await expect(item.getByTestId('system-text-source')).toHaveText('Built-in');
        await expect(item.getByRole('textbox', { name: SHIPPED_ENGLISH_ONLY })).toHaveValue('');
        await takeBoth(shots, 'system-texts', 'after-reset');

        await search(page, LONG_TEXT);
        await expect(entry(page, LONG_TEXT)).toBeVisible();
        await expect(entry(page, LONG_TEXT).getByText('Must keep: {{system.special.activation_link}}')).toBeVisible();
        await takeBoth(shots, 'system-texts', 'long-text');
    });

    test('an admin sees the history and a stale save is refused', async ({ page, browser }) => {
        test.setTimeout(150_000);
        const shots = pageShots(page);
        const id = runId('stale');
        const key = 'mail.confirm.subject';
        const startedAt = Math.floor(Date.now() / 1000) * 1000;
        await signInAdmin(page);
        await openSystemTexts(page);
        await search(page, key);
        await editIn(page, 'en-GB');
        const item = entry(page, key);
        const input = item.getByRole('textbox').first();
        await input.fill(`Please confirm your account (${id} first)`);
        await saveTexts(page, page.getByRole('button', { name: 'Save 1 change' }));
        await expect(item.getByTestId('system-text-source')).toHaveText('Changed');

        const historyRead = page.waitForResponse(
            (response) => response.url().includes('/admin/texts/system/history') && response.request().method() === 'GET',
        );
        await page.getByRole('button', { name: 'History of system texts' }).click();
        const history = (await (await historyRead).json()) as { data: { items: Array<{ created_at: string }> } };
        expect(history.data.items.length).toBeGreaterThan(0);
        expect(Date.parse(history.data.items[0].created_at)).toBeGreaterThanOrEqual(startedAt);
        const modal = page.getByTestId('revision-history-modal');
        await expect(modal.getByTestId('revision-row').first()).toBeVisible();
        await takeBoth(shots, 'system-texts', 'history');
        await page.getByRole('button').filter({ hasText: /^Close$/ }).click();
        await expect(modal).toBeHidden();

        const otherText = `Please confirm your account (${id} other tab)`;
        const context = await browser.newContext({ baseURL: page.url().replace(/\/admin\/.*$/, '') });
        try {
            const other = await context.newPage();
            await signInAdmin(other);
            await openSystemTexts(other);
            await search(other, key);
            await editIn(other, 'en-GB');
            await entry(other, key).getByRole('textbox').first().fill(otherText);
            await saveTexts(other, other.getByRole('button', { name: 'Save 1 change' }));
            await expect(entry(other, key).getByTestId('system-text-source')).toHaveText('Changed');
        } finally {
            await context.close();
        }

        await input.fill(`Please confirm your account (${id} second)`);
        await saveTexts(page, page.getByRole('button', { name: 'Save 1 change' }));
        await expect(page.getByRole('alert').filter({ hasText: 'Someone else changed these texts since you opened them.' })).toBeVisible();
        await expect(input).toHaveValue(`Please confirm your account (${id} second)`);
        await takeBoth(shots, 'system-texts', 'conflict');

        await page.getByRole('button', { name: 'Reload texts' }).click();
        await expect(input).toHaveValue(otherText);
        await expect(page.getByRole('button', { name: 'Reload texts' })).toHaveCount(0);
        await takeBoth(shots, 'system-texts', 'reloaded');

        await item.getByRole('button', { name: /to built-in$/ }).click();
        await saveTexts(page, page.getByRole('button', { name: 'Save 1 change' }));
        await expect(item.getByTestId('system-text-source')).not.toHaveText('Changed');
    });

    test('a reader without admin.text.update sees the texts read only', async ({ page }) => {
        const shots = pageShots(page);
        await signInTextReader(page);
        await openSystemTexts(page);
        await expect(page.getByText('You may read the system texts; changing them needs the right to update system texts.')).toBeVisible();
        await expect(page.getByRole('button', { name: /^Save/ })).toHaveCount(0);

        await search(page, SHIPPED_ENGLISH_ONLY);
        const item = entry(page, SHIPPED_ENGLISH_ONLY);
        await expect(item.getByRole('textbox', { name: SHIPPED_ENGLISH_ONLY })).toBeDisabled();
        await expect(item.getByRole('button', { name: /to built-in$/ })).toHaveCount(0);
        await takeBoth(shots, 'system-texts', 'read-only');
    });

    test('the configuration editor shows the mail texts in place and refuses a body without its link', async ({ page }) => {
        const shots = pageShots(page);
        await signInAdmin(page);
        await page.goto('/admin/pages/tpfwb-mail-config');
        const panel = page.getByTestId('config-system-texts');
        await expect(panel.getByRole('heading', { name: 'Mail texts' })).toBeVisible({ timeout: 30_000 });
        await waitUntilSettled(page);
        const confirm = panel.getByTestId('config-text-group-mail.confirm.');
        await editIn(panel, 'en-GB');
        await confirm.scrollIntoViewIfNeeded();
        await shots.take('config-mail-texts', 'desktop', 'english');

        await editIn(panel, 'de-CH');
        const subject = entry(page, 'mail.confirm.subject');
        await subject.getByRole('textbox').first().fill('Bitte bestätigen Sie Ihr QA-Konto');
        await saveTexts(page, panel.getByRole('button', { name: 'Save texts' }));
        await expect(subject.getByTestId('system-text-source')).toHaveText('Changed');
        await shots.take('config-mail-texts', 'desktop', 'german-override');

        const body = entry(page, 'mail.confirm.body');
        const editor = body.getByRole('textbox').first();
        await editor.click();
        await page.keyboard.press('Control+A');
        await page.keyboard.type('Bitte bestätigen Sie Ihr Konto.');
        await saveTexts(page, panel.getByRole('button', { name: 'Save texts' }));
        await expect(body.getByTestId('text-entry-error')).toContainText('system.special.activation_link');
        await body.scrollIntoViewIfNeeded();
        await shots.take('config-mail-texts', 'desktop', 'body-without-link-refused');

        await body.getByRole('button', { name: /to built-in$/ }).click();
        await subject.getByRole('button', { name: /to built-in$/ }).click();
        await saveTexts(page, panel.getByRole('button', { name: 'Save texts' }));
        await expect(subject.getByTestId('system-text-source')).not.toHaveText('Changed');

        await page.goto('/admin/pages/tpfwb-mobile-config');
        const mobile = page.getByTestId('config-system-texts');
        await expect(mobile.getByRole('heading', { name: 'Mobile app texts' })).toBeVisible({ timeout: 30_000 });
        await expect(mobile.getByTestId('config-text-group-mobile.update_required.').getByRole('textbox')).toHaveCount(5);
        await expect(mobile.getByTestId('config-text-group-mobile.update_available.').getByRole('textbox')).toHaveCount(4);
        await shots.take('config-mobile-texts', 'desktop', 'english');
    });

    test('the Translations screen lists every kind and a restricted editor sees only system and global units', async ({ page, browser }) => {
        // Two sign-ins, every kind of unit and pictures at two sizes: about 60 s on a Windows run.
        test.setTimeout(150_000);
        const shots = pageShots(page);
        await signInAdmin(page);
        await page.goto('/admin/translations');
        await waitUntilSettled(page);
        await openFilters(page);
        await expect(page.getByTestId('filter-kind')).toBeVisible({ timeout: 30_000 });
        await filterTranslations(page, { status: 'All' });
        await expect(page.getByTestId('translation-entry-list')).toBeVisible();
        await shots.take('translations', 'desktop', 'all-kinds');

        await page.getByTestId('filter-kind').click();
        for (const kind of ['Sections', 'Menus', 'System texts', 'Global values']) {
            await expect(page.getByRole('option', { name: kind, exact: true })).toBeVisible();
        }
        await page.keyboard.press('Escape');
        await filterTranslations(page, { kind: 'Sections', status: 'All' });
        await expect(page.getByTestId('translation-entry-list')).toBeVisible();
        await shots.take('translations', 'desktop', 'sections-units');
        // The QA menus link pages without labels of their own, so the Menus kind has no unit there
        await filterTranslations(page, { kind: 'Menus', status: 'All' });
        await shots.take('translations', 'desktop', 'menus-units');
        await filterTranslations(page, { language: /: system and global texts$/, kind: 'System texts', status: 'All' });
        await expect(page.getByTestId('translation-entry-list')).toBeVisible();
        await page.getByTestId('translation-entry-list').getByRole('button').first().click();
        await expect(page.getByTestId('translation-save-and-next')).toBeVisible();
        await shots.take('translations', 'desktop', 'system-text-in-default-language');

        const context = await browser.newContext({ baseURL: page.url().replace(/\/admin\/.*$/, '') });
        const reader = await context.newPage();
        const readerShots = pageShots(reader);
        try {
            await signInTextReader(reader);
            await reader.goto('/admin/translations');
            await waitUntilSettled(reader);
            await openFilters(reader);
            await expect(reader.getByTestId('filter-kind')).toBeVisible({ timeout: 30_000 });
            await filterTranslations(reader, { language: /: system and global texts$/, status: 'All' });
            await expect(reader.getByTestId('translation-entry-list')).toBeVisible();
            await expect(reader.getByRole('button', { name: 'Import' })).toHaveCount(0);
            await readerShots.take('translations', 'desktop', 'restricted-editor');
        } finally {
            await context.close();
        }
    });
});

/**
 * A German visitor on a `qa_` entry list: empty list labels come from the system texts,
 * a select cell shows the German option label, and the header search with no hits stays German.
 */
const VISITOR_ENV = formListEnv();
const VISITOR_SUFFIX = Date.now().toString(36);
const VISITOR_KEYWORD = `qa_e2e_texts_${VISITOR_SUFFIX}`;
const VISITOR_PATH = `/${VISITOR_KEYWORD}`;
const VISITOR_LIST_KEY = 'qa_texts';
const VISITOR_LIST_SECTION = 'qa-texts-list';
const VISITOR_TITLE_INPUT = 'qa-texts-title';
const VISITOR_STATUS_INPUT = 'qa-texts-status';
const VISITOR_TITLE = `qa-e2e-texts-${VISITOR_SUFFIX}`;
const ENGLISH_VISITOR = ['Search the site', 'No results', 'Content language', 'Add entry', 'Export CSV', 'Nothing changed.', 'Updated by', 'Created by', 'via form', 'Felds', 'entries, ', 'Logout', 'Profile'] as const;

async function visitorEditIn(page: Page, language: 'Deutsch' | 'English'): Promise<void> {
    await page.getByRole('button', { name: new RegExp(`^Edit ${language}`) }).first().click();
}

function visitorTextEntry(page: Page, name: string): Locator {
    return page.getByTestId(`text-entry-${name}`);
}

async function visitorOpenSection(page: Page, name: string): Promise<void> {
    await page.getByRole('link', { name: new RegExp(`${name} `) }).first().click();
    await expect(page.getByRole('heading', { level: 3, name })).toBeVisible();
}

async function visitorExpandTree(page: Page): Promise<void> {
    const expand = page.getByRole('button', { name: 'Expand all' });
    if ((await expand.count()) > 0) {
        await expand.click();
    }
}

async function visitorSaveSection(page: Page): Promise<void> {
    const [response] = await Promise.all([
        page.waitForResponse(
            (candidate) => candidate.request().method() === 'PUT' && /\/admin\/pages\/\d+\/sections\/\d+$/.test(candidate.url()),
            { timeout: 20_000 },
        ),
        page.getByRole('button', { name: 'Save', exact: true }).first().click(),
    ]);
    expect(response.status(), `save the section: ${await response.text()}`).toBe(200);
    await waitUntilSettled(page);
}

async function visitorAddSection(page: Page, style: string, name: string, parent: string | null): Promise<void> {
    if (parent === null) {
        await page.getByRole('button', { name: 'Add Section' }).first().click();
    } else {
        await page.getByRole('link', { name: new RegExp(`${parent} `) }).first().click();
        await expect(page.getByRole('heading', { level: 3, name: parent })).toBeVisible();
        const addNear = page.getByRole('button', { name: `Add a section near ${parent}` });
        await addNear.hover();
        await addNear.click();
        await page.getByRole('menuitem', { name: 'Add child' }).click();
    }
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('textbox', { name: 'Search styles' }).fill(style);
    await dialog.getByText(style, { exact: true }).first().click();
    await dialog.getByRole('textbox', { name: 'Section Name (Optional)' }).fill(name);
    await dialog.getByRole('button', { name: 'Add Section' }).click();
    await expect(page.getByRole('heading', { level: 3, name })).toBeVisible({ timeout: 20_000 });
}

async function visitorFillBoth(page: Page, label: string, text: string): Promise<void> {
    const box = page.getByRole('textbox', { name: label, exact: true });
    const container = box.locator('xpath=ancestor::*[.//button[contains(@aria-label,"English")]][1]');
    await container.getByRole('button', { name: /Deutsch/ }).click();
    await box.fill(text);
    await container.getByRole('button', { name: /English/ }).click();
    await box.fill(text);
}

async function visitorCreatePage(page: Page): Promise<number> {
    await page.goto('/admin/pages');
    await page.getByRole('button', { name: /create page/i }).first().click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('textbox', { name: 'Keyword' }).fill(VISITOR_KEYWORD);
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
    expect(response.status(), 'create the page').toBe(201);
    const id = ((await response.json()) as { data?: { id?: number } }).data?.id;
    expect(id, 'the new page has an id').toEqual(expect.any(Number));
    await page.waitForURL(`**/admin/pages/${VISITOR_KEYWORD}`);
    return id as number;
}

async function chooseVisitorLanguage(page: Page, prefix: 'DE' | 'EN'): Promise<void> {
    await page.getByRole('button', { name: /^[A-Z]{2} (Select language \(current: |Sprache wählen \(aktuell: )/ }).first().click();
    await page.getByRole('menuitem', { name: new RegExp(`^${prefix}`) }).first().click();
    await waitUntilSettled(page);
}

async function assertNoEnglishVisitor(page: Page): Promise<void> {
    const text = await page.locator('body').innerText();
    for (const english of ENGLISH_VISITOR) {
        expect(text, `the German page still shows "${english}"`).not.toContain(english);
    }
}

async function openHeaderSearchMiss(page: Page): Promise<void> {
    const box = page.getByLabel('Website durchsuchen');
    const toggle = page.getByRole('button', { name: 'Suchen' });
    // Desktop mounts the field; phone mounts a Suchen button. After a resize neither may be ready yet.
    await expect.poll(async () => (await box.first().isVisible().catch(() => false)) || (await toggle.first().isVisible().catch(() => false)), { timeout: 20_000 }).toBe(true);
    if (!(await box.first().isVisible().catch(() => false))) {
        await toggle.first().click();
    }
    await expect(box.first()).toBeVisible({ timeout: 20_000 });
    await box.first().fill('zzznomatchxyz');
    await expect(page.getByRole('paragraph').filter({ hasText: 'Keine Ergebnisse' })).toBeVisible({ timeout: 15_000 });
}

test.describe('golden: a German visitor reads the built-in list and search texts', () => {
    test.skip(!isAdminConfigured(), 'Set QA_ADMIN_EMAIL + QA_ADMIN_PASSWORD (and run a QA stack) to execute the visitor texts golden E2E.');
    test.describe.configure({ mode: 'serial' });

    let pageId: number | null = null;

    test.afterAll(async ({ browser }) => {
        if (pageId === null) return;
        const context = await browser.newContext();
        const page = await context.newPage();
        try {
            await signInAdmin(page);
            await page.goto('/admin/pages');
            const removed = await apiDelete(page, `/api/admin/pages/${pageId}`, undefined);
            expect([200, 204, 404], `delete the visitor texts page: ${JSON.stringify(removed.json)}`).toContain(removed.status);
        } finally {
            await context.close();
        }
    });

    test('an author publishes a list with a German option label and empty built-in labels', async ({ page }) => {
        test.setTimeout(240_000);
        await page.setViewportSize({ width: 1440, height: 900 });
        await signInAdmin(page);
        pageId = await visitorCreatePage(page);
        await visitorAddSection(page, 'entry-form-list', VISITOR_LIST_SECTION, null);
        await visitorExpandTree(page);
        await visitorAddSection(page, 'text-input', VISITOR_TITLE_INPUT, VISITOR_LIST_SECTION);
        await visitorFillBoth(page, 'Label', 'Titel');
        await page.getByRole('textbox', { name: 'Name', exact: true }).fill('qa_texts_title');
        await page.getByRole('checkbox', { name: /^Required/ }).check();
        await visitorSaveSection(page);
        await visitorExpandTree(page);
        await visitorAddSection(page, 'select', VISITOR_STATUS_INPUT, VISITOR_LIST_SECTION);
        await visitorFillBoth(page, 'Label', 'Status');
        await page.getByRole('textbox', { name: 'Name', exact: true }).fill('qa_texts_status');
        await visitorEditIn(page, 'Deutsch');
        const optionCodes = [
            { code: 'notice', german: 'Hinweis', english: 'Notice' },
            { code: 'done', german: 'Erledigt', english: 'Done' },
        ] as const;
        for (const [index, option] of optionCodes.entries()) {
            const codeBox = page.getByRole('textbox', { name: `Option ${index + 1} code` });
            if ((await codeBox.count()) === 0) {
                await page.getByRole('button', { name: 'Add option' }).click();
            }
            await codeBox.fill(option.code);
            await visitorTextEntry(page, `option_${index}_label`).getByRole('textbox').first().fill(option.german);
        }
        await visitorEditIn(page, 'English');
        for (const [index, option] of optionCodes.entries()) {
            await visitorTextEntry(page, `option_${index}_label`).getByRole('textbox').first().fill(option.english);
        }
        await visitorSaveSection(page);
        await visitorExpandTree(page);
        await page.reload();
        await visitorExpandTree(page);
        await visitorOpenSection(page, VISITOR_LIST_SECTION);
        const addColumn = page.getByRole('combobox', { name: 'Add a column' });
        await expect(addColumn).toBeEnabled({ timeout: 20_000 });
        await addColumn.click();
        await page.getByRole('option', { name: 'qa_texts_title', exact: true }).click();
        await addColumn.click();
        await page.getByRole('option', { name: 'qa_texts_status', exact: true }).click();
        await page.getByRole('textbox', { name: 'List name', exact: true }).fill(VISITOR_LIST_KEY);
        await visitorFillBoth(page, 'Title', 'Texte');
        await visitorEditIn(page, 'Deutsch');
        await page.getByRole('textbox', { name: 'Save Button Label', exact: true }).fill('Speichern');
        await page.getByRole('textbox', { name: 'Update Button Label', exact: true }).fill('Aktualisieren');
        await page.getByRole('textbox', { name: 'Cancel Button Label', exact: true }).fill('Abbrechen');
        await visitorEditIn(page, 'English');
        await page.getByRole('textbox', { name: 'Save Button Label', exact: true }).fill('Save');
        await page.getByRole('textbox', { name: 'Update Button Label', exact: true }).fill('Update');
        await page.getByRole('textbox', { name: 'Cancel Button Label', exact: true }).fill('Cancel');
        await page.getByRole('checkbox', { name: /Show history/i }).check();
        await page.getByRole('checkbox', { name: /Allow CSV export/i }).check();
        await page.getByRole('checkbox', { name: /Show language preview/i }).check();
        await visitorSaveSection(page);
        const published = await apiPost(page, `/api/admin/pages/${pageId}/versions/publish`, { comment: 'visitor texts list' });
        expect([200, 201], `publish the visitor texts page: ${JSON.stringify(published.json)}`).toContain(published.status);
    });

    test('a German visitor sees German list labels, the option label and no English search text', async ({ page }) => {
        test.setTimeout(240_000);
        const shots = pageShots(page);
        await loginAs(page, VISITOR_ENV.user.email, VISITOR_ENV.user.password, VISITOR_ENV.loginKeyword);
        const account = await apiGet(page, '/api/auth/user-data');
        expect(account.status, 'GET the visitor account').toBe(200);
        const previousLanguage = (account.json as { data?: { language?: { id?: number } } } | null)?.data?.language?.id;
        expect(previousLanguage, 'the account data names its language').toEqual(expect.any(Number));
        await page.goto(VISITOR_PATH);
        await waitUntilSettled(page);
        await chooseVisitorLanguage(page, 'DE');
        await page.goto(VISITOR_PATH);
        await waitUntilSettled(page);
        const list = listRoot(page, VISITOR_LIST_KEY);
        await expect(list.getByRole('button', { name: 'Eintrag hinzufügen' })).toBeVisible({ timeout: 30_000 });
        await expect(list.getByRole('link', { name: 'CSV exportieren' }).or(list.getByRole('button', { name: 'CSV exportieren' }))).toBeVisible();
        await expect(list.getByRole('combobox', { name: 'Inhaltssprache' })).toBeVisible();
        await list.getByRole('button', { name: 'Eintrag hinzufügen' }).click();
        const dialog = page.getByRole('dialog');
        await dialog.getByRole('textbox', { name: 'Titel' }).fill(VISITOR_TITLE);
        await dialog.getByRole('combobox', { name: 'Status' }).click();
        await page.getByRole('option', { name: 'Hinweis' }).click();
        await dialog.getByRole('button', { name: 'Speichern', exact: true }).click();
        await expect(dialog).toBeHidden({ timeout: 20_000 });
        const row = list.getByRole('row').filter({ hasText: VISITOR_TITLE });
        await expect(row).toBeVisible({ timeout: 20_000 });
        await expect(row).toContainText('Hinweis');
        await expect(row).not.toContainText('notice');
        await shots.take('public-list', 'desktop', 'filled');
        await shots.take('public-list', 'phone', 'filled');
        await page.setViewportSize({ width: 1440, height: 900 });
        await expect(list.getByTestId('form-list-toolbar')).toBeVisible();
        await shots.take('public-list', 'desktop', 'toolbar');
        await shots.take('public-list', 'phone', 'toolbar');

        await page.setViewportSize({ width: 1440, height: 900 });
        await row.getByRole('button', { name: `Bearbeiten ${VISITOR_TITLE}` }).click();
        const edit = page.getByRole('dialog');
        await edit.getByRole('textbox', { name: 'Titel' }).fill(`${VISITOR_TITLE} edited`);
        await edit.getByRole('combobox', { name: 'Status' }).click();
        await page.getByRole('option', { name: 'Erledigt' }).click();
        await edit.getByRole('button', { name: 'Aktualisieren', exact: true }).click();
        await expect(edit).toBeHidden({ timeout: 20_000 });
        const edited = list.getByRole('row').filter({ hasText: `${VISITOR_TITLE} edited` });
        await expect(edited).toContainText('Erledigt');
        await edited.getByRole('button', { name: `Verlauf ${VISITOR_TITLE} edited` }).click();
        const history = page.getByTestId('form-list-history');
        await expect(history).toBeVisible({ timeout: 20_000 });
        await expect(history).toContainText('Aktualisiert von');
        await expect(history).toContainText('über Formular');
        await history.getByRole('button', { name: 'Details der Version 2' }).click();
        const version = page.getByTestId('form-list-history-version');
        await expect(version).toBeVisible({ timeout: 20_000 });
        await expect(version).toContainText('Hinweis');
        await expect(version).toContainText('Erledigt');
        await expect(version).not.toContainText('notice');
        await shots.take('record-history', 'desktop', 'one-change');
        await shots.take('record-history', 'desktop', 'option-change');
        await takeHistoryPicture(page, 'phone', 'option-change', version.getByText('Erledigt', { exact: true }));
        await assertNoEnglishVisitor(page);

        await page.setViewportSize({ width: 1440, height: 900 });
        await history.getByRole('button', { name: 'Mit der aktuellen Version vergleichen: Version 1' }).click();
        const compare = page.getByTestId('form-list-history-compare');
        await expect(compare).toBeVisible({ timeout: 20_000 });
        await expect(compare).toContainText('Hinweis');
        await expect(compare).toContainText('Erledigt');
        await expect(compare).not.toContainText('notice');
        await shots.take('record-history', 'desktop', 'compare');
        await shots.take('record-history', 'phone', 'compare');
        await assertNoEnglishVisitor(page);
        await page.keyboard.press('Escape');

        await openAccountMenu(page, 'desktop');
        await openAccountMenu(page, 'phone');
        await assertNoEnglishVisitor(page);

        await page.setViewportSize({ width: 1440, height: 900 });
        await waitUntilSettled(page);
        await openHeaderSearchMiss(page);
        await shots.take('header-search', 'desktop', 'no-results');
        await page.setViewportSize({ width: 375, height: 812 });
        await waitUntilSettled(page);
        await openHeaderSearchMiss(page);
        await shots.take('header-search', 'phone', 'no-results');
        await assertNoEnglishVisitor(page);
        await setLanguage(page, previousLanguage as number);
    });
});

async function openAccountMenu(page: Page, size: TShotSize): Promise<void> {
    await page.setViewportSize(SHOT_SIZES[size]);
    await waitUntilSettled(page);
    const menuTrigger = page.getByRole('button', { name: 'QA User' });
    await menuTrigger.click();
    const menu = page.getByRole('menu');
    await expect(menu).toBeVisible();
    await expect(page.getByRole('menuitem', { name: 'Profil' })).toBeVisible();
    await expect(page.getByRole('menuitem', { name: 'Abmelden' })).toBeVisible();
    await expect.poll(async () => menu.evaluate((element) => getComputedStyle(element).opacity)).toBe('1');
    await assertNoEnglishVisitor(page);
    const folder = process.env.TPFWB_E2E_SHOTS;
    if (folder) {
        const file = path.join(folder, `${shotName('account-menu')}-${size}-${shotName('open')}.png`);
        fs.mkdirSync(path.dirname(file), { recursive: true });
        await page.screenshot({ path: file, fullPage: true, animations: 'disabled', style: 'nextjs-portal { display: none !important; }' });
    }
    await page.keyboard.press('Escape');
}

/** Phone history dialogs are taller than the viewport; scroll the named value into the picture. */
async function takeHistoryPicture(page: Page, size: TShotSize, state: string, reveal: Locator): Promise<void> {
    await page.setViewportSize(SHOT_SIZES[size]);
    await waitUntilSettled(page);
    await reveal.scrollIntoViewIfNeeded();
    const folder = process.env.TPFWB_E2E_SHOTS;
    if (folder) {
        const file = path.join(folder, `${shotName('record-history')}-${size}-${shotName(state)}.png`);
        fs.mkdirSync(path.dirname(file), { recursive: true });
        await page.screenshot({ path: file, fullPage: true, style: 'nextjs-portal { display: none !important; }' });
    }
}
