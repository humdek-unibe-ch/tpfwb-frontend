/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
"use client";

import { Badge, Skeleton, Text, Title, Tooltip } from '@mantine/core';
import { IconChevronDown } from '@tabler/icons-react';
import { useEffect, useRef, type ReactNode } from 'react';
import themeClasses from '../../cms/admin-shell/theme/AdminTheme.module.css';
import classes from './PageHeader.module.css';
import { BackButton, type IBackButtonProps } from './BackButton';

interface PageHeaderProps {
  title: string;
  /** What stands right after the title and is not part of it: the place inside it ("/ Sections"), a state badge. */
  titleSuffix?: ReactNode;
  subtitle?: string;
  /** Item count pilled next to the title. Shown even when 0; omit for no badge. */
  badge?: number;
  /** The count is still loading: a placeholder pill stands in for it, so the header never claims 0 before the
   *  data has arrived. Pass the query's loading flag together with `badge={data?.total}`. */
  badgeLoading?: boolean;
  /** Names what `badge` counts for screen readers, e.g. "groups" reads as
   *  "248 groups". Defaults to the title. */
  badgeAriaLabel?: string;
  /** Makes the count a button that folds the screen's count tiles away and back (`controls` is their id). */
  badgeToggle?: { opened: boolean; onToggle: () => void; controls: string };
  /** A back step shown left of the title, for screens opened from a list. */
  back?: IBackButtonProps;
  /** The row stays on top; its height is written as `--admin-title-height` on `[data-admin-page]`. */
  sticky?: boolean;
  /** After the count, quiet; on a phone in a line of its own under the row. */
  note?: ReactNode;
  children?: ReactNode;
}

/**
 * The title row of an admin screen (D402): back step, title, count and, at the right, the screen's buttons. It is
 * 56 px high like the logo row, so one line runs under both, over the full width of the screen: it takes back the
 * padding that `AdminPageContainer` names in `--admin-page-pad`. When title and buttons do not fit in one line the
 * buttons wrap below and the row grows. The subtitle stands under the line.
 */
export function PageHeader({
  title,
  titleSuffix,
  subtitle,
  badge,
  badgeLoading = false,
  badgeAriaLabel,
  badgeToggle,
  back,
  sticky = false,
  note,
  children
}: PageHeaderProps) {
  const headerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!sticky) return undefined;
    const header = headerRef.current;
    if (!header) return undefined;
    const page = header.closest('[data-admin-page]');
    if (!(page instanceof HTMLElement)) return undefined;
    const write = () => {
      page.style.setProperty('--admin-title-height', `${header.getBoundingClientRect().height}px`);
    };
    write();
    const observer = new ResizeObserver(write);
    observer.observe(header);
    return () => {
      observer.disconnect();
      page.style.removeProperty('--admin-title-height');
    };
  }, [sticky]);

  return (
    <div className={`${classes.header} ${sticky ? classes.sticky : ''}`} ref={headerRef}>
      <div className={classes.row} data-page-title-row>
        <div className={classes.titleGroup}>
          {back && <BackButton {...back} />}
          <Title order={1} className={classes.title}>{title}</Title>
          {titleSuffix}
          {badge !== undefined && !badgeLoading && badgeToggle ? (
            <Tooltip label={badgeToggle.opened ? 'Hide counts' : 'Show counts'} withArrow>
              <Badge
                component="button"
                type="button"
                className={`${themeClasses.greyBadge} ${classes.badgeToggle}`}
                rightSection={<IconChevronDown size={14} className={classes.chevron} data-opened={badgeToggle.opened || undefined} />}
                aria-label={`${badge} ${badgeAriaLabel ?? title}, ${badgeToggle.opened ? 'hide' : 'show'} counts`}
                aria-expanded={badgeToggle.opened}
                aria-controls={badgeToggle.controls}
                onClick={badgeToggle.onToggle}
              >
                {badge}
              </Badge>
            </Tooltip>
          ) : badge !== undefined && !badgeLoading ? (
            <Badge className={themeClasses.greyBadge} aria-label={`${badge} ${badgeAriaLabel ?? title}`}>
              {badge}
            </Badge>
          ) : badgeLoading ? (
            <Skeleton height={20} width={36} aria-hidden="true" data-testid="page-header-badge-loading" />
          ) : null}
          {note && <span className={classes.note}>{note}</span>}
        </div>
        {children && <div className={classes.buttons}>{children}</div>}
      </div>
      {note && <div className={classes.notePhone}>{note}</div>}
      {subtitle && (
        <Text size="sm" c="dimmed" className={classes.subtitle}>
          {subtitle}
        </Text>
      )}
    </div>
  );
}
