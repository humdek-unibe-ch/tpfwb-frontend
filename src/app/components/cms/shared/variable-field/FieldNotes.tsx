/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import classes from './VariableField.module.css';

export interface IFieldNotesProps {
  /** Of the field; the notes are `<fieldId>-unknown` and `<fieldId>-error`. */
  fieldId: string;
  hasUnknown: boolean;
  error?: string;
}

/** What the field points to with `aria-describedby`. */
export function describedBy({ fieldId, hasUnknown, error }: IFieldNotesProps): string | undefined {
  return [hasUnknown && `${fieldId}-unknown`, error && `${fieldId}-error`].filter(Boolean).join(' ') || undefined;
}

/** The lines below a field: a variable that is not available, and what is wrong. */
export function FieldNotes({ fieldId, hasUnknown, error }: IFieldNotesProps) {
  return (
    <>
      {hasUnknown && <p id={`${fieldId}-unknown`} className={classes.note}>This variable is not available here.</p>}
      {error && <p id={`${fieldId}-error`} className={`${classes.note} ${classes.error}`}>{error}</p>}
    </>
  );
}
