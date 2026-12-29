/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import Link from 'next/link';
import { UnstyledButton } from '@mantine/core';
import { IconChevronDown } from '@tabler/icons-react';
import type { IAdminMenuArea } from './adminMenu.types';
import { hasList } from './adminMenu.utils';
import { AreaFlyout } from './AreaFlyout';
import { isPlainClick } from './plainClick';
import { chooseArea } from './useShownArea';
import classes from './AdminFrame.module.css';

interface IAreaItemProps {
    area: IAdminMenuArea;
    form: 'rail' | 'bar';
    isShown: boolean;
    collapsed: boolean;
    shadeBranch: boolean;
    onShowArea: (id: IAdminMenuArea['id']) => void;
}

/**
 * An area in the icon bar or the top bar. With the menu open it opens its first screen; Pages only shows its pages.
 * Collapsed, it opens its list beside or under it. Dashboard always opens at once.
 */
export function AreaItem({ area, form, isShown, collapsed, shadeBranch, onShowArea }: IAreaItemProps) {
    const AreaIcon = area.icon;
    const opensList = collapsed && hasList(area);
    const look = {
        className: form === 'rail' ? classes.barItem : classes.topArea,
        'data-open': isShown || undefined,
        'data-area': area.id,
        'aria-current': isShown ? ('true' as const) : undefined,
    };
    const content = (
        <>
            {form === 'rail' && <AreaIcon size={20} stroke={1.6} aria-hidden />}
            <span>{area.label}</span>
            {form === 'bar' && opensList && isShown && <IconChevronDown size={14} stroke={1.8} aria-hidden />}
        </>
    );
    if (opensList) {
        return (
            <AreaFlyout area={area} position={form === 'rail' ? 'right-start' : 'bottom-start'} shadeBranch={shadeBranch}>
                <UnstyledButton {...look}>{content}</UnstyledButton>
            </AreaFlyout>
        );
    }
    const { href } = area;
    if (href === null) {
        return <UnstyledButton {...look} onClick={() => onShowArea(area.id)}>{content}</UnstyledButton>;
    }
    return (
        <Link {...look} href={href} prefetch={false} onClick={(event) => isPlainClick(event) && chooseArea(href, area.id)}>
            {content}
        </Link>
    );
}
