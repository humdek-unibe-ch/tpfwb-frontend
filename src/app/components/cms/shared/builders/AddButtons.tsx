/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { Button } from '@mantine/core';
import { MAX_RULES } from './rule-tree';
import classes from './Rules.module.css';

export interface IAddButtonsProps {
  groupId: string;
  /** No more rules fit: both are off, and a line says why. */
  isFull: boolean;
  /** There is nothing one could check yet. */
  hasNoFields?: boolean;
  onRule: () => void;
  /** Left out where the deepest level is reached. */
  onGroup?: () => void;
}

/** `+ Rule` and `+ Group` at the end of a group. */
export function AddButtons({ groupId, isFull, hasNoFields = false, onRule, onGroup }: IAddButtonsProps) {
  const isOff = isFull || hasNoFields;
  return (
    <div className={classes.add} data-add={groupId}>
      <Button variant="default" disabled={isOff} onClick={onRule}>+ Rule</Button>
      {onGroup && <Button variant="default" disabled={isOff} onClick={onGroup}>+ Group</Button>}
      {isFull && <span className={classes.quiet}>{`At most ${MAX_RULES} rules.`}</span>}
    </div>
  );
}
