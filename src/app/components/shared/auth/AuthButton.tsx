/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useState } from 'react';
import { ActionIcon, Button, Menu, Avatar, Group, Text, Box, UnstyledButton, Skeleton, Stack, Tooltip, VisuallyHidden } from '@mantine/core';
import { IconLogin, IconLogout, IconUser, IconSettings, IconChevronDown } from '@tabler/icons-react';
import { useRouter } from 'next/navigation';
import { useLogout } from '@refinedev/core';
import { useAuthStatus, useAuthUser } from '../../../../hooks/useUserData';
import { ROUTES } from '../../../../config/routes.config';
import { ThemeToggle } from '../common/ThemeToggle';
import {
    isPreviewInternalPath,
    usePreviewNavigation,
} from '../../cms/live-preview/PreviewNavigationContext';
import { useSystemText } from '../../../../hooks/useSystemText';

interface IAuthButtonProps {
    /** `'navbar'` renders inside the admin sidebar footer with ThemeToggle pinned to the right. */
    variant?: 'navbar' | 'navbar-rail';
}

export function AuthButton({ variant }: IAuthButtonProps = {}) {
    const t = useSystemText();
    // Derive auth state from the SSR-hydrated `['user-data']` cache rather
    // than Refine's `useIsAuthenticated`. The latter has its own internal
    // `useQuery` that always starts with `isLoading: true` and resolves
    // after one tick, which caused the profile button to flash null/Login
    // on every hard reload. Our own cache is seeded by `ServerProviders`
    // before hydration, so first-paint already knows the real state.
    const { isAuthenticated, isLoading: isAuthLoading } = useAuthStatus();
    const { user } = useAuthUser();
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

    if (isAuthLoading || isLoggingOut) {
        if (variant === 'navbar-rail') {
            return (
                <Stack gap={6} align="center">
                    <ThemeToggle />
                    <Skeleton height={28} circle />
                </Stack>
            );
        }
        if (variant === 'navbar') {
            // Match the skeleton width to the flex-1 trigger so there's no layout jump.
            return (
                <Box p="sm">
                    <Group wrap="nowrap" gap="xs">
                        <Skeleton height={36} radius="sm" style={{ flex: 1 }} />
                        <ThemeToggle />
                    </Group>
                </Box>
            );
        }
        // Match the rendered authenticated trigger so we don't get a width
        // jump on hydration: Avatar (~24px) + name/email column + chevron.
        return <Skeleton height={36} width={180} radius="sm" />;
    }

    if (!isAuthenticated) {
        if (variant === 'navbar-rail') {
            return (
                <Stack gap={6} align="center">
                    <ThemeToggle />
                    <Tooltip label={t('web.account_menu.login')} position="right" withArrow>
                        <ActionIcon variant="subtle" size="lg" aria-label={t('web.account_menu.login')} onClick={handleLogin}>
                            <IconLogin size={18} />
                        </ActionIcon>
                    </Tooltip>
                </Stack>
            );
        }
        if (variant === 'navbar') {
            return (
                <Box p="sm">
                    <Group wrap="nowrap" gap="xs">
                        <Button
                            onClick={handleLogin}
                            leftSection={<IconLogin size={14} />}
                            variant="subtle"
                            style={{ flex: 1 }}
                        >
                            {t('web.account_menu.login')}
                        </Button>
                        <ThemeToggle />
                    </Group>
                </Box>
            );
        }
        return (
            <Button onClick={handleLogin} leftSection={<IconLogin size={14} />} variant="subtle">
                {t('web.account_menu.login')}
            </Button>
        );
    }

    const triggerName = user?.name || t('web.account_menu.open');
    const triggerInitial = user?.name?.charAt(0)?.toUpperCase();
    const triggerLabel = [triggerInitial, triggerName, user?.email].filter(Boolean).join(' ');

    const trigger = (
        <UnstyledButton
            aria-label={variant === 'navbar' ? triggerLabel : undefined}
            style={variant === 'navbar' ? { flex: 1, minWidth: 0 } : undefined}
        >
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

    if (variant === 'navbar-rail') {
        return (
            <Stack gap={6} align="center">
                <ThemeToggle />
                <Menu position="right-end" withArrow>
                    <Tooltip label={user?.email ? `${triggerName} (${user.email})` : triggerName} position="right" withArrow>
                        <Menu.Target>
                            <UnstyledButton aria-label={triggerName}>
                                <Avatar radius="xl" size="md" color="blue" aria-hidden="true">
                                    {user?.name?.charAt(0)?.toUpperCase() || <IconUser size={16} />}
                                </Avatar>
                            </UnstyledButton>
                        </Menu.Target>
                    </Tooltip>
                    {dropdown}
                </Menu>
            </Stack>
        );
    }

    if (variant === 'navbar') {
        return (
            <Box p="sm">
                <Group wrap="nowrap" gap="xs">
                    <Box style={{ flex: 1, minWidth: 0 }}>
                        <Menu position="top-start" withArrow>
                            <Menu.Target>{trigger}</Menu.Target>
                            {dropdown}
                        </Menu>
                    </Box>
                    <ThemeToggle />
                </Group>
            </Box>
        );
    }

    return (
        <Menu position="bottom-end" withArrow>
            <Menu.Target>{trigger}</Menu.Target>
            {dropdown}
        </Menu>
    );
}
