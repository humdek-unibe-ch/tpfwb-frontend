/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it } from 'vitest';
import type { IBuilderSource } from '../../../shared/builders/builder.types';
import { demoSections, newSource } from '../demo-data';
import { demoRecords, routeNamesIn } from '../demo-records';

function sourceOf(section: string, name: string): IBuilderSource {
    const source = demoSections().find((entry) => entry.name === section)?.sources.find((entry) => entry.name === name);
    if (!source) throw new Error(`no source ${name} in ${section}`);
    return source;
}
const ids = (source: IBuilderSource, samples: Record<string, string> = {}) => demoRecords(source, samples).map((record) => record.id);

describe('the records a data source would load', () => {
    it('filters, keeps to the last week and puts the newest first', () => {
        expect(ids(sourceOf('last-entry', 'mood'))).toEqual(['r1', 'r2', 'r3', 'r4', 'r5']);
        expect(Object.keys(demoRecords(sourceOf('last-entry', 'mood'), {})[0] ?? {}).slice(0, 3)).toEqual(['id', 'entry_date', 'mood_today']);
    });

    it('follows nine rules with a group, and leaves out a rule without a value', () => {
        const source = sourceOf('walk-summary', 'mood');
        expect(ids(source)).toEqual(['r1', 'r3', 'r4', 'r5']);
        const unfinished = { kind: 'rule' as const, id: 'x', field: 'mood_today', operator: 'gte', values: [''] };
        expect(ids({ ...source, filter: { ...source.filter, items: [...source.filter.items, unfinished] } })).toEqual(['r1', 'r3', 'r4', 'r5']);
    });

    it('loads nothing without the value of the address, and the right ones with a sample', () => {
        const source = sourceOf('day-view', 'day');
        expect(routeNamesIn(source)).toEqual(['day']);
        expect(routeNamesIn(sourceOf('last-entry', 'mood'))).toEqual([]);
        expect(ids(source)).toEqual([]);
        expect(ids(source, { day: '' })).toEqual([]);
        expect(ids(source, { day: '2026-12-28' })).toEqual(['r1', 'r2', 'r3']);
    });

    it('shows only the own records when asked to, sorted as asked and cut at the limit', () => {
        const source: IBuilderSource = { ...newSource(), table: 'diary-daily', give: 'all' };
        expect(ids(source)).toEqual(['r1', 'r6', 'r4', 'r9', 'r11']);
        const sort: IBuilderSource['sort'] = [{ column: 'mood_today', direction: 'asc' }, { column: 'entry_date', direction: 'asc' }];
        expect(ids({ ...source, sort, limit: 3 })).toEqual(['r11', 'r6', 'r4']);
    });

    it('gives one record for the last and for the first', () => {
        expect(ids(sourceOf('last-entry', 'weekly'))).toEqual(['w1']);
        expect(ids({ ...sourceOf('last-entry', 'weekly'), give: 'first' })).toEqual(['w2']);
    });

    it('holds only the chosen fields, under their new names', () => {
        const records = demoRecords(sourceOf('mood-list', 'mood'), {});
        expect(records).toHaveLength(8);
        expect(records[0]).toEqual({ id: 'r1', mood: '4', hours_of_sleep: '7.5' });
        for (const record of records) expect(Object.keys(record)).toEqual(['id', 'mood', 'hours_of_sleep']);
    });

    it('finds records by what every record has', () => {
        const filter: IBuilderSource['filter'] = {
            kind: 'group', id: 'g', mode: 'all', items: [{ kind: 'rule', id: 'x', field: 'user_name', operator: 'eq', values: ['Lena'] }],
        };
        expect(ids({ ...newSource(), table: 'assessment-form', give: 'all', isOwnOnly: false })).toEqual(['a1', 'a2']);
        expect(ids({ ...newSource(), table: 'assessment-form', give: 'all', isOwnOnly: false, filter })).toEqual(['a1']);
    });

    it('has none without a form', () => {
        expect(ids(newSource())).toEqual([]);
    });
});
