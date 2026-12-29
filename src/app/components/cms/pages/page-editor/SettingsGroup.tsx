/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useId, type ReactNode } from 'react';
import { Text, UnstyledButton } from '@mantine/core';
import { IconChevronDown } from '@tabler/icons-react';
import { useInspectorStore } from '../../../../../store/inspectorStore';
import classes from './SettingsGroup.module.css';

interface ISettingsGroupProps {
    /** `INSPECTOR_TYPES.PAGE` or `.SECTION`: whether a group is open is kept per kind, not per section. */
    inspectorType: string;
    /** The key it is kept under. */
    name: string;
    title: string;
    isOpenAtFirst?: boolean;
    /** While fields are searched every group with a hit is open. */
    isSearching: boolean;
    /** Beside the title, for example its help. */
    action?: ReactNode;
    children: ReactNode;
}

/** A group of fields that folds. What is folded stays in the document, so an editor in it keeps its state. */
export function SettingsGroup({
    inspectorType, name, title, isOpenAtFirst = false, isSearching, action, children,
}: ISettingsGroupProps) {
    const id = useId();
    const isKeptClosed = useInspectorStore((state) => state.collapsedSections[`${inspectorType}:${name}`]);
    const setCollapsed = useInspectorStore((state) => state.setCollapsed);
    const isOpen = isSearching || !(isKeptClosed ?? !isOpenAtFirst);

    return (
        <section className={classes.group} aria-labelledby={`${id}-title`} data-settings-group={name}>
            <div className={classes.head}>
                <Text component="h3" size="sm" fw={600} className={classes.heading}>
                    <UnstyledButton
                        id={`${id}-title`}
                        className={classes.title}
                        aria-expanded={isOpen}
                        aria-controls={`${id}-fields`}
                        onClick={() => {
                            if (!isSearching) setCollapsed(inspectorType, name, isOpen);
                        }}
                    >
                        <span>{title}</span>
                        <IconChevronDown size={16} className={classes.arrow} data-open={isOpen || undefined} aria-hidden="true" />
                    </UnstyledButton>
                </Text>
                {action && <span className={classes.action}>{action}</span>}
            </div>
            <div id={`${id}-fields`} className={classes.fields} hidden={!isOpen}>{children}</div>
        </section>
    );
}
