/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import type { CSSProperties, MouseEvent } from 'react';
import Link from 'next/link';
import { Text, UnstyledButton } from '@mantine/core';
import { IconFolder, IconFolderOpen } from '@tabler/icons-react';
import { DeletedBadge } from '../../shared/deleted-items';
import type { IAdminMenuArea, IAdminMenuEntry, IAdminMenuGroup } from './adminMenu.types';
import { ancestorIds, entriesOf, indentOf, isCurrentEntry } from './adminMenu.utils';
import { HolderRow } from './HolderRow';
import type { IOpenItem } from './openItems';
import { isPlainClick } from './plainClick';
import { useFolding } from './useFolding';
import { chooseArea, useMenuAddress } from './useShownArea';
import classes from './AdminFrame.module.css';

interface IEntryTreeProps {
    area: IAdminMenuArea;
    /** A light shade behind the branch of the open page (a person's choice). */
    shadeBranch: boolean;
    /** An entry was opened in this tab. */
    onOpen: () => void;
}

/** A tooltip only where the name is cut off. */
function nameIfCut(event: MouseEvent<HTMLElement>): void {
    const element = event.currentTarget;
    element.title = element.scrollWidth > element.clientWidth ? (element.textContent ?? '') : '';
}

const groupItem = (group: IAdminMenuGroup): IOpenItem => ({ id: group.id, startsClosed: group.startsClosed ?? false });
const branchItem = (id: string): IOpenItem => ({ id, startsClosed: true });

/** The group and the entries above the open one, from the outside in. */
function placeOf(area: IAdminMenuArea, currentId: string | undefined): IOpenItem[] {
    if (currentId === undefined) return [];
    const group = area.groups.find((candidate) => entriesOf({ ...area, groups: [candidate] }).some((entry) => entry.id === currentId));
    if (!group) return [];
    const above = ancestorIds(group.entries, currentId).map(branchItem);
    return group.label === null ? above : [groupItem(group), ...above];
}

/** The entries of an area: a plain list, or groups that fold with a tree of pages in them. Every entry is a link. */
export function EntryTree({ area, shadeBranch, onOpen }: IEntryTreeProps) {
    const { pathname, search } = useMenuAddress();
    const currentId = entriesOf(area).find((entry) => isCurrentEntry(entry, pathname, search))?.id;
    const place = placeOf(area, currentId);
    const { isOpen, toggle } = useFolding(currentId, place);

    const open = (entry: IAdminMenuEntry) => (event: MouseEvent) => {
        if (!isPlainClick(event)) return;
        chooseArea(entry.href, area.id);
        onOpen();
    };

    const renderPlain = (entry: IAdminMenuEntry) => {
        const EntryIcon = entry.icon;
        const isCurrent = entry.id === currentId;
        return (
            <li key={entry.id}>
                <Link
                    href={entry.href}
                    prefetch={false}
                    className={classes.entryRow}
                    data-open={isCurrent || undefined}
                    aria-current={isCurrent ? 'page' : undefined}
                    onClick={open(entry)}
                >
                    <EntryIcon size={16} stroke={1.6} aria-hidden />
                    <span className={classes.entryName} onMouseEnter={nameIfCut}>{entry.label}</span>
                </Link>
            </li>
        );
    };

    const renderNode = (entry: IAdminMenuEntry, level: number) => {
        const EntryIcon = entry.icon;
        const children = entry.children ?? [];
        const isCurrent = entry.id === currentId;
        const isAbove = place.some((above) => above.id === entry.id);
        const isUnfolded = children.length > 0 && isOpen(branchItem(entry.id));
        const FolderIcon = isUnfolded ? IconFolderOpen : IconFolder;
        return (
            <li key={entry.id} className={classes.branch} data-shaded={(shadeBranch && level === 0 && (isCurrent || isAbove)) || undefined}>
                <div
                    className={classes.pageRow}
                    data-open={isCurrent || undefined}
                    data-parent={isAbove || undefined}
                    data-deleted={entry.deletedAt ? true : undefined}
                    style={{ '--admin-indent': `${indentOf(level)}px` } as CSSProperties}
                >
                    {children.length > 0 && (
                        <UnstyledButton
                            className={classes.fold}
                            aria-expanded={isUnfolded}
                            aria-label={`${isUnfolded ? 'Collapse' : 'Expand'} ${entry.label}`}
                            onClick={() => toggle(branchItem(entry.id))}
                        >
                            <FolderIcon size={16} stroke={1.6} aria-hidden />
                        </UnstyledButton>
                    )}
                    <Link
                        href={entry.href}
                        prefetch={false}
                        className={classes.pageLink}
                        aria-current={isCurrent ? 'page' : undefined}
                        onClick={open(entry)}
                    >
                        {children.length === 0 && (
                            <span className={classes.iconSquare} aria-hidden>
                                <EntryIcon size={16} stroke={1.6} />
                            </span>
                        )}
                        <span className={classes.entryName} onMouseEnter={nameIfCut}>{entry.label}</span>
                    </Link>
                    {entry.deletedAt && <DeletedBadge deletedAt={entry.deletedAt} />}
                </div>
                {isUnfolded && <ul className={classes.list}>{children.map((child) => renderNode(child, level + 1))}</ul>}
            </li>
        );
    };

    return (
        <div>
            {area.groups.map((group) => {
                if (group.label === null || group.icon === null) {
                    return <ul key={group.id} className={classes.list}>{group.entries.map(renderPlain)}</ul>;
                }
                const isUnfolded = isOpen(groupItem(group));
                return (
                    <div key={group.id} className={classes.group}>
                        <HolderRow size="group" icon={group.icon} label={group.label} isOpen={isUnfolded} onClick={() => toggle(groupItem(group))} />
                        {isUnfolded && group.entries.length > 0 && (
                            <ul className={classes.list}>{group.entries.map((entry) => renderNode(entry, 0))}</ul>
                        )}
                        {isUnfolded && group.entries.length === 0 && (
                            <Text size="sm" c="dimmed" className={classes.empty}>{group.emptyText}</Text>
                        )}
                    </div>
                );
            })}
        </div>
    );
}
