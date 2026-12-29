/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import type { ReactNode } from 'react';
import Link from 'next/link';
import { UnstyledButton } from '@mantine/core';
import { IconChevronDown, IconChevronRight, type Icon as TablerIcon } from '@tabler/icons-react';
import classes from './AdminFrame.module.css';

interface IHolderRowProps {
    /** `area`: a part of the admin (Pages, System). `group`: a group inside it (Content Pages). */
    size: 'area' | 'group';
    icon: TablerIcon;
    label: string;
    /** `undefined`: it holds nothing. */
    isOpen?: boolean;
    isCurrent?: boolean;
    /** Icon buttons of their own, left of the arrow. */
    actions?: ReactNode;
    /** It opens a screen instead of folding. */
    href?: string;
    onClick?: () => void;
}

/** The row of everything that holds other rows, the same in every menu: icon, strong name, arrow. */
export function HolderRow({ size, icon: HolderIcon, label, isOpen, isCurrent = false, actions, href, onClick }: IHolderRowProps) {
    const Arrow = isOpen ? IconChevronDown : IconChevronRight;
    const content = (
        <>
            <HolderIcon size={size === 'area' ? 18 : 16} stroke={1.7} aria-hidden />
            <span className={classes.holderLabel}>{label}</span>
            {isOpen !== undefined && <Arrow className={classes.arrow} size={14} stroke={2} aria-hidden />}
        </>
    );
    return (
        <div className={classes.holder} data-size={size} data-current={isCurrent || undefined}>
            {href ? (
                <UnstyledButton
                    component={Link}
                    href={href}
                    prefetch={false}
                    className={classes.holderButton}
                    aria-current={isCurrent ? 'page' : undefined}
                    onClick={onClick}
                >
                    {content}
                </UnstyledButton>
            ) : (
                <UnstyledButton className={classes.holderButton} aria-expanded={isOpen} data-with-actions={actions ? true : undefined} onClick={onClick}>
                    {content}
                </UnstyledButton>
            )}
            {actions && <span className={classes.holderActions}>{actions}</span>}
        </div>
    );
}
