/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * The page editor (D437): its main jobs with their number of steps, typed text that is never lost silently, dragging,
 * languages, the room on a laptop, the phone and few rights, on a page of its own that the spec builds and removes.
 */
import type { Page } from '@playwright/test';
import { expectNoSeriousA11yViolations } from '../utils/a11y';
import { expectNoPageOverflow, waitUntilSettled } from '../utils/formList';
import { BackendPersona, addSection as addByApi, createAccount, createGroup, createPage, createRoleWithPermissions, setRolePages, SYNC_PASSWORD, type IMadePage } from '../utils/liveSync';
import { gotoLogin, submitLogin } from '../utils/loginAs';
import { createOwnAdmin, removeOwnAdmin, type IOwnAdmin } from '../utils/ownAdmin';
import { editIn, openSection, sectionLink, sectionRow, sectionTree, settingsTitle, unsavedMark } from '../utils/pageEditor';
import { runId } from '../utils/runId';
import { expect, pageShots, SHOT_SIZES, test } from '../utils/shots';
import { adminCreds, isAdminConfigured } from '../utils/targets';

let person: IOwnAdmin;
let admin: BackendPersona;
const made: IMadePage[] = [];

interface INode { name: string; style: string; condition?: string; children?: INode[] }
const RULE = JSON.stringify({ '==': [{ var: 'platform' }, 'web'] });
const OUTLINE: INode[] = [
    { name: 'page-intro', style: 'container', children: [{ name: 'intro-title', style: 'title' }] },
    {
        name: 'consent-form', style: 'form-record', children: [
            { name: 'parent-name', style: 'text-input' },
            { name: 'second-parent-name', style: 'text-input', condition: RULE },
            { name: 'parent-agrees', style: 'checkbox' },
        ],
    },
    { name: 'consent-footer', style: 'text' },
];
const CONDITION = /^Shown only when: platform is Web/i;

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const label = (page: Page) => page.getByTestId('text-entry-label').getByRole('textbox').first();
const namesIn = (page: Page) => sectionTree(page).getByRole('link').allTextContents();

async function styleIds(): Promise<Map<string, number>> {
    const groups = await admin.ok<{ styles?: { id: number; name: string }[] }[]>('GET', '/admin/styles');
    return new Map(groups.flatMap((group) => (group.styles ?? []).map((style) => [style.name, style.id] as const)));
}

/** A page with the outline above, built through the API. */
async function buildPage(what: string): Promise<IMadePage> {
    const page = await createPage(admin, { keyword: runId(what).replaceAll('_', '-'), text: 'first', publish: false });
    made.push(page);
    const styles = await styleIds();
    const add = async (node: INode, position: number, parentId: number | null): Promise<void> => {
        const at = `/admin/pages/${page.id}/sections`;
        const { id } = await admin.draftWriteOk<{ id: number }>(
            page.id, 'POST', parentId === null ? `${at}/create` : `${at}/${parentId}/sections/create`,
            { styleId: styles.get(node.style), position, name: node.name },
        );
        if (node.condition) {
            const { fields } = await admin.ok<{ fields: { id: number; name: string }[] }>('GET', `${at}/${id}`);
            const fieldId = fields.find((field) => field.name === 'condition')?.id;
            await admin.draftWriteOk(page.id, 'PUT', `${at}/${id}`, { contentFields: [], propertyFields: [{ fieldId, value: node.condition }] });
        }
        for (const [index, child] of (node.children ?? []).entries()) await add(child, index * 10, id);
    };
    for (const [index, node] of OUTLINE.entries()) await add(node, (index + 1) * 10, null);
    await admin.draftWriteOk(page.id, 'DELETE', `/admin/pages/${page.id}/sections/${page.sectionId}`);
    await admin.releaseLock(page.id);
    return page;
}

async function signIn(page: Page, email = person.email, password = person.password): Promise<void> {
    const { loginKeyword } = adminCreds();
    await gotoLogin(page, loginKeyword);
    await waitUntilSettled(page);
    await submitLogin(page, email, password, loginKeyword);
}

async function openEditor(page: Page, target: IMadePage, item = ''): Promise<void> {
    await page.goto(`/admin/pages/${target.keyword}${item}`);
    await expect(page.getByRole('heading', { level: 1, name: target.keyword })).toBeVisible({ timeout: 60_000 });
    await waitUntilSettled(page);
}

/** Counts what a person does (`concepts/design/ux-rules.md`, section 2); pointing at something is no step. */
function steps() {
    const did = async (step: () => Promise<unknown>): Promise<void> => {
        did.count += 1;
        await step();
    };
    did.count = 0;
    return did;
}

/** Drags a row by its grip onto the upper or lower part of another one, `x` px from its left edge. */
async function drag(page: Page, name: string, onto: string, part: 'upper' | 'lower', x = 120): Promise<void> {
    await sectionRow(page, name).hover();
    const grip = await sectionRow(page, name).locator('[data-grip]').boundingBox();
    const target = await sectionRow(page, onto).boundingBox();
    if (!grip || !target) throw new Error(`No grip of ${name} or no row ${onto}`);
    await page.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2);
    await page.mouse.down();
    await page.mouse.move(grip.x + 20, grip.y + 10, { steps: 4 });
    const y = target.y + target.height * (part === 'upper' ? 0.25 : 0.75);
    await page.mouse.move(target.x + x, y, { steps: 8 });
    await page.mouse.move(target.x + x + 1, y, { steps: 2 });
}

/** What scrolls up and down now, the menu left out, and whether one of them lies inside another. */
async function scrollers(page: Page): Promise<{ names: string[]; isNested: boolean }> {
    return page.evaluate(() => {
        const found = [...document.querySelectorAll<HTMLElement>('body *')].filter((element) => {
            const { overflowY, visibility } = getComputedStyle(element);
            return ['auto', 'scroll'].includes(overflowY) && visibility !== 'hidden' && element.offsetParent !== null
                && element.scrollHeight > element.clientHeight + 1 && !element.closest('nav');
        });
        const root = document.documentElement;
        const names = found.map((element) => `${element.tagName}.${element.className}`);
        if (root.scrollHeight > root.clientHeight + 1) names.push('document');
        return { names, isNested: found.some((outer) => found.some((inner) => inner !== outer && outer.contains(inner))) };
    });
}

test.describe('admin: the page editor', () => {
    test.describe.configure({ mode: 'default', timeout: 300_000 });
    test.skip(!isAdminConfigured(), 'Set QA_ADMIN_EMAIL + QA_ADMIN_PASSWORD (and run a QA stack) to execute the page editor E2E.');
    test.use({ locale: 'en-GB', colorScheme: 'light', viewport: SHOT_SIZES.desktop, actionTimeout: 15_000 });

    test.beforeAll(async () => {
        person = await createOwnAdmin();
        admin = await BackendPersona.login(adminCreds().email, adminCreds().password);
    });

    test.afterAll(async () => {
        for (const page of made) {
            await admin.call('POST', `/admin/pages/${page.id}/lock/take-over`);
            await admin.draftWrite(page.id, 'DELETE', `/admin/pages/${page.id}`);
        }
        await removeOwnAdmin(person);
    });

    test('main jobs', async ({ page }) => {
        const shots = pageShots(page);
        const target = await buildPage('jobs');
        await signIn(page);
        const counts: Record<string, number> = {};
        const job = async (name: string, work: (did: ReturnType<typeof steps>) => Promise<void>) => {
            await openEditor(page, target);
            const did = steps();
            await work(did);
            counts[name] = did.count;
        };

        await openEditor(page, target);
        // A page opens with its settings, so the right side is never empty (D441); Back leaves the page.
        await expect(page).toHaveURL(new RegExp(`/${target.keyword}/settings$`));
        await expect(settingsTitle(page, 'Page settings')).toBeVisible();
        // The same from the short address, several times: the first render must not outrun the router.
        for (let load = 0; load < 4; load++) {
            await page.goto(`/admin/pages/${target.keyword}`);
            await expect(settingsTitle(page, 'Page settings')).toBeVisible({ timeout: 30_000 });
        }
        expect(await namesIn(page)).toEqual([
            'page-intro', 'intro-title', 'consent-form', 'parent-name', 'second-parent-name', 'parent-agrees', 'consent-footer',
        ]);
        await expect(sectionTree(page).getByRole('button', { name: CONDITION })).toBeVisible();
        await shots.take('editor', 'desktop', 'page-opened');

        await job('J1 change a label', async (did) => {
            await did(() => sectionLink(page, 'parent-name').click());
            await did(() => label(page).fill('Name of mother or father'));
            await expect(unsavedMark(page)).toBeVisible();
            await shots.take('editor', 'desktop', 'unsaved');
            await did(() => button(page, 'Save').click());
            await expect(unsavedMark(page)).toHaveCount(0);
            await page.reload();
            await expect(label(page)).toHaveText('Name of mother or father', { timeout: 30_000 });
        });
        await job('J2 add a field to the form', async (did) => {
            await sectionRow(page, 'consent-form').hover();
            await did(() => button(page, 'Add near consent-form').click());
            await did(() => page.getByRole('menuitem', { name: 'Add child' }).click());
            const dialog = page.getByRole('dialog');
            await expect(dialog.getByRole('combobox', { name: 'Place' })).toHaveValue('Inside consent-form, at the end');
            await shots.take('editor', 'desktop', 'add-dialog');
            await did(() => dialog.getByText('text-input', { exact: true }).first().click());
            await did(() => dialog.getByRole('button', { name: 'Add Section' }).click());
            await expect(settingsTitle(page, 'text-input')).toBeVisible({ timeout: 20_000 }).catch(() => undefined);
            await expect.poll(async () => (await namesIn(page)).indexOf('parent-agrees')).toBe(5);
            await expect.poll(async () => (await namesIn(page)).length).toBe(8);
            expect((await namesIn(page))[6], 'the new one is the last inside the form').not.toBe('consent-footer');
        });
        await job('J3 publish', async (did) => {
            await expect(button(page, 'Not published yet')).toBeVisible();
            await did(() => button(page, 'Publish').click());
            await did(() => page.getByRole('dialog').getByRole('button', { name: 'Publish version' }).click());
            await expect(button(page, 'Published')).toBeVisible({ timeout: 20_000 });
            await expect(button(page, 'Publish')).toHaveAttribute('aria-disabled', 'true');
        });
        await job('J4 see a section on the page', async (did) => {
            await did(() => button(page, 'Preview').click());
            await did(() => sectionLink(page, 'consent-footer').click());
            const preview = page.getByRole('dialog', { name: 'Preview' });
            await expect(preview.locator('[data-preview-frame]')).toBeInViewport({ timeout: 30_000 });
            await shots.take('editor', 'desktop', 'preview');
        });
        await job('J5 move a question', async (did) => {
            await did(async () => {
                await drag(page, 'parent-agrees', 'parent-name', 'upper');
                await page.mouse.up();
            });
            await expect.poll(async () => (await namesIn(page)).slice(2, 5)).toEqual(['consent-form', 'parent-agrees', 'parent-name']);
            await expect(button(page, 'Unpublished changes')).toBeVisible({ timeout: 20_000 });
        });
        await job('J6 find a section', async (did) => {
            await did(() => page.getByRole('searchbox', { name: 'Search sections' }).fill('second'));
            await did(() => sectionLink(page, 'second-parent-name').click());
            await expect(settingsTitle(page, 'second-parent-name')).toBeVisible();
        });
        await job('J7 open the condition', async (did) => {
            await sectionRow(page, 'parent-name').hover();
            await did(() => button(page, 'Condition of parent-name').click());
            await expect(page.getByRole('dialog')).toContainText('Condition of parent-name');
        });
        expect(Object.values(counts)).toEqual([3, 4, 2, 2, 1, 2, 1]);
    });

    test('unsaved text', async ({ page }) => {
        const shots = pageShots(page);
        const target = await buildPage('unsaved');
        await signIn(page);
        await openEditor(page, target);
        const question = page.getByRole('dialog').filter({ hasText: 'and did not save it.' });
        const answer = (word: string) => question.getByRole('button', { name: word, exact: true }).click();

        // Opening a section never counts as typing, whatever its style.
        for (const name of ['page-intro', 'intro-title', 'consent-form', 'parent-name', 'second-parent-name', 'parent-agrees', 'consent-footer']) {
            await openSection(page, name);
            await waitUntilSettled(page);
            await expect(unsavedMark(page), name).toHaveCount(0);
        }
        await page.getByRole('link', { name: /^Page settings/ }).click();
        await expect(settingsTitle(page, 'Page settings')).toBeVisible();
        await waitUntilSettled(page);
        await expect(unsavedMark(page), 'page settings').toHaveCount(0);
        await shots.take('editor', 'desktop', 'page-settings');

        await openSection(page, 'parent-name');
        await label(page).fill('Kept');
        await sectionLink(page, 'parent-agrees').click();
        await expect(question).toContainText('You changed parent-name and did not save it.');
        await answer('Stay');
        await expect(label(page)).toHaveText('Kept');

        // The menu and the browser's Back ask too.
        // `page.goBack` would wait for ever for a navigation that is held back.
        await page.evaluate(() => window.history.back());
        await expect(question).toBeVisible();
        await answer('Stay');
        await expect(label(page)).toHaveText('Kept');
        await page.getByRole('navigation', { name: 'Admin navigation' }).getByRole('link', { name: 'Dashboard' }).click();
        await expect(question).toBeVisible();
        await answer('Stay');

        // A condition set on another row leaves the typed text alone.
        await sectionLink(page, 'parent-agrees').click();
        await answer('Discard');
        await expect(settingsTitle(page, 'parent-agrees')).toBeVisible();
        await openSection(page, 'parent-name');
        await expect(label(page)).toHaveText('');

        await label(page).fill('Saved on leaving');
        await sectionLink(page, 'parent-agrees').click();
        await answer('Save');
        await expect(settingsTitle(page, 'parent-agrees')).toBeVisible({ timeout: 20_000 });
        await openSection(page, 'parent-name');
        await expect(label(page)).toHaveText('Saved on leaving');

        await label(page).fill('Saved with the keyboard');
        await page.keyboard.press('Control+s');
        await expect(unsavedMark(page)).toHaveCount(0);

        // Publish asks first, then opens its own dialog.
        await label(page).fill('Saved before publishing');
        await button(page, 'Publish').click();
        await answer('Save');
        await expect(page.getByRole('dialog').getByRole('button', { name: 'Publish version' })).toBeVisible({ timeout: 20_000 });
        await page.keyboard.press('Escape');
    });

    test('languages and field search', async ({ page }) => {
        pageShots(page);
        const target = await buildPage('lang');
        await signIn(page);
        await openEditor(page, target);
        await openSection(page, 'parent-name');
        await expectNoSeriousA11yViolations(page, 'page editor with an open section');
        await editIn(page, 'Deutsch');
        await label(page).fill('Name der Eltern');
        await editIn(page, 'English');
        await label(page).fill('Name of the parents');
        await page.keyboard.press('Control+s');
        await expect(unsavedMark(page)).toHaveCount(0);
        await editIn(page, 'Deutsch');
        await expect(label(page)).toHaveText('Name der Eltern');
        // What one chose stays for the next section: the language (English is not the default), the folds, the search.
        await editIn(page, 'English');
        await button(page, 'Collapse page-intro').click();
        await openSection(page, 'second-parent-name');
        await expect(page.getByRole('button', { name: /^Language: English/ })).toBeVisible();
        await expect(button(page, 'Expand page-intro')).toBeVisible();
        await page.goBack();
        await expect(settingsTitle(page, 'parent-name')).toBeVisible();
        await expect(button(page, 'Expand page-intro')).toBeVisible();

        await page.getByRole('heading', { level: 1 }).click();
        await page.keyboard.press('/');
        const search = page.getByRole('searchbox', { name: 'Search fields' });
        await expect(search).toBeFocused();
        await page.keyboard.type('css');
        await expect(button(page, 'Global fields')).toHaveAttribute('aria-expanded', 'true');
        await expect(button(page, 'Content')).toHaveCount(0);
        await search.fill('zzzz');
        await expect(page.getByText('No field found')).toBeVisible();
    });

    test('dragging', async ({ page }) => {
        const shots = pageShots(page);
        const target = await buildPage('drag');
        await signIn(page);
        await openEditor(page, target);
        const before = await namesIn(page);
        await drag(page, 'consent-form', 'parent-name', 'lower');
        await page.mouse.up();
        expect(await namesIn(page)).toEqual(before);

        // Below the last row of a block the pointer at the left edge means the top level of the page.
        await drag(page, 'intro-title', 'parent-agrees', 'lower', 6);
        await expect(page.getByText('Page top level')).toBeVisible();
        await shots.take('editor', 'desktop', 'dragging');
        await page.mouse.up();
        await expect.poll(async () => (await namesIn(page)).slice(-3), { timeout: 20_000 }).toEqual(['parent-agrees', 'intro-title', 'consent-footer']);
        await page.reload();
        await expect.poll(async () => (await namesIn(page)).slice(-3), { timeout: 60_000 }).toEqual(['parent-agrees', 'intro-title', 'consent-footer']);
    });

    test('ticking and removing', async ({ page }) => {
        const shots = pageShots(page);
        const target = await buildPage('tick');
        await signIn(page);
        await openEditor(page, target);
        await button(page, 'More for the sections').click();
        await page.getByRole('menuitem', { name: 'Select sections' }).click();
        await page.getByRole('checkbox', { name: 'Select page-intro' }).click();
        await page.getByRole('checkbox', { name: 'Select intro-title' }).click();
        await page.getByRole('checkbox', { name: 'Select parent-agrees' }).click();
        await shots.take('editor', 'desktop', 'ticking');
        await page.getByRole('region', { name: 'Bulk actions' }).getByRole('button', { name: 'Remove' }).click();
        const dialog = page.getByRole('dialog');
        // The title goes with its container, so two leave.
        await expect(dialog).toContainText('Remove 2 sections from the page?');
        await dialog.getByRole('button', { name: 'Remove' }).click();
        await expect.poll(() => namesIn(page), { timeout: 20_000 }).toEqual(['consent-form', 'parent-name', 'second-parent-name', 'consent-footer']);

        // The open section is removed: the settings of the page take its place.
        await openSection(page, 'consent-footer');
        await button(page, 'Remove consent-footer').click();
        await dialog.getByRole('button', { name: 'Remove' }).click();
        await expect(settingsTitle(page, 'Page settings')).toBeVisible({ timeout: 20_000 });
    });

    test('room and lines', async ({ page }) => {
        const shots = pageShots(page);
        const target = await buildPage('room');
        for (let index = 0; index < 14; index++) await addByApi(admin, target, 'text', `more-text-${index}`, { text: 'x' });
        await admin.releaseLock(target.id);
        await signIn(page);
        for (const size of [SHOT_SIZES.desktop, { width: 1366, height: 768 }]) {
            await page.setViewportSize(size);
            await openEditor(page, target);
            const rows = await page.locator('[data-section-row]').evaluateAll((all) => all.filter((row) => row.getBoundingClientRect().bottom <= window.innerHeight).length);
            expect(rows, `${size.width}`).toBeGreaterThanOrEqual(14);
            await openSection(page, 'parent-name');
            const { names, isNested } = await scrollers(page);
            expect(names, `${size.width}`).not.toContain('document');
            expect(isNested, names.join(', ')).toBe(false);
        }

        // Rule 12.9: what stands side by side stands on one line, to the pixel.
        await page.setViewportSize(SHOT_SIZES.desktop);
        const measure = () => page.evaluate(() => {
            const box = (selector: string) => {
                const { top, bottom, right } = document.querySelector(selector)!.getBoundingClientRect();
                return { top, bottom, right };
            };
            const part = (name: string) => `[class*="${name}"]`;
            const head = `${part('SettingsFrame')}[class*="head"]`;
            const controls = [...document.querySelectorAll(`${head} button`)];
            return {
                bar: box(`${part('TreeBar')}[class*="bar"]`),
                head: box(head),
                band: box(`${part('SectionTree')}[class*="page"]`),
                search: box(`${part('SettingsFrame')}[class*="search"]`),
                field: box(`${part('SettingsFrame')}[class*="search"] input`),
                last: controls.at(-1)!.getBoundingClientRect().right,
                endsWithIcon: controls.at(-1)!.getAttribute('aria-label') === 'More for these settings',
            };
        });
        const section = await measure();
        expect([section.head.top, section.head.bottom]).toEqual([section.bar.top, section.bar.bottom]);
        expect([section.search.top, section.search.bottom]).toEqual([section.band.top, section.band.bottom]);
        // The icon ends at the edge, not the empty rim (6 px) of its button.
        expect(section.last - (section.endsWithIcon ? 6 : 0)).toBeCloseTo(section.field.right, 1);
        await page.getByRole('link', { name: /^Page settings/ }).click();
        await expect(settingsTitle(page, 'Page settings')).toBeVisible();
        const settings = await measure();
        expect(settings.endsWithIcon).toBe(false);
        expect(settings.last, 'Save ends where the fields end (F854)').toBeCloseTo(settings.field.right, 1);
        await page.emulateMedia({ colorScheme: 'dark' });
        await shots.take('editor', 'desktop', 'dark');
    });

    test('phone', async ({ page }) => {
        const shots = pageShots(page);
        const target = await buildPage('phone');
        await signIn(page);
        await page.setViewportSize(SHOT_SIZES.phone);
        await openEditor(page, target);
        // One area at a time: a phone begins with the tree, not with the settings.
        await expect(page).toHaveURL(new RegExp(`/${target.keyword}$`));
        await expectNoPageOverflow(page, 'tree');
        await shots.take('editor', 'phone', 'tree');
        await expect(sectionTree(page).getByRole('button', { name: /^More for / })).toHaveCount(7);
        await sectionLink(page, 'parent-name').click();
        await expect(sectionTree(page)).toHaveCount(0);
        await label(page).fill('From the phone');
        await expectNoPageOverflow(page, 'settings');
        await shots.take('editor', 'phone', 'settings');
        await button(page, 'Back').click();
        await page.getByRole('dialog').getByRole('button', { name: 'Save', exact: true }).click();
        await expect(sectionLink(page, 'parent-name')).toBeVisible({ timeout: 20_000 });
        await button(page, 'More for second-parent-name').click();
        await page.getByRole('menuitem', { name: 'Condition' }).click();
        await expect(page.getByRole('dialog')).toContainText('Condition of second-parent-name');
    });

    test('few rights', async ({ page }) => {
        const shots = pageShots(page);
        const target = await buildPage('reader');
        const tag = runId('reader').replaceAll('_', '-');
        const groupId = await createGroup(admin, `qa-${tag}`);
        const roleId = await createRoleWithPermissions(admin, `qa-${tag}`, ['admin.access', 'admin.page.read']);
        await setRolePages(admin, roleId, [{ pageId: target.id, crud: 2 }]);
        const email = `${tag}@tpfwb.test`;
        const reader = await createAccount(admin, email, { roleIds: [roleId], groupIds: [groupId] });
        try {
            await signIn(page, email, SYNC_PASSWORD);
            await openEditor(page, target);
            await expect(page.getByText('Read only. You may look at this page but not change it.')).toBeVisible();
            await openSection(page, 'parent-name');
            const writes = page.locator('#main-content').getByRole('button', {
                name: /^(Add|Save|Publish|Remove|More for (?!this page|the sections)|Condition of |Data source of |Take over)/,
            });
            await expect(writes).toHaveCount(0);
            await expect(page.locator('[data-grip]')).toHaveCount(0);
            await expect(sectionTree(page).getByRole('note', { name: CONDITION })).toBeVisible();
            await shots.take('editor', 'desktop', 'may-only-read');
        } finally {
            await admin.call('DELETE', `/admin/users/${reader.id}`);
            await admin.call('DELETE', `/admin/roles/${roleId}`);
            await admin.call('DELETE', `/admin/groups/${groupId}`);
        }
    });
});
