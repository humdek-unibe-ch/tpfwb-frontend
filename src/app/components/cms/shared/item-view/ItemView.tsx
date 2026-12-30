/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { ActionIcon, Badge, Button, Skeleton } from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import { IconX } from '@tabler/icons-react';
import slimScroll from '../../admin-shell/theme/SlimScroll.module.css';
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
  kind: string;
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

/** A dialog, or a menu, popover or select list of Mantine that Esc closes. */
function layerIsOpen(): boolean {
  return Boolean(document.querySelector('[role="dialog"][aria-modal="true"], [data-mantine-escape-popover]'));
}

export function ItemView({
  kind,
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
  const nameId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const isPhone = useMediaQuery('(max-width: 47.99em)') ?? false;
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const previousOverflow = useRef<string>('');

  useEffect(() => {
    panelRef.current?.focus();
  }, [name]);

  // The panel reaches the right edge of the window: the page shows no scrollbar beside it, and its place is kept so
  // that nothing behind the panel moves. The page still scrolls unless the next effect locks it.
  useEffect(() => {
    const root = document.documentElement;
    const scrollbar = window.innerWidth - root.clientWidth;
    const before = { scrollbarWidth: root.style.scrollbarWidth, paddingRight: document.body.style.paddingRight };
    root.style.scrollbarWidth = 'none';
    if (scrollbar > 0) {
      document.body.style.paddingRight = `${scrollbar}px`;
      // The title row reaches over the kept place (PageHeader.module.css).
      root.style.setProperty('--admin-scrollbar-room', `${scrollbar}px`);
    }
    return () => {
      root.style.removeProperty('--admin-scrollbar-room');
      root.style.scrollbarWidth = before.scrollbarWidth;
      document.body.style.paddingRight = before.paddingRight;
    };
  }, []);

  useEffect(() => {
    const body = bodyRef.current;
    const overflows = Boolean(body && body.scrollHeight > body.clientHeight + 1);
    if (isPhone || overflows) {
      previousOverflow.current = document.documentElement.style.overflow;
      document.documentElement.style.overflow = 'hidden';
    }
    return () => {
      document.documentElement.style.overflow = previousOverflow.current;
    };
  }, [isPhone, isLoading, error, sections, expanded]);

  const close = useCallback(() => {
    onClose();
    returnFocusTo?.focus();
  }, [onClose, returnFocusTo]);

  useEffect(() => {
    // Esc closes the top layer only. Asked before that layer reacts to the key: afterwards it is gone already.
    let hadLayerOnTop = false;
    const onKeyFirst = (event: KeyboardEvent) => {
      if (event.key === 'Escape') hadLayerOnTop = layerIsOpen();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (event.defaultPrevented || hadLayerOnTop) return;
      close();
    };
    window.addEventListener('keydown', onKeyFirst, true);
    document.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKeyFirst, true);
      document.removeEventListener('keydown', onKey);
    };
  }, [close]);

  return (
    <div
      ref={panelRef}
      className={classes.panel}
      role="dialog"
      aria-modal="false"
      data-slim-scroll-host
      aria-labelledby={nameId}
      tabIndex={-1}
    >
      <div className={classes.bar}>
        <span className={classes.kind}>{kind}</span>
        <ActionIcon variant="subtle" color="gray" className={classes.close} aria-label="Close view" onClick={close}>
          <IconX size={16} />
        </ActionIcon>
      </div>
      <div className={classes.head}>
        <div className={classes.identity}>
          <span className={classes.icon}>{icon}</span>
          <h2 id={nameId} className={classes.name}>
            {name}
          </h2>
          {state && <span className={classes.state}>{state}</span>}
        </div>
        {facts.length > 0 && <div className={classes.facts}>{facts.join(' · ')}</div>}
        {actions && <div className={classes.actions}>{actions}</div>}
      </div>
      <div className={`${slimScroll.slim} ${classes.body}`} ref={bodyRef}>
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
      </div>
    </div>
  );
}
