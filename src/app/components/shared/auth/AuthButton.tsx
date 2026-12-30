/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useContext, useState } from 'react';
import { Button, Menu, Avatar, Group, Text, Box, UnstyledButton, Skeleton, VisuallyHidden } from '@mantine/core';
import { IconLogin, IconLogout, IconUser, IconSettings, IconChevronDown } from '@tabler/icons-react';
import { useRouter } from 'next/navigation';
import { useLogout } from '@refinedev/core';
import { useAuthStatus, useAuthUser } from '../../../../hooks/useUserData';
import { GuestVisitContext } from '../../contexts/GuestVisitContext';
import { ROUTES } from '../../../../config/routes.config';
import {
    isPreviewInternalPath,
    usePreviewNavigation,
} from '../../cms/live-preview/PreviewNavigationContext';
import { useSystemText } from '../../../../hooks/useSystemText';

/** The account menu of the website header. The admin has its own (`cms/account/AccountMenu`). */
export function AuthButton() {
    const t = useSystemText();
    // Derive auth state from the SSR-hydrated `['user-data']` cache rather
    // than Refine's `useIsAuthenticated`. The latter has its own internal
    // `useQuery` that always starts with `isLoading: true` and resolves
    // after one tick, which caused the profile button to flash null/Login
    // on every hard reload. Our own cache is seeded by `ServerProviders`
    // before hydration, so first-paint already knows the real state.
    const { isAuthenticated, isLoading: isAuthLoading } = useAuthStatus();
    const { user } = useAuthUser();
    const isGuestVisit = useContext(GuestVisitContext);
    const { mutate: logout } = useLogout();
    const [isLoggingOut, setIsLoggingOut] = useState(false);
    const router = useRouter();
    // Inside the CMS Live Preview pane this is non-null: profile-page navigation is
    // then driven through the preview (updating both panes) instead of navigating
    // the whole admin app away from `/admin/preview/...`. Null everywhere else.
    const previewNav = usePreviewNavigation();

    const goToPage = (path: string) => {
        if (previewNav && isPreviewInternalPath(path)) {
            previewNav.navigate(path);
            return;
        }
        router.push(path);
    };

    const handleLogin = () => router.push(ROUTES.LOGIN);

    const handleLogout = () => {
        setIsLoggingOut(true);
        logout({ redirectPath: ROUTES.LOGIN });
    };

    if ((isAuthLoading && !isGuestVisit) || isLoggingOut) {
        // Match the rendered authenticated trigger so we don't get a width
        // jump on hydration: Avatar (~24px) + name/email column + chevron.
        return <Skeleton height={36} width={180} radius="sm" />;
    }

    if (!isAuthenticated) {
        return (
            <Button onClick={handleLogin} leftSection={<IconLogin size={14} />} variant="subtle">
                {t('web.account_menu.login')}
            </Button>
        );
    }

    const triggerName = user?.name || t('web.account_menu.open');

    const trigger = (
        <UnstyledButton>
            <Group gap="xs" wrap="nowrap">
                <Avatar radius="xl" size="sm" color="blue" aria-hidden="true">
                    {user?.name?.charAt(0)?.toUpperCase() || <IconUser size={14} />}
                </Avatar>
                {/* A phone shows only the decorative avatar: without this text the button would have no name. */}
                <VisuallyHidden hiddenFrom="sm">{triggerName}</VisuallyHidden>
                <Box style={{ flex: 1, minWidth: 0 }} visibleFrom="sm">
                    <Text size="sm" fw={500} lh={1.2} truncate>
                        {user?.name || t('web.account_menu.profile')}
                    </Text>
                    {user?.email && (
                        <Text size="xs" c="dimmed" lh={1.2} truncate>
                            {user.email}
                        </Text>
                    )}
                </Box>
                <IconChevronDown size={14} aria-hidden="true" />
            </Group>
        </UnstyledButton>
    );

    const dropdown = (
        <Menu.Dropdown>
            <Menu.Item
                leftSection={<IconSettings size={14} />}
                onClick={() => goToPage(ROUTES.PROFILE)}
            >
                {t('web.account_menu.profile')}
            </Menu.Item>
            <Menu.Divider />
            <Menu.Item
                color="red"
                leftSection={<IconLogout size={14} />}
                onClick={handleLogout}
                disabled={isLoggingOut}
            >
                {isLoggingOut ? t('web.account_menu.logging_out') : t('web.account_menu.logout')}
            </Menu.Item>
        </Menu.Dropdown>
    );

    return (
        <Menu position="bottom-end" withArrow>
            <Menu.Target>{trigger}</Menu.Target>
            {dropdown}
        </Menu>
    );
}
