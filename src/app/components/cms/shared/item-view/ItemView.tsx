/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useCallback, useState, type ReactNode } from 'react';
import { Badge, Button, Skeleton } from '@mantine/core';
import { SidePanel } from '../side-panel';
import classes from './ItemView.module.css';

export interface IItemViewField {
  label: string;
  value: ReactNode;
  /** The whole width of the panel. */
  wide?: boolean;
}

export interface IItemViewSection {
  title: string;
  fields?: IItemViewField[];
  list?: { items: string[]; emptyText: string };
}

export interface IItemViewProps {
  icon: ReactNode;
  name: string;
  state?: ReactNode;
  facts: string[];
  actions?: ReactNode;
  sections: IItemViewSection[];
  isLoading?: boolean;
  error?: string;
  onClose: () => void;
  /** The button that opened it: gets the focus back on close. */
  returnFocusTo?: HTMLElement | null;
}

/** Shows one item of a list to read, in the shared side panel. */
export function ItemView({
  icon,
  name,
  state,
  facts,
  actions,
  sections,
  isLoading = false,
  error,
  onClose,
  returnFocusTo,
}: IItemViewProps) {
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  const close = useCallback(() => {
    onClose();
    returnFocusTo?.focus();
  }, [onClose, returnFocusTo]);

  const head = (facts.length > 0 || actions) && (
    <div className={classes.head}>
      {facts.length > 0 && <div className={classes.facts}>{facts.join(' · ')}</div>}
      {actions && <div className={classes.actions}>{actions}</div>}
    </div>
  );

  return (
    <SidePanel title={name} icon={icon} state={state} closeLabel="Close view" top={head} onClose={close}>
      {error ? (
        <p>{error}</p>
      ) : (
        sections.map((section) => (
          <section key={section.title} className={classes.section}>
            <h3 className={classes.sectionTitle}>{section.title}</h3>
            {isLoading ? (
              <Skeleton height={12} radius="sm" />
            ) : (
              <>
                {section.fields && (
                  <div className={classes.fields}>
                    {section.fields.map((field) => (
                      <div key={field.label} className={field.wide ? classes.wide : undefined}>
                        <span className={classes.label}>{field.label}</span>
                        <div>{field.value}</div>
                      </div>
                    ))}
                  </div>
                )}
                {section.list && (
                  section.list.items.length === 0 ? (
                    <p>{section.list.emptyText}</p>
                  ) : (
                    <>
                      <div className={classes.badges}>
                        {(expanded[section.title] ? section.list.items : section.list.items.slice(0, 5)).map((item) => (
                          <Badge key={item} variant="light" color="gray">
                            {item}
                          </Badge>
                        ))}
                      </div>
                      {section.list.items.length > 5 && !expanded[section.title] && (
                        <Button
                          variant="subtle"
                          size="compact-sm"
                          onClick={() => setExpanded((current) => ({ ...current, [section.title]: true }))}
                        >
                          {`Show all ${section.list.items.length}`}
                        </Button>
                      )}
                    </>
                  )
                )}
              </>
            )}
          </section>
        ))
      )}
    </SidePanel>
  );
}
