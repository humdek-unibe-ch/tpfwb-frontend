/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { IconEye, IconEyeOff } from '@tabler/icons-react';
import { FootItem, type TFootItemForm } from '../../cms/admin-shell/frame/FootItem';
import { usePreviewMode } from '../../contexts/PreviewModeContext';

/**
 * Preview mode of the admin (D400): whether pages show the published content or the drafts. The word says which,
 * and drafts are orange; the accessible name starts with it, so a voice command finds the button. The server knows the mode from its cookie, so the first paint is right.
 */
export function PreviewModeToggle({ form }: { form: TFootItemForm }) {
    const { isPreviewMode, togglePreviewMode } = usePreviewMode();
    return (
        <FootItem
            icon={isPreviewMode ? IconEye : IconEyeOff}
            label={isPreviewMode ? 'Drafts' : 'Published'}
            form={form}
            tone={isPreviewMode ? 'drafts' : 'normal'}
            ariaLabel={isPreviewMode ? 'Drafts: showing draft content, click to show published' : 'Published: showing published content, click to show draft'}
            isPressed={isPreviewMode}
            tooltip={isPreviewMode ? 'Showing draft content' : 'Showing published content'}
            onClick={togglePreviewMode}
        />
    );
}
