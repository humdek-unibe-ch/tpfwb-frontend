/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { expect, type Page } from '@playwright/test';

/**
 * Open the screen's filter card. List screens start with it folded behind the
 * "Filters" header button (its name becomes "Filters, N applied" once a filter
 * is on), so a spec opens it before it uses a filter field. An open card stays open.
 */
export async function openFilterCard(page: Page): Promise<void> {
    const toggle = page.getByRole('button', { name: /^Filters(,|$)/ });
    if ((await toggle.getAttribute('aria-expanded')) !== 'true') await toggle.click();
    await expect(toggle, 'the filter card opens').toHaveAttribute('aria-expanded', 'true');
}

/**
 * Show a column the admin table hides by default, through its "Columns" menu.
 * The choice is kept for the browser, so later visits of the screen show it too.
 */
export async function showColumn(page: Page, label: string): Promise<void> {
    await page.getByRole('button', { name: /^Columns/ }).first().click();
    const box = page.getByRole('group', { name: 'Show columns' }).getByRole('checkbox', { name: label, exact: true });
    if (!(await box.isChecked())) await box.check();
    await expect(box, `the ${label} column is shown`).toBeChecked();
    await page.keyboard.press('Escape');
}
