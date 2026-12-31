/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * The clickable demo of the builders for condition and data source (D462) at `/admin/dev-look/builders`: the main jobs
 * with their number of steps, room and lines, variables, leaving, the phone and few rights. Its data is made up and
 * nothing is sent. The demo and this spec go when the real builders are there (D403).
 */
import fs from 'node:fs';
import path from 'node:path';
import type { Locator, Page } from '@playwright/test';
import { expectNoSeriousA11yViolations } from '../utils/a11y';
import { expectNoPageOverflow, waitUntilSettled } from '../utils/formList';
import { gotoLogin, submitLogin } from '../utils/loginAs';
import { createOwnAdmin, removeOwnAdmin, type IOwnAdmin } from '../utils/ownAdmin';
import { sectionRow, sectionTree } from '../utils/pageEditor';
import { verticalScrollbars } from '../utils/scrollbars';
import { expect, pageShots, SHOT_SIZES, test } from '../utils/shots';
import { adminCreds, isAdminConfigured } from '../utils/targets';

const ADDRESS = '/admin/dev-look/builders';
const LAPTOP = { width: 1366, height: 768 };
const QUESTION = 'and did not save it.';

let person: IOwnAdmin;

type TKind = 'Condition' | 'Data source';

const panel = (page: Page): Locator => page.getByRole('dialog', { name: /^(Condition|Data source) of / });
const button = (scope: Page | Locator, name: string | RegExp): Locator => scope.getByRole('button', { name, exact: true });
const list = (scope: Locator, name: string): Locator => scope.getByRole('combobox', { name, exact: true });
const ruleAt = (page: Page, index: number): Locator => panel(page).locator('[data-rule]').nth(index);
const option = (page: Page, name: string): Locator => page.getByRole('option', { name });
const step = (page: Page, name: string): Locator => panel(page).getByRole('tablist', { name: 'Steps' }).getByRole('tab', { name: new RegExp(name) });
const strip = (page: Page): Locator => page.getByRole('region', { name: 'Demo controls' });

async function signIn(page: Page): Promise<void> {
    const { loginKeyword } = adminCreds();
    await gotoLogin(page, loginKeyword);
    await waitUntilSettled(page);
    await submitLogin(page, person.email, person.password, loginKeyword);
}

async function openDemo(page: Page): Promise<void> {
    await page.goto(ADDRESS);
    await expect(page.getByRole('heading', { level: 1, name: 'diary-info' })).toBeVisible({ timeout: 60_000 });
    await waitUntilSettled(page);
}

/** Opens a builder from its icon in the row. */
async function openBuilder(page: Page, kind: TKind, section: string): Promise<void> {
    await sectionRow(page, section).hover();
    await button(page, `${kind} of ${section}`).click();
    await expect(panel(page)).toHaveAccessibleName(`${kind} of ${section}`);
}

/** Closes without saving, whatever was changed. */
async function closeBuilder(page: Page): Promise<void> {
    const isChanged = await panel(page).getByText('Unsaved changes').isVisible();
    await button(panel(page), 'Close').first().click();
    if (isChanged) await button(page, 'Discard').click();
    await expect(panel(page)).toHaveCount(0);
}

async function saveAndClose(page: Page): Promise<void> {
    await button(panel(page), 'Save').click();
    await expect(panel(page)).toHaveCount(0);
}

async function setDemo(page: Page, control: string, value: string): Promise<void> {
    await button(strip(page), 'Demo controls').click();
    const controls = page.getByRole('dialog').filter({ hasText: 'Demo controls' });
    await controls.getByLabel(control, { exact: true }).click();
    await page.getByRole('option', { name: value, exact: true }).click();
    await page.keyboard.press('Escape');
    await expect(controls).toHaveCount(0);
}

/** Counts what a person does (`concepts/design/ux-rules.md`, section 2); pointing at something is no step. */
function steps() {
    const did = async (work: () => Promise<unknown>): Promise<void> => {
        did.count += 1;
        await work();
    };
    did.count = 0;
    return did;
}

test.describe('admin: the demo of the builders', () => {
    test.describe.configure({ mode: 'default', timeout: 300_000 });
    test.skip(!isAdminConfigured(), 'Set QA_ADMIN_EMAIL + QA_ADMIN_PASSWORD (and run a QA stack) to execute the builders demo E2E.');
    test.use({ locale: 'en-GB', colorScheme: 'light', viewport: SHOT_SIZES.desktop, actionTimeout: 15_000 });

    test.beforeAll(async () => {
        person = await createOwnAdmin();
    });

    test.afterAll(async () => {
        await removeOwnAdmin(person);
    });

    test('main jobs', async ({ page }) => {
        pageShots(page);
        await signIn(page);
        await openDemo(page);
        const counts: Record<string, number> = {};
        const job = async (name: string, work: (did: ReturnType<typeof steps>) => Promise<void>) => {
            const did = steps();
            await work(did);
            counts[name] = did.count;
        };
        const onlyThePilotGroup = async (did: ReturnType<typeof steps>) => {
            await did(() => openBuilder(page, 'Condition', 'info-text'));
            await did(() => button(panel(page), 'Only one group').click());
            await did(() => option(page, 'diary-pilot').click());
        };
        const source = async (did: ReturnType<typeof steps>, give: string) => {
            await did(() => openBuilder(page, 'Data source', 'info-text'));
            await did(() => panel(page).getByRole('textbox', { name: 'Name of this source' }).fill('mood'));
            await did(() => list(panel(page), 'Form or table').click());
            await did(() => option(page, 'Daily diary').click());
            await did(() => list(panel(page), 'Give me').click());
            await did(() => option(page, give).click());
        };

        await job('J1 only the pilot group', async (did) => {
            await onlyThePilotGroup(did);
            await did(() => saveAndClose(page));
            await expect(sectionRow(page, 'info-text').getByRole('button', { name: 'Shown only when: the user group is diary-pilot' })).toBeVisible();
            await expect(button(page, 'Condition of info-text')).toBeFocused();
        });
        await job('J6 everybody again', async (did) => {
            await did(() => openBuilder(page, 'Condition', 'info-text'));
            await did(() => button(panel(page), 'Remove rule').click());
            await expect(panel(page)).toContainText('Everybody who may open this page sees this section.');
            await did(() => saveAndClose(page));
            await expect(sectionRow(page, 'info-text').locator('[data-section-signs]')).toHaveCount(0);
        });
        await job('J2 and only from a day on', async (did) => {
            await onlyThePilotGroup(did);
            await did(() => button(panel(page), '+ Rule').click());
            await did(() => list(ruleAt(page, 1), 'What is checked').click());
            await did(() => option(page, 'Current date').first().click());
            await did(() => list(ruleAt(page, 1), 'Comparison').click());
            await did(() => option(page, 'is from').click());
            await did(() => button(ruleAt(page, 1), 'Value').click());
            await did(() => page.locator('[data-dates-dropdown]').getByRole('button', { name: /^15 / }).click());
            await did(() => saveAndClose(page));
        });
        await job('J3 the newest own answer', async (did) => {
            await source(did, 'The last record');
            await expect(panel(page)).toContainText('The record the page would load');
            await did(() => saveAndClose(page));
        });
        await button(strip(page), 'Start again').click();
        await job('J4 all people, one rule', async (did) => {
            await source(did, 'All records, as a list per field');
            // The radio itself lies under its word.
            await did(() => panel(page).getByText('Everybody\'s', { exact: true }).click());
            await did(() => step(page, 'Which records').click());
            await did(() => button(panel(page), '+ Rule').click());
            await did(() => list(ruleAt(page, 0), 'What is checked').click());
            await did(() => option(page, 'Mood today').click());
            await did(async () => {
                await ruleAt(page, 0).getByRole('textbox', { name: 'Value' }).click();
                await page.keyboard.type('4');
            });
            await expect(panel(page).getByRole('table').getByRole('row')).toHaveCount(5);
            await did(() => saveAndClose(page));
        });
        await job('J5 which records', async (did) => {
            await did(() => openBuilder(page, 'Data source', 'last-entry'));
            await expect(panel(page).getByRole('table')).toContainText('Slept well after the walk');
        });
        expect(counts).toEqual({
            'J1 only the pilot group': 4, 'J6 everybody again': 3, 'J2 and only from a day on': 11, 'J3 the newest own answer': 7,
            'J4 all people, one rule': 13, 'J5 which records': 1,
        });
    });

    test('room', async ({ page }) => {
        pageShots(page);
        await signIn(page);
        for (const size of [SHOT_SIZES.desktop, LAPTOP]) {
            const at = `${size.width}`;
            await page.setViewportSize(size);
            await openDemo(page);
            await openBuilder(page, 'Data source', 'last-entry');
            const rows = panel(page).getByRole('table').getByRole('row');
            await expect(rows).toHaveCount(6);
            const places = await panel(page).evaluate((element) => ({
                last: [...element.querySelectorAll('tbody tr')].at(-1)!.getBoundingClientRect().bottom,
                foot: element.lastElementChild!.getBoundingClientRect().top,
                end: element.getBoundingClientRect().bottom,
                scrolled: [...element.children].at(-2)!.scrollTop,
            }));
            expect(places.scrolled, at).toBe(0);
            expect(places.last, `${at}: five records above the foot`).toBeLessThanOrEqual(places.foot);
            const stripTop = (await strip(page).boundingBox())!.y;
            expect(places.end, `${at}: the panel ends above the strip`).toBeCloseTo(stripTop, 0);
            await closeBuilder(page);

            for (const [kind, name] of [['Condition', 'follow-up-invitation'], ['Data source', 'walk-summary']] as const) {
                await openBuilder(page, kind, name);
                if (kind === 'Data source') await step(page, 'Which records').click();
                const measure = () => panel(page).evaluate((element) => [...element.children].map((part) => {
                    const { top, bottom } = part.getBoundingClientRect();
                    return [top, bottom];
                }));
                const before = await measure();
                const end = await panel(page).evaluate((element) => {
                    const body = [...element.children].at(-2)!;
                    body.scrollTop = body.scrollHeight;
                    return { top: body.scrollTop, isLong: body.scrollHeight > body.clientHeight };
                });
                expect(end.isLong, `${at} ${name}`).toBe(true);
                expect(end.top, `${at} ${name}`).toBeGreaterThan(0);
                expect(await measure(), `${at} ${name}: nothing around the body moves`).toEqual(before);
                expect(await verticalScrollbars(page), `${at} ${name}`).toBe(1);
                await closeBuilder(page);
            }
        }
    });

    test('one line', async ({ page, browser }) => {
        pageShots(page);
        await signIn(page);
        const state = await page.context().storageState();
        for (const deviceScaleFactor of [1, 1.5]) {
            const context = await browser.newContext({ storageState: state, viewport: SHOT_SIZES.desktop, deviceScaleFactor, locale: 'en-GB' });
            const scaled = await context.newPage();
            await openDemo(scaled);
            for (const [kind, name] of [
                ['Condition', 'follow-up-invitation'], ['Condition', 'mood-message'], ['Data source', 'last-entry'], ['Data source', 'walk-summary'],
            ] as const) {
                await openBuilder(scaled, kind, name);
                if (kind === 'Data source') await step(scaled, 'Which records').click();
                await expect(ruleAt(scaled, 0)).toBeVisible();
                const spread = await panel(scaled).evaluate((element) => {
                    const lefts = new Map<string, Set<number>>();
                    for (const line of element.querySelectorAll('[data-rule]')) {
                        let level = 0;
                        for (let up = line.parentElement; up && up !== element; up = up.parentElement) {
                            if (/^Group \d+$/.test(up.getAttribute('aria-label') ?? '')) level += 1;
                        }
                        for (const part of line.querySelectorAll('[data-part]')) {
                            // The field itself; a comparison without a value has none.
                            const field = part.querySelector('[class*="Input-wrapper"]');
                            if (!field) continue;
                            const key = `level ${level}, ${part.getAttribute('data-part')}`;
                            lefts.set(key, (lefts.get(key) ?? new Set()).add(field.getBoundingClientRect().left));
                        }
                    }
                    return [...lefts].map(([key, all]) => [key, Math.max(...all) - Math.min(...all)] as const);
                });
                expect(spread.length, name).toBeGreaterThanOrEqual(3);
                expect(spread.filter(([, difference]) => difference !== 0), `${name} at ${deviceScaleFactor}`).toEqual([]);
                await closeBuilder(scaled);
            }
            await context.close();
        }
    });

    test('variables', async ({ page }) => {
        pageShots(page);
        await signIn(page);
        await openDemo(page);

        // The names stand there in every frame, never the braces of what is stored.
        await page.evaluate(() => {
            const seen: string[] = [];
            const until = performance.now() + 4000;
            const look = () => {
                const text = document.querySelector('[role="dialog"][data-size="edit"]')?.textContent;
                if (text) seen.push(text);
                if (performance.now() < until) requestAnimationFrame(look);
            };
            requestAnimationFrame(look);
            (window as unknown as { seenTexts: string[] }).seenTexts = seen;
        });
        await openBuilder(page, 'Condition', 'mood-message');
        await page.waitForTimeout(1000);
        const seen = await page.evaluate(() => (window as unknown as { seenTexts: string[] }).seenTexts);
        expect(seen.length).toBeGreaterThan(10);
        expect(seen.filter((text) => text.includes('{{'))).toEqual([]);
        expect(seen[0]).toContain('Mood last week');

        /** What typing a variable does, in one field; it is empty at the start and at the end. */
        const tryOut = async (field: Locator, where: string) => {
            await field.click();
            await page.keyboard.press('Control+a');
            await page.keyboard.press('Delete');
            const options = page.getByRole('listbox').getByRole('option');

            await page.keyboard.type('{{mo');
            await expect(options, where).toHaveCount(2);
            const box = (await field.locator('xpath=ancestor::*[contains(@class,"mantine-Input-wrapper")][1]').boundingBox())!;
            const below = (await page.locator('.mantine-Popover-dropdown').filter({ has: page.getByRole('listbox') }).boundingBox())!;
            expect(Math.abs(below.x - box.x), `${where}: left edge`).toBeLessThanOrEqual(1);
            expect(Math.abs(below.width - box.width), `${where}: width`).toBeLessThanOrEqual(1);
            expect(Math.abs(below.y - (box.y + box.height)), `${where}: right below`).toBeLessThanOrEqual(1);

            await page.keyboard.type('od l');
            await expect(options, where).toHaveCount(1);
            for (let letter = 0; letter < 4; letter++) await page.keyboard.press('Backspace');
            await expect(options, where).toHaveCount(2);
            await page.keyboard.press('ArrowDown');
            await page.keyboard.press('Enter');
            await expect(page.getByRole('listbox'), where).toHaveCount(0);
            await expect(field, where).toContainText('Mood last week');
            await page.keyboard.press('Backspace');
            await expect(field, where).not.toContainText('Mood');

            await page.keyboard.type('{{');
            await expect(options, where).toHaveCount(5);
            await page.keyboard.press('Escape');
            await expect(page.getByRole('listbox'), where).toHaveCount(0);
            await expect(panel(page), `${where}: Esc leaves the panel open`).toBeVisible();
            await page.keyboard.press('Escape');
            await expect(panel(page), `${where}: a second Esc too`).toBeVisible();
            await page.keyboard.press('Backspace');
            await page.keyboard.press('Backspace');
        };
        await tryOut(ruleAt(page, 2).getByRole('textbox', { name: 'Value' }), 'a rule');
        await closeBuilder(page);

        await openBuilder(page, 'Data source', 'last-entry');
        await step(page, 'Which records').click();
        await tryOut(ruleAt(page, 0).getByRole('textbox', { name: 'Value' }), 'a filter');
        await closeBuilder(page);

        await openBuilder(page, 'Data source', 'mood-list');
        await step(page, 'Fields').click();
        await tryOut(panel(page).getByRole('textbox', { name: 'Text when there is no value' }).first(), 'a text without a value');
    });

    test('leaving', async ({ page }) => {
        pageShots(page);
        await signIn(page);
        await openDemo(page);
        const change = async () => {
            await openBuilder(page, 'Condition', 'pilot-note');
            await button(panel(page), 'Remove rule').first().click();
            await expect(panel(page).getByText('Unsaved changes')).toBeVisible();
        };
        // The panel covers the icons at the end of the rows; the sign beside a short name opens the same builder.
        const openOther = () => sectionRow(page, 'old-note').getByRole('button', { name: /^Shown only when:/ }).click();
        const question = page.getByText(`You changed the condition of pilot-note ${QUESTION}`);

        await change();
        await openOther();
        await expect(question).toBeVisible();
        await button(page, 'Stay').click();
        await expect(question).toHaveCount(0);
        await expect(panel(page)).toHaveAccessibleName('Condition of pilot-note');
        await expect(panel(page).locator('[data-rule]')).toHaveCount(3);
        // The row that waited is forgotten: closing opens nothing.
        await closeBuilder(page);

        await change();
        await openOther();
        await button(page, 'Discard').click();
        await expect(panel(page)).toHaveAccessibleName('Condition of old-note');
        await closeBuilder(page);

        await change();
        await openOther();
        await page.getByRole('dialog').filter({ has: question }).getByRole('button', { name: 'Save', exact: true }).click();
        await expect(panel(page)).toHaveAccessibleName('Condition of old-note');
        await closeBuilder(page);
        await openBuilder(page, 'Condition', 'pilot-note');
        await expect(panel(page).locator('[data-rule]')).toHaveCount(3);

        // Without a change nobody asks.
        await openOther();
        await expect(panel(page)).toHaveAccessibleName('Condition of old-note');
    });

    test('phone', async ({ page }) => {
        pageShots(page);
        await signIn(page);
        await page.setViewportSize(SHOT_SIZES.phone);
        await openDemo(page);
        const open = async (word: TKind, section: string) => {
            await button(page, `More for ${section}`).click();
            await page.getByRole('menuitem', { name: word }).click();
            await expect(panel(page)).toHaveAccessibleName(`${word} of ${section}`);
        };
        const nothingIsWider = async (what: string) => {
            await expectNoPageOverflow(page, what);
            const wider = await panel(page).evaluate((element) => [...element.querySelectorAll('button, input, [role="textbox"], p')]
                .filter((part) => part.getBoundingClientRect().right > window.innerWidth && !part.closest('[class*="ScrollContainer"]'))
                .map((part) => part.getAttribute('aria-label') ?? part.textContent));
            expect(wider, what).toEqual([]);
        };

        await open('Condition', 'info-text');
        await nothingIsWider('the empty condition');
        await button(panel(page), 'Only one group').click();
        await option(page, 'diary-pilot').click();
        await nothingIsWider('a rule');
        await saveAndClose(page);
        await expect(button(page, 'More for info-text')).toBeFocused();

        await open('Data source', 'info-text');
        await panel(page).getByRole('textbox', { name: 'Name of this source' }).fill('mood');
        await list(panel(page), 'Form or table').click();
        await option(page, 'Daily diary').click();
        await list(panel(page), 'Give me').click();
        await option(page, 'The last record').click();
        await expect(panel(page)).toContainText('The record the page would load');
        await nothingIsWider('a data source');
        await saveAndClose(page);
        await expect(sectionRow(page, 'info-text').getByRole('button', { name: 'Loads: Daily diary, the last record' })).toBeVisible();

        await open('Condition', 'follow-up-invitation');
        await nothingIsWider('the long condition');
        await button(panel(page), 'Cancel').click();
        await button(strip(page), 'Demo controls').click();
        await expect(page.getByRole('button', { name: 'Start again' })).toBeVisible();
        await expectNoPageOverflow(page, 'the demo controls');
    });

    test('few rights', async ({ page }) => {
        pageShots(page);
        await signIn(page);
        await openDemo(page);
        await setDemo(page, 'Person', 'May not read data');
        await openBuilder(page, 'Data source', 'last-entry');
        await expect(panel(page)).toContainText('You may not read collected data, so forms cannot be chosen.');
        await expect(panel(page)).toContainText('You may not read collected data, so no records are shown.');
        await expect(panel(page).getByRole('table')).toHaveCount(0);
        await closeBuilder(page);

        await setDemo(page, 'Person', 'May only read');
        await expect(sectionTree(page).getByRole('button')).toHaveCount(0);
        await expect(sectionTree(page).getByRole('note', { name: /^Shown only when:/ })).toHaveCount(4);
        await setDemo(page, 'Person', 'May read data');
        await openBuilder(page, 'Data source', 'last-entry');
        await expect(panel(page).getByRole('table')).toBeVisible();
    });

    test('pictures', async ({ page }) => {
        const shots = pageShots(page);
        await signIn(page);
        await openDemo(page);
        const mode = (colorScheme: 'light' | 'dark') => page.emulateMedia({ colorScheme });
        const onLaptop = async (name: string) => {
            await page.setViewportSize(LAPTOP);
            await waitUntilSettled(page, undefined, undefined, 0);
            const folder = process.env.TPFWB_E2E_SHOTS;
            if (folder) {
                fs.mkdirSync(folder, { recursive: true });
                await page.screenshot({ path: path.join(folder, `${name}.png`), style: 'nextjs-portal { display: none !important; }' });
            }
            await page.setViewportSize(SHOT_SIZES.desktop);
        };
        const toTheEnd = () => panel(page).evaluate((element) => {
            const body = [...element.children].at(-2)!;
            body.scrollTop = body.scrollHeight;
        });
        const accessible = async (what: string) => {
            await expectNoSeriousA11yViolations(page, `${what}, light`);
            await mode('dark');
            await expectNoSeriousA11yViolations(page, `${what}, dark`);
            await mode('light');
        };

        await test.step('condition', async () => {
            await openBuilder(page, 'Condition', 'info-text');
            await shots.take('condition', 'desktop', 'empty');
            await accessible('the empty condition');
            await closeBuilder(page);

            await openBuilder(page, 'Condition', 'pilot-note');
            await shots.take('condition', 'desktop', 'pilot-note');
            await shots.take('condition', 'phone', 'pilot-note');
            await accessible('a condition');
            await list(ruleAt(page, 0), 'What is checked').click();
            await option(page, 'Platform').click();
            await button(panel(page), 'Save').click();
            await expect(panel(page)).toContainText('Choose or enter a value.');
            await shots.take('condition', 'desktop', 'incomplete-rule');
            await button(panel(page), 'Cancel').click();
            await expect(page.getByText(QUESTION)).toBeVisible();
            await shots.take('condition', 'desktop', 'question');
            await button(page, 'Discard').click();

            await openBuilder(page, 'Condition', 'follow-up-invitation');
            await shots.take('condition', 'desktop', 'long-top');
            await onLaptop('condition-laptop-long');
            await toTheEnd();
            await shots.take('condition', 'desktop', 'long-end');
            await closeBuilder(page);

            await openBuilder(page, 'Condition', 'mood-message');
            await shots.take('condition', 'desktop', 'variables');
            await accessible('variables');
            await mode('dark');
            await shots.take('condition', 'desktop', 'variables-dark');
            await mode('light');
            await closeBuilder(page);
            await openBuilder(page, 'Condition', 'mood-message');
            await ruleAt(page, 1).getByRole('textbox', { name: 'Value' }).click();
            await page.keyboard.press('Control+a');
            await page.keyboard.type('{{mo');
            await expect(page.getByRole('listbox').getByRole('option')).toHaveCount(2);
            await shots.take('condition', 'desktop', 'open-list');
            await page.keyboard.press('Escape');
            await closeBuilder(page);

            await setDemo(page, 'Save', 'Is refused');
            await openBuilder(page, 'Condition', 'pilot-note');
            await button(panel(page), 'Remove rule').first().click();
            await button(panel(page), 'Save').click();
            await expect(panel(page).getByRole('alert')).toHaveText('You may no longer change this page.');
            await shots.take('condition', 'desktop', 'refused');
            await closeBuilder(page);
            await setDemo(page, 'Save', 'Works');

            await openBuilder(page, 'Condition', 'old-note');
            await expect(button(panel(page), 'Save')).toHaveCount(0);
            await shots.take('condition', 'desktop', 'unreadable');
            await closeBuilder(page);
            await setDemo(page, 'Lists', 'Not loaded');
            await openBuilder(page, 'Condition', 'pilot-note');
            await expect(panel(page)).toContainText('The lists could not be loaded.');
            await shots.take('condition', 'desktop', 'lists-not-loaded');
            await closeBuilder(page);
            await setDemo(page, 'Lists', 'Loaded');
        });

        await test.step('data source', async () => {
            await openBuilder(page, 'Data source', 'info-text');
            await shots.take('source', 'desktop', 'first');
            await button(panel(page), '+ Add source').click();
            await button(panel(page), 'Save').click();
            await expect(panel(page)).toContainText('Give this source a name.');
            await shots.take('source', 'desktop', 'problem');
            await closeBuilder(page);

            await openBuilder(page, 'Data source', 'last-entry');
            await expect(panel(page).getByRole('table')).toBeVisible();
            await shots.take('source', 'desktop', 'step-1');
            await shots.take('source', 'phone', 'step-1');
            await onLaptop('source-laptop-step-1');
            await accessible('step 1');
            await mode('dark');
            await shots.take('source', 'desktop', 'step-1-dark');
            await mode('light');
            await step(page, 'Which records').click();
            await shots.take('source', 'desktop', 'step-2');
            await shots.take('source', 'phone', 'step-2');
            await accessible('step 2');
            await button(panel(page), /^Order and number/).click();
            await shots.take('source', 'desktop', 'order-open');
            await accessible('order and number');
            await step(page, 'Fields').click();
            await shots.take('source', 'desktop', 'step-3');
            await closeBuilder(page);

            await openBuilder(page, 'Data source', 'walk-summary');
            await step(page, 'Which records').click();
            await shots.take('source', 'desktop', 'walk-summary-top');
            await toTheEnd();
            await shots.take('source', 'desktop', 'walk-summary-end');
            await closeBuilder(page);

            await openBuilder(page, 'Data source', 'day-view');
            await step(page, 'Which records').click();
            await expect(panel(page)).toContainText('No record matches.');
            await shots.take('source', 'desktop', 'day-view-no-sample');
            await panel(page).getByRole('textbox', { name: 'Sample value for Day of the address' }).fill('2026-12-28');
            await expect(panel(page).getByRole('table').getByRole('row')).toHaveCount(4);
            await shots.take('source', 'desktop', 'day-view-sample');
            await closeBuilder(page);

            await openBuilder(page, 'Data source', 'mood-list');
            await step(page, 'Fields').click();
            await shots.take('source', 'desktop', 'mood-list');
            await accessible('step 3');
            await closeBuilder(page);

            await setDemo(page, 'Person', 'May not read data');
            await openBuilder(page, 'Data source', 'last-entry');
            await shots.take('source', 'desktop', 'may-not-read-data');
        });
    });
});
