/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { ActionIcon, Tooltip } from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import { IconX } from '@tabler/icons-react';
import slimScroll from '../../admin-shell/theme/SlimScroll.module.css';
import classes from './SidePanel.module.css';

export interface ISidePanelProps {
  title: string;
  icon?: ReactNode;
  state?: ReactNode;
  /** `view` = 420 px, to read; `edit` = 860 px, with a foot. */
  size?: 'view' | 'edit';
  closeLabel: string;
  onClose: () => void;
  /** Stays in view between the bar and the body. */
  top?: ReactNode;
  foot?: ReactNode;
  children: ReactNode;
}

/** A dialog, or a menu, popover or select list of Mantine that Esc closes. */
function layerIsOpen(): boolean {
  return Boolean(document.querySelector('[role="dialog"][aria-modal="true"], [data-mantine-escape-popover]'));
}

/** The one panel at the side of an admin screen (rule 12.12). It gives no focus back on close; who uses it does. */
export function SidePanel({
  title,
  icon,
  state,
  size = 'view',
  closeLabel,
  onClose,
  top,
  foot,
  children,
}: ISidePanelProps) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const isPhone = useMediaQuery('(max-width: 47.99em)') ?? false;
  const [overflows, setOverflows] = useState(false);
  const [showsWholeTitle, setShowsWholeTitle] = useState(false);
  const isEdit = size === 'edit';

  useEffect(() => {
    panelRef.current?.focus();
  }, [title]);

  // The panel reaches the right edge of the window: the page shows no scrollbar beside it, and its place is kept so
  // that nothing behind the panel moves. The page still scrolls unless the effect after the next locks it.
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
    const content = contentRef.current;
    if (!body || !content) return undefined;
    // It also reports once when it starts to watch.
    const observer = new ResizeObserver(() => setOverflows(body.scrollHeight > body.clientHeight + 1));
    observer.observe(body);
    observer.observe(content);
    return () => observer.disconnect();
  }, []);

  const locksPage = isEdit || isPhone || overflows;
  useEffect(() => {
    if (!locksPage) return undefined;
    const root = document.documentElement;
    const before = root.style.overflow;
    root.style.overflow = 'hidden';
    return () => {
      root.style.overflow = before;
    };
  }, [locksPage]);

  useEffect(() => {
    if (isEdit) return undefined;
    // Esc closes the top layer only. Asked before that layer reacts to the key: afterwards it is gone already.
    let hadLayerOnTop = false;
    const onKeyFirst = (event: KeyboardEvent) => {
      if (event.key === 'Escape') hadLayerOnTop = layerIsOpen();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (event.defaultPrevented || hadLayerOnTop) return;
      onClose();
    };
    window.addEventListener('keydown', onKeyFirst, true);
    document.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKeyFirst, true);
      document.removeEventListener('keydown', onKey);
    };
  }, [isEdit, onClose]);

  return (
    <div
      ref={panelRef}
      className={classes.panel}
      role="dialog"
      aria-modal="false"
      aria-labelledby={titleId}
      data-slim-scroll-host
      data-size={size}
      tabIndex={-1}
    >
      <div className={classes.bar}>
        {icon && <span className={classes.icon}>{icon}</span>}
        <Tooltip label={title} opened={showsWholeTitle} multiline maw={400}>
          <h2
            id={titleId}
            className={classes.title}
            onPointerEnter={({ currentTarget }) =>
              setShowsWholeTitle(currentTarget.scrollWidth > currentTarget.clientWidth)
            }
            onPointerLeave={() => setShowsWholeTitle(false)}
          >
            {title}
          </h2>
        </Tooltip>
        {state && <span className={classes.state}>{state}</span>}
        <ActionIcon variant="subtle" color="gray" className={classes.close} aria-label={closeLabel} onClick={onClose}>
          <IconX size={16} />
        </ActionIcon>
      </div>
      {top && <div className={classes.top}>{top}</div>}
      <div className={`${slimScroll.slim} ${classes.body}`} ref={bodyRef}>
        <div ref={contentRef}>{children}</div>
      </div>
      {foot && <div className={classes.foot}>{foot}</div>}
    </div>
  );
}
