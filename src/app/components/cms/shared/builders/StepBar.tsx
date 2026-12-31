/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import type { KeyboardEvent } from 'react';
import { VisuallyHidden } from '@mantine/core';
import { IconAlertCircle } from '@tabler/icons-react';
import type { TStep } from './builder.types';
import classes from './StepBar.module.css';

export interface IStepBarProps {
  steps: Array<{ step: TStep; name: string; line: string; hasProblem: boolean }>;
  open: TStep;
  onOpen: (step: TStep) => void;
  /** The steps are `<id>-1` to `<id>-3`, their content is `<id>-panel`. */
  id: string;
}

const MOVES: Record<string, (index: number, last: number) => number> = {
  ArrowRight: (index, last) => (index === last ? 0 : index + 1),
  ArrowLeft: (index, last) => (index === 0 ? last : index - 1),
  Home: () => 0,
  End: (_, last) => last,
};

/** Three arrows (on a phone blocks): the steps of a data source. Each can be opened at any time and says what is set in it. */
export function StepBar({ steps, open, onOpen, id }: IStepBarProps) {
  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const next = steps[MOVES[event.key]?.(index, steps.length - 1) ?? -1];
    if (!next) return;
    event.preventDefault();
    onOpen(next.step);
    document.getElementById(`${id}-${next.step}`)?.focus();
  };

  return (
    <div className={classes.bar} role="tablist" aria-label="Steps">
      {steps.map(({ step, name, line, hasProblem }, index) => (
        <button
          key={step}
          type="button"
          role="tab"
          id={`${id}-${step}`}
          className={classes.step}
          aria-selected={step === open}
          aria-controls={step === open ? `${id}-panel` : undefined}
          tabIndex={step === open ? 0 : -1}
          onClick={() => onOpen(step)}
          onKeyDown={(event) => onKeyDown(event, index)}
        >
          <span className={classes.head}>
            <span>{step}</span>
            <span className={classes.name}>{name}</span>
            {hasProblem && (
              <>
                <IconAlertCircle size={16} className={classes.problem} aria-hidden />
                <VisuallyHidden>Something is missing here</VisuallyHidden>
              </>
            )}
          </span>
          <span className={classes.line} title={line}>{line}</span>
        </button>
      ))}
    </div>
  );
}
