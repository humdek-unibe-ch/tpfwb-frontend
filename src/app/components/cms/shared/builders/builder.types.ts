/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import type { IDataConfigSort, TDataConfigRetrieve, TDataConfigTimeRange } from '@tpfwb/shared';

/** One entry of a list; `note` stands quiet beside the label. */
export interface IChoice { value: string; label: string; note?: string }

/** A variable one can choose: the token is stored, the label is shown. */
export interface IVariableChoice { token: string; label: string }

/** How many values a comparison needs; `many` is one text with commas between. */
export type TTakes = 'none' | 'one' | 'two' | 'many';

export interface IOperator { value: string; label: string; takes: TTakes }

export type TValueKind = 'list' | 'text' | 'date' | 'time' | 'datetime';

/** Something a rule can check. */
export interface IRuleField {
    value: string;
    label: string;
    note?: string;
    valueKind: TValueKind;
    choices?: IChoice[];
    operators: IOperator[];
    /** How the sentence begins, for example `the date`. */
    phrase: string;
}

export interface IRule { kind: 'rule'; id: string; field: string; operator: string; values: string[] }

export interface IRuleGroup { kind: 'group'; id: string; mode: 'all' | 'any'; items: Array<IRule | IRuleGroup> }

/** A field the texts can use, under the name of its variable. */
export interface IChosenField { id: string; field: string; variable: string; isVariableSaved: boolean; emptyText: string }

export interface IRenamedField { id: string; field: string; name: string }

/** One data source as the builder edits it. */
export interface IBuilderSource {
    id: string;
    name: string;
    isNameSaved: boolean;
    table: string;
    give: TDataConfigRetrieve;
    isOwnOnly: boolean;
    filter: IRuleGroup;
    timeRange: TDataConfigTimeRange | null;
    sort: IDataConfigSort[];
    limit: number | null;
    isAllFields: boolean;
    fields: IChosenField[];
    renames: IRenamedField[];
}

/** `isAutomatic` = in every record, not a question of the form. */
export interface IBuilderTable { name: string; label: string; fields: Array<{ value: string; label: string; type: string; isAutomatic?: boolean }> }

/** The steps of a data source: which data, which records, fields. */
export type TStep = 1 | 2 | 3;

/** What is missing before a data source can be saved, and where it stands. */
export interface ISourceProblem {
    step: TStep;
    at: 'name' | 'table' | 'rules' | 'sort' | 'limit' | 'fields' | 'renames';
    text: string;
}
