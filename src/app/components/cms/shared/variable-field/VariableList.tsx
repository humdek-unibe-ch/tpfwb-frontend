/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useLayoutEffect, useRef } from 'react';
import slimScroll from '../../admin-shell/theme/SlimScroll.module.css';
import { keepInView } from './keepInView';
import type { IVariable } from './variable.types';
import classes from './VariableField.module.css';

export interface IVariableListProps {
  id: string;
  items: IVariable[];
  query: string;
  marked: number;
  onMark: (index: number) => void;
  onChoose: (variable: IVariable) => void;
}

export function optionId(listId: string, index: number): string {
  return `${listId}-${index}`;
}

function nothingFits(query: string): string {
  return query ? `No variable with "${query}".` : 'There are no variables here.';
}

/** The variables that fit what is typed. The focus stays in the field, which moves the mark with its keys. */
export function VariableList({ id, items, query, marked, onMark, onChoose }: IVariableListProps) {
  const listRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    keepInView(listRef.current, listRef.current?.children[marked]);
  }, [marked, items.length]);

  return (
    // The mouse never takes the focus away from the field.
    <div onMouseDown={(event) => event.preventDefault()}>
      <div className={classes.listHead} role="status">
        {items.length === 0 ? nothingFits(query) : `${items.length} ${items.length === 1 ? 'variable' : 'variables'}`}
      </div>
      <div id={id} ref={listRef} role="listbox" aria-label="Variables" className={`${slimScroll.slim} ${classes.options}`}>
        {items.map((variable, index) => (
          <div
            key={variable.token}
            id={optionId(id, index)}
            role="option"
            aria-selected={index === marked}
            className={classes.option}
            onMouseMove={() => onMark(index)}
            onClick={() => onChoose(variable)}
          >
            <span className={classes.optionLabel}>{variable.label}</span>
            <span className={classes.optionNote}>{variable.token}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
