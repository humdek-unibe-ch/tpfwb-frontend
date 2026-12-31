/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import dayjs, { type ManipulateType } from 'dayjs';
import type { IDataConfigSort, TDataConfigTimeRange } from '@tpfwb/shared';
import type { IBuilderSource, IBuilderTable, IRule, IRuleGroup } from '../../shared/builders/builder.types';
import { filterFields } from '../../shared/builders/rule-fields';
import { isIncomplete } from '../../shared/builders/rule-tree';
import { givesAll } from '../../shared/builders/source-words';
import { DEMO_NOW, DEMO_TABLES } from './demo-data';

/** The made-up records, and which of them a data source would load. The filter works like the server's. */

interface IDemoRecord { isOwn: boolean; values: Record<string, string> }

const PREVIEW_LIMIT = 25;

/** Values of the variables; `route.day` has none, so the demo asks for a sample. */
const DEMO_VALUES: Readonly<Record<string, string>> = {
    'mood.mood_today': '4',
    'weekly.mood_last_week': '3',
    'globals.greeting': 'Hello',
    'system.user_name': 'Lena',
};

const YES = '1';
const NO = '0';

const diary = (
    id: string, entryDate: string, mood: string, sleep: string, note: string, woke: string, coffee: string, walk: string, place: string, isOwn: boolean,
): IDemoRecord => ({
    isOwn,
    values: {
        id, entry_date: entryDate, mood_today: mood, hours_of_sleep: sleep, note, woke_up: woke, coffee_late: coffee, walk, place,
    },
});

const ANSWERS = ['Never', 'Sometimes', 'Often', 'Always'];

/** Long forms: one answer per question. */
const assessment = (id: string, entryDate: string, isOwn: boolean, step: number): IDemoRecord => ({
    isOwn,
    values: {
        id, entry_date: entryDate,
        ...Object.fromEntries(Array.from({ length: 50 }, (_, index) => [`question_${index + 1}`, ANSWERS[(index * step) % ANSWERS.length] ?? ''])),
    },
});

const RECORDS: Readonly<Record<string, IDemoRecord[]>> = {
    'diary-daily': [
        diary('r1', '2026-12-29T21:14', '4', '7.5', 'Slept well after the walk', '0', NO, YES, 'Home', true),
        diary('r2', '2026-12-29T20:02', '3', '6', 'Long day at work, tired', '2', NO, NO, 'Work', false),
        diary('r3', '2026-12-28T21:40', '5', '8', 'Visit from my sister', '0', NO, YES, 'Home', false),
        diary('r4', '2026-12-27T22:05', '3', '5.5', 'Woke up twice', '2', NO, YES, '', true),
        diary('r5', '2026-12-26T19:48', '4', '7', 'Quiet day at home', '1', NO, YES, 'Home', false),
        diary('r6', '2026-12-28T20:15', '2', '4.5', 'Could not sleep', '4', YES, NO, 'Home', true),
        diary('r7', '2026-12-27T21:30', '4', '7', '', '0', NO, YES, 'Work', false),
        diary('r8', '2026-12-25T20:10', '1', '3.5', 'Headache all day', '5', YES, NO, 'Home', false),
        diary('r9', '2026-12-20T21:00', '4', '8', 'Snow in the morning', '0', NO, YES, 'Home', true),
        diary('r10', '2026-12-18T21:20', '5', '7.5', 'Good news today', '1', NO, YES, 'Work', false),
        diary('r11', '2026-12-12T22:10', '2', '5', '', '3', YES, NO, '', true),
        diary('r12', '2026-12-05T20:45', '3', '6.5', 'First snow', '1', NO, YES, 'Home', false),
    ],
    'weekly-review': [
        { isOwn: true, values: { id: 'w1', entry_date: '2026-12-28T18:00', mood_last_week: '3', hours_outside: '5' } },
        { isOwn: true, values: { id: 'w2', entry_date: '2026-12-21T18:00', mood_last_week: '4', hours_outside: '9' } },
    ],
    'assessment-form': [assessment('a1', '2026-12-28T09:12', true, 3), assessment('a2', '2026-12-27T14:40', false, 1)],
};

const RANGE_UNITS: Readonly<Record<TDataConfigTimeRange, ManipulateType>> = {
    last_hour: 'hour', last_day: 'day', last_week: 'week', last_month: 'month', last_year: 'year',
};

/** The value with its variables filled in; null when one has neither a demo value nor a sample. */
function filledIn(value: string, samples: Record<string, string>): string | null {
    let isComplete = true;
    const text = value.replace(/\{\{([^{}]+)\}\}/g, (_, raw: string) => {
        const token = raw.trim();
        const sample = token.startsWith('route.') ? samples[token.slice('route.'.length)]?.trim() : undefined;
        const found = DEMO_VALUES[token] ?? sample;
        if (!found) isComplete = false;
        return found ?? '';
    });
    return isComplete ? text : null;
}

/** The answer, or what the server keeps with every record. */
function valueOf(record: IDemoRecord, field: string): string {
    const automatic: Record<string, string> = {
        record_id: record.values.id ?? '', id_users: record.isOwn ? 'u1' : 'u2', user_code: record.isOwn ? 'LENA-01' : 'NOAH-02',
        user_name: record.isOwn ? 'Lena' : 'Noah', triggerType: 'finished',
    };
    return record.values[field] ?? automatic[field] ?? '';
}

/** Below 0 when `a` comes before `b`. A day without a time means its begin. */
function compare(a: string, b: string, type: string): number {
    if (type === 'number') return Number(a) - Number(b);
    const comparable = (value: string) => (type === 'datetime' && value.length === 10 ? `${value}T00:00` : value.trim().toLowerCase());
    const [left, right] = [comparable(a), comparable(b)];
    return left === right ? 0 : left < right ? -1 : 1;
}

function fitsRule(rule: IRule, record: IDemoRecord, type: string, samples: Record<string, string>): boolean {
    const stored = valueOf(record, rule.field);
    if (rule.operator === 'empty') return stored === '';
    if (rule.operator === 'not_empty') return stored !== '';

    const values = rule.values.map((value) => filledIn(value, samples));
    if (values.includes(null)) return false;
    const [first = '', second = ''] = values.map((value) => (value ?? '').trim());
    const isOneOf = () => first.split(',').some((part) => part.trim() !== '' && compare(stored, part.trim(), type) === 0);

    if (stored === '') return rule.operator === 'neq' || rule.operator === 'not_in';
    switch (rule.operator) {
        case 'eq': return compare(stored, first, type) === 0;
        case 'neq': return compare(stored, first, type) !== 0;
        case 'gt': return compare(stored, first, type) > 0;
        case 'gte': return compare(stored, first, type) >= 0;
        case 'lt': return compare(stored, first, type) < 0;
        case 'lte': return compare(stored, first, type) <= 0;
        case 'between': return compare(stored, first, type) >= 0 && compare(stored, second, type) <= 0;
        case 'in': return isOneOf();
        case 'not_in': return !isOneOf();
        case 'contains': return stored.toLowerCase().includes(first.toLowerCase());
        case 'starts_with': return stored.toLowerCase().startsWith(first.toLowerCase());
        case 'ends_with': return stored.toLowerCase().endsWith(first.toLowerCase());
        default: return false;
    }
}

/** A rule without a value does not count, and a group without a rule fits every record. */
function fits(group: IRuleGroup, record: IDemoRecord, table: IBuilderTable, samples: Record<string, string>): boolean {
    const fields = filterFields(table);
    const results = group.items.flatMap((item) => {
        if (item.kind === 'group') return [fits(item, record, table, samples)];
        if (isIncomplete(item, fields)) return [];
        const type = table.fields.find((field) => field.value === item.field)?.type ?? 'text';
        return [fitsRule(item, record, type, samples)];
    });
    if (results.length === 0) return true;
    return group.mode === 'all' ? results.every(Boolean) : results.some(Boolean);
}

/** Without an order the newest record comes first; only "the first record" is then the oldest, as on the server. */
function orderOf(source: IBuilderSource): IDataConfigSort[] {
    if (source.sort.length > 0) return source.sort;
    return [{ column: 'entry_date', direction: source.give === 'first' ? 'asc' : 'desc' }];
}

/** The names of the route values the filter uses, each once: `{{route.day}}` → `day`. */
export function routeNamesIn(source: IBuilderSource): string[] {
    const names = new Set<string>();
    const collect = (group: IRuleGroup): void => {
        for (const item of group.items) {
            if (item.kind === 'group') {
                collect(item);
                continue;
            }
            for (const match of item.values.join(' ').matchAll(/\{\{\s*route\.([^{}]+?)\s*\}\}/g)) {
                if (match[1]) names.add(match[1]);
            }
        }
    };
    collect(source.filter);
    return [...names];
}

/** The records the page would load; `samples` holds the sample values by route name. */
export function demoRecords(source: IBuilderSource, samples: Record<string, string>): Array<Record<string, string>> {
    const table = DEMO_TABLES.find((entry) => entry.name === source.table);
    if (!table) return [];

    const typeOf = (column: string) => table.fields.find((field) => field.value === column)?.type ?? 'text';
    const from = source.timeRange === null
        ? '' : dayjs(DEMO_NOW).subtract(1, RANGE_UNITS[source.timeRange]).format('YYYY-MM-DDTHH:mm');
    const order = orderOf(source);
    const limit = givesAll(source) ? Math.min(source.limit ?? PREVIEW_LIMIT, PREVIEW_LIMIT) : 1;

    const records = (RECORDS[table.name] ?? [])
        .filter((record) => record.isOwn || !source.isOwnOnly)
        .filter((record) => (record.values.entry_date ?? '') >= from)
        .filter((record) => fits(source.filter, record, table, samples))
        .sort((a, b) => {
            for (const { column, direction } of order) {
                const difference = compare(a.values[column] ?? '', b.values[column] ?? '', typeOf(column));
                if (difference !== 0) return direction === 'desc' ? -difference : difference;
            }
            return 0;
        })
        .slice(0, Math.max(limit, 0));

    const columns = source.isAllFields ? table.fields.map((field) => field.value) : source.fields.map((field) => field.field);
    const nameOf = (column: string) =>
        (source.give === 'JSON' ? source.renames.find((rename) => rename.field === column)?.name.trim() : '') || column;
    const shown = (column: string, value: string) => (typeOf(column) === 'boolean' && value !== '' ? (value === YES ? 'Yes' : 'No') : value);

    return records.map((record) => Object.fromEntries([
        ['id', record.values.id ?? ''],
        ...columns.filter((column) => column !== '').map((column) => [nameOf(column), shown(column, valueOf(record, column))]),
    ]) as Record<string, string>);
}
