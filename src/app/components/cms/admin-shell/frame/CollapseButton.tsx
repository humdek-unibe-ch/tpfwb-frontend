/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { Tooltip, UnstyledButton } from '@mantine/core';
import { IconLayoutSidebarLeftCollapse, IconLayoutSidebarLeftExpand } from '@tabler/icons-react';
import { HolderRow } from './HolderRow';
import classes from './AdminFrame.module.css';

interface ICollapseButtonProps {
    collapsed: boolean;
    onToggle: () => void;
    /** `row`: the first row of a menu. `rail`: the first item of the icon bar. `title`: left of the screen's title. */
    form: 'row' | 'rail' | 'title';
}

/** Folds and unfolds the menu. It is the first item of the left menu in every layout, in one place (D400). */
export function CollapseButton({ collapsed, onToggle, form }: ICollapseButtonProps) {
    const label = collapsed ? 'Expand menu' : 'Collapse menu';
    const ToggleIcon = collapsed ? IconLayoutSidebarLeftExpand : IconLayoutSidebarLeftCollapse;
    if (form === 'row') return <HolderRow size="area" icon={ToggleIcon} label={label} onClick={onToggle} />;
    return (
        <Tooltip label={`${label} (Ctrl+B)`} position={form === 'rail' ? 'right' : 'bottom-start'}>
            <UnstyledButton className={form === 'rail' ? classes.barItem : classes.expandButton} aria-label={label} onClick={onToggle}>
                <ToggleIcon size={form === 'rail' ? 20 : 18} stroke={1.6} aria-hidden />
                <span>{form === 'title' ? label : label.split(' ')[0]}</span>
            </UnstyledButton>
        </Tooltip>
    );
}
