/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import type { TDataConfigRetrieve } from '@tpfwb/shared';
import type { IBuilderSource, IBuilderTable, IChoice } from './builder.types';
import { countRules } from './rule-tree';

export const GIVE_CHOICES: Array<IChoice & { value: TDataConfigRetrieve }> = [
    { value: 'first', label: 'The first record' },
    { value: 'last', label: 'The last record' },
    { value: 'all', label: 'All records, as one text with commas' },
    { value: 'all_as_array', label: 'All records, as a list per field' },
    { value: 'JSON', label: 'All records, as a list of records' },
];

/** `''` stands for no limit, which is stored as null. */
export const TIME_CHOICES: IChoice[] = [
    { value: '', label: 'No limit' },
    { value: 'last_hour', label: 'Last hour' },
    { value: 'last_day', label: 'Last day' },
    { value: 'last_week', label: 'Last week' },
    { value: 'last_month', label: 'Last month' },
    { value: 'last_year', label: 'Last year' },
];

const lowerFirst = (text: string): string => text.charAt(0).toLowerCase() + text.slice(1);
const counted = (count: number, word: string): string => `${count} ${word}${count === 1 ? '' : 's'}`;

/** Whether the source gives all records, so it needs an order and a limit. */
export function givesAll(source: IBuilderSource): boolean {
    return source.give === 'all' || source.give === 'all_as_array' || source.give === 'JSON';
}

/** The quiet line of step 1. */
export function whichDataLine(source: IBuilderSource, tables: IBuilderTable[]): string {
    if (source.table.trim() === '') return 'Choose a form';
    const label = tables.find((table) => table.name === source.table)?.label ?? source.table;
    const records = givesAll(source) ? 'all records' : source.give === 'last' ? 'the last record' : 'the first record';
    return `${label}, ${records}`;
}

/** The quiet line of step 2. */
export function whichRecordsLine(source: IBuilderSource): string {
    const rules = countRules(source.filter);
    const time = source.timeRange ? TIME_CHOICES.find((choice) => choice.value === source.timeRange)?.label ?? source.timeRange : '';
    if (rules === 0) return time || 'Every record';
    return time ? `${counted(rules, 'rule')}, ${lowerFirst(time)}` : counted(rules, 'rule');
}

/** The quiet line of step 3. Renamed fields count only where they can be renamed. */
export function fieldsLine(source: IBuilderSource): string {
    const fields = source.isAllFields ? 'All fields' : counted(source.fields.length, 'field');
    return source.give === 'JSON' && source.renames.length > 0 ? `${fields}, ${source.renames.length} renamed` : fields;
}

/** The folded line `Order and number`. */
export function orderLine(source: IBuilderSource, table: IBuilderTable | null): string {
    const order = source.sort.map(({ column, direction }, index) => {
        const label = table?.fields.find((field) => field.value === column)?.label ?? column;
        const words = column === 'entry_date'
            ? `${direction === 'desc' ? 'Newest' : 'Oldest'} entry first`
            : `${label}, ${direction === 'desc' ? 'highest' : 'lowest'} first`;
        return index === 0 ? words : lowerFirst(words);
    }).join(', then ') || 'As saved';
    return source.limit === null ? order : `${order}, at most ${source.limit}`;
}
