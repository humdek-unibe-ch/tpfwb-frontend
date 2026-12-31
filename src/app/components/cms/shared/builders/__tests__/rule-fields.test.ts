/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it } from 'vitest';
import { DEMO_LISTS, DEMO_PLUGIN_CHECKS, DEMO_TABLES, DEMO_VARIABLES } from '../../../dev-look/builders/demo-data';
import { conditionFields, fieldOf, filterFields, variableField } from '../rule-fields';

const fields = conditionFields(DEMO_LISTS, DEMO_PLUGIN_CHECKS);
const labelsOf = (value: string) => fields.find((field) => field.value === value)?.operators.map((operator) => operator.label);

describe('what a rule can check', () => {
    it('offers the fields of a condition in one order, a plugin check with its description', () => {
        expect(fields.map((field) => [field.label, field.phrase, field.valueKind])).toEqual([
            ['User group', 'the user group', 'list'],
            ['Language', 'the language', 'list'],
            ['Platform', 'the platform', 'list'],
            ['Page keyword', 'the page', 'list'],
            ['Last login', 'the last login', 'datetime'],
            ['Current date', 'the date', 'date'],
            ['Current time', 'the time', 'time'],
            ['Current date and time', 'the date and time', 'datetime'],
            ['stats.sleep_score', 'stats.sleep_score', 'text'],
        ]);
        expect(fields.at(-1)?.note).toBe('Sleep score of the last seven days');
        expect(fields[0]?.choices).toHaveLength(4);
    });

    it('loses no comparison of today', () => {
        expect(labelsOf('user_group')).toEqual(['is one of', 'is none of']);
        for (const value of ['language', 'platform', 'page_keyword', 'stats.sleep_score']) expect(labelsOf(value)).toEqual(['is', 'is not']);
        const moments = ['is before', 'is until', 'is after', 'is from', 'is between', 'is not between'];
        expect(labelsOf('last_login')).toEqual(['is', 'is not', ...moments]);
        expect(labelsOf('current_date')).toEqual(['is', 'is not', ...moments]);
        expect(labelsOf('current_time')).toEqual(moments);
        expect(labelsOf('current_datetime')).toEqual(moments);
    });

    it('gives a variable all 18 comparisons, each with the values it takes', () => {
        const field = variableField({ token: 'mood.mood_today', label: 'Mood today' });
        expect(field).toMatchObject({ value: '{{mood.mood_today}}', label: 'Mood today', phrase: 'Mood today', valueKind: 'text' });
        expect(field.operators).toHaveLength(18);
        const taking = (takes: string) => field.operators.filter((operator) => operator.takes === takes).map((operator) => operator.value);
        expect(taking('none')).toEqual(['null', 'notNull']);
        expect(taking('many')).toEqual(['in', 'notIn']);
        expect(taking('two')).toEqual(['between', 'notBetween']);
    });

    it('takes the fields of a filter from the table, yes and no as a list', () => {
        const [diary] = DEMO_TABLES;
        if (!diary) throw new Error('no table');
        const filter = new Map(filterFields(diary).map((field) => [field.label, field]));
        expect(filter.get('Coffee after 16:00')).toMatchObject({
            valueKind: 'list', choices: [{ value: '1', label: 'Yes' }, { value: '0', label: 'No' }],
        });
        expect(filter.get('Entry date')?.valueKind).toBe('datetime');
        expect(filter.get('Mood today')?.valueKind).toBe('text');
        const takes = Object.fromEntries((filter.get('Mood today')?.operators ?? []).map((operator) => [operator.value, operator.takes]));
        expect(takes).toMatchObject({ gte: 'one', between: 'two', in: 'many', not_in: 'many', empty: 'none', not_empty: 'none' });
    });

    it('finds a listed field and a variable, names an unknown one, and knows when a field is gone', () => {
        expect(fieldOf(fields, DEMO_VARIABLES, 'language')?.label).toBe('Language');
        expect(fieldOf(fields, DEMO_VARIABLES, '{{weekly.mood_last_week}}')?.label).toBe('Mood last week');
        expect(fieldOf(fields, DEMO_VARIABLES, '{{diary.sleep_goal}}')).toMatchObject({ value: '{{diary.sleep_goal}}', label: 'Sleep goal' });
        expect(fieldOf(fields, DEMO_VARIABLES, 'mood_old')).toBeNull();
    });
});
