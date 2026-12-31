/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import type { TDataConfigTimeRange } from '@tpfwb/shared';
import { ListField } from '../variable-field';
import { Block } from './Block';
import type { IBuilderTable, IVariableChoice } from './builder.types';
import { LabelledField } from './LabelledField';
import { OrderAndNumber } from './OrderAndNumber';
import { filterFields } from './rule-fields';
import { incompleteIds } from './rule-tree';
import { Rules } from './RuleGroup';
import { TIME_CHOICES } from './source-words';
import type { ISourceStepProps } from './WhichData';
import classes from './DataSource.module.css';

export interface IWhichRecordsProps extends ISourceStepProps {
  /** Null = not chosen, or not in the list (yet). */
  table: IBuilderTable | null;
  variables: IVariableChoice[];
  isLoading: boolean;
  isOrderOpen: boolean;
  onOrderOpen: (isOpen: boolean) => void;
}

/** Step 2: the rules, the time range, order and number. */
export function WhichRecords({
  source, onChange, problemAt, table, variables, isLoading, isOrderOpen, onOrderOpen,
}: IWhichRecordsProps) {
  const fields = table ? filterFields(table) : [];
  return (
    <>
      <Block>
        {source.table === '' ? (
          <p className={classes.text}>Choose a form first.</p>
        ) : (
          <Rules
            root={source.filter}
            onChange={(filter) => onChange({ ...source, filter })}
            fields={fields}
            valueVariables={variables}
            lead="Use records where"
            leadHelp="Only records that fit these rules are used. Without a rule every record is used. Technical name: filter."
            emptyText="Every record is used."
            markedIds={problemAt('rules') ? incompleteIds(source.filter, fields) : []}
            isLoading={isLoading}
            missingNote="not in the table"
          />
        )}
      </Block>
      <Block>
        <div className={classes.twoColumns}>
          <LabelledField label="Time range" help="Counted back from the moment the page is opened. Technical name: time_range.">
            <ListField
              label="Time range"
              value={source.timeRange ?? ''}
              onChange={(range) => onChange({ ...source, timeRange: range === '' ? null : (range as TDataConfigTimeRange) })}
              choices={TIME_CHOICES}
              placeholder={TIME_CHOICES[0].label}
            />
          </LabelledField>
          <OrderAndNumber
            source={source}
            onChange={onChange}
            problemAt={problemAt}
            table={table}
            isLoading={isLoading}
            isOpen={isOrderOpen}
            onOpen={onOrderOpen}
          />
        </div>
      </Block>
    </>
  );
}
