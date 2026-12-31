/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import type { TDataConfigTimeRange } from '@tpfwb/shared';
import type { IBuilderSource, IBuilderTable, IRule, IRuleGroup } from './builder.types';
import { takesOf } from './rule-fields';
import { newId } from './rule-tree';
import { GIVE_CHOICES, TIME_CHOICES } from './source-words';

/** Data sources as text, in the shape of `data_config`, so they can be moved to another section. */

type TJson = Record<string, unknown>;

const isObject = (value: unknown): value is TJson => typeof value === 'object' && value !== null && !Array.isArray(value);
const objectsIn = (value: unknown): TJson[] => (Array.isArray(value) ? value.filter(isObject) : []);
const textOf = (value: unknown): string => (typeof value === 'string' || typeof value === 'number' ? String(value) : '');

function valueToJson(rule: IRule): unknown {
    const takes = takesOf(rule.operator);
    if (takes === 'none') return undefined;
    if (takes === 'two') return rule.values;
    const [value = ''] = rule.values;
    return takes === 'many' ? value.split(',').map((part) => part.trim()).filter(Boolean) : value;
}

function filterToJson(group: IRuleGroup): TJson {
    return {
        mode: group.mode === 'all' ? 'and' : 'or',
        children: group.items.map((item) => (item.kind === 'group'
            ? filterToJson(item)
            : { column: item.field, operator: item.operator, value: valueToJson(item) })),
    };
}

function sourceToJson(source: IBuilderSource): TJson {
    return {
        scope: source.name,
        table: source.table,
        retrieve: source.give,
        current_user: source.isOwnOnly,
        filter: filterToJson(source.filter),
        ...(source.timeRange ? { time_range: source.timeRange } : {}),
        ...(source.sort.length > 0 ? { sort: source.sort } : {}),
        ...(source.limit === null ? {} : { limit: source.limit }),
        all_fields: source.isAllFields,
        fields: source.fields.map(({ field, variable, emptyText }) => ({ field_name: field, field_holder: variable, not_found_text: emptyText })),
        map_fields: source.renames.map(({ field, name }) => ({ field_name: field, field_new_name: name })),
    };
}

export function sourcesToText(sources: IBuilderSource[]): string {
    return JSON.stringify(sources.map(sourceToJson), null, 2);
}

function ruleFromJson(json: TJson): IRule {
    const operator = textOf(json.operator);
    const takes = takesOf(operator);
    const list = Array.isArray(json.value) ? json.value.map(textOf) : [textOf(json.value)];
    const values = takes === 'none' ? [] : takes === 'two' ? [list[0] ?? '', list[1] ?? ''] : [list.join(', ')];
    return { kind: 'rule', id: newId(), field: textOf(json.column), operator, values };
}

function filterFromJson(json: unknown): IRuleGroup {
    const group = isObject(json) ? json : {};
    return {
        kind: 'group',
        id: newId(),
        mode: group.mode === 'or' ? 'any' : 'all',
        items: objectsIn(group.children).map((child) => (Array.isArray(child.children) ? filterFromJson(child) : ruleFromJson(child))),
    };
}

/** `mood` → `mood_2` when the name is taken: a name stands for one source of the section. */
function freeName(name: string, taken: string[]): string {
    if (!taken.includes(name)) return name;
    let number = 2;
    while (taken.includes(`${name}_${number}`)) number += 1;
    return `${name}_${number}`;
}

export interface IPastedSources {
    sources: IBuilderSource[];
    /** Forms that are not here; the person chooses another one. */
    missingTables: string[];
}

/** The data sources in a pasted text; null = it holds none. They are new here, so their names can still be changed. */
export function sourcesFromText(text: string, taken: string[], tables: IBuilderTable[]): IPastedSources | null {
    let json: unknown;
    try {
        json = JSON.parse(text);
    } catch {
        return null;
    }
    const entries = Array.isArray(json) ? json : [json];
    const isSource = (entry: unknown): entry is TJson => isObject(entry)
        && typeof entry.scope === 'string' && GIVE_CHOICES.some((choice) => choice.value === entry.retrieve);
    if (entries.length === 0 || !entries.every(isSource)) return null;

    const names = [...taken];
    const missingTables: string[] = [];
    const sources = entries.map((entry): IBuilderSource => {
        const name = freeName(textOf(entry.scope), names);
        names.push(name);
        const table = textOf(entry.table);
        const isHere = tables.some((one) => one.name === table);
        if (!isHere && table !== '') missingTables.push(table);
        const timeRange = TIME_CHOICES.find((choice) => choice.value !== '' && choice.value === entry.time_range)?.value;
        return {
            id: newId(),
            name,
            isNameSaved: false,
            table: isHere ? table : '',
            give: GIVE_CHOICES.find((choice) => choice.value === entry.retrieve)?.value ?? 'first',
            isOwnOnly: entry.current_user !== false,
            filter: filterFromJson(entry.filter),
            timeRange: (timeRange as TDataConfigTimeRange | undefined) ?? null,
            sort: objectsIn(entry.sort).map((row) => ({ column: textOf(row.column), direction: row.direction === 'desc' ? 'desc' : 'asc' })),
            limit: typeof entry.limit === 'number' ? entry.limit : null,
            isAllFields: entry.all_fields !== false,
            fields: objectsIn(entry.fields).map((row) => ({
                id: newId(), field: textOf(row.field_name), variable: textOf(row.field_holder), isVariableSaved: false, emptyText: textOf(row.not_found_text),
            })),
            renames: objectsIn(entry.map_fields).map((row) => ({ id: newId(), field: textOf(row.field_name), name: textOf(row.field_new_name) })),
        };
    });
    return { sources, missingTables };
}
