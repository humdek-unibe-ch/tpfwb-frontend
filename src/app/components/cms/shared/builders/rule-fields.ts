/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { operatorOptions } from '../field-components/form-list/form-list-editor.utils';
import type { IBuilderTable, IChoice, IOperator, IRuleField, IVariableChoice, TTakes, TValueKind } from './builder.types';

const TAKES: Readonly<Record<string, TTakes>> = {
    null: 'none', notNull: 'none', empty: 'none', not_empty: 'none',
    between: 'two', notBetween: 'two',
    in: 'many', notIn: 'many', not_in: 'many',
};

/** How many values a comparison needs, also for a field nobody knows any more. */
export function takesOf(operator: string): TTakes {
    return TAKES[operator] ?? 'one';
}

const toOperators = (entries: ReadonlyArray<readonly [string, string]>): IOperator[] =>
    entries.map(([value, label]) => ({ value, label, takes: takesOf(value) }));

const EQUALITY = [['=', 'is'], ['!=', 'is not']] as const;
const MEMBERSHIP = [['in', 'is one of'], ['notIn', 'is none of']] as const;
const RANGE = [['between', 'is between'], ['notBetween', 'is not between']] as const;
const MOMENT = [['<', 'is before'], ['<=', 'is until'], ['>', 'is after'], ['>=', 'is from'], ...RANGE] as const;

/** Every comparison today's builder offers for a custom field. */
const VARIABLE = [
    ...EQUALITY,
    ['<', 'is less than'], ['>', 'is more than'], ['<=', 'is at most'], ['>=', 'is at least'],
    ['contains', 'contains'], ['beginsWith', 'starts with'], ['endsWith', 'ends with'],
    ['doesNotContain', 'does not contain'], ['doesNotBeginWith', 'does not start with'], ['doesNotEndWith', 'does not end with'],
    ['null', 'is empty'], ['notNull', 'is not empty'],
    ...MEMBERSHIP, ...RANGE,
] as const;

/** What a condition can check: the eight fixed fields, then the checks of the plugins. */
export function conditionFields(
    lists: { groups: IChoice[]; languages: IChoice[]; platforms: IChoice[]; pages: IChoice[] },
    plugins: Array<{ name: string; description: string }>,
): IRuleField[] {
    return [
        { value: 'user_group', label: 'User group', phrase: 'the user group', valueKind: 'list', choices: lists.groups, operators: toOperators(MEMBERSHIP) },
        { value: 'language', label: 'Language', phrase: 'the language', valueKind: 'list', choices: lists.languages, operators: toOperators(EQUALITY) },
        { value: 'platform', label: 'Platform', phrase: 'the platform', valueKind: 'list', choices: lists.platforms, operators: toOperators(EQUALITY) },
        { value: 'page_keyword', label: 'Page keyword', phrase: 'the page', valueKind: 'list', choices: lists.pages, operators: toOperators(EQUALITY) },
        { value: 'last_login', label: 'Last login', phrase: 'the last login', valueKind: 'datetime', operators: toOperators([...EQUALITY, ...MOMENT]) },
        { value: 'current_date', label: 'Current date', phrase: 'the date', valueKind: 'date', operators: toOperators([...EQUALITY, ...MOMENT]) },
        { value: 'current_time', label: 'Current time', phrase: 'the time', valueKind: 'time', operators: toOperators(MOMENT) },
        { value: 'current_datetime', label: 'Current date and time', phrase: 'the date and time', valueKind: 'datetime', operators: toOperators(MOMENT) },
        ...plugins.map(({ name, description }): IRuleField => ({
            value: name, label: name, note: description, phrase: name, valueKind: 'text', operators: toOperators(EQUALITY),
        })),
    ];
}

/** A variable as what is checked. */
export function variableField(variable: IVariableChoice): IRuleField {
    return {
        value: `{{${variable.token}}}`, label: variable.label, phrase: variable.label, valueKind: 'text', operators: toOperators(VARIABLE),
    };
}

const KINDS: Readonly<Record<string, TValueKind>> = { boolean: 'list', date: 'date', datetime: 'datetime' };

/** Stands beside a field that every record has. */
export const AUTOMATIC_NOTE = 'in every record';

/** What the filter of a data source can check: the fields of its table. */
export function filterFields(table: IBuilderTable): IRuleField[] {
    return table.fields.map(({ value, label, type, isAutomatic }) => ({
        value,
        label,
        ...(isAutomatic ? { note: AUTOMATIC_NOTE } : {}),
        phrase: label,
        valueKind: KINDS[type] ?? 'text',
        ...(type === 'boolean' ? { choices: [{ value: '1', label: 'Yes' }, { value: '0', label: 'No' }] } : {}),
        operators: operatorOptions(type).map((option) => ({ ...option, takes: takesOf(option.value) })),
    }));
}

/** The name of a variable, and whether it can be used here. An unknown one is named after the last part of its token. */
export function variableLabel(token: string, variables: IVariableChoice[]): { label: string; isKnown: boolean } {
    const known = variables.find((variable) => variable.token === token);
    if (known) return { label: known.label, isKnown: true };
    const words = token.slice(token.lastIndexOf('.') + 1).replaceAll('_', ' ');
    return { label: words.charAt(0).toUpperCase() + words.slice(1), isKnown: false };
}

/** What a rule checks: a listed field, or a variable, also an unknown one. Null = the field is gone. */
export function fieldOf(fields: IRuleField[], variables: IVariableChoice[], value: string): IRuleField | null {
    const listed = fields.find((field) => field.value === value);
    if (listed) return listed;
    const token = /^\{\{([^{}]+)\}\}$/.exec(value.trim())?.[1]?.trim();
    return token ? variableField({ token, label: variableLabel(token, variables).label }) : null;
}
