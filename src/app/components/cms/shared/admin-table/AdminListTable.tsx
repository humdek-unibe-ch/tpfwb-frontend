/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { flexRender, type RowData } from '@tanstack/react-table';
import { Group, Pagination, Skeleton, Text } from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import { type AdminRow, type AdminTable } from './adminTable';
import './columnMeta';
import { AdminTableFooter } from './AdminTableFooter';
import { ColumnsMenu } from './ColumnsMenu';
import { ariaSort } from './SortHeader';
import classes from './AdminListTable.module.css';

type AdminLeafColumn<TData extends RowData> = ReturnType<AdminTable<TData>['getVisibleLeafColumns']>[number];

export interface IAdminListTableProps<TData extends RowData> {
  table: AdminTable<TData>;
  /** Plural noun for the count, e.g. "users". */
  itemLabel: string;
  isFirstLoad: boolean;
  isEmpty: boolean;
  emptyState: ReactNode;
  /** The list could not be loaded: stands where the rows would be. */
  errorState?: ReactNode;
  pagination?: { page: number; pageSize: number; totalPages: number; totalCount: number; onPageChange: (page: number) => void };
  /** The search field at the left of the bar on top of the table. */
  search: ReactNode;
  /** On a phone, right of the search: the Filters icon button. */
  searchAside?: ReactNode;
  /** While rows are ticked: stands in the place of the whole bar, at the same height. */
  selectionBar?: ReactNode;
  /** The row whose view is open: marked over its whole width. */
  openRowId?: string;
  /** One item on a phone, instead of a table row. */
  renderPhoneItem: (row: AdminRow<TData>) => ReactNode;
}

const PHONE_QUERY = '(max-width: 47.99em)';

function columnWidthCss<TData extends RowData>(column: AdminLeafColumn<TData>): string | undefined {
  const meta = column.columnDef.meta;
  if (meta?.icons) return `calc(var(--admin-icon-button) * ${meta.icons} + 24px)`;
  if (meta?.width !== undefined) return `${meta.width}px`;
  return undefined;
}

function columnMinCss<TData extends RowData>(column: AdminLeafColumn<TData>): string {
  return `${column.columnDef.meta?.minWidth ?? 200}px`;
}

function isPinned<TData extends RowData>(column: AdminLeafColumn<TData>): boolean {
  return column.id === 'select' || column.id === 'actions' || Boolean(column.columnDef.meta?.pinned);
}

function pinLeft<TData extends RowData>(columns: AdminLeafColumn<TData>[], index: number): string | undefined {
  if (!isPinned(columns[index])) return undefined;
  if (index === 0) return '0px';
  const parts = columns.slice(0, index).map((column) => columnWidthCss(column) ?? columnMinCss(column));
  return `calc(${parts.join(' + ')})`;
}

function tableMinWidth<TData extends RowData>(columns: AdminLeafColumn<TData>[]): string {
  const parts = columns.map((column) => columnWidthCss(column) ?? columnMinCss(column));
  return parts.length === 0 ? '0px' : `calc(${parts.join(' + ')})`;
}

function ColGroup<TData extends RowData>({ columns }: { columns: AdminLeafColumn<TData>[] }) {
  return (
    <colgroup>
      {columns.map((column) => {
        const width = columnWidthCss(column);
        return <col key={column.id} style={width ? { width } : { minWidth: columnMinCss(column) }} />;
      })}
    </colgroup>
  );
}

function cellPinStyle<TData extends RowData>(columns: AdminLeafColumn<TData>[], index: number): CSSProperties | undefined {
  const left = pinLeft(columns, index);
  return left === undefined ? undefined : { left };
}

/**
 * The redesigned admin list (DESIGN.md): search and Columns in the bar on top, one page scrollbar,
 * icons before the name, a phone list instead of a table.
 */
export function AdminListTable<TData extends RowData>({
  table,
  itemLabel,
  isFirstLoad,
  isEmpty,
  emptyState,
  errorState,
  pagination,
  search,
  searchAside,
  selectionBar,
  openRowId,
  renderPhoneItem,
}: IAdminListTableProps<TData>) {
  const isPhone = useMediaQuery(PHONE_QUERY) ?? false;
  const wrapRef = useRef<HTMLDivElement>(null);
  const headRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const hScrollRef = useRef<HTMLDivElement>(null);
  const [sideScroll, setSideScroll] = useState(false);
  const [tableWidth, setTableWidth] = useState(0);

  const listed = table.getAllLeafColumns().filter((column) => column.columnDef.meta?.label);
  const lockedHidden = listed.filter((column) => !column.getCanHide() && !column.getIsVisible()).map((column) => column.id).join(',');

  useEffect(() => {
    if (!lockedHidden) return;
    table.setColumnVisibility((current) => ({ ...current, ...Object.fromEntries(lockedHidden.split(',').map((id) => [id, true])) }));
  }, [lockedHidden, table]);

  const visible = table.getVisibleLeafColumns();
  const minWidth = tableMinWidth(visible);
  const rows = table.getRowModel().rows;
  const stateNode = errorState ?? (isEmpty ? emptyState : null);

  useEffect(() => {
    const wrap = wrapRef.current;
    const body = bodyRef.current;
    if (!wrap || !body) return undefined;
    const measure = () => {
      const tableEl = body.querySelector('table');
      const width = tableEl?.scrollWidth ?? 0;
      setTableWidth(width);
      setSideScroll(width > wrap.clientWidth + 1);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(wrap);
    observer.observe(body);
    if (body.querySelector('table')) observer.observe(body.querySelector('table') as Element);
    return () => observer.disconnect();
  }, [visible.length, minWidth, isFirstLoad, isPhone, rows.length]);

  useEffect(() => {
    const head = headRef.current;
    const body = bodyRef.current;
    const bar = hScrollRef.current;
    if (!head || !body) return undefined;
    const sync = (from: HTMLElement) => {
      const left = from.scrollLeft;
      if (head.scrollLeft !== left) head.scrollLeft = left;
      if (body.scrollLeft !== left) body.scrollLeft = left;
      if (bar && bar.scrollLeft !== left) bar.scrollLeft = left;
    };
    const onHead = () => sync(head);
    const onBody = () => sync(body);
    const onBar = () => { if (bar) sync(bar); };
    head.addEventListener('scroll', onHead);
    body.addEventListener('scroll', onBody);
    bar?.addEventListener('scroll', onBar);
    return () => {
      head.removeEventListener('scroll', onHead);
      body.removeEventListener('scroll', onBody);
      bar?.removeEventListener('scroll', onBar);
    };
  }, [sideScroll, isPhone]);

  const topBar = selectionBar ?? (
    <>
      <div className={classes.barSearch}>{search}</div>
      <div className={classes.barEnd}>
        <ColumnsMenu table={table} />
        {pagination ? (
          <Pagination
            value={pagination.page}
            onChange={pagination.onPageChange}
            total={Math.max(pagination.totalPages, 1)}
            size="sm"
            withEdges={false}
            siblings={1}
            boundaries={1}
          />
        ) : (
          <Pagination total={1} size="sm" disabled withEdges={false} />
        )}
      </div>
    </>
  );

  const phoneBar = selectionBar ?? (
    <>
      <div className={classes.phoneSearch}>{search}</div>
      {searchAside}
    </>
  );

  if (isPhone) {
    return (
      <div className={classes.wrapper} ref={wrapRef}>
        <div className={classes.phoneBar} data-testid="admin-list-bar">
          {phoneBar}
        </div>
        {isFirstLoad ? (
          <div className={classes.phoneSkeleton} aria-hidden="true">
            {Array.from({ length: 6 }, (_, index) => (
              <Skeleton key={index} height={52} radius="sm" />
            ))}
          </div>
        ) : stateNode ? (
          <div className={classes.state}>{stateNode}</div>
        ) : (
          <ul className={classes.phoneList}>
            {rows.map((row) => (
              <li key={row.id} className={classes.phoneItem} data-open={openRowId === row.id || undefined}>
                {renderPhoneItem(row)}
              </li>
            ))}
          </ul>
        )}
        <div className={classes.phoneFooter}>
          {pagination ? (
            <>
              <Text size="sm" c="dimmed">
                {pagination.totalCount === 0
                  ? `No ${itemLabel}`
                  : `Showing ${(pagination.page - 1) * pagination.pageSize + 1}–${Math.min(pagination.page * pagination.pageSize, pagination.totalCount)} of ${pagination.totalCount} ${itemLabel}`}
              </Text>
              <Group gap="sm" wrap="wrap" className={classes.phonePages}>
                <Pagination
                  value={pagination.page}
                  onChange={pagination.onPageChange}
                  total={Math.max(pagination.totalPages, 1)}
                  size="sm"
                  withEdges={false}
                  siblings={1}
                  boundaries={1}
                />
              </Group>
            </>
          ) : errorState ? null : (
            <Skeleton height={14} width={170} radius="sm" />
          )}
        </div>
      </div>
    );
  }

  return (
    <div className={classes.wrapper} ref={wrapRef}>
      <div className={classes.head}>
        <div className={classes.bar} data-testid="admin-list-bar">
          {topBar}
        </div>
        {/* Only the names go sideways with the table; the bar above them stays. */}
        <div className={classes.headNames} ref={headRef}>
          <table className={classes.table} role="presentation" style={{ minWidth }}>
            <ColGroup columns={visible} />
            <thead role="presentation">
              {table.getHeaderGroups().map((headerGroup) => (
                <tr key={headerGroup.id} role="presentation">
                  {headerGroup.headers.map((header, index) => (
                    <th
                      key={header.id}
                      role="presentation"
                      className={`${classes.header} ${isPinned(header.column) ? classes.pinned : ''}`}
                      style={{ width: columnWidthCss(header.column), ...cellPinStyle(visible, index) }}
                    >
                      {header.isPlaceholder ? null : flexRender(header.column.columnDef.header, header.getContext())}
                    </th>
                  ))}
                </tr>
              ))}
            </thead>
          </table>
        </div>
      </div>

      <div className={classes.body} ref={bodyRef}>
        <table className={classes.table} style={{ minWidth }}>
          <ColGroup columns={visible} />
          <thead className={classes.srHead}>
            {table.getHeaderGroups().map((headerGroup) => (
              <tr key={headerGroup.id}>
                {headerGroup.headers.map((header) => (
                  <th key={header.id} aria-sort={ariaSort(header.column)}>
                    {header.column.columnDef.meta?.label
                      ?? (typeof header.column.columnDef.header === 'string' ? header.column.columnDef.header : header.column.id === 'select' ? '' : header.column.id)}
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody>
            {/* Rows of their own: those of `AdminTableSkeletonRows` need Mantine's Table around them. */}
            {isFirstLoad && Array.from({ length: 20 }, (_, row) => (
              <tr key={row} className={classes.row} aria-hidden="true" data-testid="admin-table-skeleton-row">
                {visible.map((column) => (
                  <td key={column.id}>
                    <Skeleton height={12} radius="sm" width="60%" />
                  </td>
                ))}
              </tr>
            ))}
            {!isFirstLoad && stateNode && (
              <tr>
                <td className={classes.state} colSpan={Math.max(visible.length, 1)}>
                  {stateNode}
                </td>
              </tr>
            )}
            {!isFirstLoad && !stateNode && rows.map((row) => (
              <tr key={row.id} className={classes.row} data-open={openRowId === row.id || undefined}>
                {row.getVisibleCells().map((cell, index) => (
                  <td
                    key={cell.id}
                    className={isPinned(cell.column) ? classes.pinned : undefined}
                    style={cellPinStyle(visible, index)}
                  >
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {sideScroll && (
        <div className={classes.hScroll} ref={hScrollRef}>
          <div className={classes.hScrollInner} style={{ width: tableWidth }} />
        </div>
      )}

      {pagination ? (
        <AdminTableFooter
          position="bottom"
          totalCount={pagination.totalCount}
          itemLabel={itemLabel}
          pagination={pagination}
        />
      ) : errorState ? null : (
        <Group justify="space-between" wrap="wrap" gap="sm">
          <Skeleton height={14} width={170} radius="sm" />
          <Pagination total={1} size="sm" disabled withEdges={false} />
        </Group>
      )}
    </div>
  );
}
