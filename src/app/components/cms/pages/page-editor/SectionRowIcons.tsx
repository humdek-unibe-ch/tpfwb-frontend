/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useState } from 'react';
import { Menu } from '@mantine/core';
import {
    IconCornerDownRight, IconDatabase, IconDots, IconFilter, IconPlus, IconRowInsertBottom, IconRowInsertTop, IconTrash,
} from '@tabler/icons-react';
import type { IEditorSection } from './editor.types';
import { IconAction } from './IconAction';
import type { ISectionRowHandlers } from './SectionRow';
import classes from './SectionRow.module.css';

interface ISectionRowIconsProps {
    section: IEditorSection;
    isPhone: boolean;
    handlers: ISectionRowHandlers;
}

/** What one can do with a section from its row. On a phone everything stands in the dots. */
export function SectionRowIcons({ section, isPhone, handlers }: ISectionRowIconsProps) {
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const { id, name } = section;

    const addEntries = (
        <>
            {section.canHaveChildren && (
                <Menu.Item leftSection={<IconCornerDownRight size={16} />} onClick={() => handlers.onAdd({ kind: 'inside', targetId: id })}>
                    Add child
                </Menu.Item>
            )}
            <Menu.Item leftSection={<IconRowInsertTop size={16} />} onClick={() => handlers.onAdd({ kind: 'above', targetId: id })}>
                Add above
            </Menu.Item>
            <Menu.Item leftSection={<IconRowInsertBottom size={16} />} onClick={() => handlers.onAdd({ kind: 'below', targetId: id })}>
                Add below
            </Menu.Item>
        </>
    );

    if (isPhone) {
        return (
            <span className={classes.icons} data-always>
                <Menu position="bottom-end">
                    <Menu.Target>
                        <IconAction label={`More for ${name}`}><IconDots size={16} /></IconAction>
                    </Menu.Target>
                    <Menu.Dropdown>
                        {addEntries}
                        <Menu.Divider />
                        <Menu.Item leftSection={<IconFilter size={16} />} onClick={() => handlers.onCondition(id)}>
                            Condition
                        </Menu.Item>
                        <Menu.Item leftSection={<IconDatabase size={16} />} onClick={() => handlers.onData(id)}>
                            Data source
                        </Menu.Item>
                        <Menu.Divider />
                        <Menu.Item color="red" leftSection={<IconTrash size={16} />} onClick={() => handlers.onRemove(id)}>
                            Remove
                        </Menu.Item>
                    </Menu.Dropdown>
                </Menu>
            </span>
        );
    }

    return (
        <span className={classes.icons} data-always={isMenuOpen || undefined}>
            <IconAction label={`Condition of ${name}`} onClick={() => handlers.onCondition(id)}>
                <IconFilter size={16} />
            </IconAction>
            <IconAction label={`Data source of ${name}`} onClick={() => handlers.onData(id)}>
                <IconDatabase size={16} />
            </IconAction>
            <Menu position="bottom-end" onChange={setIsMenuOpen}>
                <Menu.Target>
                    <IconAction label={`Add near ${name}`}><IconPlus size={16} /></IconAction>
                </Menu.Target>
                <Menu.Dropdown>{addEntries}</Menu.Dropdown>
            </Menu>
            <IconAction label={`Remove ${name}`} color="red" onClick={() => handlers.onRemove(id)}>
                <IconTrash size={16} />
            </IconAction>
        </span>
    );
}
