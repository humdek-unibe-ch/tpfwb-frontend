/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import type { ComponentPropsWithRef } from 'react';
import { ActionIcon, Tooltip, type ActionIconProps } from '@mantine/core';

type TIconActionProps = ActionIconProps & Omit<ComponentPropsWithRef<'button'>, keyof ActionIconProps> & { label: string };

/** An icon button whose tooltip says the same words as its name for screen readers. */
export function IconAction({ label, ...others }: TIconActionProps) {
    return (
        <Tooltip label={label}>
            <ActionIcon aria-label={label} {...others} />
        </Tooltip>
    );
}
