/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import type { IBuilderSource, IBuilderTable, ISourceProblem } from './builder.types';
import { filterFields } from './rule-fields';
import { incompleteIds } from './rule-tree';
import { givesAll } from './source-words';

const MAX_RECORDS = 1000;

const isBlank = (text: string): boolean => text.trim() === '';

/** What keeps a data source from being saved, in the order of the steps; empty = nothing. */
export function problemsOf(source: IBuilderSource, tables: IBuilderTable[]): ISourceProblem[] {
    const problems: ISourceProblem[] = [];
    const table = tables.find((entry) => entry.name === source.table);
    const { limit } = source;

    if (isBlank(source.name)) problems.push({ step: 1, at: 'name', text: 'Give this source a name.' });
    if (isBlank(source.table)) problems.push({ step: 1, at: 'table', text: 'Choose a form or table.' });
    if (incompleteIds(source.filter, table ? filterFields(table) : []).length > 0) {
        problems.push({ step: 2, at: 'rules', text: 'A rule has no value yet.' });
    }
    if (givesAll(source) && source.sort.length === 0) {
        problems.push({ step: 2, at: 'sort', text: 'Say which records come first.' });
    }
    if (givesAll(source) && (limit === null || !Number.isInteger(limit) || limit < 1 || limit > MAX_RECORDS)) {
        problems.push({ step: 2, at: 'limit', text: `Enter a number from 1 to ${MAX_RECORDS}.` });
    }
    if (!source.isAllFields
        && (source.fields.length === 0 || source.fields.some((field) => isBlank(field.field) || isBlank(field.variable)))) {
        problems.push({ step: 3, at: 'fields', text: 'Choose at least one field, each with a name for its variable.' });
    }
    if (source.give === 'JSON' && source.renames.some((rename) => isBlank(rename.field) || isBlank(rename.name))) {
        problems.push({ step: 3, at: 'renames', text: 'Choose a field and enter its new name.' });
    }
    return problems;
}
