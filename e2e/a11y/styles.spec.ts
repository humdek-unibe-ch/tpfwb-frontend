/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * Accessibility of every public web style, plus the skip-link keyboard path,
 * media transcripts and the publish warning for images without alt text.
 *
 * Reads the public web styles from `@tpfwb/shared/registry`, creates one
 * published `qa_` page per style group through the admin API, checks each
 * page with axe, and deletes the pages.
 */
import { BASE_STYLE_REGISTRY, getStylePlatforms, type IStyleRegistryEntry } from '@tpfwb/shared/registry';
import { adminCreds } from '../utils/targets';
import { loginAs } from '../utils/loginAs';
import { expectNoSeriousA11yViolationsWhole } from '../utils/a11y';
import { waitUntilSettled } from '../utils/formList';
import { runId } from '../utils/runId';
import { expect, pageShots, test } from '../utils/shots';
import { BackendPersona } from '../utils/liveSync';
import type { Page } from '@playwright/test';

test.describe.configure({ timeout: 600_000, mode: 'serial' });

/**
 * Styles that cannot stand on a public page of their own. Nested styles sit
 * inside their parent; form inputs sit inside `form-log`. The rest need a
 * bound table or another section and stay on this list.
 */
const CANNOT_STAND_ALONE: Record<string, string> = {
    'grid-column': 'a grid column is drawn only inside a grid',
    'card-segment': 'a card segment is drawn only inside a card',
    'accordion-item': 'an accordion item is drawn only inside an accordion',
    tab: 'a tab is drawn only inside tabs',
    'list-item': 'a list item is drawn only inside a list',
    'timeline-item': 'a timeline item is drawn only inside a timeline',
    'progress-section': 'a progress section is drawn only inside progress-root',
    input: 'a form input is drawn inside a form',
    'text-input': 'a form input is drawn inside a form',
    textarea: 'a form input is drawn inside a form',
    'rich-text-editor': 'a form input is drawn inside a form',
    select: 'a form input is drawn inside a form',
    radio: 'a form input is drawn inside a form',
    checkbox: 'a form input is drawn inside a form',
    slider: 'a form input is drawn inside a form',
    'range-slider': 'a form input is drawn inside a form',
    datepicker: 'a form input is drawn inside a form',
    switch: 'a form input is drawn inside a form',
    combobox: 'a form input is drawn inside a form',
    'color-input': 'a form input is drawn inside a form',
    'color-picker': 'a form input is drawn inside a form',
    'file-input': 'a form input is drawn inside a form',
    'number-input': 'a form input is drawn inside a form',
    'segmented-control': 'a form input is drawn inside a form',
    rating: 'a form input is drawn inside a form',
    loop: 'a loop needs a bound data table and an item template',
    'data-view': 'a data view needs a bound data table',
    'entry-form-list': 'an entry list needs a bound data table and its inputs',
    'ref-container': 'a ref container needs another section to point at',
    'two-factor-auth': 'without a login challenge the style sends the visitor to the login page',
};

const NESTED_PARENT: Record<string, string> = {
    'grid-column': 'grid',
    'card-segment': 'card',
    'accordion-item': 'accordion',
    tab: 'tabs',
    'list-item': 'list',
    'timeline-item': 'timeline',
    'progress-section': 'progress-root',
};

const FORM_INPUTS = new Set([
    'input', 'text-input', 'textarea', 'rich-text-editor', 'select', 'radio', 'checkbox',
    'slider', 'range-slider', 'datepicker', 'switch', 'combobox', 'color-input', 'color-picker',
    'file-input', 'number-input', 'segmented-control', 'rating',
]);

const FILL_NAMES = new Set([
    'text', 'title', 'label', 'content', 'alt', 'img_src', 'poster_src', 'video_src',
    'captions_src', 'transcript', 'sources', 'href', 'url', 'cite', 'placeholder',
    'description', 'caption', 'aria_label',
]);

const IMAGE_PLACEHOLDER =
    'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjAwIiBoZWlnaHQ9IjIwMCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48cmVjdCB3aWR0aD0iMTAwJSIgaGVpZ2h0PSIxMDAlIiBmaWxsPSIjZGRkIi8+PC9zdmc+';

const CAPTIONS_SRC =
    'data:text/vtt;charset=utf-8,WEBVTT%0A%0A00:00:00.000%20-->%2000:00:05.000%0AHello';

interface IField {
    id: number;
    name: string;
    translatable?: number | boolean;
    type?: string;
}

interface IMadePage {
    id: number;
    keyword: string;
}

function publicWebStyles(): Array<[string, IStyleRegistryEntry]> {
    return Object.entries(BASE_STYLE_REGISTRY).filter(([name]) => getStylePlatforms(name).includes('web'));
}

function pageIdOf(created: { id?: number; id_pages?: number }): number {
    const id = created.id ?? created.id_pages;
    expect(id, 'created page id').toBeDefined();
    return id as number;
}

function sampleFor(styleName: string, field: IField): string {
    if (field.name === 'alt') return `${styleName} description`;
    if (field.name === 'img_src' || field.name === 'poster_src') return IMAGE_PLACEHOLDER;
    if (field.name === 'video_src') return 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4';
    if (field.name === 'captions_src') return CAPTIONS_SRC;
    if (field.name === 'transcript') return '<p>Spoken words</p>';
    if (field.name === 'href' || field.name === 'url') return '/';
    if (field.name === 'sources') {
        return JSON.stringify([{ source: 'https://interactive-examples.mdn.mozilla.net/media/cc0-audio/t-rex-roar.mp3', type: 'audio/mpeg' }]);
    }
    if (field.name === 'label' || field.name === 'title' || field.name === 'content' || field.name === 'text') {
        return `${styleName} sample`;
    }
    return `${styleName} ${field.name}`;
}

async function languagesOf(admin: BackendPersona): Promise<number[]> {
    const list = await admin.ok<Array<{ id: number }>>('GET', '/admin/languages');
    return list.map((language) => language.id);
}

async function styleIdsOf(admin: BackendPersona): Promise<Map<string, number>> {
    const groups = await admin.ok<Array<{ styles?: Array<{ id: number; name: string }> }>>('GET', '/admin/styles');
    const ids = new Map<string, number>();
    for (const group of groups) {
        for (const style of group.styles ?? []) {
            ids.set(style.name, style.id);
        }
    }
    return ids;
}

async function createPage(admin: BackendPersona, keyword: string): Promise<IMadePage> {
    const created = await admin.ok<{ id?: number; id_pages?: number }>('POST', '/admin/pages', {
        keyword,
        pageAccessTypeCode: 'web',
        url: `/${keyword}`,
        openAccess: true,
    });
    return { id: pageIdOf(created), keyword };
}

async function fillSection(admin: BackendPersona, pageId: number, sectionId: number, styleName: string, languages: number[]): Promise<void> {
    const detail = await admin.ok<{ fields?: IField[] }>('GET', `/admin/pages/${pageId}/sections/${sectionId}`);
    const fields = detail.fields ?? [];
    const contentFields: Array<{ fieldId: number; languageId: number; value: string }> = [];
    const propertyFields: Array<{ fieldId: number; value: string }> = [];
    for (const field of fields) {
        if (!field?.id || !field.name) continue;
        if (!FILL_NAMES.has(field.name)) continue;
        const value = sampleFor(styleName, field);
        if (value === '') continue;
        const translatable = field.translatable === true || field.translatable === 1;
        if (translatable) {
            for (const languageId of languages) {
                contentFields.push({ fieldId: field.id, languageId, value });
            }
        } else {
            propertyFields.push({ fieldId: field.id, value });
        }
    }
    if (contentFields.length === 0 && propertyFields.length === 0) return;
    await admin.draftWriteOk(pageId, 'PUT', `/admin/pages/${pageId}/sections/${sectionId}`, { contentFields, propertyFields });
}

async function createRootSection(
    admin: BackendPersona,
    pageId: number,
    styleId: number,
    name: string,
    position: number,
): Promise<number> {
    const created = await admin.draftWriteOk<{ id: number }>(pageId, 'POST', `/admin/pages/${pageId}/sections/create`, {
        styleId,
        position,
        name,
    });
    return created.id;
}

async function createChildSection(
    admin: BackendPersona,
    pageId: number,
    parentId: number,
    styleId: number,
    name: string,
    position: number,
): Promise<number> {
    const created = await admin.draftWriteOk<{ id: number }>(
        pageId,
        'POST',
        `/admin/pages/${pageId}/sections/${parentId}/sections/create`,
        { styleId, position, name },
    );
    return created.id;
}

async function removePage(admin: BackendPersona, pageId: number): Promise<void> {
    await admin.draftWrite(pageId, 'DELETE', `/admin/pages/${pageId}`);
}

async function createGroupPage(
    admin: BackendPersona,
    keyword: string,
    styles: string[],
    styleIds: Map<string, number>,
    languages: number[],
): Promise<IMadePage> {
    const made = await createPage(admin, keyword);
    const pageId = made.id;
    const placed = new Set<string>();
    let position = 0;
    const formIdByPage = { current: 0 };

    const ensureForm = async (): Promise<number> => {
        if (formIdByPage.current) return formIdByPage.current;
        const styleId = styleIds.get('form-log');
        expect(styleId, 'form-log style').toBeDefined();
        const id = await createRootSection(admin, pageId, styleId as number, `${keyword}_form`, position);
        position += 10;
        await fillSection(admin, pageId, id, 'form-log', languages);
        formIdByPage.current = id;
        placed.add('form-log');
        return id;
    };

    for (const styleName of styles) {
        if (placed.has(styleName)) continue;
        const styleId = styleIds.get(styleName);
        expect(styleId, `style ${styleName} is in the admin catalogue`).toBeDefined();

        if (FORM_INPUTS.has(styleName)) {
            const formId = await ensureForm();
            const childId = await createChildSection(admin, pageId, formId, styleId as number, `${keyword}_${styleName}`, position);
            position += 10;
            await fillSection(admin, pageId, childId, styleName, languages);
            placed.add(styleName);
            continue;
        }

        const parentStyle = NESTED_PARENT[styleName];
        if (parentStyle) {
            let parentId: number | undefined;
            if (!placed.has(parentStyle)) {
                const parentStyleId = styleIds.get(parentStyle);
                expect(parentStyleId, `parent style ${parentStyle}`).toBeDefined();
                parentId = await createRootSection(admin, pageId, parentStyleId as number, `${keyword}_${parentStyle}`, position);
                position += 10;
                await fillSection(admin, pageId, parentId, parentStyle, languages);
                placed.add(parentStyle);
            }
            if (parentId === undefined) {
                parentId = await createRootSection(admin, pageId, styleIds.get(parentStyle) as number, `${keyword}_${parentStyle}_again`, position);
                position += 10;
                await fillSection(admin, pageId, parentId, parentStyle, languages);
            }
            const childId = await createChildSection(admin, pageId, parentId, styleId as number, `${keyword}_${styleName}`, position);
            position += 10;
            await fillSection(admin, pageId, childId, styleName, languages);
            if (styleName === 'accordion-item' || styleName === 'tab' || styleName === 'timeline-item' || styleName === 'card-segment' || styleName === 'grid-column') {
                const textId = styleIds.get('text');
                if (textId) {
                    const textSection = await createChildSection(admin, pageId, childId, textId, `${keyword}_${styleName}_text`, 0);
                    await fillSection(admin, pageId, textSection, 'text', languages);
                }
            }
            placed.add(styleName);
            continue;
        }

        if (CANNOT_STAND_ALONE[styleName] && !FORM_INPUTS.has(styleName) && !NESTED_PARENT[styleName]) {
            placed.add(styleName);
            continue;
        }

        const sectionId = await createRootSection(admin, pageId, styleId as number, `${keyword}_${styleName}`, position);
        position += 10;
        await fillSection(admin, pageId, sectionId, styleName, languages);
        placed.add(styleName);

        if (styleName === 'grid' || styleName === 'card' || styleName === 'accordion' || styleName === 'tabs' || styleName === 'list' || styleName === 'timeline' || styleName === 'progress-root') {
            const childName = Object.entries(NESTED_PARENT).find(([, parent]) => parent === styleName)?.[0];
            if (childName && styles.includes(childName) && !placed.has(childName)) {
                const childStyleId = styleIds.get(childName);
                if (childStyleId) {
                    const childId = await createChildSection(admin, pageId, sectionId, childStyleId, `${keyword}_${childName}`, 0);
                    await fillSection(admin, pageId, childId, childName, languages);
                    placed.add(childName);
                }
            }
        }
    }

    await admin.draftWriteOk(pageId, 'POST', `/admin/pages/${pageId}/versions/publish`, {});
    await admin.releaseLock(pageId);
    return made;
}

async function expandPublishing(page: Page): Promise<void> {
    const expand = page.getByRole('button', { name: 'Expand Publishing' });
    if (await expand.count()) {
        await expand.click();
    }
}

test('every public web style is on a page or on the reasoned list', async ({ page }) => {
    const shots = pageShots(page);
    const admin = adminCreds();
    const persona = await BackendPersona.login(admin.email, admin.password);
    const languages = await languagesOf(persona);
    const styleIds = await styleIdsOf(persona);
    const styles = publicWebStyles();
    const names = styles.map(([name]) => name);

    for (const name of names) {
        expect(styleIds.has(name) || CANNOT_STAND_ALONE[name], `style ${name} is catalogued`).toBeTruthy();
    }

    const byGroup = new Map<string, string[]>();
    for (const [name, entry] of styles) {
        const group = entry.category;
        const list = byGroup.get(group) ?? [];
        list.push(name);
        byGroup.set(group, list);
    }

    const made: IMadePage[] = [];
    try {
        for (const [group, groupStyles] of byGroup) {
            const keyword = runId(`a11y_${group}`);
            made.push(await createGroupPage(persona, keyword, groupStyles, styleIds, languages));
        }

        const covered = new Set<string>();
        for (const [group] of byGroup) {
            const pageMade = made.find((item) => item.keyword.includes(`a11y_${group}`));
            expect(pageMade, `page for ${group}`).toBeDefined();
            await page.goto(`/${pageMade!.keyword}`);
            await waitUntilSettled(page);
            await expect(page, `public styles ${group} stayed on the page`).toHaveURL(new RegExp(`/${pageMade!.keyword}`));
            await expectNoSeriousA11yViolationsWhole(page, `public styles ${group}`);
            for (const name of byGroup.get(group) ?? []) {
                covered.add(name);
            }
        }

        const missing = names.filter((name) => !covered.has(name) && !CANNOT_STAND_ALONE[name]);
        expect(missing, 'every public style is on a page or on the reasoned list').toEqual([]);

        const skipPage = made.find((item) => item.keyword.includes('a11y_layout')) ?? made[0];
        await page.goto(`/${skipPage.keyword}`);
        await waitUntilSettled(page);
        await expect(page).toHaveURL(new RegExp(`/${skipPage.keyword}`));
        await page.evaluate(() => {
            document.querySelectorAll('nextjs-portal').forEach((node) => node.remove());
            const active = document.activeElement;
            if (active instanceof HTMLElement) active.blur();
        });
        await page.keyboard.press('Tab');
        const skip = page.getByRole('link', { name: /skip to content|zum inhalt springen/i });
        await expect(skip).toBeFocused();
        await shots.take('skip-link', 'desktop', 'focused');
        await shots.take('skip-link', 'phone', 'focused');
        await page.keyboard.press('Enter');
        await expect(page.locator('#main-content')).toBeFocused();
    } finally {
        for (const item of made) {
            await removePage(persona, item.id);
        }
    }
});

test('video captions, transcript and audio transcript', async ({ page }) => {
    const shots = pageShots(page);
    const admin = adminCreds();
    const persona = await BackendPersona.login(admin.email, admin.password);
    const languages = await languagesOf(persona);
    const styleIds = await styleIdsOf(persona);
    const keyword = runId('a11y_media');
    const created = await createPage(persona, keyword);
    try {
        const videoId = await createRootSection(persona, created.id, styleIds.get('video') as number, `${keyword}_video`, 0);
        await fillSection(persona, created.id, videoId, 'video', languages);
        const audioId = await createRootSection(persona, created.id, styleIds.get('audio') as number, `${keyword}_audio`, 10);
        await fillSection(persona, created.id, audioId, 'audio', languages);
        await persona.draftWriteOk(created.id, 'POST', `/admin/pages/${created.id}/versions/publish`, {});
        await persona.releaseLock(created.id);

        await page.goto(`/${keyword}`);
        await waitUntilSettled(page);
        await expect(page.locator('video')).toBeVisible();
        await expect(page.locator('video track[kind="captions"]')).toHaveCount(1);
        const transcripts = page.locator('details');
        await transcripts.nth(0).locator('summary').click();
        await shots.take('media-video', 'desktop', 'captions-transcript');
        await shots.take('media-video', 'phone', 'captions-transcript');
        await transcripts.nth(1).locator('summary').click();
        await shots.take('media-audio', 'desktop', 'transcript');
        await shots.take('media-audio', 'phone', 'transcript');
        await expect(page.locator('audio')).toBeVisible();
    } finally {
        await removePage(persona, created.id);
    }
});

test('publish dialog names images without a description', async ({ page }) => {
    const shots = pageShots(page);
    const admin = adminCreds();
    await loginAs(page, admin.email, admin.password, admin.loginKeyword);
    const persona = await BackendPersona.login(admin.email, admin.password);
    const languages = await languagesOf(persona);
    const styleIds = await styleIdsOf(persona);

    async function makeImagePage(withAlt: boolean): Promise<IMadePage & { sectionName: string }> {
        const keyword = runId(withAlt ? 'a11y_alt' : 'a11y_noalt');
        const created = await createPage(persona, keyword);
        const sectionName = `${keyword}_image`;
        const sectionId = await createRootSection(persona, created.id, styleIds.get('image') as number, sectionName, 0);
        const detail = await persona.ok<{ fields?: IField[] }>('GET', `/admin/pages/${created.id}/sections/${sectionId}`);
        const fields = detail.fields ?? [];
        const src = fields.find((field) => field.name === 'img_src');
        const alt = fields.find((field) => field.name === 'alt');
        const contentFields: Array<{ fieldId: number; languageId: number; value: string }> = [];
        const propertyFields: Array<{ fieldId: number; value: string }> = [];
        if (src) {
            if (src.translatable === true || src.translatable === 1) {
                for (const languageId of languages) contentFields.push({ fieldId: src.id, languageId, value: IMAGE_PLACEHOLDER });
            } else {
                propertyFields.push({ fieldId: src.id, value: IMAGE_PLACEHOLDER });
            }
        }
        if (withAlt && alt) {
            for (const languageId of languages) contentFields.push({ fieldId: alt.id, languageId, value: 'A described image' });
        }
        await persona.draftWriteOk(created.id, 'PUT', `/admin/pages/${created.id}/sections/${sectionId}`, { contentFields, propertyFields });
        await persona.releaseLock(created.id);
        return { ...created, sectionName };
    }

    const withAlert = await makeImagePage(false);
    const withoutAlert = await makeImagePage(true);
    try {
        await page.goto(`/admin/pages/${withAlert.keyword}`);
        await waitUntilSettled(page);
        await expandPublishing(page);
        await page.getByTestId('page-publish-button').click();
        const dialog = page.getByRole('dialog');
        await expect(dialog.getByText('Images without a description')).toBeVisible();
        await expect(dialog.getByText(withAlert.sectionName)).toBeVisible();
        await expect(page.getByRole('button', { name: 'Publish Version' })).toBeEnabled();
        await shots.take('publish-dialog', 'desktop', 'with-alert');

        await page.goto(`/admin/pages/${withoutAlert.keyword}`);
        await waitUntilSettled(page);
        await expandPublishing(page);
        await page.getByTestId('page-publish-button').click();
        await expect(page.getByText('Images without a description')).toHaveCount(0);
        await shots.take('publish-dialog', 'desktop', 'without-alert');
    } finally {
        // Leave the editor first: it keeps the page's lock, and asking for the lock of a deleted page is a 404.
        await page.goto('about:blank');
        await removePage(persona, withAlert.id);
        await removePage(persona, withoutAlert.id);
    }
});
