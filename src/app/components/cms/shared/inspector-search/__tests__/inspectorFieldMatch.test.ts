/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it } from 'vitest';
import { countMatchingFields, isTypingTarget, matchesFieldQuery } from '../inspectorFieldMatch';

describe('matchesFieldQuery', () => {
    const field = {
        id: '1',
        label: 'Submit label',
        name: 'label_submit',
        help: 'Shown on the save button',
    };

    it('matches label, name and help text (case-insensitive)', () => {
        expect(matchesFieldQuery(field, 'submit')).toBe(true);
        expect(matchesFieldQuery(field, 'LABEL_SUBMIT')).toBe(true);
        expect(matchesFieldQuery(field, 'save button')).toBe(true);
        expect(matchesFieldQuery(field, 'zzz')).toBe(false);
    });

    it('counts matches and treats empty query as all', () => {
        const fields = [field, { id: '2', name: 'url', label: 'URL' }];
        expect(countMatchingFields(fields, '')).toBe(2);
        expect(countMatchingFields(fields, 'url')).toBe(1);
        expect(countMatchingFields(fields, 'zzz')).toBe(0);
    });
});

describe('isTypingTarget', () => {
    it('detects inputs and contenteditable surfaces', () => {
        const input = document.createElement('input');
        expect(isTypingTarget(input)).toBe(true);

        const div = document.createElement('div');
        expect(isTypingTarget(div)).toBe(false);

        const editable = document.createElement('div');
        editable.setAttribute('contenteditable', 'true');
        expect(isTypingTarget(editable)).toBe(true);
    });
});
