/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import type { ReactNode } from 'react';
import { Table } from '@mantine/core';
import classes from './SmallTable.module.css';

export interface ISmallTableColumn {
  key: string;
  label: string;
  /** Stands quiet after the label, for example the old name of a renamed field. */
  note?: string;
  /** A number is never cut: a cut one reads as another number. */
  isNumber?: boolean;
}

export interface ISmallTableRow {
  key: string;
  cells: Record<string, ReactNode>;
}

export interface ISmallTableProps {
  /** Name for screen readers. */
  label: string;
  columns: ISmallTableColumn[];
  rows: ISmallTableRow[];
}

/** The whole text of what may be cut. */
const wholeText = (content: ReactNode) => (typeof content === 'string' ? content : undefined);

/** A few rows only to look at (D464). Every other list uses `AdminListTable`. */
export function SmallTable({ label, columns, rows }: ISmallTableProps) {
  return (
    // It can be reached with Tab, so that the arrow keys scroll it sideways.
    <Table.ScrollContainer minWidth={0} type="native" tabIndex={0}>
      <Table className={classes.table} aria-label={label} withRowBorders={false}>
        <Table.Thead>
          <Table.Tr>
            {columns.map((column) => (
              <Table.Th key={column.key} title={column.note ? `${column.label} (${column.note})` : column.label}>
                {column.label}
                {column.note && <span className={classes.note}>{column.note}</span>}
              </Table.Th>
            ))}
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {rows.map((row) => (
            <Table.Tr key={row.key}>
              {columns.map((column) => (
                <Table.Td
                  key={column.key}
                  className={column.isNumber ? classes.number : undefined}
                  title={wholeText(row.cells[column.key])}
                >
                  {row.cells[column.key]}
                </Table.Td>
              ))}
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>
    </Table.ScrollContainer>
  );
}
