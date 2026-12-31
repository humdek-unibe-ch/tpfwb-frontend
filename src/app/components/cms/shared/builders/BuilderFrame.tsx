/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import type { ReactNode, RefObject } from 'react';
import { Anchor, Tooltip } from '@mantine/core';
import { SaveFoot, SidePanel, type ISaveFootProps } from '../side-panel';
import classes from './BuilderFrame.module.css';

export type TListsState = 'ready' | 'loading' | 'failed';

export interface IBuilderFrameProps {
  title: string;
  /** The rows between the bar and the body. */
  top?: ReactNode;
  foot: ISaveFootProps;
  /** Why it was not saved; stands above the foot until the next try. */
  refusal: string | null;
  rootRef: RefObject<HTMLDivElement | null>;
  children: ReactNode;
}

/** What both builders have in common: the wide panel, a refusal above the foot, the foot. */
export function BuilderFrame({ title, top, foot, refusal, rootRef, children }: IBuilderFrameProps) {
  return (
    <div ref={rootRef}>
      <SidePanel
        size="edit"
        title={title}
        closeLabel="Close"
        onClose={foot.onCancel}
        top={top}
        foot={
          <>
            {refusal !== null && <div role="alert" className={classes.refusal}>{refusal}</div>}
            <SaveFoot {...foot} />
          </>
        }
      >
        <div className={classes.body}>{children}</div>
      </SidePanel>
    </div>
  );
}

/** A row of the head with a thin line below it. */
export function TopRow({ children }: { children: ReactNode }) {
  return <div className={classes.row}>{children}</div>;
}

/** The quiet link to the documentation, which is still to be written. */
export function DocsLink({ children }: { children: ReactNode }) {
  return (
    <Tooltip label="The documentation comes later." events={{ hover: true, focus: true, touch: true }}>
      <Anchor component="button" type="button" size="xs" c="dimmed" className={classes.docs}>{children}</Anchor>
    </Tooltip>
  );
}
