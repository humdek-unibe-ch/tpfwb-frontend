/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it } from 'vitest';
import { DEMO_TABLES, demoSections, newSource } from '../../../dev-look/builders/demo-data';
import type { IBuilderSource } from '../builder.types';
import { problemsOf } from '../source-problems';

function savedSource(): IBuilderSource {
    const source = demoSections().find((section) => section.name === 'last-entry')?.sources[0];
    if (!source) throw new Error('no source');
    return source;
}

describe('what keeps a data source from being saved', () => {
    it('asks an untouched source for its name and its form', () => {
        expect(problemsOf(newSource(), DEMO_TABLES)).toEqual([
            { step: 1, at: 'name', text: 'Give this source a name.' },
            { step: 1, at: 'table', text: 'Choose a form or table.' },
        ]);
    });

    it('finds nothing in any saved source of the demo', () => {
        const sources = demoSections().flatMap((section) => section.sources);
        expect(sources).toHaveLength(6);
        expect(sources.flatMap((source) => problemsOf(source, DEMO_TABLES))).toEqual([]);
    });

    it('sends to step 2 for a rule without a value, a missing order and a wrong number', () => {
        const source = savedSource();
        const wrongNumber = { step: 2, at: 'limit', text: 'Enter a number from 1 to 1000.' };
        for (const limit of [0, null, 1001, 2.5]) expect(problemsOf({ ...source, limit }, DEMO_TABLES)).toEqual([wrongNumber]);
        expect(problemsOf({ ...source, give: 'last', limit: null, sort: [] }, DEMO_TABLES)).toEqual([]);
        const noValue = { kind: 'rule' as const, id: 'x', field: 'mood_today', operator: 'gte', values: [''] };
        expect(problemsOf({ ...source, sort: [], filter: { ...source.filter, items: [noValue] } }, DEMO_TABLES)).toEqual([
            { step: 2, at: 'rules', text: 'A rule has no value yet.' },
            { step: 2, at: 'sort', text: 'Say which records come first.' },
        ]);
    });

    it('sends to step 3 for chosen fields and new names that are not filled in', () => {
        const source: IBuilderSource = { ...savedSource(), give: 'JSON', isAllFields: false };
        const noField = { step: 3, at: 'fields', text: 'Choose at least one field, each with a name for its variable.' };
        const field = { id: 'f', field: 'note', variable: 'note', isVariableSaved: false, emptyText: '' };
        const rename = { id: 'n', field: 'note', name: ' ' };
        expect(problemsOf(source, DEMO_TABLES)).toEqual([noField]);
        expect(problemsOf({ ...source, fields: [field, { ...field, variable: '' }] }, DEMO_TABLES)).toEqual([noField]);
        expect(problemsOf({ ...source, fields: [field], renames: [rename] }, DEMO_TABLES))
            .toEqual([{ step: 3, at: 'renames', text: 'Choose a field and enter its new name.' }]);
        expect(problemsOf({ ...source, give: 'all', fields: [field], renames: [rename] }, DEMO_TABLES)).toEqual([]);
    });
});
