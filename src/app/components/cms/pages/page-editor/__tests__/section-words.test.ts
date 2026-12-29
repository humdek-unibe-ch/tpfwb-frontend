/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it } from 'vitest';
import { rulesToJsonLogic } from '../../../../../../utils/json-logic-conversion.utils';
import { conditionWords, dataSourceWords } from '../section-words';

const names = { languages: { 2: 'German' }, platforms: { web: 'Web' }, tables: { 31: 'Sleep diary' } };
const stored = (combinator: 'and' | 'or', rules: { field: string; operator: string; value: unknown }[]) =>
    rulesToJsonLogic({ combinator, rules });

describe('a condition in words', () => {
    it('gives each rule that must hold a line of its own, with names for ids', () => {
        expect(conditionWords(stored('and', [
            { field: 'user_group', operator: 'in', value: 'Intervention' },
            { field: 'language', operator: '=', value: '2' },
            { field: 'current_date', operator: '<', value: '2027-01-31' },
        ]), names)).toEqual(['group is Intervention', 'language is German', 'the date is before 2027-01-31']);
    });

    it('keeps alternatives together', () => {
        expect(conditionWords(stored('or', [
            { field: 'platform', operator: '=', value: 'web' },
            { field: 'language', operator: '!=', value: '9' },
        ]), names)).toEqual(['platform is Web or language is not 9']);
    });

    it('says nothing for no condition, and never hides one it cannot read', () => {
        for (const none of [null, undefined, '', '  ']) expect(conditionWords(none, names)).toEqual([]);
        for (const odd of ['{not json', '{"unknown_operator":[1,2]}']) {
            expect(conditionWords(odd, names), odd).toEqual(['a rule that cannot be shown in words']);
        }
    });
});

describe('data sources in words', () => {
    it('names the table, which entries and whose', () => {
        expect(dataSourceWords(JSON.stringify([
            { table: 31, scope: 'diary', retrieve: 'last', current_user: true },
            { table: '77', scope: 'tips', retrieve: 'all', current_user: false },
        ]), names)).toEqual(['Sleep diary, last entry of the person', 'tips, all entries']);
    });

    it('says nothing for no source, and never hides one it cannot read', () => {
        for (const none of [null, '', '[]']) expect(dataSourceWords(none, names)).toEqual([]);
        expect(dataSourceWords('oops', names)).toEqual(['data that cannot be shown in words']);
    });
});
