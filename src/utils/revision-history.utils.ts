/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import type { TRevisionHistoryKind } from '../types/common/revision-history.types';

/** The kinds that are one record and have no id in their history route. */
const SINGLE_RECORD_KINDS: ReadonlySet<TRevisionHistoryKind> = new Set([
    'navigation_settings',
    'global_values',
    'system_texts',
    'scheduler_settings',
    'activity_settings',
]);

/** Item id of a column history: the table id and the column id, joined so one modal id names both. */
export function dataColumnHistoryId(tableId: number, columnId: number): string {
    return `${tableId}:${columnId}`;
}

/** The two ids packed by `dataColumnHistoryId`, or null when the value is not that pair. */
export function parseDataColumnHistoryId(id: number | string | null): { tableId: number; columnId: number } | null {
    if (typeof id !== 'string') return null;
    const [tablePart, columnPart, extra] = id.split(':');
    if (extra !== undefined || tablePart === undefined || columnPart === undefined) return null;
    const tableId = Number(tablePart);
    const columnId = Number(columnPart);
    if (!Number.isInteger(tableId) || tableId <= 0 || !Number.isInteger(columnId) || columnId <= 0) return null;
    return { tableId, columnId };
}

/** Whether the kind is one record (its history route takes no id). */
export function isSingleRecordHistoryKind(kind: TRevisionHistoryKind): boolean {
    return SINGLE_RECORD_KINDS.has(kind);
}

/** Whether `id` names an item of the kind: a positive id, a menu key, or nothing for a one-record kind. */
export function isHistoryItemId(kind: TRevisionHistoryKind, id: number | string | null): boolean {
    if (SINGLE_RECORD_KINDS.has(kind)) return true;
    if (kind === 'data_column') return parseDataColumnHistoryId(id) !== null;
    if (typeof id === 'string') return id !== '';
    return id !== null && id > 0;
}
