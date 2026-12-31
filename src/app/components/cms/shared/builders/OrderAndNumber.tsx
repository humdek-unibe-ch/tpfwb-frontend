/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useId } from 'react';
import { ActionIcon, Button, Input, NumberInput } from '@mantine/core';
import { IconChevronDown, IconTrash } from '@tabler/icons-react';
import type { IDataConfigSort } from '@tpfwb/shared';
import { ListField } from '../variable-field';
import type { IBuilderTable } from './builder.types';
import { Choice } from './Choice';
import { LabelledField } from './LabelledField';
import { orderLine } from './source-words';
import type { ISourceStepProps } from './WhichData';
import classes from './DataSource.module.css';

const MAX_SORTS = 3;

export interface IOrderAndNumberProps extends ISourceStepProps {
  table: IBuilderTable | null;
  isLoading: boolean;
  isOpen: boolean;
  onOpen: (isOpen: boolean) => void;
}

/** Which records come first, and how many at most: one line that says it, and opens. */
export function OrderAndNumber({ source, onChange, problemAt, table, isLoading, isOpen, onOpen }: IOrderAndNumberProps) {
  const id = useId();
  const { sort } = source;
  const fields = (table?.fields ?? []).map(({ value, label }) => ({ value, label }));
  const setSort = (next: IDataConfigSort[]) => onChange({ ...source, sort: next });
  const change = (index: number, own: Partial<IDataConfigSort>) => setSort(sort.map((row, at) => (at === index ? { ...row, ...own } : row)));
  /** The newest first; when the date is taken already, the first field that is not. */
  const add = () => {
    const isFree = (column: string) => !sort.some((row) => row.column === column);
    const column = isFree('entry_date') ? 'entry_date' : fields.find(({ value }) => isFree(value))?.value;
    if (column) setSort([...sort, { column, direction: 'desc' }]);
  };
  const sortProblem = problemAt('sort');
  const line = orderLine(source, table);

  return (
    <>
      <LabelledField label="Order and number" help="Which records come first, and how many are used at most. Technical names: sort, limit.">
        <Input
          component="button"
          type="button"
          pointer
          aria-label={`Order and number: ${line}`}
          aria-expanded={isOpen}
          aria-controls={isOpen ? `${id}-open` : undefined}
          rightSection={<IconChevronDown size={16} stroke={1.5} className={classes.arrow} data-open={isOpen || undefined} aria-hidden />}
          classNames={{ input: classes.folded }}
          onClick={() => onOpen(!isOpen)}
        >
          <span className={classes.oneLine} title={line}>{line}</span>
        </Input>
      </LabelledField>
      {isOpen && (
        <div id={`${id}-open`} className={classes.opened}>
          <div className={classes.sorts} data-at="sort">
            {sort.map((row, index) => (
              // A sort field has no id of its own, and its place is what it means.
              <div key={index} className={classes.sort} role="group" aria-label={`Sort field ${index + 1}`}>
                <ListField
                  label="Sort by"
                  value={row.column}
                  onChange={(column) => change(index, { column })}
                  choices={fields}
                  isLoading={isLoading}
                  missingNote="not in the table"
                />
                <Choice
                  label="Direction"
                  value={row.direction}
                  onChange={(direction) => change(index, { direction })}
                  choices={row.column === 'entry_date'
                    ? [{ value: 'desc', label: 'Newest first' }, { value: 'asc', label: 'Oldest first' }]
                    : [{ value: 'desc', label: 'Highest first' }, { value: 'asc', label: 'Lowest first' }]}
                />
                <ActionIcon aria-label="Remove sort field" className={classes.trash} onClick={() => setSort(sort.filter((_, at) => at !== index))}>
                  <IconTrash size={16} />
                </ActionIcon>
              </div>
            ))}
            {sort.length < MAX_SORTS && (
              <Button variant="default" className={classes.addRow} disabled={!table} onClick={add}>+ Sort field</Button>
            )}
            {sortProblem && <p className={classes.error} role="alert">{sortProblem}</p>}
          </div>
          <LabelledField label="At most" htmlFor={`${id}-limit`} at="limit">
            <NumberInput
              id={`${id}-limit`}
              value={source.limit ?? ''}
              onChange={(limit) => onChange({ ...source, limit: limit === '' ? null : Number(limit) })}
              min={1}
              max={1000}
              // What does not fit is said on Save, never changed behind one's back.
              clampBehavior="none"
              allowDecimal={false}
              error={problemAt('limit')}
              className={classes.limit}
            />
          </LabelledField>
        </div>
      )}
    </>
  );
}
