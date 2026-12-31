/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import type { ReactNode } from 'react';
import { HelpLabel } from './HelpLabel';
import classes from './DataSource.module.css';

export interface ILabelledFieldProps {
  label: string;
  help?: string;
  htmlFor?: string;
  hint?: string;
  /** Where a mistake is looked for (`at` of `ISourceProblem`). */
  at?: string;
  children: ReactNode;
}

/** A label above its field and a quiet line below it. */
export function LabelledField({ label, help, htmlFor, hint, at, children }: ILabelledFieldProps) {
  return (
    <div className={classes.field} data-at={at}>
      {help ? <HelpLabel label={label} help={help} htmlFor={htmlFor} /> : <label className={classes.label} htmlFor={htmlFor}>{label}</label>}
      {children}
      {hint && <span className={classes.hint}>{hint}</span>}
    </div>
  );
}
