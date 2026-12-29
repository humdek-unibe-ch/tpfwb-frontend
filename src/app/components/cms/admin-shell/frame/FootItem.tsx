/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { Tooltip, UnstyledButton } from '@mantine/core';
import type { Icon as TablerIcon } from '@tabler/icons-react';
import classes from './AdminFrame.module.css';

/** `rail`: an icon with its word under it. `row`: a row at the foot of a menu. `bar`: a button of the top bar. */
export type TFootItemForm = 'rail' | 'row' | 'bar';

interface IFootItemProps {
    icon: TablerIcon;
    /** The word on the item. */
    label: string;
    form: TFootItemForm;
    /** `drafts`: orange, because what one sees is not what visitors see. */
    tone?: 'normal' | 'drafts';
    /** The full name for assistive technology, where the word alone does not say it. */
    ariaLabel?: string;
    /** Whether it is switched on; left out for something that only opens. */
    isPressed?: boolean;
    tooltip?: string;
    onClick: () => void;
}

const CLASS_OF: Record<TFootItemForm, string> = { rail: classes.barItem, row: classes.footRow, bar: classes.topArea };
const TOOLTIP_SIDE = { rail: 'right', row: 'right', bar: 'bottom' } as const;

/** One look for what stands at the foot of the menu, or at the right of the top bar: Search, Debug, preview mode. */
export function FootItem({ icon: ItemIcon, label, form, tone = 'normal', ariaLabel, isPressed, tooltip, onClick }: IFootItemProps) {
    return (
        <Tooltip label={tooltip} position={TOOLTIP_SIDE[form]} disabled={!tooltip}>
            <UnstyledButton
                className={CLASS_OF[form]}
                data-tone={tone}
                aria-label={ariaLabel}
                aria-pressed={isPressed}
                onClick={onClick}
            >
                <ItemIcon size={form === 'rail' ? 20 : 18} stroke={1.6} aria-hidden />
                <span data-word={label.toLowerCase()}>{label}</span>
            </UnstyledButton>
        </Tooltip>
    );
}
