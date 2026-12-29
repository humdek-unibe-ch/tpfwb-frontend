/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import type { ReactNode } from 'react';
import { Splitter } from '@mantine/core';
import { PAGE_EDITOR_TREE_WIDTH, useInspectorStore } from '../../../../../store/inspectorStore';
import classes from './EditorArrangement.module.css';

interface IEditorArrangementProps {
    isPhone: boolean;
    tree: ReactNode;
    /** Null = nothing is open; only on a phone, which shows the tree then. */
    settings: ReactNode | null;
}

/** Tree and settings side by side, the width kept per browser; on a phone one of them at a time. */
export function EditorArrangement({ isPhone, tree, settings }: IEditorArrangementProps) {
    const treeWidth = useInspectorStore((state) => state.pageEditorTreeWidth);
    const setTreeWidth = useInspectorStore((state) => state.setPageEditorTreeWidth);

    if (isPhone) return <div className={classes.area}>{settings ?? tree}</div>;

    return (
        <Splitter
            className={classes.area}
            sizes={[`${treeWidth}px`, 100]}
            onSizeChange={([width]) => setTreeWidth(Number.parseFloat(String(width)))}
            resetOnDoubleClick
            step="24px"
            lineSize={1}
            handleColor="var(--editor-cut)"
            classNames={{ handle: classes.line, thumb: classes.thumb }}
            getHandleProps={() => ({ 'aria-label': 'Resize settings' })}
        >
            <Splitter.Pane defaultSize={`${PAGE_EDITOR_TREE_WIDTH}px`} min="300px" className={`${classes.pane} ${classes.treePane}`}>
                {tree}
            </Splitter.Pane>
            {/* Name, "Unsaved changes", language, Save and dots fit in one line. */}
            <Splitter.Pane defaultSize={100} min="520px" className={`${classes.pane} ${classes.settingsPane}`}>
                {settings}
            </Splitter.Pane>
        </Splitter>
    );
}
