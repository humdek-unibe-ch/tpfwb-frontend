/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useId, useState } from 'react';
import { Button, TextInput } from '@mantine/core';
import { IconAlertCircle, IconAlertTriangle } from '@tabler/icons-react';
import { SmallTable, type ISmallTableColumn, type ISmallTableRow } from '../small-table';
import { Block } from './Block';
import { LabelledField } from './LabelledField';
import classes from './DataSource.module.css';

const FIRST = 5;
/** So many columns fit without scrolling far; the others come with a click. */
const FIRST_COLUMNS = 8;

export interface IFirstRecordsProps {
  state: 'no-table' | 'no-right' | 'preparing' | 'ready';
  columns: ISmallTableColumn[];
  rows: ISmallTableRow[];
  warnings: string[];
  errors: string[];
  /** What the address of the page would give; only for this list. */
  samples: Array<{ name: string; label: string; value: string }>;
  onSample: (name: string, value: string) => void;
  /** A quiet line below the table. */
  note?: string;
}

/** The last part of every step: what the page would load. */
export function FirstRecords({ state, columns, rows, warnings, errors, samples, onSample, note }: IFirstRecordsProps) {
  const id = useId();
  const [showsAll, setShowsAll] = useState(false);
  const [showsAllColumns, setShowsAllColumns] = useState(false);

  if (state === 'no-table') return <Block><p className={classes.quiet}>Choose a form to see its first records here.</p></Block>;
  if (state === 'no-right') return <Block><p className={classes.quiet}>You may not read collected data, so no records are shown.</p></Block>;

  const isPreparing = state === 'preparing';
  const isOne = rows.length === 1;
  const shown = showsAll ? rows : rows.slice(0, FIRST);
  const title = isOne ? 'The record the page would load' : `First ${Math.max(shown.length, FIRST)} records the page would load`;

  return (
    <Block title={<span className={classes.recordsTitle}>{title}<span role="status" className={classes.quiet}>{isPreparing && 'Preparing …'}</span></span>}>
      <div className={classes.records}>
        {samples.map(({ name, label, value }) => (
          <LabelledField key={name} label={`Sample value for ${label}`} htmlFor={`${id}-${name}`}>
            <TextInput
              id={`${id}-${name}`}
              value={value}
              onChange={(event) => onSample(name, event.currentTarget.value)}
              description="Only for this list. It is not saved."
              inputWrapperOrder={['input', 'description']}
              className={classes.sample}
            />
          </LabelledField>
        ))}
        {errors.map((text) => (
          <p key={text} className={classes.note} data-kind="error"><IconAlertCircle size={16} aria-hidden />{text}</p>
        ))}
        {warnings.map((text) => (
          <p key={text} className={classes.note} data-kind="warning"><IconAlertTriangle size={16} aria-hidden />{text}</p>
        ))}
        {rows.length > 0 && columns.length > 0 && (
          <SmallTable label={title} columns={showsAllColumns ? columns : columns.slice(0, FIRST_COLUMNS)} rows={shown} />
        )}
        {rows.length > 0 && columns.length === 0 && <p className={classes.quiet}>Choose a field to see it here.</p>}
        {rows.length === 0 && !isPreparing && errors.length === 0 && <p className={classes.quiet}>No record matches.</p>}
        {(rows.length > FIRST || (rows.length > 0 && columns.length > FIRST_COLUMNS)) && (
          <div className={classes.more}>
            {rows.length > FIRST && (
              <Button variant="subtle" color="gray" size="compact-sm" onClick={() => setShowsAll(!showsAll)}>
                {showsAll ? `Show the first ${FIRST}` : `Show all ${rows.length}`}
              </Button>
            )}
            {columns.length > FIRST_COLUMNS && (
              <Button variant="subtle" color="gray" size="compact-sm" onClick={() => setShowsAllColumns(!showsAllColumns)}>
                {showsAllColumns ? `Show ${FIRST_COLUMNS} columns` : `Show all ${columns.length} columns`}
              </Button>
            )}
          </div>
        )}
        {note && rows.length > 0 && <p className={classes.quiet}>{note}</p>}
      </div>
    </Block>
  );
}
