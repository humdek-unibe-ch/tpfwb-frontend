/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { Button } from '@mantine/core';
import classes from './SaveFoot.module.css';

export interface ISaveFootProps {
  isChanged: boolean;
  isSaving?: boolean;
  /** False leaves only Close, for a panel that has nothing one could save. */
  canSave?: boolean;
  onSave: () => void;
  onCancel: () => void;
}

/** The foot of every panel and dialog that saves (D458). */
export function SaveFoot({ isChanged, isSaving = false, canSave = true, onSave, onCancel }: ISaveFootProps) {
  return (
    <div className={classes.foot}>
      <div className={classes.note} role="status">
        {canSave && isChanged && (
          <>
            <span className={classes.dot} aria-hidden="true" />
            Unsaved changes
          </>
        )}
      </div>
      {canSave ? (
        <>
          <Button variant="default" onClick={onCancel}>
            Cancel
          </Button>
          <Button variant="filled" loading={isSaving} onClick={onSave}>
            Save
          </Button>
        </>
      ) : (
        <Button variant="default" onClick={onCancel}>
          Close
        </Button>
      )}
    </div>
  );
}
