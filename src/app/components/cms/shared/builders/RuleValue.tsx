/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useRef, useState, type ReactNode } from 'react';
import { DatePickerInput, DateTimePicker, TimeInput } from '@mantine/dates';
import { IconCalendar, IconClock } from '@tabler/icons-react';
import dayjs from 'dayjs';
import { ListField, VariableField } from '../variable-field';
import { IconAction } from '../../pages/page-editor/IconAction';
import type { IRule, IRuleField, IVariableChoice, TTakes, TValueKind } from './builder.types';
import { useFocusAfterDraw } from './useFocusAfterDraw';
import classes from './Rules.module.css';

const MISSING = 'Choose or enter a value.';

type TMoment = Exclude<TValueKind, 'list' | 'text'>;

const STORED: Record<TMoment, RegExp> = {
  date: /^\d{4}-\d{2}-\d{2}$/,
  // A day alone means its begin.
  datetime: /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2})?)?$/,
  time: /^\d{2}:\d{2}(:\d{2})?$/,
};

interface IOneValueProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  field: IRuleField;
  takes: TTakes;
  variables: IVariableChoice[];
  /** A date can also be a variable; only the filter of a data source offers it. */
  offersVariable: boolean;
  error?: string;
  isLoading?: boolean;
}

/** The stored moment as the picker takes it: `2027-01-04 09:00:00`. */
function forPicker(value: string): string | null {
  return value === '' ? null : `${value.replace('T', ' ')}${' 00:00:00'.slice(value.length - 10)}`;
}

/** A date or time from its picker. What is stored there but is none, such as a variable, stands in a text field. */
function MomentValue({ label, value, onChange, kind, variables, offersVariable, error }: Omit<IOneValueProps, 'field' | 'takes'> & { kind: TMoment }) {
  const [isText, setIsText] = useState(value !== '' && !STORED[kind].test(value));
  const [wasChanged, setWasChanged] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const focus = useFocusAfterDraw(rootRef);
  const isTime = kind === 'time';
  const PickerIcon = isTime ? IconClock : IconCalendar;

  // A date and a variable do not fit together, so the other field starts empty.
  const change = (toText: boolean) => {
    setIsText(toText);
    setWasChanged(true);
    if (value !== '') onChange('');
    if (!toText) focus('button, input');
  };

  const drawn = (field: ReactNode) => <div ref={rootRef}>{field}</div>;

  if (isText) {
    return drawn(
      <VariableField
        label={label}
        value={value}
        onChange={onChange}
        variables={variables}
        error={error}
        hasAutoFocus={wasChanged}
        rightSection={
          <IconAction label={isTime ? 'Choose a time instead' : 'Choose a date instead'} onClick={() => change(false)}>
            <PickerIcon size={16} />
          </IconAction>
        }
      />,
    );
  }

  const icon = <PickerIcon size={16} className={classes.pickerIcon} aria-hidden />;
  const rightSection: ReactNode = offersVariable && !isTime ? (
    <span className={classes.pickerEnd}>
      {icon}
      <IconAction label="Use a variable instead" className={classes.useVariable} onClick={() => change(true)}>
        <span aria-hidden>{'{ }'}</span>
      </IconAction>
    </span>
  ) : icon;
  const shared = {
    error,
    rightSection,
    rightSectionPointerEvents: 'none' as const,
    rightSectionWidth: offersVariable && !isTime ? 60 : undefined,
  };

  if (isTime) {
    return drawn(<TimeInput {...shared} aria-label={label} value={value} onChange={(event) => onChange(event.currentTarget.value)} />);
  }
  // The button of a picker says its name instead of its text, so the name says both.
  const valueFormat = kind === 'date' ? 'D MMMM YYYY' : 'D MMMM YYYY, HH:mm';
  const name = value === '' ? label : `${label}: ${dayjs(value).format(valueFormat)}`;
  if (kind === 'date') {
    return drawn(
      <DatePickerInput
        {...shared}
        aria-label={name}
        placeholder="Choose a date"
        valueFormat={valueFormat}
        value={value || null}
        onChange={(next) => onChange(next ?? '')}
      />,
    );
  }
  return drawn(
    <DateTimePicker
      {...shared}
      aria-label={name}
      placeholder="Choose a date and time"
      valueFormat={valueFormat}
      value={forPicker(value)}
      onChange={(next) => onChange(next ? next.slice(0, 16).replace(' ', 'T') : '')}
    />,
  );
}

function OneValue(props: IOneValueProps) {
  const { field, takes, ...others } = props;
  if (field.valueKind === 'list') {
    const { offersVariable: _, ...list } = others;
    return <ListField {...list} choices={field.choices ?? []} allowsOwn placeholder="Choose" />;
  }
  if (field.valueKind === 'text' || takes === 'many') {
    const { offersVariable: _, isLoading: _isLoading, ...text } = others;
    return <VariableField {...text} placeholder={takes === 'many' ? 'Several, with commas between' : undefined} />;
  }
  return <MomentValue {...others} kind={field.valueKind} />;
}

export interface IRuleValueProps {
  rule: IRule;
  field: IRuleField;
  takes: TTakes;
  onChange: (values: string[]) => void;
  variables: IVariableChoice[];
  offersVariable: boolean;
  /** Says at a blank value that it is missing. */
  isMarked: boolean;
  isLoading?: boolean;
}

/** What a rule compares with: nothing, one field, or two with `and` between them. */
export function RuleValue({ rule, field, takes, onChange, isMarked, ...others }: IRuleValueProps) {
  if (takes === 'none') return null;
  const one = (index: number, label: string) => {
    const value = rule.values[index] ?? '';
    return (
      <OneValue
        // Another field starts anew, also one with the same kind of value.
        key={`${rule.field}-${index}`}
        {...others}
        label={label}
        field={field}
        takes={takes}
        value={value}
        error={isMarked && value.trim() === '' ? MISSING : undefined}
        onChange={(next) => onChange(takes === 'two' ? [0, 1].map((at) => (at === index ? next : rule.values[at] ?? '')) : [next])}
      />
    );
  };
  if (takes !== 'two') return one(0, 'Value');
  return (
    <div className={classes.two}>
      {one(0, 'From')}
      <span className={classes.and}>and</span>
      {one(1, 'To')}
    </div>
  );
}
