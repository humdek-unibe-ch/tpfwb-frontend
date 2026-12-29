/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useLogout } from '@refinedev/core';
import { Button, Popover, Skeleton, Tooltip, UnstyledButton } from '@mantine/core';
import { useUncontrolled } from '@mantine/hooks';
import { IconLogin, IconLogout, IconSelector, IconUser, IconUserCircle } from '@tabler/icons-react';
import { ROUTES } from '../../../../config/routes.config';
import { useAuthStatus, useAuthUser } from '../../../../hooks/useUserData';
import { useSystemText } from '../../../../hooks/useSystemText';
import { DisplaySettingsPanel } from './DisplaySettingsPanel';
import classes from './AccountMenu.module.css';

interface IAccountMenuProps {
    /** Name and email beside the initials; without it only the initials stand in the button. */
    withName?: boolean;
    position: 'top-start' | 'right-end' | 'bottom-end';
    /** The list's state, held by the frame: another menu layout draws this button anew, and the list stays open. */
    isOpen?: boolean;
    onOpenChange?: (isOpen: boolean) => void;
}

/** The first letters of the first and the last word of a name: "Robin Example" is RE. */
function initialsOf(name: string): string {
    const words = name.trim().split(/\s+/).filter(Boolean);
    const ends = words.length > 1 ? [words[0], words[words.length - 1]] : words;
    return ends.map((word) => word.charAt(0).toUpperCase()).join('');
}

/**
 * The signed-in person in the admin menu. The list that opens from the name holds how the admin looks for this
 * person (D399), their profile and the way out.
 */
export function AccountMenu({ withName = false, position, isOpen: heldOpen, onOpenChange }: IAccountMenuProps) {
    const t = useSystemText();
    const router = useRouter();
    // From the server-seeded user data, so the first paint already knows the person (see `AuthButton`).
    const { isAuthenticated, isLoading } = useAuthStatus();
    const { user } = useAuthUser();
    const { mutate: logout } = useLogout();
    const [isLoggingOut, setIsLoggingOut] = useState(false);
    const [isOpen, setIsOpen] = useUncontrolled({ value: heldOpen, defaultValue: false, onChange: onOpenChange });

    if (isLoading || isLoggingOut) {
        return (
            <div className={classes.person} data-with-name={withName || undefined}>
                <Skeleton height={32} width={32} circle className={classes.fixed} />
                {withName && <Skeleton height={32} />}
            </div>
        );
    }

    if (!isAuthenticated) {
        const label = t('web.account_menu.login');
        return (
            <Button
                variant="subtle"
                fullWidth
                aria-label={label}
                leftSection={withName ? <IconLogin size={16} aria-hidden /> : undefined}
                onClick={() => router.push(ROUTES.LOGIN)}
            >
                {withName ? label : <IconLogin size={16} aria-hidden />}
            </Button>
        );
    }

    const name = user?.name || t('web.account_menu.open');
    const initials = user?.name ? initialsOf(user.name) : null;

    return (
        <Popover opened={isOpen} onChange={setIsOpen} position={position} width={320} shadow="md" trapFocus returnFocus>
            <Tooltip label={user?.email ? `${name} (${user.email})` : name} position="right" disabled={withName || isOpen}>
                <Popover.Target>
                    <UnstyledButton
                        className={classes.person}
                        data-with-name={withName || undefined}
                        aria-label={withName ? undefined : name}
                        onClick={() => setIsOpen(!isOpen)}
                    >
                        <span className={classes.initials} aria-hidden>
                            {initials ?? <IconUser size={16} />}
                        </span>
                        {withName && (
                            <span className={classes.words}>
                                <span className={classes.name}>{name}</span>
                                {user?.email && <span className={classes.email}>{user.email}</span>}
                            </span>
                        )}
                        {withName && <IconSelector className={classes.fixed} size={16} stroke={1.6} aria-hidden />}
                    </UnstyledButton>
                </Popover.Target>
            </Tooltip>
            <Popover.Dropdown aria-label={name}>
                <DisplaySettingsPanel />
                <div className={classes.links}>
                    <UnstyledButton component={Link} href={ROUTES.PROFILE} className={classes.entry} onClick={() => setIsOpen(false)}>
                        <IconUserCircle size={16} stroke={1.6} aria-hidden />
                        {t('web.account_menu.profile')}
                    </UnstyledButton>
                    <UnstyledButton
                        className={classes.entry}
                        onClick={() => {
                            setIsLoggingOut(true);
                            logout({ redirectPath: ROUTES.LOGIN });
                        }}
                    >
                        <IconLogout size={16} stroke={1.6} aria-hidden />
                        {t('web.account_menu.logout')}
                    </UnstyledButton>
                </div>
            </Popover.Dropdown>
        </Popover>
    );
}
