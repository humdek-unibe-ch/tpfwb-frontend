/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { Button } from '@mantine/core';
import { IconEdit } from '@tabler/icons-react';
import Link from 'next/link';
import { useAuth } from '../../../../hooks/useAuth';
import { usePreviewNavigation } from '../../cms/live-preview/PreviewNavigationContext';
import type { IPageContent } from '../../../../shared';

interface IAdminEditCornerButtonProps {
    page: Pick<IPageContent, 'keyword' | 'can_edit' | 'should_fallback'> | null;
}

/**
 * Floating admin shortcut pinned to the right edge. The server says whether
 * this caller may edit the page (`can_edit`); the link opens that page's
 * keyword. Hidden for a guest, a system fallback page, and inside the CMS
 * Live Preview pane (the preview has its own editing chrome).
 */
export function AdminEditCornerButton({ page }: IAdminEditCornerButtonProps) {
    const { hasAdminAccess } = useAuth();
    const previewNav = usePreviewNavigation();

    if (!page || page.can_edit !== true || page.should_fallback !== undefined || previewNav !== null) {
        return null;
    }
    // A page kept in the browser cache after a log out must show no button.
    if (!hasAdminAccess()) {
        return null;
    }

    const href = `/admin/pages/${encodeURIComponent(page.keyword)}`;

    return (
        <Button
            component={Link}
            href={href}
            variant="default"
            size="compact-sm"
            radius="xl"
            leftSection={<IconEdit size={16} />}
            aria-label="Edit this page in Admin"
            style={{
                // Up from the bottom, clear of footers and cookie banners.
                position: 'fixed',
                bottom: '3vh',
                right: 16,
                zIndex: 1000,
                boxShadow: 'var(--mantine-shadow-md)',
            }}
        >
            Edit page
        </Button>
    );
}
