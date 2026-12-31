/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import type { IBuilderSource } from './builder.types';
import { sameRules } from './rule-tree';

/** Everything but the ids and the rules, as one text. */
function settingsOf(source: IBuilderSource): string {
  const { name, table, give, isOwnOnly, timeRange, sort, limit, isAllFields, fields, renames } = source;
  return JSON.stringify([
    name, table, give, isOwnOnly, timeRange, limit, isAllFields,
    sort.map(({ column, direction }) => [column, direction]),
    fields.map(({ field, variable, emptyText }) => [field, variable, emptyText]),
    renames.map(({ field, name: newName }) => [field, newName]),
  ]);
}

/** Whether two data sources say the same; ids do not count. */
export function sameSource(a: IBuilderSource, b: IBuilderSource): boolean {
  return settingsOf(a) === settingsOf(b) && sameRules(a.filter, b.filter);
}

export function sameSources(a: IBuilderSource[], b: IBuilderSource[]): boolean {
  return a.length === b.length && a.every((source, index) => sameSource(source, b[index]));
}
