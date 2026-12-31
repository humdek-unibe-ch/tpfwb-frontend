/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it } from 'vitest';
import { DEMO_TABLES, demoSections, newSource } from '../../../dev-look/builders/demo-data';
import type { IBuilderSource } from '../builder.types';
import { GIVE_CHOICES, TIME_CHOICES, fieldsLine, givesAll, orderLine, whichDataLine, whichRecordsLine } from '../source-words';

function sourceOf(section: string, at = 0): IBuilderSource {
    const source = demoSections().find((entry) => entry.name === section)?.sources[at];
    if (!source) throw new Error(`no source in ${section}`);
    return source;
}
const [diary = null] = DEMO_TABLES;

describe('the quiet lines of a data source', () => {
    it('says which data', () => {
        expect(whichDataLine(newSource(), DEMO_TABLES)).toBe('Choose a form');
        expect(whichDataLine(sourceOf('last-entry'), DEMO_TABLES)).toBe('Daily diary, all records');
        expect(whichDataLine(sourceOf('last-entry', 1), DEMO_TABLES)).toBe('Weekly review, the last record');
        expect(whichDataLine({ ...newSource(), table: 'diary-daily' }, DEMO_TABLES)).toBe('Daily diary, the first record');
        expect(GIVE_CHOICES.map((choice) => givesAll({ ...newSource(), give: choice.value }))).toEqual([false, false, true, true, true]);
    });

    it('says which records', () => {
        const source = sourceOf('last-entry');
        expect(whichRecordsLine(source)).toBe('2 rules, last week');
        expect(whichRecordsLine({ ...source, timeRange: null, filter: { ...source.filter, items: source.filter.items.slice(0, 1) } })).toBe('1 rule');
        expect(whichRecordsLine(sourceOf('mood-list'))).toBe('Last week');
        expect(whichRecordsLine(newSource())).toBe('Every record');
        expect(TIME_CHOICES[0]).toEqual({ value: '', label: 'No limit' });
    });

    it('says which fields, and counts new names only for a list of records', () => {
        const source = sourceOf('mood-list');
        expect(fieldsLine(source)).toBe('2 fields, 1 renamed');
        expect(fieldsLine({ ...source, isAllFields: true })).toBe('All fields, 1 renamed');
        expect(fieldsLine({ ...source, give: 'all' })).toBe('2 fields');
        expect(fieldsLine(newSource())).toBe('All fields');
    });

    it('says order and number', () => {
        const source = sourceOf('last-entry');
        expect(orderLine(source, diary)).toBe('Newest entry first, at most 100');
        expect(orderLine({
            ...source, limit: null, sort: [{ column: 'entry_date', direction: 'asc' }, { column: 'mood_today', direction: 'desc' }],
        }, diary)).toBe('Oldest entry first, then mood today, highest first');
        expect(orderLine({ ...source, limit: null, sort: [{ column: 'mood_today', direction: 'asc' }] }, diary)).toBe('Mood today, lowest first');
        expect(orderLine(newSource(), null)).toBe('As saved');
    });
});
