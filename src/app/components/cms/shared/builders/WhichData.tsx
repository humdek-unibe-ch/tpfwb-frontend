/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useId } from 'react';
import { TextInput } from '@mantine/core';
import type { TDataConfigRetrieve } from '@tpfwb/shared';
import { ListField } from '../variable-field';
import { Block } from './Block';
import type { IBuilderSource, IBuilderTable } from './builder.types';
import { Choice } from './Choice';
import { LabelledField } from './LabelledField';
import { GIVE_CHOICES, givesAll } from './source-words';
import classes from './DataSource.module.css';

/** What each step of a data source needs. */
export interface ISourceStepProps {
  source: IBuilderSource;
  onChange: (source: IBuilderSource) => void;
  /** What is missing at a place, once one tried to save. */
  problemAt: (at: string) => string | undefined;
}

export interface IWhichDataProps extends ISourceStepProps {
  tables: IBuilderTable[];
  canReadData: boolean;
  isLoading: boolean;
}

const LIMIT = 100;

/** All records need an order and a limit; both get the values of today's builder. */
function withGive(source: IBuilderSource, give: TDataConfigRetrieve): IBuilderSource {
  const next = { ...source, give };
  if (!givesAll(next)) return next;
  return { ...next, limit: source.limit ?? LIMIT, sort: source.sort.length > 0 ? source.sort : [{ column: 'entry_date', direction: 'desc' }] };
}

/** Step 1: the name, the form, whose records and how many. */
export function WhichData({ source, onChange, problemAt, tables, canReadData, isLoading }: IWhichDataProps) {
  const nameId = useId();
  return (
    <Block>
      <div className={classes.twoColumns}>
        <LabelledField label="Name of this source" htmlFor={nameId} at="name">
          <TextInput
            id={nameId}
            value={source.name}
            onChange={(event) => onChange({ ...source, name: event.currentTarget.value })}
            readOnly={source.isNameSaved}
            description={source.isNameSaved ? 'Saved. Texts use this name.' : 'One word, for example mood. Texts use this name.'}
            inputWrapperOrder={['input', 'description', 'error']}
            error={problemAt('name')}
            className={classes.textInput}
          />
        </LabelledField>
        <LabelledField
          label="Form or table"
          help="The form whose saved answers this section shows. Technical name: table."
          hint={canReadData ? undefined : 'You may not read collected data, so forms cannot be chosen.'}
          at="table"
        >
          <ListField
            label="Form or table"
            value={source.table}
            onChange={(table) => onChange({ ...source, table })}
            choices={tables.map(({ name, label }) => ({ value: name, label, note: name }))}
            placeholder="Choose a form"
            isLoading={isLoading}
            isReadOnly={!canReadData}
            error={problemAt('table')}
          />
        </LabelledField>
        <LabelledField
          label="Whose records"
          help={'"Only the person\'s own" shows each person their own answers. "Everybody\'s" shows the answers of all people. Technical name: current_user.'}
        >
          <Choice
            label="Whose records"
            value={source.isOwnOnly ? 'own' : 'all'}
            onChange={(whose) => onChange({ ...source, isOwnOnly: whose === 'own' })}
            choices={[{ value: 'own', label: "Only the person's own" }, { value: 'all', label: "Everybody's" }]}
          />
        </LabelledField>
        <LabelledField label="Give me" help="How many records you get, and in which shape your texts can use them. Technical name: retrieve.">
          <ListField
            label="Give me"
            value={source.give}
            onChange={(give) => onChange(withGive(source, give as TDataConfigRetrieve))}
            choices={GIVE_CHOICES}
          />
        </LabelledField>
      </div>
    </Block>
  );
}
