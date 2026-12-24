/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * Golden journey (web): the profile page stored with two card columns.
 *
 * `qa.participant` in German opens `/profile` at 375 × 812 and at 1440 × 900.
 * Below the `sm` breakpoint every card starts at the same left edge; at desktop
 * two cards share a row. The page is the seeded profile (`profile_columns` 2).
 *
 * Requires a prepared QA stack and the participant persona.
 */
import type { Page } from '@playwright/test';
import { PARTICIPANT_EMAIL, personaPassword } from '../utils/access';
import { qaEnv } from '../utils/env';
import { apiGet, waitUntilSettled } from '../utils/formList';
import { loginAs } from '../utils/loginAs';
import { setLanguage } from '../utils/cmsApps';
import { expect, pageShots, test } from '../utils/shots';

async function chooseGerman(page: Page): Promise<void> {
    await page.getByRole('button', { name: /^[A-Z]{2} (Select language \(current: |Sprache wählen \(aktuell: )/ }).first().click();
    await page.getByRole('menuitem', { name: /^DE/ }).first().click();
    await waitUntilSettled(page);
}

test.describe('golden: the profile cards on a phone and on desktop', () => {
    test('qa.participant in German sees one column on a phone and two on desktop', async ({ page }) => {
        test.setTimeout(180_000);
        const shots = pageShots(page);
        await loginAs(page, PARTICIPANT_EMAIL, personaPassword(), qaEnv().loginKeyword);
        const account = await apiGet(page, '/api/auth/user-data');
        expect(account.status, 'GET the participant account').toBe(200);
        const previousLanguage = (account.json as { data?: { language?: { id?: number } } } | null)?.data?.language?.id;
        expect(previousLanguage, 'the account data names its language').toEqual(expect.any(Number));
        await page.goto('/profile');
        await waitUntilSettled(page);
        await chooseGerman(page);
        await page.goto('/profile');
        await waitUntilSettled(page);

        const grid = page.locator('.mantine-SimpleGrid-root');
        await expect(grid).toBeVisible({ timeout: 30_000 });
        const cards = grid.locator('.mantine-Card-root');
        await expect(cards.first()).toBeVisible();
        const count = await cards.count();
        expect(count, 'the profile draws more than one card').toBeGreaterThan(1);

        await page.setViewportSize({ width: 375, height: 812 });
        await waitUntilSettled(page);
        const phoneBoxes = [];
        for (let index = 0; index < count; index += 1) {
            const box = await cards.nth(index).boundingBox();
            expect(box, `card ${index} is on screen at phone width`).not.toBeNull();
            phoneBoxes.push(box as { x: number; y: number });
            const heading = cards.nth(index).getByRole('heading').first();
            if ((await heading.count()) > 0) {
                const widths = await heading.evaluate((element) => ({
                    scrollWidth: element.scrollWidth,
                    clientWidth: element.clientWidth,
                }));
                expect(widths.scrollWidth, `card ${index} heading fits its box`).toBeLessThanOrEqual(widths.clientWidth);
            }
        }
        const phoneX = phoneBoxes[0].x;
        for (const box of phoneBoxes) {
            expect(Math.abs(box.x - phoneX), 'every card shares the same left edge on a phone').toBeLessThan(2);
        }
        await shots.take('profile', 'phone', 'two-column-setting');

        await page.setViewportSize({ width: 1440, height: 900 });
        await waitUntilSettled(page);
        const first = await cards.nth(0).boundingBox();
        const second = await cards.nth(1).boundingBox();
        expect(first, 'the first card is on screen at desktop width').not.toBeNull();
        expect(second, 'the second card is on screen at desktop width').not.toBeNull();
        expect(Math.abs((first as { y: number }).y - (second as { y: number }).y), 'two cards share a row on desktop').toBeLessThan(8);
        expect((second as { x: number }).x, 'the second card sits to the right of the first').toBeGreaterThan((first as { x: number }).x + 20);
        await shots.take('profile', 'desktop', 'two-column-setting');
        await setLanguage(page, previousLanguage as number);
    });
});
