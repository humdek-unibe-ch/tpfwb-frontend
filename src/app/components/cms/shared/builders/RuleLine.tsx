/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { ActionIcon } from '@mantine/core';
import { IconTrash } from '@tabler/icons-react';
import { ListField } from '../variable-field';
import type { IRule, IRuleField, IVariableChoice } from './builder.types';
import { fieldOf, filterFields, takesOf, variableField } from './rule-fields';
import { withField, withOperator } from './rule-tree';
import { RuleValue } from './RuleValue';
import classes from './Rules.module.css';

export interface IRuleLineProps {
  rule: IRule;
  /** Its place in the group, from 1. */
  place: number;
  fields: IRuleField[];
  fieldVariables?: IVariableChoice[];
  valueVariables: IVariableChoice[];
  isMarked: boolean;
  isLoading?: boolean;
  missingNote?: string;
  onChange: (rule: IRule) => void;
  onRemove: () => void;
}

/** A field that is in no list any more keeps its comparison and its value; both can still be changed. */
function goneField(rule: IRule, isFilter: boolean): IRuleField {
  if (!isFilter) return { ...variableField({ token: rule.field, label: rule.field }), value: rule.field };
  const asType = (type: string) => filterFields({ name: '', label: '', fields: [{ value: rule.field, label: rule.field, type }] })[0];
  const text = asType('text');
  return text.operators.some((operator) => operator.value === rule.operator) ? text : { ...text, operators: asType('number').operators };
}

/** What one types as a check of one's own is the name of a variable. */
function asCheck(value: string, fields: IRuleField[]): string {
  return value.includes('{{') || fields.some((field) => field.value === value) ? value : `{{${value}}}`;
}

/** One rule: what is checked, the comparison, the value. */
export function RuleLine({
  rule, place, fields, fieldVariables, valueVariables, isMarked, isLoading, missingNote, onChange, onRemove,
}: IRuleLineProps) {
  const isFilter = fieldVariables === undefined;
  const known = fieldOf(fields, fieldVariables ?? [], rule.field);
  const field = known ?? goneField(rule, isFilter);
  const operator = field.operators.find((entry) => entry.value === rule.operator);

  const changeField = (value: string) => {
    const next = fieldOf(fields, fieldVariables ?? [], isFilter ? value : asCheck(value, fields));
    if (next) onChange(withField(rule, next, field));
  };
  const changeOperator = (value: string) => {
    const next = field.operators.find((entry) => entry.value === value);
    if (next) onChange(withOperator(rule, next));
  };

  return (
    <div className={classes.line} role="group" aria-label={`Rule ${place}`} data-rule={rule.id}>
      <div className={classes.cell} data-part="field">
        <ListField
          label="What is checked"
          value={rule.field}
          onChange={changeField}
          choices={fields}
          variables={fieldVariables}
          allowsOwn={!isFilter}
          isLoading={isLoading}
          missingNote={missingNote}
        />
      </div>
      <div className={classes.cell} data-part="operator">
        <ListField label="Comparison" value={rule.operator} onChange={changeOperator} choices={field.operators} />
      </div>
      <div className={classes.cell} data-part="value">
        <RuleValue
          rule={rule}
          field={field}
          takes={operator?.takes ?? takesOf(rule.operator)}
          onChange={(values) => onChange({ ...rule, values })}
          variables={valueVariables}
          offersVariable={isFilter}
          isMarked={isMarked}
          isLoading={isLoading}
        />
      </div>
      <ActionIcon className={classes.trash} aria-label="Remove rule" onClick={onRemove}>
        <IconTrash size={16} />
      </ActionIcon>
    </div>
  );
}
