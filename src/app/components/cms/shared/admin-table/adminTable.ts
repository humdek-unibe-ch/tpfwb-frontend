/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * TanStack Table 9 requires an explicit feature set. Every admin list uses the
 * same stock features, so column definitions and the table instance share one type.
 */
import {
    stockFeatures,
    useTable,
    type ColumnDef,
    type ReactTable,
    type Row,
    type RowData,
    type StockFeatures,
    type TableOptions,
} from '@tanstack/react-table';

export type AdminColumnDef<TData extends RowData> = ColumnDef<StockFeatures, TData>;
export type AdminTable<TData extends RowData> = ReactTable<StockFeatures, TData>;
export type AdminRow<TData extends RowData> = Row<StockFeatures, TData>;

export function useAdminTable<TData extends RowData>(
    options: Omit<TableOptions<StockFeatures, TData>, 'features'>,
): AdminTable<TData> {
    return useTable({ ...options, features: stockFeatures });
}
