/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import type { ReactNode } from 'react';
import { Button } from '@mantine/core';
import { IconCalendar, IconUsers, IconWorld } from '@tabler/icons-react';
import type { IRule, IRuleField } from './builder.types';
import { newRule, withOperator } from './rule-tree';
import classes from './ConditionBuilder.module.css';

const STARTS: Array<{ label: string; icon: ReactNode; field: string; operator: string }> = [
  { label: 'Only one group', icon: <IconUsers size={16} />, field: 'user_group', operator: 'in' },
  { label: 'Only one language', icon: <IconWorld size={16} />, field: 'language', operator: '=' },
  { label: 'From a date', icon: <IconCalendar size={16} />, field: 'current_date', operator: '>=' },
];

export interface IQuickStartsProps {
  fields: IRuleField[];
  onStart: (rule: IRule) => void;
}

/** The three most frequent rules, each with one click; only the value is left to choose. */
export function QuickStarts({ fields, onStart }: IQuickStartsProps) {
  return (
    <div className={classes.starts}>
      {STARTS.map(({ label, icon, field: name, operator: wanted }) => {
        const field = fields.find((entry) => entry.value === name);
        const operator = field?.operators.find((entry) => entry.value === wanted);
        if (!field || !operator) return null;
        return (
          <Button key={name} variant="default" leftSection={icon} onClick={() => onStart(withOperator(newRule(field), operator))}>
            {label}
          </Button>
        );
      })}
    </div>
  );
}
