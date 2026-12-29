/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import type { Page } from '@playwright/test';

/**
 * Hide the round button of `next dev`. It lies on the person at the foot of the admin menu and would take the
 * click; the product has no such button. Call it right after the page is made.
 */
export async function hideDevButton(page: Page): Promise<void> {
    await page.addInitScript(() => {
        const sheet = new CSSStyleSheet();
        sheet.replaceSync('nextjs-portal { display: none !important; }');
        document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
    });
}
