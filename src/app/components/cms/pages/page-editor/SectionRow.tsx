/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import type { CSSProperties, MouseEvent, Ref } from 'react';
import { ActionIcon, Checkbox, Tooltip } from '@mantine/core';
import { IconChevronDown, IconChevronRight, IconGripVertical } from '@tabler/icons-react';
import { getStyleVisual } from '../../../../../utils/style-visuals';
import { HighlightText } from './HighlightText';
import { LEVEL_INDENT } from '../page-sections/section-drop';
import type { TPlace } from './editor.types';
import { idInQuery, type IEditorRow } from './editor-tree';
import { SectionRowIcons } from './SectionRowIcons';
import { SectionSigns } from './SectionSigns';
import classes from './SectionRow.module.css';

export interface ISectionRowHandlers {
    onOpen: (id: number) => void;
    onFold: (id: number) => void;
    onTick: (id: number) => void;
    onCondition: (id: number) => void;
    onData: (id: number) => void;
    onAdd: (place: TPlace) => void;
    onRemove: (id: number) => void;
}

export interface ISectionRowProps {
    row: IEditorRow;
    isPhone: boolean;
    canEdit: boolean;
    isOpen: boolean;
    isFolded: boolean;
    isMatch: boolean;
    isCurrentMatch: boolean;
    query: string;
    /** Undefined = not ticking. */
    isTicked?: boolean;
    href: string;
    handlers: ISectionRowHandlers;
    gripRef?: Ref<HTMLSpanElement>;
}

/** A click the browser keeps for itself: a new tab or window. */
function isBrowserClick(event: MouseEvent): boolean {
    return event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey;
}

/** One section in the tree: what it is, what is set on it, and what one can do with it. */
export function SectionRow({
    row, isPhone, canEdit, isOpen, isFolded, isMatch, isCurrentMatch, query, isTicked, href,
    handlers, gripRef,
}: ISectionRowProps) {
    const { section, level } = row;
    const { id, name, style } = section;
    const count = section.children.length;
    const isTicking = canEdit && isTicked !== undefined;
    const markedText = isMatch ? query : '';
    const markedId = isMatch ? String(idInQuery(query) ?? '') : '';
    const StyleIcon = getStyleVisual(style, section.canHaveChildren).icon;

    const openFromName = (event: MouseEvent) => {
        if (isBrowserClick(event)) return;
        event.preventDefault();
        handlers.onOpen(id);
    };

    // The free space of the row opens the section too; its own controls, and menus drawn elsewhere, do not.
    const openFromRow = (event: MouseEvent<HTMLDivElement>) => {
        const target = event.target as Element;
        if (isBrowserClick(event) || !event.currentTarget.contains(target)) return;
        if (target.closest('a, button, input, label, [role="note"], [data-grip]')) return;
        handlers.onOpen(id);
    };

    return (
        <div
            className={classes.row}
            style={{ '--row-indent': `${level * LEVEL_INDENT}px` } as CSSProperties}
            data-section-row={id}
            data-open={isOpen || undefined}
            data-current-match={isCurrentMatch || undefined}
            data-phone={isPhone || undefined}
            onClick={openFromRow}
        >
            {isTicking ? (
                <Checkbox
                    className={classes.tick}
                    aria-label={`Select ${name}`}
                    checked={isTicked}
                    onChange={() => handlers.onTick(id)}
                />
            ) : canEdit && !isPhone && (
                <span ref={gripRef} className={classes.grip} data-grip aria-hidden="true">
                    <IconGripVertical size={16} />
                </span>
            )}
            {count > 0 ? (
                <ActionIcon
                    className={classes.fold}
                    aria-label={`${isFolded ? 'Expand' : 'Collapse'} ${name}`}
                    aria-expanded={!isFolded}
                    onClick={() => handlers.onFold(id)}
                >
                    {isFolded ? <IconChevronRight size={16} /> : <IconChevronDown size={16} />}
                </ActionIcon>
            ) : (
                <span className={classes.fold} />
            )}
            <StyleIcon size={16} className={classes.styleIcon} aria-hidden="true" />
            <Tooltip label={`${name} #${id}`} multiline maw={360} openDelay={400} classNames={{ tooltip: classes.rules }}>
                <a
                    href={href}
                    className={classes.name}
                    aria-current={isOpen ? 'true' : undefined}
                    draggable={false}
                    onClick={openFromName}
                >
                    <HighlightText text={name} query={markedText} />
                </a>
            </Tooltip>
            <span className={classes.style}><HighlightText text={style} query={markedText} /></span>
            {count > 0 && (
                <span className={classes.count} role="img" aria-label={`${count} ${count === 1 ? 'section' : 'sections'} inside`}>
                    {count}
                </span>
            )}
            <SectionSigns
                section={section}
                onCondition={canEdit ? () => handlers.onCondition(id) : undefined}
                onData={canEdit ? () => handlers.onData(id) : undefined}
            />
            <span className={classes.end}>
                <span className={classes.id}>#<HighlightText text={String(id)} query={markedId} /></span>
                {canEdit && !isTicking && (
                    <SectionRowIcons section={section} isPhone={isPhone} handlers={handlers} />
                )}
            </span>
        </div>
    );
}
