/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { useMemo } from 'react';
import type { ColumnVisibilityState, OnChangeFn } from '@tanstack/react-table';
import { createDeviceStore, readFlags } from './deviceStore';

function readVisibility(stored: unknown): Record<string, ColumnVisibilityState> {
    if (typeof stored !== 'object' || stored === null || Array.isArray(stored)) return {};
    return Object.fromEntries(Object.entries(stored).map(([tableId, columns]) => [tableId, readFlags(columns)]));
}

/** Which columns each admin list shows, per device. */
const columnChoices = createDeviceStore('columns', readVisibility);

/**
 * Column visibility of one admin list, ready for `useAdminTable({ state: { columnVisibility }, onColumnVisibilityChange })`.
 * `defaultHidden` are the columns a list starts without, so it opens on the few that matter; once the person picks
 * columns in the Columns menu, their choice is kept instead.
 */
export function useAdminColumnVisibility(tableId: string, defaultHidden: readonly string[] = []): {
    columnVisibility: ColumnVisibilityState;
    onColumnVisibilityChange: OnChangeFn<ColumnVisibilityState>;
    /** For `initialState.columnVisibility`, so `table.resetColumnVisibility()` goes back to the list's defaults. */
    defaultColumnVisibility: ColumnVisibilityState;
} {
    const stored = columnChoices.use((tables): ColumnVisibilityState | undefined => tables[tableId]);
    const defaultKey = defaultHidden.join(',');
    const defaults = useMemo<ColumnVisibilityState>(
        () => Object.fromEntries(defaultKey.split(',').filter(Boolean).map((id) => [id, false])),
        [defaultKey],
    );

    const onColumnVisibilityChange: OnChangeFn<ColumnVisibilityState> = (updater) => {
        const tables = columnChoices.get();
        const next = typeof updater === 'function' ? updater(tables[tableId] ?? defaults) : updater;
        columnChoices.set({ ...tables, [tableId]: next });
    };

    return { columnVisibility: stored ?? defaults, onColumnVisibilityChange, defaultColumnVisibility: defaults };
}
