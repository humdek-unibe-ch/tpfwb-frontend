/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it } from 'vitest';
import { DATA_VIEW_FIELD_ORDER, isListFieldShown } from '../list-field-visibility';

/** The 26 fields of a `data-view` (style fields + four section settings). */
const DATA_VIEW_FIELDS = [
    'view_mode',
    'data_table',
    'load_record_from',
    'list_columns',
    'list_fixed_filter',
    'own_entries_only',
    'label_not_found',
    'title',
    'spacing',
    'list_layout',
    'list_row_css',
    'page_size',
    'list_sort',
    'list_controls',
    'detail_url',
    'list_key',
    'label_empty',
    'label_search',
    'allow_export',
    'label_export',
    'show_language_preview',
    'text_length',
    'condition',
    'data_config',
    'css',
    'css_mobile',
] as const;

/** P5-A5: one-record mode leaves exactly these (plus nothing from the hide list). */
const ONE_RECORD_SHOWN = [
    'view_mode',
    'data_table',
    'load_record_from',
    'list_columns',
    'list_fixed_filter',
    'own_entries_only',
    'label_not_found',
    'title',
    'spacing',
    'condition',
    'data_config',
    'css',
    'css_mobile',
] as const;

describe('isListFieldShown', () => {
    it('one record', () => {
        const shown = DATA_VIEW_FIELDS.filter((name) =>
            isListFieldShown('data-view', name, { viewMode: 'record', allowExport: false }),
        );
        expect(shown).toEqual([...ONE_RECORD_SHOWN]);
    });

    it('a list', () => {
        const shown = DATA_VIEW_FIELDS.filter((name) =>
            isListFieldShown('data-view', name, { viewMode: 'list', allowExport: false }),
        );
        expect(shown).not.toContain('load_record_from');
        expect(shown).not.toContain('label_not_found');
        expect(shown).toContain('list_layout');
        expect(shown).toContain('page_size');
        expect(shown).toContain('view_mode');
    });

    it('the export label follows its switch', () => {
        expect(
            isListFieldShown('data-view', 'label_export', { viewMode: 'list', allowExport: false }),
        ).toBe(false);
        expect(
            isListFieldShown('entry-form-list', 'label_export', { viewMode: 'list', allowExport: true }),
        ).toBe(true);
        expect(
            isListFieldShown('data-view', 'label_export', { viewMode: 'record', allowExport: true }),
        ).toBe(false);
    });

    it('another style', () => {
        for (const name of DATA_VIEW_FIELDS) {
            expect(isListFieldShown('button', name, { viewMode: 'record', allowExport: false })).toBe(true);
            expect(isListFieldShown(undefined, name, { viewMode: 'list', allowExport: true })).toBe(true);
        }
    });
});

describe('DATA_VIEW_FIELD_ORDER', () => {
    it('starts with the setup order of one record', () => {
        expect([...DATA_VIEW_FIELD_ORDER]).toEqual([
            'view_mode',
            'data_table',
            'load_record_from',
            'list_columns',
            'list_fixed_filter',
            'own_entries_only',
            'label_not_found',
        ]);
    });
});
