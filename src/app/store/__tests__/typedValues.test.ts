/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { beforeEach, describe, expect, it } from 'vitest';
import { isPageUnsaved, usePageFormStore } from '../pageFormStore';
import { isSectionUnsaved, sectionValues, useSectionFormStore, type ISectionFormState } from '../sectionFormStore';

const values = (over: Partial<ISectionFormState> = {}): ISectionFormState => ({
    sectionName: 'parent-name', properties: { css: '', required: false }, fields: { label: { 1: 'Name', 2: '' } }, itemTexts: {}, ...over,
});
const section = () => useSectionFormStore.getState();

beforeEach(() => {
    section().reset();
    usePageFormStore.getState().reset();
});

describe('what is typed and not saved', () => {
    it('is nothing after loading, whatever way an editor says "empty"', () => {
        expect(isSectionUnsaved(section())).toBe(false);
        section().load(5, values());
        section().setContentField('label', 2, '<p></p>');
        section().setPropertyField('not_there_before', '');
        expect(isSectionUnsaved(section())).toBe(false);
        section().setContentField('label', 1, 'Names');
        expect(isSectionUnsaved(section())).toBe(true);
        section().setContentField('label', 1, 'Name');
        expect(isSectionUnsaved(section())).toBe(false);
    });

    it('stays when the server answers again, and takes what changed elsewhere', () => {
        section().load(5, values());
        section().setContentField('label', 1, 'Typed');
        // A condition was set on the row, and another field was changed elsewhere.
        section().load(5, values({ properties: { css: '', required: true, condition: '{}' }, fields: { label: { 1: 'Name', 2: 'Neu' } } }));
        expect(sectionValues(section())).toEqual(values({
            properties: { css: '', required: true, condition: '{}' }, fields: { label: { 1: 'Typed', 2: 'Neu' } },
        }));
        expect(isSectionUnsaved(section())).toBe(true);
    });

    it('goes with another section, with Discard, and is saved only as far as it was sent', () => {
        section().load(5, values());
        section().setContentField('label', 1, 'Sent');
        const sent = sectionValues(section());
        section().setContentField('label', 1, 'Typed meanwhile');
        section().markSaved(sent);
        expect(isSectionUnsaved(section())).toBe(true);
        section().discard();
        expect(section().fields.label[1]).toBe('Sent');
        section().setContentField('label', 1, 'Typed');
        section().load(6, values({ sectionName: 'other' }));
        expect(section().fields.label[1]).toBe('Name');
        expect(isSectionUnsaved(section())).toBe(false);
    });

    it('works the same for the page', () => {
        const page = () => usePageFormStore.getState();
        page().load(7, {
            keyword: 'home', url: '/home', headless: false, openAccess: false, pageAccessType: 'web', surface: 'public', routes: [], fields: {},
        });
        expect(isPageUnsaved(page())).toBe(false);
        page().setOpenAccess(true);
        expect(isPageUnsaved(page())).toBe(true);
        page().discard();
        expect(isPageUnsaved(page())).toBe(false);
    });
});
