/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import type { RuleGroupType, RuleType, RQBJsonLogic } from 'react-querybuilder';
import { parseJsonLogic } from 'react-querybuilder/parseJsonLogic';

/** Names for the ids a condition or a data source holds. What a person may not read is missing: the id stands then. */
export interface ISectionNames {
    languages: Record<string, string>;
    platforms: Record<string, string>;
    tables: Record<string, string>;
}

const FIELDS: Record<string, string> = {
    user_group: 'group',
    current_date: 'the date',
    current_datetime: 'date and time',
    current_time: 'the time',
    page_keyword: 'the page',
    platform: 'platform',
    language: 'language',
    last_login: 'the last login',
};
const MOMENTS = ['current_date', 'current_datetime', 'current_time', 'last_login'];

const OPERATORS: Record<string, string> = {
    '=': 'is', '!=': 'is not', in: 'is', notIn: 'is not', '<': 'is below', '<=': 'is at most', '>': 'is above', '>=': 'is at least',
    between: 'is between', notBetween: 'is not between', contains: 'contains', doesNotContain: 'does not contain',
    beginsWith: 'begins with', doesNotBeginWith: 'does not begin with', endsWith: 'ends with', doesNotEndWith: 'does not end with',
    null: 'is empty', notNull: 'is not empty',
};
const MOMENT_OPERATORS: Record<string, string> = {
    '<': 'is before', '<=': 'is until', '>': 'is after', '>=': 'is from',
};

const UNREADABLE = 'a rule that cannot be shown in words';

function valueWords(rule: RuleType, names: ISectionNames): string {
    const values: unknown[] = Array.isArray(rule.value) ? rule.value : String(rule.value ?? '').split(',');
    const known = { language: names.languages, platform: names.platforms }[rule.field] ?? {};
    const words = values.map((value) => {
        const text = String(value).trim();
        return known[text] ?? (MOMENTS.includes(rule.field) ? text.replace('T', ' ') : text);
    });
    return words.join(rule.operator.toLowerCase().includes('between') ? ' and ' : ' or ');
}

function ruleWords(rule: RuleType, names: ISectionNames): string {
    const field = FIELDS[rule.field] ?? rule.field.trim();
    const operator = (MOMENTS.includes(rule.field) ? MOMENT_OPERATORS[rule.operator] : undefined)
        ?? OPERATORS[rule.operator] ?? rule.operator;
    if (rule.operator === 'null' || rule.operator === 'notNull') return `${field} ${operator}`;
    return `${field} ${operator} ${valueWords(rule, names)}`;
}

function groupWords(group: RuleGroupType, names: ISectionNames): string {
    const parts = group.rules.map((rule) => ('rules' in rule ? `(${groupWords(rule, names)})` : ruleWords(rule, names)));
    return `${group.not ? 'not ' : ''}${parts.join(group.combinator === 'or' ? ' or ' : ' and ')}`;
}

/**
 * The rules of a stored condition (JSON Logic) in words: one entry per rule that must hold, alternatives in one entry.
 * A condition that is set always gives at least one entry, also when it cannot be read, so its sign never goes missing.
 */
export function conditionWords(condition: unknown, names: ISectionNames): string[] {
    const text = typeof condition === 'string' ? condition.trim() : condition ? JSON.stringify(condition) : '';
    if (text === '') return [];
    try {
        const group = parseJsonLogic(JSON.parse(text) as RQBJsonLogic);
        if (group.rules.length === 0) return [UNREADABLE];
        if (group.combinator === 'or' || group.not) return [groupWords(group, names)];
        return group.rules.map((rule) => ('rules' in rule ? groupWords(rule, names) : ruleWords(rule, names)));
    } catch {
        return [UNREADABLE];
    }
}

const RETRIEVES: Record<string, string> = { first: 'first entry', last: 'last entry' };

/** The stored data sources in words: the table and which entries. Set but unreadable still gives an entry. */
export function dataSourceWords(dataConfig: unknown, names: ISectionNames): string[] {
    const text = dataConfig === null || dataConfig === undefined ? '' : String(dataConfig).trim();
    if (text === '' || text === '[]') return [];
    try {
        const sources = JSON.parse(text) as unknown;
        if (!Array.isArray(sources) || sources.length === 0) return ['data that cannot be shown in words'];
        return sources.map((source: Record<string, unknown>) => {
            const table = String(source.table ?? '');
            const entries = RETRIEVES[String(source.retrieve ?? 'first')] ?? 'all entries';
            const own = source.current_user === false ? '' : ' of the person';
            return `${names.tables[table] ?? (String(source.scope ?? '') || `table ${table}`)}, ${entries}${own}`;
        });
    } catch {
        return ['data that cannot be shown in words'];
    }
}
