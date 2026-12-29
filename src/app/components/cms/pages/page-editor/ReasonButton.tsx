/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import type { ComponentPropsWithRef } from 'react';
import { Button, Tooltip, type ButtonProps } from '@mantine/core';

type TReasonButtonProps = ButtonProps & Omit<ComponentPropsWithRef<'button'>, keyof ButtonProps> & {
    /** Why the button is off; null = it can be pressed. */
    reason: string | null;
};

/** A button that says in a tooltip why it is off. It stays reachable with the keyboard, so the reason does too. */
export function ReasonButton({ reason, onClick, ...others }: TReasonButtonProps) {
    return (
        <Tooltip label={reason} disabled={reason === null} events={{ hover: true, focus: true, touch: true }}>
            <Button
                {...others}
                data-disabled={reason !== null || undefined}
                aria-disabled={reason !== null || undefined}
                onClick={reason === null ? onClick : undefined}
            />
        </Tooltip>
    );
}
