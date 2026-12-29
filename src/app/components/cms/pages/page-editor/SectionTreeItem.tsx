/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useEffect, useRef } from 'react';
import { draggable, dropTargetForElements } from '@atlaskit/pragmatic-drag-and-drop/element/adapter';
import { pointerOutsideOfPreview } from '@atlaskit/pragmatic-drag-and-drop/element/pointer-outside-of-preview';
import { setCustomNativeDragPreview } from '@atlaskit/pragmatic-drag-and-drop/element/set-custom-native-drag-preview';
import { DropIndicator } from '@atlaskit/pragmatic-drag-and-drop-react-drop-indicator/box';
import { LEVEL_INDENT } from '../page-sections/section-drop';
import type { IEditorSection, TPlace } from './editor.types';
import { canPlace, dropPlace, parentOfPlace } from './editor-tree';
import { SectionRow, type ISectionRowProps } from './SectionRow';
import classes from './SectionTree.module.css';

const DRAG_TYPE = 'page-editor-section';

type TDragData = { type: typeof DRAG_TYPE; sectionId: number };
type TDragRecord = Record<string | symbol, unknown>;
type TDropData = { type: typeof DRAG_TYPE; drop: ITreeDrop };

/** Whether what is dragged is a section of this tree. */
export function isSectionDrag(data: TDragRecord): data is TDragRecord & TDragData {
    return data.type === DRAG_TYPE;
}

/** Whether what is dropped on is a row of this tree. */
export function isRowDrop(data: TDragRecord): data is TDragRecord & TDropData {
    return data.type === DRAG_TYPE && 'drop' in data;
}

/** Where a running drag would land. */
export interface ITreeDrop {
    rowId: number;
    place: TPlace;
    lineLevel: number;
}

interface ISectionTreeItemProps extends Omit<ISectionRowProps, 'gripRef'> {
    sections: IEditorSection[];
    /** Whether the styles allow this section in that parent; null = the top level of the page. */
    isAllowed: (id: number, parentId: number | null) => boolean;
    /** The last row of the block that a section of the top level makes with everything inside it. */
    isBlockEnd: boolean;
    /** The dragged section and everything inside it are faded. */
    isFaded: boolean;
    /** Set while the running drag would land at this row. */
    drop: ITreeDrop | null;
    onDrop: (drop: ITreeDrop | null) => void;
}

/** One row of the tree that can be dragged by its grip and takes a drop. */
export function SectionTreeItem({ sections, isAllowed, isBlockEnd, isFaded, drop, onDrop, ...rowProps }: ISectionTreeItemProps) {
    const itemRef = useRef<HTMLLIElement>(null);
    const gripRef = useRef<HTMLSpanElement>(null);
    const { id, name } = rowProps.row.section;
    const { isFolded } = rowProps;
    const hasGrip = rowProps.canEdit && !rowProps.isPhone && rowProps.isTicked === undefined;

    useEffect(() => {
        const grip = gripRef.current;
        if (!hasGrip || !grip) return undefined;
        return draggable({
            element: grip,
            getInitialData: (): TDragData => ({ type: DRAG_TYPE, sectionId: id }),
            onGenerateDragPreview: ({ nativeSetDragImage }) => {
                setCustomNativeDragPreview({
                    nativeSetDragImage,
                    getOffset: pointerOutsideOfPreview({ x: '16px', y: '8px' }),
                    render: ({ container }) => {
                        const preview = document.createElement('div');
                        preview.className = classes.dragPreview;
                        preview.textContent = name;
                        container.appendChild(preview);
                    },
                });
            },
        });
    }, [hasGrip, id, name]);

    useEffect(() => {
        const item = itemRef.current;
        if (!item) return undefined;
        const dropAt = (input: { clientX: number; clientY: number }): ITreeDrop => {
            const rect = item.getBoundingClientRect();
            const target = dropPlace(sections, {
                rowId: id,
                isUpperHalf: input.clientY - rect.top <= rect.height / 2,
                isUnfolded: !isFolded,
                pointerX: input.clientX,
                rowLeft: rect.left,
            });
            return { rowId: id, ...target };
        };
        return dropTargetForElements({
            element: item,
            // A refused place is no drop target: no line, and the browser shows "not allowed".
            canDrop: ({ source, input }) => {
                if (!isSectionDrag(source.data)) return false;
                const { sectionId } = source.data;
                const { place } = dropAt(input);
                return canPlace(sections, sectionId, place) && isAllowed(sectionId, parentOfPlace(sections, place));
            },
            // Read at the moment of the drop; the events below come a little later than the pointer.
            getData: ({ input }): TDropData => ({ type: DRAG_TYPE, drop: dropAt(input) }),
            onDragEnter: ({ location }) => onDrop(dropAt(location.current.input)),
            onDrag: ({ location }) => onDrop(dropAt(location.current.input)),
            onDragLeave: () => onDrop(null),
        });
    }, [sections, isAllowed, id, isFolded, onDrop]);

    const isInside = drop?.place.kind === 'inside';
    return (
        <li
            ref={itemRef}
            className={classes.item}
            data-block-start={rowProps.row.level === 0 || undefined}
            data-block-end={isBlockEnd || undefined}
            data-faded={isFaded || undefined}
        >
            <div className={classes.block}><SectionRow {...rowProps} gripRef={gripRef} /></div>
            {drop && isInside && <span className={classes.firstChild}>Add as first child</span>}
            {drop && !isInside && (
                <DropIndicator
                    edge={drop.place.kind === 'above' ? 'top' : 'bottom'}
                    type="terminal-no-bleed"
                    indent={`${drop.lineLevel * LEVEL_INDENT}px`}
                />
            )}
            {drop && !isInside && drop.lineLevel === 0 && (
                <span className={classes.topLevel} data-edge={drop.place.kind === 'above' ? 'top' : 'bottom'}>
                    Page top level
                </span>
            )}
        </li>
    );
}
