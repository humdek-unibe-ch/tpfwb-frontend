/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import type { ReactNode } from 'react';
import { ActionIcon, Button, TextInput } from '@mantine/core';
import { IconTrash } from '@tabler/icons-react';
import { ListField, VariableField } from '../variable-field';
import { Block } from './Block';
import type { IBuilderTable, IChosenField, IRenamedField, IVariableChoice } from './builder.types';
import { Choice } from './Choice';
import { HelpLabel } from './HelpLabel';
import { AUTOMATIC_NOTE } from './rule-fields';
import { newId } from './rule-tree';
import type { ISourceStepProps } from './WhichData';
import classes from './DataSource.module.css';

export interface IWhichFieldsProps extends ISourceStepProps {
  table: IBuilderTable | null;
  variables: IVariableChoice[];
  isLoading: boolean;
}

interface IRowsProps {
  /** `fields` or `renames`. */
  at: string;
  /** What one row is, for screen readers. */
  rowName: string;
  columns: string[];
  rows: Array<{ id: string; cells: ReactNode[] }>;
  addLabel: string;
  onAdd: () => void;
  onRemove: (id: string) => void;
  problem?: string;
}

/** Rows of fields below their column names; on a phone each field has its name above it. */
function Rows({ at, rowName, columns, rows, addLabel, onAdd, onRemove, problem }: IRowsProps) {
  return (
    <Block>
      <div className={classes.rows} data-at={at} data-columns={columns.length}>
        {rows.length > 0 && (
          <div className={`${classes.row} ${classes.columnNames}`} aria-hidden>
            {columns.map((column) => <span key={column}>{column}</span>)}
          </div>
        )}
        {rows.map(({ id, cells }, index) => (
          <div key={id} className={classes.row} role="group" aria-label={`${rowName} ${index + 1}`} data-row={id}>
            {cells.map((cell, column) => (
              <div key={columns[column]} className={classes.cell} data-cell={column}>
                <span className={classes.cellName} aria-hidden>{columns[column]}</span>
                {cell}
              </div>
            ))}
            <ActionIcon aria-label={`Remove ${rowName.toLowerCase()}`} className={classes.trash} onClick={() => onRemove(id)}>
              <IconTrash size={16} />
            </ActionIcon>
          </div>
        ))}
        <Button variant="default" className={classes.addRow} onClick={onAdd} data-add>{addLabel}</Button>
        {problem && <p className={classes.error} role="alert">{problem}</p>}
      </div>
    </Block>
  );
}

/** Step 3: which fields the texts can use, and under which names. */
export function WhichFields({ source, onChange, problemAt, table, variables, isLoading }: IWhichFieldsProps) {
  const choices = (table?.fields ?? []).map(({ value, label, isAutomatic }) => ({ value, label, ...(isAutomatic ? { note: AUTOMATIC_NOTE } : {}) }));
  const changeField = (row: IChosenField) => onChange({ ...source, fields: source.fields.map((entry) => (entry.id === row.id ? row : entry)) });
  const changeRename = (row: IRenamedField) => onChange({ ...source, renames: source.renames.map((entry) => (entry.id === row.id ? row : entry)) });
  const fieldList = (value: string, change: (value: string) => void) => (
    <ListField
      label="Field"
      value={value}
      onChange={change}
      choices={choices}
      placeholder="Choose a field"
      isLoading={isLoading}
      missingNote="not in the table"
    />
  );

  return (
    <>
      <div className={classes.section}>
        <HelpLabel label="Fields" help="Which answers of a record your texts can use. Technical name: all_fields." />
        <Choice
          label="Fields"
          value={source.isAllFields ? 'all' : 'chosen'}
          onChange={(which) => onChange({ ...source, isAllFields: which === 'all' })}
          choices={[{ value: 'all', label: 'All' }, { value: 'chosen', label: 'Only chosen' }]}
        />
        {!source.isAllFields && (
          <Rows
            at="fields"
            rowName="Field"
            columns={['Field', 'Name of the variable', 'Text when there is no value']}
            addLabel="+ Field"
            onAdd={() => onChange({ ...source, fields: [...source.fields, { id: newId(), field: '', variable: '', isVariableSaved: false, emptyText: '' }] })}
            onRemove={(id) => onChange({ ...source, fields: source.fields.filter((row) => row.id !== id) })}
            problem={problemAt('fields')}
            rows={source.fields.map((row) => ({
              id: row.id,
              cells: [
                fieldList(row.field, (field) => changeField({ ...row, field })),
                <TextInput
                  key="variable"
                  aria-label="Name of the variable"
                  value={row.variable}
                  readOnly={row.isVariableSaved}
                  className={classes.textInput}
                  onChange={(event) => changeField({ ...row, variable: event.currentTarget.value })}
                />,
                <VariableField
                  key="text"
                  label="Text when there is no value"
                  value={row.emptyText}
                  onChange={(emptyText) => changeField({ ...row, emptyText })}
                  variables={variables}
                />,
              ],
            }))}
          />
        )}
      </div>
      {source.give === 'JSON' && (
        <div className={classes.section}>
          <HelpLabel label="Rename fields" help="Gives a field another name inside the list. Technical name: map_fields." />
          <Rows
            at="renames"
            rowName="Name"
            columns={['Field', 'New name']}
            addLabel="+ Name"
            onAdd={() => onChange({ ...source, renames: [...source.renames, { id: newId(), field: '', name: '' }] })}
            onRemove={(id) => onChange({ ...source, renames: source.renames.filter((row) => row.id !== id) })}
            problem={problemAt('renames')}
            rows={source.renames.map((row) => ({
              id: row.id,
              cells: [
                fieldList(row.field, (field) => changeRename({ ...row, field })),
                <TextInput
                  key="name"
                  aria-label="New name"
                  value={row.name}
                  onChange={(event) => changeRename({ ...row, name: event.currentTarget.value })}
                />,
              ],
            }))}
          />
        </div>
      )}
    </>
  );
}
