/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { useId, type ReactNode } from 'react';
import { UnstyledButton } from '@mantine/core';
import { IconChevronDown } from '@tabler/icons-react';
import classes from './Block.module.css';

export interface IBlockProps {
  title?: ReactNode;
  children: ReactNode;
  tone?: 'white' | 'grey';
  /** The title folds the block; `note` says in short what is folded. */
  fold?: { isOpen: boolean; onToggle: () => void; note: string };
}

/** What belongs together, in a thin line. */
export function Block({ title, children, tone = 'white', fold }: IBlockProps) {
  const id = useId();
  const isOpen = fold?.isOpen ?? true;
  return (
    <div className={classes.block} data-tone={tone}>
      {title && (
        <h3 className={classes.title} data-closed={!isOpen || undefined}>
          {fold ? (
            <UnstyledButton className={classes.fold} aria-expanded={isOpen} aria-controls={id} onClick={fold.onToggle}>
              <span>{title}</span>
              {!isOpen && <span className={classes.note}>{fold.note}</span>}
              <IconChevronDown size={16} className={classes.arrow} data-open={isOpen || undefined} aria-hidden />
            </UnstyledButton>
          ) : title}
        </h3>
      )}
      {fold ? <div id={id} hidden={!isOpen}>{children}</div> : children}
    </div>
  );
}
