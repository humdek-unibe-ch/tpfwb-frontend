/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { expect, type Locator, type Page } from '@playwright/test';

/**
 * How a person works in the page editor (`src/app/components/cms/pages/page-editor/`): the tree at the left, the
 * settings of the open section at the right. Every spec that builds a page by hand uses these steps.
 */
/** The address of a page: the editor adds `/settings` to it on a computer (D441). */
export const pageAddress = (keyword: string): RegExp => new RegExp(`/admin/pages/${keyword}(/settings)?$`);
export const sectionTree = (page: Page): Locator => page.getByRole('list', { name: 'Sections' });
export const sectionLink = (page: Page, name: string): Locator => sectionTree(page).getByRole('link', { name, exact: true });
export const sectionRow = (page: Page, name: string): Locator => page.locator('[data-section-row]').filter({ has: page.getByRole('link', { name, exact: true }) });
/** The head of the settings names what is open. */
export const settingsTitle = (page: Page, name: string): Locator => page.getByRole('heading', { level: 2, name, exact: true });
export const unsavedMark = (page: Page): Locator => page.getByRole('status').filter({ hasText: 'Unsaved changes' });

export async function openSection(page: Page, name: string): Promise<void> {
    await sectionLink(page, name).click();
    await expect(settingsTitle(page, name)).toBeVisible({ timeout: 20_000 });
}

/** Adds a section of a style at the end of the page, or as the last child of a section; the new one opens. */
export async function addSection(page: Page, style: string, name: string, parent: string | null = null): Promise<void> {
    if (parent === null) {
        await page.getByRole('button', { name: 'Add', exact: true }).click();
    } else {
        await sectionRow(page, parent).hover();
        await page.getByRole('button', { name: `Add near ${parent}`, exact: true }).click();
        await page.getByRole('menuitem', { name: 'Add child' }).click();
    }
    const dialog = page.getByRole('dialog').filter({ hasText: 'Add section' });
    if (parent === null) {
        const place = dialog.getByRole('combobox', { name: 'Place' });
        if (await place.inputValue() !== 'At the end of the page') {
            await place.click();
            await page.getByRole('option', { name: 'At the end of the page' }).click();
        }
    }
    await dialog.getByRole('textbox', { name: 'Search styles' }).fill(style);
    await dialog.getByText(style, { exact: true }).first().click();
    await dialog.getByRole('textbox', { name: 'Section Name (Optional)' }).fill(name);
    const add = dialog.getByRole('button', { name: 'Add Section' });
    await expect(add).toBeEnabled({ timeout: 20_000 });
    await add.click();
    await expect(settingsTitle(page, name)).toBeVisible({ timeout: 30_000 });
}

/** Switches the language the texts are edited in. */
export async function editIn(page: Page, language: 'Deutsch' | 'English'): Promise<void> {
    const current = page.getByRole('button', { name: /^Language: / });
    if ((await current.getAttribute('aria-label'))?.startsWith(`Language: ${language}`)) return;
    await current.click();
    await page.getByRole('menuitemradio', { name: new RegExp(`^${language}`) }).click();
    await expect(page.getByRole('button', { name: new RegExp(`^Language: ${language}`) })).toBeVisible();
}

/** Writes the same text in both languages; English is open afterwards. */
export async function fillBothLanguages(page: Page, label: string, text: string): Promise<void> {
    const box = page.getByRole('textbox', { name: label, exact: true }).first();
    if (await page.getByRole('button', { name: /^Language: / }).count() > 0) {
        await editIn(page, 'Deutsch');
        await box.fill(text);
        await editIn(page, 'English');
    }
    await box.fill(text);
}

/** Saves the open section; the answer of the server. */
export async function saveSection(page: Page): Promise<{ status: number; text: string }> {
    const [response] = await Promise.all([
        page.waitForResponse((candidate) => candidate.request().method() === 'PUT' && /\/admin\/pages\/\d+\/sections\/\d+$/.test(candidate.url())),
        page.getByRole('button', { name: 'Save', exact: true }).click(),
    ]);
    return { status: response.status(), text: await response.text() };
}
