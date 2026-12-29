/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import { Button } from '@mantine/core';
import { IconFileSettings, IconPlus, IconStack2 } from '@tabler/icons-react';
import { monitorForElements } from '@atlaskit/pragmatic-drag-and-drop/element/adapter';
import { autoScrollForElements } from '@atlaskit/pragmatic-drag-and-drop-auto-scroll/element';
import { EmptyState } from '../../../shared/common/EmptyState';
import type { IEditorSection, IPageFacts, TOpenItem, TPlace } from './editor.types';
import { findSection, rowsOf } from './editor-tree';
import { PageFacts } from './PageFacts';
import type { ISectionRowHandlers } from './SectionRow';
import { isRowDrop, isSectionDrag, SectionTreeItem, type ITreeDrop } from './SectionTreeItem';
import classes from './SectionTree.module.css';

interface ISectionTreeProps {
    sections: IEditorSection[];
    pageFacts?: IPageFacts;
    open: TOpenItem;
    folded: number[];
    /** Null = not ticking. */
    ticked: number[] | null;
    matches: number[];
    currentMatch: number | null;
    query: string;
    isPhone: boolean;
    canEdit: boolean;
    /** Whether the styles allow this section in that parent; null = the top level of the page. */
    isAllowed: (id: number, parentId: number | null) => boolean;
    hrefOf: (item: TOpenItem) => string;
    onMove: (id: number, place: TPlace) => void;
    onOpenPage: () => void;
    onAddFirst: () => void;
    handlers: ISectionRowHandlers;
}

function isSameDrop(a: ITreeDrop | null, b: ITreeDrop | null): boolean {
    return a?.rowId === b?.rowId && a?.lineLevel === b?.lineLevel && a?.place.kind === b?.place.kind;
}

/** The page as a tree: its settings first, then its sections. Only the sections scroll. */
export function SectionTree({
    sections, pageFacts, open, folded, ticked, matches, currentMatch, query, isPhone, canEdit,
    isAllowed, hrefOf, onMove, onOpenPage, onAddFirst, handlers,
}: ISectionTreeProps) {
    const scrollRef = useRef<HTMLDivElement>(null);
    const toShowRef = useRef<TOpenItem>(null);
    const [draggedId, setDraggedId] = useState<number | null>(null);
    const [drop, setDrop] = useState<ITreeDrop | null>(null);

    const foldedIds = useMemo(() => new Set(folded), [folded]);
    const matchIds = useMemo(() => new Set(matches), [matches]);
    const rows = useMemo(() => rowsOf(sections, foldedIds), [sections, foldedIds]);
    const fadedIds = useMemo(() => {
        const dragged = draggedId === null ? null : findSection(sections, draggedId);
        return new Set(dragged ? rowsOf([dragged], new Set()).map((row) => row.section.id) : []);
    }, [sections, draggedId]);

    // A drag reports many times a second; only a new place draws again.
    const showDrop = useCallback((next: ITreeDrop | null) => {
        setDrop((shown) => (isSameDrop(shown, next) ? shown : next));
    }, []);

    useEffect(() => monitorForElements({
        canMonitor: ({ source }) => isSectionDrag(source.data),
        onDragStart: ({ source }) => {
            if (isSectionDrag(source.data)) setDraggedId(source.data.sectionId);
        },
        onDrop: ({ source, location }) => {
            showDrop(null);
            setDraggedId(null);
            const target = location.current.dropTargets.at(0)?.data;
            if (target && isRowDrop(target) && isSectionDrag(source.data)) onMove(source.data.sectionId, target.drop.place);
        },
    }), [onMove, showDrop]);

    useEffect(() => {
        const scroller = scrollRef.current;
        return scroller ? autoScrollForElements({ element: scroller }) : undefined;
    }, []);

    // What was just opened or found comes into view; its row may be drawn only after its parents unfolded.
    useEffect(() => {
        toShowRef.current = open;
    }, [open]);
    useEffect(() => {
        if (currentMatch !== null) toShowRef.current = currentMatch;
    }, [currentMatch]);
    useEffect(() => {
        if (toShowRef.current === null) return;
        const row = scrollRef.current?.querySelector(`[data-section-row="${toShowRef.current}"]`);
        if (!row) return;
        row.scrollIntoView({ block: 'nearest' });
        toShowRef.current = null;
    }, [open, currentMatch, rows]);

    const openPage = (event: MouseEvent) => {
        if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        onOpenPage();
    };

    return (
        <div className={classes.tree}>
            <div className={classes.page} data-phone={isPhone || undefined}>
                <a
                    href={hrefOf('page')}
                    className={classes.pageRow}
                    data-section-row="page"
                    data-phone={isPhone || undefined}
                    aria-current={open === 'page' ? 'true' : undefined}
                    onClick={openPage}
                >
                    <IconFileSettings size={16} aria-hidden="true" />
                    <span className={classes.pageWord}>Page settings</span>
                    {pageFacts && <PageFacts facts={pageFacts} />}
                </a>
            </div>
            <div ref={scrollRef} className={classes.scroller}>
                {sections.length === 0 ? (
                    <div className={classes.empty}>
                        <IconStack2 size={32} aria-hidden="true" />
                        <EmptyState
                            title="No sections yet"
                            description={canEdit ? 'Add your first section to get started' : ''}
                            action={canEdit && (
                                <Button variant="default" leftSection={<IconPlus size={16} />} onClick={onAddFirst}>
                                    Add section
                                </Button>
                            )}
                        />
                    </div>
                ) : (
                    <ul className={classes.list} aria-label="Sections">
                        {rows.map((row, index) => {
                            const { id } = row.section;
                            return (
                                <SectionTreeItem
                                    key={id}
                                    sections={sections}
                                    isBlockEnd={(rows[index + 1]?.level ?? 0) === 0}
                                    isFaded={fadedIds.has(id)}
                                    drop={drop?.rowId === id ? drop : null}
                                    onDrop={showDrop}
                                    row={row}
                                    isAllowed={isAllowed}
                                    isPhone={isPhone}
                                    canEdit={canEdit}
                                    isOpen={open === id}
                                    isFolded={foldedIds.has(id)}
                                    isMatch={matchIds.has(id)}
                                    isCurrentMatch={currentMatch === id}
                                    query={query}
                                    isTicked={ticked ? ticked.includes(id) : undefined}
                                    href={hrefOf(id)}
                                    handlers={handlers}
                                />
                            );
                        })}
                    </ul>
                )}
            </div>
        </div>
    );
}
