/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { SegmentedControl } from '@mantine/core';
import classes from './Choice.module.css';

export interface IChoiceProps<T extends string> {
  /** Name for screen readers. */
  label: string;
  value: T;
  onChange: (value: T) => void;
  choices: Array<{ value: T; label: string }>;
}

/** Two or three words side by side, one of them open. */
export function Choice<T extends string>({ label, value, onChange, choices }: IChoiceProps<T>) {
  return (
    <SegmentedControl
      aria-label={label}
      value={value}
      onChange={onChange}
      data={choices}
      classNames={{ root: classes.root, indicator: classes.open, label: classes.label }}
    />
  );
}
