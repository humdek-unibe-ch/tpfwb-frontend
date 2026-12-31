/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { ActionIcon, Button, Tabs } from '@mantine/core';
import { IconTrash } from '@tabler/icons-react';
import type { IBuilderSource } from './builder.types';
import classes from './DataSource.module.css';

const nameOf = (source: IBuilderSource): string => source.name.trim() || 'New source';

export interface ISourceTabsProps {
  sources: IBuilderSource[];
  openId: string;
  /** False for the one source nobody has touched yet: there is nothing to remove. */
  canRemove: boolean;
  onRemove: () => void;
  onAdd: () => void;
}

/**
 * One tab per data source. The trash belongs to the open tab but is no part of it, because a button inside a tab
 * cannot be reached by a screen reader: it follows the tabs in the document and `order` puts it beside its tab.
 */
export function SourceTabs({ sources, openId, canRemove, onRemove, onAdd }: ISourceTabsProps) {
  const openIndex = sources.findIndex((source) => source.id === openId);
  return (
    <div className={classes.tabs}>
      <Tabs.List className={classes.tabList} aria-label="Data sources">
        {sources.map((source, index) => (
          <Tabs.Tab
            key={source.id}
            value={source.id}
            className={classes.tab}
            style={{ order: index * 2 }}
            mod={{ 'with-trash': source.id === openId && canRemove }}
          >
            {nameOf(source)}
          </Tabs.Tab>
        ))}
      </Tabs.List>
      {canRemove && (
        <span className={classes.tabEnd} style={{ order: openIndex * 2 + 1 }}>
          <ActionIcon aria-label={`Remove source ${nameOf(sources[openIndex])}`} onClick={onRemove}>
            <IconTrash size={16} />
          </ActionIcon>
        </span>
      )}
      <Button variant="subtle" color="gray" className={classes.addSource} style={{ order: sources.length * 2 }} onClick={onAdd}>
        + Add source
      </Button>
    </div>
  );
}
