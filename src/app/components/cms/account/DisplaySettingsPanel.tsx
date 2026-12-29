/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useId } from 'react';
import { SegmentedControl, Stack, Switch, Text, type MantineColorScheme } from '@mantine/core';
import type { TAdminAccent, TAdminLayout } from '@tpfwb/shared';
import { useColorSchemeChoice } from '../../../../hooks/useColorSchemeChoice';
import { useImpersonationStore } from '../../../store/impersonation.store';
import { useAdminLook } from '../admin-shell/look/AdminLookProvider';

interface IChoiceProps<T extends string> {
    label: string;
    value: T;
    data: { value: T; label: string }[];
    onChange: (value: T) => void;
}

const LAYOUTS: { value: TAdminLayout; label: string }[] = [
    { value: 'rail', label: 'Icon bar' },
    { value: 'one', label: 'One menu' },
    { value: 'two', label: 'Two levels' },
];

const ACCENTS: { value: TAdminAccent; label: string }[] = [
    { value: 'ink', label: 'Ink' },
    { value: 'indigo', label: 'Indigo' },
    { value: 'teal', label: 'Teal' },
];

const MODES: { value: MantineColorScheme; label: string }[] = [
    { value: 'auto', label: 'Auto' },
    { value: 'light', label: 'Light' },
    { value: 'dark', label: 'Dark' },
];

function Choice<T extends string>({ label, value, data, onChange }: IChoiceProps<T>) {
    const id = useId();
    return (
        <div>
            <Text id={id} size="sm" fw={500} mb={4}>
                {label}
            </Text>
            <SegmentedControl fullWidth aria-labelledby={id} value={value} data={data} onChange={(next) => onChange(next as T)} />
        </div>
    );
}

/** How the admin looks for this person. A choice shows at once and is kept in their account (D399, D401). */
export function DisplaySettingsPanel() {
    const { look, update } = useAdminLook();
    const { colorScheme, choose } = useColorSchemeChoice();
    const isImpersonating = useImpersonationStore((state) => state.isImpersonating);
    return (
        <Stack gap="sm">
            <Choice label="Menu" value={look.layout} data={LAYOUTS} onChange={(layout) => update({ layout })} />
            <Choice label="Colour" value={look.accent} data={ACCENTS} onChange={(accent) => update({ accent })} />
            <Choice label="Mode" value={colorScheme} data={MODES} onChange={choose} />
            <Switch
                label="Collapse the menu (Ctrl+B)"
                checked={look.menu_collapsed}
                onChange={(event) => update({ menu_collapsed: event.currentTarget.checked })}
            />
            <Switch
                label="Shade behind the open branch"
                checked={look.shade_branch}
                onChange={(event) => update({ shade_branch: event.currentTarget.checked })}
            />
            {isImpersonating && (
                <Text size="xs" c="dimmed">
                    Not saved while you act as another person.
                </Text>
            )}
        </Stack>
    );
}
